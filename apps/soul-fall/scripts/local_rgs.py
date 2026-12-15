"""Local Stake RGS for Soul Fall: working balances, bets, buys and wins on your PC, from the published math.

It speaks the same API as Stake Engine's RGS (math-sdk/docs/rgs_docs/RGS.md), so the real game build talks to it
exactly as it will talk to Stake:
    POST /wallet/authenticate   POST /wallet/balance   POST /wallet/play   POST /wallet/end-round
    POST /bet/event             GET  /bet/replay/{game}/{version}/{mode}/{event}
Rounds are real books from the published math, picked by their published weights, so the game plays the same
outcomes (and RTP) Stake will serve. This is a development tool only; Stake runs the real RGS.

The math is read from math/publish_files (the committed copy, through Git LFS: run `git lfs pull` once) or, if
that is missing, from math/soul/library/publish_files (a fresh run of the math SDK). --math picks another folder.

Run (from apps/soul-fall; any Python 3 with `pip install zstandard`), or double-click start-dev.bat:
    python scripts\\local_rgs.py
Then open the game (pnpm.cmd run dev --filter=soul-fall) at:
    http://localhost:3002/?sessionID=local&rgs_url=localhost:7081&lang=en&device=desktop
The game always calls the RGS over HTTPS (Stake requires it). In development builds only, the game turns
https://localhost RGS calls into http://localhost (src/game/devLocalRgs.ts), so the plain-HTTP port needs no
certificate. An HTTPS port with a self-signed localhost certificate also runs, for tools that need HTTPS; it is
skipped (with a note) when openssl is not installed.

Options:  --port 7081 (HTTP)  --tls-port 7444 (HTTPS, 0 = off)  --balance 1000  --currency USD
          --lan (also answer other devices on the home network, e.g. a phone; prints the phone link)
          --sample 5000 (rounds cached per mode)  --rebuild  --math <folder with index.json>
State is per sessionID and lives in memory. Every page load (authenticate) resets the balance to --balance, unless
a round is still open: then balance and round are kept, so the game can offer Resume / Skip to result.
"""

import argparse
import bisect
import csv
import io
import itertools
import json
import os
import random
import socket
import ssl
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import zstandard

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COMMITTED = os.path.join(APP, "math", "publish_files")              # committed copy (Git LFS)
GENERATED = os.path.join(APP, "math", "soul", "library", "publish_files")  # fresh math SDK run
PUBLISH = COMMITTED if os.path.exists(os.path.join(COMMITTED, "index.json")) else GENERATED
CACHE = os.path.join(APP, "math", "soul", "library", "local_rgs")
UNIT = 1_000_000  # Stake amounts: 6 decimal places

# Stake's usual bet ladder, cut to this game's limits ($0.01 to $500, as Santa Paws; change once Soul Fall's bet limits are set)
LADDER = [0.01, 0.02, 0.05, 0.1, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 16,
          18, 20, 30, 40, 50, 75, 100, 150, 200, 250, 300, 400, 500]
MIN_BET, MAX_BET, STEP_BET = 10_000, 500 * UNIT, 10_000


# ---- books ---------------------------------------------------------------------------------------------------------

def load_modes():
    with open(os.path.join(PUBLISH, "index.json"), encoding="utf-8") as f:
        return {m["name"]: m for m in json.load(f)["modes"]}


