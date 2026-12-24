const zt = Symbol(), li = !1, ir = 2, Ki = 4, zn = 8, Ds = 16, Dr = 32, Ua = 64, cn = 128, rr = 256, vn = 512, Rt = 1024, Mr = 2048, Ba = 4096, yr = 8192, Pn = 16384, Ll = 32768, En = 65536, Xl = 1 << 19, Ui = 1 << 20, fa = Symbol("$state"), Fl = Symbol("");
var Ms = Array.isArray, Kl = Array.prototype.indexOf, zs = Array.from, Ul = Object.defineProperty, Sa = Object.getOwnPropertyDescriptor, Vi = Object.getOwnPropertyDescriptors, Vl = Object.prototype, ql = Array.prototype, Ps = Object.getPrototypeOf;
const Wr = () => {
};
function Zl(n) {
  for (var e = 0; e < n.length; e++)
    n[e]();
}
let fn = [];
function Jl() {
  var n = fn;
  fn = [], Zl(n);
}
function Rn(n) {
  fn.length === 0 && queueMicrotask(Jl), fn.push(n);
}
function qi(n) {
  return n === this.v;
}
function Zi(n, e) {
  return n != n ? e == e : n !== e || n !== null && typeof n == "object" || typeof n == "function";
}
function Wl(n, e) {
  return n !== e;
}
function Ji(n) {
  return !Zi(n, this.v);
}
function _l(n) {
  throw new Error("https://svelte.dev/e/effect_in_teardown");
}
function $l() {
  throw new Error("https://svelte.dev/e/effect_in_unowned_derived");
}
function eA(n) {
  throw new Error("https://svelte.dev/e/effect_orphan");
}
function tA() {
  throw new Error("https://svelte.dev/e/effect_update_depth_exceeded");
}
function rA() {
  throw new Error("https://svelte.dev/e/state_descriptors_fixed");
}
function aA() {
  throw new Error("https://svelte.dev/e/state_prototype_fixed");
}
function nA() {
  throw new Error("https://svelte.dev/e/state_unsafe_local_read");
}
function sA() {
  throw new Error("https://svelte.dev/e/state_unsafe_mutation");
}
let iA = !1;
function $t(n, e) {
  var t = {
    f: 0,
    // TODO ideally we could skip this altogether, but it causes type errors
    v: n,
    reactions: null,
    equals: qi,
    rv: 0,
    wv: 0
  };
  return t;
}
function qe(n) {
  return /* @__PURE__ */ lA($t(n));
}
// @__NO_SIDE_EFFECTS__
function oA(n, e = !1) {
  const t = $t(n);
  return e || (t.equals = Ji), t;
}
// @__NO_SIDE_EFFECTS__
function lA(n) {
  return Ge !== null && !sr && (Ge.f & ir) !== 0 && (fr === null ? pA([n]) : fr.push(n)), n;
}
function ae(n, e) {
  return Ge !== null && !sr && fo() && (Ge.f & (ir | Ds)) !== 0 && // If the source was created locally within the current derived, then
  // we allow the mutation.
  (fr === null || !fr.includes(n)) && sA(), is(n, e);
}
function is(n, e) {
  return n.equals(e) || (n.v, n.v = e, n.wv = no(), Wi(n, Mr), Fe !== null && (Fe.f & Rt) !== 0 && (Fe.f & (Dr | Ua)) === 0 && (wr === null ? hA([n]) : wr.push(n))), e;
}
function Wi(n, e) {
  var t = n.reactions;
  if (t !== null)
    for (var r = t.length, a = 0; a < r; a++) {
      var s = t[a], i = s.f;
      (i & Mr) === 0 && (ur(s, e), (i & (Rt | rr)) !== 0 && ((i & ir) !== 0 ? Wi(
        /** @type {Derived} */
        s,
        Ba
      ) : Hn(
        /** @type {Effect} */
        s
      )));
    }
}
// @__NO_SIDE_EFFECTS__
function V(n) {
  var e = ir | Mr, t = Ge !== null && (Ge.f & ir) !== 0 ? (
    /** @type {Derived} */
    Ge
  ) : null;
  return Fe === null || t !== null && (t.f & rr) !== 0 ? e |= rr : Fe.f |= Ui, {
    ctx: Ot,
    deps: null,
    effects: null,
    equals: qi,
    f: e,
    fn: n,
    reactions: null,
    rv: 0,
    v: (
      /** @type {V} */
      null
    ),
    wv: 0,
    parent: t ?? Fe
  };
}
// @__NO_SIDE_EFFECTS__
function AA(n) {
  const e = /* @__PURE__ */ V(n);
  return e.equals = Ji, e;
}
function _i(n) {
  var e = n.effects;
  if (e !== null) {
    n.effects = null;
    for (var t = 0; t < e.length; t += 1)
      kr(
        /** @type {Effect} */
        e[t]
      );
  }
}
function dA(n) {
  for (var e = n.parent; e !== null; ) {
    if ((e.f & ir) === 0)
      return (
        /** @type {Effect} */
        e
      );
    e = e.parent;
  }
  return null;
}
function cA(n) {
  var e, t = Fe;
  Qr(dA(n));
  try {
    _i(n), e = io(n);
  } finally {
    Qr(t);
  }
  return e;
}
function $i(n) {
  var e = cA(n), t = (Sr || (n.f & rr) !== 0) && n.deps !== null ? Ba : Rt;
  ur(n, t), n.equals(e) || (n.v = e, n.wv = no());
}
let vA = !1;
function fe(n, e = null, t) {
  if (typeof n != "object" || n === null || fa in n)
    return n;
  const r = Ps(n);
  if (r !== Vl && r !== ql)
    return n;
  var a = /* @__PURE__ */ new Map(), s = Ms(n), i = $t(0);
  s && a.set("length", $t(
    /** @type {any[]} */
    n.length
  ));
  var o;
  return new Proxy(
    /** @type {any} */
    n,
    {
      defineProperty(l, d, c) {
        (!("value" in c) || c.configurable === !1 || c.enumerable === !1 || c.writable === !1) && rA();
        var v = a.get(d);
        return v === void 0 ? (v = $t(c.value), a.set(d, v)) : ae(v, fe(c.value, o)), !0;
      },
      deleteProperty(l, d) {
        var c = a.get(d);
        if (c === void 0)
          d in l && a.set(d, $t(zt));
        else {
          if (s && typeof d == "string") {
            var v = (
              /** @type {Source<number>} */
              a.get("length")
            ), f = Number(d);
            Number.isInteger(f) && f < v.v && ae(v, f);
          }
          ae(c, zt), Ai(i);
        }
        return !0;
      },
      get(l, d, c) {
        var g;
        if (d === fa)
          return n;
        var v = a.get(d), f = d in l;
        if (v === void 0 && (!f || (g = Sa(l, d)) != null && g.writable) && (v = $t(fe(f ? l[d] : zt, o)), a.set(d, v)), v !== void 0) {
          var u = A(v);
          return u === zt ? void 0 : u;
        }
        return Reflect.get(l, d, c);
      },
      getOwnPropertyDescriptor(l, d) {
        var c = Reflect.getOwnPropertyDescriptor(l, d);
        if (c && "value" in c) {
          var v = a.get(d);
          v && (c.value = A(v));
        } else if (c === void 0) {
          var f = a.get(d), u = f == null ? void 0 : f.v;
          if (f !== void 0 && u !== zt)
            return {
              enumerable: !0,
              configurable: !0,
              value: u,
              writable: !0
            };
        }
        return c;
      },
      has(l, d) {
        var u;
        if (d === fa)
          return !0;
        var c = a.get(d), v = c !== void 0 && c.v !== zt || Reflect.has(l, d);
        if (c !== void 0 || Fe !== null && (!v || (u = Sa(l, d)) != null && u.writable)) {
          c === void 0 && (c = $t(v ? fe(l[d], o) : zt), a.set(d, c));
          var f = A(c);
          if (f === zt)
            return !1;
        }
        return v;
      },
      set(l, d, c, v) {
        var C;
        var f = a.get(d), u = d in l;
        if (s && d === "length")
          for (var g = c; g < /** @type {Source<number>} */
          f.v; g += 1) {
            var p = a.get(g + "");
            p !== void 0 ? ae(p, zt) : g in l && (p = $t(zt), a.set(g + "", p));
          }
        f === void 0 ? (!u || (C = Sa(l, d)) != null && C.writable) && (f = $t(void 0), ae(f, fe(c, o)), a.set(d, f)) : (u = f.v !== zt, ae(f, fe(c, o)));
        var m = Reflect.getOwnPropertyDescriptor(l, d);
        if (m != null && m.set && m.set.call(v, c), !u) {
          if (s && typeof d == "string") {
            var w = (
              /** @type {Source<number>} */
              a.get("length")
            ), y = Number(d);
            Number.isInteger(y) && y >= w.v && ae(w, y + 1);
          }
          Ai(i);
        }
        return !0;
      },
      ownKeys(l) {
        A(i);
        var d = Reflect.ownKeys(l).filter((f) => {
          var u = a.get(f);
          return u === void 0 || u.v !== zt;
        });
        for (var [c, v] of a)
          v.v !== zt && !(c in l) && d.push(c);
        return d;
      },
      setPrototypeOf() {
        aA();
      }
    }
  );
}
function Ai(n, e = 1) {
  ae(n, n.v + e);
}
var os, eo, to, ro;
function fA() {
  if (os === void 0) {
    os = window, eo = /Firefox/.test(navigator.userAgent);
    var n = Element.prototype, e = Node.prototype;
    to = Sa(e, "firstChild").get, ro = Sa(e, "nextSibling").get, n.__click = void 0, n.__className = void 0, n.__attributes = null, n.__styles = null, n.__e = void 0, Text.prototype.__t = void 0;
  }
}
function Sn(n = "") {
  return document.createTextNode(n);
}
// @__NO_SIDE_EFFECTS__
function xr(n) {
  return to.call(n);
}
// @__NO_SIDE_EFFECTS__
function In(n) {
  return ro.call(n);
}
function h(n, e) {
  return /* @__PURE__ */ xr(n);
}
function _(n, e) {
  {
    var t = (
      /** @type {DocumentFragment} */
      /* @__PURE__ */ xr(
        /** @type {Node} */
        n
      )
    );
    return t instanceof Comment && t.data === "" ? /* @__PURE__ */ In(t) : t;
  }
}
function B(n, e = 1, t = !1) {
  let r = n;
  for (; e--; )
    r = /** @type {TemplateNode} */
    /* @__PURE__ */ In(r);
  return r;
}
function uA(n) {
  n.textContent = "";
}
let en = !1, ls = !1, un = null, tn = !1, Es = !1;
function di(n) {
  Es = n;
}
let rn = [];
let Ge = null, sr = !1;
function Tr(n) {
  Ge = n;
}
let Fe = null;
function Qr(n) {
  Fe = n;
}
let fr = null;
function pA(n) {
  fr = n;
}
let Et = null, Lt = 0, wr = null;
function hA(n) {
  wr = n;
}
let ao = 1, pn = 0, Sr = !1;
function no() {
  return ++ao;
}
function Va(n) {
  var v;
  var e = n.f;
  if ((e & Mr) !== 0)
    return !0;
  if ((e & Ba) !== 0) {
    var t = n.deps, r = (e & rr) !== 0;
    if (t !== null) {
      var a, s, i = (e & vn) !== 0, o = r && Fe !== null && !Sr, l = t.length;
      if (i || o) {
        var d = (
          /** @type {Derived} */
          n
        ), c = d.parent;
        for (a = 0; a < l; a++)
          s = t[a], (i || !((v = s == null ? void 0 : s.reactions) != null && v.includes(d))) && (s.reactions ?? (s.reactions = [])).push(d);
        i && (d.f ^= vn), o && c !== null && (c.f & rr) === 0 && (d.f ^= rr);
      }
      for (a = 0; a < l; a++)
        if (s = t[a], Va(
          /** @type {Derived} */
          s
        ) && $i(
          /** @type {Derived} */
          s
        ), s.wv > n.wv)
          return !0;
    }
    (!r || Fe !== null && !Sr) && ur(n, Rt);
  }
  return !1;
}
function gA(n, e) {
  for (var t = e; t !== null; ) {
    if ((t.f & cn) !== 0)
      try {
        t.fn(n);
        return;
      } catch {
        t.f ^= cn;
      }
    t = t.parent;
  }
  throw en = !1, n;
}
function mA(n) {
  return (n.f & Pn) === 0 && (n.parent === null || (n.parent.f & cn) === 0);
}
function On(n, e, t, r) {
  if (en) {
    if (t === null && (en = !1), mA(e))
      throw n;
    return;
  }
  t !== null && (en = !0);
  {
    gA(n, e);
    return;
  }
}
function so(n, e, t = !0) {
  var r = n.reactions;
  if (r !== null)
    for (var a = 0; a < r.length; a++) {
      var s = r[a];
      (s.f & ir) !== 0 ? so(
        /** @type {Derived} */
        s,
        e,
        !1
      ) : e === s && (t ? ur(s, Mr) : (s.f & Rt) !== 0 && ur(s, Ba), Hn(
        /** @type {Effect} */
        s
      ));
    }
}
function io(n) {
  var u;
  var e = Et, t = Lt, r = wr, a = Ge, s = Sr, i = fr, o = Ot, l = sr, d = n.f;
  Et = /** @type {null | Value[]} */
  null, Lt = 0, wr = null, Sr = (d & rr) !== 0 && (sr || !tn || Ge === null), Ge = (d & (Dr | Ua)) === 0 ? n : null, fr = null, ci(n.ctx), sr = !1, pn++;
  try {
    var c = (
      /** @type {Function} */
      (0, n.fn)()
    ), v = n.deps;
    if (Et !== null) {
      var f;
      if (hn(n, Lt), v !== null && Lt > 0)
        for (v.length = Lt + Et.length, f = 0; f < Et.length; f++)
          v[Lt + f] = Et[f];
      else
        n.deps = v = Et;
      if (!Sr)
        for (f = Lt; f < v.length; f++)
          ((u = v[f]).reactions ?? (u.reactions = [])).push(n);
    } else v !== null && Lt < v.length && (hn(n, Lt), v.length = Lt);
    if (fo() && wr !== null && !sr && v !== null && (n.f & (ir | Ba | Mr)) === 0)
      for (f = 0; f < /** @type {Source[]} */
      wr.length; f++)
        so(
          wr[f],
          /** @type {Effect} */
          n
        );
    return a !== null && pn++, c;
  } finally {
    Et = e, Lt = t, wr = r, Ge = a, Sr = s, fr = i, ci(o), sr = l;
  }
}
function wA(n, e) {
  let t = e.reactions;
  if (t !== null) {
    var r = Kl.call(t, n);
    if (r !== -1) {
      var a = t.length - 1;
      a === 0 ? t = e.reactions = null : (t[r] = t[a], t.pop());
    }
  }
  t === null && (e.f & ir) !== 0 && // Destroying a child effect while updating a parent effect can cause a dependency to appear
  // to be unused, when in fact it is used by the currently-updating parent. Checking `new_deps`
  // allows us to skip the expensive work of disconnecting and immediately reconnecting it
  (Et === null || !Et.includes(e)) && (ur(e, Ba), (e.f & (rr | vn)) === 0 && (e.f ^= vn), _i(
    /** @type {Derived} **/
    e
  ), hn(
    /** @type {Derived} **/
    e,
    0
  ));
}
function hn(n, e) {
  var t = n.deps;
  if (t !== null)
    for (var r = e; r < t.length; r++)
      wA(n, t[r]);
}
function Rs(n) {
  var e = n.f;
  if ((e & Pn) === 0) {
    ur(n, Rt);
    var t = Fe, r = Ot, a = tn;
    Fe = n, tn = !0;
    try {
      (e & Ds) !== 0 ? EA(n) : lo(n), oo(n);
      var s = io(n);
      n.teardown = typeof s == "function" ? s : null, n.wv = ao;
      var i = n.deps, o;
      li && iA && n.f & Mr;
    } catch (l) {
      On(l, n, t, r || n.ctx);
    } finally {
      tn = a, Fe = t;
    }
  }
}
function bA() {
  try {
    tA();
  } catch (n) {
    if (un !== null)
      On(n, un, null);
    else
      throw n;
  }
}
function xA() {
  try {
    for (var n = 0; rn.length > 0; ) {
      n++ > 1e3 && bA();
      var e = rn, t = e.length;
      rn = [];
      for (var r = 0; r < t; r++) {
        var a = e[r];
        (a.f & Rt) === 0 && (a.f ^= Rt);
        var s = kA(a);
        yA(s);
      }
    }
  } finally {
    ls = !1, un = null;
  }
}
function yA(n) {
  var e = n.length;
  if (e !== 0)
    for (var t = 0; t < e; t++) {
      var r = n[t];
      if ((r.f & (Pn | yr)) === 0)
        try {
          Va(r) && (Rs(r), r.deps === null && r.first === null && r.nodes_start === null && (r.teardown === null ? Ao(r) : r.fn = null));
        } catch (a) {
          On(a, r, null, r.ctx);
        }
    }
}
function Hn(n) {
  ls || (ls = !0, queueMicrotask(xA));
  for (var e = un = n; e.parent !== null; ) {
    e = e.parent;
    var t = e.f;
    if ((t & (Ua | Dr)) !== 0) {
      if ((t & Rt) === 0) return;
      e.f ^= Rt;
    }
  }
  rn.push(e);
}
function kA(n) {
  for (var e = [], t = n.first; t !== null; ) {
    var r = t.f, a = (r & Dr) !== 0, s = a && (r & Rt) !== 0;
    if (!s && (r & yr) === 0) {
      if ((r & Ki) !== 0)
        e.push(t);
      else if (a)
        t.f ^= Rt;
      else {
        var i = Ge;
        try {
          Ge = t, Va(t) && Rs(t);
        } catch (d) {
          On(d, t, null, t.ctx);
        } finally {
          Ge = i;
        }
      }
      var o = t.first;
      if (o !== null) {
        t = o;
        continue;
      }
    }
    var l = t.parent;
    for (t = t.next; t === null && l !== null; )
      t = l.next, l = l.parent;
  }
  return e;
}
function A(n) {
  var e = n.f, t = (e & ir) !== 0;
  if (Ge !== null && !sr) {
    fr !== null && fr.includes(n) && nA();
    var r = Ge.deps;
    n.rv < pn && (n.rv = pn, Et === null && r !== null && r[Lt] === n ? Lt++ : Et === null ? Et = [n] : (!Sr || !Et.includes(n)) && Et.push(n));
  } else if (t && /** @type {Derived} */
  n.deps === null && /** @type {Derived} */
  n.effects === null) {
    var a = (
      /** @type {Derived} */
      n
    ), s = a.parent;
    s !== null && (s.f & rr) === 0 && (a.f ^= rr);
  }
  return t && (a = /** @type {Derived} */
  n, Va(a) && $i(a)), n.v;
}
function nr(n) {
  var e = sr;
  try {
    return sr = !0, n();
  } finally {
    sr = e;
  }
}
const BA = -7169;
function ur(n, e) {
  n.f = n.f & BA | e;
}
function CA(n) {
  if (!(typeof n != "object" || !n || n instanceof EventTarget)) {
    if (fa in n)
      As(n);
    else if (!Array.isArray(n))
      for (let e in n) {
        const t = n[e];
        typeof t == "object" && t && fa in t && As(t);
      }
  }
}
function As(n, e = /* @__PURE__ */ new Set()) {
  if (typeof n == "object" && n !== null && // We don't want to traverse DOM elements
  !(n instanceof EventTarget) && !e.has(n)) {
    e.add(n), n instanceof Date && n.getTime();
    for (let r in n)
      try {
        As(n[r], e);
      } catch {
      }
    const t = Ps(n);
    if (t !== Object.prototype && t !== Array.prototype && t !== Map.prototype && t !== Set.prototype && t !== Date.prototype) {
      const r = Vi(t);
      for (let a in r) {
        const s = r[a].get;
        if (s)
          try {
            s.call(n);
          } catch {
          }
      }
    }
  }
}
function DA(n) {
  Fe === null && Ge === null && eA(), Ge !== null && (Ge.f & rr) !== 0 && Fe === null && $l(), Es && _l();
}
function MA(n, e) {
  var t = e.last;
  t === null ? e.last = e.first = n : (t.next = n, n.prev = t, e.last = n);
}
function Ca(n, e, t, r = !0) {
  var a = (n & Ua) !== 0, s = Fe, i = {
    ctx: Ot,
    deps: null,
    nodes_start: null,
    nodes_end: null,
    f: n | Mr,
    first: null,
    fn: e,
    last: null,
    next: null,
    parent: a ? null : s,
    prev: null,
    teardown: null,
    transitions: null,
    wv: 0
  };
  if (t)
    try {
      Rs(i), i.f |= Ll;
    } catch (d) {
      throw kr(i), d;
    }
  else e !== null && Hn(i);
  var o = t && i.deps === null && i.first === null && i.nodes_start === null && i.teardown === null && (i.f & (Ui | cn)) === 0;
  if (!o && !a && r && (s !== null && MA(i, s), Ge !== null && (Ge.f & ir) !== 0)) {
    var l = (
      /** @type {Derived} */
      Ge
    );
    (l.effects ?? (l.effects = [])).push(i);
  }
  return i;
}
function zA(n) {
  const e = Ca(zn, null, !1);
  return ur(e, Rt), e.teardown = n, e;
}
function Pt(n) {
  DA();
  var e = Fe !== null && (Fe.f & Dr) !== 0 && Ot !== null && !Ot.m;
  if (e) {
    var t = (
      /** @type {ComponentContext} */
      Ot
    );
    (t.e ?? (t.e = [])).push({
      fn: n,
      effect: Fe,
      reaction: Ge
    });
  } else {
    var r = Yn(n);
    return r;
  }
}
function PA(n) {
  const e = Ca(Ua, n, !0);
  return (t = {}) => new Promise((r) => {
    t.outro ? Ya(e, () => {
      kr(e), r(void 0);
    }) : (kr(e), r(void 0));
  });
}
function Yn(n) {
  return Ca(Ki, n, !1);
}
function Ss(n) {
  return Ca(zn, n, !0);
}
function L(n, e = [], t = V) {
  const r = e.map(t);
  return qa(() => n(...r.map(A)));
}
function qa(n, e = 0) {
  return Ca(zn | Ds | e, n, !0);
}
function aa(n, e = !0) {
  return Ca(zn | Dr, n, !0, e);
}
function oo(n) {
  var e = n.teardown;
  if (e !== null) {
    const t = Es, r = Ge;
    di(!0), Tr(null);
    try {
      e.call(null);
    } finally {
      di(t), Tr(r);
    }
  }
}
function lo(n, e = !1) {
  var t = n.first;
  for (n.first = n.last = null; t !== null; ) {
    var r = t.next;
    kr(t, e), t = r;
  }
}
function EA(n) {
  for (var e = n.first; e !== null; ) {
    var t = e.next;
    (e.f & Dr) === 0 && kr(e), e = t;
  }
}
function kr(n, e = !0) {
  var t = !1;
  if ((e || (n.f & Xl) !== 0) && n.nodes_start !== null) {
    for (var r = n.nodes_start, a = n.nodes_end; r !== null; ) {
      var s = r === a ? null : (
        /** @type {TemplateNode} */
        /* @__PURE__ */ In(r)
      );
      r.remove(), r = s;
    }
    t = !0;
  }
  lo(n, e && !t), hn(n, 0), ur(n, Pn);
  var i = n.transitions;
  if (i !== null)
    for (const l of i)
      l.stop();
  oo(n);
  var o = n.parent;
  o !== null && o.first !== null && Ao(n), n.next = n.prev = n.teardown = n.ctx = n.deps = n.fn = n.nodes_start = n.nodes_end = null;
}
function Ao(n) {
  var e = n.parent, t = n.prev, r = n.next;
  t !== null && (t.next = r), r !== null && (r.prev = t), e !== null && (e.first === n && (e.first = r), e.last === n && (e.last = t));
}
function Ya(n, e) {
  var t = [];
  Is(n, t, !0), co(t, () => {
    kr(n), e && e();
  });
}
function co(n, e) {
  var t = n.length;
  if (t > 0) {
    var r = () => --t || e();
    for (var a of n)
      a.out(r);
  } else
    e();
}
function Is(n, e, t) {
  if ((n.f & yr) === 0) {
    if (n.f ^= yr, n.transitions !== null)
      for (const i of n.transitions)
        (i.is_global || t) && e.push(i);
    for (var r = n.first; r !== null; ) {
      var a = r.next, s = (r.f & En) !== 0 || (r.f & Dr) !== 0;
      Is(r, e, s ? t : !1), r = a;
    }
  }
}
function gn(n) {
  vo(n, !0);
}
function vo(n, e) {
  if ((n.f & yr) !== 0) {
    n.f ^= yr, (n.f & Rt) === 0 && (n.f ^= Rt), Va(n) && (ur(n, Mr), Hn(n));
    for (var t = n.first; t !== null; ) {
      var r = t.next, a = (t.f & En) !== 0 || (t.f & Dr) !== 0;
      vo(t, a ? e : !1), t = r;
    }
    if (n.transitions !== null)
      for (const s of n.transitions)
        (s.is_global || e) && s.in();
  }
}
function RA(n) {
  throw new Error("https://svelte.dev/e/lifecycle_outside_component");
}
let Ot = null;
function ci(n) {
  Ot = n;
}
function jt(n, e = !1, t) {
  Ot = {
    p: Ot,
    c: null,
    e: null,
    m: !1,
    s: n,
    x: null,
    l: null
  };
}
function Nt(n) {
  const e = Ot;
  if (e !== null) {
    const i = e.e;
    if (i !== null) {
      var t = Fe, r = Ge;
      e.e = null;
      try {
        for (var a = 0; a < i.length; a++) {
          var s = i[a];
          Qr(s.effect), Tr(s.reaction), Yn(s.fn);
        }
      } finally {
        Qr(t), Tr(r);
      }
    }
    Ot = e.p, e.m = !0;
  }
  return (
    /** @type {T} */
    {}
  );
}
function fo() {
  return !0;
}
const SA = ["touchstart", "touchmove"];
function IA(n) {
  return SA.includes(n);
}
let vi = !1;
function OA() {
  vi || (vi = !0, document.addEventListener(
    "reset",
    (n) => {
      Promise.resolve().then(() => {
        var e;
        if (!n.defaultPrevented)
          for (
            const t of
            /**@type {HTMLFormElement} */
            n.target.elements
          )
            (e = t.__on_r) == null || e.call(t);
      });
    },
    // In the capture phase to guarantee we get noticed of it (no possiblity of stopPropagation)
    { capture: !0 }
  ));
}
function uo(n) {
  var e = Ge, t = Fe;
  Tr(null), Qr(null);
  try {
    return n();
  } finally {
    Tr(e), Qr(t);
  }
}
function HA(n, e, t, r = t) {
  n.addEventListener(e, () => uo(t));
  const a = n.__on_r;
  a ? n.__on_r = () => {
    a(), r(!0);
  } : n.__on_r = () => r(!0), OA();
}
const po = /* @__PURE__ */ new Set(), ds = /* @__PURE__ */ new Set();
function YA(n, e, t, r = {}) {
  function a(s) {
    if (r.capture || Pa.call(e, s), !s.cancelBubble)
      return uo(() => t == null ? void 0 : t.call(this, s));
  }
  return n.startsWith("pointer") || n.startsWith("touch") || n === "wheel" ? Rn(() => {
    e.addEventListener(n, a, r);
  }) : e.addEventListener(n, a, r), a;
}
function cs(n, e, t, r, a) {
  var s = { capture: r, passive: a }, i = YA(n, e, t, s);
  (e === document.body || e === window || e === document) && zA(() => {
    e.removeEventListener(n, i, s);
  });
}
function ar(n) {
  for (var e = 0; e < n.length; e++)
    po.add(n[e]);
  for (var t of ds)
    t(n);
}
function Pa(n) {
  var y;
  var e = this, t = (
    /** @type {Node} */
    e.ownerDocument
  ), r = n.type, a = ((y = n.composedPath) == null ? void 0 : y.call(n)) || [], s = (
    /** @type {null | Element} */
    a[0] || n.target
  ), i = 0, o = n.__root;
  if (o) {
    var l = a.indexOf(o);
    if (l !== -1 && (e === document || e === /** @type {any} */
    window)) {
      n.__root = e;
      return;
    }
    var d = a.indexOf(e);
    if (d === -1)
      return;
    l <= d && (i = l);
  }
  if (s = /** @type {Element} */
  a[i] || n.target, s !== e) {
    Ul(n, "currentTarget", {
      configurable: !0,
      get() {
        return s || t;
      }
    });
    var c = Ge, v = Fe;
    Tr(null), Qr(null);
    try {
      for (var f, u = []; s !== null; ) {
        var g = s.assignedSlot || s.parentNode || /** @type {any} */
        s.host || null;
        try {
          var p = s["__" + r];
          if (p !== void 0 && (!/** @type {any} */
          s.disabled || // DOM could've been updated already by the time this is reached, so we check this as well
          // -> the target could not have been disabled because it emits the event in the first place
          n.target === s))
            if (Ms(p)) {
              var [m, ...w] = p;
              m.apply(s, [n, ...w]);
            } else
              p.call(s, n);
        } catch (C) {
          f ? u.push(C) : f = C;
        }
        if (n.cancelBubble || g === e || g === null)
          break;
        s = g;
      }
      if (f) {
        for (let C of u)
          queueMicrotask(() => {
            throw C;
          });
        throw f;
      }
    } finally {
      n.__root = e, delete n.currentTarget, Tr(c), Qr(v);
    }
  }
}
function ho(n) {
  var e = document.createElement("template");
  return e.innerHTML = n, e.content;
}
function ga(n, e) {
  var t = (
    /** @type {Effect} */
    Fe
  );
  t.nodes_start === null && (t.nodes_start = n, t.nodes_end = e);
}
// @__NO_SIDE_EFFECTS__
function H(n, e) {
  var t = (e & 1) !== 0, r = (e & 2) !== 0, a, s = !n.startsWith("<!>");
  return () => {
    a === void 0 && (a = ho(s ? n : "<!>" + n), t || (a = /** @type {Node} */
    /* @__PURE__ */ xr(a)));
    var i = (
      /** @type {TemplateNode} */
      r || eo ? document.importNode(a, !0) : a.cloneNode(!0)
    );
    if (t) {
      var o = (
        /** @type {TemplateNode} */
        /* @__PURE__ */ xr(i)
      ), l = (
        /** @type {TemplateNode} */
        i.lastChild
      );
      ga(o, l);
    } else
      ga(i, i);
    return i;
  };
}
// @__NO_SIDE_EFFECTS__
function it(n, e, t = "svg") {
  var r = !n.startsWith("<!>"), a = (e & 1) !== 0, s = `<${t}>${r ? n : "<!>" + n}</${t}>`, i;
  return () => {
    if (!i) {
      var o = (
        /** @type {DocumentFragment} */
        ho(s)
      ), l = (
        /** @type {Element} */
        /* @__PURE__ */ xr(o)
      );
      if (a)
        for (i = document.createDocumentFragment(); /* @__PURE__ */ xr(l); )
          i.appendChild(
            /** @type {Node} */
            /* @__PURE__ */ xr(l)
          );
      else
        i = /** @type {Element} */
        /* @__PURE__ */ xr(l);
    }
    var d = (
      /** @type {TemplateNode} */
      i.cloneNode(!0)
    );
    if (a) {
      var c = (
        /** @type {TemplateNode} */
        /* @__PURE__ */ xr(d)
      ), v = (
        /** @type {TemplateNode} */
        d.lastChild
      );
      ga(c, v);
    } else
      ga(d, d);
    return d;
  };
}
function fi(n = "") {
  {
    var e = Sn(n + "");
    return ga(e, e), e;
  }
}
function me() {
  var n = document.createDocumentFragment(), e = document.createComment(""), t = Sn();
  return n.append(e, t), ga(e, t), n;
}
function b(n, e) {
  n !== null && n.before(
    /** @type {Node} */
    e
  );
}
function N(n, e) {
  var t = e == null ? "" : typeof e == "object" ? e + "" : e;
  t !== (n.__t ?? (n.__t = n.nodeValue)) && (n.__t = t, n.nodeValue = t + "");
}
function GA(n, e) {
  return TA(n, e);
}
const la = /* @__PURE__ */ new Map();
function TA(n, { target: e, anchor: t, props: r = {}, events: a, context: s, intro: i = !0 }) {
  fA();
  var o = /* @__PURE__ */ new Set(), l = (v) => {
    for (var f = 0; f < v.length; f++) {
      var u = v[f];
      if (!o.has(u)) {
        o.add(u);
        var g = IA(u);
        e.addEventListener(u, Pa, { passive: g });
        var p = la.get(u);
        p === void 0 ? (document.addEventListener(u, Pa, { passive: g }), la.set(u, 1)) : la.set(u, p + 1);
      }
    }
  };
  l(zs(po)), ds.add(l);
  var d = void 0, c = PA(() => {
    var v = t ?? e.appendChild(Sn());
    return aa(() => {
      if (s) {
        jt({});
        var f = (
          /** @type {ComponentContext} */
          Ot
        );
        f.c = s;
      }
      a && (r.$$events = a), d = n(v, r) || {}, s && Nt();
    }), () => {
      var g;
      for (var f of o) {
        e.removeEventListener(f, Pa);
        var u = (
          /** @type {number} */
          la.get(f)
        );
        --u === 0 ? (document.removeEventListener(f, Pa), la.delete(f)) : la.set(f, u);
      }
      ds.delete(l), v !== t && ((g = v.parentNode) == null || g.removeChild(v));
    };
  });
  return QA.set(d, c), d;
}
let QA = /* @__PURE__ */ new WeakMap();
function G(n, e, t = !1) {
  var r = n, a = null, s = null, i = zt, o = t ? En : 0, l = !1;
  const d = (v, f = !0) => {
    l = !0, c(f, v);
  }, c = (v, f) => {
    i !== (i = v) && (i ? (a ? gn(a) : f && (a = aa(() => f(r))), s && Ya(s, () => {
      s = null;
    })) : (s ? gn(s) : f && (s = aa(() => f(r))), a && Ya(a, () => {
      a = null;
    })));
  };
  qa(() => {
    l = !1, e(d), l || c(null, null);
  }, o);
}
function ui(n, e, t) {
  var r = n, a = zt, s, i = Wl;
  qa(() => {
    i(a, a = e()) && (s && Ya(s), s = aa(() => t(r)));
  });
}
function Bt(n, e) {
  return e;
}
function jA(n, e, t, r) {
  for (var a = [], s = e.length, i = 0; i < s; i++)
    Is(e[i].e, a, !0);
  var o = s > 0 && a.length === 0 && t !== null;
  if (o) {
    var l = (
      /** @type {Element} */
      /** @type {Element} */
      t.parentNode
    );
    uA(l), l.append(
      /** @type {Element} */
      t
    ), r.clear(), Rr(n, e[0].prev, e[s - 1].next);
  }
  co(a, () => {
    for (var d = 0; d < s; d++) {
      var c = e[d];
      o || (r.delete(c.k), Rr(n, c.prev, c.next)), kr(c.e, !o);
    }
  });
}
function At(n, e, t, r, a, s = null) {
  var i = n, o = { flags: e, items: /* @__PURE__ */ new Map(), first: null }, l = (e & 4) !== 0;
  if (l) {
    var d = (
      /** @type {Element} */
      n
    );
    i = d.appendChild(Sn());
  }
  var c = null, v = !1, f = /* @__PURE__ */ AA(() => {
    var u = t();
    return Ms(u) ? u : u == null ? [] : zs(u);
  });
  qa(() => {
    var u = A(f), g = u.length;
    v && g === 0 || (v = g === 0, NA(u, o, i, a, e, r, t), s !== null && (g === 0 ? c ? gn(c) : c = aa(() => s(i)) : c !== null && Ya(c, () => {
      c = null;
    })), A(f));
  });
}
function NA(n, e, t, r, a, s, i) {
  var Z, E, Y, O;
  var o = (a & 8) !== 0, l = (a & 3) !== 0, d = n.length, c = e.items, v = e.first, f = v, u, g = null, p, m = [], w = [], y, C, D, k;
  if (o)
    for (k = 0; k < d; k += 1)
      y = n[k], C = s(y, k), D = c.get(C), D !== void 0 && ((Z = D.a) == null || Z.measure(), (p ?? (p = /* @__PURE__ */ new Set())).add(D));
  for (k = 0; k < d; k += 1) {
    if (y = n[k], C = s(y, k), D = c.get(C), D === void 0) {
      var S = f ? (
        /** @type {TemplateNode} */
        f.e.nodes_start
      ) : t;
      g = XA(
        S,
        e,
        g,
        g === null ? e.first : g.next,
        y,
        C,
        k,
        r,
        a,
        i
      ), c.set(C, g), m = [], w = [], f = g.next;
      continue;
    }
    if (l && LA(D, y, k, a), (D.e.f & yr) !== 0 && (gn(D.e), o && ((E = D.a) == null || E.unfix(), (p ?? (p = /* @__PURE__ */ new Set())).delete(D))), D !== f) {
      if (u !== void 0 && u.has(D)) {
        if (m.length < w.length) {
          var x = w[0], P;
          g = x.prev;
          var M = m[0], R = m[m.length - 1];
          for (P = 0; P < m.length; P += 1)
            pi(m[P], x, t);
          for (P = 0; P < w.length; P += 1)
            u.delete(w[P]);
          Rr(e, M.prev, R.next), Rr(e, g, M), Rr(e, R, x), f = x, g = R, k -= 1, m = [], w = [];
        } else
          u.delete(D), pi(D, f, t), Rr(e, D.prev, D.next), Rr(e, D, g === null ? e.first : g.next), Rr(e, g, D), g = D;
        continue;
      }
      for (m = [], w = []; f !== null && f.k !== C; )
        (f.e.f & yr) === 0 && (u ?? (u = /* @__PURE__ */ new Set())).add(f), w.push(f), f = f.next;
      if (f === null)
        continue;
      D = f;
    }
    m.push(D), g = D, f = D.next;
  }
  if (f !== null || u !== void 0) {
    for (var Q = u === void 0 ? [] : zs(u); f !== null; )
      (f.e.f & yr) === 0 && Q.push(f), f = f.next;
    var F = Q.length;
    if (F > 0) {
      var J = (a & 4) !== 0 && d === 0 ? t : null;
      if (o) {
        for (k = 0; k < F; k += 1)
          (Y = Q[k].a) == null || Y.measure();
        for (k = 0; k < F; k += 1)
          (O = Q[k].a) == null || O.fix();
      }
      jA(e, Q, J, c);
    }
  }
  o && Rn(() => {
    var X;
    if (p !== void 0)
      for (D of p)
        (X = D.a) == null || X.apply();
  }), Fe.first = e.first && e.first.e, Fe.last = g && g.e;
}
function LA(n, e, t, r) {
  (r & 1) !== 0 && is(n.v, e), (r & 2) !== 0 ? is(
    /** @type {Value<number>} */
    n.i,
    t
  ) : n.i = t;
}
function XA(n, e, t, r, a, s, i, o, l, d) {
  var c = (l & 1) !== 0, v = (l & 16) === 0, f = c ? v ? /* @__PURE__ */ oA(a) : $t(a) : a, u = (l & 2) === 0 ? i : $t(i), g = {
    i: u,
    v: f,
    k: s,
    a: null,
    // @ts-expect-error
    e: null,
    prev: t,
    next: r
  };
  try {
    return g.e = aa(() => o(n, f, u, d), vA), g.e.prev = t && t.e, g.e.next = r && r.e, t === null ? e.first = g : (t.next = g, t.e.next = g.e), r !== null && (r.prev = g, r.e.prev = g.e), g;
  } finally {
  }
}
function pi(n, e, t) {
  for (var r = n.next ? (
    /** @type {TemplateNode} */
    n.next.e.nodes_start
  ) : t, a = e ? (
    /** @type {TemplateNode} */
    e.e.nodes_start
  ) : t, s = (
    /** @type {TemplateNode} */
    n.e.nodes_start
  ); s !== r; ) {
    var i = (
      /** @type {TemplateNode} */
      /* @__PURE__ */ In(s)
    );
    a.before(s), s = i;
  }
}
function Rr(n, e, t) {
  e === null ? n.first = t : (e.next = t, e.e.next = t && t.e), t !== null && (t.prev = e, t.e.prev = e && e.e);
}
function an(n, e, ...t) {
  var r = n, a = Wr, s;
  qa(() => {
    a !== (a = e()) && (s && (kr(s), s = null), s = aa(() => (
      /** @type {SnippetFn} */
      a(r, ...t)
    )));
  }, En);
}
function Jt(n, e) {
  Rn(() => {
    var t = n.getRootNode(), r = (
      /** @type {ShadowRoot} */
      t.host ? (
        /** @type {ShadowRoot} */
        t
      ) : (
        /** @type {Document} */
        t.head ?? /** @type {Document} */
        t.ownerDocument.head
      )
    );
    if (!r.querySelector("#" + e.hash)) {
      const a = document.createElement("style");
      a.id = e.hash, a.textContent = e.code, r.appendChild(a);
    }
  });
}
function Zr(n, e, t) {
  Yn(() => {
    var r = nr(() => e(n, t == null ? void 0 : t()) || {});
    if (t && (r != null && r.update)) {
      var a = !1, s = (
        /** @type {any} */
        {}
      );
      Ss(() => {
        var i = t();
        CA(i), a && Zi(s, i) && (s = i, r.update(i));
      }), a = !0;
    }
    if (r != null && r.destroy)
      return () => (
        /** @type {Function} */
        r.destroy()
      );
  });
}
function go(n) {
  var e, t, r = "";
  if (typeof n == "string" || typeof n == "number") r += n;
  else if (typeof n == "object") if (Array.isArray(n)) {
    var a = n.length;
    for (e = 0; e < a; e++) n[e] && (t = go(n[e])) && (r && (r += " "), r += t);
  } else for (t in n) n[t] && (r && (r += " "), r += t);
  return r;
}
function FA() {
  for (var n, e, t = 0, r = "", a = arguments.length; t < a; t++) (n = arguments[t]) && (e = go(n)) && (r && (r += " "), r += e);
  return r;
}
function hi(n) {
  return typeof n == "object" ? FA(n) : n ?? "";
}
const gi = [...` 	
\r\f \v\uFEFF`];
function KA(n, e, t) {
  var r = n == null ? "" : "" + n;
  if (e && (r = r ? r + " " + e : e), t) {
    for (var a in t)
      if (t[a])
        r = r ? r + " " + a : a;
      else if (r.length)
        for (var s = a.length, i = 0; (i = r.indexOf(a, i)) >= 0; ) {
          var o = i + s;
          (i === 0 || gi.includes(r[i - 1])) && (o === r.length || gi.includes(r[o])) ? r = (i === 0 ? "" : r.substring(0, i)) + r.substring(o + 1) : i = o;
        }
  }
  return r === "" ? null : r;
}
function Ve(n, e, t, r, a, s) {
  var i = n.__className;
  if (i !== t) {
    var o = KA(t, r, s);
    o == null ? n.removeAttribute("class") : e ? n.className = o : n.setAttribute("class", o), n.__className = t;
  } else if (s)
    for (var l in s) {
      var d = !!s[l];
      (a == null || d !== !!a[l]) && n.classList.toggle(l, d);
    }
  return s;
}
function UA(n, e) {
  var t = n.__attributes ?? (n.__attributes = {});
  t.value === (t.value = // treat null and undefined the same for the initial value
  e ?? void 0) || // @ts-expect-error
  // `progress` elements always need their value set when it's `0`
  n.value === e && (e !== 0 || n.nodeName !== "PROGRESS") || (n.value = e ?? "");
}
function T(n, e, t, r) {
  var a = n.__attributes ?? (n.__attributes = {});
  a[e] !== (a[e] = t) && (e === "style" && "__styles" in n && (n.__styles = {}), e === "loading" && (n[Fl] = t), t == null ? n.removeAttribute(e) : typeof t != "string" && VA(n).includes(e) ? n[e] = t : n.setAttribute(e, t));
}
var mi = /* @__PURE__ */ new Map();
function VA(n) {
  var e = mi.get(n.nodeName);
  if (e) return e;
  mi.set(n.nodeName, e = []);
  for (var t, r = n, a = Element.prototype; a !== r; ) {
    t = Vi(r);
    for (var s in t)
      t[s].set && e.push(s);
    r = Ps(r);
  }
  return e;
}
function Ar(n, e, t, r) {
  var a = n.__styles ?? (n.__styles = {});
  a[e] !== t && (a[e] = t, t == null ? n.style.removeProperty(e) : n.style.setProperty(e, t, ""));
}
function wi(n, e, t = e) {
  HA(n, "input", (r) => {
    var a = r ? n.defaultValue : n.value;
    if (a = qn(n) ? Zn(a) : a, t(a), a !== (a = e())) {
      var s = n.selectionStart, i = n.selectionEnd;
      n.value = a ?? "", i !== null && (n.selectionStart = s, n.selectionEnd = Math.min(i, n.value.length));
    }
  }), // If we are hydrating and the value has since changed,
  // then use the updated value from the input instead.
  // If defaultValue is set, then value == defaultValue
  // TODO Svelte 6: remove input.value check and set to empty string?
  nr(e) == null && n.value && t(qn(n) ? Zn(n.value) : n.value), Ss(() => {
    var r = e();
    qn(n) && r === Zn(n.value) || n.type === "date" && !r && !n.value || r !== n.value && (n.value = r ?? "");
  });
}
function qn(n) {
  var e = n.type;
  return e === "number" || e === "range";
}
function Zn(n) {
  return n === "" ? null : +n;
}
function bi(n, e) {
  return n === e || (n == null ? void 0 : n[fa]) === e;
}
function vt(n = {}, e, t, r) {
  return Yn(() => {
    var a, s;
    return Ss(() => {
      a = s, s = [], nr(() => {
        n !== t(...s) && (e(n, ...s), a && bi(t(...a), n) && e(null, ...a));
      });
    }), () => {
      Rn(() => {
        s && bi(t(...s), n) && e(null, ...s);
      });
    };
  }), n;
}
function mo(n) {
  Ot === null && RA(), Pt(() => {
    const e = nr(n);
    if (typeof e == "function") return (
      /** @type {() => void} */
      e
    );
  });
}
const qA = {
  get(n, e) {
    if (!n.exclude.includes(e))
      return n.props[e];
  },
  set(n, e) {
    return !1;
  },
  getOwnPropertyDescriptor(n, e) {
    if (!n.exclude.includes(e) && e in n.props)
      return {
        enumerable: !0,
        configurable: !0,
        value: n.props[e]
      };
  },
  has(n, e) {
    return n.exclude.includes(e) ? !1 : e in n.props;
  },
  ownKeys(n) {
    return Reflect.ownKeys(n.props).filter((e) => !n.exclude.includes(e));
  }
};
// @__NO_SIDE_EFFECTS__
function ZA(n, e, t) {
  return new Proxy(
    { props: n, exclude: e },
    qA
  );
}
function gr(n, e, t, r) {
  var a;
  a = /** @type {V} */
  n[e];
  var s = (
    /** @type {V} */
    r
  ), i = !0, o = () => (i && (i = !1, s = /** @type {V} */
  r), s);
  a === void 0 && r !== void 0 && (a = o());
  var l;
  return l = () => {
    var d = (
      /** @type {V} */
      n[e]
    );
    return d === void 0 ? o() : (i = !0, d);
  }, l;
}
const JA = "5";
typeof window < "u" && (window.__svelte || (window.__svelte = { v: /* @__PURE__ */ new Set() })).v.add(JA);
const xi = {
  /** Gremory house style: glowing white on near-black glass; the white spin arrow flashes crimson while pressed or spinning */
  gremory: {
    name: "gremory",
    accent: "#f4f1f7",
    accentInk: "#0d0b12",
    accentSoft: "rgba(255, 255, 255, 0.14)",
    surface: "rgba(10, 9, 14, 0.8)",
    surfaceRaised: "rgba(30, 28, 38, 0.94)",
    line: "rgba(255, 255, 255, 0.12)",
    text: "#ffffff",
    muted: "rgba(255, 255, 255, 0.62)",
    danger: "#ffc65c",
    success: "#7ee0a8",
    glow: "rgba(255, 255, 255, 0.45)",
    neon: "#ffffff",
    glyph: "#ffffff",
    glyphActive: "#e0163f",
    spinFace: "radial-gradient(circle at 50% 30%, #2b2833 0%, #141218 55%, #07060a 100%)"
  },
  /** woodland (Foraging Funguy): a bark-brown bar with an ink outline and hard shadows, cream lettering, gold wins,
   *  no neon or glow (its look is in GremoryHud's [data-theme='forest'] styles). A game gives the spin button's face
   *  its own picture with `spinFace` */
  forest: {
    name: "forest",
    accent: "#fff4e8",
    accentInk: "#0e0300",
    accentSoft: "rgba(255, 244, 232, 0.16)",
    surface: "rgba(58, 36, 20, 0.96)",
    surfaceRaised: "rgba(52, 33, 19, 0.98)",
    line: "rgba(122, 78, 43, 0.6)",
    text: "#fff4e8",
    muted: "rgba(255, 244, 232, 0.68)",
    danger: "#ffd23f",
    success: "#9be27a",
    glow: "rgba(0, 0, 0, 0)",
    neon: "#7a4e2b",
    glyph: "#fff4e8",
    glyphActive: "#ffd23f"
  },
  /** laid-back (HighGUY): the forest bar's drawn shape and phone layout, recoloured in deep green with smoky purple
   *  rims and warm amber, soft glows instead of hard shadows, slow easing and a slow haze drifting up from behind
   *  the bar (GremoryHud's [data-variant='haze'] styles) */
  haze: {
    name: "haze",
    look: "forest",
    accent: "#f3e6cc",
    accentInk: "#0c0912",
    accentSoft: "rgba(255, 200, 120, 0.16)",
    surface: "rgba(22, 34, 28, 0.95)",
    surfaceRaised: "rgba(32, 27, 44, 0.97)",
    line: "rgba(150, 120, 190, 0.38)",
    text: "#f3ecdf",
    muted: "rgba(236, 226, 242, 0.66)",
    danger: "#ffbe5c",
    success: "#a3e3a0",
    glow: "rgba(170, 130, 230, 0.35)",
    neon: "#7d63a6",
    glyph: "#f3ecdf",
    glyphActive: "#ffbe5c"
  }
}, WA = (n) => typeof n == "string" ? xi[n] : n ?? xi.gremory, _A = (n) => [
  `--hud-accent:${n.accent}`,
  `--hud-accent-ink:${n.accentInk}`,
  `--hud-accent-soft:${n.accentSoft}`,
  `--hud-surface:${n.surface}`,
  `--hud-raised:${n.surfaceRaised}`,
  `--hud-line:${n.line}`,
  `--hud-text:${n.text}`,
  `--hud-muted:${n.muted}`,
  `--hud-danger:${n.danger}`,
  `--hud-success:${n.success}`,
  `--hud-glow:${n.glow}`,
  `--hud-neon:${n.neon ?? n.accent}`,
  `--hud-glyph:${n.glyph ?? n.accentInk}`,
  `--hud-glyph-active:${n.glyphActive ?? n.glyph ?? n.accentInk}`,
  ...n.spinFace ? [`--hud-spin-face:${n.spinFace}`] : [],
  ...n.titleFont ? [`--hud-title-font:'${n.titleFont}'`, `--hud-title-weight:${n.titleWeight ?? 400}`] : []
].join(";");
function mr(n) {
  if (n === void 0)
    throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
  return n;
}
function wo(n, e) {
  n.prototype = Object.create(e.prototype), n.prototype.constructor = n, n.__proto__ = e;
}
/*!
 * GSAP 3.15.1
 * https://gsap.com
 *
 * @license Copyright 2008-2026, GreenSock. All rights reserved.
 * Subject to the terms at https://gsap.com/standard-license
 * @author: Jack Doyle, jack@greensock.com
*/
var Vt = {
  autoSleep: 120,
  force3D: "auto",
  nullTargetWarn: 1,
  units: {
    lineHeight: ""
  }
}, Ga = {
  duration: 0.5,
  overwrite: !1,
  delay: 0
}, Os, xt, Ze, er = 1e8, Ye = 1 / er, vs = Math.PI * 2, $A = vs / 4, ed = 0, bo = Math.sqrt, td = Math.cos, rd = Math.sin, bt = function(e) {
  return typeof e == "string";
}, st = function(e) {
  return typeof e == "function";
}, Br = function(e) {
  return typeof e == "number";
}, Hs = function(e) {
  return typeof e > "u";
}, pr = function(e) {
  return typeof e == "object";
}, Ht = function(e) {
  return e !== !1;
}, Ys = function() {
  return typeof window < "u";
}, _a = function(e) {
  return st(e) || bt(e);
}, xo = typeof ArrayBuffer == "function" && ArrayBuffer.isView || function() {
}, Dt = Array.isArray, ad = /random\([^)]+\)/g, nd = /,\s*/g, yi = /(?:-?\.?\d|\.)+/gi, yo = /[-+=.]*\d+[.e\-+]*\d*[e\-+]*\d*/g, ca = /[-+=.]*\d+[.e-]*\d*[a-z%]*/g, Jn = /[-+=.]*\d+\.?\d*(?:e-|e\+)?\d*/gi, ko = /[+-]=-?[.\d]+/, sd = /[^,'"\[\]\s]+/gi, id = /^[+\-=e\s\d]*\d+[.\d]*([a-z]*|%)\s*$/i, et, dr, fs, Gs, qt = {}, mn = {}, Bo, Co = function(e) {
  return (mn = ma(e, qt)) && Qt;
}, Ts = function(e, t) {
  return console.warn("Invalid property", e, "set to", t, "Missing plugin? gsap.registerPlugin()");
}, Ta = function(e, t) {
  return !t && console.warn(e);
}, Do = function(e, t) {
  return e && (qt[e] = t) && mn && (mn[e] = t) || qt;
}, Qa = function() {
  return 0;
}, od = {
  suppressEvents: !0,
  isStart: !0,
  kill: !1
}, nn = {
  suppressEvents: !0,
  kill: !1
}, ld = {
  suppressEvents: !0
}, Qs = {}, Yr = [], us = {}, Mo, Xt = {}, Wn = {}, ki = 30, sn = [], js = "", Ns = function(e) {
  var t = e[0], r, a;
  if (pr(t) || st(t) || (e = [e]), !(r = (t._gsap || {}).harness)) {
    for (a = sn.length; a-- && !sn[a].targetTest(t); )
      ;
    r = sn[a];
  }
  for (a = e.length; a--; )
    e[a] && (e[a]._gsap || (e[a]._gsap = new Zo(e[a], r))) || e.splice(a, 1);
  return e;
}, $r = function(e) {
  return e._gsap || Ns(tr(e))[0]._gsap;
}, zo = function(e, t, r) {
  return (r = e[t]) && st(r) ? e[t]() : Hs(r) && e.getAttribute && e.getAttribute(t) || r;
}, Yt = function(e, t) {
  return (e = e.split(",")).forEach(t) || e;
}, lt = function(e) {
  return Math.round(e * 1e5) / 1e5 || 0;
}, $e = function(e) {
  return Math.round(e * 1e7) / 1e7 || 0;
}, ua = function(e, t) {
  var r = t.charAt(0), a = parseFloat(t.substr(2));
  return e = parseFloat(e), r === "+" ? e + a : r === "-" ? e - a : r === "*" ? e * a : e / a;
}, Ad = function(e, t) {
  for (var r = t.length, a = 0; e.indexOf(t[a]) < 0 && ++a < r; )
    ;
  return a < r;
}, wn = function() {
  var e = Yr.length, t = Yr.slice(0), r, a;
  for (us = {}, Yr.length = 0, r = 0; r < e; r++)
    a = t[r], a && a._lazy && (a.render(a._lazy[0], a._lazy[1], !0)._lazy = 0);
}, Ls = function(e) {
  return !!(e._initted || e._startAt || e.add);
}, Po = function(e, t, r, a) {
  Yr.length && !xt && wn(), e.render(t, r, !!(xt && t < 0 && Ls(e))), Yr.length && !xt && wn();
}, Eo = function(e) {
  var t = parseFloat(e);
  return (t || t === 0) && (e + "").match(sd).length < 2 ? t : bt(e) ? e.trim() : e;
}, Ro = function(e) {
  return e;
}, Zt = function(e, t) {
  for (var r in t)
    r in e || (e[r] = t[r]);
  return e;
}, dd = function(e) {
  return function(t, r) {
    for (var a in r)
      a in t || a === "duration" && e || a === "ease" || (t[a] = r[a]);
  };
}, ma = function(e, t) {
  for (var r in t)
    e[r] = t[r];
  return e;
}, Bi = function n(e, t) {
  for (var r in t)
    r !== "__proto__" && r !== "constructor" && r !== "prototype" && (e[r] = pr(t[r]) ? n(e[r] || (e[r] = {}), t[r]) : t[r]);
  return e;
}, bn = function(e, t) {
  var r = {}, a;
  for (a in e)
    a in t || (r[a] = e[a]);
  return r;
}, Ia = function(e) {
  var t = e.parent || et, r = e.keyframes ? dd(Dt(e.keyframes)) : Zt;
  if (Ht(e.inherit))
    for (; t; )
      r(e, t.vars.defaults), t = t.parent || t._dp;
  return e;
}, cd = function(e, t) {
  for (var r = e.length, a = r === t.length; a && r-- && e[r] === t[r]; )
    ;
  return r < 0;
}, So = function(e, t, r, a, s) {
  var i = e[a], o;
  if (s)
    for (o = t[s]; i && i[s] > o; )
      i = i._prev;
  return i ? (t._next = i._next, i._next = t) : (t._next = e[r], e[r] = t), t._next ? t._next._prev = t : e[a] = t, t._prev = i, t.parent = t._dp = e, t;
}, Gn = function(e, t, r, a) {
  r === void 0 && (r = "_first"), a === void 0 && (a = "_last");
  var s = t._prev, i = t._next;
  s ? s._next = i : e[r] === t && (e[r] = i), i ? i._prev = s : e[a] === t && (e[a] = s), t._next = t._prev = t.parent = null;
}, jr = function(e, t) {
  e.parent && (!t || e.parent.autoRemoveChildren) && e.parent.remove && e.parent.remove(e), e._act = 0;
}, ea = function(e, t) {
  if (e && (!t || t._end > e._dur || t._start < 0))
    for (var r = e; r; )
      r._dirty = 1, r = r.parent;
  return e;
}, vd = function(e) {
  for (var t = e.parent; t && t.parent; )
    t._dirty = 1, t.totalDuration(), t = t.parent;
  return e;
}, ps = function(e, t, r, a) {
  return e._startAt && (xt ? e._startAt.revert(nn) : e.vars.immediateRender && !e.vars.autoRevert || e._startAt.render(t, !0, a));
}, fd = function n(e) {
  return !e || e._ts && n(e.parent);
}, Ci = function(e) {
  return e._repeat ? wa(e._tTime, e = e.duration() + e._rDelay) * e : 0;
}, wa = function(e, t) {
  var r = Math.floor(e = $e(e / t));
  return e && r === e ? r - 1 : r;
}, xn = function(e, t) {
  return (e - t._start) * t._ts + (t._ts >= 0 ? 0 : t._dirty ? t.totalDuration() : t._tDur);
}, Tn = function(e) {
  return e._end = $e(e._start + (e._tDur / Math.abs(e._ts || e._rts || Ye) || 0));
}, Qn = function(e, t) {
  var r = e._dp;
  return r && r.smoothChildTiming && e._ts && (e._start = $e(r._time - (e._ts > 0 ? t / e._ts : ((e._dirty ? e.totalDuration() : e._tDur) - t) / -e._ts)), Tn(e), r._dirty || ea(r, e)), e;
}, Io = function(e, t) {
  var r;
  if ((t._time || !t._dur && t._initted || t._start < e._time && (t._dur || !t.add)) && (r = xn(e.rawTime(), t), (!t._dur || Za(0, t.totalDuration(), r) - t._tTime > Ye) && t.render(r, !0)), ea(e, t)._dp && e._initted && e._time >= e._dur && e._ts) {
    if (e._dur < e.duration())
      for (r = e; r._dp; )
        r.rawTime() >= 0 && r.totalTime(r._tTime), r = r._dp;
    e._zTime = -Ye;
  }
}, cr = function(e, t, r, a) {
  return t.parent && jr(t), t._start = $e((Br(r) ? r : !r && yn(t) && (!e._last || e._last._start >= e._time) ? e._last ? e._last._start : e._time : r || e !== et ? _t(e, r, t) : e._time) + t._delay), t._end = $e(t._start + (t.totalDuration() / Math.abs(t.timeScale()) || 0)), So(e, t, "_first", "_last", e._sort ? "_start" : 0), yn(t) || (e._recent = t), a || Io(e, t), e._ts < 0 && Qn(e, e._tTime), e;
}, Oo = function(e, t) {
  return (qt.ScrollTrigger || Ts("scrollTrigger", t)) && qt.ScrollTrigger.create(t, e);
}, Ho = function(e, t, r, a, s) {
  if (Fs(e, t, s), !e._initted)
    return 1;
  if (!r && e._pt && !xt && (e._dur && e.vars.lazy !== !1 || !e._dur && e.vars.lazy) && Mo !== Ft.frame)
    return Yr.push(e), e._lazy = [s, a], 1;
}, ud = function n(e) {
  var t = e.parent;
  return t && t._ts && t._initted && !t._lock && (t.rawTime() < 0 || n(t));
}, yn = function(e) {
  var t = e.data;
  return t === "isFromStart" || t === "isStart";
}, pd = function(e, t, r, a) {
  var s = e.ratio, i = t < 0 || !t && (!e._start && ud(e) && !(!e._initted && yn(e)) || (e._ts < 0 || e._dp._ts < 0) && !yn(e)) ? 0 : 1, o = e._rDelay, l = 0, d, c, v;
  if (o && e._repeat && (l = Za(0, e._tDur, t), c = wa(l, o), e._yoyo && c & 1 && (i = 1 - i), c !== wa(e._tTime, o) && (s = 1 - i, e.vars.repeatRefresh && e._initted && e.invalidate())), i !== s || xt || a || e._zTime === Ye || !t && e._zTime) {
    if (!e._initted && Ho(e, t, a, r, l))
      return;
    for (v = e._zTime, e._zTime = t || (r ? Ye : 0), r || (r = t && !v), e.ratio = i, e._from && (i = 1 - i), e._time = 0, e._tTime = l, d = e._pt; d; )
      d.r(i, d.d), d = d._next;
    t < 0 && ps(e, t, r, !0), e._onUpdate && !r && Kt(e, "onUpdate"), l && e._repeat && !r && e.parent && Kt(e, "onRepeat"), (t >= e._tDur || t < 0) && e.ratio === i && (i && jr(e, 1), !r && !xt && (Kt(e, i ? "onComplete" : "onReverseComplete", !0), e._prom && e._prom()));
  } else e._zTime || (e._zTime = t);
}, hd = function(e, t, r) {
  var a;
  if (r > t)
    for (a = e._first; a && a._start <= r; ) {
      if (a.data === "isPause" && a._start > t)
        return a;
      a = a._next;
    }
  else
    for (a = e._last; a && a._start >= r; ) {
      if (a.data === "isPause" && a._start < t)
        return a;
      a = a._prev;
    }
}, ba = function(e, t, r, a) {
  var s = e._repeat, i = $e(t) || 0, o = e._tTime / e._tDur;
  return o && !a && (e._time *= i / e._dur), e._dur = i, e._tDur = s ? s < 0 ? 1e10 : $e(i * (s + 1) + e._rDelay * s) : i, o > 0 && !a && Qn(e, e._tTime = e._tDur * o), e.parent && Tn(e), r || ea(e.parent, e), e;
}, Di = function(e) {
  return e instanceof It ? ea(e) : ba(e, e._dur);
}, gd = {
  _start: 0,
  endTime: Qa,
  totalDuration: Qa
}, _t = function n(e, t, r) {
  var a = e.labels, s = e._recent || gd, i = e.duration() >= er ? s.endTime(!1) : e._dur, o, l, d;
  return bt(t) && (isNaN(t) || t in a) ? (l = t.charAt(0), d = t.substr(-1) === "%", o = t.indexOf("="), l === "<" || l === ">" ? (o >= 0 && (t = t.replace(/=/, "")), (l === "<" ? s._start : s.endTime(s._repeat >= 0)) + (parseFloat(t.substr(1)) || 0) * (d ? (o < 0 ? s : r).totalDuration() / 100 : 1)) : o < 0 ? (t in a || (a[t] = i), a[t]) : (l = parseFloat(t.charAt(o - 1) + t.substr(o + 1)), d && r && (l = l / 100 * (Dt(r) ? r[0] : r).totalDuration()), o > 1 ? n(e, t.substr(0, o - 1), r) + l : i + l)) : t == null ? i : +t;
}, Oa = function(e, t, r) {
  var a = Br(t[1]), s = (a ? 2 : 1) + (e < 2 ? 0 : 1), i = t[s], o, l;
  if (a && (i.duration = t[1]), i.parent = r, e) {
    for (o = i, l = r; l && !("immediateRender" in o); )
      o = l.vars.defaults || {}, l = Ht(l.vars.inherit) && l.parent;
    i.immediateRender = Ht(o.immediateRender), e < 2 ? i.runBackwards = 1 : i.startAt = t[s - 1];
  }
  return new ft(t[0], i, t[s + 1]);
}, Xr = function(e, t) {
  return e || e === 0 ? t(e) : t;
}, Za = function(e, t, r) {
  return r < e ? e : r > t ? t : r;
}, Ct = function(e, t) {
  return !bt(e) || !(t = id.exec(e)) ? "" : t[1];
}, md = function(e, t, r) {
  return Xr(r, function(a) {
    return Za(e, t, a);
  });
}, hs = [].slice, Yo = function(e, t) {
  return e && pr(e) && "length" in e && (!t && !e.length || e.length - 1 in e && pr(e[0])) && !e.nodeType && e !== dr;
}, wd = function(e, t, r) {
  return r === void 0 && (r = []), e.forEach(function(a) {
    var s;
    return bt(a) && !t || Yo(a, 1) ? (s = r).push.apply(s, tr(a)) : r.push(a);
  }) || r;
}, tr = function(e, t, r) {
  return Ze && !t && Ze.selector ? Ze.selector(e) : bt(e) && !r && (fs || !xa()) ? hs.call((t || Gs).querySelectorAll(e), 0) : Dt(e) ? wd(e, r) : Yo(e) ? hs.call(e, 0) : e ? [e] : [];
}, gs = function(e) {
  return e = tr(e)[0] || Ta("Invalid scope") || {}, function(t) {
    var r = e.current || e.nativeElement || e;
    return tr(t, r.querySelectorAll ? r : r === e ? Ta("Invalid scope") || Gs.createElement("div") : e);
  };
}, Go = function(e) {
  return e.sort(function() {
    return 0.5 - Math.random();
  });
}, To = function(e) {
  if (st(e))
    return e;
  var t = pr(e) ? e : {
    each: e
  }, r = ta(t.ease), a = t.from || 0, s = parseFloat(t.base) || 0, i = {}, o = a > 0 && a < 1, l = isNaN(a) || o, d = t.axis, c = a, v = a;
  return bt(a) ? c = v = {
    center: 0.5,
    edges: 0.5,
    end: 1
  }[a] || 0 : !o && l && (c = a[0], v = a[1]), function(f, u, g) {
    var p = (g || t).length, m = i[p], w, y, C, D, k, S, x, P, M;
    if (!m) {
      if (M = t.grid === "auto" ? 0 : (t.grid || [1, er])[1], !M) {
        for (x = -er; x < (x = g[M++].getBoundingClientRect().left) && M < p; )
          ;
        M < p && M--;
      }
      for (m = i[p] = [], w = l ? Math.min(M, p) * c - 0.5 : a % M, y = M === er ? 0 : l ? p * v / M - 0.5 : a / M | 0, x = 0, P = er, S = 0; S < p; S++)
        C = S % M - w, D = y - (S / M | 0), m[S] = k = d ? Math.abs(d === "y" ? D : C) : bo(C * C + D * D), k > x && (x = k), k < P && (P = k);
      a === "random" && Go(m), m.max = x - P, m.min = P, m.v = p = (parseFloat(t.amount) || parseFloat(t.each) * (M > p ? p - 1 : d ? d === "y" ? p / M : M : Math.max(M, p / M)) || 0) * (a === "edges" ? -1 : 1), m.b = p < 0 ? s - p : s, m.u = Ct(t.amount || t.each) || 0, r = r && p < 0 ? Sd(r) : r;
    }
    return p = (m[f] - m.min) / m.max || 0, $e(m.b + (r ? r(p) : p) * m.v) + m.u;
  };
}, ms = function(e) {
  var t = Math.pow(10, ((e + "").split(".")[1] || "").length);
  return function(r) {
    var a = $e(Math.round(parseFloat(r) / e) * e * t);
    return (a - a % 1) / t + (Br(r) ? 0 : Ct(r));
  };
}, Qo = function(e, t) {
  var r = Dt(e), a, s;
  return !r && pr(e) && (a = r = e.radius || er, e.values ? (e = tr(e.values), (s = !Br(e[0])) && (a *= a)) : e = ms(e.increment)), Xr(t, r ? st(e) ? function(i) {
    return s = e(i), Math.abs(s - i) <= a ? s : i;
  } : function(i) {
    for (var o = parseFloat(s ? i.x : i), l = parseFloat(s ? i.y : 0), d = er, c = 0, v = e.length, f, u; v--; )
      s ? (f = e[v].x - o, u = e[v].y - l, f = f * f + u * u) : f = Math.abs(e[v] - o), f < d && (d = f, c = v);
    return c = !a || d <= a ? e[c] : i, s || c === i || Br(i) ? c : c + Ct(i);
  } : ms(e));
}, jo = function(e, t, r, a) {
  return Xr(Dt(e) ? !t : r === !0 ? !!(r = 0) : !a, function() {
    return Dt(e) ? e[~~(Math.random() * e.length)] : (r = r || 1e-5) && (a = r < 1 ? Math.pow(10, (r + "").length - 2) : 1) && Math.floor(Math.round((e - r / 2 + Math.random() * (t - e + r * 0.99)) / r) * r * a) / a;
  });
}, bd = function() {
  for (var e = arguments.length, t = new Array(e), r = 0; r < e; r++)
    t[r] = arguments[r];
  return function(a) {
    return t.reduce(function(s, i) {
      return i(s);
    }, a);
  };
}, xd = function(e, t) {
  return function(r) {
    return e(parseFloat(r)) + (t || Ct(r));
  };
}, yd = function(e, t, r) {
  return Lo(e, t, 0, 1, r);
}, No = function(e, t, r) {
  return Xr(r, function(a) {
    return e[~~t(a)];
  });
}, kd = function n(e, t, r) {
  var a = t - e;
  return Dt(e) ? No(e, n(0, e.length), t) : Xr(r, function(s) {
    return (a + (s - e) % a) % a + e;
  });
}, Bd = function n(e, t, r) {
  var a = t - e, s = a * 2;
  return Dt(e) ? No(e, n(0, e.length - 1), t) : Xr(r, function(i) {
    return i = (s + (i - e) % s) % s || 0, e + (i > a ? s - i : i);
  });
}, ja = function(e) {
  return e.replace(ad, function(t) {
    var r = t.indexOf("[") + 1, a = t.substring(r || 7, r ? t.indexOf("]") : t.length - 1).split(nd);
    return jo(r ? a : +a[0], r ? 0 : +a[1], +a[2] || 1e-5);
  });
}, Lo = function(e, t, r, a, s) {
  var i = t - e, o = a - r;
  return Xr(s, function(l) {
    return r + ((l - e) / i * o || 0);
  });
}, Cd = function n(e, t, r, a) {
  var s = isNaN(e + t) ? 0 : function(u) {
    return (1 - u) * e + u * t;
  };
  if (!s) {
    var i = bt(e), o = {}, l, d, c, v, f;
    if (r === !0 && (a = 1) && (r = null), i)
      e = {
        p: e
      }, t = {
        p: t
      };
    else if (Dt(e) && !Dt(t)) {
      for (c = [], v = e.length, f = v - 2, d = 1; d < v; d++)
        c.push(n(e[d - 1], e[d]));
      v--, s = function(g) {
        g *= v;
        var p = Math.min(f, ~~g);
        return c[p](g - p);
      }, r = t;
    } else a || (e = ma(Dt(e) ? [] : {}, e));
    if (!c) {
      for (l in t)
        Xs.call(o, e, l, "get", t[l]);
      s = function(g) {
        return Vs(g, o) || (i ? e.p : e);
      };
    }
  }
  return Xr(r, s);
}, Mi = function(e, t, r) {
  var a = e.labels, s = er, i, o, l;
  for (i in a)
    o = a[i] - t, o < 0 == !!r && o && s > (o = Math.abs(o)) && (l = i, s = o);
  return l;
}, Kt = function(e, t, r) {
  var a = e.vars, s = a[t], i = Ze, o = e._ctx, l, d, c;
  if (s)
    return l = a[t + "Params"], d = a.callbackScope || e, r && Yr.length && wn(), o && (Ze = o), c = l ? s.apply(d, l) : s.call(d), Ze = i, c;
}, Ea = function(e) {
  return jr(e), e.scrollTrigger && e.scrollTrigger.kill(!!xt), e.progress() < 1 && Kt(e, "onInterrupt"), e;
}, va, Xo = [], Fo = function(e) {
  if (e)
    if (e = !e.name && e.default || e, Ys() || e.headless) {
      var t = e.name, r = st(e), a = t && !r && e.init ? function() {
        this._props = [];
      } : e, s = {
        init: Qa,
        render: Vs,
        add: Xs,
        kill: Ld,
        modifier: Nd,
        rawVars: 0
      }, i = {
        targetTest: 0,
        get: 0,
        getSetter: Us,
        aliases: {},
        register: 0
      };
      if (xa(), e !== a) {
        if (Xt[t])
          return;
        Zt(a, Zt(bn(e, s), i)), ma(a.prototype, ma(s, bn(e, i))), Xt[a.prop = t] = a, e.targetTest && (sn.push(a), Qs[t] = 1), t = (t === "css" ? "CSS" : t.charAt(0).toUpperCase() + t.substr(1)) + "Plugin";
      }
      Do(t, a), e.register && e.register(Qt, a, Gt);
    } else
      Xo.push(e);
}, Ne = 255, Ra = {
  aqua: [0, Ne, Ne],
  lime: [0, Ne, 0],
  silver: [192, 192, 192],
  black: [0, 0, 0],
  maroon: [128, 0, 0],
  teal: [0, 128, 128],
  blue: [0, 0, Ne],
  navy: [0, 0, 128],
  white: [Ne, Ne, Ne],
  olive: [128, 128, 0],
  yellow: [Ne, Ne, 0],
  orange: [Ne, 165, 0],
  gray: [128, 128, 128],
  purple: [128, 0, 128],
  green: [0, 128, 0],
  red: [Ne, 0, 0],
  pink: [Ne, 192, 203],
  cyan: [0, Ne, Ne],
  transparent: [Ne, Ne, Ne, 0]
}, _n = function(e, t, r) {
  return e += e < 0 ? 1 : e > 1 ? -1 : 0, (e * 6 < 1 ? t + (r - t) * e * 6 : e < 0.5 ? r : e * 3 < 2 ? t + (r - t) * (2 / 3 - e) * 6 : t) * Ne + 0.5 | 0;
}, Ko = function(e, t, r) {
  var a = e ? Br(e) ? [e >> 16, e >> 8 & Ne, e & Ne] : 0 : Ra.black, s, i, o, l, d, c, v, f, u, g;
  if (!a) {
    if (e.substr(-1) === "," && (e = e.substr(0, e.length - 1)), Ra[e])
      a = Ra[e];
    else if (e.charAt(0) === "#") {
      if (e.length < 6 && (s = e.charAt(1), i = e.charAt(2), o = e.charAt(3), e = "#" + s + s + i + i + o + o + (e.length === 5 ? e.charAt(4) + e.charAt(4) : "")), e.length === 9)
        return a = parseInt(e.substr(1, 6), 16), [a >> 16, a >> 8 & Ne, a & Ne, parseInt(e.substr(7), 16) / 255];
      e = parseInt(e.substr(1), 16), a = [e >> 16, e >> 8 & Ne, e & Ne];
    } else if (e.substr(0, 3) === "hsl") {
      if (a = g = e.match(yi), !t)
        l = +a[0] % 360 / 360, d = +a[1] / 100, c = +a[2] / 100, i = c <= 0.5 ? c * (d + 1) : c + d - c * d, s = c * 2 - i, a.length > 3 && (a[3] *= 1), a[0] = _n(l + 1 / 3, s, i), a[1] = _n(l, s, i), a[2] = _n(l - 1 / 3, s, i);
      else if (~e.indexOf("="))
        return a = e.match(yo), r && a.length < 4 && (a[3] = 1), a;
    } else
      a = e.match(yi) || Ra.transparent;
    a = a.map(Number);
  }
  return t && !g && (s = a[0] / Ne, i = a[1] / Ne, o = a[2] / Ne, v = Math.max(s, i, o), f = Math.min(s, i, o), c = (v + f) / 2, v === f ? l = d = 0 : (u = v - f, d = c > 0.5 ? u / (2 - v - f) : u / (v + f), l = v === s ? (i - o) / u + (i < o ? 6 : 0) : v === i ? (o - s) / u + 2 : (s - i) / u + 4, l *= 60), a[0] = ~~(l + 0.5), a[1] = ~~(d * 100 + 0.5), a[2] = ~~(c * 100 + 0.5)), r && a.length < 4 && (a[3] = 1), a;
}, Uo = function(e) {
  var t = [], r = [], a = -1;
  return e.split(Gr).forEach(function(s) {
    var i = s.match(ca) || [];
    t.push.apply(t, i), r.push(a += i.length + 1);
  }), t.c = r, t;
}, zi = function(e, t, r) {
  var a = "", s = (e + a).match(Gr), i = t ? "hsla(" : "rgba(", o = 0, l, d, c, v;
  if (!s)
    return e;
  if (s = s.map(function(f) {
    return (f = Ko(f, t, 1)) && i + (t ? f[0] + "," + f[1] + "%," + f[2] + "%," + f[3] : f.join(",")) + ")";
  }), r && (c = Uo(e), l = r.c, l.join(a) !== c.c.join(a)))
    for (d = e.replace(Gr, "1").split(ca), v = d.length - 1; o < v; o++)
      a += d[o] + (~l.indexOf(o) ? s.shift() || i + "0,0,0,0)" : (c.length ? c : s.length ? s : r).shift());
  if (!d)
    for (d = e.split(Gr), v = d.length - 1; o < v; o++)
      a += d[o] + s[o];
  return a + d[v];
}, Gr = (function() {
  var n = "(?:\\b(?:(?:rgb|rgba|hsl|hsla)\\(.+?\\))|\\B#(?:[0-9a-f]{3,4}){1,2}\\b", e;
  for (e in Ra)
    n += "|" + e + "\\b";
  return new RegExp(n + ")", "gi");
})(), Dd = /hsl[a]?\(/, Vo = function(e) {
  var t = e.join(" "), r;
  if (Gr.lastIndex = 0, Gr.test(t))
    return r = Dd.test(t), e[1] = zi(e[1], r), e[0] = zi(e[0], r, Uo(e[1])), !0;
}, Na, Ft = (function() {
  var n = Date.now, e = 500, t = 33, r = n(), a = r, s = 1e3 / 240, i = s, o = [], l, d, c, v, f, u, g = function p(m) {
    var w = n() - a, y = m === !0, C, D, k, S;
    if ((w > e || w < 0) && (r += w - t), a += w, k = a - r, C = k - i, (C > 0 || y) && (S = ++v.frame, f = k - v.time * 1e3, v.time = k = k / 1e3, i += C + (C >= s ? 0 : s - C), D = 1), y || (l = d(p)), D)
      for (u = 0; u < o.length; u++)
        o[u](k, f, S, m);
  };
  return v = {
    time: 0,
    frame: 0,
    tick: function() {
      g(!0);
    },
    deltaRatio: function(m) {
      return f / (1e3 / (m || 60));
    },
    wake: function() {
      Bo && (!fs && Ys() && (dr = fs = window, Gs = dr.document || {}, qt.gsap = Qt, (dr.gsapVersions || (dr.gsapVersions = [])).push(Qt.version), Co(mn || dr.GreenSockGlobals || !dr.gsap && dr || {}), Xo.forEach(Fo)), c = typeof requestAnimationFrame < "u" && requestAnimationFrame, l && v.sleep(), d = c || function(m) {
        return setTimeout(m, i - v.time * 1e3 + 1 | 0);
      }, Na = 1, g(2));
    },
    sleep: function() {
      (c ? cancelAnimationFrame : clearTimeout)(l), Na = 0, d = Qa;
    },
    lagSmoothing: function(m, w) {
      e = m || 1 / 0, t = Math.min(w || 33, e);
    },
    fps: function(m) {
      s = 1e3 / (m || 240), i = v.time * 1e3 + s;
    },
    add: function(m, w, y) {
      var C = w ? function(D, k, S, x) {
        m(D, k, S, x), v.remove(C);
      } : m;
      return v.remove(m), o[y ? "unshift" : "push"](C), xa(), C;
    },
    remove: function(m, w) {
      ~(w = o.indexOf(m)) && o.splice(w, 1) && u >= w && u--;
    },
    _listeners: o
  }, v;
})(), xa = function() {
  return !Na && Ft.wake();
}, De = {}, Md = /^[\d.\-M][\d.\-,\s]/, zd = /["']/g, Pd = function(e) {
  for (var t = {}, r = e.substr(1, e.length - 3).split(":"), a = r[0], s = 1, i = r.length, o, l, d; s < i; s++)
    l = r[s], o = s !== i - 1 ? l.lastIndexOf(",") : l.length, d = l.substr(0, o), t[a] = isNaN(d) ? d.replace(zd, "").trim() : +d, a = l.substr(o + 1).trim();
  return t;
}, Ed = function(e) {
  var t = e.indexOf("(") + 1, r = e.indexOf(")"), a = e.indexOf("(", t);
  return e.substring(t, ~a && a < r ? e.indexOf(")", r + 1) : r);
}, Rd = function(e) {
  var t = (e + "").split("("), r = De[t[0]];
  return r && t.length > 1 && r.config ? r.config.apply(null, ~e.indexOf("{") ? [Pd(t[1])] : Ed(e).split(",").map(Eo)) : De._CE && Md.test(e) ? De._CE("", e) : r;
}, Sd = function(e) {
  return function(t) {
    return 1 - e(1 - t);
  };
}, ta = function(e, t) {
  return e && (st(e) ? e : De[e] || Rd(e)) || t;
}, sa = function(e, t, r, a) {
  r === void 0 && (r = function(l) {
    return 1 - t(1 - l);
  }), a === void 0 && (a = function(l) {
    return l < 0.5 ? t(l * 2) / 2 : 1 - t((1 - l) * 2) / 2;
  });
  var s = {
    easeIn: t,
    easeOut: r,
    easeInOut: a
  }, i;
  return Yt(e, function(o) {
    De[o] = qt[o] = s, De[i = o.toLowerCase()] = r;
    for (var l in s)
      De[i + (l === "easeIn" ? ".in" : l === "easeOut" ? ".out" : ".inOut")] = De[o + "." + l] = s[l];
  }), s;
}, qo = function(e) {
  return function(t) {
    return t < 0.5 ? (1 - e(1 - t * 2)) / 2 : 0.5 + e((t - 0.5) * 2) / 2;
  };
}, $n = function n(e, t, r) {
  var a = t >= 1 ? t : 1, s = (r || (e ? 0.3 : 0.45)) / (t < 1 ? t : 1), i = s / vs * (Math.asin(1 / a) || 0), o = function(c) {
    return c === 1 ? 1 : a * Math.pow(2, -10 * c) * rd((c - i) * s) + 1;
  }, l = e === "out" ? o : e === "in" ? function(d) {
    return 1 - o(1 - d);
  } : qo(o);
  return s = vs / s, l.config = function(d, c) {
    return n(e, d, c);
  }, l;
}, es = function n(e, t) {
  t === void 0 && (t = 1.70158);
  var r = function(i) {
    return i ? --i * i * ((t + 1) * i + t) + 1 : 0;
  }, a = e === "out" ? r : e === "in" ? function(s) {
    return 1 - r(1 - s);
  } : qo(r);
  return a.config = function(s) {
    return n(e, s);
  }, a;
};
Yt("Linear,Quad,Cubic,Quart,Quint,Strong", function(n, e) {
  var t = e < 5 ? e + 1 : e;
  sa(n + ",Power" + (t - 1), e ? function(r) {
    return Math.pow(r, t);
  } : function(r) {
    return r;
  }, function(r) {
    return 1 - Math.pow(1 - r, t);
  }, function(r) {
    return r < 0.5 ? Math.pow(r * 2, t) / 2 : 1 - Math.pow((1 - r) * 2, t) / 2;
  });
});
De.Linear.easeNone = De.none = De.Linear.easeIn;
sa("Elastic", $n("in"), $n("out"), $n());
(function(n, e) {
  var t = 1 / e, r = 2 * t, a = 2.5 * t, s = function(o) {
    return o < t ? n * o * o : o < r ? n * Math.pow(o - 1.5 / e, 2) + 0.75 : o < a ? n * (o -= 2.25 / e) * o + 0.9375 : n * Math.pow(o - 2.625 / e, 2) + 0.984375;
  };
  sa("Bounce", function(i) {
    return 1 - s(1 - i);
  }, s);
})(7.5625, 2.75);
sa("Expo", function(n) {
  return Math.pow(2, 10 * (n - 1)) * n + n * n * n * n * n * n * (1 - n);
});
sa("Circ", function(n) {
  return -(bo(1 - n * n) - 1);
});
sa("Sine", function(n) {
  return n === 1 ? 1 : -td(n * $A) + 1;
});
sa("Back", es("in"), es("out"), es());
De.SteppedEase = De.steps = qt.SteppedEase = {
  config: function(e, t) {
    e === void 0 && (e = 1);
    var r = 1 / e, a = e + (t ? 0 : 1), s = t ? 1 : 0, i = 1 - Ye;
    return function(o) {
      return ((a * Za(0, i, o) | 0) + s) * r;
    };
  }
};
Ga.ease = De["quad.out"];
Yt("onComplete,onUpdate,onStart,onRepeat,onReverseComplete,onInterrupt", function(n) {
  return js += n + "," + n + "Params,";
});
var Zo = function(e, t) {
  this.id = ed++, e._gsap = this, this.target = e, this.harness = t, this.get = t ? t.get : zo, this.set = t ? t.getSetter : Us;
}, La = /* @__PURE__ */ (function() {
  function n(t) {
    this.vars = t, this._delay = +t.delay || 0, (this._repeat = t.repeat === 1 / 0 ? -2 : t.repeat || 0) && (this._rDelay = t.repeatDelay || 0, this._yoyo = !!t.yoyo || !!t.yoyoEase), this._ts = 1, ba(this, +t.duration, 1, 1), this.data = t.data, Ze && (this._ctx = Ze, Ze.data.push(this)), Na || Ft.wake();
  }
  var e = n.prototype;
  return e.delay = function(r) {
    return r || r === 0 ? (this.parent && this.parent.smoothChildTiming && this.startTime(this._start + r - this._delay), this._delay = r, this) : this._delay;
  }, e.duration = function(r) {
    return arguments.length ? this.totalDuration(this._repeat > 0 ? r + (r + this._rDelay) * this._repeat : r) : this.totalDuration() && this._dur;
  }, e.totalDuration = function(r) {
    return arguments.length ? (this._dirty = 0, ba(this, this._repeat < 0 ? r : (r - this._repeat * this._rDelay) / (this._repeat + 1))) : this._tDur;
  }, e.totalTime = function(r, a) {
    if (xa(), !arguments.length)
      return this._tTime;
    var s = this._dp;
    if (s && s.smoothChildTiming && this._ts) {
      for (Qn(this, r), !s._dp || s.parent || Io(s, this); s && s.parent; )
        s.parent._time !== s._start + (s._ts >= 0 ? s._tTime / s._ts : (s.totalDuration() - s._tTime) / -s._ts) && s.totalTime(s._tTime, !0), s = s.parent;
      !this.parent && this._dp.autoRemoveChildren && (this._ts > 0 && r < this._tDur || this._ts < 0 && r > 0 || !this._tDur && !r) && cr(this._dp, this, this._start - this._delay);
    }
    return (this._tTime !== r || !this._dur && !a || this._initted && Math.abs(this._zTime) === Ye || !this._initted && this._dur && r || !r && !this._initted && (this.add || this._ptLookup)) && (this._ts || (this._pTime = r), Po(this, r, a)), this;
  }, e.time = function(r, a) {
    return arguments.length ? this.totalTime(Math.min(this.totalDuration(), r + Ci(this)) % (this._dur + this._rDelay) || (r ? this._dur : 0), a) : this._time;
  }, e.totalProgress = function(r, a) {
    return arguments.length ? this.totalTime(this.totalDuration() * r, a) : this.totalDuration() ? Math.min(1, this._tTime / this._tDur) : this.rawTime() >= 0 && this._initted ? 1 : 0;
  }, e.progress = function(r, a) {
    return arguments.length ? this.totalTime(this.duration() * (this._yoyo && !(this.iteration() & 1) ? 1 - r : r) + Ci(this), a) : this.duration() ? Math.min(1, this._time / this._dur) : this.rawTime() > 0 ? 1 : 0;
  }, e.iteration = function(r, a) {
    var s = this.duration() + this._rDelay;
    return arguments.length ? this.totalTime(this._time + (r - 1) * s, a) : this._repeat ? wa(this._tTime, s) + 1 : 1;
  }, e.timeScale = function(r, a) {
    if (!arguments.length)
      return this._rts === -Ye ? 0 : this._rts;
    if (this._rts === r)
      return this;
    var s = this.parent && this._ts ? xn(this.parent._time, this) : this._tTime, i = this._rts < 0;
    this._rts = +r || 0, this._ts = this._ps || r === -Ye ? 0 : this._rts;
    var o = this.totalDuration();
    return (i !== this._rts < 0 || s > 0 && s < o) && this.totalTime(Za(-Math.abs(this._delay), o, s), a !== !1), Tn(this), vd(this);
  }, e.paused = function(r) {
    if (!arguments.length)
      return this._ps;
    if (this._ps !== r)
      if (this._ps = r, r)
        this._pTime = this._tTime || Math.max(-this._delay, this.rawTime()), this._ts = this._act = 0;
      else {
        xa(), this._ts = this._rts;
        var a = this.parent && !this.parent.smoothChildTiming ? this.rawTime() : this._tTime || this._pTime, s = this.progress() === 1 && Math.abs(this._zTime) !== Ye, i;
        if (s)
          for (this._tTime -= Ye, i = this._first; i; ) {
            if (!i._dur && i._zTime < 0 && i._ts && i._start <= a + Ye) {
              s = !1;
              break;
            }
            i = i._next;
          }
        this.totalTime(a, s);
      }
    return this;
  }, e.startTime = function(r) {
    if (arguments.length) {
      this._start = $e(r);
      var a = this.parent || this._dp;
      return a && (a._sort || !this.parent) && cr(a, this, this._start - this._delay), this;
    }
    return this._start;
  }, e.endTime = function(r) {
    return this._start + (Ht(r) ? this.totalDuration() : this.duration()) / Math.abs(this._ts || 1);
  }, e.rawTime = function(r) {
    var a = this.parent || this._dp;
    return a ? r && (!this._ts || this._repeat && this._time && this.totalProgress() < 1) ? this._tTime % (this._dur + this._rDelay) : this._ts ? xn(a.rawTime(r), this) : this._tTime : this._tTime;
  }, e.revert = function(r) {
    r === void 0 && (r = ld);
    var a = xt;
    return xt = r, Ls(this) && (this.timeline && this.timeline.revert(r), this.totalTime(-0.01, r.suppressEvents)), this.data !== "nested" && r.kill !== !1 && this.kill(), xt = a, this;
  }, e.globalTime = function(r) {
    for (var a = this, s = arguments.length ? r : a.rawTime(); a; )
      s = a._start + s / (Math.abs(a._ts) || 1), a = a._dp;
    return !this.parent && this._sat ? this._sat.globalTime(r) : s;
  }, e.repeat = function(r) {
    return arguments.length ? (this._repeat = r === 1 / 0 ? -2 : r, Di(this)) : this._repeat === -2 ? 1 / 0 : this._repeat;
  }, e.repeatDelay = function(r) {
    if (arguments.length) {
      var a = this._time;
      return this._rDelay = r, Di(this), a ? this.time(a) : this;
    }
    return this._rDelay;
  }, e.yoyo = function(r) {
    return arguments.length ? (this._yoyo = r, this) : this._yoyo;
  }, e.seek = function(r, a) {
    return this.totalTime(_t(this, r), Ht(a));
  }, e.restart = function(r, a) {
    return this.play().totalTime(r ? -this._delay : 0, Ht(a)), this._dur || (this._zTime = -Ye), this;
  }, e.play = function(r, a) {
    return r != null && this.seek(r, a), this.reversed(!1).paused(!1);
  }, e.reverse = function(r, a) {
    return r != null && this.seek(r || this.totalDuration(), a), this.reversed(!0).paused(!1);
  }, e.pause = function(r, a) {
    return r != null && this.seek(r, a), this.paused(!0);
  }, e.resume = function() {
    return this.paused(!1);
  }, e.reversed = function(r) {
    return arguments.length ? (!!r !== this.reversed() && this.timeScale(-this._rts || (r ? -Ye : 0)), this) : this._rts < 0;
  }, e.invalidate = function() {
    return this._initted = this._act = 0, this._zTime = -Ye, this;
  }, e.isActive = function() {
    var r = this.parent || this._dp, a = this._start, s;
    return !!(!r || this._ts && this._initted && r.isActive() && (s = r.rawTime(!0)) >= a && s < this.endTime(!0) - Ye);
  }, e.eventCallback = function(r, a, s) {
    var i = this.vars;
    return arguments.length > 1 ? (a ? (i[r] = a, s && (i[r + "Params"] = s), r === "onUpdate" && (this._onUpdate = a)) : delete i[r], this) : i[r];
  }, e.then = function(r) {
    var a = this, s = a._prom;
    return new Promise(function(i) {
      var o = st(r) ? r : Ro, l = function() {
        var c = a.then;
        a.then = null, s && s(), st(o) && (o = o(a)) && (o.then || o === a) && (a.then = c), i(o), a.then = c;
      };
      a._initted && a.totalProgress() === 1 && a._ts >= 0 || !a._tTime && a._ts < 0 ? l() : a._prom = l;
    });
  }, e.kill = function() {
    Ea(this);
  }, n;
})();
Zt(La.prototype, {
  _time: 0,
  _start: 0,
  _end: 0,
  _tTime: 0,
  _tDur: 0,
  _dirty: 0,
  _repeat: 0,
  _yoyo: !1,
  parent: null,
  _initted: !1,
  _rDelay: 0,
  _ts: 1,
  _dp: 0,
  ratio: 0,
  _zTime: -Ye,
  _prom: 0,
  _ps: !1,
  _rts: 1
});
var It = /* @__PURE__ */ (function(n) {
  wo(e, n);
  function e(r, a) {
    var s;
    return r === void 0 && (r = {}), s = n.call(this, r) || this, s.labels = {}, s.smoothChildTiming = !!r.smoothChildTiming, s.autoRemoveChildren = !!r.autoRemoveChildren, s._sort = Ht(r.sortChildren), et && cr(r.parent || et, mr(s), a), r.reversed && s.reverse(), r.paused && s.paused(!0), r.scrollTrigger && Oo(mr(s), r.scrollTrigger), s;
  }
  var t = e.prototype;
  return t.to = function(a, s, i) {
    return Oa(0, arguments, this), this;
  }, t.from = function(a, s, i) {
    return Oa(1, arguments, this), this;
  }, t.fromTo = function(a, s, i, o) {
    return Oa(2, arguments, this), this;
  }, t.set = function(a, s, i) {
    return s.duration = 0, s.parent = this, Ia(s).repeatDelay || (s.repeat = 0), s.immediateRender = !!s.immediateRender, new ft(a, s, _t(this, i), 1), this;
  }, t.call = function(a, s, i) {
    return cr(this, ft.delayedCall(0, a, s), i);
  }, t.staggerTo = function(a, s, i, o, l, d, c) {
    return i.duration = s, i.stagger = i.stagger || o, i.onComplete = d, i.onCompleteParams = c, i.parent = this, new ft(a, i, _t(this, l)), this;
  }, t.staggerFrom = function(a, s, i, o, l, d, c) {
    return i.runBackwards = 1, Ia(i).immediateRender = Ht(i.immediateRender), this.staggerTo(a, s, i, o, l, d, c);
  }, t.staggerFromTo = function(a, s, i, o, l, d, c, v) {
    return o.startAt = i, Ia(o).immediateRender = Ht(o.immediateRender), this.staggerTo(a, s, o, l, d, c, v);
  }, t.render = function(a, s, i) {
    var o = this._time, l = this._dirty ? this.totalDuration() : this._tDur, d = this._dur, c = a <= 0 ? 0 : $e(a), v = this._zTime < 0 != a < 0 && (this._initted || !d), f, u, g, p, m, w, y, C, D, k, S, x;
    if (this !== et && c > l && a >= 0 && (c = l), c !== this._tTime || i || v) {
      if (o !== this._time && d && (c += this._time - o, a += this._time - o), f = c, D = this._start, C = this._ts, w = !C, v && (d || (o = this._zTime), (a || !s) && (this._zTime = a)), this._repeat) {
        if (S = this._yoyo, m = d + this._rDelay, this._repeat < -1 && a < 0)
          return this.totalTime(m * 100 + a, s, i);
        if (f = $e(c % m), c === l ? (p = this._repeat, f = d) : (k = $e(c / m), p = ~~k, p && p === k && (f = d, p--), f > d && (f = d)), k = wa(this._tTime, m), !o && this._tTime && k !== p && this._tTime - k * m - this._dur <= 0 && (k = p), S && p & 1 && (f = d - f, x = 1), p !== k && !this._lock) {
          var P = S && k & 1, M = P === (S && p & 1);
          if (p < k && (P = !P), o = P ? 0 : c % d ? d : c, this._lock = 1, this.render(o || (x ? 0 : $e(p * m)), s, !d)._lock = 0, this._tTime = c, !s && this.parent && Kt(this, "onRepeat"), this.vars.repeatRefresh && !x && (this.invalidate()._lock = 1, k = p), o && o !== this._time || w !== !this._ts || this.vars.onRepeat && !this.parent && !this._act)
            return this;
          if (d = this._dur, l = this._tDur, M && (this._lock = 2, o = P ? d : -1e-4, this.render(o, !0), this.vars.repeatRefresh && !x && this.invalidate()), this._lock = 0, !this._ts && !w)
            return this;
        }
      }
      if (this._hasPause && !this._forcing && this._lock < 2 && (y = hd(this, $e(o), $e(f)), y && (c -= f - (f = y._start))), this._tTime = c, this._time = f, this._act = !!C, this._initted || (this._onUpdate = this.vars.onUpdate, this._initted = 1, this._zTime = a, o = 0), !o && c && d && !s && !k && (Kt(this, "onStart"), this._tTime !== c))
        return this;
      if (f >= o && a >= 0)
        for (u = this._first; u; ) {
          if (g = u._next, (u._act || f >= u._start) && u._ts && y !== u) {
            if (u.parent !== this)
              return this.render(a, s, i);
            if (u.render(u._ts > 0 ? (f - u._start) * u._ts : (u._dirty ? u.totalDuration() : u._tDur) + (f - u._start) * u._ts, s, i), f !== this._time || !this._ts && !w) {
              y = 0, g && (c += this._zTime = -Ye);
              break;
            }
          }
          u = g;
        }
      else {
        u = this._last;
        for (var R = a < 0 ? a : f; u; ) {
          if (g = u._prev, (u._act || R <= u._end) && u._ts && y !== u) {
            if (u.parent !== this)
              return this.render(a, s, i);
            if (u.render(u._ts > 0 ? (R - u._start) * u._ts : (u._dirty ? u.totalDuration() : u._tDur) + (R - u._start) * u._ts, s, i || xt && Ls(u)), f !== this._time || !this._ts && !w) {
              y = 0, g && (c += this._zTime = R ? -Ye : Ye);
              break;
            }
          }
          u = g;
        }
      }
      if (y && !s && (this.pause(), y.render(f >= o ? 0 : -Ye)._zTime = f >= o ? 1 : -1, this._ts))
        return this._start = D, Tn(this), this.render(a, s, i);
      this._onUpdate && !s && Kt(this, "onUpdate", !0), (c === l && this._tTime >= this.totalDuration() || !c && o) && (D === this._start || Math.abs(C) !== Math.abs(this._ts)) && (this._lock || ((a || !d) && (c === l && this._ts > 0 || !c && this._ts < 0) && jr(this, 1), !s && !(a < 0 && !o) && (c || o || !l) && (Kt(this, c === l && a >= 0 ? "onComplete" : "onReverseComplete", !0), this._prom && !(c < l && this.timeScale() > 0) && this._prom())));
    }
    return this;
  }, t.add = function(a, s) {
    var i = this;
    if (Br(s) || (s = _t(this, s, a)), !(a instanceof La)) {
      if (Dt(a))
        return a.forEach(function(o) {
          return i.add(o, s);
        }), this;
      if (bt(a))
        return this.addLabel(a, s);
      if (st(a))
        a = ft.delayedCall(0, a);
      else
        return this;
    }
    return this !== a ? cr(this, a, s) : this;
  }, t.getChildren = function(a, s, i, o) {
    a === void 0 && (a = !0), s === void 0 && (s = !0), i === void 0 && (i = !0), o === void 0 && (o = -er);
    for (var l = [], d = this._first; d; )
      d._start >= o && (d instanceof ft ? s && l.push(d) : (i && l.push(d), a && l.push.apply(l, d.getChildren(!0, s, i)))), d = d._next;
    return l;
  }, t.getById = function(a) {
    for (var s = this.getChildren(1, 1, 1), i = s.length; i--; )
      if (s[i].vars.id === a)
        return s[i];
  }, t.remove = function(a) {
    return bt(a) ? this.removeLabel(a) : st(a) ? this.killTweensOf(a) : (a.parent === this && Gn(this, a), a === this._recent && (this._recent = this._last), ea(this));
  }, t.totalTime = function(a, s) {
    return arguments.length ? (this._forcing = 1, !this._dp && this._ts && (this._start = $e(Ft.time - (this._ts > 0 ? a / this._ts : (this.totalDuration() - a) / -this._ts))), n.prototype.totalTime.call(this, a, s), this._forcing = 0, this) : this._tTime;
  }, t.addLabel = function(a, s) {
    return this.labels[a] = _t(this, s), this;
  }, t.removeLabel = function(a) {
    return delete this.labels[a], this;
  }, t.addPause = function(a, s, i) {
    var o = ft.delayedCall(0, s || Qa, i);
    return o.data = "isPause", this._hasPause = 1, cr(this, o, _t(this, a));
  }, t.removePause = function(a) {
    var s = this._first;
    for (a = _t(this, a); s; )
      s._start === a && s.data === "isPause" && jr(s), s = s._next;
  }, t.killTweensOf = function(a, s, i) {
    for (var o = this.getTweensOf(a, i), l = o.length; l--; )
      Ir !== o[l] && o[l].kill(a, s);
    return this;
  }, t.getTweensOf = function(a, s) {
    for (var i = [], o = tr(a), l = this._first, d = Br(s), c; l; )
      l instanceof ft ? Ad(l._targets, o) && (d ? (!Ir || l._initted && l._ts) && l.globalTime(0) <= s && l.globalTime(l.totalDuration()) > s : !s || l.isActive()) && i.push(l) : (c = l.getTweensOf(o, s)).length && i.push.apply(i, c), l = l._next;
    return i;
  }, t.tweenTo = function(a, s) {
    s = s || {};
    var i = this, o = _t(i, a), l = s, d = l.startAt, c = l.onStart, v = l.onStartParams, f = l.immediateRender, u, g = ft.to(i, Zt({
      ease: s.ease || "none",
      lazy: !1,
      immediateRender: !1,
      time: o,
      overwrite: "auto",
      duration: s.duration || Math.abs((o - (d && "time" in d ? d.time : i._time)) / i.timeScale()) || Ye,
      onStart: function() {
        if (i.pause(), !u) {
          var m = s.duration || Math.abs((o - (d && "time" in d ? d.time : i._time)) / i.timeScale());
          g._dur !== m && ba(g, m, 0, 1).render(g._time, !0, !0), u = 1;
        }
        c && c.apply(g, v || []);
      }
    }, s));
    return f ? g.render(0) : g;
  }, t.tweenFromTo = function(a, s, i) {
    return this.tweenTo(s, Zt({
      startAt: {
        time: _t(this, a)
      }
    }, i));
  }, t.recent = function() {
    return this._recent;
  }, t.nextLabel = function(a) {
    return a === void 0 && (a = this._time), Mi(this, _t(this, a));
  }, t.previousLabel = function(a) {
    return a === void 0 && (a = this._time), Mi(this, _t(this, a), 1);
  }, t.currentLabel = function(a) {
    return arguments.length ? this.seek(a, !0) : this.previousLabel(this._time + Ye);
  }, t.shiftChildren = function(a, s, i) {
    i === void 0 && (i = 0);
    var o = this._first, l = this.labels, d;
    for (a = $e(a); o; )
      o._start >= i && (o._start += a, o._end += a), o = o._next;
    if (s)
      for (d in l)
        l[d] >= i && (l[d] += a);
    return ea(this);
  }, t.invalidate = function(a) {
    var s = this._first;
    for (this._lock = 0; s; )
      s.invalidate(a), s = s._next;
    return n.prototype.invalidate.call(this, a);
  }, t.clear = function(a) {
    a === void 0 && (a = !0);
    for (var s = this._first, i; s; )
      i = s._next, this.remove(s), s = i;
    return this._dp && (this._time = this._tTime = this._pTime = 0), a && (this.labels = {}), ea(this);
  }, t.totalDuration = function(a) {
    var s = 0, i = this, o = i._last, l = er, d, c, v;
    if (arguments.length)
      return i.timeScale((i._repeat < 0 ? i.duration() : i.totalDuration()) / (i.reversed() ? -a : a));
    if (i._dirty) {
      for (v = i.parent; o; )
        d = o._prev, o._dirty && o.totalDuration(), c = o._start, c > l && i._sort && o._ts && !i._lock ? (i._lock = 1, cr(i, o, c - o._delay, 1)._lock = 0) : l = c, c < 0 && o._ts && (s -= c, (!v && !i._dp || v && v.smoothChildTiming) && (i._start += $e(c / i._ts), i._time -= c, i._tTime -= c), i.shiftChildren(-c, !1, -1 / 0), l = 0), o._end > s && o._ts && (s = o._end), o = d;
      ba(i, i === et && i._time > s ? i._time : s, 1, 1), i._dirty = 0;
    }
    return i._tDur;
  }, e.updateRoot = function(a) {
    if (et._ts && (Po(et, xn(a, et)), Mo = Ft.frame), Ft.frame >= ki) {
      ki += Vt.autoSleep || 120;
      var s = et._first;
      if ((!s || !s._ts) && Vt.autoSleep && Ft._listeners.length < 2) {
        for (; s && !s._ts; )
          s = s._next;
        s || Ft.sleep();
      }
    }
  }, e;
})(La);
Zt(It.prototype, {
  _lock: 0,
  _hasPause: 0,
  _forcing: 0
});
var Id = function(e, t, r, a, s, i, o) {
  var l = new Gt(this._pt, e, t, 0, 1, el, null, s), d = 0, c = 0, v, f, u, g, p, m, w, y;
  for (l.b = r, l.e = a, r += "", a += "", (w = ~a.indexOf("random(")) && (a = ja(a)), i && (y = [r, a], i(y, e, t), r = y[0], a = y[1]), f = r.match(Jn) || []; v = Jn.exec(a); )
    g = v[0], p = a.substring(d, v.index), u ? u = (u + 1) % 5 : p.substr(-5) === "rgba(" && (u = 1), g !== f[c++] && (m = parseFloat(f[c - 1]) || 0, l._pt = {
      _next: l._pt,
      p: p || c === 1 ? p : ",",
      //note: SVG spec allows omission of comma/space when a negative sign is wedged between two numbers, like 2.5-5.3 instead of 2.5,-5.3 but when tweening, the negative value may switch to positive, so we insert the comma just in case.
      s: m,
      c: g.charAt(1) === "=" ? ua(m, g) - m : parseFloat(g) - m,
      m: u && u < 4 ? Math.round : 0
    }, d = Jn.lastIndex);
  return l.c = d < a.length ? a.substring(d, a.length) : "", l.fp = o, (ko.test(a) || w) && (l.e = 0), this._pt = l, l;
}, Xs = function(e, t, r, a, s, i, o, l, d, c) {
  st(a) && (a = a(s || 0, e, i));
  var v = e[t], f = r !== "get" ? r : st(v) ? d ? e[t.indexOf("set") || !st(e["get" + t.substr(3)]) ? t : "get" + t.substr(3)](d) : e[t]() : v, u = st(v) ? d ? Td : _o : Ks, g;
  if (bt(a) && (~a.indexOf("random(") && (a = ja(a)), a.charAt(1) === "=" && (g = ua(f, a) + (Ct(f) || 0), (g || g === 0) && (a = g))), !c || f !== a || ws)
    return !isNaN(f * a) && a !== "" ? (g = new Gt(this._pt, e, t, +f || 0, a - (f || 0), typeof v == "boolean" ? jd : $o, 0, u), d && (g.fp = d), o && g.modifier(o, this, e), this._pt = g) : (!v && !(t in e) && Ts(t, a), Id.call(this, e, t, f, a, u, l || Vt.stringFilter, d));
}, Od = function(e, t, r, a, s) {
  if (st(e) && (e = Ha(e, s, t, r, a)), !pr(e) || e.style && e.nodeType || Dt(e) || xo(e))
    return bt(e) ? Ha(e, s, t, r, a) : e;
  var i = {}, o;
  for (o in e)
    i[o] = Ha(e[o], s, t, r, a);
  return i;
}, Jo = function(e, t, r, a, s, i) {
  var o, l, d, c;
  if (Xt[e] && (o = new Xt[e]()).init(s, o.rawVars ? t[e] : Od(t[e], a, s, i, r), r, a, i) !== !1 && (r._pt = l = new Gt(r._pt, s, e, 0, 1, o.render, o, 0, o.priority), r !== va))
    for (d = r._ptLookup[r._targets.indexOf(s)], c = o._props.length; c--; )
      d[o._props[c]] = l;
  return o;
}, Ir, ws, Fs = function n(e, t, r) {
  var a = e.vars, s = a.ease, i = a.startAt, o = a.immediateRender, l = a.lazy, d = a.onUpdate, c = a.runBackwards, v = a.yoyoEase, f = a.keyframes, u = a.autoRevert, g = e._dur, p = e._startAt, m = e._targets, w = e.parent, y = w && w.data === "nested" ? w.vars.targets : m, C = e._overwrite === "auto" && !Os, D = e.timeline, k = a.easeReverse || v, S, x, P, M, R, Q, F, J, Z, E, Y, O, X;
  if (D && (!f || !s) && (s = "none"), e._ease = ta(s, Ga.ease), e._rEase = k && (ta(k) || e._ease), e._from = !D && !!a.runBackwards, e._from && (e.ratio = 1), !D || f && !a.stagger) {
    if (J = m[0] ? $r(m[0]).harness : 0, O = J && a[J.prop], S = bn(a, Qs), p && (p._zTime < 0 && p.progress(1), t < 0 && c && o && !u ? p.render(-1, !0) : p.revert(c && g ? nn : od), p._lazy = 0), i) {
      if (jr(e._startAt = ft.set(m, Zt({
        data: "isStart",
        overwrite: !1,
        parent: w,
        immediateRender: !0,
        lazy: !p && Ht(l),
        startAt: null,
        delay: 0,
        onUpdate: d && function() {
          return Kt(e, "onUpdate");
        },
        stagger: 0
      }, i))), e._startAt._dp = 0, e._startAt._sat = e, t < 0 && (xt || !o && !u) && e._startAt.revert(nn), o && g && t <= 0 && r <= 0) {
        t && (e._zTime = t);
        return;
      }
    } else if (c && g && !p) {
      if (t && (o = !1), P = Zt({
        overwrite: !1,
        data: "isFromStart",
        //we tag the tween with as "isFromStart" so that if [inside a plugin] we need to only do something at the very END of a tween, we have a way of identifying this tween as merely the one that's setting the beginning values for a "from()" tween. For example, clearProps in CSSPlugin should only get applied at the very END of a tween and without this tag, from(...{height:100, clearProps:"height", delay:1}) would wipe the height at the beginning of the tween and after 1 second, it'd kick back in.
        lazy: o && !p && Ht(l),
        immediateRender: o,
        //zero-duration tweens render immediately by default, but if we're not specifically instructed to render this tween immediately, we should skip this and merely _init() to record the starting values (rendering them immediately would push them to completion which is wasteful in that case - we'd have to render(-1) immediately after)
        stagger: 0,
        parent: w
        //ensures that nested tweens that had a stagger are handled properly, like gsap.from(".class", {y: gsap.utils.wrap([-100,100]), stagger: 0.5})
      }, S), O && (P[J.prop] = O), jr(e._startAt = ft.set(m, P)), e._startAt._dp = 0, e._startAt._sat = e, t < 0 && (xt ? e._startAt.revert(nn) : e._startAt.render(-1, !0)), e._zTime = t, !o)
        n(e._startAt, Ye, Ye);
      else if (!t)
        return;
    }
    for (e._pt = e._ptCache = 0, l = g && Ht(l) || l && !g, x = 0; x < m.length; x++) {
      if (R = m[x], F = R._gsap || Ns(m)[x]._gsap, e._ptLookup[x] = E = {}, us[F.id] && Yr.length && wn(), Y = y === m ? x : y.indexOf(R), J && (Z = new J()).init(R, O || S, e, Y, y) !== !1 && (e._pt = M = new Gt(e._pt, R, Z.name, 0, 1, Z.render, Z, 0, Z.priority), Z._props.forEach(function(W) {
        E[W] = M;
      }), Z.priority && (Q = 1)), !J || O)
        for (P in S)
          Xt[P] && (Z = Jo(P, S, e, Y, R, y)) ? Z.priority && (Q = 1) : E[P] = M = Xs.call(e, R, P, "get", S[P], Y, y, 0, a.stringFilter);
      e._op && e._op[x] && e.kill(R, e._op[x]), C && e._pt && (Ir = e, et.killTweensOf(R, E, e.globalTime(t)), X = !e.parent, Ir = 0), e._pt && l && (us[F.id] = 1);
    }
    Q && tl(e), e._onInit && e._onInit(e);
  }
  e._onUpdate = d, e._initted = (!e._op || e._pt) && !X, f && t <= 0 && D.render(er, !0, !0);
}, Hd = function(e, t, r, a, s, i, o, l) {
  var d = (e._pt && e._ptCache || (e._ptCache = {}))[t], c, v, f, u;
  if (!d)
    for (d = e._ptCache[t] = [], f = e._ptLookup, u = e._targets.length; u--; ) {
      if (c = f[u][t], c && c.d && c.d._pt)
        for (c = c.d._pt; c && c.p !== t && c.fp !== t; )
          c = c._next;
      if (!c)
        return ws = 1, e.vars[t] = "+=0", Fs(e, o), ws = 0, l ? Ta(t + " not eligible for reset. Try splitting into individual properties") : 1;
      d.push(c);
    }
  for (u = d.length; u--; )
    v = d[u], c = v._pt || v, c.s = (a || a === 0) && !s ? a : c.s + (a || 0) + i * c.c, c.c = r - c.s, v.e && (v.e = lt(r) + Ct(v.e)), v.b && (v.b = c.s + Ct(v.b));
}, Yd = function(e, t) {
  var r = e[0] ? $r(e[0]).harness : 0, a = r && r.aliases, s, i, o, l;
  if (!a)
    return t;
  s = ma({}, t);
  for (i in a)
    if (i in s)
      for (l = a[i].split(","), o = l.length; o--; )
        s[l[o]] = s[i];
  return s;
}, Gd = function(e, t, r, a) {
  var s = t.ease || a || "power1.inOut", i, o;
  if (Dt(t))
    o = r[e] || (r[e] = []), t.forEach(function(l, d) {
      return o.push({
        t: d / (t.length - 1) * 100,
        v: l,
        e: s
      });
    });
  else
    for (i in t)
      o = r[i] || (r[i] = []), i === "ease" || o.push({
        t: parseFloat(e),
        v: t[i],
        e: s
      });
}, Ha = function(e, t, r, a, s) {
  return st(e) ? e.call(t, r, a, s) : bt(e) && ~e.indexOf("random(") ? ja(e) : e;
}, kn = js + "repeat,repeatDelay,yoyo,repeatRefresh,yoyoEase,easeReverse,autoRevert", Wo = {};
Yt(kn + ",id,stagger,delay,duration,paused,scrollTrigger", function(n) {
  return Wo[n] = 1;
});
kn = kn.split(",");
var ft = /* @__PURE__ */ (function(n) {
  wo(e, n);
  function e(r, a, s, i) {
    var o;
    typeof a == "number" && (s.duration = a, a = s, s = null), o = n.call(this, i ? a : Ia(a)) || this;
    var l = o.vars, d = l.duration, c = l.delay, v = l.immediateRender, f = l.stagger, u = l.overwrite, g = l.keyframes, p = l.defaults, m = l.scrollTrigger, w = a.parent || et, y = (Dt(r) || xo(r) ? Br(r[0]) : "length" in a) ? [r] : tr(r), C, D, k, S, x, P, M, R;
    if (o._targets = y.length ? Ns(y) : Ta("GSAP target " + r + " not found. https://gsap.com", !Vt.nullTargetWarn) || [], o._ptLookup = [], o._overwrite = u, g || f || _a(d) || _a(c)) {
      a = o.vars;
      var Q = a.easeReverse || a.yoyoEase;
      if (C = o.timeline = new It({
        data: "nested",
        defaults: p || {},
        targets: w && w.data === "nested" ? w.vars.targets : y
      }), C.kill(), C.parent = C._dp = mr(o), C._start = 0, f || _a(d) || _a(c)) {
        if (S = y.length, M = f && To(f), pr(f))
          for (x in f)
            ~kn.indexOf(x) && (R || (R = {}), R[x] = f[x]);
        for (D = 0; D < S; D++)
          k = bn(a, Wo), k.stagger = 0, Q && (k.easeReverse = Q), R && ma(k, R), P = y[D], k.duration = +Ha(d, mr(o), D, P, y), k.delay = (+Ha(c, mr(o), D, P, y) || 0) - o._delay, !f && S === 1 && k.delay && (o._delay = c = k.delay, o._start += c, k.delay = 0), C.to(P, k, M ? M(D, P, y) : 0), C._ease = De.none;
        C.duration() ? d = c = 0 : o.timeline = 0;
      } else if (g) {
        Ia(Zt(C.vars.defaults, {
          ease: "none"
        })), C._ease = ta(g.ease || a.ease || "none");
        var F = 0, J, Z, E;
        if (Dt(g))
          g.forEach(function(Y) {
            return C.to(y, Y, ">");
          }), C.duration();
        else {
          k = {};
          for (x in g)
            x === "ease" || x === "easeEach" || Gd(x, g[x], k, g.easeEach);
          for (x in k)
            for (J = k[x].sort(function(Y, O) {
              return Y.t - O.t;
            }), F = 0, D = 0; D < J.length; D++)
              Z = J[D], E = {
                ease: Z.e,
                duration: (Z.t - (D ? J[D - 1].t : 0)) / 100 * d
              }, E[x] = Z.v, C.to(y, E, F), F += E.duration;
          C.duration() < d && C.to({}, {
            duration: d - C.duration()
          });
        }
      }
      d || o.duration(d = C.duration());
    } else
      o.timeline = 0;
    return u === !0 && !Os && (Ir = mr(o), et.killTweensOf(y), Ir = 0), cr(w, mr(o), s), a.reversed && o.reverse(), a.paused && o.paused(!0), (v || !d && !g && o._start === $e(w._time) && Ht(v) && fd(mr(o)) && w.data !== "nested") && (o._tTime = -Ye, o.render(Math.max(0, -c) || 0)), m && Oo(mr(o), m), o;
  }
  var t = e.prototype;
  return t.render = function(a, s, i) {
    var o = this._time, l = this._tDur, d = this._dur, c = a < 0, v = a > l - Ye && !c ? l : a < Ye ? 0 : a, f, u, g, p, m, w, y, C;
    if (!d)
      pd(this, a, s, i);
    else if (v !== this._tTime || !a || i || !this._initted && this._tTime || this._startAt && this._zTime < 0 !== c || this._lazy) {
      if (f = v, C = this.timeline, this._repeat) {
        if (p = d + this._rDelay, this._repeat < -1 && c)
          return this.totalTime(p * 100 + a, s, i);
        if (f = $e(v % p), v === l ? (g = this._repeat, f = d) : (m = $e(v / p), g = ~~m, g && g === m ? (f = d, g--) : f > d && (f = d)), w = this._yoyo && g & 1, w && (f = d - f), m = wa(this._tTime, p), f === o && !i && this._initted && g === m)
          return this._tTime = v, this;
        g !== m && this.vars.repeatRefresh && !w && !this._lock && f !== p && this._initted && (this._lock = i = 1, this.render($e(p * g), !0).invalidate()._lock = 0);
      }
      if (!this._initted) {
        if (Ho(this, c ? a : f, i, s, v))
          return this._tTime = 0, this;
        if (o !== this._time && !(i && this.vars.repeatRefresh && g !== m))
          return this;
        if (d !== this._dur)
          return this.render(a, s, i);
      }
      if (this._rEase) {
        var D = f < o;
        if (D !== this._inv) {
          var k = D ? o : d - o;
          this._inv = D, this._from && (this.ratio = 1 - this.ratio), this._invRatio = this.ratio, this._invTime = o, this._invRecip = k ? (D ? -1 : 1) / k : 0, this._invScale = D ? -this.ratio : 1 - this.ratio, this._invEase = D ? this._rEase : this._ease;
        }
        this.ratio = y = this._invRatio + this._invScale * this._invEase((f - this._invTime) * this._invRecip);
      } else
        this.ratio = y = this._ease(f / d);
      if (this._from && (this.ratio = y = 1 - y), this._tTime = v, this._time = f, !this._act && this._ts && (this._act = 1, this._lazy = 0), !o && v && !s && !m && (Kt(this, "onStart"), this._tTime !== v))
        return this;
      for (u = this._pt; u; )
        u.r(y, u.d), u = u._next;
      C && C.render(a < 0 ? a : C._dur * C._ease(f / this._dur), s, i) || this._startAt && (this._zTime = a), this._onUpdate && !s && (c && ps(this, a, s, i), Kt(this, "onUpdate")), this._repeat && g !== m && this.vars.onRepeat && !s && this.parent && Kt(this, "onRepeat"), (v === this._tDur || !v) && this._tTime === v && (c && !this._onUpdate && ps(this, a, !0, !0), (a || !d) && (v === this._tDur && this._ts > 0 || !v && this._ts < 0) && jr(this, 1), !s && !(c && !o) && (v || o || w) && (Kt(this, v === l ? "onComplete" : "onReverseComplete", !0), this._prom && !(v < l && this.timeScale() > 0) && this._prom()));
    }
    return this;
  }, t.targets = function() {
    return this._targets;
  }, t.invalidate = function(a) {
    return (!a || !this.vars.runBackwards) && (this._startAt = 0), this._pt = this._op = this._onUpdate = this._lazy = this.ratio = 0, this._ptLookup = [], this.timeline && this.timeline.invalidate(a), n.prototype.invalidate.call(this, a);
  }, t.resetTo = function(a, s, i, o, l) {
    Na || Ft.wake(), this._ts || this.play();
    var d = Math.min(this._dur, (this._dp._time - this._start) * this._ts), c;
    return this._initted || Fs(this, d), c = this._ease(d / this._dur), Hd(this, a, s, i, o, c, d, l) ? this.resetTo(a, s, i, o, 1) : (Qn(this, 0), this.parent || So(this._dp, this, "_first", "_last", this._dp._sort ? "_start" : 0), this.render(0));
  }, t.kill = function(a, s) {
    if (s === void 0 && (s = "all"), !a && (!s || s === "all"))
      return this._lazy = this._pt = 0, this.parent ? Ea(this) : this.scrollTrigger && this.scrollTrigger.kill(!!xt), this;
    if (this.timeline) {
      var i = this.timeline.totalDuration();
      return this.timeline.killTweensOf(a, s, Ir && Ir.vars.overwrite !== !0)._first || Ea(this), this.parent && i !== this.timeline.totalDuration() && ba(this, this._dur * this.timeline._tDur / i, 0, 1), this;
    }
    var o = this._targets, l = a ? tr(a) : o, d = this._ptLookup, c = this._pt, v, f, u, g, p, m, w;
    if ((!s || s === "all") && cd(o, l))
      return s === "all" && (this._pt = 0), Ea(this);
    for (v = this._op = this._op || [], s !== "all" && (bt(s) && (p = {}, Yt(s, function(y) {
      return p[y] = 1;
    }), s = p), s = Yd(o, s)), w = o.length; w--; )
      if (~l.indexOf(o[w])) {
        f = d[w], s === "all" ? (v[w] = s, g = f, u = {}) : (u = v[w] = v[w] || {}, g = s);
        for (p in g)
          m = f && f[p], m && ((!("kill" in m.d) || m.d.kill(p) === !0) && Gn(this, m, "_pt"), delete f[p]), u !== "all" && (u[p] = 1);
      }
    return this._initted && !this._pt && c && Ea(this), this;
  }, e.to = function(a, s) {
    return new e(a, s, arguments[2]);
  }, e.from = function(a, s) {
    return Oa(1, arguments);
  }, e.delayedCall = function(a, s, i, o) {
    return new e(s, 0, {
      immediateRender: !1,
      lazy: !1,
      overwrite: !1,
      delay: a,
      onComplete: s,
      onReverseComplete: s,
      onCompleteParams: i,
      onReverseCompleteParams: i,
      callbackScope: o
    });
  }, e.fromTo = function(a, s, i) {
    return Oa(2, arguments);
  }, e.set = function(a, s) {
    return s.duration = 0, s.repeatDelay || (s.repeat = 0), new e(a, s);
  }, e.killTweensOf = function(a, s, i) {
    return et.killTweensOf(a, s, i);
  }, e;
})(La);
Zt(ft.prototype, {
  _targets: [],
  _lazy: 0,
  _startAt: 0,
  _op: 0,
  _onInit: 0
});
Yt("staggerTo,staggerFrom,staggerFromTo", function(n) {
  ft[n] = function() {
    var e = new It(), t = hs.call(arguments, 0);
    return t.splice(n === "staggerFromTo" ? 5 : 4, 0, 0), e[n].apply(e, t);
  };
});
var Ks = function(e, t, r) {
  return e[t] = r;
}, _o = function(e, t, r) {
  return e[t](r);
}, Td = function(e, t, r, a) {
  return e[t](a.fp, r);
}, Qd = function(e, t, r) {
  return e.setAttribute(t, r);
}, Us = function(e, t) {
  return st(e[t]) ? _o : Hs(e[t]) && e.setAttribute ? Qd : Ks;
}, $o = function(e, t) {
  return t.set(t.t, t.p, Math.round((t.s + t.c * e) * 1e6) / 1e6, t);
}, jd = function(e, t) {
  return t.set(t.t, t.p, !!(t.s + t.c * e), t);
}, el = function(e, t) {
  var r = t._pt, a = "";
  if (!e && t.b)
    a = t.b;
  else if (e === 1 && t.e)
    a = t.e;
  else {
    for (; r; )
      a = r.p + (r.m ? r.m(r.s + r.c * e) : Math.round((r.s + r.c * e) * 1e4) / 1e4) + a, r = r._next;
    a += t.c;
  }
  t.set(t.t, t.p, a, t);
}, Vs = function(e, t) {
  for (var r = t._pt; r; )
    r.r(e, r.d), r = r._next;
}, Nd = function(e, t, r, a) {
  for (var s = this._pt, i; s; )
    i = s._next, s.p === a && s.modifier(e, t, r), s = i;
}, Ld = function(e) {
  for (var t = this._pt, r, a; t; )
    a = t._next, t.p === e && !t.op || t.op === e ? Gn(this, t, "_pt") : t.dep || (r = 1), t = a;
  return !r;
}, Xd = function(e, t, r, a) {
  a.mSet(e, t, a.m.call(a.tween, r, a.mt), a);
}, tl = function(e) {
  for (var t = e._pt, r, a, s, i; t; ) {
    for (r = t._next, a = s; a && a.pr > t.pr; )
      a = a._next;
    (t._prev = a ? a._prev : i) ? t._prev._next = t : s = t, (t._next = a) ? a._prev = t : i = t, t = r;
  }
  e._pt = s;
}, Gt = /* @__PURE__ */ (function() {
  function n(t, r, a, s, i, o, l, d, c) {
    this.t = r, this.s = s, this.c = i, this.p = a, this.r = o || $o, this.d = l || this, this.set = d || Ks, this.pr = c || 0, this._next = t, t && (t._prev = this);
  }
  var e = n.prototype;
  return e.modifier = function(r, a, s) {
    this.mSet = this.mSet || this.set, this.set = Xd, this.m = r, this.mt = s, this.tween = a;
  }, n;
})();
Yt(js + "parent,duration,ease,delay,overwrite,runBackwards,startAt,yoyo,immediateRender,repeat,repeatDelay,data,paused,reversed,lazy,callbackScope,stringFilter,id,yoyoEase,stagger,inherit,repeatRefresh,keyframes,autoRevert,scrollTrigger,easeReverse", function(n) {
  return Qs[n] = 1;
});
qt.TweenMax = qt.TweenLite = ft;
qt.TimelineLite = qt.TimelineMax = It;
et = new It({
  sortChildren: !1,
  defaults: Ga,
  autoRemoveChildren: !0,
  id: "root",
  smoothChildTiming: !0
});
Vt.stringFilter = Vo;
var ra = [], on = {}, Fd = [], Pi = 0, Kd = 0, ts = function(e) {
  return (on[e] || Fd).map(function(t) {
    return t();
  });
}, Xa = function() {
  var e = Date.now(), t = [];
  e - Pi > 2 && (ts("matchMediaInit"), ra.forEach(function(r) {
    var a = r.queries, s = r.conditions, i, o, l, d;
    for (o in a)
      i = dr.matchMedia(a[o]).matches, i && (l = 1), i !== s[o] && (s[o] = i, d = 1);
    d && (r.revert(), l && t.push(r));
  }), ts("matchMediaRevert"), t.forEach(function(r) {
    return r.onMatch(r, function(a) {
      return r.add(null, a);
    });
  }), Pi = e, ts("matchMedia"));
}, rl = /* @__PURE__ */ (function() {
  function n(t, r) {
    this.selector = r && gs(r), this.data = [], this._r = [], this.isReverted = !1, this.id = Kd++, t && this.add(t);
  }
  var e = n.prototype;
  return e.add = function(r, a, s) {
    st(r) && (s = a, a = r, r = st);
    var i = this, o = function() {
      var d = Ze, c = i.selector, v;
      return d && d !== i && d.data.push(i), s && (i.selector = gs(s)), Ze = i, v = a.apply(i, arguments), st(v) && i._r.push(v), Ze = d, i.selector = c, i.isReverted = !1, v;
    };
    return i.last = o, r === st ? o(i, function(l) {
      return i.add(null, l);
    }) : r ? i[r] = o : o;
  }, e.ignore = function(r) {
    var a = Ze;
    Ze = null, r(this), Ze = a;
  }, e.getTweens = function() {
    var r = [];
    return this.data.forEach(function(a) {
      return a instanceof n ? r.push.apply(r, a.getTweens()) : a instanceof ft && !(a.parent && a.parent.data === "nested") && r.push(a);
    }), r;
  }, e.clear = function() {
    this._r.length = this.data.length = 0;
  }, e.kill = function(r, a) {
    var s = this;
    if (r ? (function() {
      for (var o = s.getTweens(), l = s.data.length, d; l--; )
        d = s.data[l], d.data === "isFlip" && (d.revert(), d.getChildren(!0, !0, !1).forEach(function(c) {
          return o.splice(o.indexOf(c), 1);
        }));
      for (o.map(function(c) {
        return {
          g: c._dur || c._delay || c._sat && !c._sat.vars.immediateRender ? c.globalTime(0) : -1 / 0,
          t: c
        };
      }).sort(function(c, v) {
        return v.g - c.g || -1 / 0;
      }).forEach(function(c) {
        return c.t.revert(r);
      }), l = s.data.length; l--; )
        d = s.data[l], d instanceof It ? d.data !== "nested" && (d.scrollTrigger && d.scrollTrigger.revert(), d.kill()) : !(d instanceof ft) && d.revert && d.revert(r);
      s._r.forEach(function(c) {
        return c(r, s);
      }), s.isReverted = !0;
    })() : this.data.forEach(function(o) {
      return o.kill && o.kill();
    }), this.clear(), a) {
      for (var i = ra.length; i--; )
        ra[i].id === this.id && ra.splice(i, 1);
      this._mqs && this._mqs.forEach(function(o) {
        return o.removeListener ? o.removeListener(Xa) : o.removeEventListener("change", Xa);
      }), this._mqs = null;
    }
  }, e.revert = function(r) {
    this.kill(r || {});
  }, n;
})(), Ud = /* @__PURE__ */ (function() {
  function n(t) {
    this.contexts = [], this.scope = t, Ze && Ze.data.push(this);
  }
  var e = n.prototype;
  return e.add = function(r, a, s) {
    pr(r) || (r = {
      matches: r
    });
    var i = new rl(0, s || this.scope), o = i.conditions = {}, l, d, c;
    Ze && !i.selector && (i.selector = Ze.selector), this.contexts.push(i), a = i.add("onMatch", a), i.queries = r;
    for (d in r)
      d === "all" ? c = 1 : (l = dr.matchMedia(r[d]), l && (ra.indexOf(i) < 0 && ra.push(i), (o[d] = l.matches) && (c = 1), l.addListener ? l.addListener(Xa) : l.addEventListener("change", Xa), (i._mqs || (i._mqs = [])).push(l)));
    return c && a(i, function(v) {
      return i.add(null, v);
    }), this;
  }, e.revert = function(r) {
    this.kill(r || {});
  }, e.kill = function(r) {
    this.contexts.forEach(function(a) {
      return a.kill(r, !0);
    });
  }, n;
})(), Bn = {
  registerPlugin: function() {
    for (var e = arguments.length, t = new Array(e), r = 0; r < e; r++)
      t[r] = arguments[r];
    t.forEach(function(a) {
      return Fo(a);
    });
  },
  timeline: function(e) {
    return new It(e);
  },
  getTweensOf: function(e, t) {
    return et.getTweensOf(e, t);
  },
  getProperty: function(e, t, r, a) {
    bt(e) && (e = tr(e)[0]);
    var s = $r(e || {}).get, i = r ? Ro : Eo;
    return r === "native" && (r = ""), e && (t ? i((Xt[t] && Xt[t].get || s)(e, t, r, a)) : function(o, l, d) {
      return i((Xt[o] && Xt[o].get || s)(e, o, l, d));
    });
  },
  quickSetter: function(e, t, r) {
    if (e = tr(e), e.length > 1) {
      var a = e.map(function(c) {
        return Qt.quickSetter(c, t, r);
      }), s = a.length;
      return function(c) {
        for (var v = s; v--; )
          a[v](c);
      };
    }
    e = e[0] || {};
    var i = Xt[t], o = $r(e), l = o.harness && (o.harness.aliases || {})[t] || t, d = i ? function(c) {
      var v = new i();
      va._pt = 0, v.init(e, r ? c + r : c, va, 0, [e]), v.render(1, v), va._pt && Vs(1, va);
    } : o.set(e, l);
    return i ? d : function(c) {
      return d(e, l, r ? c + r : c, o, 1);
    };
  },
  quickTo: function(e, t, r) {
    var a, s = Qt.to(e, Zt((a = {}, a[t] = "+=0.1", a.paused = !0, a.stagger = 0, a), r || {})), i = function(l, d, c) {
      return s.resetTo(t, l, d, c);
    };
    return i.tween = s, i;
  },
  isTweening: function(e) {
    return et.getTweensOf(e, !0).length > 0;
  },
  defaults: function(e) {
    return e && e.ease && (e.ease = ta(e.ease, Ga.ease)), Bi(Ga, e || {});
  },
  config: function(e) {
    return Bi(Vt, e || {});
  },
  registerEffect: function(e) {
    var t = e.name, r = e.effect, a = e.plugins, s = e.defaults, i = e.extendTimeline;
    (a || "").split(",").forEach(function(o) {
      return o && !Xt[o] && !qt[o] && Ta(t + " effect requires " + o + " plugin.");
    }), Wn[t] = function(o, l, d) {
      return r(tr(o), Zt(l || {}, s), d);
    }, i && (It.prototype[t] = function(o, l, d) {
      return this.add(Wn[t](o, pr(l) ? l : (d = l) && {}, this), d);
    });
  },
  registerEase: function(e, t) {
    De[e] = ta(t);
  },
  parseEase: function(e, t) {
    return arguments.length ? ta(e, t) : De;
  },
  getById: function(e) {
    return et.getById(e);
  },
  exportRoot: function(e, t) {
    e === void 0 && (e = {});
    var r = new It(e), a, s;
    for (r.smoothChildTiming = Ht(e.smoothChildTiming), et.remove(r), r._dp = 0, r._time = r._tTime = et._time, a = et._first; a; )
      s = a._next, (t || !(!a._dur && a instanceof ft && a.vars.onComplete === a._targets[0])) && cr(r, a, a._start - a._delay), a = s;
    return cr(et, r, 0), r;
  },
  context: function(e, t) {
    return e ? new rl(e, t) : Ze;
  },
  matchMedia: function(e) {
    return new Ud(e);
  },
  matchMediaRefresh: function() {
    return ra.forEach(function(e) {
      var t = e.conditions, r, a;
      for (a in t)
        t[a] && (t[a] = !1, r = 1);
      r && e.revert();
    }) || Xa();
  },
  addEventListener: function(e, t) {
    var r = on[e] || (on[e] = []);
    ~r.indexOf(t) || r.push(t);
  },
  removeEventListener: function(e, t) {
    var r = on[e], a = r && r.indexOf(t);
    a >= 0 && r.splice(a, 1);
  },
  utils: {
    wrap: kd,
    wrapYoyo: Bd,
    distribute: To,
    random: jo,
    snap: Qo,
    normalize: yd,
    getUnit: Ct,
    clamp: md,
    splitColor: Ko,
    toArray: tr,
    selector: gs,
    mapRange: Lo,
    pipe: bd,
    unitize: xd,
    interpolate: Cd,
    shuffle: Go
  },
  install: Co,
  effects: Wn,
  ticker: Ft,
  updateRoot: It.updateRoot,
  plugins: Xt,
  globalTimeline: et,
  core: {
    PropTween: Gt,
    globals: Do,
    Tween: ft,
    Timeline: It,
    Animation: La,
    getCache: $r,
    _removeLinkedListItem: Gn,
    reverting: function() {
      return xt;
    },
    context: function(e) {
      return e && Ze && (Ze.data.push(e), e._ctx = Ze), Ze;
    },
    suppressOverwrites: function(e) {
      return Os = e;
    }
  }
};
Yt("to,from,fromTo,delayedCall,set,killTweensOf", function(n) {
  return Bn[n] = ft[n];
});
Ft.add(It.updateRoot);
va = Bn.to({}, {
  duration: 0
});
var Vd = function(e, t) {
  for (var r = e._pt; r && r.p !== t && r.op !== t && r.fp !== t; )
    r = r._next;
  return r;
}, qd = function(e, t) {
  var r = e._targets, a, s, i;
  for (a in t)
    for (s = r.length; s--; )
      i = e._ptLookup[s][a], i && (i = i.d) && (i._pt && (i = Vd(i, a)), i && i.modifier && i.modifier(t[a], e, r[s], a));
}, rs = function(e, t) {
  return {
    name: e,
    headless: 1,
    rawVars: 1,
    //don't pre-process function-based values or "random()" strings.
    init: function(a, s, i) {
      i._onInit = function(o) {
        var l, d;
        if (bt(s) && (l = {}, Yt(s, function(c) {
          return l[c] = 1;
        }), s = l), t) {
          l = {};
          for (d in s)
            l[d] = t(s[d]);
          s = l;
        }
        qd(o, s);
      };
    }
  };
}, Qt = Bn.registerPlugin({
  name: "attr",
  init: function(e, t, r, a, s) {
    var i, o, l;
    this.tween = r;
    for (i in t)
      l = e.getAttribute(i) || "", o = this.add(e, "setAttribute", (l || 0) + "", t[i], a, s, 0, 0, i), o.op = i, o.b = l, this._props.push(i);
  },
  render: function(e, t) {
    for (var r = t._pt; r; )
      xt ? r.set(r.t, r.p, r.b, r) : r.r(e, r.d), r = r._next;
  }
}, {
  name: "endArray",
  headless: 1,
  init: function(e, t) {
    for (var r = t.length; r--; )
      this.add(e, r, e[r] || 0, t[r], 0, 0, 0, 0, 0, 1);
  }
}, rs("roundProps", ms), rs("modifiers"), rs("snap", Qo)) || Bn;
ft.version = It.version = Qt.version = "3.15.1";
Bo = 1;
Ys() && xa();
De.Power0;
De.Power1;
De.Power2;
De.Power3;
De.Power4;
De.Linear;
De.Quad;
De.Cubic;
De.Quart;
De.Quint;
De.Strong;
De.Elastic;
De.Back;
De.SteppedEase;
De.Bounce;
De.Sine;
De.Expo;
De.Circ;
/*!
 * CSSPlugin 3.15.1
 * https://gsap.com
 *
 * Copyright 2008-2026, GreenSock. All rights reserved.
 * Subject to the terms at https://gsap.com/standard-license
 * @author: Jack Doyle, jack@greensock.com
*/
var Ei, Or, pa, qs, _r, Ri, Zs, Zd = function() {
  return typeof window < "u";
}, Cr = {}, Jr = 180 / Math.PI, ha = Math.PI / 180, Aa = Math.atan2, Si = 1e8, Js = /([A-Z])/g, Jd = /(left|right|width|margin|padding|x)/i, Wd = /[\s,\(]\S/, vr = {
  autoAlpha: "opacity,visibility",
  scale: "scaleX,scaleY",
  alpha: "opacity"
}, bs = function(e, t) {
  return t.set(t.t, t.p, Math.round((t.s + t.c * e) * 1e4) / 1e4 + t.u, t);
}, _d = function(e, t) {
  return t.set(t.t, t.p, e === 1 ? t.e : Math.round((t.s + t.c * e) * 1e4) / 1e4 + t.u, t);
}, $d = function(e, t) {
  return t.set(t.t, t.p, e ? Math.round((t.s + t.c * e) * 1e4) / 1e4 + t.u : t.b, t);
}, ec = function(e, t) {
  return t.set(t.t, t.p, e === 1 ? t.e : e ? Math.round((t.s + t.c * e) * 1e4) / 1e4 + t.u : t.b, t);
}, tc = function(e, t) {
  var r = t.s + t.c * e;
  t.set(t.t, t.p, ~~(r + (r < 0 ? -0.5 : 0.5)) + t.u, t);
}, al = function(e, t) {
  return t.set(t.t, t.p, e ? t.e : t.b, t);
}, nl = function(e, t) {
  return t.set(t.t, t.p, e !== 1 ? t.b : t.e, t);
}, rc = function(e, t, r) {
  return e.style[t] = r;
}, ac = function(e, t, r) {
  return e.style.setProperty(t, r);
}, nc = function(e, t, r) {
  return e._gsap[t] = r;
}, sc = function(e, t, r) {
  return e._gsap.scaleX = e._gsap.scaleY = r;
}, ic = function(e, t, r, a, s) {
  var i = e._gsap;
  i.scaleX = i.scaleY = r, i.renderTransform(s, i);
}, oc = function(e, t, r, a, s) {
  var i = e._gsap;
  i[t] = r, i.renderTransform(s, i);
}, tt = "transform", Tt = tt + "Origin", lc = function n(e, t) {
  var r = this, a = this.target, s = a.style, i = a._gsap;
  if (e in Cr && s) {
    if (this.tfm = this.tfm || {}, e !== "transform")
      e = vr[e] || e, ~e.indexOf(",") ? e.split(",").forEach(function(o) {
        return r.tfm[o] = br(a, o);
      }) : this.tfm[e] = i.x ? i[e] : br(a, e), e === Tt && (this.tfm.zOrigin = i.zOrigin);
    else
      return vr.transform.split(",").forEach(function(o) {
        return n.call(r, o, t);
      });
    if (this.props.indexOf(tt) >= 0)
      return;
    i.svg && (this.svgo = a.getAttribute("data-svg-origin"), this.props.push(Tt, t, "")), e = tt;
  }
  (s || t) && this.props.push(e, t, s[e]);
}, sl = function(e) {
  e.translate && (e.removeProperty("translate"), e.removeProperty("scale"), e.removeProperty("rotate"));
}, Ac = function() {
  var e = this.props, t = this.target, r = t.style, a = t._gsap, s, i;
  for (s = 0; s < e.length; s += 3)
    e[s + 1] ? e[s + 1] === 2 ? t[e[s]](e[s + 2]) : t[e[s]] = e[s + 2] : e[s + 2] ? r[e[s]] = e[s + 2] : r.removeProperty(e[s].substr(0, 2) === "--" ? e[s] : e[s].replace(Js, "-$1").toLowerCase());
  if (this.tfm) {
    for (i in this.tfm)
      a[i] = this.tfm[i];
    a.svg && (a.renderTransform(), t.setAttribute("data-svg-origin", this.svgo || "")), s = Zs(), (!s || !s.isStart) && !r[tt] && (sl(r), a.zOrigin && r[Tt] && (r[Tt] += " " + a.zOrigin + "px", a.zOrigin = 0, a.renderTransform()), a.uncache = 1);
  }
}, il = function(e, t) {
  var r = {
    target: e,
    props: [],
    revert: Ac,
    save: lc
  };
  return e._gsap || Qt.core.getCache(e), t && e.style && e.nodeType && t.split(",").forEach(function(a) {
    return r.save(a);
  }), r;
}, ol, xs = function(e, t) {
  var r = Or.createElementNS ? Or.createElementNS((t || "http://www.w3.org/1999/xhtml").replace(/^https/, "http"), e) : Or.createElement(e);
  return r && r.style ? r : Or.createElement(e);
}, Ut = function n(e, t, r) {
  var a = getComputedStyle(e);
  return a[t] || a.getPropertyValue(t.replace(Js, "-$1").toLowerCase()) || a.getPropertyValue(t) || !r && n(e, ya(t) || t, 1) || "";
}, Ii = "O,Moz,ms,Ms,Webkit".split(","), ya = function(e, t, r) {
  var a = t || _r, s = a.style, i = 5;
  if (e in s && !r)
    return e;
  for (e = e.charAt(0).toUpperCase() + e.substr(1); i-- && !(Ii[i] + e in s); )
    ;
  return i < 0 ? null : (i === 3 ? "ms" : i >= 0 ? Ii[i] : "") + e;
}, ys = function() {
  Zd() && window.document && (Ei = window, Or = Ei.document, pa = Or.documentElement, _r = xs("div") || {
    style: {}
  }, xs("div"), tt = ya(tt), Tt = tt + "Origin", _r.style.cssText = "border-width:0;line-height:0;position:absolute;padding:0", ol = !!ya("perspective"), Zs = Qt.core.reverting, qs = 1);
}, Oi = function(e) {
  var t = e.ownerSVGElement, r = xs("svg", t && t.getAttribute("xmlns") || "http://www.w3.org/2000/svg"), a = e.cloneNode(!0), s;
  a.style.display = "block", r.appendChild(a), pa.appendChild(r);
  try {
    s = a.getBBox();
  } catch {
  }
  return r.removeChild(a), pa.removeChild(r), s;
}, Hi = function(e, t) {
  for (var r = t.length; r--; )
    if (e.hasAttribute(t[r]))
      return e.getAttribute(t[r]);
}, ll = function(e) {
  var t, r;
  try {
    t = e.getBBox();
  } catch {
    t = Oi(e), r = 1;
  }
  return t && (t.width || t.height) || r || (t = Oi(e)), t && !t.width && !t.x && !t.y ? {
    x: +Hi(e, ["x", "cx", "x1"]) || 0,
    y: +Hi(e, ["y", "cy", "y1"]) || 0,
    width: 0,
    height: 0
  } : t;
}, Al = function(e) {
  return !!(e.getCTM && (!e.parentNode || e.ownerSVGElement) && ll(e));
}, Nr = function(e, t) {
  if (t) {
    var r = e.style, a;
    t in Cr && t !== Tt && (t = tt), r.removeProperty ? (a = t.substr(0, 2), (a === "ms" || t.substr(0, 6) === "webkit") && (t = "-" + t), r.removeProperty(a === "--" ? t : t.replace(Js, "-$1").toLowerCase())) : r.removeAttribute(t);
  }
}, Hr = function(e, t, r, a, s, i) {
  var o = new Gt(e._pt, t, r, 0, 1, i ? nl : al);
  return e._pt = o, o.b = a, o.e = s, e._props.push(r), o;
}, Yi = {
  deg: 1,
  rad: 1,
  turn: 1
}, dc = {
  grid: 1,
  flex: 1
}, Lr = function n(e, t, r, a) {
  var s = parseFloat(r) || 0, i = (r + "").trim().substr((s + "").length) || "px", o = _r.style, l = Jd.test(t), d = e.tagName.toLowerCase() === "svg", c = (d ? "client" : "offset") + (l ? "Width" : "Height"), v = 100, f = a === "px", u = a === "%", g, p, m, w;
  if (a === i || !s || Yi[a] || Yi[i])
    return s;
  if (i !== "px" && !f && (s = n(e, t, r, "px")), w = e.getCTM && Al(e), (u || i === "%") && (Cr[t] || ~t.indexOf("adius")))
    return g = w ? e.getBBox()[l ? "width" : "height"] : e[c], lt(u ? s / g * v : s / 100 * g);
  if (o[l ? "width" : "height"] = v + (f ? i : a), p = a !== "rem" && ~t.indexOf("adius") || a === "em" && e.appendChild && !d ? e : e.parentNode, w && (p = (e.ownerSVGElement || {}).parentNode), (!p || p === Or || !p.appendChild) && (p = Or.body), m = p._gsap, m && u && m.width && l && m.time === Ft.time && !m.uncache)
    return lt(s / m.width * v);
  if (u && (t === "height" || t === "width")) {
    var y = e.style[t];
    e.style[t] = v + a, g = e[c], y ? e.style[t] = y : Nr(e, t);
  } else
    (u || i === "%") && !dc[Ut(p, "display")] && (o.position = Ut(e, "position")), p === e && (o.position = "static"), p.appendChild(_r), g = _r[c], p.removeChild(_r), o.position = "absolute";
  return l && u && (m = $r(p), m.time = Ft.time, m.width = p[c]), lt(f ? g * s / v : g && s ? v / g * s : 0);
}, br = function(e, t, r, a) {
  var s;
  return qs || ys(), t in vr && t !== "transform" && (t = vr[t], ~t.indexOf(",") && (t = t.split(",")[0])), Cr[t] && t !== "transform" ? (s = Ka(e, a), s = t !== "transformOrigin" ? s[t] : s.svg ? s.origin : Dn(Ut(e, Tt)) + " " + s.zOrigin + "px") : (s = e.style[t], (!s || s === "auto" || a || ~(s + "").indexOf("calc(")) && (s = Cn[t] && Cn[t](e, t, r) || Ut(e, t) || zo(e, t) || (t === "opacity" ? 1 : 0))), r && !~(s + "").trim().indexOf(" ") ? Lr(e, t, s, r) + r : s;
}, cc = function(e, t, r, a) {
  if (!r || r === "none") {
    var s = ya(t, e, 1), i = s && Ut(e, s, 1);
    i && i !== r ? (t = s, r = i) : t === "borderColor" && (r = Ut(e, "borderTopColor"));
  }
  var o = new Gt(this._pt, e.style, t, 0, 1, el), l = 0, d = 0, c, v, f, u, g, p, m, w, y, C, D, k;
  if (o.b = r, o.e = a, r += "", a += "", a.substring(0, 6) === "var(--" && (a = Ut(e, a.substring(4, a.indexOf(")")))), a === "auto" && (p = e.style[t], e.style[t] = a, a = Ut(e, t) || a, p ? e.style[t] = p : Nr(e, t)), c = [r, a], Vo(c), r = c[0], a = c[1], f = r.match(ca) || [], k = a.match(ca) || [], k.length) {
    for (; v = ca.exec(a); )
      m = v[0], y = a.substring(l, v.index), g ? g = (g + 1) % 5 : (y.substr(-5) === "rgba(" || y.substr(-5) === "hsla(") && (g = 1), m !== (p = f[d++] || "") && (u = parseFloat(p) || 0, D = p.substr((u + "").length), m.charAt(1) === "=" && (m = ua(u, m) + D), w = parseFloat(m), C = m.substr((w + "").length), l = ca.lastIndex - C.length, C || (C = C || Vt.units[t] || D, l === a.length && (a += C, o.e += C)), D !== C && (u = Lr(e, t, p, C) || 0), o._pt = {
        _next: o._pt,
        p: y || d === 1 ? y : ",",
        //note: SVG spec allows omission of comma/space when a negative sign is wedged between two numbers, like 2.5-5.3 instead of 2.5,-5.3 but when tweening, the negative value may switch to positive, so we insert the comma just in case.
        s: u,
        c: w - u,
        m: g && g < 4 || t === "zIndex" ? Math.round : 0
      });
    o.c = l < a.length ? a.substring(l, a.length) : "";
  } else
    o.r = t === "display" && a === "none" ? nl : al;
  return ko.test(a) && (o.e = 0), this._pt = o, o;
}, Gi = {
  top: "0%",
  bottom: "100%",
  left: "0%",
  right: "100%",
  center: "50%"
}, vc = function(e) {
  var t = e.split(" "), r = t[0], a = t[1] || "50%";
  return (r === "top" || r === "bottom" || a === "left" || a === "right") && (e = r, r = a, a = e), t[0] = Gi[r] || r, t[1] = Gi[a] || a, t.join(" ");
}, fc = function(e, t) {
  if (t.tween && t.tween._time === t.tween._dur) {
    var r = t.t, a = r.style, s = t.u, i = r._gsap, o, l, d;
    if (s === "all" || s === !0)
      a.cssText = "", l = 1;
    else
      for (s = s.split(","), d = s.length; --d > -1; )
        o = s[d], Cr[o] && (l = 1, o = o === "transformOrigin" ? Tt : tt), Nr(r, o);
    l && (Nr(r, tt), i && (i.svg && r.removeAttribute("transform"), a.scale = a.rotate = a.translate = "none", Ka(r, 1), i.uncache = 1, sl(a)));
  }
}, Cn = {
  clearProps: function(e, t, r, a, s) {
    if (s.data !== "isFromStart") {
      var i = e._pt = new Gt(e._pt, t, r, 0, 0, fc);
      return i.u = a, i.pr = -10, i.tween = s, e._props.push(r), 1;
    }
  }
  /* className feature (about 0.4kb gzipped).
  , className(plugin, target, property, endValue, tween) {
  	let _renderClassName = (ratio, data) => {
  			data.css.render(ratio, data.css);
  			if (!ratio || ratio === 1) {
  				let inline = data.rmv,
  					target = data.t,
  					p;
  				target.setAttribute("class", ratio ? data.e : data.b);
  				for (p in inline) {
  					_removeProperty(target, p);
  				}
  			}
  		},
  		_getAllStyles = (target) => {
  			let styles = {},
  				computed = getComputedStyle(target),
  				p;
  			for (p in computed) {
  				if (isNaN(p) && p !== "cssText" && p !== "length") {
  					styles[p] = computed[p];
  				}
  			}
  			_setDefaults(styles, _parseTransform(target, 1));
  			return styles;
  		},
  		startClassList = target.getAttribute("class"),
  		style = target.style,
  		cssText = style.cssText,
  		cache = target._gsap,
  		classPT = cache.classPT,
  		inlineToRemoveAtEnd = {},
  		data = {t:target, plugin:plugin, rmv:inlineToRemoveAtEnd, b:startClassList, e:(endValue.charAt(1) !== "=") ? endValue : startClassList.replace(new RegExp("(?:\\s|^)" + endValue.substr(2) + "(?![\\w-])"), "") + ((endValue.charAt(0) === "+") ? " " + endValue.substr(2) : "")},
  		changingVars = {},
  		startVars = _getAllStyles(target),
  		transformRelated = /(transform|perspective)/i,
  		endVars, p;
  	if (classPT) {
  		classPT.r(1, classPT.d);
  		_removeLinkedListItem(classPT.d.plugin, classPT, "_pt");
  	}
  	target.setAttribute("class", data.e);
  	endVars = _getAllStyles(target, true);
  	target.setAttribute("class", startClassList);
  	for (p in endVars) {
  		if (endVars[p] !== startVars[p] && !transformRelated.test(p)) {
  			changingVars[p] = endVars[p];
  			if (!style[p] && style[p] !== "0") {
  				inlineToRemoveAtEnd[p] = 1;
  			}
  		}
  	}
  	cache.classPT = plugin._pt = new PropTween(plugin._pt, target, "className", 0, 0, _renderClassName, data, 0, -11);
  	if (style.cssText !== cssText) { //only apply if things change. Otherwise, in cases like a background-image that's pulled dynamically, it could cause a refresh. See https://gsap.com/forums/topic/20368-possible-gsap-bug-switching-classnames-in-chrome/.
  		style.cssText = cssText; //we recorded cssText before we swapped classes and ran _getAllStyles() because in cases when a className tween is overwritten, we remove all the related tweening properties from that class change (otherwise class-specific stuff can't override properties we've directly set on the target's style object due to specificity).
  	}
  	_parseTransform(target, true); //to clear the caching of transforms
  	data.css = new gsap.plugins.css();
  	data.css.init(target, changingVars, tween);
  	plugin._props.push(...data.css._props);
  	return 1;
  }
  */
}, Fa = [1, 0, 0, 1, 0, 0], dl = {}, cl = function(e) {
  return e === "matrix(1, 0, 0, 1, 0, 0)" || e === "none" || !e;
}, Ti = function(e) {
  var t = Ut(e, tt);
  return cl(t) ? Fa : t.substr(7).match(yo).map(lt);
}, Ws = function(e, t) {
  var r = e._gsap || $r(e), a = e.style, s = Ti(e), i, o, l, d;
  return r.svg && e.getAttribute("transform") ? (l = e.transform.baseVal.consolidate().matrix, s = [l.a, l.b, l.c, l.d, l.e, l.f], s.join(",") === "1,0,0,1,0,0" ? Fa : s) : (s === Fa && !e.offsetParent && e !== pa && !r.svg && (l = a.display, a.display = "block", i = e.parentNode, (!i || !e.offsetParent && !e.getBoundingClientRect().width) && (d = 1, o = e.nextElementSibling, pa.appendChild(e)), s = Ti(e), l ? a.display = l : Nr(e, "display"), d && (o ? i.insertBefore(e, o) : i ? i.appendChild(e) : pa.removeChild(e))), t && s.length > 6 ? [s[0], s[1], s[4], s[5], s[12], s[13]] : s);
}, ks = function(e, t, r, a, s, i) {
  var o = e._gsap, l = s || Ws(e, !0), d = o.xOrigin || 0, c = o.yOrigin || 0, v = o.xOffset || 0, f = o.yOffset || 0, u = l[0], g = l[1], p = l[2], m = l[3], w = l[4], y = l[5], C = t.split(" "), D = parseFloat(C[0]) || 0, k = parseFloat(C[1]) || 0, S, x, P, M;
  r ? l !== Fa && (x = u * m - g * p) && (P = D * (m / x) + k * (-p / x) + (p * y - m * w) / x, M = D * (-g / x) + k * (u / x) - (u * y - g * w) / x, D = P, k = M) : (S = ll(e), D = S.x + (~C[0].indexOf("%") ? D / 100 * S.width : D), k = S.y + (~(C[1] || C[0]).indexOf("%") ? k / 100 * S.height : k)), a || a !== !1 && o.smooth ? (w = D - d, y = k - c, o.xOffset = v + (w * u + y * p) - w, o.yOffset = f + (w * g + y * m) - y) : o.xOffset = o.yOffset = 0, o.xOrigin = D, o.yOrigin = k, o.smooth = !!a, o.origin = t, o.originIsAbsolute = !!r, e.style[Tt] = "0px 0px", i && (Hr(i, o, "xOrigin", d, D), Hr(i, o, "yOrigin", c, k), Hr(i, o, "xOffset", v, o.xOffset), Hr(i, o, "yOffset", f, o.yOffset)), e.setAttribute("data-svg-origin", D + " " + k);
}, Ka = function(e, t) {
  var r = e._gsap || new Zo(e);
  if ("x" in r && !t && !r.uncache)
    return r;
  var a = e.style, s = r.scaleX < 0, i = "px", o = "deg", l = getComputedStyle(e), d = Ut(e, Tt) || "0", c, v, f, u, g, p, m, w, y, C, D, k, S, x, P, M, R, Q, F, J, Z, E, Y, O, X, W, oe, Be, Ae, pe, ye, de;
  return c = v = f = p = m = w = y = C = D = 0, u = g = 1, r.svg = !!(e.getCTM && Al(e)), l.translate && ((l.translate !== "none" || l.scale !== "none" || l.rotate !== "none") && (a[tt] = (l.translate !== "none" ? "translate3d(" + (l.translate + " 0 0").split(" ").slice(0, 3).join(", ") + ") " : "") + (l.rotate !== "none" ? "rotate(" + l.rotate + ") " : "") + (l.scale !== "none" ? "scale(" + l.scale.split(" ").join(",") + ") " : "") + (l[tt] !== "none" ? l[tt] : "")), a.scale = a.rotate = a.translate = "none"), x = Ws(e, r.svg), r.svg && (r.uncache ? (X = e.getBBox(), d = r.xOrigin - X.x + "px " + (r.yOrigin - X.y) + "px", O = "") : O = !t && e.getAttribute("data-svg-origin"), ks(e, O || d, !!O || r.originIsAbsolute, r.smooth !== !1, x)), k = r.xOrigin || 0, S = r.yOrigin || 0, x !== Fa && (Q = x[0], F = x[1], J = x[2], Z = x[3], c = E = x[4], v = Y = x[5], x.length === 6 ? (u = Math.sqrt(Q * Q + F * F), g = Math.sqrt(Z * Z + J * J), p = Q || F ? Aa(F, Q) * Jr : 0, y = J || Z ? Aa(J, Z) * Jr + p : 0, y && (g *= Math.abs(Math.cos(y * ha))), r.svg && (c -= k - (k * Q + S * J), v -= S - (k * F + S * Z))) : (de = x[6], pe = x[7], oe = x[8], Be = x[9], Ae = x[10], ye = x[11], c = x[12], v = x[13], f = x[14], P = Aa(de, Ae), m = P * Jr, P && (M = Math.cos(-P), R = Math.sin(-P), O = E * M + oe * R, X = Y * M + Be * R, W = de * M + Ae * R, oe = E * -R + oe * M, Be = Y * -R + Be * M, Ae = de * -R + Ae * M, ye = pe * -R + ye * M, E = O, Y = X, de = W), P = Aa(-J, Ae), w = P * Jr, P && (M = Math.cos(-P), R = Math.sin(-P), O = Q * M - oe * R, X = F * M - Be * R, W = J * M - Ae * R, ye = Z * R + ye * M, Q = O, F = X, J = W), P = Aa(F, Q), p = P * Jr, P && (M = Math.cos(P), R = Math.sin(P), O = Q * M + F * R, X = E * M + Y * R, F = F * M - Q * R, Y = Y * M - E * R, Q = O, E = X), m && Math.abs(m) + Math.abs(p) > 359.9 && (m = p = 0, w = 180 - w), u = lt(Math.sqrt(Q * Q + F * F + J * J)), g = lt(Math.sqrt(Y * Y + de * de)), P = Aa(E, Y), y = Math.abs(P) > 2e-4 ? P * Jr : 0, D = ye ? 1 / (ye < 0 ? -ye : ye) : 0), r.svg && (O = e.getAttribute("transform"), r.forceCSS = e.setAttribute("transform", "") || !cl(Ut(e, tt)), O && e.setAttribute("transform", O))), Math.abs(y) > 90 && Math.abs(y) < 270 && (s ? (u *= -1, y += p <= 0 ? 180 : -180, p += p <= 0 ? 180 : -180) : (g *= -1, y += y <= 0 ? 180 : -180)), t = t || r.uncache, r.x = c - ((r.xPercent = c && (!t && r.xPercent || (Math.round(e.offsetWidth / 2) === Math.round(-c) ? -50 : 0))) ? e.offsetWidth * r.xPercent / 100 : 0) + i, r.y = v - ((r.yPercent = v && (!t && r.yPercent || (Math.round(e.offsetHeight / 2) === Math.round(-v) ? -50 : 0))) ? e.offsetHeight * r.yPercent / 100 : 0) + i, r.z = f + i, r.scaleX = lt(u), r.scaleY = lt(g), r.rotation = lt(p) + o, r.rotationX = lt(m) + o, r.rotationY = lt(w) + o, r.skewX = y + o, r.skewY = C + o, r.transformPerspective = D + i, (r.zOrigin = parseFloat(d.split(" ")[2]) || !t && r.zOrigin || 0) && (a[Tt] = Dn(d)), r.xOffset = r.yOffset = 0, r.force3D = Vt.force3D, r.renderTransform = r.svg ? pc : ol ? vl : uc, r.uncache = 0, r;
}, Dn = function(e) {
  return (e = e.split(" "))[0] + " " + e[1];
}, as = function(e, t, r) {
  var a = Ct(t);
  return lt(parseFloat(t) + parseFloat(Lr(e, "x", r + "px", a))) + a;
}, uc = function(e, t) {
  t.z = "0px", t.rotationY = t.rotationX = "0deg", t.force3D = 0, vl(e, t);
}, Vr = "0deg", Ma = "0px", qr = ") ", vl = function(e, t) {
  var r = t || this, a = r.xPercent, s = r.yPercent, i = r.x, o = r.y, l = r.z, d = r.rotation, c = r.rotationY, v = r.rotationX, f = r.skewX, u = r.skewY, g = r.scaleX, p = r.scaleY, m = r.transformPerspective, w = r.force3D, y = r.target, C = r.zOrigin, D = "", k = w === "auto" && e && e !== 1 || w === !0;
  if (C && (v !== Vr || c !== Vr)) {
    var S = parseFloat(c) * ha, x = Math.sin(S), P = Math.cos(S), M;
    S = parseFloat(v) * ha, M = Math.cos(S), i = as(y, i, x * M * -C), o = as(y, o, -Math.sin(S) * -C), l = as(y, l, P * M * -C + C);
  }
  m !== Ma && (D += "perspective(" + m + qr), (a || s) && (D += "translate(" + a + "%, " + s + "%) "), (k || i !== Ma || o !== Ma || l !== Ma) && (D += l !== Ma || k ? "translate3d(" + i + ", " + o + ", " + l + ") " : "translate(" + i + ", " + o + qr), d !== Vr && (D += "rotate(" + d + qr), c !== Vr && (D += "rotateY(" + c + qr), v !== Vr && (D += "rotateX(" + v + qr), (f !== Vr || u !== Vr) && (D += "skew(" + f + ", " + u + qr), (g !== 1 || p !== 1) && (D += "scale(" + g + ", " + p + qr), y.style[tt] = D || "translate(0, 0)";
}, pc = function(e, t) {
  var r = t || this, a = r.xPercent, s = r.yPercent, i = r.x, o = r.y, l = r.rotation, d = r.skewX, c = r.skewY, v = r.scaleX, f = r.scaleY, u = r.target, g = r.xOrigin, p = r.yOrigin, m = r.xOffset, w = r.yOffset, y = r.forceCSS, C = parseFloat(i), D = parseFloat(o), k, S, x, P, M;
  l = parseFloat(l), d = parseFloat(d), c = parseFloat(c), c && (c = parseFloat(c), d += c, l += c), l || d ? (l *= ha, d *= ha, k = Math.cos(l) * v, S = Math.sin(l) * v, x = Math.sin(l - d) * -f, P = Math.cos(l - d) * f, d && (c *= ha, M = Math.tan(d - c), M = Math.sqrt(1 + M * M), x *= M, P *= M, c && (M = Math.tan(c), M = Math.sqrt(1 + M * M), k *= M, S *= M)), k = lt(k), S = lt(S), x = lt(x), P = lt(P)) : (k = v, P = f, S = x = 0), (C && !~(i + "").indexOf("px") || D && !~(o + "").indexOf("px")) && (C = Lr(u, "x", i, "px"), D = Lr(u, "y", o, "px")), (g || p || m || w) && (C = lt(C + g - (g * k + p * x) + m), D = lt(D + p - (g * S + p * P) + w)), (a || s) && (M = u.getBBox(), C = lt(C + a / 100 * M.width), D = lt(D + s / 100 * M.height)), M = "matrix(" + k + "," + S + "," + x + "," + P + "," + C + "," + D + ")", u.setAttribute("transform", M), y && (u.style[tt] = M);
}, hc = function(e, t, r, a, s) {
  var i = 360, o = bt(s), l = parseFloat(s) * (o && ~s.indexOf("rad") ? Jr : 1), d = l - a, c = a + d + "deg", v, f;
  return o && (v = s.split("_")[1], v === "short" && (d %= i, d !== d % (i / 2) && (d += d < 0 ? i : -i)), v === "cw" && d < 0 ? d = (d + i * Si) % i - ~~(d / i) * i : v === "ccw" && d > 0 && (d = (d - i * Si) % i - ~~(d / i) * i)), e._pt = f = new Gt(e._pt, t, r, a, d, _d), f.e = c, f.u = "deg", e._props.push(r), f;
}, Qi = function(e, t) {
  for (var r in t)
    e[r] = t[r];
  return e;
}, gc = function(e, t, r) {
  var a = Qi({}, r._gsap), s = "perspective,force3D,transformOrigin,svgOrigin", i = r.style, o, l, d, c, v, f, u, g;
  a.svg ? (d = r.getAttribute("transform"), r.setAttribute("transform", ""), i[tt] = t, o = Ka(r, 1), Nr(r, tt), r.setAttribute("transform", d)) : (d = getComputedStyle(r)[tt], i[tt] = t, o = Ka(r, 1), i[tt] = d);
  for (l in Cr)
    d = a[l], c = o[l], d !== c && s.indexOf(l) < 0 && (u = Ct(d), g = Ct(c), v = u !== g ? Lr(r, l, d, g) : parseFloat(d), f = parseFloat(c), e._pt = new Gt(e._pt, o, l, v, f - v, bs), e._pt.u = g || 0, e._props.push(l));
  Qi(o, a);
};
Yt("padding,margin,Width,Radius", function(n, e) {
  var t = "Top", r = "Right", a = "Bottom", s = "Left", i = (e < 3 ? [t, r, a, s] : [t + s, t + r, a + r, a + s]).map(function(o) {
    return e < 2 ? n + o : "border" + o + n;
  });
  Cn[e > 1 ? "border" + n : n] = function(o, l, d, c, v) {
    var f, u;
    if (arguments.length < 4)
      return f = i.map(function(g) {
        return br(o, g, d);
      }), u = f.join(" "), u.split(f[0]).length === 5 ? f[0] : u;
    f = (c + "").split(" "), u = {}, i.forEach(function(g, p) {
      return u[g] = f[p] = f[p] || f[(p - 1) / 2 | 0];
    }), o.init(l, u, v);
  };
});
var fl = {
  name: "css",
  register: ys,
  targetTest: function(e) {
    return e.style && e.nodeType;
  },
  init: function(e, t, r, a, s) {
    var i = this._props, o = e.style, l = r.vars.startAt, d, c, v, f, u, g, p, m, w, y, C, D, k, S, x, P, M;
    qs || ys(), this.styles = this.styles || il(e), P = this.styles.props, this.tween = r;
    for (p in t)
      if (p !== "autoRound" && (c = t[p], !(Xt[p] && Jo(p, t, r, a, e, s)))) {
        if (u = typeof c, g = Cn[p], u === "function" && (c = c.call(r, a, e, s), u = typeof c), u === "string" && ~c.indexOf("random(") && (c = ja(c)), g)
          g(this, e, p, c, r) && (x = 1);
        else if (p.substr(0, 2) === "--")
          d = (getComputedStyle(e).getPropertyValue(p) + "").trim(), c += "", Gr.lastIndex = 0, Gr.test(d) || (m = Ct(d), w = Ct(c), w ? m !== w && (d = Lr(e, p, d, w) + w) : m && (c += m)), this.add(o, "setProperty", d, c, a, s, 0, 0, p), i.push(p), P.push(p, 0, o[p]);
        else if (u !== "undefined") {
          if (l && p in l ? (d = typeof l[p] == "function" ? l[p].call(r, a, e, s) : l[p], bt(d) && ~d.indexOf("random(") && (d = ja(d)), Ct(d + "") || d === "auto" || (d += Vt.units[p] || Ct(br(e, p)) || ""), (d + "").charAt(1) === "=" && (d = br(e, p))) : d = br(e, p), f = parseFloat(d), y = u === "string" && c.charAt(1) === "=" && c.substr(0, 2), y && (c = c.substr(2)), v = parseFloat(c), p in vr && (p === "autoAlpha" && (f === 1 && br(e, "visibility") === "hidden" && v && (f = 0), P.push("visibility", 0, o.visibility), Hr(this, o, "visibility", f ? "inherit" : "hidden", v ? "inherit" : "hidden", !v)), p !== "scale" && p !== "transform" && (p = vr[p], ~p.indexOf(",") && (p = p.split(",")[0]))), C = p in Cr, C) {
            if (this.styles.save(p), M = c, u === "string" && c.substring(0, 6) === "var(--") {
              if (c = Ut(e, c.substring(4, c.indexOf(")"))), c.substring(0, 5) === "calc(") {
                var R = e.style.perspective;
                e.style.perspective = c, c = Ut(e, "perspective"), R ? e.style.perspective = R : Nr(e, "perspective");
              }
              v = parseFloat(c);
            }
            if (D || (k = e._gsap, k.renderTransform && !t.parseTransform || Ka(e, t.parseTransform), S = t.smoothOrigin !== !1 && k.smooth, D = this._pt = new Gt(this._pt, o, tt, 0, 1, k.renderTransform, k, 0, -1), D.dep = 1), p === "scale")
              this._pt = new Gt(this._pt, k, "scaleY", k.scaleY, (y ? ua(k.scaleY, y + v) : v) - k.scaleY || 0, bs), this._pt.u = 0, i.push("scaleY", p), p += "X";
            else if (p === "transformOrigin") {
              P.push(Tt, 0, o[Tt]), c = vc(c), k.svg ? ks(e, c, 0, S, 0, this) : (w = parseFloat(c.split(" ")[2]) || 0, w !== k.zOrigin && Hr(this, k, "zOrigin", k.zOrigin, w), Hr(this, o, p, Dn(d), Dn(c)));
              continue;
            } else if (p === "svgOrigin") {
              ks(e, c, 1, S, 0, this);
              continue;
            } else if (p in dl) {
              hc(this, k, p, f, y ? ua(f, y + c) : c);
              continue;
            } else if (p === "smoothOrigin") {
              Hr(this, k, "smooth", k.smooth, c);
              continue;
            } else if (p === "force3D") {
              k[p] = c;
              continue;
            } else if (p === "transform") {
              gc(this, c, e);
              continue;
            }
          } else p in o || (p = ya(p) || p);
          if (C || (v || v === 0) && (f || f === 0) && !Wd.test(c) && p in o)
            m = (d + "").substr((f + "").length), v || (v = 0), w = Ct(c) || (p in Vt.units ? Vt.units[p] : m), m !== w && (f = Lr(e, p, d, w)), this._pt = new Gt(this._pt, C ? k : o, p, f, (y ? ua(f, y + v) : v) - f, !C && (w === "px" || p === "zIndex") && t.autoRound !== !1 ? tc : bs), this._pt.u = w || 0, C && M !== c ? (this._pt.b = d, this._pt.e = M, this._pt.r = ec) : m !== w && w !== "%" && (this._pt.b = d, this._pt.r = $d);
          else if (p in o)
            cc.call(this, e, p, d, y ? y + c : c);
          else if (p in e)
            this.add(e, p, d || e[p], y ? y + c : c, a, s);
          else if (p !== "parseTransform") {
            Ts(p, c);
            continue;
          }
          C || (p in o ? P.push(p, 0, o[p]) : typeof e[p] == "function" ? P.push(p, 2, e[p]()) : P.push(p, 1, d || e[p])), i.push(p);
        }
      }
    x && tl(this);
  },
  render: function(e, t) {
    if (t.tween._time || !Zs())
      for (var r = t._pt; r; )
        r.r(e, r.d), r = r._next;
    else
      t.styles.revert();
  },
  get: br,
  aliases: vr,
  getSetter: function(e, t, r) {
    var a = vr[t];
    return a && a.indexOf(",") < 0 && (t = a), t in Cr && t !== Tt && (e._gsap.x || br(e, "x")) ? r && Ri === r ? t === "scale" ? sc : nc : (Ri = r || {}) && (t === "scale" ? ic : oc) : e.style && !Hs(e.style[t]) ? rc : ~t.indexOf("-") ? ac : Us(e, t);
  },
  core: {
    _removeProperty: Nr,
    _getMatrix: Ws
  }
};
Qt.utils.checkPrefix = ya;
Qt.core.getStyleSaver = il;
(function(n, e, t, r) {
  var a = Yt(n + "," + e + "," + t, function(s) {
    Cr[s] = 1;
  });
  Yt(e, function(s) {
    Vt.units[s] = "deg", dl[s] = 1;
  }), vr[a[13]] = n + "," + e, Yt(r, function(s) {
    var i = s.split(":");
    vr[i[1]] = a[i[0]];
  });
})("x,y,z,scale,scaleX,scaleY,xPercent,yPercent", "rotation,rotationX,rotationY,skewX,skewY", "transform,transformOrigin,svgOrigin,force3D,smoothOrigin,transformPerspective", "0:translateX,1:translateY,2:translateZ,8:rotate,8:rotationZ,8:rotateZ,9:rotateX,10:rotateY");
Yt("x,y,z,top,right,bottom,left,width,height,fontSize,padding,margin,perspective", function(n) {
  Vt.units[n] = "px";
});
Qt.registerPlugin(fl);
var ve = Qt.registerPlugin(fl) || Qt;
ve.core.Tween;
const ln = () => {
  var n;
  return typeof window < "u" && !!((n = window.matchMedia) != null && n.call(window, "(prefers-reduced-motion: reduce)").matches);
}, Le = (n) => ln() ? 0 : n, ns = (n, e = "bottom") => {
  const t = e === "bottom" ? ve.fromTo(n, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: Le(0.28), ease: "power3.out", clearProps: "transform" }) : ve.fromTo(
    n,
    { scale: 0.94, opacity: 0 },
    { scale: 1, opacity: 1, duration: Le(0.3), ease: "back.out(1.6)", clearProps: "transform" }
  ), r = n.querySelectorAll("[data-stagger]"), a = r.length ? ve.fromTo(
    r,
    { y: 14, opacity: 0 },
    { y: 0, opacity: 1, duration: Le(0.32), ease: "power2.out", stagger: Le(0.045), delay: Le(0.08), clearProps: "transform" }
  ) : void 0;
  return {
    destroy() {
      t.kill(), a == null || a.kill();
    }
  };
}, Mn = (n, e = 0.92) => {
  ve.fromTo(n, { scale: e }, { scale: 1, duration: Le(0.35), ease: "back.out(3)", overwrite: !0, clearProps: "transform" });
}, mc = (n, e, t, r = 0.6) => {
  const a = { v: n };
  return ve.to(a, {
    v: e,
    duration: Le(r),
    ease: "power2.out",
    onUpdate: () => t(a.v),
    onComplete: () => t(e)
  });
}, Mt = (n, e = 10) => {
  let t = 0;
  const r = () => {
    cancelAnimationFrame(t), t = requestAnimationFrame(() => {
      n.style.fontSize = "";
      let i = parseFloat(getComputedStyle(n).fontSize), o = 20;
      for (; n.scrollWidth > n.clientWidth + 0.5 && i > e && o--; )
        i -= 1, n.style.fontSize = `${i}px`;
    });
  }, a = new ResizeObserver(r);
  a.observe(n);
  const s = new MutationObserver(r);
  return s.observe(n, { characterData: !0, childList: !0, subtree: !0 }), r(), {
    destroy() {
      cancelAnimationFrame(t), a.disconnect(), s.disconnect();
    }
  };
}, ka = 7.2, wc = -90 * Math.PI / 180, na = -16 * Math.PI / 180, ji = (n) => `${(12 + ka * Math.cos(n)).toFixed(2)} ${(12 + ka * Math.sin(n)).toFixed(2)}`, da = {
  x: 12 + ka * Math.cos(na),
  y: 12 + ka * Math.sin(na)
}, Ni = { x: -Math.sin(na), y: Math.cos(na) }, $a = { x: Math.cos(na), y: Math.sin(na) };
[
  [da.x + Ni.x * 4.4, da.y + Ni.y * 4.4],
  [da.x - $a.x * 3.2, da.y - $a.y * 3.2],
  [da.x + $a.x * 3.2, da.y + $a.y * 3.2]
].map(([n, e]) => `${n.toFixed(2)},${e.toFixed(2)}`).join(" ");
`${ji(wc)}${ka}${ka}${ji(na)}`;
const Li = 9.4, za = [0, 1, 2, 3, 4].map((n) => {
  const e = (-90 + n * 72) * Math.PI / 180;
  return `${(12 + Li * Math.cos(e)).toFixed(2)} ${(12 + Li * Math.sin(e)).toFixed(2)}`;
}), bc = `M ${za[0]} L ${za[2]} L ${za[4]} L ${za[1]} L ${za[3]} Z`;
var xc = /* @__PURE__ */ it('<circle cx="12" cy="12" r="10.6" stroke-width="1.6"></circle><path stroke-width="1.6" stroke-linejoin="miter" stroke-miterlimit="10"></path><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"></circle>', 1), yc = /* @__PURE__ */ it('<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none"></rect>'), kc = /* @__PURE__ */ it('<path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3"></path><path d="M17.6 3.6v3.4h-3.4"></path><path d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3"></path><path d="M6.4 20.4V17h3.4"></path><path d="M10.3 9.3v5.4l4.4-2.7z" fill="currentColor" stroke-width="1.4"></path>', 1), Bc = /* @__PURE__ */ it('<path d="M13.2 2.8 5.6 13.4h5.6l-1 7.8 7.6-10.6h-5.6z" fill="currentColor" stroke-width="1.4"></path>'), Cc = /* @__PURE__ */ it('<path d="M4 6.5h16"></path><path d="M4 12h11"></path><path d="M4 17.5h7"></path>', 1), Dc = /* @__PURE__ */ it('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"></path>'), Mc = /* @__PURE__ */ it('<path d="M12 5.5v13M5.5 12h13"></path>'), zc = /* @__PURE__ */ it('<path d="M5.5 12h13"></path>'), Pc = /* @__PURE__ */ it('<path d="M15.5 9a4.2 4.2 0 0 1 0 6"></path><path d="M18.2 6.5a8 8 0 0 1 0 11"></path>', 1), Ec = /* @__PURE__ */ it('<path d="M15.5 9.5l5 5M20.5 9.5l-5 5"></path>'), Rc = /* @__PURE__ */ it('<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" stroke-width="1.6"></path><!>', 1), Sc = /* @__PURE__ */ it('<path d="M3.5 3.5l17 17"></path>'), Ic = /* @__PURE__ */ it('<path d="M9 17.5V6.2l10-2v11"></path><circle cx="6.8" cy="17.6" r="2.3" fill="currentColor"></circle><circle cx="16.8" cy="15.4" r="2.3" fill="currentColor"></circle><!>', 1), Oc = /* @__PURE__ */ it('<circle cx="12" cy="12" r="8.5"></circle><path d="M12 11v5.5"></path><circle cx="12" cy="7.8" r="0.6" fill="currentColor"></circle>', 1), Hc = /* @__PURE__ */ it('<path d="M4.2 12a7.8 7.8 0 1 0 2.3-5.5"></path><path d="M4 4.5V8h3.5"></path><path d="M12 8v4.3l2.8 1.8"></path>', 1), Yc = /* @__PURE__ */ it('<path d="M5 5.5c2.3-1 4.7-1 7 .4 2.3-1.4 4.7-1.4 7-.4v13c-2.3-1-4.7-1-7 .4-2.3-1.4-4.7-1.4-7-.4z"></path><path d="M12 5.9v13"></path>', 1), Gc = /* @__PURE__ */ it('<path d="M12 3.5l2.4 5.1 5.6.7-4.1 3.9 1 5.5L12 16l-4.9 2.7 1-5.5L4 9.3l5.6-.7z" fill="currentColor" stroke-width="1.4"></path>'), Tc = /* @__PURE__ */ it('<path d="M5.5 12.5l4.2 4.2 8.8-9.4"></path>'), Qc = /* @__PURE__ */ it('<path d="M7 9.5l5 5 5-5"></path>'), jc = /* @__PURE__ */ it('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><!></svg>');
const Nc = {
  hash: "svelte-1qg82sh",
  code: ".hud-icon.svelte-1qg82sh {display:block;flex:none;overflow:visible;}"
};
function ht(n, e) {
  jt(e, !0), Jt(n, Nc);
  const t = gr(e, "size", 3, 24), r = gr(e, "class", 3, "");
  var a = jc(), s = h(a);
  {
    var i = (l) => {
      var d = xc(), c = B(_(d));
      T(c, "d", bc), b(l, d);
    }, o = (l) => {
      var d = me(), c = _(d);
      {
        var v = (u) => {
          var g = yc();
          b(u, g);
        }, f = (u) => {
          var g = me(), p = _(g);
          {
            var m = (y) => {
              var C = kc();
              b(y, C);
            }, w = (y) => {
              var C = me(), D = _(C);
              {
                var k = (x) => {
                  var P = Bc();
                  b(x, P);
                }, S = (x) => {
                  var P = me(), M = _(P);
                  {
                    var R = (F) => {
                      var J = Cc();
                      b(F, J);
                    }, Q = (F) => {
                      var J = me(), Z = _(J);
                      {
                        var E = (O) => {
                          var X = Dc();
                          b(O, X);
                        }, Y = (O) => {
                          var X = me(), W = _(X);
                          {
                            var oe = (Ae) => {
                              var pe = Mc();
                              b(Ae, pe);
                            }, Be = (Ae) => {
                              var pe = me(), ye = _(pe);
                              {
                                var de = (ke) => {
                                  var Me = zc();
                                  b(ke, Me);
                                }, le = (ke) => {
                                  var Me = me(), Ce = _(Me);
                                  {
                                    var ee = (ge) => {
                                      var ie = Rc(), ze = B(_(ie));
                                      {
                                        var q = (U) => {
                                          var j = Pc();
                                          b(U, j);
                                        }, re = (U) => {
                                          var j = Ec();
                                          b(U, j);
                                        };
                                        G(ze, (U) => {
                                          e.name === "sound" ? U(q) : U(re, !1);
                                        });
                                      }
                                      b(ge, ie);
                                    }, $ = (ge) => {
                                      var ie = me(), ze = _(ie);
                                      {
                                        var q = (U) => {
                                          var j = Ic(), te = B(_(j), 3);
                                          {
                                            var we = (Ie) => {
                                              var he = Sc();
                                              b(Ie, he);
                                            };
                                            G(te, (Ie) => {
                                              e.name === "musicOff" && Ie(we);
                                            });
                                          }
                                          b(U, j);
                                        }, re = (U) => {
                                          var j = me(), te = _(j);
                                          {
                                            var we = (he) => {
                                              var Ee = Oc();
                                              b(he, Ee);
                                            }, Ie = (he) => {
                                              var Ee = me(), rt = _(Ee);
                                              {
                                                var gt = (Oe) => {
                                                  var Xe = Hc();
                                                  b(Oe, Xe);
                                                }, dt = (Oe) => {
                                                  var Xe = me(), ut = _(Xe);
                                                  {
                                                    var ct = (pt) => {
                                                      var mt = Yc();
                                                      b(pt, mt);
                                                    }, Je = (pt) => {
                                                      var mt = me(), We = _(mt);
                                                      {
                                                        var Ke = (Te) => {
                                                          var at = Gc();
                                                          b(Te, at);
                                                        }, be = (Te) => {
                                                          var at = me(), Qe = _(at);
                                                          {
                                                            var _e = (Pe) => {
                                                              var je = Tc();
                                                              b(Pe, je);
                                                            }, St = (Pe) => {
                                                              var je = me(), Ue = _(je);
                                                              {
                                                                var xe = (Re) => {
                                                                  var yt = Qc();
                                                                  b(Re, yt);
                                                                };
                                                                G(
                                                                  Ue,
                                                                  (Re) => {
                                                                    e.name === "chevron" && Re(xe);
                                                                  },
                                                                  !0
                                                                );
                                                              }
                                                              b(Pe, je);
                                                            };
                                                            G(
                                                              Qe,
                                                              (Pe) => {
                                                                e.name === "check" ? Pe(_e) : Pe(St, !1);
                                                              },
                                                              !0
                                                            );
                                                          }
                                                          b(Te, at);
                                                        };
                                                        G(
                                                          We,
                                                          (Te) => {
                                                            e.name === "bonus" ? Te(Ke) : Te(be, !1);
                                                          },
                                                          !0
                                                        );
                                                      }
                                                      b(pt, mt);
                                                    };
                                                    G(
                                                      ut,
                                                      (pt) => {
                                                        e.name === "rules" ? pt(ct) : pt(Je, !1);
                                                      },
                                                      !0
                                                    );
                                                  }
                                                  b(Oe, Xe);
                                                };
                                                G(
                                                  rt,
                                                  (Oe) => {
                                                    e.name === "history" ? Oe(gt) : Oe(dt, !1);
                                                  },
                                                  !0
                                                );
                                              }
                                              b(he, Ee);
                                            };
                                            G(
                                              te,
                                              (he) => {
                                                e.name === "info" ? he(we) : he(Ie, !1);
                                              },
                                              !0
                                            );
                                          }
                                          b(U, j);
                                        };
                                        G(
                                          ze,
                                          (U) => {
                                            e.name === "music" || e.name === "musicOff" ? U(q) : U(re, !1);
                                          },
                                          !0
                                        );
                                      }
                                      b(ge, ie);
                                    };
                                    G(
                                      Ce,
                                      (ge) => {
                                        e.name === "sound" || e.name === "soundOff" ? ge(ee) : ge($, !1);
                                      },
                                      !0
                                    );
                                  }
                                  b(ke, Me);
                                };
                                G(
                                  ye,
                                  (ke) => {
                                    e.name === "minus" ? ke(de) : ke(le, !1);
                                  },
                                  !0
                                );
                              }
                              b(Ae, pe);
                            };
                            G(
                              W,
                              (Ae) => {
                                e.name === "plus" ? Ae(oe) : Ae(Be, !1);
                              },
                              !0
                            );
                          }
                          b(O, X);
                        };
                        G(
                          Z,
                          (O) => {
                            e.name === "close" ? O(E) : O(Y, !1);
                          },
                          !0
                        );
                      }
                      b(F, J);
                    };
                    G(
                      M,
                      (F) => {
                        e.name === "menu" ? F(R) : F(Q, !1);
                      },
                      !0
                    );
                  }
                  b(x, P);
                };
                G(
                  D,
                  (x) => {
                    e.name === "turbo" ? x(k) : x(S, !1);
                  },
                  !0
                );
              }
              b(y, C);
            };
            G(
              p,
              (y) => {
                e.name === "autoplay" ? y(m) : y(w, !1);
              },
              !0
            );
          }
          b(u, g);
        };
        G(
          c,
          (u) => {
            e.name === "stop" ? u(v) : u(f, !1);
          },
          !0
        );
      }
      b(l, d);
    };
    G(s, (l) => {
      e.name === "spin" ? l(i) : l(o, !1);
    });
  }
  L(() => {
    Ve(a, 0, `hud-icon ${r() ?? ""}`, "svelte-1qg82sh"), T(a, "width", t()), T(a, "height", t());
  }), b(n, a), Nt();
}
const Lc = (n, e, t) => {
  if (n.key === "Escape") {
    n.stopPropagation(), e();
    return;
  }
  if (n.key !== "Tab") return;
  const r = t();
  if (!r.length) return;
  const a = r[0], s = r[r.length - 1];
  n.shiftKey && document.activeElement === a ? (n.preventDefault(), s.focus()) : !n.shiftKey && document.activeElement === s && (n.preventDefault(), a.focus());
};
var Xc = /* @__PURE__ */ H('<div class="scrim svelte-wkmkrn"></div>'), Fc = /* @__PURE__ */ H('<footer class="foot svelte-wkmkrn"><!></footer>'), Kc = /* @__PURE__ */ H('<!> <section role="dialog" aria-modal="true" tabindex="-1"><header class="head svelte-wkmkrn"><h2 class="title svelte-wkmkrn"> </h2> <!> <button class="close svelte-wkmkrn" type="button"><svg class="x svelte-wkmkrn" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="bars svelte-wkmkrn" d="M6.6 6.6l10.8 10.8M17.4 6.6L6.6 17.4"></path><path class="gem svelte-wkmkrn" d="M12 9.3l2.7 2.7L12 14.7 9.3 12z"></path></svg></button></header> <div class="body svelte-wkmkrn"><!></div> <!></section>', 1);
const Uc = {
  hash: "svelte-wkmkrn",
  code: `.scrim.svelte-wkmkrn {position:absolute;inset:0;background:rgba(4, 3, 8, 0.5);backdrop-filter:blur(6px);pointer-events:auto;}.hud-panel.svelte-wkmkrn {position:absolute;display:flex;flex-direction:column;\r
		/* glass: a faint warm-tinted pane over the blurred game, with a hairline tinted edge. The lines and raised\r
		   areas inside every panel pick up the same tint (these only apply inside panels, not the HUD bar) */--hud-line: rgba(255, 222, 160, 0.12);--hud-raised: rgba(28, 22, 34, 0.82);color:var(--hud-text);background:linear-gradient(180deg, rgba(255, 236, 200, 0.05), rgba(255, 236, 200, 0.015));border:1px solid rgba(255, 222, 160, 0.12);box-shadow:0 30px 80px rgba(0, 0, 0, 0.35);backdrop-filter:blur(14px) saturate(1.1);-webkit-backdrop-filter:blur(14px) saturate(1.1);pointer-events:auto;outline:none;overflow:hidden;}\r
\r
	/* sheets rise from just above the bar */.sheet.svelte-wkmkrn {background:linear-gradient(180deg, rgba(30, 24, 36, 0.55), rgba(14, 10, 18, 0.6));bottom:calc(var(--hud-bar-h) + var(--hud-lift) * 2 + var(--hud-gap) * 2 + var(--hud-safe-b));width:min(380px, calc(100% - var(--hud-gap) * 2));max-height:calc(100% - var(--hud-bar-h) - var(--hud-lift) * 2 - var(--hud-gap) * 4 - var(--hud-safe-b) - var(--hud-safe-t));border-radius:18px;}.sheet.align-left.svelte-wkmkrn {left:max(var(--hud-gap), calc(50% - var(--hud-dock-w) / 2));}.sheet.align-right.svelte-wkmkrn {right:max(var(--hud-gap), calc(50% - var(--hud-dock-w) / 2));}.sheet.align-center.svelte-wkmkrn {left:0;right:0;margin-inline:auto;}\r
\r
	/* dialogs cover the game */\r
	/* dialogs fit their content (no dead space), centred in the space above the dock, scrolling when too tall */.dialog.svelte-wkmkrn {\r
		/* centred with auto margins, not translate(-50%) (which can land on half a pixel and blur the text) */left:0;right:0;margin-inline:auto;top:calc(var(--hud-safe-t) + var(--hud-gap) * 2);bottom:calc(var(--hud-bar-h) + var(--hud-lift) * 2 + var(--hud-gap) * 2 + var(--hud-safe-b));width:min(980px, calc(100% - var(--hud-gap) * 2));height:fit-content;max-height:calc(100% - var(--hud-safe-t) - var(--hud-gap) * 4 - var(--hud-bar-h) - var(--hud-lift) * 2 - var(--hud-safe-b));margin-block:auto;border-radius:22px;}.dialog.wide.svelte-wkmkrn {width:min(1560px, calc(100% - var(--hud-gap) * 2));\r
		/* the same tinted glass as the HUD bar (the theme's surface colour over the same blur), so the bonus menu\r
		   matches the bar and the cards read clearly against a busy game behind */background:var(--hud-surface);backdrop-filter:blur(16px) saturate(1.3);-webkit-backdrop-filter:blur(16px) saturate(1.3);}\r
	/* the bonus menu (bare + wide): no box of its own, just the bonus cards on a see-through blur over the game */.dialog.wide.bare.svelte-wkmkrn {background:none;border:0;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;border-radius:0;overflow:visible;}.scrim.svelte-wkmkrn:has(+ .dialog.wide.bare:where(.svelte-wkmkrn)) {background:rgba(4, 3, 8, 0.35);backdrop-filter:blur(14px) saturate(1.1);-webkit-backdrop-filter:blur(14px) saturate(1.1);}.dialog.compact.svelte-wkmkrn {width:min(340px, calc(100% - var(--hud-gap) * 2));border-radius:18px;}.head.svelte-wkmkrn {display:flex;align-items:center;gap:12px;padding:14px 14px 4px 20px;flex:none;}.title.svelte-wkmkrn {margin:0;flex:1;font-size:13px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:var(--hud-muted);}\r
	/* a bevelled plate (not the stock round ghost button): rounded square, inked edge in the theme's accent, a lit top\r
	   lip; the mark turns a quarter and picks up the accent on hover, and the plate presses in when clicked */.close.svelte-wkmkrn {display:grid;place-items:center;width:36px;height:36px;padding:0;border-radius:10px;border:1.5px solid color-mix(in srgb, var(--hud-accent) 50%, rgba(0, 0, 0, 0.6));background:color-mix(in srgb, var(--hud-accent) 10%, #120c10);box-shadow:inset 0 1px 0 rgba(255, 255, 255, 0.14),\r
			inset 0 -2px 0 rgba(0, 0, 0, 0.45),\r
			0 2px 0 rgba(0, 0, 0, 0.5);color:var(--hud-text);cursor:pointer;transition:border-color 0.15s,\r
			background 0.15s,\r
			transform 0.1s;}.close.svelte-wkmkrn .x:where(.svelte-wkmkrn) {transition:transform 0.35s cubic-bezier(0.3, 1.6, 0.5, 1);}.close.svelte-wkmkrn .bars:where(.svelte-wkmkrn) {fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;}.close.svelte-wkmkrn .gem:where(.svelte-wkmkrn) {fill:var(--hud-accent);stroke:color-mix(in srgb, var(--hud-accent) 40%, #000);stroke-width:1;stroke-linejoin:round;}.close.svelte-wkmkrn:hover {border-color:var(--hud-accent);background:color-mix(in srgb, var(--hud-accent) 18%, #120c10);}.close.svelte-wkmkrn:hover .x:where(.svelte-wkmkrn) {transform:rotate(90deg);}.close.svelte-wkmkrn:active {transform:translateY(1px);box-shadow:inset 0 1px 0 rgba(255, 255, 255, 0.08),\r
			inset 0 2px 4px rgba(0, 0, 0, 0.5);}\r
	@media (prefers-reduced-motion: reduce) {.close.svelte-wkmkrn .x:where(.svelte-wkmkrn) {transition:none;}\r
	}\r
\r
	/* flex-basis auto, not 0 (\`flex: 1\`): a dialog is \`height: fit-content\`, and iPhone Safari sizes that from the\r
	   body's flex-basis, so a 0 basis shrank Game Info to its title and one line of text (Stake review, 2026-12-01).\r
	   With auto the panel fits its content and still scrolls inside when it hits max-height */.body.svelte-wkmkrn {flex:1 1 auto;min-height:0;overflow:auto;padding:16px 20px 20px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--hud-accent) transparent;}.foot.svelte-wkmkrn {flex:none;padding:12px 20px 16px;border-top:1px solid var(--hud-line);}\r
\r
	/* bare (the bonus menu): no title bar, the close button floats top-right */.bare.svelte-wkmkrn .head:where(.svelte-wkmkrn) {position:absolute;top:0;right:0;z-index:2;padding:14px;border-bottom:0;}.bare.svelte-wkmkrn .title:where(.svelte-wkmkrn) {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}\r
	/* the bonus menu: scrolls up and down on phones, with no visible scrollbar */.wide.svelte-wkmkrn .body:where(.svelte-wkmkrn) {overflow-x:hidden;overflow-y:auto;scrollbar-width:none;}.wide.svelte-wkmkrn .body:where(.svelte-wkmkrn)::-webkit-scrollbar {display:none;}.bare.svelte-wkmkrn .body:where(.svelte-wkmkrn) {padding:18px 20px 20px;}\r
\r
	/* phones: sheets become full-width bottom sheets */\r
	@container hud (max-width: 599px) {.sheet.svelte-wkmkrn {left:var(--hud-gap) !important;right:var(--hud-gap) !important;translate:none;width:auto;}.dialog.svelte-wkmkrn {top:calc(var(--hud-safe-t) + var(--hud-gap));width:calc(100% - var(--hud-gap) * 2);border-radius:18px;}\r
	}\r
	/* phones and narrow windows: the bonus menu uses the whole screen height, down over the (blurred) bar, so the\r
	   list has every bit of room; it scrolls inside */\r
	@container hud (max-width: 759px) {.dialog.wide.svelte-wkmkrn {top:calc(var(--hud-safe-t) + var(--hud-gap));bottom:calc(var(--hud-safe-b) + var(--hud-gap));max-height:calc(100% - var(--hud-safe-t) - var(--hud-safe-b) - var(--hud-gap) * 2);}\r
	}`
};
function Fr(n, e) {
  jt(e, !0), Jt(n, Uc);
  const t = /* @__PURE__ */ V(() => e.variant ?? "sheet");
  let r, a, s = !1;
  const i = () => {
    if (s) return;
    s = !0;
    const x = Le(0.18);
    if (!x) return e.onclose();
    const P = ve.timeline({ onComplete: () => e.onclose() });
    P.to(r, A(t) === "dialog" ? {
      opacity: 0,
      scale: 0.96,
      duration: x,
      ease: "power2.in"
    } : {
      opacity: 0,
      y: 16,
      duration: x,
      ease: "power2.in"
    }, 0), a && P.to(a, { opacity: 0, duration: x }, 0), setTimeout(() => e.onclose(), x * 1e3 + 200);
  }, o = () => [
    ...r.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
  ].filter((x) => !x.hasAttribute("disabled") && x.offsetParent !== null);
  mo(() => {
    const x = e.returnFocus ?? document.activeElement;
    (r.querySelector("[data-autofocus]") ?? o()[0] ?? r).focus({ preventScroll: !0 });
    const M = (Q) => {
      Q.stopPropagation(), Q.preventDefault();
    }, R = (Q) => {
      const F = Q.target;
      !F || s || r.contains(F) || F.closest('[role="dialog"]') || (Q.stopPropagation(), window.addEventListener("click", M, { capture: !0, once: !0 }), setTimeout(() => window.removeEventListener("click", M, { capture: !0 }), 500), i());
    };
    return window.addEventListener("pointerdown", R, { capture: !0 }), () => {
      var Q;
      window.removeEventListener("pointerdown", R, { capture: !0 }), (Q = x == null ? void 0 : x.focus) == null || Q.call(x, { preventScroll: !0 });
    };
  });
  var l = Kc(), d = _(l);
  {
    var c = (x) => {
      var P = Xc();
      P.__click = i, vt(P, (M) => a = M, () => a), b(x, P);
    };
    G(d, (x) => {
      A(t) === "dialog" && x(c);
    });
  }
  var v = B(d, 2);
  let f;
  v.__keydown = [Lc, i, o];
  var u = h(v), g = h(u), p = h(g), m = B(g, 2);
  {
    var w = (x) => {
      var P = me(), M = _(P);
      an(M, () => e.header), b(x, P);
    };
    G(m, (x) => {
      e.header && x(w);
    });
  }
  var y = B(m, 2);
  y.__click = i;
  var C = B(u, 2), D = h(C);
  an(D, () => e.children);
  var k = B(C, 2);
  {
    var S = (x) => {
      var P = Fc(), M = h(P);
      an(M, () => e.footer), b(x, P);
    };
    G(k, (x) => {
      e.footer && x(S);
    });
  }
  vt(v, (x) => r = x, () => r), Zr(v, (x, P) => ns == null ? void 0 : ns(x, P), () => A(t) === "dialog" ? "scale" : "bottom"), L(() => {
    f = Ve(v, 1, `hud-panel ${A(t) ?? ""} align-${e.align ?? "left"}`, "svelte-wkmkrn", f, {
      bare: e.bare,
      compact: e.compact,
      wide: e.wide
    }), T(v, "aria-labelledby", `${e.id ?? ""}-title`), T(g, "id", `${e.id ?? ""}-title`), N(p, e.title), T(y, "aria-label", `Close ${e.title ?? ""}`);
  }), b(n, l), Nt();
}
ar(["click", "keydown"]);
var Vc = (n, e, t) => t.onchange(!t.checked), qc = /* @__PURE__ */ H('<span class="icon svelte-1nep5bp"><!></span>'), Zc = /* @__PURE__ */ H('<span class="desc svelte-1nep5bp"> </span>'), Jc = /* @__PURE__ */ H('<button type="button" role="switch" class="row svelte-1nep5bp"><!> <span class="text svelte-1nep5bp"><span class="label svelte-1nep5bp"> </span> <!></span> <span class="track svelte-1nep5bp" aria-hidden="true"><span class="thumb svelte-1nep5bp"></span></span></button>');
const Wc = {
  hash: "svelte-1nep5bp",
  code: `.row.svelte-1nep5bp {display:flex;align-items:center;gap:14px;width:100%;min-height:52px;padding:8px 4px;border:0;background:none;color:var(--hud-text);font:inherit;text-align:left;cursor:pointer;}.row.svelte-1nep5bp:disabled {opacity:0.4;cursor:not-allowed;}.icon.svelte-1nep5bp {display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:rgba(255, 255, 255, 0.06);color:var(--hud-text);flex:none;}.text.svelte-1nep5bp {flex:1;display:flex;flex-direction:column;gap:2px;min-width:0;}.label.svelte-1nep5bp {font-size:14px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;}.desc.svelte-1nep5bp {font-size:12px;color:var(--hud-muted);}.track.svelte-1nep5bp {position:relative;width:46px;height:26px;border-radius:13px;background:rgba(255, 255, 255, 0.16);flex:none;transition:background 0.2s;}.thumb.svelte-1nep5bp {position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0, 0, 0, 0.4);transition:transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1);}.row[aria-checked='true'].svelte-1nep5bp .track:where(.svelte-1nep5bp) {background:var(--hud-accent);}.row[aria-checked='true'].svelte-1nep5bp .thumb:where(.svelte-1nep5bp) {transform:translateX(20px);}
	@media (prefers-reduced-motion: reduce) {.thumb.svelte-1nep5bp,
		.track.svelte-1nep5bp {transition:none;}
	}`
};
function An(n, e) {
  jt(e, !0), Jt(n, Wc);
  const t = /* @__PURE__ */ ZA(e, ["$$slots", "$$events", "$$legacy"]);
  var r = Jc();
  r.__click = [Vc, t, e];
  var a = h(r);
  {
    var s = (v) => {
      var f = qc(), u = h(f);
      an(u, () => e.icon), b(v, f);
    };
    G(a, (v) => {
      e.icon && v(s);
    });
  }
  var i = B(a, 2), o = h(i), l = h(o), d = B(o, 2);
  {
    var c = (v) => {
      var f = Zc(), u = h(f);
      L(() => N(u, e.description)), b(v, f);
    };
    G(d, (v) => {
      e.description && v(c);
    });
  }
  L(() => {
    T(r, "aria-checked", e.checked), r.disabled = e.disabled, N(l, e.label);
  }), b(n, r), Nt();
}
ar(["click"]);
var _c = /* @__PURE__ */ H('<div data-stagger=""><!></div>'), $c = /* @__PURE__ */ H('<div data-stagger=""><!></div>'), ev = (n, e, t) => {
  var r, a;
  return (a = (r = e.adapter).setTurboLevel) == null ? void 0 : a.call(r, t());
}, tv = /* @__PURE__ */ H('<button type="button" role="radio" class="opt svelte-bhz5h9"> </button>'), rv = /* @__PURE__ */ H('<div class="row svelte-bhz5h9" data-stagger="" role="radiogroup" aria-label="Turbo"><span class="icon svelte-bhz5h9"><!></span> <span class="text svelte-bhz5h9"><span class="label svelte-bhz5h9">Turbo</span> <span class="desc svelte-bhz5h9">Faster spins and wins</span></span> <span class="seg svelte-bhz5h9"></span></div>'), av = /* @__PURE__ */ H('<div data-stagger=""><!></div>'), nv = (n, e) => e.onopen("info"), sv = /* @__PURE__ */ H('<button type="button" class="link svelte-bhz5h9" data-stagger=""><span class="icon svelte-bhz5h9"><!></span> <span>Game info &amp; paytable</span></button>'), iv = (n, e) => e.onopen("history"), ov = /* @__PURE__ */ H('<button type="button" class="link svelte-bhz5h9" data-stagger=""><span class="icon svelte-bhz5h9"><!></span> <span>History</span></button>'), lv = /* @__PURE__ */ H('<div class="list svelte-bhz5h9"><!> <!> <!> <div class="sep svelte-bhz5h9" role="presentation"></div> <!> <!></div>');
const Av = {
  hash: "svelte-bhz5h9",
  code: `
	/* turbo's three-way control: off / turbo (white) / super (yellow) */.row.svelte-bhz5h9 {display:flex;align-items:center;gap:14px;min-height:52px;padding:8px 4px;}.row.svelte-bhz5h9 .icon:where(.svelte-bhz5h9) {display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:rgba(255, 255, 255, 0.06);flex:none;}.row.svelte-bhz5h9 .text:where(.svelte-bhz5h9) {flex:1;display:flex;flex-direction:column;gap:2px;min-width:0;}.row.svelte-bhz5h9 .label:where(.svelte-bhz5h9) {font-weight:700;}.row.svelte-bhz5h9 .desc:where(.svelte-bhz5h9) {font-size:12px;color:var(--hud-muted);}.seg.svelte-bhz5h9 {display:inline-flex;flex:none;padding:3px;gap:2px;border-radius:999px;background:rgba(255, 255, 255, 0.07);border:1px solid var(--hud-line);}.opt.svelte-bhz5h9 {min-width:52px;height:30px;padding:0 10px;border:0;border-radius:999px;background:none;color:var(--hud-muted);font:inherit;font-size:12px;font-weight:800;letter-spacing:0.04em;cursor:pointer;transition:background 0.15s,
			color 0.15s,
			box-shadow 0.15s;}.opt.svelte-bhz5h9:hover {color:var(--hud-text);}.opt[aria-checked='true'].svelte-bhz5h9 {background:rgba(255, 255, 255, 0.14);color:var(--hud-text);}.opt[data-v='1'][aria-checked='true'].svelte-bhz5h9 {background:#ffffff;color:#17121c;box-shadow:0 0 10px rgba(255, 255, 255, 0.45);}.opt[data-v='2'][aria-checked='true'].svelte-bhz5h9 {background:#ffd23a;color:#2a1a00;box-shadow:0 0 12px rgba(255, 210, 58, 0.6);}.list.svelte-bhz5h9 {display:flex;flex-direction:column;gap:2px;}.sep.svelte-bhz5h9 {height:1px;margin:8px 0;background:var(--hud-line);}.link.svelte-bhz5h9 {display:flex;align-items:center;gap:14px;min-height:52px;padding:8px 4px;border:0;border-radius:12px;background:none;color:var(--hud-text);font:inherit;font-size:14px;font-weight:800;letter-spacing:0.06em;text-align:left;text-transform:uppercase;cursor:pointer;}.link.svelte-bhz5h9:hover {background:rgba(255, 255, 255, 0.05);}.icon.svelte-bhz5h9 {display:grid;place-items:center;width:38px;height:38px;border-radius:12px;background:rgba(255, 255, 255, 0.06);}`
};
function dv(n, e) {
  jt(e, !0), Jt(n, Av);
  const t = /* @__PURE__ */ V(() => e.adapter.capabilities());
  Fr(n, {
    id: "hud-menu",
    title: "Menu",
    align: "left",
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    children: (r, a) => {
      var s = lv(), i = h(s);
      {
        var o = (m) => {
          var w = _c(), y = h(w);
          const C = /* @__PURE__ */ V(() => e.adapter.sound());
          An(y, {
            label: "Sound",
            description: "Effects and wins",
            get checked() {
              return A(C);
            },
            onchange: (k) => e.adapter.setSound(k),
            icon: (k) => {
              const S = /* @__PURE__ */ V(() => e.adapter.sound() ? "sound" : "soundOff");
              ht(k, {
                get name() {
                  return A(S);
                },
                size: 20
              });
            },
            $$slots: { icon: !0 }
          }), b(m, w);
        };
        G(i, (m) => {
          A(t).sound && m(o);
        });
      }
      var l = B(i, 2);
      {
        var d = (m) => {
          var w = $c(), y = h(w);
          const C = /* @__PURE__ */ V(() => e.adapter.music());
          An(y, {
            label: "Music",
            description: "Background music",
            get checked() {
              return A(C);
            },
            onchange: (k) => e.adapter.setMusic(k),
            icon: (k) => {
              const S = /* @__PURE__ */ V(() => e.adapter.music() ? "music" : "musicOff");
              ht(k, {
                get name() {
                  return A(S);
                },
                size: 20
              });
            },
            $$slots: { icon: !0 }
          }), b(m, w);
        };
        G(l, (m) => {
          A(t).music && m(d);
        });
      }
      var c = B(l, 2);
      {
        var v = (m) => {
          var w = me();
          const y = /* @__PURE__ */ V(() => {
            var S, x;
            return ((x = (S = e.adapter).turboLevel) == null ? void 0 : x.call(S)) ?? (e.adapter.turbo() ? 1 : 0);
          });
          var C = _(w);
          {
            var D = (S) => {
              var x = rv(), P = h(x), M = h(P);
              ht(M, { name: "turbo", size: 20 });
              var R = B(P, 4);
              At(
                R,
                20,
                () => [
                  ["Off", 0],
                  ["Turbo", 1],
                  ["Super", 2]
                ],
                ([Q, F]) => F,
                (Q, F) => {
                  let J = () => F[0], Z = () => F[1];
                  var E = tv();
                  E.__click = [ev, e, Z];
                  var Y = h(E);
                  L(() => {
                    T(E, "data-v", Z()), T(E, "aria-checked", A(y) === Z()), N(Y, J());
                  }), b(Q, E);
                }
              ), b(S, x);
            }, k = (S) => {
              var x = av(), P = h(x);
              const M = /* @__PURE__ */ V(() => e.adapter.turbo());
              An(P, {
                label: "Turbo",
                description: "Faster spins and wins",
                get checked() {
                  return A(M);
                },
                onchange: (Q) => e.adapter.setTurbo(Q),
                icon: (Q) => {
                  ht(Q, { name: "turbo", size: 20 });
                },
                $$slots: { icon: !0 }
              }), b(S, x);
            };
            G(C, (S) => {
              e.adapter.setTurboLevel ? S(D) : S(k, !1);
            });
          }
          b(m, w);
        };
        G(c, (m) => {
          A(t).turbo && m(v);
        });
      }
      var f = B(c, 4);
      {
        var u = (m) => {
          var w = sv();
          w.__click = [nv, e];
          var y = h(w), C = h(y);
          ht(C, { name: "info", size: 20 }), b(m, w);
        };
        G(f, (m) => {
          e.hasInfo && m(u);
        });
      }
      var g = B(f, 2);
      {
        var p = (m) => {
          var w = ov();
          w.__click = [iv, e];
          var y = h(w), C = h(y);
          ht(C, { name: "history", size: 20 }), b(m, w);
        };
        G(g, (m) => {
          A(t).history && m(p);
        });
      }
      b(r, s);
    },
    $$slots: { default: !0 }
  }), Nt();
}
ar(["click"]);
var cv = /* @__PURE__ */ H('<button type="button" role="radio" class="chip svelte-w6kuni"> </button>'), vv = /* @__PURE__ */ H('<div class="chips svelte-w6kuni" role="radiogroup"></div>');
const fv = {
  hash: "svelte-w6kuni",
  code: `.chips.svelte-w6kuni {display:grid;
		/* up to --cols columns, but never narrower than the longest label (1ch per character, in the chips' own font,
		   plus the padding): fewer, wider columns when the amounts are long */grid-template-columns:repeat(
			auto-fill,
			minmax(max(calc(var(--chars) * 1ch + 24px), calc((100% - (var(--cols) - 1) * 8px) / var(--cols))), 1fr)
		);gap:8px;font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;}.chip.svelte-w6kuni {min-height:40px;padding:0 8px;border-radius:12px;border:1px solid var(--hud-line);background:rgba(255, 255, 255, 0.05);color:var(--hud-text);font:inherit;font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap;cursor:pointer;transition:background 0.15s,
			border-color 0.15s,
			color 0.15s;}.chip.svelte-w6kuni:hover:not(:disabled) {background:rgba(255, 255, 255, 0.1);}.chip[aria-checked='true'].svelte-w6kuni {background:var(--hud-accent);border-color:var(--hud-accent);color:var(--hud-accent-ink);box-shadow:0 0 0 4px var(--hud-accent-soft);}.chip.svelte-w6kuni:disabled {opacity:0.35;cursor:not-allowed;}`
};
function dn(n, e) {
  jt(e, !0), Jt(n, fv);
  let t;
  const r = /* @__PURE__ */ V(() => e.options.findIndex((l) => l.value === e.value)), a = /* @__PURE__ */ V(() => Math.max(1, ...e.options.map((l) => l.label.length))), s = (l, d = !1) => {
    const c = e.options[l];
    if (!c || c.disabled) return;
    e.onchange(c.value);
    const v = t.querySelectorAll("button")[l];
    d && (v == null || v.focus()), v && ve.fromTo(v, { scale: 0.9 }, {
      scale: 1,
      duration: Le(0.3),
      ease: "back.out(3)",
      overwrite: !0
    });
  }, i = (l, d) => {
    const c = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1
    }[l.key];
    if (!c) return;
    l.preventDefault();
    let v = d;
    for (let f = 0; f < e.options.length && (v = (v + c + e.options.length) % e.options.length, !!e.options[v].disabled); f++)
      ;
    s(v, !0);
  };
  var o = vv();
  At(o, 21, () => e.options, Bt, (l, d, c) => {
    var v = cv();
    v.__click = () => s(c), v.__keydown = (u) => i(u, c);
    var f = h(v);
    L(() => {
      T(v, "aria-checked", c === A(r)), T(v, "aria-label", A(d).ariaLabel), T(v, "tabindex", c === (A(r) < 0 ? 0 : A(r)) ? 0 : -1), v.disabled = A(d).disabled, N(f, A(d).label);
    }), b(l, v);
  }), vt(o, (l) => t = l, () => t), L(() => {
    T(o, "aria-label", e.label), T(o, "style", `--cols:${e.columns ?? 4}; --chars:${A(a) ?? ""}`);
  }), b(n, o), Nt();
}
ar(["click", "keydown"]);
const uv = (n, e, t, r, a, s, i, o) => {
  if (!A(e)) return;
  const l = {
    rounds: A(t),
    lossLimit: A(r),
    singleWinLimit: A(a),
    stopOnFeature: A(s).stopOnFeature && A(i)
  };
  o.adapter.startAutoplay(l), o.onclose();
};
var pv = (n, e) => ae(e, "quick"), hv = (n, e) => ae(e, "limits"), gv = /* @__PURE__ */ H('<div class="seg svelte-ntnwk1" role="tablist" aria-label="Autoplay settings"><button type="button" role="tab" class="svelte-ntnwk1">Quick</button> <button type="button" role="tab" class="svelte-ntnwk1">Limits</button></div>'), mv = /* @__PURE__ */ H('<p class="err svelte-ntnwk1" role="alert">Your balance is too low for this bet.</p>'), wv = /* @__PURE__ */ H('<p class="summary svelte-ntnwk1" aria-live="polite"> </p> <button type="button" class="start svelte-ntnwk1"><!> <span>Start autoplay</span></button> <!>', 1), bv = /* @__PURE__ */ H('<div class="group svelte-ntnwk1" data-stagger=""><!></div>'), xv = /* @__PURE__ */ H('<label class="custom svelte-ntnwk1"><span class="sr svelte-ntnwk1">Custom loss limit amount</span> <input inputmode="decimal" placeholder="Amount" aria-describedby="ap-loss-err" data-autofocus="" class="svelte-ntnwk1"></label> <p id="ap-loss-err" class="err svelte-ntnwk1" role="status"> </p>', 1), yv = /* @__PURE__ */ H('<label class="custom svelte-ntnwk1"><span class="sr svelte-ntnwk1">Custom single win limit amount</span> <input inputmode="decimal" placeholder="Amount" aria-describedby="ap-single-err" class="svelte-ntnwk1"></label> <p id="ap-single-err" class="err svelte-ntnwk1" role="status"> </p>', 1), kv = /* @__PURE__ */ H('<div class="group svelte-ntnwk1" data-stagger=""><h3 class="label svelte-ntnwk1">Loss limit</h3> <!> <!></div> <div class="group svelte-ntnwk1" data-stagger=""><h3 class="label svelte-ntnwk1">Single win limit</h3> <!> <!></div>', 1), Bv = /* @__PURE__ */ H('<div class="group svelte-ntnwk1" data-stagger=""><h3 class="label svelte-ntnwk1" id="ap-rounds">Number of spins</h3> <!></div> <!> <!>', 1);
const Cv = {
  hash: "svelte-ntnwk1",
  code: ".seg.svelte-ntnwk1 {display:flex;padding:3px;border-radius:999px;background:rgba(255, 255, 255, 0.07);}.seg.svelte-ntnwk1 button:where(.svelte-ntnwk1) {min-width:64px;height:30px;padding:0 12px;border:0;border-radius:999px;background:none;color:var(--hud-muted);font:inherit;font-size:12px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer;}.seg.svelte-ntnwk1 button[aria-selected='true']:where(.svelte-ntnwk1) {background:var(--hud-accent);color:var(--hud-accent-ink);}.group.svelte-ntnwk1 + .group:where(.svelte-ntnwk1) {margin-top:18px;padding-top:16px;border-top:1px solid var(--hud-line);}.label.svelte-ntnwk1 {margin:0 0 10px;font-size:12px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:var(--hud-accent);}.custom.svelte-ntnwk1 input:where(.svelte-ntnwk1) {width:100%;height:44px;margin-top:10px;padding:0 14px;border-radius:12px;border:1px solid var(--hud-line);background:rgba(0, 0, 0, 0.35);color:var(--hud-text);font:inherit;font-size:16px;font-weight:700;box-sizing:border-box;}.custom.svelte-ntnwk1 input[aria-invalid='true']:where(.svelte-ntnwk1) {border-color:var(--hud-danger);}.err.svelte-ntnwk1 {min-height:1em;margin:6px 0 0;font-size:12px;color:var(--hud-danger);}.err.svelte-ntnwk1:empty {display:none;}.summary.svelte-ntnwk1 {margin:0 0 12px;font-size:13px;line-height:1.4;color:var(--hud-muted);}.start.svelte-ntnwk1 {display:flex;align-items:center;justify-content:center;gap:10px;width:100%;height:52px;border:0;border-radius:14px;background:var(--hud-accent);color:var(--hud-accent-ink);font:inherit;font-size:15px;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;cursor:pointer;box-shadow:0 8px 24px var(--hud-glow);}.start.svelte-ntnwk1:disabled {opacity:0.4;box-shadow:none;cursor:not-allowed;}.sr.svelte-ntnwk1 {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}"
};
function Dv(n, e) {
  jt(e, !0), Jt(n, Cv);
  const t = [
    10,
    25,
    50,
    100,
    250,
    500,
    1e3,
    1 / 0
  ], r = [10, 25, 50, 100], a = globalThis.__gremoryHudAutoplay ?? {};
  let s = qe(fe(a.mode ?? "quick")), i = qe(fe(a.rounds ?? 10)), o = qe(fe(a.stopOnFeature ?? !1)), l = qe(fe(a.loss ?? "none")), d = qe(fe(a.lossCustom ?? "")), c = qe(fe(a.single ?? "none")), v = qe(fe(a.singleCustom ?? ""));
  Pt(() => {
    globalThis.__gremoryHudAutoplay = {
      mode: A(s),
      rounds: A(i),
      stopOnFeature: A(o),
      loss: A(l),
      lossCustom: A(d),
      single: A(c),
      singleCustom: A(v)
    };
  });
  const f = /* @__PURE__ */ V(() => e.adapter.capabilities()), u = /* @__PURE__ */ V(() => e.adapter.bet() * e.adapter.spinCostMultiplier()), g = (x) => [
    { value: "none", label: "No limit" },
    ...r.map((P) => ({
      value: P,
      label: `${P}×`,
      ariaLabel: `${x} ${P} times the bet, ${e.adapter.format(P * A(u))}`
    })),
    { value: "custom", label: "Custom" }
  ], p = (x) => {
    const P = Number(String(x).replace(/[^0-9.]/g, ""));
    return Number.isFinite(P) && P > 0 ? P : null;
  }, m = (x, P) => x === "none" ? null : x === "custom" ? p(P) : x * A(u), w = /* @__PURE__ */ V(() => A(s) === "limits" ? m(A(l), A(d)) : null), y = /* @__PURE__ */ V(() => A(s) === "limits" ? m(A(c), A(v)) : null), C = /* @__PURE__ */ V(() => A(s) === "limits" && A(l) === "custom" ? p(A(d)) === null ? "Enter an amount" : p(A(d)) < A(u) ? `At least one spin (${e.adapter.format(A(u))})` : "" : ""), D = /* @__PURE__ */ V(() => A(s) === "limits" && A(c) === "custom" && p(A(v)) === null ? "Enter an amount" : ""), k = /* @__PURE__ */ V(() => {
    const x = [
      A(i) === 1 / 0 ? "Spins until you stop it" : `Spins ${A(i)} times`
    ], P = [];
    return A(w) && P.push(`you lose ${e.adapter.format(A(w))}`), A(y) && P.push(`one win reaches ${e.adapter.format(A(y))}`), A(o) && P.push("a feature triggers"), P.length && x.push(`or stops early if ${P.join(", or ")}`), x.join(", ") + ".";
  }), S = /* @__PURE__ */ V(() => e.adapter.isIdle() && !e.adapter.insufficientBalance() && !A(C) && !A(D));
  Fr(n, {
    id: "hud-autoplay",
    title: "Autoplay",
    align: "right",
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    header: (M) => {
      var R = gv(), Q = h(R);
      Q.__click = [pv, s];
      var F = B(Q, 2);
      F.__click = [hv, s], L(() => {
        T(Q, "aria-selected", A(s) === "quick"), T(F, "aria-selected", A(s) === "limits");
      }), b(M, R);
    },
    footer: (M) => {
      var R = wv(), Q = _(R), F = h(Q), J = B(Q, 2);
      J.__click = [
        uv,
        S,
        i,
        w,
        y,
        f,
        o,
        e
      ];
      var Z = h(J);
      ht(Z, { name: "autoplay", size: 22 });
      var E = B(J, 2);
      {
        var Y = (O) => {
          var X = mv();
          b(O, X);
        };
        G(E, (O) => {
          e.adapter.insufficientBalance() && O(Y);
        });
      }
      L(() => {
        N(F, A(k)), J.disabled = !A(S);
      }), b(M, R);
    },
    children: (M, R) => {
      var Q = Bv(), F = _(Q), J = B(h(F), 2);
      const Z = /* @__PURE__ */ V(() => t.map((W) => ({
        value: W,
        label: W === 1 / 0 ? "∞" : String(W),
        ariaLabel: W === 1 / 0 ? "Until stopped" : `${W} spins`
      })));
      dn(J, {
        label: "Number of spins",
        columns: 4,
        get options() {
          return A(Z);
        },
        get value() {
          return A(i);
        },
        onchange: (W) => ae(i, fe(W))
      });
      var E = B(F, 2);
      {
        var Y = (W) => {
          var oe = bv(), Be = h(oe);
          An(Be, {
            label: "Stop on feature",
            description: "Stop when free spins or a bonus triggers",
            get checked() {
              return A(o);
            },
            onchange: (pe) => ae(o, fe(pe)),
            icon: (pe) => {
              ht(pe, { name: "bonus", size: 18 });
            },
            $$slots: { icon: !0 }
          }), b(W, oe);
        };
        G(E, (W) => {
          A(f).stopOnFeature && W(Y);
        });
      }
      var O = B(E, 2);
      {
        var X = (W) => {
          var oe = kv(), Be = _(oe), Ae = B(h(Be), 2);
          const pe = /* @__PURE__ */ V(() => g("Stop after losing"));
          dn(Ae, {
            label: "Loss limit",
            columns: 3,
            get options() {
              return A(pe);
            },
            get value() {
              return A(l);
            },
            onchange: ($) => ae(l, fe($))
          });
          var ye = B(Ae, 2);
          {
            var de = ($) => {
              var ge = xv(), ie = _(ge), ze = B(h(ie), 2), q = B(ie, 2), re = h(q);
              L(() => {
                T(ze, "aria-invalid", !!A(C)), N(re, A(C));
              }), wi(ze, () => A(d), (U) => ae(d, U)), b($, ge);
            };
            G(ye, ($) => {
              A(l) === "custom" && $(de);
            });
          }
          var le = B(Be, 2), ke = B(h(le), 2);
          const Me = /* @__PURE__ */ V(() => g("Stop when one win reaches"));
          dn(ke, {
            label: "Single win limit",
            columns: 3,
            get options() {
              return A(Me);
            },
            get value() {
              return A(c);
            },
            onchange: ($) => ae(c, fe($))
          });
          var Ce = B(ke, 2);
          {
            var ee = ($) => {
              var ge = yv(), ie = _(ge), ze = B(h(ie), 2), q = B(ie, 2), re = h(q);
              L(() => {
                T(ze, "aria-invalid", !!A(D)), N(re, A(D));
              }), wi(ze, () => A(v), (U) => ae(v, U)), b($, ge);
            };
            G(Ce, ($) => {
              A(c) === "custom" && $(ee);
            });
          }
          b(W, oe);
        };
        G(O, (W) => {
          A(s) === "limits" && W(X);
        });
      }
      b(M, Q);
    },
    $$slots: { header: !0, footer: !0, default: !0 }
  }), Nt();
}
ar(["click"]);
const ul = [
  ["place your bets", "come and play"],
  ["be awarded to player’s accounts", "appear in player’s accounts"],
  ["be awarded to player's accounts", "appear in player's accounts"],
  ["at the cost of", "for"],
  ["bonus buys", "bonuses"],
  ["bonus buy", "bonus"],
  ["buy bonus", "get bonus"],
  ["win feature", "play feature"],
  ["total bet", "total play"],
  // longer words built on a restricted one ("Paytable", "paying"): \b alone would let these slip through
  ["pay tables", "win tables"],
  ["pay table", "win table"],
  ["paytables", "win tables"],
  ["paytable", "win table"],
  ["paylines", "win lines"],
  ["payline", "win line"],
  ["payable", "winnable"],
  ["paying", "winning"],
  ["buying", "playing"],
  ["buyers", "players"],
  ["buyer", "player"],
  ["wagering", "playing"],
  ["wagered", "played"],
  ["staking", "playing"],
  ["staked", "played"],
  ["gambled", "played"],
  ["purchasing", "playing"],
  ["purchasable", "playable"],
  ["deposited", "added"],
  ["depositing", "getting coins"],
  ["withdrawing", "redeeming"],
  ["withdrawal", "redemption"],
  ["credited", "added"],
  ["cashing", "activating"],
  ["paid out", "won"],
  ["pays out", "wins"],
  ["pay out", "win"],
  ["cost of", "price of"],
  // (2026-12-01, Stake support: "cost" on its own counts too, not just "cost of")
  ["modes that cost more than", "modes priced above"],
  ["makes each spin cost", "prices each spin at"],
  ["costing", "priced at"],
  ["costs", "prices"],
  ["cost", "price"],
  ["betting", "playing"],
  ["rebet", "respin"],
  ["bets", "plays"],
  ["bet", "play"],
  ["bought", "instantly triggered"],
  ["buys", "plays"],
  ["buy", "play"],
  ["purchased", "played"],
  ["purchases", "plays"],
  ["purchase", "play"],
  ["payouts", "wins"],
  ["payout", "win"],
  ["payers", "winners"],
  ["payer", "winner"],
  ["pays", "wins"],
  ["paid", "won"],
  ["pay", "win"],
  ["wagers", "plays"],
  ["wager", "play"],
  ["gambling", "playing"],
  ["gamble", "play"],
  // (the game's own "a Shroom cashes them in": no "cash" in any form)
  ["cashes them in", "activates them"],
  ["cash them in", "activate them"],
  ["cashed in", "activated"],
  ["cashes in", "activates"],
  ["cash in", "activate"],
  ["cash", "coins"],
  ["money", "coins"],
  ["credits", "balance"],
  ["credit", "balance"],
  ["currency", "token"],
  ["deposits", "get coins"],
  ["deposit", "get coins"],
  ["funds", "balance"],
  ["fund", "balance"],
  ["withdrawals", "redemptions"],
  ["withdraw", "redeem"],
  ["stakes", "play amounts"],
  ["stake", "play amount"]
], Mv = (n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), zv = new RegExp(`\\b(${ul.map(([n]) => Mv(n).replace(/ /g, "\\s+")).join("|")})\\b`, "gi"), Pv = new Map(ul.map(([n, e]) => [n, e])), Ev = (n, e) => n === n.toUpperCase() && /[A-Z]/.test(n) ? e.toUpperCase() : /[A-Z]/.test(n[0]) ? n.split(/\s+/).every((a) => /^[A-Z]/.test(a)) ? e.replace(/(^|\s)([a-z])/g, (a, s, i) => s + i.toUpperCase()) : e[0].toUpperCase() + e.slice(1) : e, pl = (n) => n.replace(zv, (e) => Ev(e, Pv.get(e.toLowerCase().replace(/\s+/g, " ")) ?? e)), hl = ["aria-label", "title", "placeholder", "alt", "aria-description"], Bs = (n) => {
  const e = n.nodeValue;
  if (!e) return;
  const t = pl(e);
  t !== e && (n.nodeValue = t);
}, Cs = (n) => {
  for (const e of hl) {
    const t = n.getAttribute(e);
    if (!t) continue;
    const r = pl(t);
    r !== t && n.setAttribute(e, r);
  }
}, Xi = (n) => {
  if (n.nodeType === Node.TEXT_NODE) return Bs(n);
  if (n.nodeType !== Node.ELEMENT_NODE) return;
  Cs(n);
  const e = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let t = e.nextNode(); t; t = e.nextNode())
    t.nodeType === Node.TEXT_NODE ? Bs(t) : Cs(t);
}, ss = (n, e) => {
  let t;
  const r = () => {
    t || typeof MutationObserver > "u" || (Xi(n), t = new MutationObserver((s) => {
      for (const i of s)
        i.type === "characterData" ? Bs(i.target) : i.type === "attributes" ? Cs(i.target) : i.addedNodes.forEach(Xi);
    }), t.observe(n, { subtree: !0, childList: !0, characterData: !0, attributes: !0, attributeFilter: hl }));
  }, a = () => {
    t == null || t.disconnect(), t = void 0;
  };
  return e && r(), {
    update(s) {
      s ? r() : a();
    },
    destroy: a
  };
};
var Rv = /* @__PURE__ */ H('<button type="button" class="done svelte-sew1mc">Done</button>'), Sv = /* @__PURE__ */ H('<p class="note svelte-sew1mc" data-stagger=""> </p>'), Iv = /* @__PURE__ */ H('<div data-stagger=""><!></div> <!>', 1);
const Ov = {
  hash: "svelte-sew1mc",
  code: ".note.svelte-sew1mc {margin:14px 0 0;font-size:13px;color:var(--hud-muted);}.done.svelte-sew1mc {width:100%;height:46px;border:0;border-radius:12px;background:rgba(255, 255, 255, 0.1);color:var(--hud-text);font:inherit;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;cursor:pointer;}"
};
function Hv(n, e) {
  jt(e, !0), Jt(n, Ov);
  const t = /* @__PURE__ */ V(() => e.adapter.spinCostMultiplier());
  Fr(n, {
    id: "hud-bet",
    title: "Bet",
    align: "right",
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    footer: (a) => {
      var s = Rv();
      s.__click = function(...i) {
        var o;
        (o = e.onclose) == null || o.apply(this, i);
      }, b(a, s);
    },
    children: (a, s) => {
      var i = Iv(), o = _(i), l = h(o);
      const d = /* @__PURE__ */ V(() => e.adapter.betOptions().map((u) => ({
        value: u,
        label: e.adapter.format(u),
        disabled: !e.adapter.isIdle() || u * A(t) > e.adapter.balance()
      }))), c = /* @__PURE__ */ V(() => e.adapter.bet());
      dn(l, {
        label: "Bet amount",
        columns: 4,
        get options() {
          return A(d);
        },
        get value() {
          return A(c);
        },
        onchange: (u) => e.adapter.setBet(u)
      });
      var v = B(o, 2);
      {
        var f = (u) => {
          var g = Sv(), p = h(g);
          L((m) => N(p, `An active feature makes each spin cost ${A(t) ?? ""}× the bet (${m ?? ""}).`), [
            () => e.adapter.format(e.adapter.bet() * A(t))
          ]), b(u, g);
        };
        G(v, (u) => {
          A(t) !== 1 && u(f);
        });
      }
      b(a, i);
    },
    $$slots: { footer: !0, default: !0 }
  }), Nt();
}
ar(["click"]);
const Yv = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAWfmNhQlgAABZ+anVtYgAAAB5qdW1kYzJwYQARABCAAACqADibcQNjMnBhAAAAFlhqdW1iAAAAR2p1bWRjMm1hABEAEIAAAKoAOJtxA3VybjpjMnBhOjE0OTE0OGRiLTRjODQtNDJmZi04NWVlLWNkMGExYTkwMGQ2ZAAAAAOTanVtYgAAAClqdW1kYzJhcwARABCAAACqADibcQNjMnBhLmFzc2VydGlvbnMAAAAAuGp1bWIAAABEanVtZGNib3IAEQAQgAAAqgA4m3ETYzJwYS5pbmdyZWRpZW50LnYzAAAAABhjMnNoOr9+HOZ+bZ0bQ/RiZJEb0QAAAGxjYm9yo2lkYzpmb3JtYXRpaW1hZ2UvcG5namluc3RhbmNlSUR4LHhtcDppaWQ6MjUzZTRlMzEtYWUzMC00ZDI4LTg5M2ItMDU3YjQ2ZDUzMzc1bHJlbGF0aW9uc2hpcGhwYXJlbnRPZgAAAeJqdW1iAAAAQWp1bWRjYm9yABEAEIAAAKoAOJtxE2MycGEuYWN0aW9ucy52MgAAAAAYYzJzaK5J4+gqVPWePlb0jki5gqoAAAGZY2JvcqJnYWN0aW9uc4KiZmFjdGlvbmtjMnBhLm9wZW5lZGpwYXJhbWV0ZXJzoWtpbmdyZWRpZW50c4GiY3VybHgtc2VsZiNqdW1iZj1jMnBhLmFzc2VydGlvbnMvYzJwYS5pbmdyZWRpZW50LnYzZGhhc2hYIBLQ74uKMU+KhpC2WKkf+3N/BMBpjKVLbKxdkAdmXF4PpGZhY3Rpb254HWNvbS5hbnRocm9waWMuY2xhdWRlLnByb3ZpZGVkanBhcmFtZXRlcnOheB9jb20uYW50aHJvcGljLm9yaWdpbi1jb25maWRlbmNlZ3Vua25vd25rZGVzY3JpcHRpb254ZkNsYXVkZSBwcm92aWRlZCB0aGlzIGZpbGUgYXQgdGhlIHJlcXVlc3Qgb2YgYSB1c2VyIGFuZCBtYXkgaGF2ZSBjcmVhdGVkIG9yIG1vZGlmaWVkIHRoZSBmaWxlIGNvbnRlbnRzLm1zb2Z0d2FyZUFnZW50oWRuYW1lZkNsYXVkZXJhbGxBY3Rpb25zSW5jbHVkZWT1AAAAyGp1bWIAAABAanVtZGNib3IAEQAQgAAAqgA4m3ETYzJwYS5oYXNoLmRhdGEAAAAAGGMyc2i9bdf41Rnna6c5Z4Qfw63PAAAAgGNib3KlY2FsZ2ZzaGEyNTZjcGFkTQAAAAAAAAAAAAAAAABkaGFzaFggvsbsIvhx79RDA/7SGknvn9SK0KE67mkIWXvW0XSnYQJkbmFtZW5qdW1iZiBtYW5pZmVzdGpleGNsdXNpb25zgaJlc3RhcnQYIWZsZW5ndGgZFooAAAI+anVtYgAAACdqdW1kYzJjbAARABCAAACqADibcQNjMnBhLmNsYWltLnYyAAAAAg9jYm9ypWNhbGdmc2hhMjU2aXNpZ25hdHVyZXhNc2VsZiNqdW1iZj0vYzJwYS91cm46YzJwYToxNDkxNDhkYi00Yzg0LTQyZmYtODVlZS1jZDBhMWE5MDBkNmQvYzJwYS5zaWduYXR1cmVqaW5zdGFuY2VJRHgseG1wOmlpZDo0ZjIwMmNhZi05NTQ5LTQ2MzgtYTViNS1lMmUwNDBlNGUxOGRyY3JlYXRlZF9hc3NlcnRpb25zg6JjdXJseC1zZWxmI2p1bWJmPWMycGEuYXNzZXJ0aW9ucy9jMnBhLmluZ3JlZGllbnQudjNkaGFzaFggEtDvi4oxT4qGkLZYqR/7c38EwGmMpUtsrF2QB2ZcXg+iY3VybHgqc2VsZiNqdW1iZj1jMnBhLmFzc2VydGlvbnMvYzJwYS5hY3Rpb25zLnYyZGhhc2hYILrNrE06ijoJ6cyP06uLEM4UIDj930KghRKgqrsZ25hNomN1cmx4KXNlbGYjanVtYmY9YzJwYS5hc3NlcnRpb25zL2MycGEuaGFzaC5kYXRhZGhhc2hYINsOF9KolY6T9lTUTVf3Q8VnPlUkLpHIIzmJGJDwvwrSdGNsYWltX2dlbmVyYXRvcl9pbmZvo2RuYW1lb0FudGhyb3BpYyBGaWxlc2d2ZXJzaW9uZTEuMC4wa3NwZWNWZXJzaW9uZTIuNC4wAAAQOGp1bWIAAAAoanVtZGMyY3MAEQAQgAAAqgA4m3EDYzJwYS5zaWduYXR1cmUAAAAQCGNib3LShFkCEqIBJhghWQIKMIICBjCCAY2gAwIBAgIUQOWgCu7COdC+uIP6BkIFPWdVEwAwCgYIKoZIzj0EAwMwSTEXMBUGA1UEChMOQW50aHJvcGljLCBQQkMxLjAsBgNVBAMTJUFudGhyb3BpYyBDb250ZW50IENyZWRlbnRpYWxzIFJvb3QgQ0EwHhcNMjYwODA3MTg0MzU2WhcNMjgwODA2MTk0MzU2WjBEMRcwFQYDVQQKEw5BbnRocm9waWMsIFBCQzEpMCcGA1UEAxMgQW50aHJvcGljIENsYXVkZSBDb250ZW50IFNpZ25pbmcwWTATBgcqhkjOPQIBBggqhkjOPQMBBwNCAASYegpry1AYBRTVNL1CpTlbROnY3dey+UrsF9C3phYrATN3ZHf93Mo8RQN0KOUuOn19P4oWNFWe5n2/She9N7eTo1gwVjAOBgNVHQ8BAf8EBAMCB4AwFQYDVR0lBA4wDAYKKwYBBAGD6F4CATAMBgNVHRMBAf8EAjAAMB8GA1UdIwQYMBaAFM5R4gSBTmRbI/jjxM+aPpzB11zCMAoGCCqGSM49BAMDA2cAMGQCMDFzHRSeAXrSy1WOzkbhPZ6Km2wGTmZ/2gK18k8BQGXyqz88Rdrz6CTX9flAnYNVxgIwcF9c3fVhqmJKpi+UhasNUMko69cyX6STPfta3Q8EjyzDjzoyrol46FP6VFHhvUcJoWNwYWRZDZ4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2WEBXoPQcBsFwwKTHOAfpgO6MQwh5b3QBEi8RmwwJ0Cl1EiQu2BM46hBCLSg08o8LmUHQms+XqY/VKx/3mmP/IhROXV28XgAAG61JREFUeNrtXXe4XFW1/50zMzchhQRCCM0QeokSwCC9hwjvk6ZIR0Hw0aRpVEQQRB5dII+ASECEiGCUIkVBEqqJICEhlCQEhBABKQlSQm5yp6z3x/4ts9jvzMw5M+fOXJKzv+98d+6UU/Zae5XfKjsQEWRjxR1hNgUZA2QjY4BsZAyQjYwBspExQDYyBshGxgDZyBggGxkDZCNjgGxkDJCNjAGykTHA8joCHhkDrKBjAICtV+S5CFdwxh8G4GtGGmQMsAKJfgDYDMC+fF3JGKBnEirsRgYYSSYYDEC64VphT5csPZkBciRKd6zMMv9uy+ts101qoMJnyPVURgh76D0FJFIvAHsAGJQigUISZRiAL/C9USkzQACgD4BdAazDZ1FGyBigxqTlzKo5DsADADoAfGAIlxaDjQawMt/bg9cup/g8SwC8DeAqAJcB6Mfz9yy1ICI94QhFJODrbUVksoi8LyLb8b0g5WtBRO4RkYqILBWRoohs4X3e7KH3PFBEnhSRf4rIIebzXE+Y+7CHSKEK//4MwBQAuwHYEcCTAPIprXwr/tfkNdTIzAP4aspSUUX+BwB2AfAvALcD+AOvX+4JKiHsAYZehVb4gwDO5nsHAZgNoACglPLzCoCjAPQncV7je4cBWIn3E6RobOYAdAHYH8B84g5TAOzAz/MrKgOozl0fwGMA9uT7FwO4i8QvpmxjVEj475DobwCYyM82BnA0v5NL2ePIUwIcw2daD8BkMkWprUzQRp0PEfmciLwsbnSJyKsispJnE6R1FPj3Al6vIiK/FpGN+X9JRN4UkUG8fpjy9fP8+yteu8hj33baBO0gfsDJ7Sci0zn5n/Dv6d5kxTGykkz+DmQ0HWpk3mfeu838Jkho8MUxdDcQkcUkfkVEOkVkm5QN0B7NAMrpEzjhCzgR74vI6oZBkNLk67k2FJH5vNYnInK2uZ91ROQZEkVE5CcJCZtU8v2B11koImUReU1EVukmydejGECJfwgn4AMR+Ttf/zHmhAY8hsdgAp3Q7clgFU74heZzvaeNqIKUCa6m2ghjSJZNqDrqMY1KlSN4jX+IyGy+vqEdqiBsMdAjBF8u5Ov5ABbz8xkxsX89z0oALvFcrmpjEYBn+dsigO8BGGfg5hEEndbhdz4GMNecO+oe8jTgvgLgCAAfxgCrFOSaydcDALzO975F5LCl7mHYBpfvFFr+AuBVMzELYvr7aqVPo/t4P4C+ZuJC77sA8DzRvomElwHgZFrhFQBXm3sqAtiP75W8ewoMLlEiWnkzgPEJ3dVFRAr7kAGKPPeFhsGXKwYIOEH9AHzbAD+fcDJCTkYSkCUA8EPi+FMJ7JQj/HgbjDkWwEuGGfcBMIRBoSJh53MBPMrXEiF5SgBWB3AtCX8FgH+SMeIGrgp83pUAvMVrgUGpXbvBFW07A+jD7AVgXQIjUwD8DsAtfP25BHi/MtB7JMAWAB4m0ratOUdgsPcOMttpfC9kKHg0P8sDeAHA5WaV58w5hMxyBoBnAJxI3/4aE7yKG97eGMDLAMYC+AuAhxg3CAF8Y3kEgpQg3wDwIoBfAZhD8OcJ6tsPIuL1caTAOKqPCoBDCB/fz1WmzFICsBRAb070+/xsNQBfNNecSilVokQom5D04bz3K2grCNVEkkCVglF9iHQ+QGnyNoAbAPwJwJdpJ5VbEjRqkd8Pujm/FJE7ReRj43fvKyJ38PU5xhIOEngVl/H3i42fP4afbSki3xGR3xN0st95T0QeMUDUEgZtHhOR/xGR0SKysoisISLv8Hud9CQW0vIPYt6regxbiMjbPNdwEXnazMWfReQmEdmlVbhAKxmgl4hMNCjcEqJv00VkK6JwIiLf9QgcxgBXhpGpynTjSiLyISd3qUQPReMW8XW18apx1YqGea6K4bYFHqg1nAwmIvJVETmIr5cY93MmMYuWMEDQgiZRivnvRX1XMnpZDa9LqHv/G8AqDAzNALDQC+JIjfP/DsDBADqpwwsR3/0IwL/pem7I7+h536M4X5XuWYf32yKWpY1VaHe8ZP6vdl9q9G3KINfKfL7nGYuAyRPoopdyHoCfGlez+6zzFjCAPsR5tLCLxv/O0ZKeye9MAPAIgC9xcu4BcD0/h7G0KxHu5SgymHW1ZtH/f4avXyeRF1Pf7mUmfTcao6vBZSANI5G/BGArGq867qf/7xPfGowa5TySts8IXmsUgHd47ZXpyQz0soYeoi0QdnuyagtUgIrAnxpdqzj49wm7LuJnN1PfTjQiuCwiPxeRVT3VEHgqJi8if6UePZpqoZZKOtqogrkmWBR19BORPWhrvCYiB0aIf18VHCsib5jnmE9VtwftCBGRu0TkRKP+VL08sDypAJUAxwO4jtZ4L4q43lwBaql3ALgPwOlExjaguBzG1fUirfzXI8QsCAh9EnH9KCRxCIDpXKUXUEIVDI4QGC/ChqX78f+lXnVRhc+1E1yxyVC6ekMpPc5mkst4I+476AFdSxCowONWSo6009TaIgF0ZYykcVYRkSkicgK5fSlXecWsjAnm99M8o+wjEbnGSIRchGGYNyHdfA1D7Uaec82YkqxXjc8PFZFZ3r0WTaTvAO99MQbqnYw96DgtQVS0x0uAwKzEp6kLf8gMnBEG1CmR+y/myryAEuNBAJPoL5cMlDuXCRZTzUoJPKOx4q3czxHy3QjAWjQKNyMmsRXh2UXECd6ipJlHe2RhFcnSh0bsCcZYLFO6jaE+v4PQ9SP87kAjafQef8J56QdgOO9pubABLCefzJV+OqWBrvwSOX8cv2PHsdTni/i9klk5nSKyj7mGv9LXFZHjaFO87uUCiIiMF5GdpfaoiMi7xAvOF5HdRaSvucYt5rtLjBT7gYgMMPpdRGQSn2+JeX69pyvoAj7cytyAViaBBJyQySJyqRGFSvypJkxc8nzuLUTkYPOZzeYVEfmKuVZvitu7qC6ifH/1u5+lganqp8s7iiRSFDZwiYiMYA7DiQYrUEAHIvK8EfXKtHfwt/os+oy38J53aWVYuB1pYF9gMkbFY4CjSBAxXoISeBZ/O9msNB0zqGcHicipHiHEpF5ZiVMx5+80xC55zNcV8V7JO/fdlCJ5Mt7jIrIWPRwlvl5PiX2KsRfUBrrTED9Y3hNCtvDcnukicrxH/IrHBNuJyH6GAEsI9+ZF5Ot0s8STID7BK96qiztK3n3pOSyC+LCI7GTU0Sxev+Q9S4US4kr+Tl3gE1pl+Nmj1dmomiH7HIBfMKJWBvB3hkKj0D59bxSAX9Lg+zuNyLIBdNQAC6sEuSrGdczRjZtBw3Q2k1MW8bOBdD2/yPTtYeZe/LyDEo253RnY2p+A0voRRpwioFvTsO2i6/oQgF+3xO2r4yO3iglCJmRU+PdfcMUTtTKCBpro3ynEFcbSKyiZAo+oqGHFfPYCgN8y9XxOjPvtR9/+2wAONLhGaMrZQA+iF5NJplW5F8UgBhKN7GAY+2v8fUuTQdqVFh54EbRz6fc+ZsSrFdlqPF3E73cYy7sSoTJ8cS8myHKwh/hpsEY9CHtEeRU7GDtEvHtVY/FNRiAXGiSz4n1vMT2hyw220PKE0FZ7AX6I1zJBH5Mp2+URsMxjOGHiaeZ75RrEL5oQ8VkeiJNP4GYFhin0vVNNSLsYwXDfMcmupYh7ek9EhtZIas23ihlaRXj73npmFdpw6WaMuZfNoRM6mljAqxGWddShRt5LRCCRMM+glhGrjDPCWPJdHgNMNgxdNCtf0993jyB0h4hsHnG94LOaFZwzRlPI6Nnv4WryxaB1Who1m3o2NBG/HH/3IoCnWFJVrBLqhTHKCszr25n6uGDStqRJ+6XC882k3fKEqWHUZxppcgotKllkyPoRPlvJCzGvz4jmsaacvHv7CnTzqg/p32vWy3E1UC79zVSjT48m0PJOFRexmtj/CwGh7gRU9Lx96QKK5xr+20gEva+TvTK1KJxkb1MzcCbBM3RTuRq6a1IgInuJyN+MwXRRHT9XxeF5/P7ZfO/VhMT/m4FqwxbhGv1F5KkIJrD3Nd0UogR16hePNfP2CgNN3dJXoDvw/lVF5HoPLXueD1fr4fX355l4+OMRhmE1a79CC3yNFlfY6HWGcNX6hp96MSfFBHr08wcN8wgbWqyftm2Qtsjf1VT7lkxg5OQYD69ewf5klvExDb6yQf32ageaZp5/a3od1nvR/MdNY0olJe4oY9B2mVrCo7wi27YygPVdv2d0XpfR4wtFZHBMjDvvZevUW/lWxF7aJuL79368uXedj+caKHjNmWCSD19fba6XaxcDhEZvjTegR8kjzKSEVbyb08cu1fHzreifx7SttoApEUww0YSrNfUriU2iRB0f4WYqIzxoClJzrXYDNRFzIIA/s0au6BWbqLs1x6sOqpU0UmClUD9T+BGnOOQ8U2LWzr1wNcnjJMLbCge/mrAQJzBJL34hT54xhNF0QTdqpqA0bCLNezArW/Yk8fNVCLYoQaOo4xiAKcZ4IMX3XwFwG89RRnuHYhcLAJxpGOCTBs+3sEqllLbP2Yy4QcNMEDbwfSX+JFNUWSuo1Ccm8ddhYmTcwkhd6Zpo2u7Vb4GoHCXZA3yvqxuCdXnO/TACS5s2wgRhA/X9/QDczZz5YoyI4lp1mjHrec8y+fFxRH8ero7/tz242fMY/u1oMJdy9Ro9CmzG9dqsVVjbIK+pMoDtp3cXY+T1iK/n3oITENV+TVf/MCZ4xl39KuofpK7N9TAG0JX4IhNCBzXYY3hkjGLZHGmxPudjtSSNr8OEen8sEzO6Yqx8VRcb8EGiYv0qtr/NLNq4FbH6nbt68K4faqBeYqqRJYGkXY2xjDh0UnUwHK5ELow7L2GCwo7TmcFTLxgTVcd/bIRVr00jBprP4+r+PI3LR03AqacNXcXTANzkSa44QbSD4OoUSzEZXJlgD7j+xLHsgXp1Abryd6ahIQmbHevJO2ndv2TOqYx1BIDfGOMpblrZFGbqBD3E+EOKexj1ZrRxA7OIkhihBbimlzfXSzMLY1jnq8OVKoUNiFslTl+6an0MAVVnH1aj8rcWU02PgS/0tB1K4nZLHwtXvVxuwFNTgl9LlVDzHGEM4l0HV1FTbhA30KqfrchIGjtXIOlLXm5d3Mmc3g0rr7sOxPhMcyPONcBarolubH2oejpqLdywDhcdA5cIWWxypWnywwFEr9S4GU5MIUmD5sBD19IQ/9LGQ6+/BoAb4UrEik0m7KpnsA3PV3XxRtkAapkPhsugHZTifjraEOI1ui3HwVXLxn1gMZW1n4ervm22fq4Pde5iuMxcu1olQoRbY9Z/HXd1+j2DenEx5LlIfpCCdyMms2obuFT8/2cP5Gs0MrqCTFBKUc8qseYZCdDI+DCha1XP3doHwH/BpauF9DDKxiIPI/D+IIIBpEYMI4j4fYn20VsADqVRe1pKbm1gQKhr4NrP1U0J06jSLjGzcJIeGsn6La9zR8LrlE2zhb4pl1ENEpHDGb1s5XiWvYqPM1lE5RTnXKOy34yKHIZVdrm4uJut4vc9mDhpuzlJ0fXT1biQsPIoAFvCVeoUDZZfolRo5ihhWcs6wLW/2RIuuXS8SRJNE9hSSXU+3F4Jnzp/GBHiPRDA9imLfkQ0awKWbdqU1AAMU97aRYwnEtIHPwauo8cDppGkvXajh+r8a+Cqm/akd9RdG0opIjsUbqOMT+EKoaf3e5NTquk2pBgxa6Y0rdANZW1i0rALJPrTtA++Qbuj2ZhDmee9ncRYj/iIpLxtnU8zZbwxcK1x/uN1hR78uB9cjLls8ugt95ZTYoSOJg24XljWKSSt7eryxgMqUuzrc0+AK0BtJvCk9QTPEvrOw3UHHdwExlKr9jI0GIx6BKtS6vwHdg89y/RU7yR5uGSGN03/vTS4dJCnCpJyd/8mNpO0kc3QrHwFp1aDy7Y53iyMAqXB3nB9BoMGmaDI8y6Gi6vskQLGEhUnKQJ4l7QrmOcQuF6MA3SRh4ajt4ML82rfvDfhGiN/ge7a56kebKCjUddkiHHnkkiCwISM103IAKFpAl0xBF+Vevg8uHDqi/zb15SbawDsObigWNLkE3UpfwVX2j4Abs+CNPcrVt0+Di4EvznpdgxcalmBtF2bdp6TAt4WLupm3W/y6xHR/04iqniTuCRPef11ig24kmNiZgH7FTUh+/WNYaOGtyNcsycjCljttR5NMAfq0n3MFrCBiPwoZTdb5/XCKnPQnzuSaOLuVH02/cLqppz5NsMUeZNpG5rKlXsafABlsLcimkcmZYBbE2bEbioiP2aZWimiA8hS03pmVJVza87+TQmeX68111Qo3xWjtD3uoUw4xxTf5Azz2gVymZnvEYoDBNRtq8K1Zj3Ca91W8WDFAK5NeqNWq+Lea1PcNrr3wE5mp5CghnE3Gi5zeTZc67mRZjPHknnWgKpP29JVC6NKgx5IzvyumKLFrzS51py3bHS+bZ7xfQBXUh0cbHH/Q+H61x5tXMBKjSSHv8L10KtmEYsBTkoewKEE2476MKk7GBi/dvsaXUVUR78Nt3nzaLpz5zDGUfD8bvVyfpwgJS0poSoxE3HEA55KVWwOZcYlAO6tkRtZMXbIGNoyB+mNrAGX3XsoLdxawRV1HzoZ1Yu6oK6ogunaXfBcEsCVfc+D682T1KrW7x5exxgr82EfhuvDM4HWfMG7F52c2+AaS9fr1VNu0AMoxzB6y9785c38laus/hkMsAV1aKeS/Ot0P0eEtAgnwqVX5WM8nK6Yx2vkxX9Ia/SbtEJvJHMVzM2M5uv7GsjqVTWwH93BSkS6Wc57b0e4zNkHAGxiJlUl0xK4zavjZBhJCmK7GkCmK/p2RkuPBHApvTKfPnofT8dMjtFairkM9n0F3BljwwT15/qdbbweOCVjQW8Q8buh3KrVtocbRYtcGgiAdEX01c1FGG6juCehrbT9hG1cHjal3D+PYVTqZzc0YAS+ZHoWTIz4ve0UPjzi2quLyL2e96HPdHjCHVdD9h04HyKyW8KoWmCiZwu8B5nPMmmtGcybA6aIVCf9br43N6FbZbuILhKRtb17XE1EjjHl5XZMZhMnkCG1FeyQGBW3ygDXN8AAL4vbF9lngLIh5JXetZSpC6aNzNMR194qYe2h0nBko7XmgenmYbteH1CnA4YywsGcmI9YOXx2DHcwqsHjK3Qle3Ny9+aeA1G+/RwyhZ1gdYtOjOlS6ufXNMAAr7AZFkTkd+Z59ZnOqtMJxO451GnO+47pIhIkpWGzVbA3RoAnuZi7eB/D351LJlji1dT7K96K71+LyLb0qzcRtyP4y15PYNvXdwyrh/XBO/h6HBkjF3Mh5Mzv0pAAWj38s5jdwXTebzXPN6WZvIhmYUjbaHFCTGxAYdWbCL+ewwyc6yMsXRuTmA9XcDmUEPWWtO7n0HXb0EQZA1rzJ/B7l5suoLaOoAJXyVtOMb+wXp2ANeB6c97OMQaexCg2ucEYkrOayo5usiPGfqZv72YJ9JBFqJ4UkWuZ4dPpdfwQ6ueTKDnWE5FfeF3Al3oS4s/c0iWs024tEJGNG3zu/20QCeztreBnqBbi9jUITGOq13iOU5tpjBE2uRHkbP6dD1emHXcVicEL9icSOZgghY3UjYXbZfMJuOKRf3BV9ycWUTLt2MYxYLUPXMlYxUQvy1V6EM9tEJHrQHN5er1MUcziBMUtYrbc1Y20nmtGeuWbZIB5TO+aZyJnlYS19O/AJUJeRoDiDJ7nYDLWWLOdqjCdKg+3726JsPRYuOzeMzkhl8Xccq3RqqJck8UhA+jbz2lgazid45d577OaqY5uhgE0TPoSiYgGUrS1SuheuHToI+Hy4zoJUE3Gsm1UVYdqIshNcP0E+sAVUxyFZfl7U+C2kqk3udJERlIzc/0oku05HDUWcOG920x5XD6FFO9nmwxslE2blwEk4I1kANuOXfP1ZlANzKfxdJIhpuYy3AZXcfRON7VgLzQpAcaZXIhGR6dRAw13RwlT2BB6Cj698XMj58nBbcGeI4EPJDFtj/8QwI/gNnjcmfr7JJPcobq5RE/hQSaNlFPMH1S7ZdMmspE0EabZaOBSSrmmcgnzKeDZ05hGhSb0aQkuHfuPFOlFE7ApcLXvT+NnElyli23Hkos43wi6ifsz+hc2KXJVnWxH1zJuHl9g9H4/Gn3NVDPZiuvZzXZHSUMCzDPdrCoNpixvCeBOQ/y8YYK/cNK3pcGzjZEOuRhdMx43kkKJlku4anImUHN5wpSwwBTCbpRC9q9e919Ylk/RFgawomimAVmSisP+cF0t+nvE74BL5NibUb/rTJy8EGMSFVhZhQbXJLgkzIpxC9XlzEXk7+fMZ5rOfStc3mTSmgmVOrumwAAV00LufXwGdwzxQZWrvAih/r2dkG2O+/9Nidk6tlIHSp7EdqtDEtzrDqbxdbHBtC0tA8u1uZlly3cOreVBrEc9ljeiMg/gMbhM3bJZgQMZI/+yWVFhg/ny6kZNpYp4gfH2RUbCrEk7Yj/mLoRNVktVTIraQ+3YIKpd28fXMqjOBHCRt9vXfLpw75pJCg1zXALguzF2CavFCBLhypWpzlTX94lI58olrMjxN5fOwW1+vZN5r63tbUK0r4GS6kTxOmWcQuLnvaCNWvDfo3R4xhQ9lBMYQjnToqZkUrVCEn1l/tUdPkpVOphUTL6elUg5k8pl7QvNOtoergCn3BPa27RDAgTG958JV7ygW6lr46dq4jEwnkMBrr3cGXCRQHiWfiMNFqQKcCPeZtS5iMVTplpZAJf+BrMH4RC4rGsYtHIXuG1wkkLBn/l9A6MkkE78HXWsZLtxYxEuFXoCgEPgMpp39Ahjs5GDOkwhNQorcxExgHkErWbQhniZdsSHnjTKESfZjMw9mkDWQ7QxXmvJLuE9zAbQB/4T3TyFcPeBS9rMxUxO9SHQkTTa9oRrS9crpp5GndLsThJ4GlwC5jRiEotjwL5REzwCwLfgSrhONoCOrGhG4Bi4yF0nXHRvX7jM3STYdmAYyj7MxnBbtG7N1bcRXMu7/lUkX5n3sQDAG3Ch5xd5zOaKlwh7IqjS9Cmqp4Efmh5KFfg4mWmFYQBbJDqLRMnBRffObkIv1ipjz1MPD6Kh18tcpwuuUvkjuE4hnTUMSGu9SxMSMPQymGRFUgG2Fd2RJp3sdbhq5I9T8JNDzwWrNFBCHlRp65Z2f8LKiuYG2mqc38B1ywBc9O6XXq5A0ISraev+A0PYXMQRekS3Ll53+evS7i7n7ZQAviQ4AK7J8bpwUbzDiAf4ffuWl77APWL0BAbwt6E5mhKhL1z2683GSs7GcsoA8HR+Hi4/YF9KhFfgINSZcC1il2akW/4YwBZ1+h7AYLqJS+BCoKWMdMsnA0RZ4RmxV0AGSIqsZQOfzVhAI0GabCwnOEA2MgbIRsYA2cgYIBsZA2QjY4BsZAyQjYwBspExQDYyBshGxgDZaMn4Pw8xKVjnM5H5AAAAAElFTkSuQmCC", Gv = "data:image/png;base64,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", Fi = (n, e = Wr) => {
  var t = me(), r = _(t);
  {
    var a = (s) => {
      var i = sf();
      T(i, "style", `--mark: url(${Yv})`), At(i, 20, () => [1, 2, 3, 4, 5], Bt, (o, l) => {
        var d = nf();
        let c;
        L(() => c = Ve(d, 1, "svelte-1mole33", null, c, { on: l <= e() })), b(o, d);
      }), L(() => T(i, "aria-label", `Volatility ${e() ?? ""} of 5`)), b(s, i);
    };
    G(r, (s) => {
      e() && s(a);
    });
  }
  b(n, t);
};
var Tv = /* @__PURE__ */ H('<span class="lvl svelte-1mole33"> </span>'), Qv = /* @__PURE__ */ H("<i></i>"), jv = /* @__PURE__ */ H('<img class="face svelte-1mole33" alt="" draggable="false">'), Nv = /* @__PURE__ */ H('<img class="mk svelte-1mole33" alt="" draggable="false">'), Lv = (n, e, t) => e(t(), Number(n.currentTarget.value)), Xv = (n, e, t) => e(t()), Fv = (n, e, t) => e(t()), Kv = (n, e, t) => e(t(), n), Uv = /* @__PURE__ */ H('<button type="button" tabindex="-1"> </button>'), Vv = /* @__PURE__ */ H('<div><p class="readout svelte-1mole33" aria-hidden="true"><!> <span class="lbl svelte-1mole33">boost</span></p> <div class="track svelte-1mole33"><div class="rail svelte-1mole33" aria-hidden="true"><div class="fill svelte-1mole33"></div> <!> <span><span class="roll svelte-1mole33"><!><!></span></span></div> <input type="range" min="0" step="0.001" class="svelte-1mole33"> <div class="ticks svelte-1mole33" aria-hidden="true"></div></div></div>'), qv = (n, e, t) => {
  var r, a;
  (a = (r = e.adapter).deactivateBonus) == null || a.call(r, t().id);
}, Zv = /* @__PURE__ */ H('<button type="button" class="buy ghost svelte-1mole33">Turn off</button>'), Jv = /* @__PURE__ */ H('<p class="state svelte-1mole33"> </p> <!>', 1), Wv = (n, e, t) => e(t()), _v = (n, e) => ae(e, null), $v = /* @__PURE__ */ H('<div class="confirm svelte-1mole33" role="group"><button type="button" class="buy two svelte-1mole33"><span class="svelte-1mole33">Confirm</span> <span class="buy-amount svelte-1mole33"> </span></button> <button type="button" class="buy ghost svelte-1mole33">Cancel</button></div>'), ef = (n, e, t) => e(t(), n), tf = /* @__PURE__ */ H('<p class="state small svelte-1mole33"> </p>'), rf = /* @__PURE__ */ H('<p class="sr svelte-1mole33">Balance too low</p>'), af = /* @__PURE__ */ H('<button type="button"> </button> <!> <!>', 1), nf = /* @__PURE__ */ H('<i aria-hidden="true"></i>'), sf = /* @__PURE__ */ H('<span class="bolts svelte-1mole33" role="img"></span>'), of = (n, e) => e(-1), lf = (n, e) => e(1), Af = /* @__PURE__ */ H('<img class="bg svelte-1mole33" alt="" draggable="false">'), df = /* @__PURE__ */ H('<img class="hero svelte-1mole33" alt="" draggable="false">'), cf = /* @__PURE__ */ H('<span class="hero hero-icon svelte-1mole33"><!></span>'), vf = /* @__PURE__ */ H('<i class="svelte-1mole33"></i>'), ff = /* @__PURE__ */ H('<div class="sparks svelte-1mole33"></div>'), uf = /* @__PURE__ */ H('<li data-stagger=""><div class="scene svelte-1mole33" aria-hidden="true"><!> <!> <!></div> <div class="info svelte-1mole33"><h3 class="ptitle svelte-1mole33"><span class="svelte-1mole33"> </span></h3> <!> <p class="pdesc svelte-1mole33"> </p> <!> <p class="pprice svelte-1mole33"><span class="amount svelte-1mole33"><span class="sr svelte-1mole33">Price</span> </span> <span class="mult svelte-1mole33"> </span></p> <div class="pact svelte-1mole33"><!></div></div></li>'), pf = /* @__PURE__ */ H('<img alt="" draggable="false" class="svelte-1mole33">'), hf = /* @__PURE__ */ H('<p class="bprice svelte-1mole33"><span class="sr svelte-1mole33">Price</span> <span class="mult svelte-1mole33"> </span></p>'), gf = /* @__PURE__ */ H('<li data-stagger=""><div class="bart svelte-1mole33" aria-hidden="true"><!></div> <div class="bmain svelte-1mole33"><div class="bhead svelte-1mole33"><h3 class="btitle svelte-1mole33"> </h3> <!></div> <p class="bdesc svelte-1mole33"> </p> <!></div> <div class="bside svelte-1mole33"><!> <!></div></li>'), mf = /* @__PURE__ */ H('<ul class="bars svelte-1mole33" aria-label="Bonus modes"></ul>'), wf = /* @__PURE__ */ H('<ul class="posters svelte-1mole33" aria-label="Bonus features"></ul> <!>', 1), bf = /* @__PURE__ */ H('<img alt="" draggable="false" class="svelte-1mole33">'), xf = /* @__PURE__ */ H("<i></i>"), yf = /* @__PURE__ */ H('<p class="vol svelte-1mole33"><span class="sr svelte-1mole33"> </span> <span aria-hidden="true" class="svelte-1mole33">Volatility</span> <span class="dots svelte-1mole33" aria-hidden="true"></span></p>'), kf = /* @__PURE__ */ H('<li data-stagger=""><div class="art svelte-1mole33" aria-hidden="true"><!></div> <h3 class="name svelte-1mole33"> </h3> <p class="desc svelte-1mole33"> </p> <!> <!> <p class="price svelte-1mole33"><span class="mult svelte-1mole33"> </span> <span class="amount svelte-1mole33"><span class="sr svelte-1mole33">Price</span> </span></p> <!></li>'), Bf = /* @__PURE__ */ H('<ul class="cards svelte-1mole33" aria-label="Bonus features"></ul>'), Cf = /* @__PURE__ */ H('<div class="fit svelte-1mole33"><div class="fit-in svelte-1mole33"><div class="bet svelte-1mole33" data-stagger=""><button type="button" class="step svelte-1mole33" aria-label="Lower bet"><!></button> <div class="bet-read svelte-1mole33"><span class="bet-label svelte-1mole33" id="bonus-bet-label">Bet</span> <output class="bet-value svelte-1mole33" aria-labelledby="bonus-bet-label" aria-live="polite"> </output></div> <button type="button" class="step svelte-1mole33" aria-label="Raise bet"><!></button></div> <!></div></div>');
const Df = {
  hash: "svelte-1mole33",
  code: `
	/* the fit-to-room wrapper: the content is laid out at full size and scaled down as a whole when it's too tall
	   (its width is widened by the same factor, so the layout itself doesn't change) */.fit.svelte-1mole33 {position:relative;}.fit-in.svelte-1mole33 {width:calc(100% / var(--fit, 1));transform:scale(var(--fit, 1));transform-origin:0 0;}
	/* the Bonus Hunt slider: a recessed rail with a glowing, glossy fill and a notch per step, a polished metal
	   handle, and the step names as pills under their notches (the chosen one lit). The rail and labels are inset
	   by the handle's radius so they line up exactly with the real range input's handle */.slider.svelte-1mole33 {
		/* the slider's own colour: warm gold by default (a game can set --hud-slider to its own) */--sl: var(--hud-slider, #ffc94a);--r: 12px;
		/* how the handle and fill move: gliding onto a step when let go (a soft settle, no bounce), and keeping
		   right up with the finger while held */--glide: 0.36s cubic-bezier(0.22, 1, 0.36, 1);width:100%;margin:2px 0 6px;}.track.svelte-1mole33 {position:relative;padding-bottom:20px;}
	/* the chosen step, large, above the rail */.readout.svelte-1mole33 {display:flex;align-items:baseline;justify-content:center;gap:6px;height:24px;margin:0 0 2px;line-height:1;white-space:nowrap;}.readout.svelte-1mole33 .lvl:where(.svelte-1mole33) {font-size:22px;font-weight:900;letter-spacing:0.01em;background:linear-gradient(180deg, #fff6d6, var(--sl) 55%, color-mix(in srgb, var(--sl) 70%, #7a3d00));-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 1px 1px rgba(0, 0, 0, 0.6)) drop-shadow(0 0 8px color-mix(in srgb, var(--sl) 45%, transparent));}.readout.svelte-1mole33 .lbl:where(.svelte-1mole33) {font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:var(--hud-muted);}.rail.svelte-1mole33 {position:absolute;left:var(--r);right:var(--r);top:9px;height:8px;border-radius:999px;background:linear-gradient(180deg, rgba(0, 0, 0, 0.55), rgba(255, 255, 255, 0.06));box-shadow:inset 0 1px 3px rgba(0, 0, 0, 0.7),
			0 1px 0 rgba(255, 255, 255, 0.08);pointer-events:none;}.fill.svelte-1mole33 {position:absolute;left:-4px;top:0;bottom:0;width:calc(var(--at) * 100% + 4px);border-radius:999px;background:linear-gradient(180deg, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0) 55%),
			linear-gradient(90deg, color-mix(in srgb, var(--sl) 60%, #6b3300), var(--sl));box-shadow:0 0 8px color-mix(in srgb, var(--sl) 55%, transparent);transition:width var(--glide);}.slider.dragging.svelte-1mole33 {--glide: 0.05s linear;}
	/* the handle. With art from the game (HudBonus.knob, e.g. one of its coins) it is that picture, and it rolls
	   along the rail: one full turn per step, so it always comes to rest upright. Without art it is a plain inked
	   disc in the slider's colour, drawn flat like the game art (no gloss). The studio's mark sits on its face. Either way it grows a touch while held */.knob.svelte-1mole33 {position:absolute;top:50%;left:calc(var(--at) * 100%);width:calc(var(--r) * 2 + 2px);height:calc(var(--r) * 2 + 2px);border-radius:50%;translate:-50% -50%;background:var(--sl);box-shadow:0 0 0 2.5px #2a1806,
			0 4px 6px rgba(0, 0, 0, 0.5);transition:left var(--glide),
			scale 0.18s cubic-bezier(0.3, 1.4, 0.5, 1);}.knob.art.svelte-1mole33 {width:calc(var(--r) * 2 + 18px);height:calc(var(--r) * 2 + 18px);background:none;box-shadow:none;}
	/* its shadow: a soft patch under it (drawn, not a filter: a filter would turn the handle into a small bitmap that
	   blurs when the menu is scaled up) */.knob.art.svelte-1mole33::before {content:'';position:absolute;left:6%;right:6%;top:58%;height:52%;border-radius:50%;background:radial-gradient(closest-side, rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0));}
	/* the picture and the mark on it turn together */.roll.svelte-1mole33 {position:absolute;inset:0;rotate:calc(var(--at) * (var(--n) - 1) * 360deg);transition:rotate var(--glide);}.knob.svelte-1mole33 .face:where(.svelte-1mole33) {display:block;width:100%;height:100%;object-fit:contain;user-select:none;}
	/* the studio's G in white on the handle's face */.mk.svelte-1mole33 {position:absolute;left:var(--mk-x, 50%);top:var(--mk-y, 50%);width:64%;height:64%;translate:-50% -50%;object-fit:contain;user-select:none;}.track.svelte-1mole33:hover .knob:where(.svelte-1mole33) {scale:1.07;}.slider.dragging.svelte-1mole33 .knob:where(.svelte-1mole33) {scale:1.16;}.track.svelte-1mole33:has(input:where(.svelte-1mole33):focus-visible) .knob:where(.svelte-1mole33) {outline:2px solid var(--hud-text);outline-offset:3px;}
	/* the level beside the rail and the price give a small pop as the step changes */.readout.svelte-1mole33 .lvl:where(.svelte-1mole33),
	.bprice.svelte-1mole33 {
		animation: svelte-1mole33-step-pop 0.3s cubic-bezier(0.25, 1.5, 0.45, 1);}
	@keyframes svelte-1mole33-step-pop {
		from {
			scale: 0.82;
			opacity: 0.5;
		}
	}.notch.svelte-1mole33 {position:absolute;top:50%;left:calc(var(--k) / (var(--n) - 1) * 100%);width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:rgba(255, 255, 255, 0.22);box-shadow:inset 0 1px 1px rgba(0, 0, 0, 0.6);transition:background 0.2s,
			box-shadow 0.2s,
			scale 0.3s cubic-bezier(0.3, 1.6, 0.5, 1);}.notch.lit.svelte-1mole33 {background:#fff8e0;box-shadow:0 0 6px var(--sl);scale:1.2;}.slider.svelte-1mole33 input:where(.svelte-1mole33) {position:relative;width:100%;height:26px;margin:0;background:transparent;appearance:none;-webkit-appearance:none;cursor:grab;}.slider.dragging.svelte-1mole33 input:where(.svelte-1mole33) {cursor:grabbing;}.slider.svelte-1mole33 input:where(.svelte-1mole33)::-webkit-slider-runnable-track {height:26px;background:transparent;}.slider.svelte-1mole33 input:where(.svelte-1mole33)::-moz-range-track {height:26px;background:transparent;}
	/* the real range input's own handle is invisible: it keeps its size, so the input's travel matches the rail's */.slider.svelte-1mole33 input:where(.svelte-1mole33)::-webkit-slider-thumb {-webkit-appearance:none;width:calc(var(--r) * 2);height:calc(var(--r) * 2);border:0;border-radius:50%;background:transparent;box-shadow:none;}.slider.svelte-1mole33 input:where(.svelte-1mole33)::-moz-range-thumb {width:calc(var(--r) * 2);height:calc(var(--r) * 2);border:0;border-radius:50%;background:transparent;box-shadow:none;}.slider.svelte-1mole33 input:where(.svelte-1mole33):focus-visible {outline:none;}
	/* the step names, each centred under its notch: small and quiet, the chosen one in gold */.ticks.svelte-1mole33 {position:absolute;left:var(--r);right:var(--r);bottom:0;height:16px;}.ticks.svelte-1mole33 button:where(.svelte-1mole33) {position:absolute;left:calc(var(--k) / (var(--n) - 1) * 100%);transform:translateX(-50%);padding:2px 1px;border:0;background:none;color:var(--hud-muted);font:inherit;font-size:9.5px;font-weight:800;letter-spacing:0;line-height:1.1;white-space:nowrap;cursor:pointer;transition:color 0.18s,
			transform 0.18s;}.ticks.svelte-1mole33 button:where(.svelte-1mole33):hover {color:var(--hud-text);}.ticks.svelte-1mole33 button.on:where(.svelte-1mole33) {color:var(--sl);transform:translateX(-50%) scale(1.12);text-shadow:0 0 6px color-mix(in srgb, var(--sl) 55%, transparent);}
	/* the step that's switched on right now: a small green light */.ticks.svelte-1mole33 button.live:where(.svelte-1mole33)::after {content:'';position:absolute;top:-4px;right:-5px;width:6px;height:6px;border-radius:50%;background:var(--hud-success, #6ee7a8);box-shadow:0 0 6px var(--hud-success, #6ee7a8);border:1px solid rgba(0, 0, 0, 0.5);}.state.small.svelte-1mole33 {margin:0;font-size:11px;opacity:0.8;}.bet.svelte-1mole33 {display:flex;align-items:center;justify-content:center;gap:14px;margin:2px auto 18px;width:fit-content;}.bet-read.svelte-1mole33 {display:flex;flex-direction:column;align-items:center;gap:2px;}.bet-label.svelte-1mole33 {font-size:11px;line-height:1;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:var(--hud-muted);}.bet-value.svelte-1mole33 {min-width:96px;text-align:center;font-size:20px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap;}.step.svelte-1mole33 {display:grid;place-items:center;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255, 255, 255, 0.1);color:var(--hud-text);cursor:pointer;}.step.svelte-1mole33:disabled {opacity:0.3;cursor:not-allowed;}

	/* one row: every bonus side by side, sharing the width. When they don't fit (phones, narrow windows) the row
	   scrolls sideways and snaps card by card, with the next card peeking in so it's clear there is more */.cards.svelte-1mole33 {display:grid;grid-auto-flow:column;grid-auto-columns:minmax(142px, 1fr);gap:12px;margin:0 -4px;padding:4px 4px 10px;list-style:none;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scroll-padding:0 4px;scrollbar-width:thin;-webkit-overflow-scrolling:touch;}.cards.svelte-1mole33 > .card:where(.svelte-1mole33) {box-sizing:border-box;min-width:0;scroll-snap-align:start;}
	/* narrow screens (phones): a vertical list - two cards across where they fit, one on the narrowest - that
	   scrolls up and down, never sideways */
	@container hud (max-width: 759px) {.cards.svelte-1mole33 {grid-auto-flow:row;grid-auto-columns:auto;grid-template-columns:repeat(2, minmax(0, 1fr));justify-content:center;max-width:640px;margin:0 auto;padding:4px 0 8px;overflow:visible;scroll-snap-type:none;}.name.svelte-1mole33 {font-size:15px;}.desc.svelte-1mole33 {font-size:13.5px;}
	}
	@container hud (max-width: 439px) {.cards.svelte-1mole33 {grid-template-columns:minmax(0, 1fr);max-width:360px;}
	}.card.svelte-1mole33 {
		/* the card is a size container, so the price can scale to its width */container-type:inline-size;display:flex;flex-direction:column;align-items:center;gap:7px;padding:16px 12px 14px;border-radius:18px;background:linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015));border:1px solid rgba(255, 222, 160, 0.1);text-align:center;}.card.active.svelte-1mole33 {border-color:var(--hud-accent);box-shadow:0 0 0 3px var(--hud-accent-soft);}.art.svelte-1mole33 {display:grid;place-items:center;width:68px;height:68px;border-radius:22px;background:radial-gradient(circle at 50% 35%, var(--hud-accent-soft), transparent 70%);color:var(--hud-accent);}.art.svelte-1mole33 img:where(.svelte-1mole33) {max-width:100%;max-height:100%;}.name.svelte-1mole33 {margin:0;font-size:14px;font-weight:900;line-height:1.25;min-height:2.5em;display:flex;align-items:center;letter-spacing:0.04em;text-transform:uppercase;}.desc.svelte-1mole33 {flex:1;margin:0;font-size:12.5px;line-height:1.4;color:var(--hud-muted);}.vol.svelte-1mole33 {display:flex;align-items:center;gap:8px;margin:0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--hud-muted);}.dots.svelte-1mole33 {display:flex;gap:3px;}.dots.svelte-1mole33 i:where(.svelte-1mole33) {width:8px;height:8px;border-radius:50%;background:rgba(255, 255, 255, 0.18);}.dots.svelte-1mole33 i.on:where(.svelte-1mole33) {background:var(--v2, var(--hud-accent));}.price.svelte-1mole33 {display:flex;flex-direction:column;align-items:center;gap:2px;width:100%;margin:2px 0 4px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap;}
	/* the amount shrinks to fit the card for long amounts (each character is about 0.62em wide), never above 20px */.amount.svelte-1mole33 {max-width:100%;font-size:min(20px, calc(100cqi / (var(--len, 9) * 0.62)));line-height:1.15;}.mult.svelte-1mole33 {font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--hud-muted);}.buy.two.svelte-1mole33 {display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1.1;padding:6px 8px;}.buy-amount.svelte-1mole33 {font-size:min(12px, calc(100cqi / (var(--len, 9) * 0.66)));font-variant-numeric:tabular-nums;letter-spacing:0;}.buy.svelte-1mole33 {width:100%;min-height:44px;padding:0 8px;border:0;border-radius:12px;background:var(--hud-accent);color:var(--hud-accent-ink);font:inherit;font-size:13px;font-weight:900;letter-spacing:0.04em;text-transform:uppercase;white-space:nowrap;cursor:pointer;}.buy.svelte-1mole33:disabled {opacity:0.35;cursor:not-allowed;}
	/* not enough balance: the button says so itself, in the warning colour */.buy.short.svelte-1mole33:disabled {opacity:1;background:rgba(255, 255, 255, 0.05);color:var(--hud-danger);box-shadow:inset 0 0 0 1px rgba(255, 255, 255, 0.08);}.buy.ghost.svelte-1mole33 {background:rgba(255, 255, 255, 0.08);color:var(--hud-text);}.confirm.svelte-1mole33 {display:grid;gap:8px;width:100%;}.state.svelte-1mole33 {margin:0;font-size:12px;font-weight:700;color:var(--hud-danger);}.state.svelte-1mole33 {color:var(--hud-accent);text-transform:uppercase;letter-spacing:0.1em;}.sr.svelte-1mole33 {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}
	/* ---- roomy layout: wherever there is space the cards sit in a grid (3 across, 2 on medium widths), each laid
	   out compactly so the text can stay large: the icon beside the title and description; the Bonus Hunt slider
	   with its level beside it; then the price on the left and the button on the right. The whole menu is then
	   scaled to fill the panel (see fit), so it never scrolls ---- */
	@container hud (min-width: 760px) {.bet.svelte-1mole33 {gap:18px;margin:0 auto 12px;}.bet-label.svelte-1mole33 {font-size:12px;}.bet-value.svelte-1mole33 {min-width:130px;font-size:26px;}.step.svelte-1mole33 {width:44px;height:44px;}.cards.svelte-1mole33 {grid-auto-flow:row;grid-template-columns:repeat(2, minmax(0, 1fr));grid-auto-columns:auto;gap:14px;overflow:visible;scroll-snap-type:none;}.card.svelte-1mole33 {display:grid;grid-template-columns:60px minmax(0, 1fr) minmax(0, 1.15fr);grid-template-rows:auto auto 1fr auto auto auto;grid-template-areas:'art name name'
				'art desc desc'
				'slider slider slider'
				'vol vol act'
				'price price act'
				'note note note';align-items:center;column-gap:16px;row-gap:0;padding:16px 18px;text-align:left;border-radius:20px;}.art.svelte-1mole33 {grid-area:art;align-self:start;width:60px;height:60px;border-radius:20px;}.name.svelte-1mole33 {grid-area:name;align-self:end;justify-content:flex-start;min-height:0;margin-bottom:4px;font-size:20px;letter-spacing:0.03em;}.desc.svelte-1mole33 {grid-area:desc;align-self:start;font-size:16px;line-height:1.38;}.vol.svelte-1mole33 {grid-area:vol;align-self:end;margin-top:12px;gap:9px;font-size:13px;}.dots.svelte-1mole33 {gap:4px;}.dots.svelte-1mole33 i:where(.svelte-1mole33) {width:9px;height:9px;}.price.svelte-1mole33 {grid-area:price;align-self:start;align-items:flex-start;flex-direction:row;align-items:baseline;flex-wrap:wrap;column-gap:8px;row-gap:0;margin:4px 0 0;}.amount.svelte-1mole33 {font-size:min(32px, calc(52cqi / (var(--len, 9) * 0.62)));}.mult.svelte-1mole33 {order:2;font-size:13px;}.card.svelte-1mole33 > .buy:where(.svelte-1mole33),
		.card.svelte-1mole33 > .confirm:where(.svelte-1mole33) {grid-area:act;align-self:end;margin-top:12px;}.card.svelte-1mole33 > .state:where(.svelte-1mole33):not(.small) {grid-area:vol;align-self:end;margin-top:12px;text-align:left;}.card.svelte-1mole33 > .state.small:where(.svelte-1mole33) {grid-area:note;margin-top:6px;text-align:right;}.buy.svelte-1mole33 {min-height:52px;padding:0 10px;border-radius:14px;font-size:16px;white-space:normal;line-height:1.15;}.buy-amount.svelte-1mole33 {font-size:min(14px, calc(40cqi / (var(--len, 9) * 0.66)));}.state.svelte-1mole33 {font-size:14px;}.state.small.svelte-1mole33 {font-size:13px;}.buy.short.svelte-1mole33 {font-size:14px;letter-spacing:0.02em;}
		/* the slider: its level, large, on the left; the track on the right */.slider.svelte-1mole33 {grid-area:slider;display:grid;grid-template-columns:60px minmax(0, 1fr);column-gap:16px;align-items:center;margin:12px 0 0;--r: 14px;}.readout.svelte-1mole33 {flex-direction:column;align-items:center;justify-content:center;gap:3px;height:auto;margin:0 0 18px;}.readout.svelte-1mole33 .lvl:where(.svelte-1mole33) {font-size:26px;}.readout.svelte-1mole33 .lbl:where(.svelte-1mole33) {font-size:10.5px;}.track.svelte-1mole33 {padding-bottom:22px;}.rail.svelte-1mole33 {top:10px;height:10px;}.slider.svelte-1mole33 input:where(.svelte-1mole33) {height:30px;}.slider.svelte-1mole33 input:where(.svelte-1mole33)::-webkit-slider-runnable-track {height:30px;}.slider.svelte-1mole33 input:where(.svelte-1mole33)::-moz-range-track {height:30px;}.notch.svelte-1mole33 {width:7px;height:7px;margin:-3.5px 0 0 -3.5px;}.ticks.svelte-1mole33 {height:20px;}.ticks.svelte-1mole33 button:where(.svelte-1mole33) {font-size:13.5px;letter-spacing:0.02em;}
	}
	@container hud (min-width: 900px) {.cards.svelte-1mole33 {grid-template-columns:repeat(3, minmax(0, 1fr));}
	}
	/* ---- each card's own identity: the game's art for the feature (no tile behind it, a soft glow in the card's
	   colour), a faint wash of that colour from the art's corner, a stepped volatility meter and a button in the
	   card's colour. --acc comes from the game (HudBonus.accent); the HUD accent otherwise ---- */.card.svelte-1mole33 {--a: var(--acc, var(--hud-accent));position:relative;overflow:hidden;background:radial-gradient(130% 110% at 0% 0%, color-mix(in srgb, var(--a) 16%, transparent), transparent 52%),
			linear-gradient(180deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.012));border:1px solid color-mix(in srgb, var(--a) 20%, rgba(255, 255, 255, 0.06));transition:border-color 0.2s,
			transform 0.2s;}.card.svelte-1mole33:hover {border-color:color-mix(in srgb, var(--a) 45%, rgba(255, 255, 255, 0.08));}.card.active.svelte-1mole33 {border-color:var(--a);box-shadow:0 0 0 1px var(--a),
			0 0 24px color-mix(in srgb, var(--a) 30%, transparent);}.card.has-art.svelte-1mole33 .art:where(.svelte-1mole33) {position:relative;background:none;border-radius:0;overflow:visible;}
	/* a soft pool of the card's colour behind the art */.card.has-art.svelte-1mole33 .art:where(.svelte-1mole33)::before {content:'';position:absolute;inset:-18%;border-radius:50%;background:radial-gradient(circle, color-mix(in srgb, var(--a) 38%, transparent), transparent 66%);filter:blur(2px);}.card.has-art.svelte-1mole33 .art:where(.svelte-1mole33) img:where(.svelte-1mole33) {position:relative;width:118%;height:118%;max-width:none;max-height:none;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(0, 0, 0, 0.55));transition:transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);}.card.svelte-1mole33:hover .art:where(.svelte-1mole33) img:where(.svelte-1mole33) {transform:scale(1.06) rotate(-3deg);}.name.svelte-1mole33 {letter-spacing:0.02em;}
	/* volatility: five bars stepping up, lit in the card's colour */.dots.svelte-1mole33 {align-items:flex-end;gap:3px;height:12px;}.dots.svelte-1mole33 i:where(.svelte-1mole33) {width:4px;border-radius:2px;background:rgba(255, 255, 255, 0.16);}.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(1) {height:5px;}.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(2) {height:7px;}.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(3) {height:9px;}.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(4) {height:11px;}.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(5) {height:13px;}.dots.svelte-1mole33 i.on:where(.svelte-1mole33) {background:var(--v2, var(--a));box-shadow:0 0 6px color-mix(in srgb, var(--v2, var(--a)) 60%, transparent);}
	/* the button in the card's colour: a light top edge, the colour, a deeper bottom */.buy.svelte-1mole33:not(.ghost):not(:disabled) {background:linear-gradient(180deg, color-mix(in srgb, var(--a) 70%, #fff), var(--a) 45%, color-mix(in srgb, var(--a) 78%, #000));color:#120d16;box-shadow:inset 0 1px 0 rgba(255, 255, 255, 0.5),
			0 4px 14px color-mix(in srgb, var(--a) 35%, transparent);text-shadow:0 1px 0 rgba(255, 255, 255, 0.35);}.buy.svelte-1mole33:not(.ghost):not(:disabled):hover {filter:brightness(1.08);}.state.svelte-1mole33 {color:var(--a);}
	@container hud (min-width: 760px) {.card.has-art.svelte-1mole33 .art:where(.svelte-1mole33) {width:64px;height:64px;}.dots.svelte-1mole33 {height:14px;}.dots.svelte-1mole33 i:where(.svelte-1mole33) {width:5px;}.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(5) {height:14px;}
	}
	/* ================= the showcase layout ================= */
	/* the volatility heat scale: each of the five marks has its own colour, from yellow (1) through amber and orange
	   to red (5). A mark shows its colour when lit, so a low rating reads yellow and the top rating ends in red.
	   --v1 / --v2 / --v3: the mark's light top, its colour, and its deeper foot */.bolts.svelte-1mole33 i:where(.svelte-1mole33):nth-child(1),
	.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(1) {--v1: #fff4ae;--v2: #ffd84a;--v3: #e0a01c;}.bolts.svelte-1mole33 i:where(.svelte-1mole33):nth-child(2),
	.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(2) {--v1: #ffe59a;--v2: #ffb838;--v3: #dc8416;}.bolts.svelte-1mole33 i:where(.svelte-1mole33):nth-child(3),
	.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(3) {--v1: #ffd08c;--v2: #ff922e;--v3: #d2620f;}.bolts.svelte-1mole33 i:where(.svelte-1mole33):nth-child(4),
	.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(4) {--v1: #ffb48c;--v2: #ff662c;--v3: #c2400c;}.bolts.svelte-1mole33 i:where(.svelte-1mole33):nth-child(5),
	.dots.svelte-1mole33 i:where(.svelte-1mole33):nth-child(5) {--v1: #ff9c8c;--v2: #f2382a;--v3: #a81414;}.bolts.svelte-1mole33 {display:inline-flex;align-items:center;gap:3px;}.bolts.svelte-1mole33 i:where(.svelte-1mole33) {width:22px;height:22px;background:rgba(255, 255, 255, 0.22);-webkit-mask:var(--mark) center / contain no-repeat;mask:var(--mark) center / contain no-repeat;}.bolts.svelte-1mole33 i.on:where(.svelte-1mole33) {background:linear-gradient(180deg, var(--v1), var(--v2) 45%, var(--v3));filter:drop-shadow(0 0 4px color-mix(in srgb, var(--v2) 60%, transparent));}

	/* --- posters: tall illustrated cards in a row, the featured one in the middle and taller --- */
	/* every poster the same size (they stretch to the row's height, so their buttons line up), except the featured
	   one, which is wider and rises above the row */.posters.svelte-1mole33 {--rise: 0px;display:flex;flex-wrap:wrap;justify-content:center;align-items:stretch;gap:14px;margin:4px 0 0;padding:var(--rise) 0 0;list-style:none;}.poster.svelte-1mole33 {--a: var(--acc, var(--hud-accent));--scene-h: 176px;position:relative;flex:1 1 0;max-width:320px;min-width:170px;display:flex;flex-direction:column;border-radius:22px;overflow:hidden;background:linear-gradient(180deg, color-mix(in srgb, var(--a) 22%, #1b1020), #120a15 70%);border:2px solid color-mix(in srgb, var(--a) 55%, rgba(255, 255, 255, 0.15));box-shadow:0 18px 40px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);text-align:center;transition:transform 0.25s cubic-bezier(0.3, 1.4, 0.5, 1),
			box-shadow 0.25s;}.poster.svelte-1mole33:hover {transform:translateY(-4px);box-shadow:0 24px 50px rgba(0, 0, 0, 0.55),
			0 0 30px color-mix(in srgb, var(--a) 35%, transparent),
			inset 0 1px 0 rgba(255, 255, 255, 0.14);}.poster.featured.svelte-1mole33 {--scene-h: calc(176px + var(--rise));flex-grow:1.35;max-width:420px;margin-top:calc(var(--rise) * -1);border-width:3px;border-color:color-mix(in srgb, var(--a) 75%, #fff);box-shadow:0 22px 50px rgba(0, 0, 0, 0.55),
			0 0 40px color-mix(in srgb, var(--a) 40%, transparent),
			inset 0 1px 0 rgba(255, 255, 255, 0.16);}.poster.active.svelte-1mole33 {border-color:var(--a);box-shadow:0 0 0 2px var(--a),
			0 0 40px color-mix(in srgb, var(--a) 55%, transparent);}
	/* the scene: the game's world cropped behind the hero art, tinted with the card's colour, and fading into the
	   card below (no turning rays: the art stands on its own; a game can add sparkles, HudBonus.sparkles) */.scene.svelte-1mole33 {position:relative;height:var(--scene-h);overflow:hidden;}.scene.svelte-1mole33 .bg:where(.svelte-1mole33) {position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
		/* the part of the picture the game picked (HudBonus.backdropFocus): zoomed in around that point */object-position:var(--fx, 50%) var(--fy, 92%);transform:scale(var(--fz, 1.35));transform-origin:var(--fx, 50%) var(--fy, 100%);filter:saturate(1.2);}.scene.svelte-1mole33::after {content:'';position:absolute;inset:0;background:linear-gradient(180deg, color-mix(in srgb, var(--a) 30%, transparent), transparent 45%),
			linear-gradient(180deg, transparent 55%, #140b17 100%);pointer-events:none;}
	/* twinkling star sparkles round a poster's art (HudBonus.sparkles): each pops in, turns and fades on its own beat */.sparks.svelte-1mole33 {position:absolute;inset:0;z-index:2;pointer-events:none;}.sparks.svelte-1mole33 i:where(.svelte-1mole33) {position:absolute;width:var(--s);height:var(--s);translate:-50% -50%;background:radial-gradient(circle, #fff 0 22%, color-mix(in srgb, var(--spk) 70%, #fff) 45%, var(--spk));-webkit-mask:var(--star) center / contain no-repeat;mask:var(--star) center / contain no-repeat;filter:drop-shadow(0 0 5px var(--spk)) drop-shadow(0 0 2px #fff);scale:0;opacity:0;
		animation: svelte-1mole33-spark-twinkle var(--t) ease-in-out var(--d) infinite;}
	@keyframes svelte-1mole33-spark-twinkle {
		0%,
		100% {
			scale: 0;
			opacity: 0;
			rotate: 0deg;
		}
		40% {
			scale: 1;
			opacity: 1;
			rotate: 45deg;
		}
		55% {
			scale: 0.85;
			opacity: 1;
		}
		80% {
			scale: 0.2;
			opacity: 0;
			rotate: 90deg;
		}
	}.hero.svelte-1mole33 {position:absolute;
		/* centred by left + right + auto margins, not left: 50% and translate: -50% (2026-12-16, Storm Area 51 on
		   iPhone and Android: the phones dropped the translate while hero-float animates the transform, so every
		   poster's art sat half its width to the right, the AREA 51 word cut off) */left:0;right:0;margin-inline:auto;bottom:6%;
		/* --hero-k: the game can draw a poster's art bigger (HudBonus.heroScale); capped 14px short of the top so the float and tilt never clip it */height:min(calc(94% - 14px), calc(84% * var(--hero-k, 1)));max-width:min(100%, calc(86% * var(--hero-k, 1)));object-fit:contain;filter:drop-shadow(0 10px 14px rgba(0, 0, 0, 0.6)) drop-shadow(0 0 22px color-mix(in srgb, var(--a) 45%, transparent));
		animation: svelte-1mole33-hero-float 3.2s ease-in-out infinite alternate;z-index:1;}
	/* no art from the game: the HUD's bonus icon, large, in the card's colour */.hero-icon.svelte-1mole33 {display:grid;place-items:center;width:60%;color:var(--a);}
	@keyframes svelte-1mole33-hero-float {
		to {
			transform: translateY(-7px) rotate(-1.5deg);
		}
	}.info.svelte-1mole33 {position:relative;z-index:2;flex:1;display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:-22px;padding:0 18px 18px;}
	/* card titles as game lettering, not interface text: the game's own display font (theme.titleFont), a
	   two-tone fill like cel-shaded cartoon letters (cream above, the card's own colour below, split per line), a
	   dark ink outline and a short solid drop under it. The outline and drop are drop-shadow filters, so they follow
	   the letters' real shapes */.ptitle.svelte-1mole33 > span:where(.svelte-1mole33),
	.btitle.svelte-1mole33 {--ink: #1b1024;font-family:var(--hud-title-font, inherit);font-weight:var(--hud-title-weight, 900);font-synthesis:none;color:transparent;background-image:linear-gradient(
			180deg,
			#fffdf4 0 54%,
			color-mix(in srgb, var(--a, #ffd34a) 46%, #fff6dc) 54% 100%
		);background-size:100% var(--lh);background-repeat:repeat-y;-webkit-background-clip:text;background-clip:text;text-shadow:none;filter:drop-shadow(1.5px 0 0 var(--ink)) drop-shadow(-1.5px 0 0 var(--ink)) drop-shadow(0 1.5px 0 var(--ink)) drop-shadow(0 -1.5px 0 var(--ink))
			drop-shadow(0 3px 0 color-mix(in srgb, var(--a, #ffd34a) 35%, var(--ink)));}
	/* every title sits in the same two-line space, centred in it, and is sized to its card's width so its longest
	   line fits: the names line up across the row whatever their length, and so do the marks, text and prices
	   under them (a narrow card no longer breaks one name over three lines while its neighbour takes two) */.ptitle.svelte-1mole33 {--lh: 1.06em;display:grid;place-items:center;width:100%;min-height:calc(var(--lh) * 2 + 6px);margin:0;font-size:min(30px, 11cqi);line-height:1.06;letter-spacing:0.02em;text-transform:uppercase;}.ptitle.svelte-1mole33 > span:where(.svelte-1mole33) {display:block;
		/* slanted display fonts lean past their own box, and the two-tone fill is clipped to that box: room on each
		   side so the last letter and the outline are never shaved off */padding:0.08em 0.22em;box-sizing:content-box;
		/* (a three-word name always takes two lines, even on a card wide enough for one, so the row stays even) */max-width:8.6em;text-wrap:balance;}
	/* (the featured card stands taller than the row anyway: its name takes only the room it needs) */.featured.svelte-1mole33 .ptitle:where(.svelte-1mole33) {min-height:0;font-size:min(34px, 11cqi);}.pdesc.svelte-1mole33 {flex:1;margin:0;font-size:17.5px;line-height:1.32;color:rgba(255, 255, 255, 0.88);}.pprice.svelte-1mole33 {display:flex;flex-direction:column;align-items:center;gap:0;margin:2px 0 0;font-weight:900;font-variant-numeric:tabular-nums;line-height:1.1;}.pprice.svelte-1mole33 .amount:where(.svelte-1mole33) {font-size:min(34px, calc(100cqi / (var(--len, 9) * 0.62)));text-shadow:0 2px 0 rgba(0, 0, 0, 0.5);}.featured.svelte-1mole33 .pprice:where(.svelte-1mole33) .amount:where(.svelte-1mole33) {font-size:min(42px, calc(100cqi / (var(--len, 9) * 0.62)));}.poster.svelte-1mole33 {container-type:inline-size;}.pact.svelte-1mole33 {display:grid;
		/* one full-width column (auto sized it to the word, so the pill was cut down to a circle on narrow posters) */grid-template-columns:minmax(0, 1fr);justify-items:center;gap:6px;width:100%;}
	/* the pill buttons: white with dark text, a coloured lip under them */.poster.svelte-1mole33 .buy:where(.svelte-1mole33),
	.bar.svelte-1mole33 .buy:where(.svelte-1mole33) {border-radius:999px;font-weight:900;letter-spacing:0.06em;}.poster.svelte-1mole33 .buy:where(.svelte-1mole33) {width:78%;min-height:54px;font-size:21px;}.featured.svelte-1mole33 .buy:where(.svelte-1mole33) {min-height:58px;font-size:23px;}.poster.svelte-1mole33 .buy:where(.svelte-1mole33):not(.ghost):not(:disabled),
	.bar.svelte-1mole33 .buy:where(.svelte-1mole33):not(.ghost):not(:disabled) {background:linear-gradient(180deg, #ffffff, #ececf2);color:#1a1020;text-shadow:none;box-shadow:0 4px 0 color-mix(in srgb, var(--a) 70%, #000),
			0 10px 20px rgba(0, 0, 0, 0.45);transition:transform 0.12s,
			box-shadow 0.12s;}.poster.svelte-1mole33 .buy:where(.svelte-1mole33):not(.ghost):not(:disabled):hover,
	.bar.svelte-1mole33 .buy:where(.svelte-1mole33):not(.ghost):not(:disabled):hover {transform:translateY(-1px);filter:none;box-shadow:0 5px 0 color-mix(in srgb, var(--a) 70%, #000),
			0 0 22px color-mix(in srgb, var(--a) 45%, transparent),
			0 12px 22px rgba(0, 0, 0, 0.45);}.poster.svelte-1mole33 .buy:where(.svelte-1mole33):not(.ghost):not(:disabled):active,
	.bar.svelte-1mole33 .buy:where(.svelte-1mole33):not(.ghost):not(:disabled):active {transform:translateY(3px);box-shadow:0 1px 0 color-mix(in srgb, var(--a) 70%, #000),
			0 4px 10px rgba(0, 0, 0, 0.45);}.poster.svelte-1mole33 .buy.short:where(.svelte-1mole33),
	.bar.svelte-1mole33 .buy.short:where(.svelte-1mole33) {background:rgba(0, 0, 0, 0.35);color:var(--hud-danger);box-shadow:inset 0 0 0 1.5px rgba(255, 255, 255, 0.12);font-size:15px;}.poster.svelte-1mole33 .confirm:where(.svelte-1mole33),
	.bar.svelte-1mole33 .confirm:where(.svelte-1mole33) {justify-items:center;}.poster.svelte-1mole33 .confirm:where(.svelte-1mole33) .buy:where(.svelte-1mole33) {width:78%;}

	/* --- bars: slim rows under the posters for the modes you switch on --- */.bars.svelte-1mole33 {display:flex;flex-wrap:wrap;gap:14px;margin:16px 0 0;padding:0;list-style:none;}.bar.svelte-1mole33 {--a: var(--acc, var(--hud-accent));flex:1 1 300px;min-width:0;display:grid;grid-template-columns:100px minmax(0, 1fr) auto;align-items:center;gap:14px;padding:6px 14px 14px 10px;border-radius:20px;background:radial-gradient(90% 140% at 0% 50%, color-mix(in srgb, var(--a) 30%, transparent), transparent 60%),
			linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015)),
			#120b16;border:1.5px solid color-mix(in srgb, var(--a) 40%, rgba(255, 255, 255, 0.08));box-shadow:0 10px 24px rgba(0, 0, 0, 0.35);text-align:left;container-type:normal;}.bar.wide-bar.svelte-1mole33 {flex:1.9 1 520px;}.bar.active.svelte-1mole33 {border-color:var(--a);box-shadow:0 0 0 1px var(--a),
			0 0 26px color-mix(in srgb, var(--a) 40%, transparent);}.bart.svelte-1mole33 {width:100px;height:100px;margin-top:4px;display:grid;place-items:center;}.bart.svelte-1mole33 img:where(.svelte-1mole33) {width:112%;height:112%;object-fit:contain;filter:drop-shadow(0 5px 7px rgba(0, 0, 0, 0.55)) drop-shadow(0 0 12px color-mix(in srgb, var(--a) 45%, transparent));transition:transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);}.bar.svelte-1mole33:hover .bart:where(.svelte-1mole33) img:where(.svelte-1mole33) {transform:scale(1.08) rotate(-4deg);}.bmain.svelte-1mole33 {min-width:0;display:flex;flex-direction:column;gap:4px;}.bhead.svelte-1mole33 {display:flex;align-items:center;flex-wrap:wrap;column-gap:10px;row-gap:2px;}.btitle.svelte-1mole33 {--lh: 1.1em;margin:0;padding:0.08em 0.22em;font-size:23px;line-height:1.1;letter-spacing:0.03em;text-transform:uppercase;}.bar.svelte-1mole33 .bolts:where(.svelte-1mole33) i:where(.svelte-1mole33) {width:18px;height:18px;}.bdesc.svelte-1mole33 {margin:0;font-size:16px;line-height:1.35;color:rgba(255, 255, 255, 0.78);}.bside.svelte-1mole33 {display:flex;flex-direction:column;align-items:flex-end;gap:6px;}.bprice.svelte-1mole33 {display:flex;align-items:baseline;gap:6px;margin:0;font-size:28px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap;}.bprice.svelte-1mole33 .mult:where(.svelte-1mole33),
	.pprice.svelte-1mole33 .mult:where(.svelte-1mole33) {font-size:13.5px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:var(--hud-muted);}.bar.svelte-1mole33 .buy:where(.svelte-1mole33) {width:auto;min-width:170px;min-height:52px;padding:0 24px;font-size:19px;}.bar.svelte-1mole33 .buy.short:where(.svelte-1mole33) {font-size:13px;min-width:150px;}.bar.svelte-1mole33 .state:where(.svelte-1mole33),
	.poster.svelte-1mole33 .state:where(.svelte-1mole33) {margin:0;font-size:13px;}
	/* the Bonus Hunt slider inside its bar: compact, beside the level */.bar.svelte-1mole33 .slider:where(.svelte-1mole33) {
		/* fills its column, right up to the price */max-width:none;margin:4px 0 0;display:grid;grid-template-columns:52px minmax(0, 1fr);column-gap:12px;align-items:center;--r: 13px;}.bar.svelte-1mole33 .readout:where(.svelte-1mole33) {flex-direction:column;align-items:center;gap:2px;height:auto;margin:0 0 18px;}.bar.svelte-1mole33 .readout:where(.svelte-1mole33) .lvl:where(.svelte-1mole33) {font-size:27px;}.bar.svelte-1mole33 .readout:where(.svelte-1mole33) .lbl:where(.svelte-1mole33) {font-size:9.5px;}.bar.svelte-1mole33 .track:where(.svelte-1mole33) {padding-bottom:20px;}.bar.svelte-1mole33 .rail:where(.svelte-1mole33) {top:9px;height:8px;}.bar.svelte-1mole33 .slider:where(.svelte-1mole33) input:where(.svelte-1mole33) {height:26px;}.bar.svelte-1mole33 .ticks:where(.svelte-1mole33) button:where(.svelte-1mole33) {font-size:14px;}

	/* phones and narrow windows: everything stacks, posters full width with a shorter scene */
	@container hud (max-width: 759px) {.posters.svelte-1mole33 {flex-direction:column;align-items:center;gap:14px;}
		/* Bonus Hunt (the bar) comes first on phones, straight under the bet, then the posters */.fit-in.svelte-1mole33 {display:flex;flex-direction:column;}.bet.svelte-1mole33 {order:0;}.bars.svelte-1mole33 {order:1;margin-top:0;margin-bottom:14px;}.posters.svelte-1mole33 {order:2;padding-top:0;}.poster.svelte-1mole33,
		.poster.featured.svelte-1mole33 {--scene-h: 170px;margin-top:0;
			/* (its border inside the width: a 100% card plus its border was 4 px wider than the list, off centre) */box-sizing:border-box;width:100%;max-width:420px;flex:none;}.featured.svelte-1mole33 .ptitle:where(.svelte-1mole33) {font-size:min(30px, 11cqi);}.bars.svelte-1mole33 {flex-direction:column;align-items:stretch;max-width:420px;margin-inline:auto;}.bar.svelte-1mole33,
		.bar.wide-bar.svelte-1mole33 {flex:none;grid-template-columns:52px minmax(0, 1fr);}.bart.svelte-1mole33 {width:52px;height:52px;}.bside.svelte-1mole33 {grid-column:1 / -1;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between;row-gap:10px;}
		/* (2026-12-01, found on a Galaxy Flip: asking to confirm, the bar's two buttons (Confirm with its price, and
		   Cancel), each at least 170 px wide, were put beside the price and ran out past the card's right edge.
		   There they take a row of their own under the price, side by side, sharing the card's whole width) */.bar.svelte-1mole33 .confirm:where(.svelte-1mole33) {flex:1 1 100%;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);justify-items:stretch;}.bar.svelte-1mole33 .confirm:where(.svelte-1mole33) .buy:where(.svelte-1mole33) {min-width:0;width:100%;padding:0 10px;}.bar.svelte-1mole33 .buy:where(.svelte-1mole33) {max-width:100%;}
	}
	/* the narrowest phones: the Bonus Hunt slider's labels (5x 10x 20x 40x MAX) ran into each other. The big level
	   readout beside it goes (the lit label under the slider shows the level) and the slider takes its room */
	@container hud (max-width: 379px) {.bar.svelte-1mole33 .slider:where(.svelte-1mole33) {grid-template-columns:minmax(0, 1fr);}.bar.svelte-1mole33 .readout:where(.svelte-1mole33) {display:none;}.bar.svelte-1mole33 .ticks:where(.svelte-1mole33) button:where(.svelte-1mole33) {font-size:12.5px;}

	}
	@media (prefers-reduced-motion: reduce) {.hero.svelte-1mole33,
		.sparks.svelte-1mole33 i:where(.svelte-1mole33),
		.readout.svelte-1mole33 .lvl:where(.svelte-1mole33),
		.bprice.svelte-1mole33 {
			animation: none;}.slider.svelte-1mole33 {--glide: 0s;}
	}`
};
function Mf(n, e) {
  jt(e, !0), Jt(n, Df);
  const t = (E, Y = Wr, O = Wr) => {
    var X = Vv();
    const W = /* @__PURE__ */ V(() => k(Y()));
    let oe;
    var Be = h(X), Ae = h(Be);
    ui(Ae, () => O().id, (q) => {
      var re = Tv(), U = h(re);
      L((j) => N(U, j), [
        () => O().step ?? w(Y()) + 1
      ]), b(q, re);
    });
    var pe = B(Be, 2), ye = h(pe), de = B(h(ye), 2);
    At(de, 17, () => Y().steps, Bt, (q, re, U) => {
      var j = Qv();
      let te;
      T(j, "style", `--k: ${U ?? ""}`), L(() => te = Ve(j, 1, "notch svelte-1mole33", null, te, {
        lit: U <= A(W) * (Y().steps.length - 1) + 0.02
      })), b(q, j);
    });
    var le = B(de, 2);
    let ke;
    var Me = h(le), Ce = h(Me);
    {
      var ee = (q) => {
        var re = jv();
        L(() => T(re, "src", O().knob)), b(q, re);
      };
      G(Ce, (q) => {
        O().knob && q(ee);
      });
    }
    var $ = B(Ce);
    {
      var ge = (q) => {
        var re = Nv();
        T(re, "src", Gv), b(q, re);
      };
      G($, (q) => {
        O().knobMark !== !1 && q(ge);
      });
    }
    var ie = B(ye, 2);
    ie.__input = [Lv, S, Y], ie.__change = [Xv, x, Y], ie.__pointerup = [Fv, x, Y], ie.__keydown = [Kv, P, Y];
    var ze = B(ie, 2);
    At(ze, 21, () => Y().steps, Bt, (q, re, U) => {
      var j = Uv();
      T(j, "style", `--k: ${U ?? ""}`), j.__click = () => y(Y(), U);
      let te;
      var we = h(j);
      L(
        (Ie) => {
          te = Ve(j, 1, "svelte-1mole33", null, te, { on: Ie, live: A(re).active }), N(we, A(re).step ?? U + 1);
        },
        [() => U === w(Y())]
      ), b(q, j);
    }), L(
      (q) => {
        oe = Ve(X, 1, "slider svelte-1mole33", null, oe, { dragging: A(C)[Y().key] != null }), T(X, "style", `--n: ${Y().steps.length ?? ""}; --at: ${A(W) ?? ""}`), ke = Ve(le, 1, "knob svelte-1mole33", null, ke, { art: !!O().knob }), T(ie, "max", Y().steps.length - 1), UA(ie, q), T(ie, "aria-label", `${O().title ?? ""} level`), T(ie, "aria-valuetext", O().step ?? O().title);
      },
      [() => D(Y())]
    ), cs("pointercancel", ie, () => x(Y())), cs("blur", ie, () => x(Y())), b(E, X);
  }, r = (E, Y = Wr, O = Wr, X = Wr) => {
    var W = me(), oe = _(W);
    {
      var Be = (pe) => {
        var ye = Jv(), de = _(ye), le = h(de), ke = B(de, 2);
        {
          var Me = (Ce) => {
            var ee = Zv();
            ee.__click = [qv, e, O], b(Ce, ee);
          };
          G(ke, (Ce) => {
            e.adapter.deactivateBonus && Ce(Me);
          });
        }
        L(() => N(le, `Active${(Y().steps.length > 1 && O().step ? ` · ${O().step}` : "") ?? ""}`)), b(pe, ye);
      }, Ae = (pe) => {
        var ye = me(), de = _(ye);
        {
          var le = (Me) => {
            var Ce = $v(), ee = h(Ce);
            ee.__click = [Wv, Z, O];
            var $ = B(h(ee), 2), ge = h($), ie = B(ee, 2);
            ie.__click = [_v, i], L(
              (ze, q) => {
                T(Ce, "aria-label", `Confirm ${O().title ?? ""}`), T(ee, "id", `bonus-confirm-${O().id ?? ""}`), T($, "style", `--len: ${ze ?? ""}`), N(ge, q);
              },
              [
                () => e.adapter.format(M(O())).length,
                () => e.adapter.format(M(O()))
              ]
            ), b(Me, Ce);
          }, ke = (Me) => {
            var Ce = af(), ee = _(Ce);
            let $;
            ee.__click = [ef, Q, O];
            var ge = h(ee), ie = B(ee, 2);
            {
              var ze = (U) => {
                var j = tf(), te = h(j);
                L(() => N(te, `Active now: ${X().step ?? X().title ?? ""}`)), b(U, j);
              };
              G(ie, (U) => {
                X() && X() !== O() && U(ze);
              });
            }
            var q = B(ie, 2);
            {
              var re = (U) => {
                var j = rf();
                L(() => T(j, "id", `bonus-low-${O().id ?? ""}`)), b(U, j);
              };
              G(q, (U) => {
                R(O()) || U(re);
              });
            }
            L(
              (U, j, te, we) => {
                $ = Ve(ee, 1, "buy svelte-1mole33", null, $, { short: U }), ee.disabled = j, T(ee, "aria-describedby", te), N(ge, we);
              },
              [
                () => !R(O()),
                () => !e.adapter.isIdle() || !R(O()),
                () => R(O()) ? void 0 : `bonus-low-${O().id}`,
                () => R(O()) ? O().type === "activate" ? X() ? `Switch to ${O().step ?? O().title}` : "Activate" : "Buy" : "Balance too low"
              ]
            ), b(Me, Ce);
          };
          G(
            de,
            (Me) => {
              A(i) === O().id ? Me(le) : Me(ke, !1);
            },
            !0
          );
        }
        b(pe, ye);
      };
      G(oe, (pe) => {
        O().active ? pe(Be) : pe(Ae, !1);
      });
    }
    b(E, W);
  }, a = [
    { x: 14, y: 20, s: 36, d: 0, t: 2.4 },
    { x: 84, y: 16, s: 30, d: 0.7, t: 2.1 },
    { x: 90, y: 52, s: 26, d: 1.4, t: 2.6 },
    { x: 8, y: 58, s: 22, d: 1.9, t: 2.2 },
    { x: 30, y: 8, s: 20, d: 1.1, t: 2.8 },
    { x: 68, y: 6, s: 22, d: 2.3, t: 2.3 },
    { x: 22, y: 84, s: 20, d: 0.4, t: 2.5 },
    { x: 78, y: 82, s: 26, d: 1.6, t: 2 },
    { x: 50, y: 4, s: 18, d: 2.8, t: 2.6 },
    { x: 60, y: 30, s: 16, d: 0.9, t: 2.2 }
  ], s = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 0C53 37 63 47 100 50C63 53 53 63 50 100C47 63 37 53 0 50C37 47 47 37 50 0Z"/></svg>')}")`;
  let i = qe(null);
  const o = /* @__PURE__ */ V(() => e.adapter.betOptions()), l = /* @__PURE__ */ V(() => A(o).findIndex((E) => Math.abs(E - e.adapter.bet()) < 1e-9)), d = (E) => {
    const Y = A(l) < 0 ? A(o).findIndex((X) => X >= e.adapter.bet()) : A(l), O = A(o)[Math.max(0, Math.min(A(o).length - 1, Y + E))];
    O !== void 0 && e.adapter.setBet(O), ae(i, null);
  }, c = /* @__PURE__ */ V(() => {
    const E = [], Y = /* @__PURE__ */ new Map();
    for (const O of e.adapter.bonuses()) {
      if (!O.group) {
        E.push({ key: O.id, steps: [O] });
        continue;
      }
      let X = Y.get(O.group);
      X || (X = { key: `group:${O.group}`, steps: [] }, Y.set(O.group, X), E.push(X)), X.steps.push(O);
    }
    return E;
  }), v = /* @__PURE__ */ V(() => !A(c).length || !A(c).every((E) => E.steps[0].layout === "card")), f = (E) => E.steps[0].layout ?? (E.steps.length > 1 ? "bar" : "poster"), u = /* @__PURE__ */ V(() => {
    const E = A(c).filter((X) => f(X) === "poster").sort((X, W) => (X.steps[0].order ?? 0) - (W.steps[0].order ?? 0));
    let Y = E.findIndex((X) => X.steps[0].featured);
    if (Y < 0 && E.length > 2 && (Y = E.reduce((X, W, oe) => W.steps[0].costMultiplier > E[X].steps[0].costMultiplier ? oe : X, 0)), Y < 0) return E;
    const [O] = E.splice(Y, 1);
    return E.splice(Math.floor(E.length / 2), 0, O), E;
  }), g = /* @__PURE__ */ V(() => A(u).length > 99 ? A(u)[0].key : ""), p = /* @__PURE__ */ V(() => A(c).filter((E) => f(E) !== "poster"));
  let m = qe(fe({}));
  const w = (E) => Math.min(E.steps.length - 1, A(m)[E.key] ?? Math.max(0, E.steps.findIndex((Y) => Y.active))), y = (E, Y) => {
    var O, X;
    Y !== w(E) && (ae(m, fe({ ...A(m), [E.key]: Y })), ae(i, null), (X = (O = e.adapter).soundPress) == null || X.call(O));
  };
  let C = qe(fe({}));
  const D = (E) => A(C)[E.key] ?? w(E), k = (E) => D(E) / Math.max(1, E.steps.length - 1), S = (E, Y) => {
    ae(C, fe({ ...A(C), [E.key]: Y })), y(E, Math.round(Y));
  }, x = (E) => {
    A(C)[E.key] != null && ae(C, fe({ ...A(C), [E.key]: null }));
  }, P = (E, Y) => {
    const O = w(E), X = E.steps.length - 1, W = Y.key === "ArrowRight" || Y.key === "ArrowUp" || Y.key === "PageUp" ? O + 1 : Y.key === "ArrowLeft" || Y.key === "ArrowDown" || Y.key === "PageDown" ? O - 1 : Y.key === "Home" ? 0 : Y.key === "End" ? X : null;
    W !== null && (Y.preventDefault(), x(E), y(E, Math.max(0, Math.min(X, W))));
  }, M = (E) => E.costMultiplier * e.adapter.bet(), R = (E) => M(E) <= e.adapter.balance(), Q = (E, Y) => {
    var X, W;
    ae(i, fe(E.id)), (W = (X = e.adapter).soundPress) == null || W.call(X);
    const O = Y.currentTarget.closest(".card, .poster, .bar");
    O && ve.fromTo(O, { y: 0 }, {
      y: -6,
      duration: Le(0.12),
      yoyo: !0,
      repeat: 1,
      ease: "power2.out"
    }), queueMicrotask(() => {
      var oe;
      return (oe = document.getElementById(`bonus-confirm-${E.id}`)) == null ? void 0 : oe.focus();
    });
  };
  let F = qe(void 0), J = qe(void 0);
  Pt(() => {
    const E = A(F), Y = A(J);
    if (!E || !Y) return;
    const O = E.closest("section"), X = E.parentElement;
    if (!O || !X) return;
    let W = 0, oe = !1;
    const Be = ($) => Y.style.setProperty("--fit", String($));
    let Ae = 1, pe = 1 / 0, ye = "";
    const de = () => {
      W = 0;
      const $ = getComputedStyle(O), ge = getComputedStyle(X);
      if (E.clientWidth < 740) {
        Be(1), E.style.height = "";
        return;
      }
      const ie = O.offsetParent ?? document.documentElement, ze = /calc\(100% - ([\d.]+)px\)/.exec($.maxHeight), q = ze ? ie.clientHeight - parseFloat(ze[1]) : parseFloat($.maxHeight);
      if (!isFinite(q)) return;
      oe = !0, E.style.height = "";
      const re = O.offsetHeight - X.clientHeight + parseFloat(ge.paddingTop) + parseFloat(ge.paddingBottom);
      pe = q - re - 2;
      const U = Math.min(1.3, Math.max(1, E.clientWidth / 1120));
      let j = 1, te = 0.55;
      for (let we = 0; we < 6; we++) {
        Be(j);
        const Ie = Y.offsetHeight;
        Ie * j <= pe && (te = Math.max(te, j));
        const he = Math.max(0.55, Math.min(U, pe / Ie * 0.985));
        if (Math.abs(he - j) < 3e-3) break;
        j = he;
      }
      Be(te), Ae = te, E.style.height = `${Y.offsetHeight * te}px`, requestAnimationFrame(() => oe = !1);
    }, le = () => {
      oe || W || (W = requestAnimationFrame(de));
    }, ke = () => {
      const $ = `${E.clientWidth}x${document.documentElement.clientHeight}`;
      $ !== ye && (ye = $, le());
    }, Me = () => {
      if (oe || W || E.clientWidth < 740) return;
      const $ = Y.offsetHeight * Ae;
      if ($ > pe) return le();
      E.style.height = `${$}px`;
    }, Ce = new ResizeObserver(ke);
    Ce.observe(document.documentElement);
    const ee = new ResizeObserver(Me);
    return ee.observe(Y), ke(), () => {
      Ce.disconnect(), ee.disconnect(), W && cancelAnimationFrame(W);
    };
  });
  const Z = (E) => {
    e.adapter.buyBonus(E.id), ae(i, null), e.onclose();
  };
  Fr(n, {
    id: "hud-bonus",
    title: "Bonus",
    variant: "dialog",
    bare: !0,
    wide: !0,
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    children: (E, Y) => {
      var O = Cf(), X = h(O), W = h(X), oe = h(W);
      oe.__click = [of, d];
      var Be = h(oe);
      ht(Be, { name: "minus", size: 20 });
      var Ae = B(oe, 2), pe = B(h(Ae), 2), ye = h(pe), de = B(Ae, 2);
      de.__click = [lf, d];
      var le = h(de);
      ht(le, { name: "plus", size: 20 });
      var ke = B(W, 2);
      {
        var Me = (ee) => {
          var $ = wf(), ge = _($);
          At(ge, 21, () => A(u), (q) => q.key, (q, re) => {
            var U = uf();
            const j = /* @__PURE__ */ V(() => A(re).steps[w(A(re))]), te = /* @__PURE__ */ V(() => A(re).steps.find((xe) => xe.active));
            let we;
            var Ie = h(U), he = h(Ie);
            {
              var Ee = (xe) => {
                var Re = Af();
                L(() => {
                  var yt;
                  T(Re, "src", A(j).backdrop), Ar(Re, "--fx", A(j).backdropFocus ? `${A(j).backdropFocus.x}%` : void 0), Ar(Re, "--fy", A(j).backdropFocus ? `${A(j).backdropFocus.y}%` : void 0), Ar(Re, "--fz", (yt = A(j).backdropFocus) == null ? void 0 : yt.zoom);
                }), b(xe, Re);
              };
              G(he, (xe) => {
                A(j).backdrop && xe(Ee);
              });
            }
            var rt = B(he, 2);
            {
              var gt = (xe) => {
                var Re = df();
                L(() => T(Re, "src", A(j).icon)), b(xe, Re);
              }, dt = (xe) => {
                var Re = cf(), yt = h(Re);
                ht(yt, { name: "bonus", size: 96 }), b(xe, Re);
              };
              G(rt, (xe) => {
                A(j).icon ? xe(gt) : xe(dt, !1);
              });
            }
            var Oe = B(rt, 2);
            {
              var Xe = (xe) => {
                var Re = ff();
                Ar(Re, "--star", s), At(Re, 21, () => a, Bt, (yt, Wt) => {
                  var zr = vf();
                  L(() => T(zr, "style", `left: ${A(Wt).x ?? ""}%; top: ${A(Wt).y ?? ""}%; --s: ${A(Wt).s ?? ""}px; --d: ${A(Wt).d ?? ""}s; --t: ${A(Wt).t ?? ""}s`)), b(yt, zr);
                }), L(() => Ar(Re, "--spk", typeof A(j).sparkles == "string" ? A(j).sparkles : "#ffd85a")), b(xe, Re);
              };
              G(Oe, (xe) => {
                A(j).sparkles && xe(Xe);
              });
            }
            var ut = B(Ie, 2), ct = h(ut), Je = h(ct), pt = h(Je), mt = B(ct, 2);
            Fi(mt, () => A(j).volatility);
            var We = B(mt, 2), Ke = h(We), be = B(We, 2);
            {
              var Te = (xe) => {
                t(xe, () => A(re), () => A(j));
              };
              G(be, (xe) => {
                A(re).steps.length > 1 && xe(Te);
              });
            }
            var at = B(be, 2), Qe = h(at), _e = B(h(Qe), 1, !0), St = B(Qe, 2), Pe = h(St), je = B(at, 2), Ue = h(je);
            r(Ue, () => A(re), () => A(j), () => A(te)), L(
              (xe, Re) => {
                we = Ve(U, 1, "poster svelte-1mole33", null, we, {
                  featured: A(re).key === A(g),
                  active: !!A(te)
                }), Ar(U, "--acc", A(j).accent), Ar(U, "--hero-k", A(j).heroScale ?? 1), N(pt, A(j).title), N(Ke, A(j).description), T(at, "style", `--len: ${xe ?? ""}`), N(_e, Re), N(Pe, `${A(j).costMultiplier ?? ""}× bet`);
              },
              [
                () => e.adapter.format(M(A(j))).length,
                () => e.adapter.format(M(A(j)))
              ]
            ), b(q, U);
          });
          var ie = B(ge, 2);
          {
            var ze = (q) => {
              var re = mf();
              At(re, 21, () => A(p), (U) => U.key, (U, j) => {
                var te = gf();
                const we = /* @__PURE__ */ V(() => A(j).steps[w(A(j))]), Ie = /* @__PURE__ */ V(() => A(j).steps.find((Qe) => Qe.active));
                let he;
                var Ee = h(te), rt = h(Ee);
                {
                  var gt = (Qe) => {
                    var _e = pf();
                    L(() => T(_e, "src", A(we).icon)), b(Qe, _e);
                  }, dt = (Qe) => {
                    ht(Qe, { name: "bonus", size: 36 });
                  };
                  G(rt, (Qe) => {
                    A(we).icon ? Qe(gt) : Qe(dt, !1);
                  });
                }
                var Oe = B(Ee, 2), Xe = h(Oe), ut = h(Xe), ct = h(ut), Je = B(ut, 2);
                Fi(Je, () => A(we).volatility);
                var pt = B(Xe, 2), mt = h(pt), We = B(pt, 2);
                {
                  var Ke = (Qe) => {
                    t(Qe, () => A(j), () => A(we));
                  };
                  G(We, (Qe) => {
                    A(j).steps.length > 1 && Qe(Ke);
                  });
                }
                var be = B(Oe, 2), Te = h(be);
                ui(Te, () => A(we).id, (Qe) => {
                  var _e = hf(), St = B(h(_e), 1, !0), Pe = B(St), je = h(Pe);
                  L(
                    (Ue) => {
                      N(St, Ue), N(je, `${A(we).costMultiplier ?? ""}× bet`);
                    },
                    [
                      () => e.adapter.format(M(A(we)))
                    ]
                  ), b(Qe, _e);
                });
                var at = B(Te, 2);
                r(at, () => A(j), () => A(we), () => A(Ie)), L(() => {
                  he = Ve(te, 1, "bar svelte-1mole33", null, he, {
                    "wide-bar": A(j).steps.length > 1,
                    active: !!A(Ie)
                  }), Ar(te, "--acc", A(we).accent), N(ct, A(we).title), N(mt, A(we).description);
                }), b(U, te);
              }), b(q, re);
            };
            G(ie, (q) => {
              A(p).length && q(ze);
            });
          }
          b(ee, $);
        }, Ce = (ee) => {
          var $ = Bf();
          At($, 21, () => A(c), (ge) => ge.key, (ge, ie) => {
            var ze = kf();
            const q = /* @__PURE__ */ V(() => A(ie).steps[w(A(ie))]), re = /* @__PURE__ */ V(() => A(ie).steps.find((be) => be.active));
            let U;
            var j = h(ze), te = h(j);
            {
              var we = (be) => {
                var Te = bf();
                L(() => T(Te, "src", A(q).icon)), b(be, Te);
              }, Ie = (be) => {
                ht(be, { name: "bonus", size: 44 });
              };
              G(te, (be) => {
                A(q).icon ? be(we) : be(Ie, !1);
              });
            }
            var he = B(j, 2), Ee = h(he), rt = B(he, 2), gt = h(rt), dt = B(rt, 2);
            {
              var Oe = (be) => {
                t(be, () => A(ie), () => A(q));
              };
              G(dt, (be) => {
                A(ie).steps.length > 1 && be(Oe);
              });
            }
            var Xe = B(dt, 2);
            {
              var ut = (be) => {
                var Te = yf(), at = h(Te), Qe = h(at), _e = B(at, 4);
                At(_e, 20, () => [1, 2, 3, 4, 5], Bt, (St, Pe) => {
                  var je = xf();
                  let Ue;
                  L(() => Ue = Ve(je, 1, "svelte-1mole33", null, Ue, { on: Pe <= A(q).volatility })), b(St, je);
                }), L(() => N(Qe, `Volatility ${A(q).volatility ?? ""} of 5`)), b(be, Te);
              };
              G(Xe, (be) => {
                A(q).volatility && be(ut);
              });
            }
            var ct = B(Xe, 2), Je = h(ct), pt = h(Je), mt = B(Je, 2), We = B(h(mt), 1, !0), Ke = B(ct, 2);
            r(Ke, () => A(ie), () => A(q), () => A(re)), L(
              (be, Te) => {
                U = Ve(ze, 1, "card svelte-1mole33", null, U, {
                  active: !!A(re),
                  "has-art": !!A(q).icon
                }), Ar(ze, "--acc", A(q).accent), N(Ee, A(q).title), N(gt, A(q).description), T(ct, "style", `--len: ${be ?? ""}`), N(pt, `${A(q).costMultiplier ?? ""}× bet`), N(We, Te);
              },
              [
                () => e.adapter.format(M(A(q))).length,
                () => e.adapter.format(M(A(q)))
              ]
            ), b(ge, ze);
          }), b(ee, $);
        };
        G(ke, (ee) => {
          A(v) ? ee(Me) : ee(Ce, !1);
        });
      }
      vt(X, (ee) => ae(J, ee), () => A(J)), vt(O, (ee) => ae(F, ee), () => A(F)), L(
        (ee, $, ge) => {
          oe.disabled = ee, N(ye, $), de.disabled = ge;
        },
        [
          () => !e.adapter.isIdle() || A(l) <= 0,
          () => e.adapter.format(e.adapter.bet()),
          () => !e.adapter.isIdle() || A(l) >= A(o).length - 1
        ]
      ), b(E, O);
    },
    $$slots: { default: !0 }
  }), Nt();
}
ar([
  "input",
  "change",
  "pointerup",
  "keydown",
  "click"
]);
var zf = /* @__PURE__ */ H('<span class="svelte-1gyi8g6"><b class="svelte-1gyi8g6">RTP</b> </span>'), Pf = /* @__PURE__ */ H('<span class="svelte-1gyi8g6"><b class="svelte-1gyi8g6">Max win</b> </span>'), Ef = (n, e, t) => ae(e, fe(A(t).id)), Rf = /* @__PURE__ */ H('<button type="button" role="tab" aria-controls="info-panel" class="svelte-1gyi8g6"> </button>'), Sf = /* @__PURE__ */ H('<div class="tabs svelte-1gyi8g6" role="tablist" aria-label="Game info sections" data-stagger=""></div>'), If = /* @__PURE__ */ H("<h3> </h3>"), Of = /* @__PURE__ */ H('<p class="svelte-1gyi8g6"> </p>'), Hf = /* @__PURE__ */ H("<li> </li>"), Yf = /* @__PURE__ */ H("<ul></ul>"), Gf = /* @__PURE__ */ H('<figcaption class="svelte-1gyi8g6"> </figcaption>'), Tf = /* @__PURE__ */ H('<figure><img class="img svelte-1gyi8g6" loading="lazy"> <!></figure>'), Qf = /* @__PURE__ */ H('<li class="svelte-1gyi8g6"><span class="g-pic svelte-1gyi8g6"><img alt="" loading="lazy" class="svelte-1gyi8g6"></span> <span class="g-body svelte-1gyi8g6"><b class="svelte-1gyi8g6"> </b> <span> </span></span></li>'), jf = /* @__PURE__ */ H('<ul class="guide svelte-1gyi8g6"></ul>'), Nf = /* @__PURE__ */ H('<span> </span> <span class="dash svelte-1gyi8g6">to</span> <span> </span>', 1), Lf = /* @__PURE__ */ H("<span> </span>"), Xf = /* @__PURE__ */ H('<div class="tile svelte-1gyi8g6"><img alt="" class="svelte-1gyi8g6"> <span class="tname svelte-1gyi8g6"> </span> <span class="tval svelte-1gyi8g6"><!></span></div>'), Ff = /* @__PURE__ */ H('<p class="note svelte-1gyi8g6"> </p>'), Kf = /* @__PURE__ */ H('<li class="sym gallery svelte-1gyi8g6"><h4 class="svelte-1gyi8g6"> </h4> <div class="tiles svelte-1gyi8g6"></div> <!></li>'), Uf = /* @__PURE__ */ H('<img alt="" class="svelte-1gyi8g6">'), Vf = /* @__PURE__ */ H("<span> </span>"), qf = /* @__PURE__ */ H('<tr><th scope="row" class="svelte-1gyi8g6"> </th><td class="svelte-1gyi8g6"> </td></tr>'), Zf = /* @__PURE__ */ H('<p class="note svelte-1gyi8g6"> </p>'), Jf = /* @__PURE__ */ H('<li class="sym svelte-1gyi8g6"><div class="sym-art svelte-1gyi8g6"><!></div> <div class="sym-body svelte-1gyi8g6"><h4 class="svelte-1gyi8g6"> </h4> <table class="svelte-1gyi8g6"><caption class="sr svelte-1gyi8g6"> </caption><tbody></tbody></table> <!></div></li>'), Wf = /* @__PURE__ */ H('<ul class="pays svelte-1gyi8g6"></ul>'), _f = /* @__PURE__ */ H('<p class="version svelte-1gyi8g6"> </p>'), $f = /* @__PURE__ */ H('<div class="facts svelte-1gyi8g6" data-stagger=""><!> <!> <span class="svelte-1gyi8g6"><b class="svelte-1gyi8g6">Bet</b> </span></div> <!> <div id="info-panel" class="content svelte-1gyi8g6" role="tabpanel"><!> <!></div>', 1);
const eu = {
  hash: "svelte-1gyi8g6",
  code: `.facts.svelte-1gyi8g6 {display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px;}.facts.svelte-1gyi8g6 span:where(.svelte-1gyi8g6) {padding:0 14px 0 0;margin-right:4px;border-right:1px solid var(--hud-line);font-size:13px;font-variant-numeric:tabular-nums;}.facts.svelte-1gyi8g6 b:where(.svelte-1gyi8g6) {color:var(--hud-accent);font-size:11px;letter-spacing:0.08em;margin-right:4px;text-transform:uppercase;}.tabs.svelte-1gyi8g6 {display:flex;gap:0;margin-bottom:16px;border-bottom:2px solid var(--hud-line);overflow-x:auto;scrollbar-width:none;}.tabs.svelte-1gyi8g6 button:where(.svelte-1gyi8g6) {flex:none;height:40px;padding:0 18px;margin-bottom:-2px;border:0;border-bottom:3px solid transparent;border-radius:0;background:none;color:var(--hud-muted);font:inherit;font-size:13px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer;}.tabs.svelte-1gyi8g6 button[aria-selected='true']:where(.svelte-1gyi8g6) {border-bottom-color:var(--hud-accent);color:var(--hud-accent);}.content.svelte-1gyi8g6 {line-height:1.55;font-size:14px;color:rgba(255, 255, 255, 0.86);}.content.svelte-1gyi8g6 h3:where(.svelte-1gyi8g6) {margin:18px 0 6px;font-size:14px;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;color:var(--hud-accent);}.content.svelte-1gyi8g6 h3.major:where(.svelte-1gyi8g6) {margin:30px 0 10px;padding-top:18px;border-top:2px solid var(--hud-line);font-size:18px;color:#fff;}.content.svelte-1gyi8g6 h3:where(.svelte-1gyi8g6):first-child {margin-top:0;padding-top:0;border-top:0;}.content.svelte-1gyi8g6 p:where(.svelte-1gyi8g6) {margin:0 0 10px;}
	/* a screenshot or picture, framed, with its caption under it */.fig.svelte-1gyi8g6 {margin:12px auto 16px;max-width:min(100%, 480px);}.img.svelte-1gyi8g6 {display:block;width:100%;height:auto;margin:0 auto;border-radius:12px;border:1px solid rgba(255, 222, 160, 0.18);box-shadow:0 8px 22px rgba(0, 0, 0, 0.45);}
	/* a wide picture (a whole control bar, a menu) uses the panel's full width */.fig.wide.svelte-1gyi8g6 {max-width:100%;}.fig.svelte-1gyi8g6 figcaption:where(.svelte-1gyi8g6) {margin-top:6px;font-size:12px;line-height:1.4;color:var(--hud-muted);text-align:center;}
	/* a picture guide: the control or symbol on the left, its name and job beside it */.guide.svelte-1gyi8g6 {margin:6px 0 14px;padding:0;list-style:none;display:grid;gap:0;}.guide.svelte-1gyi8g6 li:where(.svelte-1gyi8g6) {display:flex;align-items:center;gap:14px;padding:10px 4px;border-bottom:1px solid var(--hud-line);}.g-pic.svelte-1gyi8g6 {flex:none;width:132px;display:flex;justify-content:center;}.g-pic.svelte-1gyi8g6 img:where(.svelte-1gyi8g6) {display:block;max-width:132px;max-height:96px;object-fit:contain;border-radius:6px;}
	/* phones: smaller pictures so the words beside them keep a readable width */
	@media (max-width: 560px) {.g-pic.svelte-1gyi8g6 {width:92px;}.g-pic.svelte-1gyi8g6 img:where(.svelte-1gyi8g6) {max-width:92px;max-height:80px;}.guide.svelte-1gyi8g6 li:where(.svelte-1gyi8g6) {gap:10px;}
	}.g-body.svelte-1gyi8g6 {display:flex;flex-direction:column;gap:2px;font-size:13px;line-height:1.45;}.g-body.svelte-1gyi8g6 b:where(.svelte-1gyi8g6) {font-size:12px;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;color:var(--hud-accent);}.pays.svelte-1gyi8g6 {display:grid;grid-template-columns:repeat(auto-fill, minmax(220px, 1fr));gap:12px;margin:0;padding:0;list-style:none;}.sym.svelte-1gyi8g6 {display:flex;gap:12px;padding:12px;border-radius:14px;background:rgba(255, 255, 255, 0.05);border:1px solid var(--hud-line);}.sym-art.svelte-1gyi8g6 {display:grid;place-items:center;width:64px;height:64px;flex:none;border-radius:12px;background:rgba(0, 0, 0, 0.3);font-weight:900;color:var(--hud-accent);}.sym-art.svelte-1gyi8g6 img:where(.svelte-1gyi8g6) {max-width:100%;max-height:100%;}.sym-body.svelte-1gyi8g6 {min-width:0;flex:1;}.sym.svelte-1gyi8g6 h4:where(.svelte-1gyi8g6) {margin:0 0 4px;font-size:13px;font-weight:900;letter-spacing:0.04em;text-transform:uppercase;}.sym.svelte-1gyi8g6 table:where(.svelte-1gyi8g6) {width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;}.sym.svelte-1gyi8g6 th:where(.svelte-1gyi8g6) {text-align:left;font-weight:700;color:var(--hud-muted);padding:1px 0;}.sym.svelte-1gyi8g6 td:where(.svelte-1gyi8g6) {text-align:right;font-weight:800;white-space:nowrap;}
	/* a gallery card (e.g. the game's coins): the panel's full width, one tile per member */.sym.gallery.svelte-1gyi8g6 {grid-column:1 / -1;flex-direction:column;gap:10px;}
	/* as many tiles to a row as fit, the last row centred (never one tile stranded on its own at the left) */.tiles.svelte-1gyi8g6 {display:flex;flex-wrap:wrap;justify-content:center;gap:8px;}.tile.svelte-1gyi8g6 {flex:1 1 96px;max-width:180px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 8px 10px;border-radius:12px;background:radial-gradient(circle at 50% 28%, color-mix(in srgb, var(--tile) 22%, transparent), transparent 62%),
			rgba(0, 0, 0, 0.28);border:1px solid color-mix(in srgb, var(--tile) 30%, var(--hud-line));text-align:center;}.tile.svelte-1gyi8g6 img:where(.svelte-1gyi8g6) {width:54px;height:54px;object-fit:contain;filter:drop-shadow(0 4px 6px rgba(0, 0, 0, 0.45));margin-bottom:2px;}.tname.svelte-1gyi8g6 {font-size:11px;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;color:var(--tile);}.tval.svelte-1gyi8g6 {display:flex;flex-direction:column;align-items:center;font-size:13px;font-weight:800;line-height:1.25;font-variant-numeric:tabular-nums;white-space:nowrap;}.tval.svelte-1gyi8g6 .dash:where(.svelte-1gyi8g6) {font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--hud-muted);}.sym.gallery.svelte-1gyi8g6 .note:where(.svelte-1gyi8g6) {margin:0 !important;text-align:center;}.note.svelte-1gyi8g6 {margin:4px 0 0 !important;font-size:12px;color:var(--hud-muted);}.version.svelte-1gyi8g6 {margin-top:18px !important;font-size:12px;color:var(--hud-muted);}.sr.svelte-1gyi8g6 {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}`
};
function tu(n, e) {
  var l;
  jt(e, !0), Jt(n, eu);
  let t = qe(fe(((l = e.info.sections[0]) == null ? void 0 : l.id) ?? ""));
  const r = /* @__PURE__ */ V(() => e.info.sections.find((d) => d.id === A(t)) ?? e.info.sections[0]);
  let a;
  const s = (d, c) => {
    const v = { ArrowRight: 1, ArrowLeft: -1 }[d.key];
    if (!v) return;
    d.preventDefault();
    const f = e.info.sections[(c + v + e.info.sections.length) % e.info.sections.length];
    ae(t, fe(f.id)), queueMicrotask(() => {
      var u;
      return (u = document.getElementById(`info-tab-${f.id}`)) == null ? void 0 : u.focus();
    });
  };
  Pt(() => {
    var d;
    A(t), (d = a == null ? void 0 : a.scrollTo) == null || d.call(a, { top: 0 });
  });
  const i = 5, o = (d) => {
    const c = d.pays;
    if (c.length <= i) return c;
    const v = /* @__PURE__ */ new Set();
    for (let f = 0; f < i; f++) v.add(Math.round(f * (c.length - 1) / (i - 1)));
    return c.filter((f, u) => v.has(u));
  };
  Fr(n, {
    id: "hud-info",
    get title() {
      return `Game info · ${e.info.title ?? ""}`;
    },
    variant: "dialog",
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    children: (d, c) => {
      var v = $f(), f = _(v), u = h(f);
      {
        var g = (M) => {
          var R = zf(), Q = B(h(R));
          L(() => N(Q, ` ${e.info.rtp ?? ""}`)), b(M, R);
        };
        G(u, (M) => {
          e.info.rtp && M(g);
        });
      }
      var p = B(u, 2);
      {
        var m = (M) => {
          var R = Pf(), Q = B(h(R));
          L(() => N(Q, ` ${e.info.maxWin ?? ""}`)), b(M, R);
        };
        G(p, (M) => {
          e.info.maxWin && M(m);
        });
      }
      var w = B(p, 2), y = B(h(w)), C = B(f, 2);
      {
        var D = (M) => {
          var R = Sf();
          At(R, 21, () => e.info.sections, Bt, (Q, F, J) => {
            var Z = Rf();
            Z.__click = [Ef, t, F], Z.__keydown = (Y) => s(Y, J);
            var E = h(Z);
            L(() => {
              T(Z, "id", `info-tab-${A(F).id ?? ""}`), T(Z, "aria-selected", A(F).id === A(t)), T(Z, "tabindex", A(F).id === A(t) ? 0 : -1), N(E, A(F).label);
            }), b(Q, Z);
          }), b(M, R);
        };
        G(C, (M) => {
          e.info.sections.length > 1 && M(D);
        });
      }
      var k = B(C, 2), S = h(k);
      At(S, 17, () => {
        var M;
        return ((M = A(r)) == null ? void 0 : M.blocks) ?? [];
      }, Bt, (M, R) => {
        var Q = me(), F = _(Q);
        {
          var J = (E) => {
            var Y = If();
            let O;
            var X = h(Y);
            L(() => {
              O = Ve(Y, 1, "svelte-1gyi8g6", null, O, { major: A(R).major }), N(X, A(R).text);
            }), b(E, Y);
          }, Z = (E) => {
            var Y = me(), O = _(Y);
            {
              var X = (oe) => {
                var Be = Of(), Ae = h(Be);
                L(() => N(Ae, A(R).text)), b(oe, Be);
              }, W = (oe) => {
                var Be = me(), Ae = _(Be);
                {
                  var pe = (de) => {
                    var le = Yf();
                    At(le, 21, () => A(R).items, Bt, (ke, Me) => {
                      var Ce = Hf(), ee = h(Ce);
                      L(() => N(ee, A(Me))), b(ke, Ce);
                    }), b(de, le);
                  }, ye = (de) => {
                    var le = me(), ke = _(le);
                    {
                      var Me = (ee) => {
                        var $ = Tf();
                        let ge;
                        var ie = h($), ze = B(ie, 2);
                        {
                          var q = (re) => {
                            var U = Gf(), j = h(U);
                            L(() => N(j, A(R).caption)), b(re, U);
                          };
                          G(ze, (re) => {
                            A(R).caption && re(q);
                          });
                        }
                        L(
                          (re) => {
                            ge = Ve($, 1, "fig svelte-1gyi8g6", null, ge, { wide: A(R).wide }), T(ie, "src", re), T(ie, "alt", A(R).alt);
                          },
                          [
                            () => {
                              var re, U;
                              return (U = (re = e.adapter).social) != null && U.call(re) && A(R).socialSrc ? A(R).socialSrc : A(R).src;
                            }
                          ]
                        ), b(ee, $);
                      }, Ce = (ee) => {
                        var $ = me(), ge = _($);
                        {
                          var ie = (q) => {
                            var re = jf();
                            At(re, 21, () => A(R).items, Bt, (U, j) => {
                              var te = Qf(), we = h(te), Ie = h(we), he = B(we, 2), Ee = h(he), rt = h(Ee), gt = B(Ee, 2), dt = h(gt);
                              L(
                                (Oe) => {
                                  T(Ie, "src", Oe), N(rt, A(j).title), N(dt, A(j).text);
                                },
                                [
                                  () => {
                                    var Oe, Xe;
                                    return (Xe = (Oe = e.adapter).social) != null && Xe.call(Oe) && A(j).socialSrc ? A(j).socialSrc : A(j).src;
                                  }
                                ]
                              ), b(U, te);
                            }), b(q, re);
                          }, ze = (q) => {
                            var re = me(), U = _(re);
                            {
                              var j = (te) => {
                                var we = Wf();
                                At(we, 21, () => A(R).symbols, Bt, (Ie, he) => {
                                  var Ee = me(), rt = _(Ee);
                                  {
                                    var gt = (Oe) => {
                                      var Xe = Kf(), ut = h(Xe), ct = h(ut), Je = B(ut, 2);
                                      At(Je, 21, () => A(he).gallery, Bt, (We, Ke) => {
                                        var be = Xf(), Te = h(be), at = B(Te, 2), Qe = h(at), _e = B(at, 2), St = h(_e);
                                        {
                                          var Pe = (Ue) => {
                                            var xe = Nf(), Re = _(xe), yt = h(Re), Wt = B(Re, 4), zr = h(Wt);
                                            L(
                                              (jn, Ja) => {
                                                N(yt, jn), N(zr, Ja);
                                              },
                                              [
                                                () => e.adapter.format(A(Ke).pays * e.adapter.bet()),
                                                () => e.adapter.format(A(Ke).upTo * e.adapter.bet())
                                              ]
                                            ), b(Ue, xe);
                                          }, je = (Ue) => {
                                            var xe = Lf(), Re = h(xe);
                                            L((yt) => N(Re, yt), [
                                              () => e.adapter.format(A(Ke).pays * e.adapter.bet())
                                            ]), b(Ue, xe);
                                          };
                                          G(St, (Ue) => {
                                            A(Ke).upTo !== void 0 && A(Ke).upTo !== A(Ke).pays ? Ue(Pe) : Ue(je, !1);
                                          });
                                        }
                                        L(() => {
                                          Ar(be, "--tile", A(Ke).color ?? "var(--hud-accent)"), T(Te, "src", A(Ke).image), N(Qe, A(Ke).name);
                                        }), b(We, be);
                                      });
                                      var pt = B(Je, 2);
                                      {
                                        var mt = (We) => {
                                          var Ke = Ff(), be = h(Ke);
                                          L(() => N(be, A(he).note)), b(We, Ke);
                                        };
                                        G(pt, (We) => {
                                          A(he).note && We(mt);
                                        });
                                      }
                                      L(() => N(ct, A(he).name)), b(Oe, Xe);
                                    }, dt = (Oe) => {
                                      var Xe = Jf(), ut = h(Xe), ct = h(ut);
                                      {
                                        var Je = (Pe) => {
                                          var je = Uf();
                                          L(() => T(je, "src", A(he).image)), b(Pe, je);
                                        }, pt = (Pe) => {
                                          var je = Vf(), Ue = h(je);
                                          L((xe) => N(Ue, xe), [() => A(he).name.slice(0, 2)]), b(Pe, je);
                                        };
                                        G(ct, (Pe) => {
                                          A(he).image ? Pe(Je) : Pe(pt, !1);
                                        });
                                      }
                                      var mt = B(ut, 2), We = h(mt), Ke = h(We), be = B(We, 2), Te = h(be), at = h(Te), Qe = B(Te);
                                      At(Qe, 21, () => o(A(he)), Bt, (Pe, je) => {
                                        var Ue = qf(), xe = h(Ue), Re = h(xe), yt = B(xe), Wt = h(yt);
                                        L(
                                          (zr) => {
                                            N(Re, A(je).count), N(Wt, zr);
                                          },
                                          [
                                            () => e.adapter.format(A(je).pays * e.adapter.bet())
                                          ]
                                        ), b(Pe, Ue);
                                      });
                                      var _e = B(be, 2);
                                      {
                                        var St = (Pe) => {
                                          var je = Zf(), Ue = h(je);
                                          L(() => N(Ue, A(he).note)), b(Pe, je);
                                        };
                                        G(_e, (Pe) => {
                                          A(he).note && Pe(St);
                                        });
                                      }
                                      L(
                                        (Pe) => {
                                          N(Ke, A(he).name), N(at, `${A(he).name ?? ""} pays at ${Pe ?? ""} bet`);
                                        },
                                        [
                                          () => e.adapter.format(e.adapter.bet())
                                        ]
                                      ), b(Oe, Xe);
                                    };
                                    G(rt, (Oe) => {
                                      A(he).gallery ? Oe(gt) : Oe(dt, !1);
                                    });
                                  }
                                  b(Ie, Ee);
                                }), b(te, we);
                              };
                              G(
                                U,
                                (te) => {
                                  A(R).type === "paytable" && te(j);
                                },
                                !0
                              );
                            }
                            b(q, re);
                          };
                          G(
                            ge,
                            (q) => {
                              A(R).type === "guide" ? q(ie) : q(ze, !1);
                            },
                            !0
                          );
                        }
                        b(ee, $);
                      };
                      G(
                        ke,
                        (ee) => {
                          A(R).type === "image" ? ee(Me) : ee(Ce, !1);
                        },
                        !0
                      );
                    }
                    b(de, le);
                  };
                  G(
                    Ae,
                    (de) => {
                      A(R).type === "list" ? de(pe) : de(ye, !1);
                    },
                    !0
                  );
                }
                b(oe, Be);
              };
              G(
                O,
                (oe) => {
                  A(R).type === "text" ? oe(X) : oe(W, !1);
                },
                !0
              );
            }
            b(E, Y);
          };
          G(F, (E) => {
            A(R).type === "heading" ? E(J) : E(Z, !1);
          });
        }
        b(M, Q);
      });
      var x = B(S, 2);
      {
        var P = (M) => {
          var R = _f(), Q = h(R);
          L(() => N(Q, `Version ${e.info.version ?? ""}`)), b(M, R);
        };
        G(x, (M) => {
          e.info.version && M(P);
        });
      }
      vt(k, (M) => a = M, () => a), L(
        (M) => {
          var R;
          N(y, ` ${M ?? ""}`), T(k, "aria-labelledby", `info-tab-${((R = A(r)) == null ? void 0 : R.id) ?? ""}`);
        },
        [
          () => e.adapter.format(e.adapter.bet())
        ]
      ), b(d, v);
    },
    $$slots: { default: !0 }
  }), Nt();
}
ar(["click", "keydown"]);
var ru = (n, e, t) => ae(e, fe(A(t).id)), au = /* @__PURE__ */ H('<button type="button" role="tab" aria-controls="hist-panel" class="svelte-palppm"> </button>'), nu = /* @__PURE__ */ H('<p class="empty svelte-palppm"> </p>'), su = /* @__PURE__ */ H('<th scope="col" class="act svelte-palppm"><span class="sr svelte-palppm">Replay</span></th>'), iu = (n, e, t) => e(A(t)), ou = /* @__PURE__ */ H('<button type="button" class="watch svelte-palppm"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor"></path></svg></button>'), lu = /* @__PURE__ */ H('<td class="act svelte-palppm"><!></td>'), Au = /* @__PURE__ */ H('<tr><td class="svelte-palppm"> </td><td class="mode svelte-palppm"> </td><td class="num svelte-palppm"> </td><td class="num strong svelte-palppm"> </td><td class="num svelte-palppm"> </td><!></tr>'), du = /* @__PURE__ */ H('<table class="table svelte-palppm"><caption class="cap svelte-palppm"> </caption><thead><tr><th scope="col" class="svelte-palppm">Time</th><th scope="col" class="svelte-palppm">Mode</th><th scope="col" class="num svelte-palppm">Bet</th><th scope="col" class="num svelte-palppm">Win</th><th scope="col" class="num svelte-palppm">×</th><!></tr></thead><tbody></tbody></table>'), cu = /* @__PURE__ */ H('<div class="tabs svelte-palppm" role="tablist" aria-label="History views" data-stagger=""></div> <div id="hist-panel" role="tabpanel"><!></div>', 1);
const vu = {
  hash: "svelte-palppm",
  code: `.tabs.svelte-palppm {display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:14px;padding:4px;border-radius:14px;background:rgba(255, 255, 255, 0.05);}.tabs.svelte-palppm button:where(.svelte-palppm) {height:40px;border:0;border-radius:10px;background:none;color:var(--hud-muted);font:inherit;font-size:13px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer;}.tabs.svelte-palppm button[aria-selected='true']:where(.svelte-palppm) {background:var(--hud-accent);color:var(--hud-accent-ink);}.table.svelte-palppm {width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;}.cap.svelte-palppm {caption-side:top;text-align:left;padding-bottom:8px;font-size:12px;color:var(--hud-muted);}th.svelte-palppm {position:sticky;top:-16px;padding:8px 10px;background:var(--hud-raised);text-align:left;font-size:11px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:var(--hud-muted);}td.svelte-palppm {padding:10px;border-top:1px solid var(--hud-line);white-space:nowrap;}.num.svelte-palppm {text-align:right;}.strong.svelte-palppm {font-weight:800;}tr.win.svelte-palppm .strong:where(.svelte-palppm) {color:var(--hud-success);}.mode.svelte-palppm {max-width:160px;overflow:hidden;text-overflow:ellipsis;color:var(--hud-muted);}.act.svelte-palppm {width:1%;padding-left:4px;padding-right:4px;text-align:right;}.watch.svelte-palppm {display:inline-grid;place-items:center;width:30px;height:30px;border:0;border-radius:50%;background:rgba(255, 255, 255, 0.08);color:var(--hud-accent);cursor:pointer;}.watch.svelte-palppm:hover:not(:disabled) {background:var(--hud-accent);color:var(--hud-accent-ink);}.watch.svelte-palppm:disabled {opacity:0.4;cursor:default;}.sr.svelte-palppm {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}.empty.svelte-palppm {margin:40px 0;text-align:center;color:var(--hud-muted);}
	@container hud (max-width: 599px) {th.svelte-palppm:nth-child(2),
		td.svelte-palppm:nth-child(2) {display:none;}td.svelte-palppm,
		th.svelte-palppm {padding:8px 6px;}
	}`
};
function fu(n, e) {
  jt(e, !0), Jt(n, vu);
  let t = qe("recent");
  const r = /* @__PURE__ */ V(() => {
    const d = [...e.adapter.history()];
    return A(t) === "recent" ? d.sort((c, v) => v.time - c.time) : d.filter((c) => c.win > 0).sort((c, v) => v.win - c.win);
  }), a = (d) => new Date(d).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }), s = (d) => d.bet > 0 ? d.win / d.bet : 0, i = /* @__PURE__ */ V(() => !!e.adapter.replayRound && e.adapter.isIdle() && e.adapter.autoplayRemaining() === 0), o = (d) => {
    var c, v;
    !A(i) || !d.replayable || ((v = (c = e.adapter).soundPress) == null || v.call(c), e.onclose(), e.adapter.replayRound(d.id));
  }, l = [
    { id: "recent", label: "Recent rounds" },
    { id: "biggest", label: "Biggest wins" }
  ];
  Fr(n, {
    id: "hud-history",
    title: "History",
    variant: "dialog",
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    children: (d, c) => {
      var v = cu(), f = _(v);
      At(f, 21, () => l, Bt, (w, y, C) => {
        var D = au();
        D.__click = [ru, t, y], D.__keydown = (S) => {
          (S.key === "ArrowRight" || S.key === "ArrowLeft") && (S.preventDefault(), ae(t, fe(l[(C + 1) % 2].id)), queueMicrotask(() => {
            var x;
            return (x = document.getElementById(`hist-tab-${A(t)}`)) == null ? void 0 : x.focus();
          }));
        };
        var k = h(D);
        L(() => {
          T(D, "id", `hist-tab-${A(y).id ?? ""}`), T(D, "aria-selected", A(t) === A(y).id), T(D, "tabindex", A(t) === A(y).id ? 0 : -1), N(k, A(y).label);
        }), b(w, D);
      });
      var u = B(f, 2), g = h(u);
      {
        var p = (w) => {
          var y = nu(), C = h(y);
          L(() => N(C, A(t) === "recent" ? "No rounds played yet this session." : "No wins yet this session.")), b(w, y);
        }, m = (w) => {
          var y = du(), C = h(y), D = h(C), k = B(C), S = h(k), x = B(h(S), 5);
          {
            var P = (R) => {
              var Q = su();
              b(R, Q);
            };
            G(x, (R) => {
              e.adapter.replayRound && R(P);
            });
          }
          var M = B(k);
          At(M, 21, () => A(r), (R) => R.id, (R, Q) => {
            var F = Au();
            let J;
            var Z = h(F), E = h(Z), Y = B(Z), O = h(Y), X = B(Y), W = h(X), oe = B(X), Be = h(oe), Ae = B(oe), pe = h(Ae), ye = B(Ae);
            {
              var de = (le) => {
                var ke = lu(), Me = h(ke);
                {
                  var Ce = (ee) => {
                    var $ = ou();
                    $.__click = [iu, o, Q], L(
                      (ge) => {
                        $.disabled = !A(i), T($, "aria-label", `Replay the ${A(Q).mode ?? ""} round from ${ge ?? ""}`), T($, "title", A(i) ? "Replay this round" : "Available when the reels stop");
                      },
                      [() => a(A(Q).time)]
                    ), b(ee, $);
                  };
                  G(Me, (ee) => {
                    A(Q).replayable && ee(Ce);
                  });
                }
                b(le, ke);
              };
              G(ye, (le) => {
                e.adapter.replayRound && le(de);
              });
            }
            L(
              (le, ke, Me, Ce) => {
                J = Ve(F, 1, "svelte-palppm", null, J, { win: A(Q).win > 0 }), N(E, le), N(O, A(Q).mode), N(W, ke), N(Be, Me), N(pe, `${Ce ?? ""}×`);
              },
              [
                () => a(A(Q).time),
                () => e.adapter.format(A(Q).bet),
                () => e.adapter.format(A(Q).win),
                () => s(A(Q)).toFixed(2)
              ]
            ), b(R, F);
          }), L(() => N(D, `This session · ${A(r).length ?? ""} ${(A(r).length === 1 ? "round" : "rounds") ?? ""}`)), b(w, y);
        };
        G(g, (w) => {
          A(r).length === 0 ? w(p) : w(m, !1);
        });
      }
      L(() => T(u, "aria-labelledby", `hist-tab-${A(t) ?? ""}`)), b(d, v);
    },
    $$slots: { default: !0 }
  }), Nt();
}
ar(["click", "keydown"]);
var uu = (n, e) => e("resume"), pu = (n, e) => e("skip"), hu = /* @__PURE__ */ H('<button type="button" class="go ghost svelte-zgk0n2">Skip to result</button>'), gu = /* @__PURE__ */ H(`<div class="body svelte-zgk0n2"><p class="lead svelte-zgk0n2">Your last round didn't finish.</p> <dl class="facts svelte-zgk0n2"><div class="svelte-zgk0n2"><dt class="svelte-zgk0n2">Round</dt><dd class="svelte-zgk0n2"> </dd></div> <div class="svelte-zgk0n2"><dt class="svelte-zgk0n2">Bet</dt><dd class="svelte-zgk0n2"> </dd></div></dl> <p class="note svelte-zgk0n2"><!></p> <div class="actions svelte-zgk0n2"><button id="hud-resume-go" type="button" class="go svelte-zgk0n2">Resume</button> <!></div></div>`);
const mu = {
  hash: "svelte-zgk0n2",
  code: ".body.svelte-zgk0n2 {display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;max-width:300px;margin:0 auto;}.lead.svelte-zgk0n2 {margin:0;font-size:15px;font-weight:900;}.facts.svelte-zgk0n2 {display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin:0;}.facts.svelte-zgk0n2 div:where(.svelte-zgk0n2) {padding:7px 10px;border-radius:10px;background:rgba(255, 255, 255, 0.06);}dt.svelte-zgk0n2 {font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--hud-muted);}dd.svelte-zgk0n2 {margin:1px 0 0;font-size:14px;font-weight:900;font-variant-numeric:tabular-nums;}.note.svelte-zgk0n2 {margin:0;font-size:12px;color:var(--hud-muted);line-height:1.45;}.actions.svelte-zgk0n2 {display:grid;gap:6px;width:100%;}.go.svelte-zgk0n2 {width:100%;min-height:40px;border:0;border-radius:10px;background:var(--hud-accent);color:var(--hud-accent-ink);font:inherit;font-size:13px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer;}.go.ghost.svelte-zgk0n2 {background:rgba(255, 255, 255, 0.08);color:var(--hud-text);}"
};
function wu(n, e) {
  jt(e, !0), Jt(n, mu);
  let t = !1;
  const r = (a) => {
    var s, i;
    t || (t = !0, (i = (s = e.adapter).soundPress) == null || i.call(s), a === "skip" && e.resume.onskip ? e.resume.onskip() : e.resume.onresume());
  };
  Pt(() => {
    queueMicrotask(() => {
      var a;
      return (a = document.getElementById("hud-resume-go")) == null ? void 0 : a.focus();
    });
  }), Fr(n, {
    id: "hud-resume",
    title: "Unfinished round",
    variant: "dialog",
    align: "center",
    compact: !0,
    onclose: () => r("resume"),
    children: (a, s) => {
      var i = gu(), o = B(h(i), 2), l = h(o), d = B(h(l)), c = h(d), v = B(l, 2), f = B(h(v)), u = h(f), g = B(o, 2), p = h(g);
      {
        var m = (S) => {
          var x = fi("The result is already decided: you win the same either way.");
          b(S, x);
        }, w = (S) => {
          var x = fi("It continues where it stopped.");
          b(S, x);
        };
        G(p, (S) => {
          e.resume.onskip ? S(m) : S(w, !1);
        });
      }
      var y = B(g, 2), C = h(y);
      C.__click = [uu, r];
      var D = B(C, 2);
      {
        var k = (S) => {
          var x = hu();
          x.__click = [pu, r], b(S, x);
        };
        G(D, (S) => {
          e.resume.onskip && S(k);
        });
      }
      L(
        (S) => {
          N(c, e.resume.title), N(u, S);
        },
        [
          () => e.adapter.format(e.resume.bet)
        ]
      ), b(a, i);
    },
    $$slots: { default: !0 }
  }), Nt();
}
ar(["click"]);
var bu = (n, e, t) => e(t.replay.start), xu = /* @__PURE__ */ H(`<p class="lead svelte-povfiy"> </p> <dl class="facts svelte-povfiy"><div class="svelte-povfiy"><dt class="svelte-povfiy">Base bet</dt><dd class="svelte-povfiy"> </dd></div> <div class="svelte-povfiy"><dt class="svelte-povfiy">Cost</dt><dd class="svelte-povfiy"> </dd></div> <div class="wide hl svelte-povfiy"><dt class="svelte-povfiy">Amount spent</dt><dd class="svelte-povfiy"> </dd></div></dl> <p class="note svelte-povfiy">A replay of a finished round. No bet is placed and your balance doesn't change.</p> <div class="actions svelte-povfiy"><button id="hud-replay-go" type="button" class="go svelte-povfiy">Start replay</button></div>`, 1), yu = (n, e, t) => e(t.replay.again), ku = (n, e, t) => e(t.replay.exit), Bu = /* @__PURE__ */ H('<button type="button" class="go ghost svelte-povfiy">Back to game</button>'), Cu = /* @__PURE__ */ H('<p class="lead svelte-povfiy"> </p> <dl class="facts svelte-povfiy"><div class="wide svelte-povfiy"><dt class="svelte-povfiy">Total win</dt><dd> </dd></div> <div class="svelte-povfiy"><dt class="svelte-povfiy"> </dt><dd class="svelte-povfiy"> </dd></div> <div class="svelte-povfiy"><dt class="svelte-povfiy">Win ×</dt><dd class="svelte-povfiy"> </dd></div></dl> <div class="actions svelte-povfiy"><button id="hud-replay-go" type="button" class="go svelte-povfiy">Replay again</button> <!></div>', 1), Du = /* @__PURE__ */ H('<p class="note svelte-povfiy"> </p>'), Mu = /* @__PURE__ */ H(`<p class="lead svelte-povfiy">This round couldn't be loaded.</p> <!>`, 1), zu = /* @__PURE__ */ H('<div class="body svelte-povfiy"><!></div>');
const Pu = {
  hash: "svelte-povfiy",
  code: ".body.svelte-povfiy {display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;max-width:300px;margin:0 auto;}.lead.svelte-povfiy {margin:0;font-size:15px;font-weight:900;}.facts.svelte-povfiy {display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin:0;}.facts.svelte-povfiy div:where(.svelte-povfiy) {padding:7px 10px;border-radius:10px;background:rgba(255, 255, 255, 0.06);}dt.svelte-povfiy {font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--hud-muted);}dd.svelte-povfiy {margin:1px 0 0;font-size:14px;font-weight:900;font-variant-numeric:tabular-nums;}.note.svelte-povfiy {margin:0;font-size:12px;color:var(--hud-muted);line-height:1.45;}.actions.svelte-povfiy {display:grid;gap:6px;width:100%;}.go.svelte-povfiy {display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:40px;border:0;border-radius:10px;background:var(--hud-accent);color:var(--hud-accent-ink);font:inherit;font-size:13px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer;}.facts.svelte-povfiy .wide:where(.svelte-povfiy) {grid-column:1 / -1;}.facts.svelte-povfiy .hl:where(.svelte-povfiy) dd:where(.svelte-povfiy) {color:var(--hud-accent);}.total.svelte-povfiy {font-size:22px !important;}.total.win.svelte-povfiy {color:var(--hud-success);}.go.ghost.svelte-povfiy {background:rgba(255, 255, 255, 0.08);color:var(--hud-text);}"
};
function Eu(n, e) {
  jt(e, !0), Jt(n, Pu);
  const t = /* @__PURE__ */ V(() => e.replay.bet > 0 ? e.replay.spent / e.replay.bet : 1), r = /* @__PURE__ */ V(() => Number.isInteger(Math.round(A(t) * 100) / 100) ? `${Math.round(A(t))}` : A(t).toFixed(2)), a = /* @__PURE__ */ V(() => e.replay.phase === "done" ? "Replay finished" : e.replay.phase === "error" ? "Replay unavailable" : "Replay"), s = (i) => {
    var o, l;
    (l = (o = e.adapter).soundPress) == null || l.call(o), e.onclose(), i == null || i();
  };
  Pt(() => {
    e.replay.phase, queueMicrotask(() => {
      var i;
      return (i = document.getElementById("hud-replay-go")) == null ? void 0 : i.focus();
    });
  }), Fr(n, {
    id: "hud-replay",
    get title() {
      return A(a);
    },
    variant: "dialog",
    align: "center",
    compact: !0,
    get onclose() {
      return e.onclose;
    },
    children: (i, o) => {
      var l = zu(), d = h(l);
      {
        var c = (f) => {
          var u = xu(), g = _(u), p = h(g), m = B(g, 2), w = h(m), y = B(h(w)), C = h(y), D = B(w, 2), k = B(h(D)), S = h(k), x = B(D, 2), P = B(h(x)), M = h(P), R = B(m, 4), Q = h(R);
          Q.__click = [bu, s, e], L(
            (F, J) => {
              N(p, e.replay.title), N(C, F), N(S, `${A(r) ?? ""}× bet`), N(M, J);
            },
            [
              () => e.adapter.format(e.replay.bet),
              () => e.adapter.format(e.replay.spent)
            ]
          ), b(f, u);
        }, v = (f) => {
          var u = me(), g = _(u);
          {
            var p = (w) => {
              var y = Cu(), C = _(y), D = h(C), k = B(C, 2), S = h(k), x = B(h(S));
              let P;
              var M = h(x), R = B(S, 2), Q = h(R), F = h(Q), J = B(Q), Z = h(J), E = B(R, 2), Y = B(h(E)), O = h(Y), X = B(k, 2), W = h(X);
              W.__click = [yu, s, e];
              var oe = B(W, 2);
              {
                var Be = (Ae) => {
                  var pe = Bu();
                  pe.__click = [ku, s, e], b(Ae, pe);
                };
                G(oe, (Ae) => {
                  e.replay.exit && Ae(Be);
                });
              }
              L(
                (Ae, pe, ye) => {
                  N(D, e.replay.title), P = Ve(x, 1, "total svelte-povfiy", null, P, { win: e.replay.win > 0 }), N(M, Ae), N(F, A(t) !== 1 ? "Total bet" : "Bet"), N(Z, pe), N(O, `${ye ?? ""}×`);
                },
                [
                  () => e.adapter.format(e.replay.win),
                  () => e.adapter.format(e.replay.spent),
                  () => (e.replay.spent > 0 ? e.replay.win / e.replay.spent : 0).toFixed(2)
                ]
              ), b(w, y);
            }, m = (w) => {
              var y = Mu(), C = B(_(y), 2);
              {
                var D = (k) => {
                  var S = Du(), x = h(S);
                  L(() => N(x, e.replay.error)), b(k, S);
                };
                G(C, (k) => {
                  e.replay.error && k(D);
                });
              }
              b(w, y);
            };
            G(
              g,
              (w) => {
                e.replay.phase === "done" ? w(p) : w(m, !1);
              },
              !0
            );
          }
          b(f, u);
        };
        G(d, (f) => {
          e.replay.phase === "ready" ? f(c) : f(v, !1);
        });
      }
      b(i, l);
    },
    $$slots: { default: !0 }
  }), Nt();
}
ar(["click"]);
const Ru = "data:image/png;base64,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";
var Su = /* @__PURE__ */ it('<text text-anchor="middle" textLength="150" lengthAdjust="spacingAndGlyphs"> </text>'), Iu = /* @__PURE__ */ H('<span class="bonus replay-tag svelte-1gvspf4" role="img" aria-label="Replay of a finished round"><svg class="tag svelte-1gvspf4" viewBox="0 0 168 56" aria-hidden="true"><defs class="svelte-1gvspf4"><linearGradient x1="0" y1="0" x2="0" y2="1" class="svelte-1gvspf4"><stop offset="0" style="stop-color: color-mix(in srgb, var(--tag-color) 55%, #fff)" class="svelte-1gvspf4"></stop><stop offset="0.5" style="stop-color: var(--tag-color)" class="svelte-1gvspf4"></stop><stop offset="1" style="stop-color: color-mix(in srgb, var(--tag-color) 65%, #000)" class="svelte-1gvspf4"></stop></linearGradient></defs><!></svg></span>'), Ou = (n, e, t, r) => {
  var a, s;
  A(e) && t.adapter.deactivateBonus ? (t.adapter.deactivateBonus(A(e).id), (s = (a = t.adapter).soundPress) == null || s.call(a), Mn(n.currentTarget, 0.88)) : r("bonus", n);
}, Hu = /* @__PURE__ */ it('<text text-anchor="middle"> </text>'), Yu = /* @__PURE__ */ H('<button type="button"><svg class="tag svelte-1gvspf4" viewBox="0 0 168 56" aria-hidden="true"><defs class="svelte-1gvspf4"><linearGradient x1="0" y1="0" x2="0" y2="1" class="svelte-1gvspf4"><stop offset="0" style="stop-color: color-mix(in srgb, var(--tag-color) 55%, #fff)" class="svelte-1gvspf4"></stop><stop offset="0.5" style="stop-color: var(--tag-color)" class="svelte-1gvspf4"></stop><stop offset="1" style="stop-color: color-mix(in srgb, var(--tag-color) 65%, #000)" class="svelte-1gvspf4"></stop></linearGradient></defs><!></svg></button>'), Gu = (n, e) => {
  var t, r;
  return (r = (t = e()).exit) == null ? void 0 : r.call(t);
}, Tu = /* @__PURE__ */ H('<button type="button" class="icon-btn menu svelte-1gvspf4" aria-label="Back to game"><!></button>'), Qu = (n, e) => e("menu", n), ju = /* @__PURE__ */ H('<button type="button" class="icon-btn menu svelte-1gvspf4" aria-label="Menu" aria-haspopup="dialog"><!></button>'), Nu = /* @__PURE__ */ H('<div class="readout balance svelte-1gvspf4"><span class="r-label svelte-1gvspf4" id="hud-balance-label">Replay</span> <output class="r-value svelte-1gvspf4" aria-labelledby="hud-balance-label"> </output></div>'), Lu = /* @__PURE__ */ H('<div><span class="r-label svelte-1gvspf4" id="hud-balance-label">Balance</span> <output class="r-value svelte-1gvspf4" aria-labelledby="hud-balance-label"><span class="rv svelte-1gvspf4"><span class="rv-size svelte-1gvspf4" aria-hidden="true"> </span><span class="svelte-1gvspf4"> </span></span></output></div>'), Xu = /* @__PURE__ */ H('<div role="group"><div class="bet-value replay-bet svelte-1gvspf4"><span class="r-label svelte-1gvspf4"> </span> <span class="r-value svelte-1gvspf4"> </span></div></div>'), Fu = (n, e) => e(-1, n), Ku = (n, e) => e("bet", n), Uu = (n, e) => e(1, n), Vu = /* @__PURE__ */ H('<div role="group"><button type="button" class="step svelte-1gvspf4"><!></button> <button type="button" class="bet-value svelte-1gvspf4" aria-haspopup="dialog"><span class="r-label svelte-1gvspf4"> </span> <span class="r-value svelte-1gvspf4"> </span></button> <button type="button" class="step svelte-1gvspf4"><!></button></div>'), qu = /* @__PURE__ */ H('<span class="auto-count svelte-1gvspf4"> </span>'), Zu = /* @__PURE__ */ H('<span class="spin-icon svelte-1gvspf4" aria-hidden="true"><span class="crest svelte-1gvspf4"></span></span>'), Ju = /* @__PURE__ */ H('<svg class="g-defs svelte-1gvspf4" aria-hidden="true" width="0" height="0"><defs class="svelte-1gvspf4"><linearGradient x1="0" y1="0" x2="0" y2="1" class="svelte-1gvspf4"><stop offset="0" style="stop-color: color-mix(in srgb, var(--hud-glyph-fill) 55%, #fff)" class="svelte-1gvspf4"></stop><stop offset="0.5" style="stop-color: var(--hud-glyph-fill)" class="svelte-1gvspf4"></stop><stop offset="1" style="stop-color: color-mix(in srgb, var(--hud-glyph-fill) 62%, #000)" class="svelte-1gvspf4"></stop></linearGradient></defs><symbol viewBox="0 0 100 100" overflow="visible" class="svelte-1gvspf4"><g transform="rotate(-8 50 50)" class="svelte-1gvspf4"><g class="ga-shadow svelte-1gvspf4" transform="translate(2.6 3.4)"><path d="M32.4 64.8 A23 23 0 1 1 69.9 61.5" class="svelte-1gvspf4"></path><polygon points="63.4,72.8 81.1,66.2 60.3,54.2" class="svelte-1gvspf4"></polygon></g><g class="ga-outline svelte-1gvspf4"><path d="M32.4 64.8 A23 23 0 1 1 69.9 61.5" class="svelte-1gvspf4"></path><polygon points="63.4,72.8 81.1,66.2 60.3,54.2" class="svelte-1gvspf4"></polygon></g><g class="ga-fill svelte-1gvspf4"><path d="M32.4 64.8 A23 23 0 1 1 69.9 61.5" class="svelte-1gvspf4"></path><polygon points="63.4,72.8 81.1,66.2 60.3,54.2" class="svelte-1gvspf4"></polygon></g><path class="ga-shine svelte-1gvspf4" d="M33.5 59.5 A19 19 0 1 1 68.4 54.6"></path></g></symbol></svg> <span class="ghost g2 svelte-1gvspf4" aria-hidden="true"><svg viewBox="0 0 100 100" class="g-arrow svelte-1gvspf4"><use class="svelte-1gvspf4"></use></svg></span> <span class="ghost g1 svelte-1gvspf4" aria-hidden="true"><svg viewBox="0 0 100 100" class="g-arrow svelte-1gvspf4"><use class="svelte-1gvspf4"></use></svg></span> <span class="spin-icon graffiti svelte-1gvspf4" aria-hidden="true"><svg viewBox="0 0 100 100" class="g-arrow svelte-1gvspf4"><use class="svelte-1gvspf4"></use></svg></span> <span class="spray svelte-1gvspf4" aria-hidden="true"></span>', 1), Wu = (n, e, t, r) => A(e) ? t.adapter.stopAutoplay() : r("autoplay", n), _u = /* @__PURE__ */ H('<button type="button"><svg class="ring svelte-1gvspf4" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" class="ring-track svelte-1gvspf4"></circle><circle cx="24" cy="24" r="21" class="ring-fill svelte-1gvspf4"></circle></svg> <!></button>'), $u = (n, e, t) => {
  e.adapter.setTurboLevel ? e.adapter.setTurboLevel((A(t) + 1) % 3) : e.adapter.setTurbo(!e.adapter.turbo()), Mn(n.currentTarget, 0.85);
}, ep = /* @__PURE__ */ H('<button type="button" class="icon-btn round turbo svelte-1gvspf4"><!></button>'), tp = /* @__PURE__ */ H('<div class="hud svelte-1gvspf4"><div class="frame svelte-1gvspf4"><div class="sr svelte-1gvspf4" aria-live="polite" aria-atomic="true"> </div> <div class="dock svelte-1gvspf4" role="toolbar" aria-label="Game controls"><!> <!> <div class="info svelte-1gvspf4"><!> <div><span class="r-label svelte-1gvspf4" id="hud-win-label">Win</span> <output class="r-value svelte-1gvspf4" aria-labelledby="hud-win-label" data-hud-win=""><span class="rv svelte-1gvspf4"><span class="rv-size svelte-1gvspf4" aria-hidden="true"> </span><span class="svelte-1gvspf4"> </span></span></output></div> <!></div> <div class="spin-slot svelte-1gvspf4"><button type="button"><span class="spin-burst svelte-1gvspf4" aria-hidden="true"></span> <span class="spin-ring svelte-1gvspf4" aria-hidden="true"></span> <span class="spin-sheen svelte-1gvspf4" aria-hidden="true"></span> <span class="spin-face svelte-1gvspf4" aria-hidden="true"><!></span> <!></button></div> <!> <!></div> <!></div></div>');
const rp = {
  hash: "svelte-1gvspf4",
  code: `.frame.svelte-1gvspf4 {position:absolute;inset:0;
		/* geometry: every size derives from these (set inside the container so container queries can change them) */--hud-bar-h: 78px;--hud-ctl: 50px;--hud-spin: 106px;--hud-gap: 12px;
		/* a game can size the bar to its board by setting --game-dock-w (Funguy does, Le Bandit-style) */--hud-dock-w: min(var(--game-dock-w, 1140px), calc(100% - 24px));
		/* how far the spin button pokes out below the bar */--hud-lift: max(0px, calc((var(--hud-spin) - var(--hud-bar-h)) / 2));--hud-safe-b: env(safe-area-inset-bottom, 0px);--hud-safe-t: env(safe-area-inset-top, 0px);
		/* a game can scale the whole HUD down on small screens (Funguy does on small landscape screens such as Stake's
		   mini viewer), keeping its one-row layout instead of switching to the phone layout */zoom:var(--hud-zoom, 1);}.hud.svelte-1gvspf4 {position:absolute;inset:0;z-index:40;
		/* Storm Area 51 (2026-12-16, iPhone and Android): nothing in the HUD may reach past the screen's edges. The Bonus
		   menu's zoomed poster pictures and its cards' entrance animation made the page 8 px wider than the phone,
		   so the browser let the whole page slide sideways and the menu sat off centre */overflow:hidden;overflow:clip;
		/* crisp at any pixel density: precise glyph and vector rendering, even-width numbers (no jitter as they change) */text-rendering:geometricPrecision;font-kerning:normal;-moz-osx-font-smoothing:grayscale;font-variant-numeric:tabular-nums;pointer-events:none;container:hud / inline-size;color:var(--hud-text);font-family:var(--hud-font, 'proxima-nova', 'Segoe UI', system-ui, -apple-system, sans-serif);-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent;}.hud.svelte-1gvspf4 button {font-family:inherit;}.hud.svelte-1gvspf4 svg {shape-rendering:geometricPrecision;}.hud.svelte-1gvspf4 :focus-visible {outline:3px solid var(--hud-accent);outline-offset:3px;}

	/* ---------- dock ---------- */.dock.svelte-1gvspf4 {position:absolute;
		/* centred with auto margins, not translate(-50%): a translate can land on half a pixel and blur everything */left:0;right:0;margin-inline:auto;bottom:calc(var(--hud-gap) + var(--hud-lift) + var(--hud-safe-b));width:var(--hud-dock-w);height:var(--hud-bar-h);box-sizing:border-box;display:grid;grid-template-columns:auto auto minmax(110px, max-content) minmax(110px, max-content) minmax(0, 1fr) auto var(--hud-spin) auto auto;grid-template-areas:'bonus menu bal win . bet spin autoplay turbo';align-items:center;column-gap:12px;padding:0 12px;border-radius:22px;background:var(--hud-surface);backdrop-filter:blur(16px) saturate(1.3);-webkit-backdrop-filter:blur(16px) saturate(1.3);border:1px solid color-mix(in srgb, var(--hud-neon) 45%, transparent);box-shadow:0 18px 40px rgba(0, 0, 0, 0.5),
			0 0 0 1px color-mix(in srgb, var(--hud-neon) 18%, transparent),
			0 0 28px color-mix(in srgb, var(--hud-neon) 32%, transparent),
			0 0 70px color-mix(in srgb, var(--hud-neon) 16%, transparent),
			inset 0 0 22px color-mix(in srgb, var(--hud-neon) 10%, transparent),
			inset 0 1px 0 rgba(255, 255, 255, 0.07);pointer-events:auto;}
	/* phones and tablets: no live blur behind the bar. The game behind it animates every frame, so the browser would
	   have to re-blur that area every frame too, which is costly on mobile GPUs; a more solid bar looks nearly the same */
	@media (pointer: coarse) {.dock.svelte-1gvspf4 {backdrop-filter:none;-webkit-backdrop-filter:none;background:color-mix(in srgb, var(--hud-surface) 55%, #0b0810);}
	}
	/* never narrower than its own controls (one-row bar only): a game sizing the bar to its board (--game-dock-w)
	   can ask for less room than the controls need at some screen sizes, and they would spill out of the bar */
	@container hud (min-width: 600px) {.dock.svelte-1gvspf4 {min-width:max-content;}
	}
	/* neon tube along the top edge */.dock.svelte-1gvspf4::after {content:'';position:absolute;left:22px;right:22px;top:-1px;height:2px;border-radius:2px;background:linear-gradient(90deg, transparent, var(--hud-neon) 18%, color-mix(in srgb, var(--hud-neon) 60%, #fff) 50%, var(--hud-neon) 82%, transparent);box-shadow:0 0 8px var(--hud-neon), 0 0 18px color-mix(in srgb, var(--hud-neon) 60%, transparent);pointer-events:none;z-index:1;}button.svelte-1gvspf4 {-webkit-user-select:none;user-select:none;touch-action:manipulation;}button.svelte-1gvspf4:disabled {cursor:not-allowed;}

	/* ---------- bonus: just the word, graffiti style ---------- */.bonus.svelte-1gvspf4 {grid-area:bonus;position:relative;height:calc(var(--hud-ctl) + 10px);width:142px;margin:0 -4px;padding:0;border:0;background:none;cursor:pointer;filter:drop-shadow(0 0 5px color-mix(in srgb, var(--hud-neon) 75%, transparent))
			drop-shadow(0 0 14px color-mix(in srgb, var(--hud-neon) 35%, transparent));transition:transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1),
			filter 0.2s;}.bonus.svelte-1gvspf4:hover:not(:disabled) {transform:rotate(-3deg) scale(1.06);filter:drop-shadow(0 0 8px var(--hud-neon)) drop-shadow(0 0 20px color-mix(in srgb, var(--hud-neon) 55%, transparent));}.bonus.svelte-1gvspf4:active:not(:disabled) {transform:rotate(2deg) scale(0.94);}.bonus.svelte-1gvspf4:disabled {filter:grayscale(0.85) brightness(0.55);}.bonus.svelte-1gvspf4 {--tag-color: var(--hud-accent);}.bonus.off.svelte-1gvspf4 {--tag-color: #ffc83d;filter:drop-shadow(0 0 6px rgba(255, 200, 61, 0.75)) drop-shadow(0 0 16px rgba(255, 200, 61, 0.35));}.bonus.off.svelte-1gvspf4 .tag:where(.svelte-1gvspf4) text:where(.svelte-1gvspf4) {font-size:38px;}.tag.svelte-1gvspf4 {display:block;width:100%;height:100%;overflow:visible;}.tag.svelte-1gvspf4 text:where(.svelte-1gvspf4) {font-family:'Arial Black', 'Arial Rounded MT Bold', Impact, 'Segoe UI Black', system-ui, sans-serif;font-size:33px;font-weight:900;letter-spacing:-1px;paint-order:stroke fill;stroke-linejoin:round;}.tag-shadow.svelte-1gvspf4 {fill:#050407;stroke:#050407;stroke-width:7px;}.tag-text.svelte-1gvspf4 {stroke:#0c0a10;stroke-width:6px;}
	/* a thin bright edge along the top of each letter */.tag-shine.svelte-1gvspf4 {fill:none;stroke:rgba(255, 255, 255, 0.55);stroke-width:1px;transform:translate(-0.6px, -0.8px);}

	/* ---------- icon buttons ---------- */.icon-btn.svelte-1gvspf4 {position:relative;display:grid;place-items:center;width:var(--hud-ctl);height:var(--hud-ctl);padding:0;border:1px solid var(--hud-line);border-radius:14px;background:rgba(255, 255, 255, 0.06);color:var(--hud-text);cursor:pointer;transition:background 0.15s, color 0.15s, border-color 0.15s;}
	/* a soft lift on hover, only for buttons that aren't lit up (a lit button keeps its colour under the cursor) */.icon-btn.svelte-1gvspf4:hover:not(:disabled):not([aria-pressed='true']):not([aria-expanded='true']) {background:rgba(255, 255, 255, 0.12);}.icon-btn.svelte-1gvspf4:disabled {opacity:0.4;}.icon-btn.round.svelte-1gvspf4 {border-radius:50%;}.menu.svelte-1gvspf4 {grid-area:menu;}.menu[aria-expanded='true'].svelte-1gvspf4 {background:var(--hud-accent-soft);border-color:var(--hud-accent);}.autoplay.svelte-1gvspf4 {grid-area:autoplay;}.turbo.svelte-1gvspf4 {grid-area:turbo;}
	/* turbo: white, super turbo: yellow */
	/* (the :hover forms keep the colour while the cursor is over it: the plain grey hover above must not replace it) */.turbo[aria-pressed='true'].svelte-1gvspf4,
	.turbo[aria-pressed='true'].svelte-1gvspf4:hover:not(:disabled),
	.turbo[data-level='1'].svelte-1gvspf4,
	.turbo[data-level='1'].svelte-1gvspf4:hover:not(:disabled) {background:#ffffff;border-color:#ffffff;color:#17121c;box-shadow:0 0 0 1px rgba(255, 255, 255, 0.9), 0 0 14px rgba(255, 255, 255, 0.55), 0 0 28px rgba(255, 255, 255, 0.25);}.turbo[data-level='2'].svelte-1gvspf4,
	.turbo[data-level='2'].svelte-1gvspf4:hover:not(:disabled) {background:#ffd23a;border-color:#ffd23a;color:#2a1a00;box-shadow:0 0 0 1px #ffe27a, 0 0 14px rgba(255, 210, 58, 0.75), 0 0 30px rgba(255, 190, 40, 0.4);}.turbo[data-level='1'].svelte-1gvspf4:hover:not(:disabled),
	.turbo[data-level='2'].svelte-1gvspf4:hover:not(:disabled) {filter:brightness(1.08);}.ring.svelte-1gvspf4 {position:absolute;inset:-3px;width:calc(100% + 6px);height:calc(100% + 6px);rotate:-90deg;pointer-events:none;}.ring-track.svelte-1gvspf4 {fill:none;stroke:transparent;stroke-width:3;}.ring-fill.svelte-1gvspf4 {fill:none;stroke:var(--hud-neon);filter:drop-shadow(0 0 4px var(--hud-neon));stroke-width:3;stroke-linecap:round;}.autoplay.running.svelte-1gvspf4 {border-color:transparent;background:var(--hud-accent-soft);}

	/* readouts + bet: part of the dock grid on wide screens, their own row on phones */.info.svelte-1gvspf4 {display:contents;}

	/* ---------- readouts ---------- */.readout.svelte-1gvspf4 {display:flex;flex-direction:column;justify-content:center;gap:3px;min-width:0;padding:0 18px 0 16px;border-left:1px solid var(--hud-line);}.balance.svelte-1gvspf4 {grid-area:bal;}.win.svelte-1gvspf4 {grid-area:win;}.r-label.svelte-1gvspf4 {font-size:12px;font-weight:800;letter-spacing:0.14em;line-height:1;text-transform:uppercase;color:var(--hud-muted);}.r-value.svelte-1gvspf4 {display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:clamp(17px, 1.9cqi, 23px);font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums;letter-spacing:0.01em;transform-origin:left center;}
	/* a counting readout keeps the width of the amount it is counting to (an invisible copy of it sits under the
	   number), so the numbers growing never change the bar's layout: nothing beside it moves while it counts */.rv.svelte-1gvspf4 {display:inline-grid;justify-items:start;}.rv.svelte-1gvspf4 > span:where(.svelte-1gvspf4) {grid-area:1 / 1;}.rv-size.svelte-1gvspf4 {visibility:hidden;}
	/* a win feeding into the balance: it glows gold while it counts up */.balance.feeding.svelte-1gvspf4 .r-value:where(.svelte-1gvspf4) {color:#ffd96a;text-shadow:0 0 12px rgba(255, 196, 64, 0.75);transition:color 0.2s, text-shadow 0.2s;}.balance.svelte-1gvspf4 .r-value:where(.svelte-1gvspf4) {transition:color 0.4s, text-shadow 0.4s;}.feed-spark {position:absolute;left:0;top:0;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;pointer-events:none;z-index:30;background:radial-gradient(circle, #fffbe6 0 20%, #ffd24a 42%, rgba(255, 170, 30, 0) 72%);box-shadow:0 0 10px 3px rgba(255, 190, 50, 0.65);}.balance.low.svelte-1gvspf4 .r-value:where(.svelte-1gvspf4) {color:var(--hud-danger);}.win.has-win.svelte-1gvspf4 .r-value:where(.svelte-1gvspf4) {color:var(--hud-accent);}

	/* ---------- bet ---------- */.bet.svelte-1gvspf4 {grid-area:bet;display:flex;align-items:center;gap:4px;height:calc(var(--hud-ctl) + 6px);padding:0 4px;border-radius:16px;background:rgba(0, 0, 0, 0.35);border:1px solid var(--hud-line);}
	/* feature mode active: yellow pod showing the total cost per spin */.bet.boosted.svelte-1gvspf4 {--boost: #ffc83d;border-color:var(--boost);background:color-mix(in srgb, var(--boost) 14%, rgba(0, 0, 0, 0.45));box-shadow:0 0 0 1px color-mix(in srgb, var(--boost) 40%, transparent),
			0 0 18px color-mix(in srgb, var(--boost) 45%, transparent);}.bet.boosted.svelte-1gvspf4 .r-label:where(.svelte-1gvspf4),
	.bet.boosted.svelte-1gvspf4 .r-value:where(.svelte-1gvspf4) {color:var(--boost);}.bet.boosted.svelte-1gvspf4 .step:where(.svelte-1gvspf4) {background:color-mix(in srgb, var(--boost) 22%, transparent);color:var(--boost);}.step.svelte-1gvspf4 {display:grid;place-items:center;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:rgba(255, 255, 255, 0.08);color:var(--hud-text);cursor:pointer;flex:none;}.step.svelte-1gvspf4:hover:not(:disabled) {background:rgba(255, 255, 255, 0.16);}.step.svelte-1gvspf4:disabled {opacity:0.3;}.bet-value.svelte-1gvspf4 {display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:104px;height:100%;padding:0 6px;border:0;border-radius:10px;background:none;color:var(--hud-text);cursor:pointer;}
	/* max-width: the amount can never spill under the − / + buttons; past the pod's width fitText shrinks it instead
	   (without this the span just grew, so fitText never saw it overflow: Stake review, 2026-12-01) */.bet-value.svelte-1gvspf4 .r-value:where(.svelte-1gvspf4) {max-width:100%;transform-origin:center;}.bet-value.svelte-1gvspf4:disabled {cursor:default;}.bet-value.svelte-1gvspf4:disabled .r-value:where(.svelte-1gvspf4) {opacity:0.7;}

	/* ---------- spin: breaks out of the bar evenly above and below ---------- */.spin-slot.svelte-1gvspf4 {grid-area:spin;position:relative;z-index:2; /* above the dock's neon edge line */width:var(--hud-spin);height:100%;}.spin.svelte-1gvspf4 {position:absolute;inset:0;margin:auto; /* centred without a (possibly half-pixel) translate */width:var(--hud-spin);height:var(--hud-spin);padding:0;border:0;border-radius:50%;background:none;color:var(--hud-accent-ink);cursor:pointer;}
	/* no bezel: the pentagram's own ring is the button's edge */.spin-ring.svelte-1gvspf4 {display:none;}.spin-burst.svelte-1gvspf4 {position:absolute;inset:0;border-radius:50%;border:3px solid var(--hud-neon);box-shadow:0 0 16px var(--hud-neon), inset 0 0 16px color-mix(in srgb, var(--hud-neon) 60%, transparent);opacity:0;pointer-events:none;}
	/* a band of light that sweeps round the pentagram's ring while a round plays */.spin-sheen.svelte-1gvspf4 {position:absolute;inset:0;z-index:1;border-radius:50%;background:conic-gradient(from 0deg, transparent 0deg, rgba(255, 255, 255, 0) 250deg, rgba(255, 255, 255, 0.95) 320deg, transparent 360deg);-webkit-mask:radial-gradient(circle, transparent calc(50% - 7px), #000 calc(50% - 6px), #000 calc(50% - 2px), transparent calc(50% - 1px));mask:radial-gradient(circle, transparent calc(50% - 7px), #000 calc(50% - 6px), #000 calc(50% - 2px), transparent calc(50% - 1px));opacity:0;pointer-events:none;mix-blend-mode:screen;}
	/* the theme colour behind the pentagram: a deep disc with a neon bloom */.spin-face.svelte-1gvspf4 {position:absolute;inset:5%;display:grid;place-items:center;border-radius:50%;background:radial-gradient(
			circle at 50% 42%,
			color-mix(in srgb, var(--hud-accent) 92%, #000) 0%,
			color-mix(in srgb, var(--hud-accent) 74%, #000) 60%,
			color-mix(in srgb, var(--hud-accent) 52%, #000) 100%
		);color:var(--hud-text);box-shadow:0 0 16px color-mix(in srgb, var(--hud-neon) 55%, transparent),
			0 0 40px color-mix(in srgb, var(--hud-neon) 28%, transparent),
			inset 0 0 18px color-mix(in srgb, var(--hud-accent) 45%, transparent);}.spin.svelte-1gvspf4:not(:disabled):not(.stopping) .spin-face:where(.svelte-1gvspf4) {
		animation: svelte-1gvspf4-spin-breathe 3.2s ease-in-out infinite;}
	@keyframes svelte-1gvspf4-spin-breathe {
		0%,
		100% {
			box-shadow:
				0 0 12px color-mix(in srgb, var(--hud-neon) 45%, transparent),
				0 0 30px color-mix(in srgb, var(--hud-neon) 22%, transparent),
				inset 0 0 16px color-mix(in srgb, var(--hud-accent) 40%, transparent);
		}
		50% {
			box-shadow:
				0 0 22px color-mix(in srgb, var(--hud-neon) 70%, transparent),
				0 0 56px color-mix(in srgb, var(--hud-neon) 38%, transparent),
				inset 0 0 22px color-mix(in srgb, var(--hud-accent) 60%, transparent);
		}
	}
	/* mid-round the colour burns brightest */.spin.stopping.svelte-1gvspf4 .spin-face:where(.svelte-1gvspf4) {box-shadow:0 0 26px var(--hud-neon),
			0 0 64px color-mix(in srgb, var(--hud-neon) 50%, transparent),
			inset 0 0 26px color-mix(in srgb, var(--hud-accent) 70%, transparent);}
	/* the pentagram itself, filling the whole button */.spin-icon.svelte-1gvspf4 {position:absolute;inset:0;display:grid;place-items:center;color:var(--hud-glyph);filter:drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.95)) drop-shadow(0 0 2px rgba(0, 0, 0, 0.6))
			drop-shadow(0 0 5px color-mix(in srgb, currentColor 55%, transparent));transition:color 0.18s ease;pointer-events:none;}
	/* ---------- graffiti arrow ---------- */.spin.graffiti.svelte-1gvspf4 {--hud-glyph-fill: var(--hud-glyph);}.spin.graffiti.svelte-1gvspf4:active:not(:disabled),
	.spin.graffiti.stopping.svelte-1gvspf4 {--hud-glyph-fill: var(--hud-glyph-active);}
	/* dark face so the coloured arrow pops, like the tag on the dock */.spin.graffiti.svelte-1gvspf4 .spin-face:where(.svelte-1gvspf4) {background:radial-gradient(circle at 50% 35%, #26222e 0%, #121016 60%, #060509 100%);}.spin-icon.graffiti.svelte-1gvspf4 {filter:drop-shadow(0 0 6px color-mix(in srgb, var(--hud-neon) 45%, transparent));}.g-arrow.svelte-1gvspf4 {width:100%;height:100%;overflow:visible;}.ga-shadow.svelte-1gvspf4 path:where(.svelte-1gvspf4) {stroke:#050407;stroke-width:19px;}.ga-shadow.svelte-1gvspf4 polygon:where(.svelte-1gvspf4) {fill:#050407;stroke:#050407;stroke-width:8px;}.ga-outline.svelte-1gvspf4 path:where(.svelte-1gvspf4) {stroke:#0c0a10;stroke-width:18px;}.ga-outline.svelte-1gvspf4 polygon:where(.svelte-1gvspf4) {fill:#0c0a10;stroke:#0c0a10;stroke-width:7px;}.ga-fill.svelte-1gvspf4 path:where(.svelte-1gvspf4) {stroke:var(--fill);stroke-width:11px;}.ga-fill.svelte-1gvspf4 polygon:where(.svelte-1gvspf4) {fill:var(--fill);stroke:var(--fill);stroke-width:1px;}.ga-shine.svelte-1gvspf4 {stroke:rgba(255, 255, 255, 0.6) !important;stroke-width:1.6px !important;}.g-defs.svelte-1gvspf4 {position:absolute;width:0;height:0;overflow:hidden;}
	/* motion-trail ghosts: hidden at rest, faded copies trailing the arrow while it spins */.ghost.svelte-1gvspf4 {position:absolute;inset:0;opacity:0;pointer-events:none;filter:blur(1.2px);}.ghost.g2.svelte-1gvspf4 {filter:blur(2.2px);}
	/* paint spray from the arrowhead */.spray.svelte-1gvspf4 {position:absolute;left:50%;top:50%;width:0;height:0;overflow:visible;pointer-events:none;}.spray.svelte-1gvspf4 i {position:absolute;left:0;top:0;margin:-2px 0 0 -2px;border-radius:50%;background:var(--hud-glyph);box-shadow:0 0 6px var(--hud-glyph);}

	/* the crest image, tinted with the glyph colour (the image is used as a mask) */.crest.svelte-1gvspf4 {display:block;width:100%;height:100%;background:currentColor;-webkit-mask:var(--crest) center / contain no-repeat;mask:var(--crest) center / contain no-repeat;}
	/* pressed or mid-round: the crest lights up in its active colour */.spin.svelte-1gvspf4:active:not(:disabled) .spin-icon:where(.svelte-1gvspf4),
	.spin.stopping.svelte-1gvspf4 .spin-icon:where(.svelte-1gvspf4) {color:var(--hud-glyph-active);}.spin.svelte-1gvspf4:hover:not(:disabled) .spin-face:where(.svelte-1gvspf4) {filter:brightness(1.12);}
	/* stopping not allowed right now */.spin.stopping.svelte-1gvspf4:disabled .spin-face:where(.svelte-1gvspf4),
	.spin.stopping.svelte-1gvspf4:disabled .spin-icon:where(.svelte-1gvspf4) {filter:brightness(0.7);}.spin.svelte-1gvspf4:disabled {cursor:not-allowed;}.spin.svelte-1gvspf4:not(.stopping):disabled .spin-face:where(.svelte-1gvspf4),
	.spin.svelte-1gvspf4:not(.stopping):disabled .spin-icon:where(.svelte-1gvspf4) {filter:grayscale(0.85) brightness(0.6);}.spin.low.svelte-1gvspf4:disabled .spin-face:where(.svelte-1gvspf4) {box-shadow:0 0 0 3px var(--hud-danger);}.auto-count.svelte-1gvspf4 {font-size:26px;font-weight:900;font-variant-numeric:tabular-nums;line-height:1;}

	/* ---------- tablet ---------- */
	@container hud (max-width: 899px) {.frame.svelte-1gvspf4 {--hud-spin: 96px;}.dock.svelte-1gvspf4 {column-gap:8px;padding:0 10px;}.bonus.svelte-1gvspf4 {width:124px;}.readout.svelte-1gvspf4 {padding-left:10px;}.bet-value.svelte-1gvspf4 {min-width:92px;}
	}

	/* ---------- phones (portrait): two rows. Only in portrait: a small landscape screen (Stake's mini viewer, a phone on
	   its side) keeps the one-row bar, scaled down by the game (--hud-zoom) ---------- */
	@media (orientation: portrait) {
		@container hud (max-width: 599px) {.frame.svelte-1gvspf4 {--hud-bar-h: 156px;--hud-spin: 88px;--hud-ctl: 50px;--hud-gap: 8px;--hud-dock-w: calc(100% - 16px);}.dock.svelte-1gvspf4 {grid-template-columns:minmax(0, 1fr) auto var(--hud-spin) auto minmax(0, 1fr);grid-template-rows:56px 1fr;grid-template-areas:'info info info info info'
					'menu autoplay spin turbo bonus';column-gap:8px;row-gap:0;padding:6px 10px 8px;border-radius:20px;}.readout.svelte-1gvspf4 {padding-left:0;border-left:0;}.win.svelte-1gvspf4 {padding-left:10px;border-left:1px solid var(--hud-line);}.r-value.svelte-1gvspf4 {font-size:clamp(13px, 4.2cqi, 16px);}.bet.svelte-1gvspf4 {height:44px;}.bet.svelte-1gvspf4 {gap:2px;padding:0 3px;}
			/* the pod grows with the amount (big GC values) up to 118px, then the amount shrinks to fit */.bet-value.svelte-1gvspf4 {min-width:70px;width:auto;max-width:118px;padding:0 2px;}.step.svelte-1gvspf4 {width:28px;height:28px;}.win.svelte-1gvspf4 {padding-right:4px;}.balance.svelte-1gvspf4 {padding-right:4px;}.menu.svelte-1gvspf4 {justify-self:start;}.info.svelte-1gvspf4 {grid-area:info;display:grid;grid-template-columns:minmax(0, 1.25fr) minmax(0, 0.85fr) auto;align-items:center;column-gap:8px;min-width:0;}.balance.svelte-1gvspf4,
			.win.svelte-1gvspf4,
			.bet.svelte-1gvspf4 {grid-area:auto;}
			/* phones: the tag shrinks to fit its slot */.bonus.svelte-1gvspf4 {width:58px;height:var(--hud-ctl);margin:0;}.bonus.svelte-1gvspf4 {justify-self:end;}.autoplay.svelte-1gvspf4 {justify-self:end;margin-right:6px;}.turbo.svelte-1gvspf4 {justify-self:start;margin-left:6px;}.spin-slot.svelte-1gvspf4 {align-self:stretch;}.dock.svelte-1gvspf4::before {content:'';position:absolute;left:12px;right:12px;top:62px;height:1px;background:var(--hud-line);}
		}
	}
	@container hud (max-width: 359px) {.step.svelte-1gvspf4 {width:28px;height:28px;}.bet-value.svelte-1gvspf4 {min-width:64px;max-width:96px;}
		/* the smallest phones (320px): no room for − / + beside big GC amounts and the balance, so the amount alone
		   shows and a tap on it opens the Play menu */.bet.svelte-1gvspf4 .step:where(.svelte-1gvspf4) {display:none;}.r-label.svelte-1gvspf4,
		.hud[data-theme='forest'].svelte-1gvspf4 .r-label:where(.svelte-1gvspf4) {letter-spacing:0.08em;}
	}

	/* ---------- short landscape screens (phones on their side) ---------- */
	@media (max-height: 500px) and (orientation: landscape) {.frame.svelte-1gvspf4 {--hud-bar-h: 62px;--hud-ctl: 44px;--hud-spin: 82px;--hud-gap: 8px;}.r-value.svelte-1gvspf4 {font-size:15px;}
	}

	@media (prefers-reduced-motion: reduce) {.bonus.svelte-1gvspf4,
		.icon-btn.svelte-1gvspf4 {transition:none;}.spin.svelte-1gvspf4 .spin-face:where(.svelte-1gvspf4) {
			animation: none !important;}
	}

	/* ---------- forest theme (Foraging Funguy): the bar drawn like the game's own art ----------
	   Flat cel colours with a dark ink outline and hard, offset shadows, the way the board frame and the symbols are
	   drawn: no neon edge, no glows, no blur behind it. Bark-brown wood with a lighter rim, the numbers in the game's
	   own lettering (the font its win amounts use, --hud-title-font), the win in the win amounts' gold, and buttons that
	   sit on their shadow and press down into it. */
	/* ZOMBEE: the drawn forest bar in the game's colours: rotten purple planks with honey rims, cream lettering, the
	   BONUS tag in toxic green, gold wins. Same shapes and hard ink shadows, no glow */.hud[data-variant='zombee'].svelte-1gvspf4 {--ink: #120a14 !important;--bark: #2c1a3a !important;--bark-deep: #180e22 !important;--rim: #b8801f !important;--cream: #fff4de !important;--gold: #ffd84a !important;--cap: #a6ff3a !important;}
	/* the BONUS / OFF / REPLAY tag and the readouts as Storm Area 51 draws them (Arial Black tag, the HUD's own bold
	   font for the numbers): Bangers (the game's lettering, still used for the Bonus menu's titles) is thin and already
	   slanted, so the tilted letters squeezed into the tag ran into each other */.hud[data-variant='zombee'].svelte-1gvspf4 .tag:where(.svelte-1gvspf4) text:where(.svelte-1gvspf4) {font-family:'Arial Black', 'Arial Rounded MT Bold', Impact, 'Segoe UI Black', sans-serif !important;font-weight:900 !important;}.hud[data-variant='zombee'].svelte-1gvspf4 .r-value:where(.svelte-1gvspf4) {font-family:inherit !important;font-weight:800 !important;}.hud[data-variant='zombee'].svelte-1gvspf4 .dock:where(.svelte-1gvspf4) {background:linear-gradient(180deg, #3b2450 0%, var(--bark) 55%, var(--bark-deep) 100%) !important;}.hud[data-variant='zombee'].svelte-1gvspf4 .icon-btn:where(.svelte-1gvspf4),
	.hud[data-variant='zombee'].svelte-1gvspf4 .step:where(.svelte-1gvspf4) {background:linear-gradient(180deg, #54356c 0%, #3a2350 100%) !important;}.hud[data-variant='zombee'].svelte-1gvspf4 .icon-btn:where(.svelte-1gvspf4):hover:not(:disabled):not([aria-pressed='true']):not([aria-expanded='true']),
	.hud[data-variant='zombee'].svelte-1gvspf4 .step:where(.svelte-1gvspf4):hover:not(:disabled) {background:linear-gradient(180deg, #64407e 0%, #46295e 100%) !important;}
	/* turbo lit: white for turbo, yellow for super turbo, dark bolt (the purple planks above would hide them) */.hud[data-variant='zombee'].svelte-1gvspf4 .turbo[aria-pressed='true']:where(.svelte-1gvspf4),
	.hud[data-variant='zombee'].svelte-1gvspf4 .turbo[data-level='1']:where(.svelte-1gvspf4) {background:#ffffff !important;color:#2c1a3a !important;}.hud[data-variant='zombee'].svelte-1gvspf4 .turbo[data-level='2']:where(.svelte-1gvspf4) {background:#ffd84a !important;color:#2a1a00 !important;}.hud[data-variant='zombee'].svelte-1gvspf4 .menu[aria-expanded='true']:where(.svelte-1gvspf4),
	.hud[data-variant='zombee'].svelte-1gvspf4 .autoplay.running:where(.svelte-1gvspf4) {background:linear-gradient(180deg, #c48c2a 0%, #8a5c14 100%) !important;}.hud[data-variant='zombee'].svelte-1gvspf4 .spin.graffiti:where(.svelte-1gvspf4) .spin-face:where(.svelte-1gvspf4),
	.hud[data-variant='zombee'].svelte-1gvspf4 .spin:where(.svelte-1gvspf4) .spin-face:where(.svelte-1gvspf4) {background:radial-gradient(circle at 50% 38%, #fff9ec 0%, #f7e7c4 70%, #ecd29c 100%) !important;}.hud[data-theme='forest'].svelte-1gvspf4 {--ink: #0e0300;--bark: #3a2414;--bark-deep: #24160c;--rim: #7a4e2b;--cream: #fff4e8;--gold: #ffd23f;--cap: #e2402f;}.hud[data-theme='forest'].svelte-1gvspf4 .dock:where(.svelte-1gvspf4) {background:linear-gradient(180deg, #4a2f1a 0%, var(--bark) 55%, var(--bark-deep) 100%);backdrop-filter:none;-webkit-backdrop-filter:none;border:3px solid var(--ink);border-radius:26px;box-shadow:inset 0 0 0 2px var(--rim),
			inset 0 3px 0 2px color-mix(in srgb, var(--rim) 70%, #fff 10%),
			0 6px 0 rgba(14, 3, 0, 0.55);}.hud[data-theme='forest'].svelte-1gvspf4 .dock:where(.svelte-1gvspf4)::after {display:none;}.hud[data-theme='forest'].svelte-1gvspf4 .readout:where(.svelte-1gvspf4) {border-left:2px solid color-mix(in srgb, var(--rim) 55%, transparent);}.hud[data-theme='forest'].svelte-1gvspf4 .r-label:where(.svelte-1gvspf4) {color:color-mix(in srgb, var(--cream) 72%, var(--rim));letter-spacing:0.16em;}.hud[data-theme='forest'].svelte-1gvspf4 .r-value:where(.svelte-1gvspf4) {font-family:var(--hud-title-font, inherit), 'Arial Black', sans-serif;font-weight:var(--hud-title-weight, 800);letter-spacing:0.02em;color:var(--cream);text-shadow:0 2px 0 var(--ink);}.hud[data-theme='forest'].svelte-1gvspf4 .win.has-win:where(.svelte-1gvspf4) .r-value:where(.svelte-1gvspf4) {color:var(--gold);}
	/* wooden buttons: a lighter plank with an ink edge, standing on a hard shadow; pressed, they sink into it */.hud[data-theme='forest'].svelte-1gvspf4 .icon-btn:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .step:where(.svelte-1gvspf4) {background:linear-gradient(180deg, #7a5030 0%, #5c3a20 100%);border:2.5px solid var(--ink);color:var(--cream);box-shadow:inset 0 2px 0 rgba(255, 236, 200, 0.28), 0 3px 0 var(--ink);transition:transform 0.08s ease-out, box-shadow 0.08s ease-out, background 0.15s;}.hud[data-theme='forest'].svelte-1gvspf4 .icon-btn:where(.svelte-1gvspf4):hover:not(:disabled):not([aria-pressed='true']):not([aria-expanded='true']),
	.hud[data-theme='forest'].svelte-1gvspf4 .step:where(.svelte-1gvspf4):hover:not(:disabled) {background:linear-gradient(180deg, #8a5c38 0%, #6a4426 100%);}.hud[data-theme='forest'].svelte-1gvspf4 .icon-btn:where(.svelte-1gvspf4):active:not(:disabled),
	.hud[data-theme='forest'].svelte-1gvspf4 .step:where(.svelte-1gvspf4):active:not(:disabled) {transform:translateY(3px);box-shadow:inset 0 2px 0 rgba(255, 236, 200, 0.18), 0 0 0 var(--ink);}.hud[data-theme='forest'].svelte-1gvspf4 .menu[aria-expanded='true']:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .autoplay.running:where(.svelte-1gvspf4) {background:linear-gradient(180deg, #9a6a3e 0%, #74482a 100%);border-color:var(--ink);}
	/* turbo: cream, super turbo: gold, flat (no glow) */.hud[data-theme='forest'].svelte-1gvspf4 .turbo[aria-pressed='true']:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .turbo[aria-pressed='true']:where(.svelte-1gvspf4):hover:not(:disabled),
	.hud[data-theme='forest'].svelte-1gvspf4 .turbo[data-level='1']:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .turbo[data-level='1']:where(.svelte-1gvspf4):hover:not(:disabled) {background:var(--cream);border-color:var(--ink);color:var(--bark-deep);box-shadow:inset 0 -3px 0 rgba(14, 3, 0, 0.15), 0 3px 0 var(--ink);}.hud[data-theme='forest'].svelte-1gvspf4 .turbo[data-level='2']:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .turbo[data-level='2']:where(.svelte-1gvspf4):hover:not(:disabled) {background:var(--gold);border-color:var(--ink);color:#2a1a00;box-shadow:inset 0 -3px 0 rgba(14, 3, 0, 0.18), 0 3px 0 var(--ink);}.hud[data-theme='forest'].svelte-1gvspf4 .ring-fill:where(.svelte-1gvspf4) {stroke:var(--gold);filter:none;}
	/* the bet: a darker hollow carved into the bar */.hud[data-theme='forest'].svelte-1gvspf4 .bet:where(.svelte-1gvspf4) {background:rgba(14, 3, 0, 0.42);border:2px solid color-mix(in srgb, var(--rim) 60%, transparent);box-shadow:inset 0 3px 0 rgba(14, 3, 0, 0.45);}.hud[data-theme='forest'].svelte-1gvspf4 .bet.boosted:where(.svelte-1gvspf4) {--boost: var(--gold);background:color-mix(in srgb, var(--gold) 16%, rgba(14, 3, 0, 0.5));border-color:var(--gold);box-shadow:inset 0 3px 0 rgba(14, 3, 0, 0.45);}
	/* BONUS: the game's lettering in toadstool red with a cream ink edge, on a hard shadow (no glow) */
	/* (bigger than the house tag, and no shadow filter: the word's own drawn shadow is enough, and a second shadow
	   under it, rasterised, made its edges look blurred) */.hud[data-theme='forest'].svelte-1gvspf4 .bonus:where(.svelte-1gvspf4) {--tag-color: var(--cap);width:172px;height:calc(var(--hud-ctl) + 18px);filter:none;}.hud[data-theme='forest'].svelte-1gvspf4 .bonus:where(.svelte-1gvspf4):hover:not(:disabled) {filter:brightness(1.08);}.hud[data-theme='forest'].svelte-1gvspf4 .bonus.off:where(.svelte-1gvspf4) {--tag-color: var(--gold);filter:none;}.hud[data-theme='forest'].svelte-1gvspf4 .tag:where(.svelte-1gvspf4) {shape-rendering:geometricPrecision;text-rendering:geometricPrecision;}
	@container hud (max-width: 899px) {.hud[data-theme='forest'].svelte-1gvspf4 .bonus:where(.svelte-1gvspf4) {width:150px;}
	}.hud[data-theme='forest'].svelte-1gvspf4 .tag:where(.svelte-1gvspf4) text:where(.svelte-1gvspf4) {font-family:var(--hud-title-font, inherit), 'Arial Black', sans-serif;font-weight:var(--hud-title-weight, 900);letter-spacing:0;}.hud[data-theme='forest'].svelte-1gvspf4 .tag-text:where(.svelte-1gvspf4) {stroke:var(--ink);stroke-width:5px;}.hud[data-theme='forest'].svelte-1gvspf4 .tag-shadow:where(.svelte-1gvspf4) {fill:var(--ink);stroke:var(--ink);}
	/* spin: a light cream wooden disc in an inked wooden ring (a game may give it a picture: --hud-spin-face), with a
	   big dark-bark arrow edged in cream; no glow, no breathing light, no paint spray or blurred trails.
	   (2026-11-30: the owner picked this over a toadstool-cap face, a flat red face and a gold arrow on bark) */.hud[data-theme='forest'].svelte-1gvspf4 .spin.graffiti:where(.svelte-1gvspf4) .spin-face:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .spin:where(.svelte-1gvspf4) .spin-face:where(.svelte-1gvspf4) {inset:4%;background:var(--hud-spin-face, radial-gradient(circle at 50% 38%, #fff9ef 0%, #f6e6cc 70%, #e9d3ae 100%));border:4px solid var(--ink);box-shadow:0 0 0 4px var(--rim), 0 0 0 7px var(--ink), 0 6px 0 7px rgba(14, 3, 0, 0.55);
		animation: none;}.hud[data-theme='forest'].svelte-1gvspf4 .spin:where(.svelte-1gvspf4):hover:not(:disabled) .spin-face:where(.svelte-1gvspf4) {filter:brightness(1.06);}
	/* locked (nothing to stop, or not enough balance): plainly faded, so it never looks ready to press */.hud[data-theme='forest'].svelte-1gvspf4 .spin:where(.svelte-1gvspf4):disabled .spin-face:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .spin:where(.svelte-1gvspf4):disabled .spin-icon:where(.svelte-1gvspf4) {filter:grayscale(0.7) brightness(0.62);}.hud[data-theme='forest'].svelte-1gvspf4 .spin-burst:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .spin-sheen:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .ghost:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .spray:where(.svelte-1gvspf4) {display:none;}.hud[data-theme='forest'].svelte-1gvspf4 .spin-icon:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .spin-icon.graffiti:where(.svelte-1gvspf4) {filter:none;}.hud[data-theme='forest'].svelte-1gvspf4 .spin.graffiti:where(.svelte-1gvspf4) {--hud-glyph-fill: var(--bark);}
	/* pressed or mid-round: the arrow keeps its colour (the owner did not want it turning red): its roll shows the
	   round playing */.hud[data-theme='forest'].svelte-1gvspf4 .spin.graffiti:where(.svelte-1gvspf4):active:not(:disabled),
	.hud[data-theme='forest'].svelte-1gvspf4 .spin.graffiti.stopping:where(.svelte-1gvspf4) {--hud-glyph-fill: var(--bark);}.hud[data-theme='forest'].svelte-1gvspf4 .ga-outline:where(.svelte-1gvspf4) path:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .ga-outline:where(.svelte-1gvspf4) polygon:where(.svelte-1gvspf4) {stroke:var(--cream);}.hud[data-theme='forest'].svelte-1gvspf4 .ga-outline:where(.svelte-1gvspf4) polygon:where(.svelte-1gvspf4) {fill:var(--cream);}
	/* (the arrow's arc is drawn in the hidden symbol, outside .g-arrow, so it kept the default black fill inside its
	   curve: unseen on a dark face, a black disc on the toadstool) */.hud[data-theme='forest'].svelte-1gvspf4 .g-defs:where(.svelte-1gvspf4) path:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .g-arrow:where(.svelte-1gvspf4),
	.hud[data-theme='forest'].svelte-1gvspf4 .g-arrow:where(.svelte-1gvspf4) use:where(.svelte-1gvspf4) {fill:none;}.hud[data-theme='forest'].svelte-1gvspf4 .ga-shadow:where(.svelte-1gvspf4) {display:none;}
	/* flat colours, as the game's art: the arrow's and the BONUS lettering's shading gradients become one colour
	   (their stops carry inline colours, hence !important) */.hud[data-theme='forest'].svelte-1gvspf4 .spin:where(.svelte-1gvspf4) stop:where(.svelte-1gvspf4) {stop-color:var(--hud-glyph-fill) !important;}.hud[data-theme='forest'].svelte-1gvspf4 .bonus:where(.svelte-1gvspf4) stop:where(.svelte-1gvspf4) {stop-color:var(--tag-color) !important;}
	/* the arrow nearly fills the disc */.hud[data-theme='forest'].svelte-1gvspf4 .spin-icon:where(.svelte-1gvspf4) {inset:2%;}.hud[data-theme='forest'].svelte-1gvspf4 .ga-shine:where(.svelte-1gvspf4) {display:none;}
	/* autoplay: the spins-left number on the cream face, in the arrow's bark ink (it was cream on cream, so the button
	   read as a blank white disc). The game's own lettering, a touch bigger */.hud[data-theme='forest'].svelte-1gvspf4 .auto-count:where(.svelte-1gvspf4) {position:relative;z-index:2;color:var(--bark);font-family:var(--hud-title-font, inherit);font-size:32px;}
	/* phones upright: the controls row is split evenly round the spin button, which sits dead centre. BONUS fills the
	   left half as a big word straight on the wood (no button round it: no box in a box), and menu, autoplay and
	   turbo share the right half. (Before, BONUS had one narrow side slot and its word shrank to fit) */
	@media (orientation: portrait) {
		@container hud (max-width: 599px) {.hud[data-theme='forest'].svelte-1gvspf4 .dock:where(.svelte-1gvspf4) {grid-template-columns:minmax(0, 1fr) var(--hud-spin) minmax(0, 1fr);grid-template-areas:'info info info'
					'bonus spin right';column-gap:6px;}
			/* the three share the right half's one cell: left, middle and right of it */.hud[data-theme='forest'].svelte-1gvspf4 .menu:where(.svelte-1gvspf4),
			.hud[data-theme='forest'].svelte-1gvspf4 .autoplay:where(.svelte-1gvspf4),
			.hud[data-theme='forest'].svelte-1gvspf4 .turbo:where(.svelte-1gvspf4) {grid-area:right;width:min(42px, calc((100cqi - 140px) / 6.6));height:min(42px, calc((100cqi - 140px) / 6.6));margin:0;border-radius:12px;}.hud[data-theme='forest'].svelte-1gvspf4 .menu:where(.svelte-1gvspf4) {justify-self:start;}.hud[data-theme='forest'].svelte-1gvspf4 .autoplay:where(.svelte-1gvspf4) {justify-self:center;}.hud[data-theme='forest'].svelte-1gvspf4 .turbo:where(.svelte-1gvspf4) {justify-self:end;}.hud[data-theme='forest'].svelte-1gvspf4 .bonus:where(.svelte-1gvspf4) {justify-self:stretch;width:auto;height:54px;margin:0;padding:0;border:0;background:none;box-shadow:none;filter:none;}.hud[data-theme='forest'].svelte-1gvspf4 .bonus:where(.svelte-1gvspf4):hover:not(:disabled) {transform:none;}.hud[data-theme='forest'].svelte-1gvspf4 .bonus:where(.svelte-1gvspf4):active:not(:disabled) {transform:translateY(3px);filter:none;}
		}
	}
	@media (pointer: coarse) {.hud[data-theme='forest'].svelte-1gvspf4 .dock:where(.svelte-1gvspf4) {background:linear-gradient(180deg, #4a2f1a 0%, var(--bark) 55%, var(--bark-deep) 100%);}
	}

	/* ---------- haze variant (HighGUY): the forest bar, laid back ----------
	   Same shape and phone layout as forest (look: 'forest'); recoloured deep green with smoky purple rims and warm
	   amber, soft glows in place of the hard offset shadows, slow easing on hover and press, and a slow haze drifting
	   up from behind the bar. After the forest rules (same specificity), so these win. */.hud[data-variant='haze'].svelte-1gvspf4 {--ink: #0b0910;--bark: #1d2c25;--bark-deep: #111a16;--rim: #5f4b80;--cream: #f3ecdf;--gold: #ffbe5c;--cap: #ffb04a;--haze-ease: cubic-bezier(0.22, 1, 0.36, 1);}.hud[data-variant='haze'].svelte-1gvspf4 .dock:where(.svelte-1gvspf4) {background:radial-gradient(120% 160% at 12% 0%, rgba(125, 99, 166, 0.3) 0%, transparent 55%),
			radial-gradient(90% 140% at 88% 100%, rgba(255, 176, 74, 0.12) 0%, transparent 60%),
			linear-gradient(180deg, #24372e 0%, var(--bark) 55%, var(--bark-deep) 100%);border:2px solid color-mix(in srgb, var(--ink) 85%, transparent);border-radius:28px;box-shadow:inset 0 0 0 1.5px color-mix(in srgb, var(--rim) 75%, transparent),
			inset 0 2px 0 1px rgba(255, 236, 210, 0.06),
			0 0 26px rgba(125, 99, 166, 0.32),
			0 10px 30px rgba(0, 0, 0, 0.45);}
	/* the haze: soft purple and amber smoke behind the bar, drifting slowly sideways and up */.hud[data-variant='haze'].svelte-1gvspf4 .dock:where(.svelte-1gvspf4)::after {display:block;content:'';position:absolute;inset:-46px -14px 35% -14px;height:auto;border-radius:50%;background:radial-gradient(40% 60% at 20% 70%, rgba(150, 120, 200, 0.55) 0%, transparent 70%),
			radial-gradient(35% 55% at 55% 60%, rgba(190, 180, 200, 0.35) 0%, transparent 70%),
			radial-gradient(38% 60% at 85% 75%, rgba(255, 176, 74, 0.28) 0%, transparent 70%);box-shadow:none;filter:blur(20px);opacity:0.6;z-index:-1;pointer-events:none;
		animation: svelte-1gvspf4-haze-drift 22s ease-in-out infinite alternate;}
	@keyframes svelte-1gvspf4-haze-drift {
		0% {
			transform: translate3d(-4%, 6px, 0) scale(1);
			opacity: 0.5;
		}
		50% {
			transform: translate3d(2%, -4px, 0) scale(1.06, 1.12);
			opacity: 0.7;
		}
		100% {
			transform: translate3d(5%, 2px, 0) scale(1.02);
			opacity: 0.55;
		}
	}.hud[data-variant='haze'].svelte-1gvspf4 .readout:where(.svelte-1gvspf4) {border-left:1.5px solid color-mix(in srgb, var(--rim) 50%, transparent);}.hud[data-variant='haze'].svelte-1gvspf4 .r-label:where(.svelte-1gvspf4) {color:color-mix(in srgb, var(--cream) 70%, var(--rim));}.hud[data-variant='haze'].svelte-1gvspf4 .win.has-win:where(.svelte-1gvspf4) .r-value:where(.svelte-1gvspf4) {text-shadow:0 0 12px rgba(255, 190, 92, 0.45);}
	/* buttons: smoky purple pebbles with a soft glow; hover and press ease in slowly */.hud[data-variant='haze'].svelte-1gvspf4 .icon-btn:where(.svelte-1gvspf4),
	.hud[data-variant='haze'].svelte-1gvspf4 .step:where(.svelte-1gvspf4) {background:linear-gradient(180deg, #3b3152 0%, #2a2340 100%);border:2px solid color-mix(in srgb, var(--ink) 80%, transparent);box-shadow:inset 0 1px 0 rgba(255, 236, 210, 0.14), 0 0 12px rgba(125, 99, 166, 0.25);transition:transform 0.45s var(--haze-ease),
			box-shadow 0.6s ease,
			background 0.6s ease,
			color 0.6s ease;}.hud[data-variant='haze'].svelte-1gvspf4 .icon-btn:where(.svelte-1gvspf4):hover:not(:disabled):not([aria-pressed='true']):not([aria-expanded='true']),
	.hud[data-variant='haze'].svelte-1gvspf4 .step:where(.svelte-1gvspf4):hover:not(:disabled) {background:linear-gradient(180deg, #4a3e66 0%, #342b4f 100%);box-shadow:inset 0 1px 0 rgba(255, 236, 210, 0.18), 0 0 18px rgba(255, 190, 92, 0.22);}.hud[data-variant='haze'].svelte-1gvspf4 .icon-btn:where(.svelte-1gvspf4):active:not(:disabled),
	.hud[data-variant='haze'].svelte-1gvspf4 .step:where(.svelte-1gvspf4):active:not(:disabled) {transform:translateY(1px) scale(0.96);box-shadow:inset 0 1px 0 rgba(255, 236, 210, 0.1), 0 0 8px rgba(125, 99, 166, 0.2);}.hud[data-variant='haze'].svelte-1gvspf4 .menu[aria-expanded='true']:where(.svelte-1gvspf4),
	.hud[data-variant='haze'].svelte-1gvspf4 .autoplay.running:where(.svelte-1gvspf4) {background:linear-gradient(180deg, #5a4a7e 0%, #3f3460 100%);border-color:color-mix(in srgb, var(--ink) 80%, transparent);box-shadow:0 0 18px rgba(170, 130, 230, 0.35);}.hud[data-variant='haze'].svelte-1gvspf4 .turbo[aria-pressed='true']:where(.svelte-1gvspf4),
	.hud[data-variant='haze'].svelte-1gvspf4 .turbo[aria-pressed='true']:where(.svelte-1gvspf4):hover:not(:disabled),
	.hud[data-variant='haze'].svelte-1gvspf4 .turbo[data-level='1']:where(.svelte-1gvspf4),
	.hud[data-variant='haze'].svelte-1gvspf4 .turbo[data-level='1']:where(.svelte-1gvspf4):hover:not(:disabled) {background:var(--cream);color:var(--bark-deep);box-shadow:0 0 16px rgba(243, 236, 223, 0.35);}.hud[data-variant='haze'].svelte-1gvspf4 .turbo[data-level='2']:where(.svelte-1gvspf4),
	.hud[data-variant='haze'].svelte-1gvspf4 .turbo[data-level='2']:where(.svelte-1gvspf4):hover:not(:disabled) {background:var(--gold);color:#2a1a00;box-shadow:0 0 18px rgba(255, 190, 92, 0.45);}.hud[data-variant='haze'].svelte-1gvspf4 .bet:where(.svelte-1gvspf4) {background:rgba(6, 10, 8, 0.45);border:1.5px solid color-mix(in srgb, var(--rim) 55%, transparent);box-shadow:inset 0 2px 8px rgba(0, 0, 0, 0.4);}.hud[data-variant='haze'].svelte-1gvspf4 .bet.boosted:where(.svelte-1gvspf4) {background:color-mix(in srgb, var(--gold) 14%, rgba(6, 10, 8, 0.5));box-shadow:inset 0 2px 8px rgba(0, 0, 0, 0.4), 0 0 14px rgba(255, 190, 92, 0.3);}.hud[data-variant='haze'].svelte-1gvspf4 .bonus:where(.svelte-1gvspf4) {transition:transform 0.6s var(--haze-ease),
			filter 0.6s ease;}
	/* spin: a warm cream disc in a smoky purple ring with a soft amber halo that breathes slowly; the arrow is the
	   bar's deep green */.hud[data-variant='haze'].svelte-1gvspf4 .spin.graffiti:where(.svelte-1gvspf4) .spin-face:where(.svelte-1gvspf4),
	.hud[data-variant='haze'].svelte-1gvspf4 .spin:where(.svelte-1gvspf4) .spin-face:where(.svelte-1gvspf4) {background:var(--hud-spin-face, radial-gradient(circle at 50% 38%, #fbf3e2 0%, #efdcbc 70%, #ddc296 100%));border:3px solid var(--ink);box-shadow:0 0 0 4px var(--rim), 0 0 0 6px var(--ink), 0 0 26px 6px rgba(255, 180, 90, 0.28);transition:filter 0.6s ease;}.hud[data-variant='haze'].svelte-1gvspf4 .spin:where(.svelte-1gvspf4):not(:disabled):not(.stopping) .spin-face:where(.svelte-1gvspf4) {
		animation: svelte-1gvspf4-haze-breathe 6s ease-in-out infinite;}
	@keyframes svelte-1gvspf4-haze-breathe {
		0%,
		100% {
			box-shadow: 0 0 0 4px var(--rim), 0 0 0 6px var(--ink), 0 0 20px 4px rgba(255, 180, 90, 0.2);
		}
		50% {
			box-shadow: 0 0 0 4px var(--rim), 0 0 0 6px var(--ink), 0 0 34px 10px rgba(170, 130, 230, 0.32);
		}
	}
	@media (pointer: coarse) {.hud[data-variant='haze'].svelte-1gvspf4 .dock:where(.svelte-1gvspf4) {background:radial-gradient(120% 160% at 12% 0%, rgba(125, 99, 166, 0.3) 0%, transparent 55%),
				radial-gradient(90% 140% at 88% 100%, rgba(255, 176, 74, 0.12) 0%, transparent 60%),
				linear-gradient(180deg, #24372e 0%, var(--bark) 55%, var(--bark-deep) 100%);}
	}
	@media (prefers-reduced-motion: reduce) {.hud[data-variant='haze'].svelte-1gvspf4 .dock:where(.svelte-1gvspf4)::after,
		.hud[data-variant='haze'].svelte-1gvspf4 .spin:where(.svelte-1gvspf4) .spin-face:where(.svelte-1gvspf4) {
			animation: none !important;}.hud[data-variant='haze'].svelte-1gvspf4 .icon-btn:where(.svelte-1gvspf4),
		.hud[data-variant='haze'].svelte-1gvspf4 .step:where(.svelte-1gvspf4),
		.hud[data-variant='haze'].svelte-1gvspf4 .bonus:where(.svelte-1gvspf4) {transition:none;}
	}.sr.svelte-1gvspf4 {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;}`
};
function ap(n, e) {
  jt(e, !0), Jt(n, rp);
  const t = gr(e, "theme", 3, "gremory"), r = gr(e, "keyboardSpin", 3, !0), a = gr(e, "initialPanel", 3, null), s = gr(e, "crest", 3, Ru), i = gr(e, "spinGlyph", 3, "arrow"), o = gr(e, "resume", 3, null), l = gr(e, "replay", 3, null);
  let d = qe(!1), c = "";
  Pt(() => {
    var I;
    const z = ((I = l()) == null ? void 0 : I.phase) ?? "";
    z !== c && (c = z, ae(d, fe(z === "ready" || z === "done" || z === "error")));
  });
  const v = /* @__PURE__ */ V(() => WA(t())), f = /* @__PURE__ */ V(() => e.adapter.capabilities()), u = /* @__PURE__ */ V(() => e.adapter.spinState()), g = /* @__PURE__ */ V(() => e.adapter.isIdle()), p = /* @__PURE__ */ V(() => e.adapter.autoplayRemaining()), m = /* @__PURE__ */ V(() => A(p) !== 0);
  let w = qe(fe(a())), y = qe(null);
  const C = (z, I) => {
    var K, se;
    ae(y, fe((I == null ? void 0 : I.currentTarget) ?? document.activeElement)), ae(w, fe(A(w) === z ? null : z)), (se = (K = e.adapter).soundPress) == null || se.call(K);
  }, D = () => ae(w, null), k = /* @__PURE__ */ V(() => e.adapter.betOptions()), S = /* @__PURE__ */ V(() => {
    const z = e.adapter.bet(), I = A(k).findIndex((K) => Math.abs(K - z) < 1e-9);
    return I >= 0 ? I : A(k).findIndex((K) => K > z) - 1;
  }), x = /* @__PURE__ */ V(() => A(g) && !A(m)), P = /* @__PURE__ */ V(() => e.adapter.bonuses().find((z) => z.active && z.type === "activate")), M = /* @__PURE__ */ V(() => l() ? "REPLAY" : A(P) ? "OFF" : "BONUS"), R = /* @__PURE__ */ V(() => l() ? "-9 6 -5 8 -6 5" : A(P) ? "-8 6 -6" : "-9 6 -5 8 -6"), Q = /* @__PURE__ */ V(() => l() ? "0 -3 4 -4 3 -2" : A(P) ? "0 -3 4" : "0 -3 4 -4 3"), F = /* @__PURE__ */ V(() => e.adapter.spinCostMultiplier()), J = /* @__PURE__ */ V(() => A(F) > 1), Z = /* @__PURE__ */ V(() => {
    var z, I;
    return (I = (z = e.adapter).social) != null && I.call(z) ? "Play" : "Bet";
  }), E = /* @__PURE__ */ V(() => A(J) ? `Total ${A(Z).toLowerCase()}` : A(Z)), Y = /* @__PURE__ */ V(() => e.adapter.bet() * A(F)), O = (z, I) => {
    var se, ce;
    const K = A(k)[Math.max(0, Math.min(A(k).length - 1, A(S) + z))];
    K === void 0 || !A(x) || z > 0 && K * A(F) > e.adapter.balance() || (e.adapter.setBet(K), (ce = (se = e.adapter).soundPress) == null || ce.call(se), Mn(I.currentTarget, 0.86), we && ve.fromTo(we, { y: z > 0 ? 6 : -6, opacity: 0.4 }, {
      y: 0,
      opacity: 1,
      duration: Le(0.22),
      ease: "power2.out"
    }));
  };
  let X = 0;
  const W = /* @__PURE__ */ V(() => l() ? l().phase === "ready" ? "Start replay" : l().phase === "done" ? "Replay again" : "Replay playing" : A(u) === "stop" || A(u) === "stop_disabled" ? A(m) ? "Stop autoplay" : "Stop" : e.adapter.insufficientBalance() ? "Spin (balance too low)" : "Spin"), oe = /* @__PURE__ */ V(() => l() ? l().phase !== "ready" && l().phase !== "done" : A(u) === "spin_disabled" || A(u) === "stop_disabled"), Be = () => {
    const z = performance.now();
    if (!(z - X < 300 || A(oe))) {
      if (X = z, j && Mn(j, 0.9), gt && A(g) && !ln() && ve.fromTo(gt, { scale: 0.9, opacity: 0.9 }, {
        scale: 1.65,
        opacity: 0,
        duration: 0.6,
        ease: "power2.out"
      }), l()) {
        ae(d, !1), l().phase === "ready" ? l().start() : l().again();
        return;
      }
      A(m) ? e.adapter.stopAutoplay() : e.adapter.spin();
    }
  };
  let Ae = qe(""), pe = 0;
  Pt(() => {
    const z = e.adapter.win();
    z > pe && z > 0 && ae(Ae, `You won ${e.adapter.format(z)}`), pe = z;
  });
  let ye = !1;
  Pt(() => {
    ye && !A(m) && ae(Ae, "Autoplay stopped"), !ye && A(m) && ae(Ae, fe(A(p) === 1 / 0 ? "Autoplay started" : `Autoplay started, ${A(p)} spins`)), ye = A(m);
  });
  let de = qe(0), le;
  Pt(() => {
    const z = e.adapter.win();
    if (le == null || le.kill(), z <= 0) {
      ae(de, 0);
      return;
    }
    le = mc(nr(() => A(de)), z, (I) => ae(de, fe(I)), Math.min(1.4, 0.4 + z / (nr(() => e.adapter.bet()) * 20 || 1))), Ie && ve.fromTo(Ie, { scale: 1.12 }, {
      scale: 1,
      duration: Le(0.5),
      ease: "back.out(2)"
    });
  });
  let ke = qe(fe(e.adapter.balance())), Me, Ce, ee = qe(void 0), $ = qe(!1);
  Pt(() => {
    const z = e.adapter.balance(), I = nr(() => A(ke));
    Me == null || Me.kill(), Ce == null || Ce.kill();
    const K = z > I && nr(() => e.adapter.win()) > 0;
    if (!K || !A(ee) || !Ie || ln()) {
      // Zombee (Dec 24): the round's win stays in the WIN readout until the next spin (it used to drop to 0 here)
      K && (le == null || le.kill(), ae(de, fe(nr(() => e.adapter.win())))), ae(ke, fe(z)), ae($, !1);
      return;
    }
    const se = le != null && le.isActive() ? le.duration() - le.time() : 0;
    Ce = ve.delayedCall(se + Le(0.2), () => ge(I, z));
  });
  const ge = (z, I) => {
    ae($, !0), re();
    const K = Le(Math.min(1.1, 0.55 + (I - z) / (e.adapter.bet() * 40 || 1)));
    // Zombee (Dec 24): the balance counts up with its sparks, but the WIN readout keeps showing the round's whole win
    // until the next spin. It used to drain to 0 at the same time, stalling part-way through its own count-up and
    // flashing sub-cent amounts on the way down.
    le == null || le.kill(), ae(de, fe(nr(() => e.adapter.win()))), Me = ve.to({ v: z }, {
      v: I,
      delay: Le(0.32),
      duration: K,
      ease: "power2.out",
      onUpdate() {
        ae(ke, fe(this.targets()[0].v));
      },
      onComplete: () => {
        ae(ke, fe(I)), ae($, !1), A(ee) && ve.fromTo(A(ee), { scale: 1.1 }, {
          scale: 1,
          duration: Le(0.45),
          ease: "back.out(2.2)"
        });
      }
    });
  };
  let ie = qe(""), ze = qe("");
  const q = (z, I) => {
    const K = I.replace(/[0-9]/g, "8");
    return K.length > z.length ? K : z;
  };
  Pt(() => {
    var I, K;
    const z = ((K = (I = e.adapter).balanceDecimals) == null ? void 0 : K.call(I)) ?? 2;
    ae(ie, fe(q(nr(() => A(ie)), e.adapter.format(Math.max(A(ke), e.adapter.balance()), z))));
  }), Pt(() => {
    ae(ze, fe(q(nr(() => A(ze)), e.adapter.format(Math.max(A(de), e.adapter.win())))));
  });
  const re = () => {
    if (!Ie || !A(ee) || !U) return;
    const z = Ie.getBoundingClientRect(), I = A(ee).getBoundingClientRect(), K = U.getBoundingClientRect(), se = z.left + Math.min(z.width, 60) / 2 - K.left, ce = z.top + z.height / 2 - K.top, ne = I.left + Math.min(I.width, 80) / 2 - K.left, Se = I.top + I.height / 2 - K.top;
    for (let He = 0; He < 12; He++) {
      const ue = document.createElement("span");
      ue.className = "feed-spark", ue.setAttribute("aria-hidden", "true"), U.appendChild(ue);
      const nt = 18 + Math.random() * 22;
      ve.set(ue, {
        x: se + (Math.random() - 0.5) * 30,
        y: ce + (Math.random() - 0.5) * 10,
        scale: 0.6 + Math.random() * 0.6,
        opacity: 0
      }), ve.timeline({
        delay: Le(He * 0.035),
        onComplete: () => ue.remove()
      }).to(ue, { opacity: 1, duration: Le(0.08) }).to(
        ue,
        {
          x: ne + (Math.random() - 0.5) * 16,
          duration: Le(0.42),
          ease: "power2.in"
        },
        0
      ).to(
        ue,
        {
          y: ce - nt,
          duration: Le(0.18),
          ease: "power1.out"
        },
        0
      ).to(
        ue,
        {
          y: Se,
          duration: Le(0.24),
          ease: "power2.in"
        },
        Le(0.18)
      ).to(
        ue,
        {
          opacity: 0,
          scale: 0.2,
          duration: Le(0.12)
        },
        Le(0.36)
      );
    }
  };
  let U, j, te, we, Ie, he, Ee, rt, gt, dt, Oe, Xe, ut, ct, Je;
  const pt = 51, mt = 0.26;
  let We;
  const Ke = (z, I) => {
    const K = 16 + I * 18;
    Xe && ve.set(Xe, {
      rotation: z - K,
      opacity: 0.4 * I
    }), ut && ve.set(ut, {
      rotation: z - K * 2,
      opacity: 0.18 * I
    });
  }, be = () => {
    te && Ke(Number(ve.getProperty(te, "rotation")) || 0, Ee ? Ee.timeScale() : 0);
  }, Te = () => {
    if (!ct || !te || !j || document.hidden || ct.childElementCount > 24) return;
    const z = j.offsetWidth, I = ((Number(ve.getProperty(te, "rotation")) || 0) + pt) * (Math.PI / 180), K = Math.cos(I) * z * mt, se = Math.sin(I) * z * mt;
    for (let ce = 0; ce < 2; ce++) {
      const ne = document.createElement("i");
      ct.appendChild(ne);
      const Se = I + (Math.random() - 0.5) * 0.9 - 0.35, He = z * (0.16 + Math.random() * 0.2), ue = 2 + Math.random() * 3.5;
      ve.fromTo(
        ne,
        {
          x: K,
          y: se,
          width: ue,
          height: ue,
          opacity: 0.95,
          scale: 1
        },
        {
          x: K + Math.cos(Se) * He,
          y: se + Math.sin(Se) * He,
          opacity: 0,
          scale: 0.3,
          duration: 0.45 + Math.random() * 0.25,
          ease: "power2.out",
          onComplete: () => ne.remove()
        }
      );
    }
  };
  Pt(() => {
    const z = !A(g), I = e.adapter.turbo();
    if (!te || ln()) return;
    const K = i() !== "crest";
    if (z && !Ee) {
      Je == null || Je.kill(), Je = void 0;
      const se = I ? 0.38 : 0.62;
      ve.killTweensOf(te), ve.timeline().to(te, {
        rotation: "-=34",
        scaleX: 1.12,
        scaleY: 0.86,
        duration: 0.13,
        ease: "power2.in"
      }).to(
        te,
        {
          scaleX: 1,
          scaleY: 1,
          duration: 0.25,
          ease: "back.out(3)"
        },
        ">"
      ), Ee = ve.to(te, {
        rotation: "+=360",
        duration: se,
        ease: "none",
        repeat: -1,
        paused: !0
      }), ve.delayedCall(0.13, () => {
        Ee && (Ee.timeScale(0.2).play(), ve.to(Ee, {
          timeScale: 1,
          duration: 0.4,
          ease: "power2.in"
        }));
      }), K && (ve.ticker.add(be), clearInterval(We), We = setInterval(Te, I ? 30 : 45)), dt && (ve.to(dt, { opacity: 1, duration: 0.2 }), rt = ve.to(dt, {
        rotation: "+=360",
        duration: se * 1.6,
        ease: "none",
        repeat: -1
      }));
    } else if (!z && Ee) {
      const se = Ee;
      Ee = void 0, se.kill(), clearInterval(We), We = void 0;
      const ce = Number(ve.getProperty(te, "rotation")) || 0;
      ve.timeline({
        onComplete: () => {
          ve.ticker.remove(be), Ke(Number(ve.getProperty(te, "rotation")) || 0, 0);
        }
      }).to(te, {
        rotation: Math.ceil((ce + 90) / 360) * 360,
        duration: 0.7,
        ease: "back.out(1.8)"
      }).to(
        te,
        {
          scaleX: 1.14,
          scaleY: 0.88,
          duration: 0.08,
          ease: "power2.out"
        },
        0.42
      ).to(
        te,
        {
          scaleX: 1,
          scaleY: 1,
          duration: 0.45,
          ease: "elastic.out(1, 0.4)"
        },
        0.5
      ), K && gt && ve.fromTo(gt, { scale: 0.85, opacity: 0.9 }, {
        scale: 1.5,
        opacity: 0,
        duration: 0.55,
        ease: "power2.out",
        delay: 0.42
      }), Oe && ve.fromTo(Oe, { scale: 0.94 }, {
        scale: 1,
        duration: 0.6,
        ease: "elastic.out(1, 0.45)",
        delay: 0.42
      }), rt == null || rt.kill(), rt = void 0, dt && ve.to(dt, { opacity: 0, duration: 0.35 });
    }
    K && !z && !Je && (Je = ve.to(te, {
      keyframes: [
        {
          rotation: "+=18",
          duration: 0.18,
          ease: "power2.out"
        },
        {
          rotation: "-=18",
          duration: 0.5,
          ease: "elastic.out(1, 0.35)"
        }
      ],
      repeat: -1,
      repeatDelay: 3.6,
      delay: 2.5
    }));
  });
  const at = 2 * Math.PI * 21;
  Pt(() => {
    if (!he) return;
    const z = e.adapter.autoplayTotal(), I = A(m) ? A(p) === 1 / 0 || !z ? 1 : A(p) / z : 0;
    ve.to(he, {
      strokeDashoffset: at * (1 - I),
      duration: Le(0.4),
      ease: "power2.out"
    });
  });
  const Qe = (z) => {
    if (!r() || !A(f).spacebar || A(w) || z.code !== "Space" && z.code !== "Enter") return;
    const I = document.activeElement;
    I && I !== document.body && I.closest('button, input, select, textarea, a, [role="dialog"]') || (z.preventDefault(), z.repeat || Be());
  };
  mo(() => {
    const z = ve.context(
      () => {
        ve.from(U.querySelector(".dock"), {
          y: 40,
          opacity: 0,
          duration: Le(0.5),
          ease: "power3.out"
        });
      },
      U
    );
    return () => {
      z.revert(), Ee == null || Ee.kill(), rt == null || rt.kill(), le == null || le.kill(), Je == null || Je.kill(), clearInterval(We), ve.ticker.remove(be);
    };
  });
  var _e = tp();
  cs("keydown", os, Qe);
  var St = h(_e), Pe = h(St), je = h(Pe), Ue = B(Pe, 2), xe = h(Ue);
  {
    var Re = (z) => {
      var I = Iu(), K = h(I), se = h(K), ce = h(se), ne = B(se);
      At(ne, 16, () => ["tag-shadow", "tag-text", "tag-shine"], Bt, (Se, He) => {
        var ue = Su(), nt = h(ue);
        L(() => {
          Ve(ue, 0, hi(He), "svelte-1gvspf4"), T(ue, "x", He === "tag-shadow" ? 86 : 84), T(ue, "y", He === "tag-shadow" ? 42 : 39), T(ue, "rotate", A(R)), T(ue, "dy", A(Q)), T(ue, "fill", He === "tag-text" ? `url(#tag-fill-r-${A(v).name})` : void 0), N(nt, A(M));
        }), b(Se, ue);
      }), L(() => T(ce, "id", `tag-fill-r-${A(v).name ?? ""}`)), b(z, I);
    }, yt = (z) => {
      var I = me(), K = _(I);
      {
        var se = (ce) => {
          var ne = Yu();
          let Se;
          ne.__click = [Ou, P, e, C];
          var He = h(ne), ue = h(He), nt = h(ue), ot = B(ue);
          At(ot, 16, () => ["tag-shadow", "tag-text", "tag-shine"], Bt, (or, wt) => {
            var kt = Hu(), Ur = h(kt);
            L(() => {
              Ve(kt, 0, hi(wt), "svelte-1gvspf4"), T(kt, "x", wt === "tag-shadow" ? 86 : 84), T(kt, "y", wt === "tag-shadow" ? 42 : 39), T(kt, "rotate", A(R)), T(kt, "dy", A(Q)), T(kt, "fill", wt === "tag-text" ? `url(#tag-fill-${A(v).name})` : void 0), N(Ur, A(M));
            }), b(or, kt);
          }), L(() => {
            Se = Ve(ne, 1, "bonus svelte-1gvspf4", null, Se, { off: !!A(P) }), T(ne, "aria-label", A(P) ? `Turn off ${A(P).title}` : "Bonus"), T(ne, "aria-haspopup", A(P) ? void 0 : "dialog"), T(ne, "aria-expanded", A(P) ? void 0 : A(w) === "bonus"), ne.disabled = !A(g) || A(m), T(nt, "id", `tag-fill-${A(v).name ?? ""}`);
          }), b(ce, ne);
        };
        G(
          K,
          (ce) => {
            A(f).buyBonus && e.adapter.bonuses().length && ce(se);
          },
          !0
        );
      }
      b(z, I);
    };
    G(xe, (z) => {
      l() ? z(Re) : z(yt, !1);
    });
  }
  var Wt = B(xe, 2);
  {
    var zr = (z) => {
      var I = me(), K = _(I);
      {
        var se = (ce) => {
          var ne = Tu();
          ne.__click = [Gu, l];
          var Se = h(ne);
          ht(Se, { name: "close", size: 22 }), L(() => ne.disabled = l().phase === "playing"), b(ce, ne);
        };
        G(K, (ce) => {
          l().exit && ce(se);
        });
      }
      b(z, I);
    }, jn = (z) => {
      var I = ju();
      I.__click = [Qu, C];
      var K = h(I);
      ht(K, { name: "menu", size: 24 }), L(() => T(I, "aria-expanded", A(w) === "menu")), b(z, I);
    };
    G(Wt, (z) => {
      l() ? z(zr) : z(jn, !1);
    });
  }
  var Ja = B(Wt, 2), _s = h(Ja);
  {
    var gl = (z) => {
      var I = Nu(), K = B(h(I), 2), se = h(K);
      Zr(K, (ce) => Mt == null ? void 0 : Mt(ce)), L(() => N(se, l().title)), b(z, I);
    }, ml = (z) => {
      var I = Lu();
      let K;
      var se = B(h(I), 2), ce = h(se), ne = h(ce), Se = h(ne), He = B(ne), ue = h(He);
      vt(se, (nt) => ae(ee, nt), () => A(ee)), Zr(se, (nt) => Mt == null ? void 0 : Mt(nt)), L(
        (nt, ot) => {
          K = Ve(I, 1, "readout balance svelte-1gvspf4", null, K, { low: nt, feeding: A($) }), N(Se, A(ie)), N(ue, ot);
        },
        [
          () => e.adapter.insufficientBalance(),
          () => {
            var nt, ot;
            return e.adapter.format(A(ke), ((ot = (nt = e.adapter).balanceDecimals) == null ? void 0 : ot.call(nt)) ?? 2);
          }
        ]
      ), b(z, I);
    };
    G(_s, (z) => {
      l() ? z(gl) : z(ml, !1);
    });
  }
  var Nn = B(_s, 2);
  let $s;
  var Ln = B(h(Nn), 2), wl = h(Ln), ei = h(wl), bl = h(ei), xl = B(ei), yl = h(xl);
  vt(Ln, (z) => Ie = z, () => Ie), Zr(Ln, (z) => Mt == null ? void 0 : Mt(z));
  var kl = B(Nn, 2);
  {
    var Bl = (z) => {
      var I = Xu();
      let K;
      var se = h(I), ce = h(se), ne = h(ce), Se = B(ce, 2), He = h(Se);
      Zr(Se, (ue) => Mt == null ? void 0 : Mt(ue)), L(
        (ue, nt) => {
          K = Ve(I, 1, "bet svelte-1gvspf4", null, K, {
            boosted: l().spent > l().bet + 1e-9
          }), T(I, "aria-label", A(Z)), N(ne, ue), N(He, nt);
        },
        [
          () => l().spent > l().bet + 1e-9 ? `Total ${A(Z).toLowerCase()}` : A(Z),
          () => e.adapter.format(l().spent)
        ]
      ), b(z, I);
    }, Cl = (z) => {
      var I = Vu();
      let K;
      var se = h(I);
      se.__click = [Fu, O];
      var ce = h(se);
      ht(ce, { name: "minus", size: 18 });
      var ne = B(se, 2);
      ne.__click = [Ku, C];
      var Se = h(ne), He = h(Se), ue = B(Se, 2), nt = h(ue);
      vt(ue, (wt) => we = wt, () => we), Zr(ue, (wt) => Mt == null ? void 0 : Mt(wt));
      var ot = B(ne, 2);
      ot.__click = [Uu, O];
      var or = h(ot);
      ht(or, { name: "plus", size: 18 }), L(
        (wt, kt, Ur, lr, Pr) => {
          K = Ve(I, 1, "bet svelte-1gvspf4", null, K, { boosted: A(J) }), T(I, "aria-label", A(Z)), T(se, "aria-label", `Lower ${wt ?? ""}`), se.disabled = !A(x) || A(S) <= 0, T(ne, "aria-label", `${A(E) ?? ""} ${kt ?? ""}${Ur ?? ""}, choose ${wt ?? ""}`), T(ne, "aria-expanded", A(w) === "bet"), ne.disabled = !A(x), N(He, A(E)), N(nt, lr), T(ot, "aria-label", `Raise ${wt ?? ""}`), ot.disabled = Pr;
        },
        [
          () => A(Z).toLowerCase(),
          () => e.adapter.format(A(Y)),
          () => A(J) ? ` (${e.adapter.format(e.adapter.bet())} × ${A(F)})` : "",
          () => e.adapter.format(A(Y), 2),
          () => !A(x) || A(S) >= A(k).length - 1 || (A(k)[A(S) + 1] ?? 1 / 0) * A(F) > e.adapter.balance()
        ]
      ), b(z, I);
    };
    G(kl, (z) => {
      l() ? z(Bl) : z(Cl, !1);
    });
  }
  var ti = B(Ja, 2), Kr = h(ti);
  let ri;
  Kr.__click = Be;
  var ai = h(Kr);
  vt(ai, (z) => gt = z, () => gt);
  var ni = B(ai, 4);
  vt(ni, (z) => dt = z, () => dt);
  var Xn = B(ni, 2), Dl = h(Xn);
  {
    var Ml = (z) => {
      var I = qu(), K = h(I);
      L(() => N(K, A(p) === 1 / 0 ? "∞" : A(p))), b(z, I);
    };
    G(Dl, (z) => {
      A(m) && z(Ml);
    });
  }
  vt(Xn, (z) => Oe = z, () => Oe);
  var zl = B(Xn, 2);
  {
    var Pl = (z) => {
      var I = me(), K = _(I);
      {
        var se = (ne) => {
          var Se = Zu(), He = h(Se);
          vt(Se, (ue) => te = ue, () => te), L(() => T(He, "style", `--crest: url(${s() ?? ""})`)), b(ne, Se);
        }, ce = (ne) => {
          var Se = Ju(), He = _(Se), ue = h(He), nt = h(ue), ot = B(ue), or = h(ot), wt = B(h(or), 2), kt = B(He, 2), Ur = h(kt), lr = h(Ur);
          vt(kt, (hr) => ut = hr, () => ut);
          var Pr = B(kt, 2), Fn = h(Pr), Kn = h(Fn);
          vt(Pr, (hr) => Xe = hr, () => Xe);
          var Da = B(Pr, 2), Er = h(Da), Wa = h(Er);
          vt(Da, (hr) => te = hr, () => te);
          var Un = B(Da, 2);
          vt(Un, (hr) => ct = hr, () => ct), L(() => {
            T(nt, "id", `spin-fill-${A(v).name ?? ""}`), T(ot, "id", `garrow-${A(v).name ?? ""}`), T(wt, "style", `--fill: url(#spin-fill-${A(v).name ?? ""})`), T(lr, "href", `#garrow-${A(v).name ?? ""}`), T(Kn, "href", `#garrow-${A(v).name ?? ""}`), T(Wa, "href", `#garrow-${A(v).name ?? ""}`);
          }), b(ne, Se);
        };
        G(K, (ne) => {
          i() === "crest" ? ne(se) : ne(ce, !1);
        });
      }
      b(z, I);
    };
    G(zl, (z) => {
      A(m) || z(Pl);
    });
  }
  vt(Kr, (z) => j = z, () => j);
  var si = B(ti, 2);
  {
    var El = (z) => {
      var I = _u();
      let K;
      I.__click = [Wu, m, e, C];
      var se = h(I), ce = B(h(se));
      T(ce, "stroke-dasharray", at), T(ce, "stroke-dashoffset", at), vt(ce, (He) => he = He, () => he);
      var ne = B(se, 2);
      const Se = /* @__PURE__ */ V(() => A(m) ? "close" : "autoplay");
      ht(ne, {
        get name() {
          return A(Se);
        },
        size: 22
      }), L(() => {
        K = Ve(I, 1, "icon-btn round autoplay svelte-1gvspf4", null, K, { running: A(m) }), T(I, "aria-label", A(m) ? `Autoplay running, ${A(p) === 1 / 0 ? "until stopped" : `${A(p)} spins left`}. Stop autoplay` : "Autoplay settings"), T(I, "aria-haspopup", A(m) ? void 0 : "dialog"), T(I, "aria-expanded", A(m) ? void 0 : A(w) === "autoplay"), I.disabled = !A(m) && !A(g);
      }), b(z, I);
    };
    G(si, (z) => {
      A(f).autoplay && !l() && z(El);
    });
  }
  var Rl = B(si, 2);
  {
    var Sl = (z) => {
      var I = ep();
      const K = /* @__PURE__ */ V(() => {
        var ce, ne;
        return ((ne = (ce = e.adapter).turboLevel) == null ? void 0 : ne.call(ce)) ?? (e.adapter.turbo() ? 1 : 0);
      });
      I.__click = [$u, e, K];
      var se = h(I);
      ht(se, { name: "turbo", size: 22 }), L(() => {
        T(I, "data-level", A(K)), T(I, "aria-label", A(K) === 2 ? "Super turbo (on)" : A(K) === 1 ? "Turbo (on)" : "Turbo (off)"), T(I, "aria-pressed", A(K) > 0);
      }), b(z, I);
    };
    G(Rl, (z) => {
      A(f).turbo && z(Sl);
    });
  }
  var Il = B(Ue, 2);
  {
    var Ol = (z) => {
      var I = me(), K = _(I);
      {
        var se = (ce) => {
          Eu(ce, {
            get adapter() {
              return e.adapter;
            },
            get replay() {
              return l();
            },
            onclose: () => ae(d, !1)
          });
        };
        G(K, (ce) => {
          A(d) && ce(se);
        });
      }
      b(z, I);
    }, Hl = (z) => {
      var I = me(), K = _(I);
      {
        var se = (ne) => {
          wu(ne, {
            get adapter() {
              return e.adapter;
            },
            get resume() {
              return o();
            }
          });
        }, ce = (ne) => {
          var Se = me(), He = _(Se);
          {
            var ue = (ot) => {
              const or = /* @__PURE__ */ V(() => !!e.info);
              dv(ot, {
                get adapter() {
                  return e.adapter;
                },
                get hasInfo() {
                  return A(or);
                },
                onclose: D,
                get returnFocus() {
                  return A(y);
                },
                onopen: (wt) => ae(w, fe(wt))
              });
            }, nt = (ot) => {
              var or = me(), wt = _(or);
              {
                var kt = (lr) => {
                  Dv(lr, {
                    get adapter() {
                      return e.adapter;
                    },
                    onclose: D,
                    get returnFocus() {
                      return A(y);
                    }
                  });
                }, Ur = (lr) => {
                  var Pr = me(), Fn = _(Pr);
                  {
                    var Kn = (Er) => {
                      Hv(Er, {
                        get adapter() {
                          return e.adapter;
                        },
                        onclose: D,
                        get returnFocus() {
                          return A(y);
                        }
                      });
                    }, Da = (Er) => {
                      var Wa = me(), Un = _(Wa);
                      {
                        var hr = (ia) => {
                          Mf(ia, {
                            get adapter() {
                              return e.adapter;
                            },
                            onclose: D,
                            get returnFocus() {
                              return A(y);
                            }
                          });
                        }, Yl = (ia) => {
                          var ii = me(), Gl = _(ii);
                          {
                            var Tl = (oa) => {
                              tu(oa, {
                                get adapter() {
                                  return e.adapter;
                                },
                                get info() {
                                  return e.info;
                                },
                                onclose: D,
                                get returnFocus() {
                                  return A(y);
                                }
                              });
                            }, Ql = (oa) => {
                              var oi = me(), jl = _(oi);
                              {
                                var Nl = (Vn) => {
                                  fu(Vn, {
                                    get adapter() {
                                      return e.adapter;
                                    },
                                    onclose: D,
                                    get returnFocus() {
                                      return A(y);
                                    }
                                  });
                                };
                                G(
                                  jl,
                                  (Vn) => {
                                    A(w) === "history" && Vn(Nl);
                                  },
                                  !0
                                );
                              }
                              b(oa, oi);
                            };
                            G(
                              Gl,
                              (oa) => {
                                A(w) === "info" && e.info ? oa(Tl) : oa(Ql, !1);
                              },
                              !0
                            );
                          }
                          b(ia, ii);
                        };
                        G(
                          Un,
                          (ia) => {
                            A(w) === "bonus" ? ia(hr) : ia(Yl, !1);
                          },
                          !0
                        );
                      }
                      b(Er, Wa);
                    };
                    G(
                      Fn,
                      (Er) => {
                        A(w) === "bet" ? Er(Kn) : Er(Da, !1);
                      },
                      !0
                    );
                  }
                  b(lr, Pr);
                };
                G(
                  wt,
                  (lr) => {
                    A(w) === "autoplay" ? lr(kt) : lr(Ur, !1);
                  },
                  !0
                );
              }
              b(ot, or);
            };
            G(
              He,
              (ot) => {
                A(w) === "menu" ? ot(ue) : ot(nt, !1);
              },
              !0
            );
          }
          b(ne, Se);
        };
        G(
          K,
          (ne) => {
            o() ? ne(se) : ne(ce, !1);
          },
          !0
        );
      }
      b(z, I);
    };
    G(Il, (z) => {
      l() ? z(Ol) : z(Hl, !1);
    });
  }
  vt(_e, (z) => U = z, () => U), Zr(_e, (z, I) => ss == null ? void 0 : ss(z, I), () => {
    var z, I;
    return !!((I = (z = e.adapter).social) != null && I.call(z));
  }), L(
    (z, I, K, se) => {
      T(_e, "style", z), T(_e, "data-theme", A(v).look ?? A(v).name), T(_e, "data-variant", A(v).name), N(je, A(Ae)), $s = Ve(Nn, 1, "readout win svelte-1gvspf4", null, $s, { "has-win": A(de) > 0 }), N(bl, A(ze)), N(yl, I), ri = Ve(Kr, 1, "spin svelte-1gvspf4", null, ri, {
        stopping: K,
        low: se,
        graffiti: i() !== "crest"
      }), T(Kr, "aria-label", A(W)), T(Kr, "aria-keyshortcuts", r() && A(f).spacebar ? "Space" : void 0), Kr.disabled = A(oe);
    },
    [
      () => _A(A(v)),
      () => e.adapter.format(A(de)),
      () => A(u).startsWith("stop"),
      () => e.adapter.insufficientBalance() && A(g)
    ]
  ), b(n, _e), Nt();
}
ar(["click"]);
function np(n, e) {
  const t = e.actions, r = fe({
    balance: 0,
    win: 0,
    bet: 1,
    betOptions: [1],
    spinState: "spin",
    idle: !0,
    insufficient: !1,
    autoRemaining: 0,
    autoTotal: 0,
    turbo: !1,
    turboLevel: 0,
    sound: !0,
    music: !0,
    bonuses: [],
    spinCost: 1,
    history: [],
    social: !1,
    stopOnFeature: !1,
    fmt: "",
    ...e.values
  }), s = fe({
    adapter: {
      balance: () => r.balance,
      win: () => r.win,
      bet: () => r.bet,
      betOptions: () => r.betOptions,
      format: (i, o) => (r.fmt, t.format(i, o)),
      // re-runs when the currency changes (v.fmt)
      spinState: () => r.spinState,
      isIdle: () => r.idle,
      insufficientBalance: () => r.insufficient,
      autoplayRemaining: () => r.autoRemaining,
      autoplayTotal: () => r.autoTotal,
      turbo: () => r.turbo,
      turboLevel: () => r.turboLevel,
      sound: () => r.sound,
      music: () => r.music,
      bonuses: () => r.bonuses,
      spinCostMultiplier: () => r.spinCost,
      history: () => r.history,
      replayRound: (i) => t.replayRound(i),
      capabilities: () => ({
        autoplay: !0,
        turbo: !0,
        buyBonus: !0,
        spacebar: !0,
        sound: !0,
        music: !0,
        history: !0,
        stopOnFeature: !0
      }),
      social: () => r.social,
      spin: () => t.spin(),
      setBet: (i) => t.setBet(i),
      startAutoplay: (i) => t.startAutoplay(i),
      stopAutoplay: () => t.stopAutoplay(),
      setTurbo: (i) => t.setTurbo(i),
      setTurboLevel: (i) => t.setTurboLevel(i),
      setSound: (i) => t.setSound(i),
      setMusic: (i) => t.setMusic(i),
      buyBonus: (i) => t.buyBonus(i),
      deactivateBonus: (i) => t.deactivateBonus(i),
      notifyFeature: () => {
      },
      soundPress: () => t.soundPress()
    },
    info: e.info,
    theme: e.theme,
    resume: null,
    replay: null,
    keyboardSpin: !1
  });
  return GA(ap, { target: n, props: s }), {
    set(i) {
      Object.assign(r, i);
    },
    setResume(i) {
      s.resume = i;
    },
    setReplay(i) {
      s.replay = i ? { ...i } : null;
    },
    setInfo(i) {
      s.info = i;
    }
  };
}
export {
  np as mountZombeeHud
};
