#!/usr/bin/env node
// Gremory Rig editor: node packages/gremory-rig/editor/server.mjs [--port 4848]
// Serves the editor page and the rig runtime from this package, on 127.0.0.1 only. The editor keeps everything in
// the browser (pictures are read from files you pick); it saves by downloading files, so this server never writes.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = '127.0.0.1';
const arg = process.argv.indexOf('--port');
const PORT = arg > 0 ? Number(process.argv[arg + 1]) : 4848;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.md': 'text/plain' };

http.createServer((req, res) => {
	const host = (req.headers.host || '').split(':')[0];
	if (host !== '127.0.0.1' && host !== 'localhost') { res.writeHead(403).end('local only'); return; }
	if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
	let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
	if (p === '/') { res.writeHead(302, { location: '/editor/' }).end(); return; }
	if (p.endsWith('/')) p += 'index.html';
	const file = path.resolve(ROOT, '.' + p);
	if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file)) {
		res.writeHead(404, { 'content-type': 'text/plain' }).end(`not found: ${p}\n\nThis copy of Gremory Rig doesn't have that file. Get the latest with: git pull\nThen restart this server. The pages are /editor/, /examples/zombee/ and /examples/zombee2/`);
		return;
	}
	// a folder without its final slash: send the browser to the folder's page
	if (fs.statSync(file).isDirectory()) { res.writeHead(302, { location: p.replace(/\/index\.html$/, '') + '/' }).end(); return; }
	res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
	fs.createReadStream(file).pipe(res);
}).listen(PORT, HOST, () => console.log(`Gremory Rig editor: http://${HOST}:${PORT}/editor/`));