def build_cache(mode, info, sample, rng):
    """Draw `sample` book ids by their published weights and keep just those books (decompressing once)."""
    ids, weights = [], []
    with open(os.path.join(PUBLISH, info["weights"]), encoding="utf-8") as f:
        for row in csv.reader(f):
            ids.append(int(row[0]))
            weights.append(int(row[1]))
    cum = list(itertools.accumulate(weights))
    picks = [ids[bisect.bisect_right(cum, rng.random() * cum[-1])] for _ in range(sample)]
    wanted = set(picks)
    books = {}
    with open(os.path.join(PUBLISH, info["events"]), "rb") as fh:
        text = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(fh), encoding="utf-8")
        for line in text:
            head = line[:30]
            start = head.find(":") + 1
            book_id = int(head[start:head.find(",")])
            if book_id in wanted:
                books[book_id] = json.loads(line)
                if len(books) == len(wanted):
                    break
    os.makedirs(CACHE, exist_ok=True)
    with open(os.path.join(CACHE, f"{mode}.json"), "w", encoding="utf-8") as f:
        json.dump({"source": source_id(info), "picks": picks, "books": books}, f, separators=(",", ":"))
    return picks, {int(k): v for k, v in books.items()}


def source_id(info):
    """Which published math a cache was drawn from: the folder and its lookup table's size."""
    weights = os.path.join(PUBLISH, info["weights"])
    return f"{os.path.abspath(PUBLISH)}|{os.path.getsize(weights)}"


def check_math():
    """Stop with a clear message if the math is missing or is still Git LFS pointer files."""
    if not os.path.exists(os.path.join(PUBLISH, "index.json")):
        sys.exit(f"No published math in {PUBLISH}.\nRun `git lfs install` and `git lfs pull` in the repo (math/README.md).")
    for name in os.listdir(PUBLISH):
        if name.endswith((".zst", ".csv")):
            with open(os.path.join(PUBLISH, name), "rb") as f:
                if f.read(40).startswith(b"version https://git-lfs"):
                    sys.exit(f"The math in {PUBLISH} is still Git LFS pointer files.\n"
                             "Install Git LFS (https://git-lfs.com), then run `git lfs install` and `git lfs pull` in the repo.")


def load_books(sample, rebuild):
    rng = random.Random()
    modes = load_modes()
    out = {}
    for mode, info in modes.items():
        path = os.path.join(CACHE, f"{mode}.json")
        data = None
        if os.path.exists(path) and not rebuild and os.path.getmtime(path) > os.path.getmtime(os.path.join(PUBLISH, info["weights"])):
            with open(path, encoding="utf-8") as f:
                data = json.load(f)
            if data.get("source") != source_id(info):
                data = None  # cached from another copy of the math
        if data:
            picks, books = data["picks"], {int(k): v for k, v in data["books"].items()}
        else:
            t0 = time.time()
            print(f"  building {mode}: drawing {sample:,} rounds by weight ...", flush=True)
            picks, books = build_cache(mode, info, sample, rng)
            print(f"  {mode}: {len(books):,} different rounds ({time.time() - t0:.0f}s)", flush=True)
        out[mode] = {"cost": float(info["cost"]), "picks": picks, "books": books}
    return out


# ---- sessions --------------------------------------------------------------------------------------------------------

class Sessions:
    def __init__(self, balance, currency):
        self.start_balance = int(round(balance * UNIT))
        self.currency = currency
        self.data = {}
        self.lock = threading.Lock()
        self.next_bet = 1

    def get(self, session_id):
        if session_id not in self.data:
            self.data[session_id] = {"balance": self.start_balance, "round": None}
        return self.data[session_id]


def money(amount, currency):
    return {"amount": int(amount), "currency": currency}


class RgsError(Exception):
    def __init__(self, status, code, message):
        super().__init__(message)
        self.status, self.code, self.message = status, code, message


def make_handler(books, sessions):
    class Handler(BaseHTTPRequestHandler):
        server_version = "SoulFallLocalRGS/1.0"

        def log_message(self, fmt, *args):
            sys.stdout.write("  %s %s\n" % (self.command, fmt % args))

        def cors(self):
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Headers", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

        def reply(self, status, body):
            data = json.dumps(body).encode()
            self.send_response(status)
            self.cors()
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_OPTIONS(self):
            self.send_response(204)
            self.cors()
            self.end_headers()

        def do_GET(self):
            try:
                parts = self.path.split("?")[0].strip("/").split("/")
                if parts[:2] == ["bet", "replay"] and len(parts) == 6:
                    mode, event = parts[4].lower(), int(parts[5])
                    m = books.get(mode)
                    if not m or event not in m["books"]:
                        raise RgsError(400, "ERR_VAL", "unknown mode or event (local RGS knows its cached rounds)")
                    book = m["books"][event]
                    return self.reply(200, {"payoutMultiplier": book["payoutMultiplier"] / 100, "costMultiplier": m["cost"], "state": book["events"]})
                if parts == [""]:
                    return self.reply(200, {"ok": True, "server": "Soul Fall local RGS", "modes": list(books)})
                raise RgsError(404, "ERR_VAL", "not found")
            except RgsError as err:
                self.reply(err.status, {"error": err.code, "message": err.message})

        def do_POST(self):
            try:
                length = int(self.headers.get("Content-Length") or 0)
                req = json.loads(self.rfile.read(length) or b"{}")
                sid = str(req.get("sessionID") or "")
                if not sid:
                    raise RgsError(400, "ERR_IS", "missing sessionID")
                with sessions.lock:
                    s = sessions.get(sid)
                    path = self.path.split("?")[0]
                    if path == "/wallet/authenticate":
                        # demo wallet: every page load starts again from the opening balance, unless a round is
                        # still open (then it is kept, so the game can offer Resume / Skip to result as on Stake)
                        if not (s["round"] and s["round"]["active"]):
                            s["balance"] = sessions.start_balance
                            s["round"] = None
                        return self.reply(200, {
                            "balance": money(s["balance"], sessions.currency),
                            "config": {
                                "minBet": MIN_BET, "maxBet": MAX_BET, "stepBet": STEP_BET,
                                "defaultBetLevel": UNIT,
                                "betLevels": [int(round(v * UNIT)) for v in LADDER],
                                "jurisdiction": {"socialCasino": False, "disabledFullscreen": False, "disabledTurbo": False},
                            },
                            "round": s["round"],
                        })
                    if path == "/wallet/balance":
                        return self.reply(200, {"balance": money(s["balance"], sessions.currency)})
                    if path == "/wallet/play":
                        return self.reply(200, play(s, req))
                    if path == "/wallet/end-round":
                        r = s["round"]
                        if r and r["active"]:
                            s["balance"] += r["payout"]
                            r["active"] = False
                        return self.reply(200, {"balance": money(s["balance"], sessions.currency)})
                    if path == "/bet/event":
                        if s["round"]:
                            s["round"]["event"] = str(req.get("event"))
                        return self.reply(200, {"event": str(req.get("event"))})
                raise RgsError(404, "ERR_VAL", "not found")
            except RgsError as err:
                self.reply(err.status, {"error": err.code, "message": err.message})
            except (ValueError, KeyError) as err:
                self.reply(400, {"error": "ERR_VAL", "message": str(err)})

    def play(s, req):
        mode = str(req.get("mode") or "").lower()
        if mode not in books:
            raise RgsError(400, "ERR_VAL", f"unknown mode {req.get('mode')!r}; modes: {', '.join(books)}")
        amount = int(req.get("amount") or 0)
        if not (MIN_BET <= amount <= MAX_BET) or amount % STEP_BET:
            raise RgsError(400, "ERR_VAL", "bet outside minBet/maxBet or not a multiple of stepBet")
        if s["round"] and s["round"]["active"]:
            raise RgsError(400, "ERR_BE", "player already has an active round; call /wallet/end-round first")
        m = books[mode]
        cost = int(round(amount * m["cost"]))
        if cost > s["balance"]:
            raise RgsError(400, "ERR_IPB", "insufficient balance")
        s["balance"] -= cost
        book_id = random.choice(m["picks"])
        book = m["books"][book_id]
        mult = book["payoutMultiplier"] / 100  # x the base bet
        payout = int(round(amount * mult))
        sessions.next_bet += 1
        s["round"] = {
            "betID": sessions.next_bet,
            "roundID": sessions.next_bet,
            "bookID": book_id,
            "amount": amount,
            "payout": payout,
            "payoutMultiplier": mult,
            "active": payout > 0,  # zero-win rounds close at once, as on Stake
            "mode": req.get("mode"),
            "event": None,
            "state": book["events"],
        }
        print(f"  play {mode} bet {amount / UNIT:,.2f} cost {cost / UNIT:,.2f} -> book {book_id} pays {mult:,.2f}x = {payout / UNIT:,.2f}; balance {s['balance'] / UNIT:,.2f} (+payout at end-round)", flush=True)
        return {"balance": money(s["balance"], sessions.currency), "round": s["round"]}

    return Handler


# ---- https -----------------------------------------------------------------------------------------------------------

def lan_address() -> str:
    """This computer's address on the home network (the one a phone on the same Wi-Fi reaches it at)."""
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.connect(("192.168.0.1", 9))      # no packet is sent: this only picks the network interface
        return s.getsockname()[0]


def certificate():
    cert, key = os.path.join(CACHE, "localhost.crt"), os.path.join(CACHE, "localhost.key")
    if not (os.path.exists(cert) and os.path.exists(key)):
        os.makedirs(CACHE, exist_ok=True)
        subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "825",
                        "-keyout", key, "-out", cert, "-subj", "/CN=localhost",
                        "-addext", "subjectAltName=DNS:localhost,IP:127.0.0.1"],
                       check=True, capture_output=True)
    return cert, key


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--port", type=int, default=7081, help="plain HTTP port (development builds use this)")
    ap.add_argument("--tls-port", type=int, default=7444, help="HTTPS port, self-signed localhost certificate (0 = off)")
    ap.add_argument("--lan", action="store_true", help="answer other devices on the home network too (a phone), not only this computer")
    ap.add_argument("--balance", type=float, default=1_000)
    ap.add_argument("--currency", default="USD")
    ap.add_argument("--sample", type=int, default=5000, help="rounds drawn by weight and cached per mode")
    ap.add_argument("--rebuild", action="store_true", help="redraw the cached rounds")
    ap.add_argument("--math", help="folder with the published math (index.json); default math/publish_files")
    args = ap.parse_args()
    global PUBLISH
    if args.math:
        PUBLISH = os.path.abspath(args.math)
    check_math()
    print(f"Soul Fall local RGS: loading rounds from {os.path.relpath(PUBLISH, APP)} ...", flush=True)
    books = load_books(args.sample, args.rebuild)
    handler = make_handler(books, Sessions(args.balance, args.currency))  # one wallet shared by both ports
    if args.tls_port:
        try:
            cert = certificate()
        except (OSError, subprocess.CalledProcessError) as e:
            print(f"  (no HTTPS port: could not make a localhost certificate with openssl: {e}. The game only needs HTTP.)", flush=True)
            args.tls_port = 0
    bind = "0.0.0.0" if args.lan else "127.0.0.1"
    if args.tls_port:
        tls = ThreadingHTTPServer((bind, args.tls_port), handler)
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(*cert)
        tls.socket = ctx.wrap_socket(tls.socket, server_side=True)
        threading.Thread(target=tls.serve_forever, daemon=True).start()
    server = ThreadingHTTPServer((bind, args.port), handler)
    https_note = f" and https://localhost:{args.tls_port}/" if args.tls_port else ""
    print(f"\nReady: http://localhost:{args.port}/{https_note}  (balance {args.balance:,.2f} {args.currency} per new sessionID)")
    print(f"Game:  http://localhost:3002/?sessionID=local&rgs_url=localhost:{args.port}&lang=en&device=desktop", flush=True)
    if args.lan:
        lan = lan_address()
        print(f"Phone: http://{lan}:3002/?sessionID=phone&rgs_url={lan}:{args.port}&lang=en&device=mobile", flush=True)
    print(flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
