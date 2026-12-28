const Bt = Symbol(), is = !1, br = 2, Ns = 4, Mi = 8, Tn = 16, Br = 32, Ja = 64, pi = 128, vr = 256, ui = 512, It = 1024, Fr = 2048, Ta = 4096, Or = 8192, Ti = 16384, xl = 32768, Ci = 65536, wl = 1 << 19, Us = 1 << 20, ma = Symbol("$state"), kl = Symbol("");
var Cn = Array.isArray, yl = Array.prototype.indexOf, En = Array.from, _l = Object.defineProperty, Ba = Object.getOwnPropertyDescriptor, Qs = Object.getOwnPropertyDescriptors, Al = Object.prototype, Sl = Array.prototype, On = Object.getPrototypeOf;
const tr = () => {
};
function zl(i) {
  for (var e = 0; e < i.length; e++)
    i[e]();
}
let ci = [];
function Ml() {
  var i = ci;
  ci = [], zl(i);
}
function Ei(i) {
  ci.length === 0 && queueMicrotask(Ml), ci.push(i);
}
function Vs(i) {
  return i === this.v;
}
function qs(i, e) {
  return i != i ? e == e : i !== e || i !== null && typeof i == "object" || typeof i == "function";
}
function Tl(i, e) {
  return i !== e;
}
function Ys(i) {
  return !qs(i, this.v);
}
function Cl(i) {
  throw new Error("https://svelte.dev/e/effect_in_teardown");
}
function El() {
  throw new Error("https://svelte.dev/e/effect_in_unowned_derived");
}
function Ol(i) {
  throw new Error("https://svelte.dev/e/effect_orphan");
}
function Pl() {
  throw new Error("https://svelte.dev/e/effect_update_depth_exceeded");
}
function Ll() {
  throw new Error("https://svelte.dev/e/state_descriptors_fixed");
}
function Dl() {
  throw new Error("https://svelte.dev/e/state_prototype_fixed");
}
function Bl() {
  throw new Error("https://svelte.dev/e/state_unsafe_local_read");
}
function Fl() {
  throw new Error("https://svelte.dev/e/state_unsafe_mutation");
}
let Il = !1;
function cr(i, e) {
  var t = {
    f: 0,
    // TODO ideally we could skip this altogether, but it causes type errors
    v: i,
    reactions: null,
    equals: Vs,
    rv: 0,
    wv: 0
  };
  return t;
}
function Ke(i) {
  return /* @__PURE__ */ Hl(cr(i));
}
// @__NO_SIDE_EFFECTS__
function Rl(i, e = !1) {
  const t = cr(i);
  return e || (t.equals = Ys), t;
}
// @__NO_SIDE_EFFECTS__
function Hl(i) {
  return qe !== null && !mr && (qe.f & br) !== 0 && (Ar === null ? Wl([i]) : Ar.push(i)), i;
}
function $(i, e) {
  return qe !== null && !mr && lo() && (qe.f & (br | Tn)) !== 0 && // If the source was created locally within the current derived, then
  // we allow the mutation.
  (Ar === null || !Ar.includes(i)) && Fl(), an(i, e);
}
function an(i, e) {
  return i.equals(e) || (i.v, i.v = e, i.wv = $s(), Ws(i, Fr), je !== null && (je.f & It) !== 0 && (je.f & (Br | Ja)) === 0 && (Tr === null ? Gl([i]) : Tr.push(i))), e;
}
function Ws(i, e) {
  var t = i.reactions;
  if (t !== null)
    for (var r = t.length, a = 0; a < r; a++) {
      var n = t[a], s = n.f;
      (s & Fr) === 0 && (Sr(n, e), (s & (It | vr)) !== 0 && ((s & br) !== 0 ? Ws(
        /** @type {Derived} */
        n,
        Ta
      ) : Di(
        /** @type {Effect} */
        n
      )));
    }
}
// @__NO_SIDE_EFFECTS__
function J(i) {
  var e = br | Fr, t = qe !== null && (qe.f & br) !== 0 ? (
    /** @type {Derived} */
    qe
  ) : null;
  return je === null || t !== null && (t.f & vr) !== 0 ? e |= vr : je.f |= Us, {
    ctx: Yt,
    deps: null,
    effects: null,
    equals: Vs,
    f: e,
    fn: i,
    reactions: null,
    rv: 0,
    v: (
      /** @type {V} */
      null
    ),
    wv: 0,
    parent: t ?? je
  };
}
// @__NO_SIDE_EFFECTS__
function Nl(i) {
  const e = /* @__PURE__ */ J(i);
  return e.equals = Ys, e;
}
function Gs(i) {
  var e = i.effects;
  if (e !== null) {
    i.effects = null;
    for (var t = 0; t < e.length; t += 1)
      Pr(
        /** @type {Effect} */
        e[t]
      );
  }
}
function Ul(i) {
  for (var e = i.parent; e !== null; ) {
    if ((e.f & br) === 0)
      return (
        /** @type {Effect} */
        e
      );
    e = e.parent;
  }
  return null;
}
function Ql(i) {
  var e, t = je;
  Jr(Ul(i));
  try {
    Gs(i), e = to(i);
  } finally {
    Jr(t);
  }
  return e;
}
function Zs(i) {
  var e = Ql(i), t = (Qr || (i.f & vr) !== 0) && i.deps !== null ? Ta : It;
  Sr(i, t), i.equals(e) || (i.v = e, i.wv = $s());
}
let Vl = !1;
function ke(i, e = null, t) {
  if (typeof i != "object" || i === null || ma in i)
    return i;
  const r = On(i);
  if (r !== Al && r !== Sl)
    return i;
  var a = /* @__PURE__ */ new Map(), n = Cn(i), s = cr(0);
  n && a.set("length", cr(
    /** @type {any[]} */
    i.length
  ));
  var o;
  return new Proxy(
    /** @type {any} */
    i,
    {
      defineProperty(l, p, u) {
        (!("value" in u) || u.configurable === !1 || u.enumerable === !1 || u.writable === !1) && Ll();
        var c = a.get(p);
        return c === void 0 ? (c = cr(u.value), a.set(p, c)) : $(c, ke(u.value, o)), !0;
      },
      deleteProperty(l, p) {
        var u = a.get(p);
        if (u === void 0)
          p in l && a.set(p, cr(Bt));
        else {
          if (n && typeof p == "string") {
            var c = (
              /** @type {Source<number>} */
              a.get("length")
            ), h = Number(p);
            Number.isInteger(h) && h < c.v && $(c, h);
          }
          $(u, Bt), ns(s);
        }
        return !0;
      },
      get(l, p, u) {
        var g;
        if (p === ma)
          return i;
        var c = a.get(p), h = p in l;
        if (c === void 0 && (!h || (g = Ba(l, p)) != null && g.writable) && (c = cr(ke(h ? l[p] : Bt, o)), a.set(p, c)), c !== void 0) {
          var v = d(c);
          return v === Bt ? void 0 : v;
        }
        return Reflect.get(l, p, u);
      },
      getOwnPropertyDescriptor(l, p) {
        var u = Reflect.getOwnPropertyDescriptor(l, p);
        if (u && "value" in u) {
          var c = a.get(p);
          c && (u.value = d(c));
        } else if (u === void 0) {
          var h = a.get(p), v = h == null ? void 0 : h.v;
          if (h !== void 0 && v !== Bt)
            return {
              enumerable: !0,
              configurable: !0,
              value: v,
              writable: !0
            };
        }
        return u;
      },
      has(l, p) {
        var v;
        if (p === ma)
          return !0;
        var u = a.get(p), c = u !== void 0 && u.v !== Bt || Reflect.has(l, p);
        if (u !== void 0 || je !== null && (!c || (v = Ba(l, p)) != null && v.writable)) {
          u === void 0 && (u = cr(c ? ke(l[p], o) : Bt), a.set(p, u));
          var h = d(u);
          if (h === Bt)
            return !1;
        }
        return c;
      },
      set(l, p, u, c) {
        var _;
        var h = a.get(p), v = p in l;
        if (n && p === "length")
          for (var g = u; g < /** @type {Source<number>} */
          h.v; g += 1) {
            var f = a.get(g + "");
            f !== void 0 ? $(f, Bt) : g in l && (f = cr(Bt), a.set(g + "", f));
          }
        h === void 0 ? (!v || (_ = Ba(l, p)) != null && _.writable) && (h = cr(void 0), $(h, ke(u, o)), a.set(p, h)) : (v = h.v !== Bt, $(h, ke(u, o)));
        var x = Reflect.getOwnPropertyDescriptor(l, p);
        if (x != null && x.set && x.set.call(c, u), !v) {
          if (n && typeof p == "string") {
            var A = (
              /** @type {Source<number>} */
              a.get("length")
            ), w = Number(p);
            Number.isInteger(w) && w >= A.v && $(A, w + 1);
          }
          ns(s);
        }
        return !0;
      },
      ownKeys(l) {
        d(s);
        var p = Reflect.ownKeys(l).filter((h) => {
          var v = a.get(h);
          return v === void 0 || v.v !== Bt;
        });
        for (var [u, c] of a)
          c.v !== Bt && !(u in l) && p.push(u);
        return p;
      },
      setPrototypeOf() {
        Dl();
      }
    }
  );
}
function ns(i, e = 1) {
  $(i, i.v + e);
}
var nn, Js, js, Xs;
function ql() {
  if (nn === void 0) {
    nn = window, Js = /Firefox/.test(navigator.userAgent);
    var i = Element.prototype, e = Node.prototype;
    js = Ba(e, "firstChild").get, Xs = Ba(e, "nextSibling").get, i.__click = void 0, i.__className = void 0, i.__attributes = null, i.__styles = null, i.__e = void 0, Text.prototype.__t = void 0;
  }
}
function Oi(i = "") {
  return document.createTextNode(i);
}
// @__NO_SIDE_EFFECTS__
function Er(i) {
  return js.call(i);
}
// @__NO_SIDE_EFFECTS__
function Pi(i) {
  return Xs.call(i);
}
function m(i, e) {
  return /* @__PURE__ */ Er(i);
}
function K(i, e) {
  {
    var t = (
      /** @type {DocumentFragment} */
      /* @__PURE__ */ Er(
        /** @type {Node} */
        i
      )
    );
    return t instanceof Comment && t.data === "" ? /* @__PURE__ */ Pi(t) : t;
  }
}
function y(i, e = 1, t = !1) {
  let r = i;
  for (; e--; )
    r = /** @type {TemplateNode} */
    /* @__PURE__ */ Pi(r);
  return r;
}
function Yl(i) {
  i.textContent = "";
}
let ai = !1, sn = !1, hi = null, ii = !1, Pn = !1;
function ss(i) {
  Pn = i;
}
let ni = [];
let qe = null, mr = !1;
function Zr(i) {
  qe = i;
}
let je = null;
function Jr(i) {
  je = i;
}
let Ar = null;
function Wl(i) {
  Ar = i;
}
let Ft = null, Kt = 0, Tr = null;
function Gl(i) {
  Tr = i;
}
let Ks = 1, fi = 0, Qr = !1;
function $s() {
  return ++Ks;
}
function ja(i) {
  var c;
  var e = i.f;
  if ((e & Fr) !== 0)
    return !0;
  if ((e & Ta) !== 0) {
    var t = i.deps, r = (e & vr) !== 0;
    if (t !== null) {
      var a, n, s = (e & ui) !== 0, o = r && je !== null && !Qr, l = t.length;
      if (s || o) {
        var p = (
          /** @type {Derived} */
          i
        ), u = p.parent;
        for (a = 0; a < l; a++)
          n = t[a], (s || !((c = n == null ? void 0 : n.reactions) != null && c.includes(p))) && (n.reactions ?? (n.reactions = [])).push(p);
        s && (p.f ^= ui), o && u !== null && (u.f & vr) === 0 && (p.f ^= vr);
      }
      for (a = 0; a < l; a++)
        if (n = t[a], ja(
          /** @type {Derived} */
          n
        ) && Zs(
          /** @type {Derived} */
          n
        ), n.wv > i.wv)
          return !0;
    }
    (!r || je !== null && !Qr) && Sr(i, It);
  }
  return !1;
}
function Zl(i, e) {
  for (var t = e; t !== null; ) {
    if ((t.f & pi) !== 0)
      try {
        t.fn(i);
        return;
      } catch {
        t.f ^= pi;
      }
    t = t.parent;
  }
  throw ai = !1, i;
}
function Jl(i) {
  return (i.f & Ti) === 0 && (i.parent === null || (i.parent.f & pi) === 0);
}
function Li(i, e, t, r) {
  if (ai) {
    if (t === null && (ai = !1), Jl(e))
      throw i;
    return;
  }
  t !== null && (ai = !0);
  {
    Zl(i, e);
    return;
  }
}
function eo(i, e, t = !0) {
  var r = i.reactions;
  if (r !== null)
    for (var a = 0; a < r.length; a++) {
      var n = r[a];
      (n.f & br) !== 0 ? eo(
        /** @type {Derived} */
        n,
        e,
        !1
      ) : e === n && (t ? Sr(n, Fr) : (n.f & It) !== 0 && Sr(n, Ta), Di(
        /** @type {Effect} */
        n
      ));
    }
}
function to(i) {
  var v;
  var e = Ft, t = Kt, r = Tr, a = qe, n = Qr, s = Ar, o = Yt, l = mr, p = i.f;
  Ft = /** @type {null | Value[]} */
  null, Kt = 0, Tr = null, Qr = (p & vr) !== 0 && (mr || !ii || qe === null), qe = (p & (Br | Ja)) === 0 ? i : null, Ar = null, os(i.ctx), mr = !1, fi++;
  try {
    var u = (
      /** @type {Function} */
      (0, i.fn)()
    ), c = i.deps;
    if (Ft !== null) {
      var h;
      if (vi(i, Kt), c !== null && Kt > 0)
        for (c.length = Kt + Ft.length, h = 0; h < Ft.length; h++)
          c[Kt + h] = Ft[h];
      else
        i.deps = c = Ft;
      if (!Qr)
        for (h = Kt; h < c.length; h++)
          ((v = c[h]).reactions ?? (v.reactions = [])).push(i);
    } else c !== null && Kt < c.length && (vi(i, Kt), c.length = Kt);
    if (lo() && Tr !== null && !mr && c !== null && (i.f & (br | Ta | Fr)) === 0)
      for (h = 0; h < /** @type {Source[]} */
      Tr.length; h++)
        eo(
          Tr[h],
          /** @type {Effect} */
          i
        );
    return a !== null && fi++, u;
  } finally {
    Ft = e, Kt = t, Tr = r, qe = a, Qr = n, Ar = s, os(o), mr = l;
  }
}
function jl(i, e) {
  let t = e.reactions;
  if (t !== null) {
    var r = yl.call(t, i);
    if (r !== -1) {
      var a = t.length - 1;
      a === 0 ? t = e.reactions = null : (t[r] = t[a], t.pop());
    }
  }
  t === null && (e.f & br) !== 0 && // Destroying a child effect while updating a parent effect can cause a dependency to appear
  // to be unused, when in fact it is used by the currently-updating parent. Checking `new_deps`
  // allows us to skip the expensive work of disconnecting and immediately reconnecting it
  (Ft === null || !Ft.includes(e)) && (Sr(e, Ta), (e.f & (vr | ui)) === 0 && (e.f ^= ui), Gs(
    /** @type {Derived} **/
    e
  ), vi(
    /** @type {Derived} **/
    e,
    0
  ));
}
function vi(i, e) {
  var t = i.deps;
  if (t !== null)
    for (var r = e; r < t.length; r++)
      jl(i, t[r]);
}
function Ln(i) {
  var e = i.f;
  if ((e & Ti) === 0) {
    Sr(i, It);
    var t = je, r = Yt, a = ii;
    je = i, ii = !0;
    try {
      (e & Tn) !== 0 ? sd(i) : io(i), ao(i);
      var n = to(i);
      i.teardown = typeof n == "function" ? n : null, i.wv = Ks;
      var s = i.deps, o;
      is && Il && i.f & Fr;
    } catch (l) {
      Li(l, i, t, r || i.ctx);
    } finally {
      ii = a, je = t;
    }
  }
}
function Xl() {
  try {
    Pl();
  } catch (i) {
    if (hi !== null)
      Li(i, hi, null);
    else
      throw i;
  }
}
function Kl() {
  try {
    for (var i = 0; ni.length > 0; ) {
      i++ > 1e3 && Xl();
      var e = ni, t = e.length;
      ni = [];
      for (var r = 0; r < t; r++) {
        var a = e[r];
        (a.f & It) === 0 && (a.f ^= It);
        var n = ed(a);
        $l(n);
      }
    }
  } finally {
    sn = !1, hi = null;
  }
}
function $l(i) {
  var e = i.length;
  if (e !== 0)
    for (var t = 0; t < e; t++) {
      var r = i[t];
      if ((r.f & (Ti | Or)) === 0)
        try {
          ja(r) && (Ln(r), r.deps === null && r.first === null && r.nodes_start === null && (r.teardown === null ? no(r) : r.fn = null));
        } catch (a) {
          Li(a, r, null, r.ctx);
        }
    }
}
function Di(i) {
  sn || (sn = !0, queueMicrotask(Kl));
  for (var e = hi = i; e.parent !== null; ) {
    e = e.parent;
    var t = e.f;
    if ((t & (Ja | Br)) !== 0) {
      if ((t & It) === 0) return;
      e.f ^= It;
    }
  }
  ni.push(e);
}
function ed(i) {
  for (var e = [], t = i.first; t !== null; ) {
    var r = t.f, a = (r & Br) !== 0, n = a && (r & It) !== 0;
    if (!n && (r & Or) === 0) {
      if ((r & Ns) !== 0)
        e.push(t);
      else if (a)
        t.f ^= It;
      else {
        var s = qe;
        try {
          qe = t, ja(t) && Ln(t);
        } catch (p) {
          Li(p, t, null, t.ctx);
        } finally {
          qe = s;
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
function d(i) {
  var e = i.f, t = (e & br) !== 0;
  if (qe !== null && !mr) {
    Ar !== null && Ar.includes(i) && Bl();
    var r = qe.deps;
    i.rv < fi && (i.rv = fi, Ft === null && r !== null && r[Kt] === i ? Kt++ : Ft === null ? Ft = [i] : (!Qr || !Ft.includes(i)) && Ft.push(i));
  } else if (t && /** @type {Derived} */
  i.deps === null && /** @type {Derived} */
  i.effects === null) {
    var a = (
      /** @type {Derived} */
      i
    ), n = a.parent;
    n !== null && (n.f & vr) === 0 && (a.f ^= vr);
  }
  return t && (a = /** @type {Derived} */
  i, ja(a) && Zs(a)), i.v;
}
function gr(i) {
  var e = mr;
  try {
    return mr = !0, i();
  } finally {
    mr = e;
  }
}
const td = -7169;
function Sr(i, e) {
  i.f = i.f & td | e;
}
function rd(i) {
  if (!(typeof i != "object" || !i || i instanceof EventTarget)) {
    if (ma in i)
      on(i);
    else if (!Array.isArray(i))
      for (let e in i) {
        const t = i[e];
        typeof t == "object" && t && ma in t && on(t);
      }
  }
}
function on(i, e = /* @__PURE__ */ new Set()) {
  if (typeof i == "object" && i !== null && // We don't want to traverse DOM elements
  !(i instanceof EventTarget) && !e.has(i)) {
    e.add(i), i instanceof Date && i.getTime();
    for (let r in i)
      try {
        on(i[r], e);
      } catch {
      }
    const t = On(i);
    if (t !== Object.prototype && t !== Array.prototype && t !== Map.prototype && t !== Set.prototype && t !== Date.prototype) {
      const r = Qs(t);
      for (let a in r) {
        const n = r[a].get;
        if (n)
          try {
            n.call(i);
          } catch {
          }
      }
    }
  }
}
function ad(i) {
  je === null && qe === null && Ol(), qe !== null && (qe.f & vr) !== 0 && je === null && El(), Pn && Cl();
}
function id(i, e) {
  var t = e.last;
  t === null ? e.last = e.first = i : (t.next = i, i.prev = t, e.last = i);
}
function Ca(i, e, t, r = !0) {
  var a = (i & Ja) !== 0, n = je, s = {
    ctx: Yt,
    deps: null,
    nodes_start: null,
    nodes_end: null,
    f: i | Fr,
    first: null,
    fn: e,
    last: null,
    next: null,
    parent: a ? null : n,
    prev: null,
    teardown: null,
    transitions: null,
    wv: 0
  };
  if (t)
    try {
      Ln(s), s.f |= xl;
    } catch (p) {
      throw Pr(s), p;
    }
  else e !== null && Di(s);
  var o = t && s.deps === null && s.first === null && s.nodes_start === null && s.teardown === null && (s.f & (Us | pi)) === 0;
  if (!o && !a && r && (n !== null && id(s, n), qe !== null && (qe.f & br) !== 0)) {
    var l = (
      /** @type {Derived} */
      qe
    );
    (l.effects ?? (l.effects = [])).push(s);
  }
  return s;
}
function ro(i) {
  const e = Ca(Mi, null, !1);
  return Sr(e, It), e.teardown = i, e;
}
function Qt(i) {
  ad();
  var e = je !== null && (je.f & Br) !== 0 && Yt !== null && !Yt.m;
  if (e) {
    var t = (
      /** @type {ComponentContext} */
      Yt
    );
    (t.e ?? (t.e = [])).push({
      fn: i,
      effect: je,
      reaction: qe
    });
  } else {
    var r = Bi(i);
    return r;
  }
}
function nd(i) {
  const e = Ca(Ja, i, !0);
  return (t = {}) => new Promise((r) => {
    t.outro ? Ha(e, () => {
      Pr(e), r(void 0);
    }) : (Pr(e), r(void 0));
  });
}
function Bi(i) {
  return Ca(Ns, i, !1);
}
function Dn(i) {
  return Ca(Mi, i, !0);
}
function R(i, e = [], t = J) {
  const r = e.map(t);
  return Xa(() => i(...r.map(d)));
}
function Xa(i, e = 0) {
  return Ca(Mi | Tn | e, i, !0);
}
function da(i, e = !0) {
  return Ca(Mi | Br, i, !0, e);
}
function ao(i) {
  var e = i.teardown;
  if (e !== null) {
    const t = Pn, r = qe;
    ss(!0), Zr(null);
    try {
      e.call(null);
    } finally {
      ss(t), Zr(r);
    }
  }
}
function io(i, e = !1) {
  var t = i.first;
  for (i.first = i.last = null; t !== null; ) {
    var r = t.next;
    Pr(t, e), t = r;
  }
}
function sd(i) {
  for (var e = i.first; e !== null; ) {
    var t = e.next;
    (e.f & Br) === 0 && Pr(e), e = t;
  }
}
function Pr(i, e = !0) {
  var t = !1;
  if ((e || (i.f & wl) !== 0) && i.nodes_start !== null) {
    for (var r = i.nodes_start, a = i.nodes_end; r !== null; ) {
      var n = r === a ? null : (
        /** @type {TemplateNode} */
        /* @__PURE__ */ Pi(r)
      );
      r.remove(), r = n;
    }
    t = !0;
  }
  io(i, e && !t), vi(i, 0), Sr(i, Ti);
  var s = i.transitions;
  if (s !== null)
    for (const l of s)
      l.stop();
  ao(i);
  var o = i.parent;
  o !== null && o.first !== null && no(i), i.next = i.prev = i.teardown = i.ctx = i.deps = i.fn = i.nodes_start = i.nodes_end = null;
}
function no(i) {
  var e = i.parent, t = i.prev, r = i.next;
  t !== null && (t.next = r), r !== null && (r.prev = t), e !== null && (e.first === i && (e.first = r), e.last === i && (e.last = t));
}
function Ha(i, e) {
  var t = [];
  Bn(i, t, !0), so(t, () => {
    Pr(i), e && e();
  });
}
function so(i, e) {
  var t = i.length;
  if (t > 0) {
    var r = () => --t || e();
    for (var a of i)
      a.out(r);
  } else
    e();
}
function Bn(i, e, t) {
  if ((i.f & Or) === 0) {
    if (i.f ^= Or, i.transitions !== null)
      for (const s of i.transitions)
        (s.is_global || t) && e.push(s);
    for (var r = i.first; r !== null; ) {
      var a = r.next, n = (r.f & Ci) !== 0 || (r.f & Br) !== 0;
      Bn(r, e, n ? t : !1), r = a;
    }
  }
}
function gi(i) {
  oo(i, !0);
}
function oo(i, e) {
  if ((i.f & Or) !== 0) {
    i.f ^= Or, (i.f & It) === 0 && (i.f ^= It), ja(i) && (Sr(i, Fr), Di(i));
    for (var t = i.first; t !== null; ) {
      var r = t.next, a = (t.f & Ci) !== 0 || (t.f & Br) !== 0;
      oo(t, a ? e : !1), t = r;
    }
    if (i.transitions !== null)
      for (const n of i.transitions)
        (n.is_global || e) && n.in();
  }
}
function od(i) {
  throw new Error("https://svelte.dev/e/lifecycle_outside_component");
}
let Yt = null;
function os(i) {
  Yt = i;
}
function Rt(i, e = !1, t) {
  Yt = {
    p: Yt,
    c: null,
    e: null,
    m: !1,
    s: i,
    x: null,
    l: null
  };
}
function Ht(i) {
  const e = Yt;
  if (e !== null) {
    i !== void 0 && (e.x = i);
    const s = e.e;
    if (s !== null) {
      var t = je, r = qe;
      e.e = null;
      try {
        for (var a = 0; a < s.length; a++) {
          var n = s[a];
          Jr(n.effect), Zr(n.reaction), Bi(n.fn);
        }
      } finally {
        Jr(t), Zr(r);
      }
    }
    Yt = e.p, e.m = !0;
  }
  return i || /** @type {T} */
  {};
}
function lo() {
  return !0;
}
const ld = ["touchstart", "touchmove"];
function dd(i) {
  return ld.includes(i);
}
let ls = !1;
function pd() {
  ls || (ls = !0, document.addEventListener(
    "reset",
    (i) => {
      Promise.resolve().then(() => {
        var e;
        if (!i.defaultPrevented)
          for (
            const t of
            /**@type {HTMLFormElement} */
            i.target.elements
          )
            (e = t.__on_r) == null || e.call(t);
      });
    },
    // In the capture phase to guarantee we get noticed of it (no possiblity of stopPropagation)
    { capture: !0 }
  ));
}
function ud(i, e, t, r = !0) {
  r && t();
  for (var a of e)
    i.addEventListener(a, t);
  ro(() => {
    for (var n of e)
      i.removeEventListener(n, t);
  });
}
function Fn(i) {
  var e = qe, t = je;
  Zr(null), Jr(null);
  try {
    return i();
  } finally {
    Zr(e), Jr(t);
  }
}
function cd(i, e, t, r = t) {
  i.addEventListener(e, () => Fn(t));
  const a = i.__on_r;
  a ? i.__on_r = () => {
    a(), r(!0);
  } : i.__on_r = () => r(!0), pd();
}
const po = /* @__PURE__ */ new Set(), ln = /* @__PURE__ */ new Set();
function hd(i, e, t, r = {}) {
  function a(n) {
    if (r.capture || Pa.call(e, n), !n.cancelBubble)
      return Fn(() => t == null ? void 0 : t.call(this, n));
  }
  return i.startsWith("pointer") || i.startsWith("touch") || i === "wheel" ? Ei(() => {
    e.addEventListener(i, a, r);
  }) : e.addEventListener(i, a, r), a;
}
function dn(i, e, t, r, a) {
  var n = { capture: r, passive: a }, s = hd(i, e, t, n);
  (e === document.body || e === window || e === document) && ro(() => {
    e.removeEventListener(i, s, n);
  });
}
function xr(i) {
  for (var e = 0; e < i.length; e++)
    po.add(i[e]);
  for (var t of ln)
    t(i);
}
function Pa(i) {
  var w;
  var e = this, t = (
    /** @type {Node} */
    e.ownerDocument
  ), r = i.type, a = ((w = i.composedPath) == null ? void 0 : w.call(i)) || [], n = (
    /** @type {null | Element} */
    a[0] || i.target
  ), s = 0, o = i.__root;
  if (o) {
    var l = a.indexOf(o);
    if (l !== -1 && (e === document || e === /** @type {any} */
    window)) {
      i.__root = e;
      return;
    }
    var p = a.indexOf(e);
    if (p === -1)
      return;
    l <= p && (s = l);
  }
  if (n = /** @type {Element} */
  a[s] || i.target, n !== e) {
    _l(i, "currentTarget", {
      configurable: !0,
      get() {
        return n || t;
      }
    });
    var u = qe, c = je;
    Zr(null), Jr(null);
    try {
      for (var h, v = []; n !== null; ) {
        var g = n.assignedSlot || n.parentNode || /** @type {any} */
        n.host || null;
        try {
          var f = n["__" + r];
          if (f !== void 0 && (!/** @type {any} */
          n.disabled || // DOM could've been updated already by the time this is reached, so we check this as well
          // -> the target could not have been disabled because it emits the event in the first place
          i.target === n))
            if (Cn(f)) {
              var [x, ...A] = f;
              x.apply(n, [i, ...A]);
            } else
              f.call(n, i);
        } catch (_) {
          h ? v.push(_) : h = _;
        }
        if (i.cancelBubble || g === e || g === null)
          break;
        n = g;
      }
      if (h) {
        for (let _ of v)
          queueMicrotask(() => {
            throw _;
          });
        throw h;
      }
    } finally {
      i.__root = e, delete i.currentTarget, Zr(u), Jr(c);
    }
  }
}
function uo(i) {
  var e = document.createElement("template");
  return e.innerHTML = i, e.content;
}
function ka(i, e) {
  var t = (
    /** @type {Effect} */
    je
  );
  t.nodes_start === null && (t.nodes_start = i, t.nodes_end = e);
}
// @__NO_SIDE_EFFECTS__
function O(i, e) {
  var t = (e & 1) !== 0, r = (e & 2) !== 0, a, n = !i.startsWith("<!>");
  return () => {
    a === void 0 && (a = uo(n ? i : "<!>" + i), t || (a = /** @type {Node} */
    /* @__PURE__ */ Er(a)));
    var s = (
      /** @type {TemplateNode} */
      r || Js ? document.importNode(a, !0) : a.cloneNode(!0)
    );
    if (t) {
      var o = (
        /** @type {TemplateNode} */
        /* @__PURE__ */ Er(s)
      ), l = (
        /** @type {TemplateNode} */
        s.lastChild
      );
      ka(o, l);
    } else
      ka(s, s);
    return s;
  };
}
// @__NO_SIDE_EFFECTS__
function Xe(i, e, t = "svg") {
  var r = !i.startsWith("<!>"), a = (e & 1) !== 0, n = `<${t}>${r ? i : "<!>" + i}</${t}>`, s;
  return () => {
    if (!s) {
      var o = (
        /** @type {DocumentFragment} */
        uo(n)
      ), l = (
        /** @type {Element} */
        /* @__PURE__ */ Er(o)
      );
      if (a)
        for (s = document.createDocumentFragment(); /* @__PURE__ */ Er(l); )
          s.appendChild(
            /** @type {Node} */
            /* @__PURE__ */ Er(l)
          );
      else
        s = /** @type {Element} */
        /* @__PURE__ */ Er(l);
    }
    var p = (
      /** @type {TemplateNode} */
      s.cloneNode(!0)
    );
    if (a) {
      var u = (
        /** @type {TemplateNode} */
        /* @__PURE__ */ Er(p)
      ), c = (
        /** @type {TemplateNode} */
        p.lastChild
      );
      ka(u, c);
    } else
      ka(p, p);
    return p;
  };
}
function ds(i = "") {
  {
    var e = Oi(i + "");
    return ka(e, e), e;
  }
}
function ye() {
  var i = document.createDocumentFragment(), e = document.createComment(""), t = Oi();
  return i.append(e, t), ka(e, t), i;
}
function b(i, e) {
  i !== null && i.before(
    /** @type {Node} */
    e
  );
}
function H(i, e) {
  var t = e == null ? "" : typeof e == "object" ? e + "" : e;
  t !== (i.__t ?? (i.__t = i.nodeValue)) && (i.__t = t, i.nodeValue = t + "");
}
function fd(i, e) {
  return vd(i, e);
}
const ca = /* @__PURE__ */ new Map();
function vd(i, { target: e, anchor: t, props: r = {}, events: a, context: n, intro: s = !0 }) {
  ql();
  var o = /* @__PURE__ */ new Set(), l = (c) => {
    for (var h = 0; h < c.length; h++) {
      var v = c[h];
      if (!o.has(v)) {
        o.add(v);
        var g = dd(v);
        e.addEventListener(v, Pa, { passive: g });
        var f = ca.get(v);
        f === void 0 ? (document.addEventListener(v, Pa, { passive: g }), ca.set(v, 1)) : ca.set(v, f + 1);
      }
    }
  };
  l(En(po)), ln.add(l);
  var p = void 0, u = nd(() => {
    var c = t ?? e.appendChild(Oi());
    return da(() => {
      if (n) {
        Rt({});
        var h = (
          /** @type {ComponentContext} */
          Yt
        );
        h.c = n;
      }
      a && (r.$$events = a), p = i(c, r) || {}, n && Ht();
    }), () => {
      var g;
      for (var h of o) {
        e.removeEventListener(h, Pa);
        var v = (
          /** @type {number} */
          ca.get(h)
        );
        --v === 0 ? (document.removeEventListener(h, Pa), ca.delete(h)) : ca.set(h, v);
      }
      ln.delete(l), c !== t && ((g = c.parentNode) == null || g.removeChild(c));
    };
  });
  return pn.set(p, u), p;
}
let pn = /* @__PURE__ */ new WeakMap();
function gd(i, e) {
  const t = pn.get(i);
  return t ? (pn.delete(i), t(e)) : Promise.resolve();
}
function D(i, e, t = !1) {
  var r = i, a = null, n = null, s = Bt, o = t ? Ci : 0, l = !1;
  const p = (c, h = !0) => {
    l = !0, u(h, c);
  }, u = (c, h) => {
    s !== (s = c) && (s ? (a ? gi(a) : h && (a = da(() => h(r))), n && Ha(n, () => {
      n = null;
    })) : (n ? gi(n) : h && (n = da(() => h(r))), a && Ha(a, () => {
      a = null;
    })));
  };
  Xa(() => {
    l = !1, e(p), l || u(null, null);
  }, o);
}
function ps(i, e, t) {
  var r = i, a = Bt, n, s = Tl;
  Xa(() => {
    s(a, a = e()) && (n && Ha(n), n = da(() => t(r)));
  });
}
function At(i, e) {
  return e;
}
function md(i, e, t, r) {
  for (var a = [], n = e.length, s = 0; s < n; s++)
    Bn(e[s].e, a, !0);
  var o = n > 0 && a.length === 0 && t !== null;
  if (o) {
    var l = (
      /** @type {Element} */
      /** @type {Element} */
      t.parentNode
    );
    Yl(l), l.append(
      /** @type {Element} */
      t
    ), r.clear(), Nr(i, e[0].prev, e[n - 1].next);
  }
  so(a, () => {
    for (var p = 0; p < n; p++) {
      var u = e[p];
      o || (r.delete(u.k), Nr(i, u.prev, u.next)), Pr(u.e, !o);
    }
  });
}
function $e(i, e, t, r, a, n = null) {
  var s = i, o = { flags: e, items: /* @__PURE__ */ new Map(), first: null }, l = (e & 4) !== 0;
  if (l) {
    var p = (
      /** @type {Element} */
      i
    );
    s = p.appendChild(Oi());
  }
  var u = null, c = !1, h = /* @__PURE__ */ Nl(() => {
    var v = t();
    return Cn(v) ? v : v == null ? [] : En(v);
  });
  Xa(() => {
    var v = d(h), g = v.length;
    c && g === 0 || (c = g === 0, bd(v, o, s, a, e, r, t), n !== null && (g === 0 ? u ? gi(u) : u = da(() => n(s)) : u !== null && Ha(u, () => {
      u = null;
    })), d(h));
  });
}
function bd(i, e, t, r, a, n, s) {
  var X, E, L, P;
  var o = (a & 8) !== 0, l = (a & 3) !== 0, p = i.length, u = e.items, c = e.first, h = c, v, g = null, f, x = [], A = [], w, _, k, S;
  if (o)
    for (S = 0; S < p; S += 1)
      w = i[S], _ = n(w, S), k = u.get(_), k !== void 0 && ((X = k.a) == null || X.measure(), (f ?? (f = /* @__PURE__ */ new Set())).add(k));
  for (S = 0; S < p; S += 1) {
    if (w = i[S], _ = n(w, S), k = u.get(_), k === void 0) {
      var I = h ? (
        /** @type {TemplateNode} */
        h.e.nodes_start
      ) : t;
      g = wd(
        I,
        e,
        g,
        g === null ? e.first : g.next,
        w,
        _,
        S,
        r,
        a,
        s
      ), u.set(_, g), x = [], A = [], h = g.next;
      continue;
    }
    if (l && xd(k, w, S, a), (k.e.f & Or) !== 0 && (gi(k.e), o && ((E = k.a) == null || E.unfix(), (f ?? (f = /* @__PURE__ */ new Set())).delete(k))), k !== h) {
      if (v !== void 0 && v.has(k)) {
        if (x.length < A.length) {
          var z = A[0], C;
          g = z.prev;
          var M = x[0], B = x[x.length - 1];
          for (C = 0; C < x.length; C += 1)
            us(x[C], z, t);
          for (C = 0; C < A.length; C += 1)
            v.delete(A[C]);
          Nr(e, M.prev, B.next), Nr(e, g, M), Nr(e, B, z), h = z, g = B, S -= 1, x = [], A = [];
        } else
          v.delete(k), us(k, h, t), Nr(e, k.prev, k.next), Nr(e, k, g === null ? e.first : g.next), Nr(e, g, k), g = k;
        continue;
      }
      for (x = [], A = []; h !== null && h.k !== _; )
        (h.e.f & Or) === 0 && (v ?? (v = /* @__PURE__ */ new Set())).add(h), A.push(h), h = h.next;
      if (h === null)
        continue;
      k = h;
    }
    x.push(k), g = k, h = k.next;
  }
  if (h !== null || v !== void 0) {
    for (var Q = v === void 0 ? [] : En(v); h !== null; )
      (h.e.f & Or) === 0 && Q.push(h), h = h.next;
    var q = Q.length;
    if (q > 0) {
      var W = (a & 4) !== 0 && p === 0 ? t : null;
      if (o) {
        for (S = 0; S < q; S += 1)
          (L = Q[S].a) == null || L.measure();
        for (S = 0; S < q; S += 1)
          (P = Q[S].a) == null || P.fix();
      }
      md(e, Q, W, u);
    }
  }
  o && Ei(() => {
    var U;
    if (f !== void 0)
      for (k of f)
        (U = k.a) == null || U.apply();
  }), je.first = e.first && e.first.e, je.last = g && g.e;
}
function xd(i, e, t, r) {
  (r & 1) !== 0 && an(i.v, e), (r & 2) !== 0 ? an(
    /** @type {Value<number>} */
    i.i,
    t
  ) : i.i = t;
}
function wd(i, e, t, r, a, n, s, o, l, p) {
  var u = (l & 1) !== 0, c = (l & 16) === 0, h = u ? c ? /* @__PURE__ */ Rl(a) : cr(a) : a, v = (l & 2) === 0 ? s : cr(s), g = {
    i: v,
    v: h,
    k: n,
    a: null,
    // @ts-expect-error
    e: null,
    prev: t,
    next: r
  };
  try {
    return g.e = da(() => o(i, h, v, p), Vl), g.e.prev = t && t.e, g.e.next = r && r.e, t === null ? e.first = g : (t.next = g, t.e.next = g.e), r !== null && (r.prev = g, r.e.prev = g.e), g;
  } finally {
  }
}
function us(i, e, t) {
  for (var r = i.next ? (
    /** @type {TemplateNode} */
    i.next.e.nodes_start
  ) : t, a = e ? (
    /** @type {TemplateNode} */
    e.e.nodes_start
  ) : t, n = (
    /** @type {TemplateNode} */
    i.e.nodes_start
  ); n !== r; ) {
    var s = (
      /** @type {TemplateNode} */
      /* @__PURE__ */ Pi(n)
    );
    a.before(n), n = s;
  }
}
function Nr(i, e, t) {
  e === null ? i.first = t : (e.next = t, e.e.next = t && t.e), t !== null && (t.prev = e, t.e.prev = e && e.e);
}
function si(i, e, ...t) {
  var r = i, a = tr, n;
  Xa(() => {
    a !== (a = e()) && (n && (Pr(n), n = null), n = da(() => (
      /** @type {SnippetFn} */
      a(r, ...t)
    )));
  }, Ci);
}
function Xt(i, e) {
  Ei(() => {
    var t = i.getRootNode(), r = (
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
function Ur(i, e, t) {
  Bi(() => {
    var r = gr(() => e(i, t == null ? void 0 : t()) || {});
    if (t && (r != null && r.update)) {
      var a = !1, n = (
        /** @type {any} */
        {}
      );
      Dn(() => {
        var s = t();
        rd(s), a && qs(n, s) && (n = s, r.update(s));
      }), a = !0;
    }
    if (r != null && r.destroy)
      return () => (
        /** @type {Function} */
        r.destroy()
      );
  });
}
const cs = [...` 	
\r\f \v\uFEFF`];
function kd(i, e, t) {
  var r = i == null ? "" : "" + i;
  if (e && (r = r ? r + " " + e : e), t) {
    for (var a in t)
      if (t[a])
        r = r ? r + " " + a : a;
      else if (r.length)
        for (var n = a.length, s = 0; (s = r.indexOf(a, s)) >= 0; ) {
          var o = s + n;
          (s === 0 || cs.includes(r[s - 1])) && (o === r.length || cs.includes(r[o])) ? r = (s === 0 ? "" : r.substring(0, s)) + r.substring(o + 1) : s = o;
        }
  }
  return r === "" ? null : r;
}
function Ee(i, e, t, r, a, n) {
  var s = i.__className;
  if (s !== t) {
    var o = kd(t, r, n);
    o == null ? i.removeAttribute("class") : e ? i.className = o : i.setAttribute("class", o), i.__className = t;
  } else if (n)
    for (var l in n) {
      var p = !!n[l];
      (a == null || p !== !!a[l]) && i.classList.toggle(l, p);
    }
  return n;
}
function un(i, e) {
  var t = i.__attributes ?? (i.__attributes = {});
  t.value === (t.value = // treat null and undefined the same for the initial value
  e ?? void 0) || // @ts-expect-error
  // `progress` elements always need their value set when it's `0`
  i.value === e && (e !== 0 || i.nodeName !== "PROGRESS") || (i.value = e ?? "");
}
function N(i, e, t, r) {
  var a = i.__attributes ?? (i.__attributes = {});
  a[e] !== (a[e] = t) && (e === "style" && "__styles" in i && (i.__styles = {}), e === "loading" && (i[kl] = t), t == null ? i.removeAttribute(e) : typeof t != "string" && yd(i).includes(e) ? i[e] = t : i.setAttribute(e, t));
}
var hs = /* @__PURE__ */ new Map();
function yd(i) {
  var e = hs.get(i.nodeName);
  if (e) return e;
  hs.set(i.nodeName, e = []);
  for (var t, r = i, a = Element.prototype; a !== r; ) {
    t = Qs(r);
    for (var n in t)
      t[n].set && e.push(n);
    r = On(r);
  }
  return e;
}
function Ut(i, e, t, r) {
  var a = i.__styles ?? (i.__styles = {});
  a[e] !== t && (a[e] = t, t == null ? i.style.removeProperty(e) : i.style.setProperty(e, t, ""));
}
function fs(i, e, t = e) {
  cd(i, "input", (r) => {
    var a = r ? i.defaultValue : i.value;
    if (a = qi(i) ? Yi(a) : a, t(a), a !== (a = e())) {
      var n = i.selectionStart, s = i.selectionEnd;
      i.value = a ?? "", s !== null && (i.selectionStart = n, i.selectionEnd = Math.min(s, i.value.length));
    }
  }), // If we are hydrating and the value has since changed,
  // then use the updated value from the input instead.
  // If defaultValue is set, then value == defaultValue
  // TODO Svelte 6: remove input.value check and set to empty string?
  gr(e) == null && i.value && t(qi(i) ? Yi(i.value) : i.value), Dn(() => {
    var r = e();
    qi(i) && r === Yi(i.value) || i.type === "date" && !r && !i.value || r !== i.value && (i.value = r ?? "");
  });
}
function qi(i) {
  var e = i.type;
  return e === "number" || e === "range";
}
function Yi(i) {
  return i === "" ? null : +i;
}
function vs(i, e) {
  return i === e || (i == null ? void 0 : i[ma]) === e;
}
function Vt(i = {}, e, t, r) {
  return Bi(() => {
    var a, n;
    return Dn(() => {
      a = n, n = [], gr(() => {
        i !== t(...n) && (e(i, ...n), a && vs(t(...a), i) && e(null, ...a));
      });
    }), () => {
      Ei(() => {
        n && vs(t(...n), i) && e(null, ...n);
      });
    };
  }), i;
}
function gs(i, e) {
  ud(window, ["resize"], () => Fn(() => e(window[i])));
}
function In(i) {
  Yt === null && od(), Qt(() => {
    const e = gr(i);
    if (typeof e == "function") return (
      /** @type {() => void} */
      e
    );
  });
}
function er(i, e, t, r) {
  var a;
  a = /** @type {V} */
  i[e];
  var n = (
    /** @type {V} */
    r
  ), s = !0, o = () => (s && (s = !1, n = /** @type {V} */
  r), n);
  a === void 0 && r !== void 0 && (a = o());
  var l;
  return l = () => {
    var p = (
      /** @type {V} */
      i[e]
    );
    return p === void 0 ? o() : (s = !0, p);
  }, l;
}
const _d = "5";
typeof window < "u" && (window.__svelte || (window.__svelte = { v: /* @__PURE__ */ new Set() })).v.add(_d);
const ms = {
  /** Gremory house style: white on near-black, with a crimson BONUS button */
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
    tile: "#e0263f",
    tileInk: "#ffffff",
    on: "#b81d33"
  }
}, Ad = (i) => typeof i == "string" ? ms[i] : i ?? ms.gremory, Sd = (i) => [
  `--hud-accent:${i.accent}`,
  `--hud-accent-ink:${i.accentInk}`,
  `--hud-accent-soft:${i.accentSoft}`,
  `--hud-surface:${i.surface}`,
  `--hud-raised:${i.surfaceRaised}`,
  `--hud-line:${i.line}`,
  `--hud-text:${i.text}`,
  `--hud-muted:${i.muted}`,
  `--hud-danger:${i.danger}`,
  `--hud-success:${i.success}`,
  `--hud-glow:${i.glow}`,
  `--hud-neon:${i.neon ?? i.accent}`,
  `--hud-glyph:${i.glyph ?? i.accentInk}`,
  `--hud-glyph-active:${i.glyphActive ?? i.glyph ?? i.accentInk}`,
  ...i.titleFont ? [`--hud-title-font:'${i.titleFont}'`, `--hud-title-weight:${i.titleWeight ?? 400}`] : [],
  `--gh-font:${i.titleFont ? `'${i.titleFont}',` : ""}'Arial Black','Segoe UI Black',Impact,sans-serif`,
  `--gh-font-k:${i.titleScale ?? 1}`,
  `--gh-font-w:${i.titleWidth ?? 0.82}`,
  `--gh-tile:${i.tile ?? i.accent}`,
  `--gh-tile-ink:${i.tileInk ?? "#08070a"}`,
  `--gh-card:${i.card ?? "#0f0d13"}`,
  `--gh-edge:${i.edge ?? "#ffffff"}`,
  `--gh-on:${i.on ?? "#35617f"}`,
  `--gh-buy:${i.buy ?? "#ffcf4a"}`
].join(";");
function Mr(i) {
  if (i === void 0)
    throw new ReferenceError("this hasn't been initialised - super() hasn't been called");
  return i;
}
function co(i, e) {
  i.prototype = Object.create(e.prototype), i.prototype.constructor = i, i.__proto__ = e;
}
/*!
 * GSAP 3.15.1
 * https://gsap.com
 *
 * @license Copyright 2008-2026, GreenSock. All rights reserved.
 * Subject to the terms at https://gsap.com/standard-license
 * @author: Jack Doyle, jack@greensock.com
*/
var nr = {
  autoSleep: 120,
  force3D: "auto",
  nullTargetWarn: 1,
  units: {
    lineHeight: ""
  }
}, Na = {
  duration: 0.5,
  overwrite: !1,
  delay: 0
}, Rn, Tt, tt, hr = 1e8, Ve = 1 / hr, cn = Math.PI * 2, zd = cn / 4, Md = 0, ho = Math.sqrt, Td = Math.cos, Cd = Math.sin, St = function(e) {
  return typeof e == "string";
}, ot = function(e) {
  return typeof e == "function";
}, Lr = function(e) {
  return typeof e == "number";
}, Hn = function(e) {
  return typeof e > "u";
}, zr = function(e) {
  return typeof e == "object";
}, Wt = function(e) {
  return e !== !1;
}, Nn = function() {
  return typeof window < "u";
}, ti = function(e) {
  return ot(e) || St(e);
}, fo = typeof ArrayBuffer == "function" && ArrayBuffer.isView || function() {
}, Ot = Array.isArray, Ed = /random\([^)]+\)/g, Od = /,\s*/g, bs = /(?:-?\.?\d|\.)+/gi, vo = /[-+=.]*\d+[.e\-+]*\d*[e\-+]*\d*/g, va = /[-+=.]*\d+[.e-]*\d*[a-z%]*/g, Wi = /[-+=.]*\d+\.?\d*(?:e-|e\+)?\d*/gi, go = /[+-]=-?[.\d]+/, Pd = /[^,'"\[\]\s]+/gi, Ld = /^[+\-=e\s\d]*\d+[.\d]*([a-z]*|%)\s*$/i, nt, kr, hn, Un, sr = {}, mi = {}, mo, bo = function(e) {
  return (mi = ya(e, sr)) && jt;
}, Qn = function(e, t) {
  return console.warn("Invalid property", e, "set to", t, "Missing plugin? gsap.registerPlugin()");
}, Ua = function(e, t) {
  return !t && console.warn(e);
}, xo = function(e, t) {
  return e && (sr[e] = t) && mi && (mi[e] = t) || sr;
}, Qa = function() {
  return 0;
}, Dd = {
  suppressEvents: !0,
  isStart: !0,
  kill: !1
}, oi = {
  suppressEvents: !0,
  kill: !1
}, Bd = {
  suppressEvents: !0
}, Vn = {}, Wr = [], fn = {}, wo, $t = {}, Gi = {}, xs = 30, li = [], qn = "", Yn = function(e) {
  var t = e[0], r, a;
  if (zr(t) || ot(t) || (e = [e]), !(r = (t._gsap || {}).harness)) {
    for (a = li.length; a-- && !li[a].targetTest(t); )
      ;
    r = li[a];
  }
  for (a = e.length; a--; )
    e[a] && (e[a]._gsap || (e[a]._gsap = new Qo(e[a], r))) || e.splice(a, 1);
  return e;
}, na = function(e) {
  return e._gsap || Yn(fr(e))[0]._gsap;
}, ko = function(e, t, r) {
  return (r = e[t]) && ot(r) ? e[t]() : Hn(r) && e.getAttribute && e.getAttribute(t) || r;
}, Gt = function(e, t) {
  return (e = e.split(",")).forEach(t) || e;
}, vt = function(e) {
  return Math.round(e * 1e5) / 1e5 || 0;
}, it = function(e) {
  return Math.round(e * 1e7) / 1e7 || 0;
}, ba = function(e, t) {
  var r = t.charAt(0), a = parseFloat(t.substr(2));
  return e = parseFloat(e), r === "+" ? e + a : r === "-" ? e - a : r === "*" ? e * a : e / a;
}, Fd = function(e, t) {
  for (var r = t.length, a = 0; e.indexOf(t[a]) < 0 && ++a < r; )
    ;
  return a < r;
}, bi = function() {
  var e = Wr.length, t = Wr.slice(0), r, a;
  for (fn = {}, Wr.length = 0, r = 0; r < e; r++)
    a = t[r], a && a._lazy && (a.render(a._lazy[0], a._lazy[1], !0)._lazy = 0);
}, Wn = function(e) {
  return !!(e._initted || e._startAt || e.add);
}, yo = function(e, t, r, a) {
  Wr.length && !Tt && bi(), e.render(t, r, !!(Tt && t < 0 && Wn(e))), Wr.length && !Tt && bi();
}, _o = function(e) {
  var t = parseFloat(e);
  return (t || t === 0) && (e + "").match(Pd).length < 2 ? t : St(e) ? e.trim() : e;
}, Ao = function(e) {
  return e;
}, or = function(e, t) {
  for (var r in t)
    r in e || (e[r] = t[r]);
  return e;
}, Id = function(e) {
  return function(t, r) {
    for (var a in r)
      a in t || a === "duration" && e || a === "ease" || (t[a] = r[a]);
  };
}, ya = function(e, t) {
  for (var r in t)
    e[r] = t[r];
  return e;
}, ws = function i(e, t) {
  for (var r in t)
    r !== "__proto__" && r !== "constructor" && r !== "prototype" && (e[r] = zr(t[r]) ? i(e[r] || (e[r] = {}), t[r]) : t[r]);
  return e;
}, xi = function(e, t) {
  var r = {}, a;
  for (a in e)
    a in t || (r[a] = e[a]);
  return r;
}, Fa = function(e) {
  var t = e.parent || nt, r = e.keyframes ? Id(Ot(e.keyframes)) : or;
  if (Wt(e.inherit))
    for (; t; )
      r(e, t.vars.defaults), t = t.parent || t._dp;
  return e;
}, Rd = function(e, t) {
  for (var r = e.length, a = r === t.length; a && r-- && e[r] === t[r]; )
    ;
  return r < 0;
}, So = function(e, t, r, a, n) {
  var s = e[a], o;
  if (n)
    for (o = t[n]; s && s[n] > o; )
      s = s._prev;
  return s ? (t._next = s._next, s._next = t) : (t._next = e[r], e[r] = t), t._next ? t._next._prev = t : e[a] = t, t._prev = s, t.parent = t._dp = e, t;
}, Fi = function(e, t, r, a) {
  r === void 0 && (r = "_first"), a === void 0 && (a = "_last");
  var n = t._prev, s = t._next;
  n ? n._next = s : e[r] === t && (e[r] = s), s ? s._prev = n : e[a] === t && (e[a] = n), t._next = t._prev = t.parent = null;
}, jr = function(e, t) {
  e.parent && (!t || e.parent.autoRemoveChildren) && e.parent.remove && e.parent.remove(e), e._act = 0;
}, sa = function(e, t) {
  if (e && (!t || t._end > e._dur || t._start < 0))
    for (var r = e; r; )
      r._dirty = 1, r = r.parent;
  return e;
}, Hd = function(e) {
  for (var t = e.parent; t && t.parent; )
    t._dirty = 1, t.totalDuration(), t = t.parent;
  return e;
}, vn = function(e, t, r, a) {
  return e._startAt && (Tt ? e._startAt.revert(oi) : e.vars.immediateRender && !e.vars.autoRevert || e._startAt.render(t, !0, a));
}, Nd = function i(e) {
  return !e || e._ts && i(e.parent);
}, ks = function(e) {
  return e._repeat ? _a(e._tTime, e = e.duration() + e._rDelay) * e : 0;
}, _a = function(e, t) {
  var r = Math.floor(e = it(e / t));
  return e && r === e ? r - 1 : r;
}, wi = function(e, t) {
  return (e - t._start) * t._ts + (t._ts >= 0 ? 0 : t._dirty ? t.totalDuration() : t._tDur);
}, Ii = function(e) {
  return e._end = it(e._start + (e._tDur / Math.abs(e._ts || e._rts || Ve) || 0));
}, Ri = function(e, t) {
  var r = e._dp;
  return r && r.smoothChildTiming && e._ts && (e._start = it(r._time - (e._ts > 0 ? t / e._ts : ((e._dirty ? e.totalDuration() : e._tDur) - t) / -e._ts)), Ii(e), r._dirty || sa(r, e)), e;
}, zo = function(e, t) {
  var r;
  if ((t._time || !t._dur && t._initted || t._start < e._time && (t._dur || !t.add)) && (r = wi(e.rawTime(), t), (!t._dur || Ka(0, t.totalDuration(), r) - t._tTime > Ve) && t.render(r, !0)), sa(e, t)._dp && e._initted && e._time >= e._dur && e._ts) {
    if (e._dur < e.duration())
      for (r = e; r._dp; )
        r.rawTime() >= 0 && r.totalTime(r._tTime), r = r._dp;
    e._zTime = -Ve;
  }
}, yr = function(e, t, r, a) {
  return t.parent && jr(t), t._start = it((Lr(r) ? r : !r && ki(t) && (!e._last || e._last._start >= e._time) ? e._last ? e._last._start : e._time : r || e !== nt ? ur(e, r, t) : e._time) + t._delay), t._end = it(t._start + (t.totalDuration() / Math.abs(t.timeScale()) || 0)), So(e, t, "_first", "_last", e._sort ? "_start" : 0), ki(t) || (e._recent = t), a || zo(e, t), e._ts < 0 && Ri(e, e._tTime), e;
}, Mo = function(e, t) {
  return (sr.ScrollTrigger || Qn("scrollTrigger", t)) && sr.ScrollTrigger.create(t, e);
}, To = function(e, t, r, a, n) {
  if (Zn(e, t, n), !e._initted)
    return 1;
  if (!r && e._pt && !Tt && (e._dur && e.vars.lazy !== !1 || !e._dur && e.vars.lazy) && wo !== rr.frame)
    return Wr.push(e), e._lazy = [n, a], 1;
}, Ud = function i(e) {
  var t = e.parent;
  return t && t._ts && t._initted && !t._lock && (t.rawTime() < 0 || i(t));
}, ki = function(e) {
  var t = e.data;
  return t === "isFromStart" || t === "isStart";
}, Qd = function(e, t, r, a) {
  var n = e.ratio, s = t < 0 || !t && (!e._start && Ud(e) && !(!e._initted && ki(e)) || (e._ts < 0 || e._dp._ts < 0) && !ki(e)) ? 0 : 1, o = e._rDelay, l = 0, p, u, c;
  if (o && e._repeat && (l = Ka(0, e._tDur, t), u = _a(l, o), e._yoyo && u & 1 && (s = 1 - s), u !== _a(e._tTime, o) && (n = 1 - s, e.vars.repeatRefresh && e._initted && e.invalidate())), s !== n || Tt || a || e._zTime === Ve || !t && e._zTime) {
    if (!e._initted && To(e, t, a, r, l))
      return;
    for (c = e._zTime, e._zTime = t || (r ? Ve : 0), r || (r = t && !c), e.ratio = s, e._from && (s = 1 - s), e._time = 0, e._tTime = l, p = e._pt; p; )
      p.r(s, p.d), p = p._next;
    t < 0 && vn(e, t, r, !0), e._onUpdate && !r && ar(e, "onUpdate"), l && e._repeat && !r && e.parent && ar(e, "onRepeat"), (t >= e._tDur || t < 0) && e.ratio === s && (s && jr(e, 1), !r && !Tt && (ar(e, s ? "onComplete" : "onReverseComplete", !0), e._prom && e._prom()));
  } else e._zTime || (e._zTime = t);
}, Vd = function(e, t, r) {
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
}, Aa = function(e, t, r, a) {
  var n = e._repeat, s = it(t) || 0, o = e._tTime / e._tDur;
  return o && !a && (e._time *= s / e._dur), e._dur = s, e._tDur = n ? n < 0 ? 1e10 : it(s * (n + 1) + e._rDelay * n) : s, o > 0 && !a && Ri(e, e._tTime = e._tDur * o), e.parent && Ii(e), r || sa(e.parent, e), e;
}, ys = function(e) {
  return e instanceof qt ? sa(e) : Aa(e, e._dur);
}, qd = {
  _start: 0,
  endTime: Qa,
  totalDuration: Qa
}, ur = function i(e, t, r) {
  var a = e.labels, n = e._recent || qd, s = e.duration() >= hr ? n.endTime(!1) : e._dur, o, l, p;
  return St(t) && (isNaN(t) || t in a) ? (l = t.charAt(0), p = t.substr(-1) === "%", o = t.indexOf("="), l === "<" || l === ">" ? (o >= 0 && (t = t.replace(/=/, "")), (l === "<" ? n._start : n.endTime(n._repeat >= 0)) + (parseFloat(t.substr(1)) || 0) * (p ? (o < 0 ? n : r).totalDuration() / 100 : 1)) : o < 0 ? (t in a || (a[t] = s), a[t]) : (l = parseFloat(t.charAt(o - 1) + t.substr(o + 1)), p && r && (l = l / 100 * (Ot(r) ? r[0] : r).totalDuration()), o > 1 ? i(e, t.substr(0, o - 1), r) + l : s + l)) : t == null ? s : +t;
}, Ia = function(e, t, r) {
  var a = Lr(t[1]), n = (a ? 2 : 1) + (e < 2 ? 0 : 1), s = t[n], o, l;
  if (a && (s.duration = t[1]), s.parent = r, e) {
    for (o = s, l = r; l && !("immediateRender" in o); )
      o = l.vars.defaults || {}, l = Wt(l.vars.inherit) && l.parent;
    s.immediateRender = Wt(o.immediateRender), e < 2 ? s.runBackwards = 1 : s.startAt = t[n - 1];
  }
  return new wt(t[0], s, t[n + 1]);
}, $r = function(e, t) {
  return e || e === 0 ? t(e) : t;
}, Ka = function(e, t, r) {
  return r < e ? e : r > t ? t : r;
}, Et = function(e, t) {
  return !St(e) || !(t = Ld.exec(e)) ? "" : t[1];
}, Yd = function(e, t, r) {
  return $r(r, function(a) {
    return Ka(e, t, a);
  });
}, gn = [].slice, Co = function(e, t) {
  return e && zr(e) && "length" in e && (!t && !e.length || e.length - 1 in e && zr(e[0])) && !e.nodeType && e !== kr;
}, Wd = function(e, t, r) {
  return r === void 0 && (r = []), e.forEach(function(a) {
    var n;
    return St(a) && !t || Co(a, 1) ? (n = r).push.apply(n, fr(a)) : r.push(a);
  }) || r;
}, fr = function(e, t, r) {
  return tt && !t && tt.selector ? tt.selector(e) : St(e) && !r && (hn || !Sa()) ? gn.call((t || Un).querySelectorAll(e), 0) : Ot(e) ? Wd(e, r) : Co(e) ? gn.call(e, 0) : e ? [e] : [];
}, mn = function(e) {
  return e = fr(e)[0] || Ua("Invalid scope") || {}, function(t) {
    var r = e.current || e.nativeElement || e;
    return fr(t, r.querySelectorAll ? r : r === e ? Ua("Invalid scope") || Un.createElement("div") : e);
  };
}, Eo = function(e) {
  return e.sort(function() {
    return 0.5 - Math.random();
  });
}, Oo = function(e) {
  if (ot(e))
    return e;
  var t = zr(e) ? e : {
    each: e
  }, r = oa(t.ease), a = t.from || 0, n = parseFloat(t.base) || 0, s = {}, o = a > 0 && a < 1, l = isNaN(a) || o, p = t.axis, u = a, c = a;
  return St(a) ? u = c = {
    center: 0.5,
    edges: 0.5,
    end: 1
  }[a] || 0 : !o && l && (u = a[0], c = a[1]), function(h, v, g) {
    var f = (g || t).length, x = s[f], A, w, _, k, S, I, z, C, M;
    if (!x) {
      if (M = t.grid === "auto" ? 0 : (t.grid || [1, hr])[1], !M) {
        for (z = -hr; z < (z = g[M++].getBoundingClientRect().left) && M < f; )
          ;
        M < f && M--;
      }
      for (x = s[f] = [], A = l ? Math.min(M, f) * u - 0.5 : a % M, w = M === hr ? 0 : l ? f * c / M - 0.5 : a / M | 0, z = 0, C = hr, I = 0; I < f; I++)
        _ = I % M - A, k = w - (I / M | 0), x[I] = S = p ? Math.abs(p === "y" ? k : _) : ho(_ * _ + k * k), S > z && (z = S), S < C && (C = S);
      a === "random" && Eo(x), x.max = z - C, x.min = C, x.v = f = (parseFloat(t.amount) || parseFloat(t.each) * (M > f ? f - 1 : p ? p === "y" ? f / M : M : Math.max(M, f / M)) || 0) * (a === "edges" ? -1 : 1), x.b = f < 0 ? n - f : n, x.u = Et(t.amount || t.each) || 0, r = r && f < 0 ? np(r) : r;
    }
    return f = (x[h] - x.min) / x.max || 0, it(x.b + (r ? r(f) : f) * x.v) + x.u;
  };
}, bn = function(e) {
  var t = Math.pow(10, ((e + "").split(".")[1] || "").length);
  return function(r) {
    var a = it(Math.round(parseFloat(r) / e) * e * t);
    return (a - a % 1) / t + (Lr(r) ? 0 : Et(r));
  };
}, Po = function(e, t) {
  var r = Ot(e), a, n;
  return !r && zr(e) && (a = r = e.radius || hr, e.values ? (e = fr(e.values), (n = !Lr(e[0])) && (a *= a)) : e = bn(e.increment)), $r(t, r ? ot(e) ? function(s) {
    return n = e(s), Math.abs(n - s) <= a ? n : s;
  } : function(s) {
    for (var o = parseFloat(n ? s.x : s), l = parseFloat(n ? s.y : 0), p = hr, u = 0, c = e.length, h, v; c--; )
      n ? (h = e[c].x - o, v = e[c].y - l, h = h * h + v * v) : h = Math.abs(e[c] - o), h < p && (p = h, u = c);
    return u = !a || p <= a ? e[u] : s, n || u === s || Lr(s) ? u : u + Et(s);
  } : bn(e));
}, Lo = function(e, t, r, a) {
  return $r(Ot(e) ? !t : r === !0 ? !!(r = 0) : !a, function() {
    return Ot(e) ? e[~~(Math.random() * e.length)] : (r = r || 1e-5) && (a = r < 1 ? Math.pow(10, (r + "").length - 2) : 1) && Math.floor(Math.round((e - r / 2 + Math.random() * (t - e + r * 0.99)) / r) * r * a) / a;
  });
}, Gd = function() {
  for (var e = arguments.length, t = new Array(e), r = 0; r < e; r++)
    t[r] = arguments[r];
  return function(a) {
    return t.reduce(function(n, s) {
      return s(n);
    }, a);
  };
}, Zd = function(e, t) {
  return function(r) {
    return e(parseFloat(r)) + (t || Et(r));
  };
}, Jd = function(e, t, r) {
  return Bo(e, t, 0, 1, r);
}, Do = function(e, t, r) {
  return $r(r, function(a) {
    return e[~~t(a)];
  });
}, jd = function i(e, t, r) {
  var a = t - e;
  return Ot(e) ? Do(e, i(0, e.length), t) : $r(r, function(n) {
    return (a + (n - e) % a) % a + e;
  });
}, Xd = function i(e, t, r) {
  var a = t - e, n = a * 2;
  return Ot(e) ? Do(e, i(0, e.length - 1), t) : $r(r, function(s) {
    return s = (n + (s - e) % n) % n || 0, e + (s > a ? n - s : s);
  });
}, Va = function(e) {
  return e.replace(Ed, function(t) {
    var r = t.indexOf("[") + 1, a = t.substring(r || 7, r ? t.indexOf("]") : t.length - 1).split(Od);
    return Lo(r ? a : +a[0], r ? 0 : +a[1], +a[2] || 1e-5);
  });
}, Bo = function(e, t, r, a, n) {
  var s = t - e, o = a - r;
  return $r(n, function(l) {
    return r + ((l - e) / s * o || 0);
  });
}, Kd = function i(e, t, r, a) {
  var n = isNaN(e + t) ? 0 : function(v) {
    return (1 - v) * e + v * t;
  };
  if (!n) {
    var s = St(e), o = {}, l, p, u, c, h;
    if (r === !0 && (a = 1) && (r = null), s)
      e = {
        p: e
      }, t = {
        p: t
      };
    else if (Ot(e) && !Ot(t)) {
      for (u = [], c = e.length, h = c - 2, p = 1; p < c; p++)
        u.push(i(e[p - 1], e[p]));
      c--, n = function(g) {
        g *= c;
        var f = Math.min(h, ~~g);
        return u[f](g - f);
      }, r = t;
    } else a || (e = ya(Ot(e) ? [] : {}, e));
    if (!u) {
      for (l in t)
        Gn.call(o, e, l, "get", t[l]);
      n = function(g) {
        return Xn(g, o) || (s ? e.p : e);
      };
    }
  }
  return $r(r, n);
}, _s = function(e, t, r) {
  var a = e.labels, n = hr, s, o, l;
  for (s in a)
    o = a[s] - t, o < 0 == !!r && o && n > (o = Math.abs(o)) && (l = s, n = o);
  return l;
}, ar = function(e, t, r) {
  var a = e.vars, n = a[t], s = tt, o = e._ctx, l, p, u;
  if (n)
    return l = a[t + "Params"], p = a.callbackScope || e, r && Wr.length && bi(), o && (tt = o), u = l ? n.apply(p, l) : n.call(p), tt = s, u;
}, La = function(e) {
  return jr(e), e.scrollTrigger && e.scrollTrigger.kill(!!Tt), e.progress() < 1 && ar(e, "onInterrupt"), e;
}, ga, Fo = [], Io = function(e) {
  if (e)
    if (e = !e.name && e.default || e, Nn() || e.headless) {
      var t = e.name, r = ot(e), a = t && !r && e.init ? function() {
        this._props = [];
      } : e, n = {
        init: Qa,
        render: Xn,
        add: Gn,
        kill: vp,
        modifier: fp,
        rawVars: 0
      }, s = {
        targetTest: 0,
        get: 0,
        getSetter: jn,
        aliases: {},
        register: 0
      };
      if (Sa(), e !== a) {
        if ($t[t])
          return;
        or(a, or(xi(e, n), s)), ya(a.prototype, ya(n, xi(e, s))), $t[a.prop = t] = a, e.targetTest && (li.push(a), Vn[t] = 1), t = (t === "css" ? "CSS" : t.charAt(0).toUpperCase() + t.substr(1)) + "Plugin";
      }
      xo(t, a), e.register && e.register(jt, a, Zt);
    } else
      Fo.push(e);
}, Ge = 255, Da = {
  aqua: [0, Ge, Ge],
  lime: [0, Ge, 0],
  silver: [192, 192, 192],
  black: [0, 0, 0],
  maroon: [128, 0, 0],
  teal: [0, 128, 128],
  blue: [0, 0, Ge],
  navy: [0, 0, 128],
  white: [Ge, Ge, Ge],
  olive: [128, 128, 0],
  yellow: [Ge, Ge, 0],
  orange: [Ge, 165, 0],
  gray: [128, 128, 128],
  purple: [128, 0, 128],
  green: [0, 128, 0],
  red: [Ge, 0, 0],
  pink: [Ge, 192, 203],
  cyan: [0, Ge, Ge],
  transparent: [Ge, Ge, Ge, 0]
}, Zi = function(e, t, r) {
  return e += e < 0 ? 1 : e > 1 ? -1 : 0, (e * 6 < 1 ? t + (r - t) * e * 6 : e < 0.5 ? r : e * 3 < 2 ? t + (r - t) * (2 / 3 - e) * 6 : t) * Ge + 0.5 | 0;
}, Ro = function(e, t, r) {
  var a = e ? Lr(e) ? [e >> 16, e >> 8 & Ge, e & Ge] : 0 : Da.black, n, s, o, l, p, u, c, h, v, g;
  if (!a) {
    if (e.substr(-1) === "," && (e = e.substr(0, e.length - 1)), Da[e])
      a = Da[e];
    else if (e.charAt(0) === "#") {
      if (e.length < 6 && (n = e.charAt(1), s = e.charAt(2), o = e.charAt(3), e = "#" + n + n + s + s + o + o + (e.length === 5 ? e.charAt(4) + e.charAt(4) : "")), e.length === 9)
        return a = parseInt(e.substr(1, 6), 16), [a >> 16, a >> 8 & Ge, a & Ge, parseInt(e.substr(7), 16) / 255];
      e = parseInt(e.substr(1), 16), a = [e >> 16, e >> 8 & Ge, e & Ge];
    } else if (e.substr(0, 3) === "hsl") {
      if (a = g = e.match(bs), !t)
        l = +a[0] % 360 / 360, p = +a[1] / 100, u = +a[2] / 100, s = u <= 0.5 ? u * (p + 1) : u + p - u * p, n = u * 2 - s, a.length > 3 && (a[3] *= 1), a[0] = Zi(l + 1 / 3, n, s), a[1] = Zi(l, n, s), a[2] = Zi(l - 1 / 3, n, s);
      else if (~e.indexOf("="))
        return a = e.match(vo), r && a.length < 4 && (a[3] = 1), a;
    } else
      a = e.match(bs) || Da.transparent;
    a = a.map(Number);
  }
  return t && !g && (n = a[0] / Ge, s = a[1] / Ge, o = a[2] / Ge, c = Math.max(n, s, o), h = Math.min(n, s, o), u = (c + h) / 2, c === h ? l = p = 0 : (v = c - h, p = u > 0.5 ? v / (2 - c - h) : v / (c + h), l = c === n ? (s - o) / v + (s < o ? 6 : 0) : c === s ? (o - n) / v + 2 : (n - s) / v + 4, l *= 60), a[0] = ~~(l + 0.5), a[1] = ~~(p * 100 + 0.5), a[2] = ~~(u * 100 + 0.5)), r && a.length < 4 && (a[3] = 1), a;
}, Ho = function(e) {
  var t = [], r = [], a = -1;
  return e.split(Gr).forEach(function(n) {
    var s = n.match(va) || [];
    t.push.apply(t, s), r.push(a += s.length + 1);
  }), t.c = r, t;
}, As = function(e, t, r) {
  var a = "", n = (e + a).match(Gr), s = t ? "hsla(" : "rgba(", o = 0, l, p, u, c;
  if (!n)
    return e;
  if (n = n.map(function(h) {
    return (h = Ro(h, t, 1)) && s + (t ? h[0] + "," + h[1] + "%," + h[2] + "%," + h[3] : h.join(",")) + ")";
  }), r && (u = Ho(e), l = r.c, l.join(a) !== u.c.join(a)))
    for (p = e.replace(Gr, "1").split(va), c = p.length - 1; o < c; o++)
      a += p[o] + (~l.indexOf(o) ? n.shift() || s + "0,0,0,0)" : (u.length ? u : n.length ? n : r).shift());
  if (!p)
    for (p = e.split(Gr), c = p.length - 1; o < c; o++)
      a += p[o] + n[o];
  return a + p[c];
}, Gr = function() {
  var i = "(?:\\b(?:(?:rgb|rgba|hsl|hsla)\\(.+?\\))|\\B#(?:[0-9a-f]{3,4}){1,2}\\b", e;
  for (e in Da)
    i += "|" + e + "\\b";
  return new RegExp(i + ")", "gi");
}(), $d = /hsl[a]?\(/, No = function(e) {
  var t = e.join(" "), r;
  if (Gr.lastIndex = 0, Gr.test(t))
    return r = $d.test(t), e[1] = As(e[1], r), e[0] = As(e[0], r, Ho(e[1])), !0;
}, qa, rr = function() {
  var i = Date.now, e = 500, t = 33, r = i(), a = r, n = 1e3 / 240, s = n, o = [], l, p, u, c, h, v, g = function f(x) {
    var A = i() - a, w = x === !0, _, k, S, I;
    if ((A > e || A < 0) && (r += A - t), a += A, S = a - r, _ = S - s, (_ > 0 || w) && (I = ++c.frame, h = S - c.time * 1e3, c.time = S = S / 1e3, s += _ + (_ >= n ? 0 : n - _), k = 1), w || (l = p(f)), k)
      for (v = 0; v < o.length; v++)
        o[v](S, h, I, x);
  };
  return c = {
    time: 0,
    frame: 0,
    tick: function() {
      g(!0);
    },
    deltaRatio: function(x) {
      return h / (1e3 / (x || 60));
    },
    wake: function() {
      mo && (!hn && Nn() && (kr = hn = window, Un = kr.document || {}, sr.gsap = jt, (kr.gsapVersions || (kr.gsapVersions = [])).push(jt.version), bo(mi || kr.GreenSockGlobals || !kr.gsap && kr || {}), Fo.forEach(Io)), u = typeof requestAnimationFrame < "u" && requestAnimationFrame, l && c.sleep(), p = u || function(x) {
        return setTimeout(x, s - c.time * 1e3 + 1 | 0);
      }, qa = 1, g(2));
    },
    sleep: function() {
      (u ? cancelAnimationFrame : clearTimeout)(l), qa = 0, p = Qa;
    },
    lagSmoothing: function(x, A) {
      e = x || 1 / 0, t = Math.min(A || 33, e);
    },
    fps: function(x) {
      n = 1e3 / (x || 240), s = c.time * 1e3 + n;
    },
    add: function(x, A, w) {
      var _ = A ? function(k, S, I, z) {
        x(k, S, I, z), c.remove(_);
      } : x;
      return c.remove(x), o[w ? "unshift" : "push"](_), Sa(), _;
    },
    remove: function(x, A) {
      ~(A = o.indexOf(x)) && o.splice(A, 1) && v >= A && v--;
    },
    _listeners: o
  }, c;
}(), Sa = function() {
  return !qa && rr.wake();
}, Oe = {}, ep = /^[\d.\-M][\d.\-,\s]/, tp = /["']/g, rp = function(e) {
  for (var t = {}, r = e.substr(1, e.length - 3).split(":"), a = r[0], n = 1, s = r.length, o, l, p; n < s; n++)
    l = r[n], o = n !== s - 1 ? l.lastIndexOf(",") : l.length, p = l.substr(0, o), t[a] = isNaN(p) ? p.replace(tp, "").trim() : +p, a = l.substr(o + 1).trim();
  return t;
}, ap = function(e) {
  var t = e.indexOf("(") + 1, r = e.indexOf(")"), a = e.indexOf("(", t);
  return e.substring(t, ~a && a < r ? e.indexOf(")", r + 1) : r);
}, ip = function(e) {
  var t = (e + "").split("("), r = Oe[t[0]];
  return r && t.length > 1 && r.config ? r.config.apply(null, ~e.indexOf("{") ? [rp(t[1])] : ap(e).split(",").map(_o)) : Oe._CE && ep.test(e) ? Oe._CE("", e) : r;
}, np = function(e) {
  return function(t) {
    return 1 - e(1 - t);
  };
}, oa = function(e, t) {
  return e && (ot(e) ? e : Oe[e] || ip(e)) || t;
}, ua = function(e, t, r, a) {
  r === void 0 && (r = function(l) {
    return 1 - t(1 - l);
  }), a === void 0 && (a = function(l) {
    return l < 0.5 ? t(l * 2) / 2 : 1 - t((1 - l) * 2) / 2;
  });
  var n = {
    easeIn: t,
    easeOut: r,
    easeInOut: a
  }, s;
  return Gt(e, function(o) {
    Oe[o] = sr[o] = n, Oe[s = o.toLowerCase()] = r;
    for (var l in n)
      Oe[s + (l === "easeIn" ? ".in" : l === "easeOut" ? ".out" : ".inOut")] = Oe[o + "." + l] = n[l];
  }), n;
}, Uo = function(e) {
  return function(t) {
    return t < 0.5 ? (1 - e(1 - t * 2)) / 2 : 0.5 + e((t - 0.5) * 2) / 2;
  };
}, Ji = function i(e, t, r) {
  var a = t >= 1 ? t : 1, n = (r || (e ? 0.3 : 0.45)) / (t < 1 ? t : 1), s = n / cn * (Math.asin(1 / a) || 0), o = function(u) {
    return u === 1 ? 1 : a * Math.pow(2, -10 * u) * Cd((u - s) * n) + 1;
  }, l = e === "out" ? o : e === "in" ? function(p) {
    return 1 - o(1 - p);
  } : Uo(o);
  return n = cn / n, l.config = function(p, u) {
    return i(e, p, u);
  }, l;
}, ji = function i(e, t) {
  t === void 0 && (t = 1.70158);
  var r = function(s) {
    return s ? --s * s * ((t + 1) * s + t) + 1 : 0;
  }, a = e === "out" ? r : e === "in" ? function(n) {
    return 1 - r(1 - n);
  } : Uo(r);
  return a.config = function(n) {
    return i(e, n);
  }, a;
};
Gt("Linear,Quad,Cubic,Quart,Quint,Strong", function(i, e) {
  var t = e < 5 ? e + 1 : e;
  ua(i + ",Power" + (t - 1), e ? function(r) {
    return Math.pow(r, t);
  } : function(r) {
    return r;
  }, function(r) {
    return 1 - Math.pow(1 - r, t);
  }, function(r) {
    return r < 0.5 ? Math.pow(r * 2, t) / 2 : 1 - Math.pow((1 - r) * 2, t) / 2;
  });
});
Oe.Linear.easeNone = Oe.none = Oe.Linear.easeIn;
ua("Elastic", Ji("in"), Ji("out"), Ji());
(function(i, e) {
  var t = 1 / e, r = 2 * t, a = 2.5 * t, n = function(o) {
    return o < t ? i * o * o : o < r ? i * Math.pow(o - 1.5 / e, 2) + 0.75 : o < a ? i * (o -= 2.25 / e) * o + 0.9375 : i * Math.pow(o - 2.625 / e, 2) + 0.984375;
  };
  ua("Bounce", function(s) {
    return 1 - n(1 - s);
  }, n);
})(7.5625, 2.75);
ua("Expo", function(i) {
  return Math.pow(2, 10 * (i - 1)) * i + i * i * i * i * i * i * (1 - i);
});
ua("Circ", function(i) {
  return -(ho(1 - i * i) - 1);
});
ua("Sine", function(i) {
  return i === 1 ? 1 : -Td(i * zd) + 1;
});
ua("Back", ji("in"), ji("out"), ji());
Oe.SteppedEase = Oe.steps = sr.SteppedEase = {
  config: function(e, t) {
    e === void 0 && (e = 1);
    var r = 1 / e, a = e + (t ? 0 : 1), n = t ? 1 : 0, s = 1 - Ve;
    return function(o) {
      return ((a * Ka(0, s, o) | 0) + n) * r;
    };
  }
};
Na.ease = Oe["quad.out"];
Gt("onComplete,onUpdate,onStart,onRepeat,onReverseComplete,onInterrupt", function(i) {
  return qn += i + "," + i + "Params,";
});
var Qo = function(e, t) {
  this.id = Md++, e._gsap = this, this.target = e, this.harness = t, this.get = t ? t.get : ko, this.set = t ? t.getSetter : jn;
}, Ya = /* @__PURE__ */ function() {
  function i(t) {
    this.vars = t, this._delay = +t.delay || 0, (this._repeat = t.repeat === 1 / 0 ? -2 : t.repeat || 0) && (this._rDelay = t.repeatDelay || 0, this._yoyo = !!t.yoyo || !!t.yoyoEase), this._ts = 1, Aa(this, +t.duration, 1, 1), this.data = t.data, tt && (this._ctx = tt, tt.data.push(this)), qa || rr.wake();
  }
  var e = i.prototype;
  return e.delay = function(r) {
    return r || r === 0 ? (this.parent && this.parent.smoothChildTiming && this.startTime(this._start + r - this._delay), this._delay = r, this) : this._delay;
  }, e.duration = function(r) {
    return arguments.length ? this.totalDuration(this._repeat > 0 ? r + (r + this._rDelay) * this._repeat : r) : this.totalDuration() && this._dur;
  }, e.totalDuration = function(r) {
    return arguments.length ? (this._dirty = 0, Aa(this, this._repeat < 0 ? r : (r - this._repeat * this._rDelay) / (this._repeat + 1))) : this._tDur;
  }, e.totalTime = function(r, a) {
    if (Sa(), !arguments.length)
      return this._tTime;
    var n = this._dp;
    if (n && n.smoothChildTiming && this._ts) {
      for (Ri(this, r), !n._dp || n.parent || zo(n, this); n && n.parent; )
        n.parent._time !== n._start + (n._ts >= 0 ? n._tTime / n._ts : (n.totalDuration() - n._tTime) / -n._ts) && n.totalTime(n._tTime, !0), n = n.parent;
      !this.parent && this._dp.autoRemoveChildren && (this._ts > 0 && r < this._tDur || this._ts < 0 && r > 0 || !this._tDur && !r) && yr(this._dp, this, this._start - this._delay);
    }
    return (this._tTime !== r || !this._dur && !a || this._initted && Math.abs(this._zTime) === Ve || !this._initted && this._dur && r || !r && !this._initted && (this.add || this._ptLookup)) && (this._ts || (this._pTime = r), yo(this, r, a)), this;
  }, e.time = function(r, a) {
    return arguments.length ? this.totalTime(Math.min(this.totalDuration(), r + ks(this)) % (this._dur + this._rDelay) || (r ? this._dur : 0), a) : this._time;
  }, e.totalProgress = function(r, a) {
    return arguments.length ? this.totalTime(this.totalDuration() * r, a) : this.totalDuration() ? Math.min(1, this._tTime / this._tDur) : this.rawTime() >= 0 && this._initted ? 1 : 0;
  }, e.progress = function(r, a) {
    return arguments.length ? this.totalTime(this.duration() * (this._yoyo && !(this.iteration() & 1) ? 1 - r : r) + ks(this), a) : this.duration() ? Math.min(1, this._time / this._dur) : this.rawTime() > 0 ? 1 : 0;
  }, e.iteration = function(r, a) {
    var n = this.duration() + this._rDelay;
    return arguments.length ? this.totalTime(this._time + (r - 1) * n, a) : this._repeat ? _a(this._tTime, n) + 1 : 1;
  }, e.timeScale = function(r, a) {
    if (!arguments.length)
      return this._rts === -Ve ? 0 : this._rts;
    if (this._rts === r)
      return this;
    var n = this.parent && this._ts ? wi(this.parent._time, this) : this._tTime, s = this._rts < 0;
    this._rts = +r || 0, this._ts = this._ps || r === -Ve ? 0 : this._rts;
    var o = this.totalDuration();
    return (s !== this._rts < 0 || n > 0 && n < o) && this.totalTime(Ka(-Math.abs(this._delay), o, n), a !== !1), Ii(this), Hd(this);
  }, e.paused = function(r) {
    if (!arguments.length)
      return this._ps;
    if (this._ps !== r)
      if (this._ps = r, r)
        this._pTime = this._tTime || Math.max(-this._delay, this.rawTime()), this._ts = this._act = 0;
      else {
        Sa(), this._ts = this._rts;
        var a = this.parent && !this.parent.smoothChildTiming ? this.rawTime() : this._tTime || this._pTime, n = this.progress() === 1 && Math.abs(this._zTime) !== Ve, s;
        if (n)
          for (this._tTime -= Ve, s = this._first; s; ) {
            if (!s._dur && s._zTime < 0 && s._ts && s._start <= a + Ve) {
              n = !1;
              break;
            }
            s = s._next;
          }
        this.totalTime(a, n);
      }
    return this;
  }, e.startTime = function(r) {
    if (arguments.length) {
      this._start = it(r);
      var a = this.parent || this._dp;
      return a && (a._sort || !this.parent) && yr(a, this, this._start - this._delay), this;
    }
    return this._start;
  }, e.endTime = function(r) {
    return this._start + (Wt(r) ? this.totalDuration() : this.duration()) / Math.abs(this._ts || 1);
  }, e.rawTime = function(r) {
    var a = this.parent || this._dp;
    return a ? r && (!this._ts || this._repeat && this._time && this.totalProgress() < 1) ? this._tTime % (this._dur + this._rDelay) : this._ts ? wi(a.rawTime(r), this) : this._tTime : this._tTime;
  }, e.revert = function(r) {
    r === void 0 && (r = Bd);
    var a = Tt;
    return Tt = r, Wn(this) && (this.timeline && this.timeline.revert(r), this.totalTime(-0.01, r.suppressEvents)), this.data !== "nested" && r.kill !== !1 && this.kill(), Tt = a, this;
  }, e.globalTime = function(r) {
    for (var a = this, n = arguments.length ? r : a.rawTime(); a; )
      n = a._start + n / (Math.abs(a._ts) || 1), a = a._dp;
    return !this.parent && this._sat ? this._sat.globalTime(r) : n;
  }, e.repeat = function(r) {
    return arguments.length ? (this._repeat = r === 1 / 0 ? -2 : r, ys(this)) : this._repeat === -2 ? 1 / 0 : this._repeat;
  }, e.repeatDelay = function(r) {
    if (arguments.length) {
      var a = this._time;
      return this._rDelay = r, ys(this), a ? this.time(a) : this;
    }
    return this._rDelay;
  }, e.yoyo = function(r) {
    return arguments.length ? (this._yoyo = r, this) : this._yoyo;
  }, e.seek = function(r, a) {
    return this.totalTime(ur(this, r), Wt(a));
  }, e.restart = function(r, a) {
    return this.play().totalTime(r ? -this._delay : 0, Wt(a)), this._dur || (this._zTime = -Ve), this;
  }, e.play = function(r, a) {
    return r != null && this.seek(r, a), this.reversed(!1).paused(!1);
  }, e.reverse = function(r, a) {
    return r != null && this.seek(r || this.totalDuration(), a), this.reversed(!0).paused(!1);
  }, e.pause = function(r, a) {
    return r != null && this.seek(r, a), this.paused(!0);
  }, e.resume = function() {
    return this.paused(!1);
  }, e.reversed = function(r) {
    return arguments.length ? (!!r !== this.reversed() && this.timeScale(-this._rts || (r ? -Ve : 0)), this) : this._rts < 0;
  }, e.invalidate = function() {
    return this._initted = this._act = 0, this._zTime = -Ve, this;
  }, e.isActive = function() {
    var r = this.parent || this._dp, a = this._start, n;
    return !!(!r || this._ts && this._initted && r.isActive() && (n = r.rawTime(!0)) >= a && n < this.endTime(!0) - Ve);
  }, e.eventCallback = function(r, a, n) {
    var s = this.vars;
    return arguments.length > 1 ? (a ? (s[r] = a, n && (s[r + "Params"] = n), r === "onUpdate" && (this._onUpdate = a)) : delete s[r], this) : s[r];
  }, e.then = function(r) {
    var a = this, n = a._prom;
    return new Promise(function(s) {
      var o = ot(r) ? r : Ao, l = function() {
        var u = a.then;
        a.then = null, n && n(), ot(o) && (o = o(a)) && (o.then || o === a) && (a.then = u), s(o), a.then = u;
      };
      a._initted && a.totalProgress() === 1 && a._ts >= 0 || !a._tTime && a._ts < 0 ? l() : a._prom = l;
    });
  }, e.kill = function() {
    La(this);
  }, i;
}();
or(Ya.prototype, {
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
  _zTime: -Ve,
  _prom: 0,
  _ps: !1,
  _rts: 1
});
var qt = /* @__PURE__ */ function(i) {
  co(e, i);
  function e(r, a) {
    var n;
    return r === void 0 && (r = {}), n = i.call(this, r) || this, n.labels = {}, n.smoothChildTiming = !!r.smoothChildTiming, n.autoRemoveChildren = !!r.autoRemoveChildren, n._sort = Wt(r.sortChildren), nt && yr(r.parent || nt, Mr(n), a), r.reversed && n.reverse(), r.paused && n.paused(!0), r.scrollTrigger && Mo(Mr(n), r.scrollTrigger), n;
  }
  var t = e.prototype;
  return t.to = function(a, n, s) {
    return Ia(0, arguments, this), this;
  }, t.from = function(a, n, s) {
    return Ia(1, arguments, this), this;
  }, t.fromTo = function(a, n, s, o) {
    return Ia(2, arguments, this), this;
  }, t.set = function(a, n, s) {
    return n.duration = 0, n.parent = this, Fa(n).repeatDelay || (n.repeat = 0), n.immediateRender = !!n.immediateRender, new wt(a, n, ur(this, s), 1), this;
  }, t.call = function(a, n, s) {
    return yr(this, wt.delayedCall(0, a, n), s);
  }, t.staggerTo = function(a, n, s, o, l, p, u) {
    return s.duration = n, s.stagger = s.stagger || o, s.onComplete = p, s.onCompleteParams = u, s.parent = this, new wt(a, s, ur(this, l)), this;
  }, t.staggerFrom = function(a, n, s, o, l, p, u) {
    return s.runBackwards = 1, Fa(s).immediateRender = Wt(s.immediateRender), this.staggerTo(a, n, s, o, l, p, u);
  }, t.staggerFromTo = function(a, n, s, o, l, p, u, c) {
    return o.startAt = s, Fa(o).immediateRender = Wt(o.immediateRender), this.staggerTo(a, n, o, l, p, u, c);
  }, t.render = function(a, n, s) {
    var o = this._time, l = this._dirty ? this.totalDuration() : this._tDur, p = this._dur, u = a <= 0 ? 0 : it(a), c = this._zTime < 0 != a < 0 && (this._initted || !p), h, v, g, f, x, A, w, _, k, S, I, z;
    if (this !== nt && u > l && a >= 0 && (u = l), u !== this._tTime || s || c) {
      if (o !== this._time && p && (u += this._time - o, a += this._time - o), h = u, k = this._start, _ = this._ts, A = !_, c && (p || (o = this._zTime), (a || !n) && (this._zTime = a)), this._repeat) {
        if (I = this._yoyo, x = p + this._rDelay, this._repeat < -1 && a < 0)
          return this.totalTime(x * 100 + a, n, s);
        if (h = it(u % x), u === l ? (f = this._repeat, h = p) : (S = it(u / x), f = ~~S, f && f === S && (h = p, f--), h > p && (h = p)), S = _a(this._tTime, x), !o && this._tTime && S !== f && this._tTime - S * x - this._dur <= 0 && (S = f), I && f & 1 && (h = p - h, z = 1), f !== S && !this._lock) {
          var C = I && S & 1, M = C === (I && f & 1);
          if (f < S && (C = !C), o = C ? 0 : u % p ? p : u, this._lock = 1, this.render(o || (z ? 0 : it(f * x)), n, !p)._lock = 0, this._tTime = u, !n && this.parent && ar(this, "onRepeat"), this.vars.repeatRefresh && !z && (this.invalidate()._lock = 1, S = f), o && o !== this._time || A !== !this._ts || this.vars.onRepeat && !this.parent && !this._act)
            return this;
          if (p = this._dur, l = this._tDur, M && (this._lock = 2, o = C ? p : -1e-4, this.render(o, !0), this.vars.repeatRefresh && !z && this.invalidate()), this._lock = 0, !this._ts && !A)
            return this;
        }
      }
      if (this._hasPause && !this._forcing && this._lock < 2 && (w = Vd(this, it(o), it(h)), w && (u -= h - (h = w._start))), this._tTime = u, this._time = h, this._act = !!_, this._initted || (this._onUpdate = this.vars.onUpdate, this._initted = 1, this._zTime = a, o = 0), !o && u && p && !n && !S && (ar(this, "onStart"), this._tTime !== u))
        return this;
      if (h >= o && a >= 0)
        for (v = this._first; v; ) {
          if (g = v._next, (v._act || h >= v._start) && v._ts && w !== v) {
            if (v.parent !== this)
              return this.render(a, n, s);
            if (v.render(v._ts > 0 ? (h - v._start) * v._ts : (v._dirty ? v.totalDuration() : v._tDur) + (h - v._start) * v._ts, n, s), h !== this._time || !this._ts && !A) {
              w = 0, g && (u += this._zTime = -Ve);
              break;
            }
          }
          v = g;
        }
      else {
        v = this._last;
        for (var B = a < 0 ? a : h; v; ) {
          if (g = v._prev, (v._act || B <= v._end) && v._ts && w !== v) {
            if (v.parent !== this)
              return this.render(a, n, s);
            if (v.render(v._ts > 0 ? (B - v._start) * v._ts : (v._dirty ? v.totalDuration() : v._tDur) + (B - v._start) * v._ts, n, s || Tt && Wn(v)), h !== this._time || !this._ts && !A) {
              w = 0, g && (u += this._zTime = B ? -Ve : Ve);
              break;
            }
          }
          v = g;
        }
      }
      if (w && !n && (this.pause(), w.render(h >= o ? 0 : -Ve)._zTime = h >= o ? 1 : -1, this._ts))
        return this._start = k, Ii(this), this.render(a, n, s);
      this._onUpdate && !n && ar(this, "onUpdate", !0), (u === l && this._tTime >= this.totalDuration() || !u && o) && (k === this._start || Math.abs(_) !== Math.abs(this._ts)) && (this._lock || ((a || !p) && (u === l && this._ts > 0 || !u && this._ts < 0) && jr(this, 1), !n && !(a < 0 && !o) && (u || o || !l) && (ar(this, u === l && a >= 0 ? "onComplete" : "onReverseComplete", !0), this._prom && !(u < l && this.timeScale() > 0) && this._prom())));
    }
    return this;
  }, t.add = function(a, n) {
    var s = this;
    if (Lr(n) || (n = ur(this, n, a)), !(a instanceof Ya)) {
      if (Ot(a))
        return a.forEach(function(o) {
          return s.add(o, n);
        }), this;
      if (St(a))
        return this.addLabel(a, n);
      if (ot(a))
        a = wt.delayedCall(0, a);
      else
        return this;
    }
    return this !== a ? yr(this, a, n) : this;
  }, t.getChildren = function(a, n, s, o) {
    a === void 0 && (a = !0), n === void 0 && (n = !0), s === void 0 && (s = !0), o === void 0 && (o = -hr);
    for (var l = [], p = this._first; p; )
      p._start >= o && (p instanceof wt ? n && l.push(p) : (s && l.push(p), a && l.push.apply(l, p.getChildren(!0, n, s)))), p = p._next;
    return l;
  }, t.getById = function(a) {
    for (var n = this.getChildren(1, 1, 1), s = n.length; s--; )
      if (n[s].vars.id === a)
        return n[s];
  }, t.remove = function(a) {
    return St(a) ? this.removeLabel(a) : ot(a) ? this.killTweensOf(a) : (a.parent === this && Fi(this, a), a === this._recent && (this._recent = this._last), sa(this));
  }, t.totalTime = function(a, n) {
    return arguments.length ? (this._forcing = 1, !this._dp && this._ts && (this._start = it(rr.time - (this._ts > 0 ? a / this._ts : (this.totalDuration() - a) / -this._ts))), i.prototype.totalTime.call(this, a, n), this._forcing = 0, this) : this._tTime;
  }, t.addLabel = function(a, n) {
    return this.labels[a] = ur(this, n), this;
  }, t.removeLabel = function(a) {
    return delete this.labels[a], this;
  }, t.addPause = function(a, n, s) {
    var o = wt.delayedCall(0, n || Qa, s);
    return o.data = "isPause", this._hasPause = 1, yr(this, o, ur(this, a));
  }, t.removePause = function(a) {
    var n = this._first;
    for (a = ur(this, a); n; )
      n._start === a && n.data === "isPause" && jr(n), n = n._next;
  }, t.killTweensOf = function(a, n, s) {
    for (var o = this.getTweensOf(a, s), l = o.length; l--; )
      Vr !== o[l] && o[l].kill(a, n);
    return this;
  }, t.getTweensOf = function(a, n) {
    for (var s = [], o = fr(a), l = this._first, p = Lr(n), u; l; )
      l instanceof wt ? Fd(l._targets, o) && (p ? (!Vr || l._initted && l._ts) && l.globalTime(0) <= n && l.globalTime(l.totalDuration()) > n : !n || l.isActive()) && s.push(l) : (u = l.getTweensOf(o, n)).length && s.push.apply(s, u), l = l._next;
    return s;
  }, t.tweenTo = function(a, n) {
    n = n || {};
    var s = this, o = ur(s, a), l = n, p = l.startAt, u = l.onStart, c = l.onStartParams, h = l.immediateRender, v, g = wt.to(s, or({
      ease: n.ease || "none",
      lazy: !1,
      immediateRender: !1,
      time: o,
      overwrite: "auto",
      duration: n.duration || Math.abs((o - (p && "time" in p ? p.time : s._time)) / s.timeScale()) || Ve,
      onStart: function() {
        if (s.pause(), !v) {
          var x = n.duration || Math.abs((o - (p && "time" in p ? p.time : s._time)) / s.timeScale());
          g._dur !== x && Aa(g, x, 0, 1).render(g._time, !0, !0), v = 1;
        }
        u && u.apply(g, c || []);
      }
    }, n));
    return h ? g.render(0) : g;
  }, t.tweenFromTo = function(a, n, s) {
    return this.tweenTo(n, or({
      startAt: {
        time: ur(this, a)
      }
    }, s));
  }, t.recent = function() {
    return this._recent;
  }, t.nextLabel = function(a) {
    return a === void 0 && (a = this._time), _s(this, ur(this, a));
  }, t.previousLabel = function(a) {
    return a === void 0 && (a = this._time), _s(this, ur(this, a), 1);
  }, t.currentLabel = function(a) {
    return arguments.length ? this.seek(a, !0) : this.previousLabel(this._time + Ve);
  }, t.shiftChildren = function(a, n, s) {
    s === void 0 && (s = 0);
    var o = this._first, l = this.labels, p;
    for (a = it(a); o; )
      o._start >= s && (o._start += a, o._end += a), o = o._next;
    if (n)
      for (p in l)
        l[p] >= s && (l[p] += a);
    return sa(this);
  }, t.invalidate = function(a) {
    var n = this._first;
    for (this._lock = 0; n; )
      n.invalidate(a), n = n._next;
    return i.prototype.invalidate.call(this, a);
  }, t.clear = function(a) {
    a === void 0 && (a = !0);
    for (var n = this._first, s; n; )
      s = n._next, this.remove(n), n = s;
    return this._dp && (this._time = this._tTime = this._pTime = 0), a && (this.labels = {}), sa(this);
  }, t.totalDuration = function(a) {
    var n = 0, s = this, o = s._last, l = hr, p, u, c;
    if (arguments.length)
      return s.timeScale((s._repeat < 0 ? s.duration() : s.totalDuration()) / (s.reversed() ? -a : a));
    if (s._dirty) {
      for (c = s.parent; o; )
        p = o._prev, o._dirty && o.totalDuration(), u = o._start, u > l && s._sort && o._ts && !s._lock ? (s._lock = 1, yr(s, o, u - o._delay, 1)._lock = 0) : l = u, u < 0 && o._ts && (n -= u, (!c && !s._dp || c && c.smoothChildTiming) && (s._start += it(u / s._ts), s._time -= u, s._tTime -= u), s.shiftChildren(-u, !1, -1 / 0), l = 0), o._end > n && o._ts && (n = o._end), o = p;
      Aa(s, s === nt && s._time > n ? s._time : n, 1, 1), s._dirty = 0;
    }
    return s._tDur;
  }, e.updateRoot = function(a) {
    if (nt._ts && (yo(nt, wi(a, nt)), wo = rr.frame), rr.frame >= xs) {
      xs += nr.autoSleep || 120;
      var n = nt._first;
      if ((!n || !n._ts) && nr.autoSleep && rr._listeners.length < 2) {
        for (; n && !n._ts; )
          n = n._next;
        n || rr.sleep();
      }
    }
  }, e;
}(Ya);
or(qt.prototype, {
  _lock: 0,
  _hasPause: 0,
  _forcing: 0
});
var sp = function(e, t, r, a, n, s, o) {
  var l = new Zt(this._pt, e, t, 0, 1, Go, null, n), p = 0, u = 0, c, h, v, g, f, x, A, w;
  for (l.b = r, l.e = a, r += "", a += "", (A = ~a.indexOf("random(")) && (a = Va(a)), s && (w = [r, a], s(w, e, t), r = w[0], a = w[1]), h = r.match(Wi) || []; c = Wi.exec(a); )
    g = c[0], f = a.substring(p, c.index), v ? v = (v + 1) % 5 : f.substr(-5) === "rgba(" && (v = 1), g !== h[u++] && (x = parseFloat(h[u - 1]) || 0, l._pt = {
      _next: l._pt,
      p: f || u === 1 ? f : ",",
      //note: SVG spec allows omission of comma/space when a negative sign is wedged between two numbers, like 2.5-5.3 instead of 2.5,-5.3 but when tweening, the negative value may switch to positive, so we insert the comma just in case.
      s: x,
      c: g.charAt(1) === "=" ? ba(x, g) - x : parseFloat(g) - x,
      m: v && v < 4 ? Math.round : 0
    }, p = Wi.lastIndex);
  return l.c = p < a.length ? a.substring(p, a.length) : "", l.fp = o, (go.test(a) || A) && (l.e = 0), this._pt = l, l;
}, Gn = function(e, t, r, a, n, s, o, l, p, u) {
  ot(a) && (a = a(n || 0, e, s));
  var c = e[t], h = r !== "get" ? r : ot(c) ? p ? e[t.indexOf("set") || !ot(e["get" + t.substr(3)]) ? t : "get" + t.substr(3)](p) : e[t]() : c, v = ot(c) ? p ? up : Yo : Jn, g;
  if (St(a) && (~a.indexOf("random(") && (a = Va(a)), a.charAt(1) === "=" && (g = ba(h, a) + (Et(h) || 0), (g || g === 0) && (a = g))), !u || h !== a || xn)
    return !isNaN(h * a) && a !== "" ? (g = new Zt(this._pt, e, t, +h || 0, a - (h || 0), typeof c == "boolean" ? hp : Wo, 0, v), p && (g.fp = p), o && g.modifier(o, this, e), this._pt = g) : (!c && !(t in e) && Qn(t, a), sp.call(this, e, t, h, a, v, l || nr.stringFilter, p));
}, op = function(e, t, r, a, n) {
  if (ot(e) && (e = Ra(e, n, t, r, a)), !zr(e) || e.style && e.nodeType || Ot(e) || fo(e))
    return St(e) ? Ra(e, n, t, r, a) : e;
  var s = {}, o;
  for (o in e)
    s[o] = Ra(e[o], n, t, r, a);
  return s;
}, Vo = function(e, t, r, a, n, s) {
  var o, l, p, u;
  if ($t[e] && (o = new $t[e]()).init(n, o.rawVars ? t[e] : op(t[e], a, n, s, r), r, a, s) !== !1 && (r._pt = l = new Zt(r._pt, n, e, 0, 1, o.render, o, 0, o.priority), r !== ga))
    for (p = r._ptLookup[r._targets.indexOf(n)], u = o._props.length; u--; )
      p[o._props[u]] = l;
  return o;
}, Vr, xn, Zn = function i(e, t, r) {
  var a = e.vars, n = a.ease, s = a.startAt, o = a.immediateRender, l = a.lazy, p = a.onUpdate, u = a.runBackwards, c = a.yoyoEase, h = a.keyframes, v = a.autoRevert, g = e._dur, f = e._startAt, x = e._targets, A = e.parent, w = A && A.data === "nested" ? A.vars.targets : x, _ = e._overwrite === "auto" && !Rn, k = e.timeline, S = a.easeReverse || c, I, z, C, M, B, Q, q, W, X, E, L, P, U;
  if (k && (!h || !n) && (n = "none"), e._ease = oa(n, Na.ease), e._rEase = S && (oa(S) || e._ease), e._from = !k && !!a.runBackwards, e._from && (e.ratio = 1), !k || h && !a.stagger) {
    if (W = x[0] ? na(x[0]).harness : 0, P = W && a[W.prop], I = xi(a, Vn), f && (f._zTime < 0 && f.progress(1), t < 0 && u && o && !v ? f.render(-1, !0) : f.revert(u && g ? oi : Dd), f._lazy = 0), s) {
      if (jr(e._startAt = wt.set(x, or({
        data: "isStart",
        overwrite: !1,
        parent: A,
        immediateRender: !0,
        lazy: !f && Wt(l),
        startAt: null,
        delay: 0,
        onUpdate: p && function() {
          return ar(e, "onUpdate");
        },
        stagger: 0
      }, s))), e._startAt._dp = 0, e._startAt._sat = e, t < 0 && (Tt || !o && !v) && e._startAt.revert(oi), o && g && t <= 0 && r <= 0) {
        t && (e._zTime = t);
        return;
      }
    } else if (u && g && !f) {
      if (t && (o = !1), C = or({
        overwrite: !1,
        data: "isFromStart",
        //we tag the tween with as "isFromStart" so that if [inside a plugin] we need to only do something at the very END of a tween, we have a way of identifying this tween as merely the one that's setting the beginning values for a "from()" tween. For example, clearProps in CSSPlugin should only get applied at the very END of a tween and without this tag, from(...{height:100, clearProps:"height", delay:1}) would wipe the height at the beginning of the tween and after 1 second, it'd kick back in.
        lazy: o && !f && Wt(l),
        immediateRender: o,
        //zero-duration tweens render immediately by default, but if we're not specifically instructed to render this tween immediately, we should skip this and merely _init() to record the starting values (rendering them immediately would push them to completion which is wasteful in that case - we'd have to render(-1) immediately after)
        stagger: 0,
        parent: A
        //ensures that nested tweens that had a stagger are handled properly, like gsap.from(".class", {y: gsap.utils.wrap([-100,100]), stagger: 0.5})
      }, I), P && (C[W.prop] = P), jr(e._startAt = wt.set(x, C)), e._startAt._dp = 0, e._startAt._sat = e, t < 0 && (Tt ? e._startAt.revert(oi) : e._startAt.render(-1, !0)), e._zTime = t, !o)
        i(e._startAt, Ve, Ve);
      else if (!t)
        return;
    }
    for (e._pt = e._ptCache = 0, l = g && Wt(l) || l && !g, z = 0; z < x.length; z++) {
      if (B = x[z], q = B._gsap || Yn(x)[z]._gsap, e._ptLookup[z] = E = {}, fn[q.id] && Wr.length && bi(), L = w === x ? z : w.indexOf(B), W && (X = new W()).init(B, P || I, e, L, w) !== !1 && (e._pt = M = new Zt(e._pt, B, X.name, 0, 1, X.render, X, 0, X.priority), X._props.forEach(function(G) {
        E[G] = M;
      }), X.priority && (Q = 1)), !W || P)
        for (C in I)
          $t[C] && (X = Vo(C, I, e, L, B, w)) ? X.priority && (Q = 1) : E[C] = M = Gn.call(e, B, C, "get", I[C], L, w, 0, a.stringFilter);
      e._op && e._op[z] && e.kill(B, e._op[z]), _ && e._pt && (Vr = e, nt.killTweensOf(B, E, e.globalTime(t)), U = !e.parent, Vr = 0), e._pt && l && (fn[q.id] = 1);
    }
    Q && Zo(e), e._onInit && e._onInit(e);
  }
  e._onUpdate = p, e._initted = (!e._op || e._pt) && !U, h && t <= 0 && k.render(hr, !0, !0);
}, lp = function(e, t, r, a, n, s, o, l) {
  var p = (e._pt && e._ptCache || (e._ptCache = {}))[t], u, c, h, v;
  if (!p)
    for (p = e._ptCache[t] = [], h = e._ptLookup, v = e._targets.length; v--; ) {
      if (u = h[v][t], u && u.d && u.d._pt)
        for (u = u.d._pt; u && u.p !== t && u.fp !== t; )
          u = u._next;
      if (!u)
        return xn = 1, e.vars[t] = "+=0", Zn(e, o), xn = 0, l ? Ua(t + " not eligible for reset. Try splitting into individual properties") : 1;
      p.push(u);
    }
  for (v = p.length; v--; )
    c = p[v], u = c._pt || c, u.s = (a || a === 0) && !n ? a : u.s + (a || 0) + s * u.c, u.c = r - u.s, c.e && (c.e = vt(r) + Et(c.e)), c.b && (c.b = u.s + Et(c.b));
}, dp = function(e, t) {
  var r = e[0] ? na(e[0]).harness : 0, a = r && r.aliases, n, s, o, l;
  if (!a)
    return t;
  n = ya({}, t);
  for (s in a)
    if (s in n)
      for (l = a[s].split(","), o = l.length; o--; )
        n[l[o]] = n[s];
  return n;
}, pp = function(e, t, r, a) {
  var n = t.ease || a || "power1.inOut", s, o;
  if (Ot(t))
    o = r[e] || (r[e] = []), t.forEach(function(l, p) {
      return o.push({
        t: p / (t.length - 1) * 100,
        v: l,
        e: n
      });
    });
  else
    for (s in t)
      o = r[s] || (r[s] = []), s === "ease" || o.push({
        t: parseFloat(e),
        v: t[s],
        e: n
      });
}, Ra = function(e, t, r, a, n) {
  return ot(e) ? e.call(t, r, a, n) : St(e) && ~e.indexOf("random(") ? Va(e) : e;
}, yi = qn + "repeat,repeatDelay,yoyo,repeatRefresh,yoyoEase,easeReverse,autoRevert", qo = {};
Gt(yi + ",id,stagger,delay,duration,paused,scrollTrigger", function(i) {
  return qo[i] = 1;
});
yi = yi.split(",");
var wt = /* @__PURE__ */ function(i) {
  co(e, i);
  function e(r, a, n, s) {
    var o;
    typeof a == "number" && (n.duration = a, a = n, n = null), o = i.call(this, s ? a : Fa(a)) || this;
    var l = o.vars, p = l.duration, u = l.delay, c = l.immediateRender, h = l.stagger, v = l.overwrite, g = l.keyframes, f = l.defaults, x = l.scrollTrigger, A = a.parent || nt, w = (Ot(r) || fo(r) ? Lr(r[0]) : "length" in a) ? [r] : fr(r), _, k, S, I, z, C, M, B;
    if (o._targets = w.length ? Yn(w) : Ua("GSAP target " + r + " not found. https://gsap.com", !nr.nullTargetWarn) || [], o._ptLookup = [], o._overwrite = v, g || h || ti(p) || ti(u)) {
      a = o.vars;
      var Q = a.easeReverse || a.yoyoEase;
      if (_ = o.timeline = new qt({
        data: "nested",
        defaults: f || {},
        targets: A && A.data === "nested" ? A.vars.targets : w
      }), _.kill(), _.parent = _._dp = Mr(o), _._start = 0, h || ti(p) || ti(u)) {
        if (I = w.length, M = h && Oo(h), zr(h))
          for (z in h)
            ~yi.indexOf(z) && (B || (B = {}), B[z] = h[z]);
        for (k = 0; k < I; k++)
          S = xi(a, qo), S.stagger = 0, Q && (S.easeReverse = Q), B && ya(S, B), C = w[k], S.duration = +Ra(p, Mr(o), k, C, w), S.delay = (+Ra(u, Mr(o), k, C, w) || 0) - o._delay, !h && I === 1 && S.delay && (o._delay = u = S.delay, o._start += u, S.delay = 0), _.to(C, S, M ? M(k, C, w) : 0), _._ease = Oe.none;
        _.duration() ? p = u = 0 : o.timeline = 0;
      } else if (g) {
        Fa(or(_.vars.defaults, {
          ease: "none"
        })), _._ease = oa(g.ease || a.ease || "none");
        var q = 0, W, X, E;
        if (Ot(g))
          g.forEach(function(L) {
            return _.to(w, L, ">");
          }), _.duration();
        else {
          S = {};
          for (z in g)
            z === "ease" || z === "easeEach" || pp(z, g[z], S, g.easeEach);
          for (z in S)
            for (W = S[z].sort(function(L, P) {
              return L.t - P.t;
            }), q = 0, k = 0; k < W.length; k++)
              X = W[k], E = {
                ease: X.e,
                duration: (X.t - (k ? W[k - 1].t : 0)) / 100 * p
              }, E[z] = X.v, _.to(w, E, q), q += E.duration;
          _.duration() < p && _.to({}, {
            duration: p - _.duration()
          });
        }
      }
      p || o.duration(p = _.duration());
    } else
      o.timeline = 0;
    return v === !0 && !Rn && (Vr = Mr(o), nt.killTweensOf(w), Vr = 0), yr(A, Mr(o), n), a.reversed && o.reverse(), a.paused && o.paused(!0), (c || !p && !g && o._start === it(A._time) && Wt(c) && Nd(Mr(o)) && A.data !== "nested") && (o._tTime = -Ve, o.render(Math.max(0, -u) || 0)), x && Mo(Mr(o), x), o;
  }
  var t = e.prototype;
  return t.render = function(a, n, s) {
    var o = this._time, l = this._tDur, p = this._dur, u = a < 0, c = a > l - Ve && !u ? l : a < Ve ? 0 : a, h, v, g, f, x, A, w, _;
    if (!p)
      Qd(this, a, n, s);
    else if (c !== this._tTime || !a || s || !this._initted && this._tTime || this._startAt && this._zTime < 0 !== u || this._lazy) {
      if (h = c, _ = this.timeline, this._repeat) {
        if (f = p + this._rDelay, this._repeat < -1 && u)
          return this.totalTime(f * 100 + a, n, s);
        if (h = it(c % f), c === l ? (g = this._repeat, h = p) : (x = it(c / f), g = ~~x, g && g === x ? (h = p, g--) : h > p && (h = p)), A = this._yoyo && g & 1, A && (h = p - h), x = _a(this._tTime, f), h === o && !s && this._initted && g === x)
          return this._tTime = c, this;
        g !== x && this.vars.repeatRefresh && !A && !this._lock && h !== f && this._initted && (this._lock = s = 1, this.render(it(f * g), !0).invalidate()._lock = 0);
      }
      if (!this._initted) {
        if (To(this, u ? a : h, s, n, c))
          return this._tTime = 0, this;
        if (o !== this._time && !(s && this.vars.repeatRefresh && g !== x))
          return this;
        if (p !== this._dur)
          return this.render(a, n, s);
      }
      if (this._rEase) {
        var k = h < o;
        if (k !== this._inv) {
          var S = k ? o : p - o;
          this._inv = k, this._from && (this.ratio = 1 - this.ratio), this._invRatio = this.ratio, this._invTime = o, this._invRecip = S ? (k ? -1 : 1) / S : 0, this._invScale = k ? -this.ratio : 1 - this.ratio, this._invEase = k ? this._rEase : this._ease;
        }
        this.ratio = w = this._invRatio + this._invScale * this._invEase((h - this._invTime) * this._invRecip);
      } else
        this.ratio = w = this._ease(h / p);
      if (this._from && (this.ratio = w = 1 - w), this._tTime = c, this._time = h, !this._act && this._ts && (this._act = 1, this._lazy = 0), !o && c && !n && !x && (ar(this, "onStart"), this._tTime !== c))
        return this;
      for (v = this._pt; v; )
        v.r(w, v.d), v = v._next;
      _ && _.render(a < 0 ? a : _._dur * _._ease(h / this._dur), n, s) || this._startAt && (this._zTime = a), this._onUpdate && !n && (u && vn(this, a, n, s), ar(this, "onUpdate")), this._repeat && g !== x && this.vars.onRepeat && !n && this.parent && ar(this, "onRepeat"), (c === this._tDur || !c) && this._tTime === c && (u && !this._onUpdate && vn(this, a, !0, !0), (a || !p) && (c === this._tDur && this._ts > 0 || !c && this._ts < 0) && jr(this, 1), !n && !(u && !o) && (c || o || A) && (ar(this, c === l ? "onComplete" : "onReverseComplete", !0), this._prom && !(c < l && this.timeScale() > 0) && this._prom()));
    }
    return this;
  }, t.targets = function() {
    return this._targets;
  }, t.invalidate = function(a) {
    return (!a || !this.vars.runBackwards) && (this._startAt = 0), this._pt = this._op = this._onUpdate = this._lazy = this.ratio = 0, this._ptLookup = [], this.timeline && this.timeline.invalidate(a), i.prototype.invalidate.call(this, a);
  }, t.resetTo = function(a, n, s, o, l) {
    qa || rr.wake(), this._ts || this.play();
    var p = Math.min(this._dur, (this._dp._time - this._start) * this._ts), u;
    return this._initted || Zn(this, p), u = this._ease(p / this._dur), lp(this, a, n, s, o, u, p, l) ? this.resetTo(a, n, s, o, 1) : (Ri(this, 0), this.parent || So(this._dp, this, "_first", "_last", this._dp._sort ? "_start" : 0), this.render(0));
  }, t.kill = function(a, n) {
    if (n === void 0 && (n = "all"), !a && (!n || n === "all"))
      return this._lazy = this._pt = 0, this.parent ? La(this) : this.scrollTrigger && this.scrollTrigger.kill(!!Tt), this;
    if (this.timeline) {
      var s = this.timeline.totalDuration();
      return this.timeline.killTweensOf(a, n, Vr && Vr.vars.overwrite !== !0)._first || La(this), this.parent && s !== this.timeline.totalDuration() && Aa(this, this._dur * this.timeline._tDur / s, 0, 1), this;
    }
    var o = this._targets, l = a ? fr(a) : o, p = this._ptLookup, u = this._pt, c, h, v, g, f, x, A;
    if ((!n || n === "all") && Rd(o, l))
      return n === "all" && (this._pt = 0), La(this);
    for (c = this._op = this._op || [], n !== "all" && (St(n) && (f = {}, Gt(n, function(w) {
      return f[w] = 1;
    }), n = f), n = dp(o, n)), A = o.length; A--; )
      if (~l.indexOf(o[A])) {
        h = p[A], n === "all" ? (c[A] = n, g = h, v = {}) : (v = c[A] = c[A] || {}, g = n);
        for (f in g)
          x = h && h[f], x && ((!("kill" in x.d) || x.d.kill(f) === !0) && Fi(this, x, "_pt"), delete h[f]), v !== "all" && (v[f] = 1);
      }
    return this._initted && !this._pt && u && La(this), this;
  }, e.to = function(a, n) {
    return new e(a, n, arguments[2]);
  }, e.from = function(a, n) {
    return Ia(1, arguments);
  }, e.delayedCall = function(a, n, s, o) {
    return new e(n, 0, {
      immediateRender: !1,
      lazy: !1,
      overwrite: !1,
      delay: a,
      onComplete: n,
      onReverseComplete: n,
      onCompleteParams: s,
      onReverseCompleteParams: s,
      callbackScope: o
    });
  }, e.fromTo = function(a, n, s) {
    return Ia(2, arguments);
  }, e.set = function(a, n) {
    return n.duration = 0, n.repeatDelay || (n.repeat = 0), new e(a, n);
  }, e.killTweensOf = function(a, n, s) {
    return nt.killTweensOf(a, n, s);
  }, e;
}(Ya);
or(wt.prototype, {
  _targets: [],
  _lazy: 0,
  _startAt: 0,
  _op: 0,
  _onInit: 0
});
Gt("staggerTo,staggerFrom,staggerFromTo", function(i) {
  wt[i] = function() {
    var e = new qt(), t = gn.call(arguments, 0);
    return t.splice(i === "staggerFromTo" ? 5 : 4, 0, 0), e[i].apply(e, t);
  };
});
var Jn = function(e, t, r) {
  return e[t] = r;
}, Yo = function(e, t, r) {
  return e[t](r);
}, up = function(e, t, r, a) {
  return e[t](a.fp, r);
}, cp = function(e, t, r) {
  return e.setAttribute(t, r);
}, jn = function(e, t) {
  return ot(e[t]) ? Yo : Hn(e[t]) && e.setAttribute ? cp : Jn;
}, Wo = function(e, t) {
  return t.set(t.t, t.p, Math.round((t.s + t.c * e) * 1e6) / 1e6, t);
}, hp = function(e, t) {
  return t.set(t.t, t.p, !!(t.s + t.c * e), t);
}, Go = function(e, t) {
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
}, Xn = function(e, t) {
  for (var r = t._pt; r; )
    r.r(e, r.d), r = r._next;
}, fp = function(e, t, r, a) {
  for (var n = this._pt, s; n; )
    s = n._next, n.p === a && n.modifier(e, t, r), n = s;
}, vp = function(e) {
  for (var t = this._pt, r, a; t; )
    a = t._next, t.p === e && !t.op || t.op === e ? Fi(this, t, "_pt") : t.dep || (r = 1), t = a;
  return !r;
}, gp = function(e, t, r, a) {
  a.mSet(e, t, a.m.call(a.tween, r, a.mt), a);
}, Zo = function(e) {
  for (var t = e._pt, r, a, n, s; t; ) {
    for (r = t._next, a = n; a && a.pr > t.pr; )
      a = a._next;
    (t._prev = a ? a._prev : s) ? t._prev._next = t : n = t, (t._next = a) ? a._prev = t : s = t, t = r;
  }
  e._pt = n;
}, Zt = /* @__PURE__ */ function() {
  function i(t, r, a, n, s, o, l, p, u) {
    this.t = r, this.s = n, this.c = s, this.p = a, this.r = o || Wo, this.d = l || this, this.set = p || Jn, this.pr = u || 0, this._next = t, t && (t._prev = this);
  }
  var e = i.prototype;
  return e.modifier = function(r, a, n) {
    this.mSet = this.mSet || this.set, this.set = gp, this.m = r, this.mt = n, this.tween = a;
  }, i;
}();
Gt(qn + "parent,duration,ease,delay,overwrite,runBackwards,startAt,yoyo,immediateRender,repeat,repeatDelay,data,paused,reversed,lazy,callbackScope,stringFilter,id,yoyoEase,stagger,inherit,repeatRefresh,keyframes,autoRevert,scrollTrigger,easeReverse", function(i) {
  return Vn[i] = 1;
});
sr.TweenMax = sr.TweenLite = wt;
sr.TimelineLite = sr.TimelineMax = qt;
nt = new qt({
  sortChildren: !1,
  defaults: Na,
  autoRemoveChildren: !0,
  id: "root",
  smoothChildTiming: !0
});
nr.stringFilter = No;
var la = [], di = {}, mp = [], Ss = 0, bp = 0, Xi = function(e) {
  return (di[e] || mp).map(function(t) {
    return t();
  });
}, Wa = function() {
  var e = Date.now(), t = [];
  e - Ss > 2 && (Xi("matchMediaInit"), la.forEach(function(r) {
    var a = r.queries, n = r.conditions, s, o, l, p;
    for (o in a)
      s = kr.matchMedia(a[o]).matches, s && (l = 1), s !== n[o] && (n[o] = s, p = 1);
    p && (r.revert(), l && t.push(r));
  }), Xi("matchMediaRevert"), t.forEach(function(r) {
    return r.onMatch(r, function(a) {
      return r.add(null, a);
    });
  }), Ss = e, Xi("matchMedia"));
}, Jo = /* @__PURE__ */ function() {
  function i(t, r) {
    this.selector = r && mn(r), this.data = [], this._r = [], this.isReverted = !1, this.id = bp++, t && this.add(t);
  }
  var e = i.prototype;
  return e.add = function(r, a, n) {
    ot(r) && (n = a, a = r, r = ot);
    var s = this, o = function() {
      var p = tt, u = s.selector, c;
      return p && p !== s && p.data.push(s), n && (s.selector = mn(n)), tt = s, c = a.apply(s, arguments), ot(c) && s._r.push(c), tt = p, s.selector = u, s.isReverted = !1, c;
    };
    return s.last = o, r === ot ? o(s, function(l) {
      return s.add(null, l);
    }) : r ? s[r] = o : o;
  }, e.ignore = function(r) {
    var a = tt;
    tt = null, r(this), tt = a;
  }, e.getTweens = function() {
    var r = [];
    return this.data.forEach(function(a) {
      return a instanceof i ? r.push.apply(r, a.getTweens()) : a instanceof wt && !(a.parent && a.parent.data === "nested") && r.push(a);
    }), r;
  }, e.clear = function() {
    this._r.length = this.data.length = 0;
  }, e.kill = function(r, a) {
    var n = this;
    if (r ? function() {
      for (var o = n.getTweens(), l = n.data.length, p; l--; )
        p = n.data[l], p.data === "isFlip" && (p.revert(), p.getChildren(!0, !0, !1).forEach(function(u) {
          return o.splice(o.indexOf(u), 1);
        }));
      for (o.map(function(u) {
        return {
          g: u._dur || u._delay || u._sat && !u._sat.vars.immediateRender ? u.globalTime(0) : -1 / 0,
          t: u
        };
      }).sort(function(u, c) {
        return c.g - u.g || -1 / 0;
      }).forEach(function(u) {
        return u.t.revert(r);
      }), l = n.data.length; l--; )
        p = n.data[l], p instanceof qt ? p.data !== "nested" && (p.scrollTrigger && p.scrollTrigger.revert(), p.kill()) : !(p instanceof wt) && p.revert && p.revert(r);
      n._r.forEach(function(u) {
        return u(r, n);
      }), n.isReverted = !0;
    }() : this.data.forEach(function(o) {
      return o.kill && o.kill();
    }), this.clear(), a) {
      for (var s = la.length; s--; )
        la[s].id === this.id && la.splice(s, 1);
      this._mqs && this._mqs.forEach(function(o) {
        return o.removeListener ? o.removeListener(Wa) : o.removeEventListener("change", Wa);
      }), this._mqs = null;
    }
  }, e.revert = function(r) {
    this.kill(r || {});
  }, i;
}(), xp = /* @__PURE__ */ function() {
  function i(t) {
    this.contexts = [], this.scope = t, tt && tt.data.push(this);
  }
  var e = i.prototype;
  return e.add = function(r, a, n) {
    zr(r) || (r = {
      matches: r
    });
    var s = new Jo(0, n || this.scope), o = s.conditions = {}, l, p, u;
    tt && !s.selector && (s.selector = tt.selector), this.contexts.push(s), a = s.add("onMatch", a), s.queries = r;
    for (p in r)
      p === "all" ? u = 1 : (l = kr.matchMedia(r[p]), l && (la.indexOf(s) < 0 && la.push(s), (o[p] = l.matches) && (u = 1), l.addListener ? l.addListener(Wa) : l.addEventListener("change", Wa), (s._mqs || (s._mqs = [])).push(l)));
    return u && a(s, function(c) {
      return s.add(null, c);
    }), this;
  }, e.revert = function(r) {
    this.kill(r || {});
  }, e.kill = function(r) {
    this.contexts.forEach(function(a) {
      return a.kill(r, !0);
    });
  }, i;
}(), _i = {
  registerPlugin: function() {
    for (var e = arguments.length, t = new Array(e), r = 0; r < e; r++)
      t[r] = arguments[r];
    t.forEach(function(a) {
      return Io(a);
    });
  },
  timeline: function(e) {
    return new qt(e);
  },
  getTweensOf: function(e, t) {
    return nt.getTweensOf(e, t);
  },
  getProperty: function(e, t, r, a) {
    St(e) && (e = fr(e)[0]);
    var n = na(e || {}).get, s = r ? Ao : _o;
    return r === "native" && (r = ""), e && (t ? s(($t[t] && $t[t].get || n)(e, t, r, a)) : function(o, l, p) {
      return s(($t[o] && $t[o].get || n)(e, o, l, p));
    });
  },
  quickSetter: function(e, t, r) {
    if (e = fr(e), e.length > 1) {
      var a = e.map(function(u) {
        return jt.quickSetter(u, t, r);
      }), n = a.length;
      return function(u) {
        for (var c = n; c--; )
          a[c](u);
      };
    }
    e = e[0] || {};
    var s = $t[t], o = na(e), l = o.harness && (o.harness.aliases || {})[t] || t, p = s ? function(u) {
      var c = new s();
      ga._pt = 0, c.init(e, r ? u + r : u, ga, 0, [e]), c.render(1, c), ga._pt && Xn(1, ga);
    } : o.set(e, l);
    return s ? p : function(u) {
      return p(e, l, r ? u + r : u, o, 1);
    };
  },
  quickTo: function(e, t, r) {
    var a, n = jt.to(e, or((a = {}, a[t] = "+=0.1", a.paused = !0, a.stagger = 0, a), r || {})), s = function(l, p, u) {
      return n.resetTo(t, l, p, u);
    };
    return s.tween = n, s;
  },
  isTweening: function(e) {
    return nt.getTweensOf(e, !0).length > 0;
  },
  defaults: function(e) {
    return e && e.ease && (e.ease = oa(e.ease, Na.ease)), ws(Na, e || {});
  },
  config: function(e) {
    return ws(nr, e || {});
  },
  registerEffect: function(e) {
    var t = e.name, r = e.effect, a = e.plugins, n = e.defaults, s = e.extendTimeline;
    (a || "").split(",").forEach(function(o) {
      return o && !$t[o] && !sr[o] && Ua(t + " effect requires " + o + " plugin.");
    }), Gi[t] = function(o, l, p) {
      return r(fr(o), or(l || {}, n), p);
    }, s && (qt.prototype[t] = function(o, l, p) {
      return this.add(Gi[t](o, zr(l) ? l : (p = l) && {}, this), p);
    });
  },
  registerEase: function(e, t) {
    Oe[e] = oa(t);
  },
  parseEase: function(e, t) {
    return arguments.length ? oa(e, t) : Oe;
  },
  getById: function(e) {
    return nt.getById(e);
  },
  exportRoot: function(e, t) {
    e === void 0 && (e = {});
    var r = new qt(e), a, n;
    for (r.smoothChildTiming = Wt(e.smoothChildTiming), nt.remove(r), r._dp = 0, r._time = r._tTime = nt._time, a = nt._first; a; )
      n = a._next, (t || !(!a._dur && a instanceof wt && a.vars.onComplete === a._targets[0])) && yr(r, a, a._start - a._delay), a = n;
    return yr(nt, r, 0), r;
  },
  context: function(e, t) {
    return e ? new Jo(e, t) : tt;
  },
  matchMedia: function(e) {
    return new xp(e);
  },
  matchMediaRefresh: function() {
    return la.forEach(function(e) {
      var t = e.conditions, r, a;
      for (a in t)
        t[a] && (t[a] = !1, r = 1);
      r && e.revert();
    }) || Wa();
  },
  addEventListener: function(e, t) {
    var r = di[e] || (di[e] = []);
    ~r.indexOf(t) || r.push(t);
  },
  removeEventListener: function(e, t) {
    var r = di[e], a = r && r.indexOf(t);
    a >= 0 && r.splice(a, 1);
  },
  utils: {
    wrap: jd,
    wrapYoyo: Xd,
    distribute: Oo,
    random: Lo,
    snap: Po,
    normalize: Jd,
    getUnit: Et,
    clamp: Yd,
    splitColor: Ro,
    toArray: fr,
    selector: mn,
    mapRange: Bo,
    pipe: Gd,
    unitize: Zd,
    interpolate: Kd,
    shuffle: Eo
  },
  install: bo,
  effects: Gi,
  ticker: rr,
  updateRoot: qt.updateRoot,
  plugins: $t,
  globalTimeline: nt,
  core: {
    PropTween: Zt,
    globals: xo,
    Tween: wt,
    Timeline: qt,
    Animation: Ya,
    getCache: na,
    _removeLinkedListItem: Fi,
    reverting: function() {
      return Tt;
    },
    context: function(e) {
      return e && tt && (tt.data.push(e), e._ctx = tt), tt;
    },
    suppressOverwrites: function(e) {
      return Rn = e;
    }
  }
};
Gt("to,from,fromTo,delayedCall,set,killTweensOf", function(i) {
  return _i[i] = wt[i];
});
rr.add(qt.updateRoot);
ga = _i.to({}, {
  duration: 0
});
var wp = function(e, t) {
  for (var r = e._pt; r && r.p !== t && r.op !== t && r.fp !== t; )
    r = r._next;
  return r;
}, kp = function(e, t) {
  var r = e._targets, a, n, s;
  for (a in t)
    for (n = r.length; n--; )
      s = e._ptLookup[n][a], s && (s = s.d) && (s._pt && (s = wp(s, a)), s && s.modifier && s.modifier(t[a], e, r[n], a));
}, Ki = function(e, t) {
  return {
    name: e,
    headless: 1,
    rawVars: 1,
    //don't pre-process function-based values or "random()" strings.
    init: function(a, n, s) {
      s._onInit = function(o) {
        var l, p;
        if (St(n) && (l = {}, Gt(n, function(u) {
          return l[u] = 1;
        }), n = l), t) {
          l = {};
          for (p in n)
            l[p] = t(n[p]);
          n = l;
        }
        kp(o, n);
      };
    }
  };
}, jt = _i.registerPlugin({
  name: "attr",
  init: function(e, t, r, a, n) {
    var s, o, l;
    this.tween = r;
    for (s in t)
      l = e.getAttribute(s) || "", o = this.add(e, "setAttribute", (l || 0) + "", t[s], a, n, 0, 0, s), o.op = s, o.b = l, this._props.push(s);
  },
  render: function(e, t) {
    for (var r = t._pt; r; )
      Tt ? r.set(r.t, r.p, r.b, r) : r.r(e, r.d), r = r._next;
  }
}, {
  name: "endArray",
  headless: 1,
  init: function(e, t) {
    for (var r = t.length; r--; )
      this.add(e, r, e[r] || 0, t[r], 0, 0, 0, 0, 0, 1);
  }
}, Ki("roundProps", bn), Ki("modifiers"), Ki("snap", Po)) || _i;
wt.version = qt.version = jt.version = "3.15.1";
mo = 1;
Nn() && Sa();
Oe.Power0;
Oe.Power1;
Oe.Power2;
Oe.Power3;
Oe.Power4;
Oe.Linear;
Oe.Quad;
Oe.Cubic;
Oe.Quart;
Oe.Quint;
Oe.Strong;
Oe.Elastic;
Oe.Back;
Oe.SteppedEase;
Oe.Bounce;
Oe.Sine;
Oe.Expo;
Oe.Circ;
/*!
 * CSSPlugin 3.15.1
 * https://gsap.com
 *
 * Copyright 2008-2026, GreenSock. All rights reserved.
 * Subject to the terms at https://gsap.com/standard-license
 * @author: Jack Doyle, jack@greensock.com
*/
var zs, qr, xa, Kn, ia, Ms, $n, yp = function() {
  return typeof window < "u";
}, Dr = {}, aa = 180 / Math.PI, wa = Math.PI / 180, ha = Math.atan2, Ts = 1e8, es = /([A-Z])/g, _p = /(left|right|width|margin|padding|x)/i, Ap = /[\s,\(]\S/, _r = {
  autoAlpha: "opacity,visibility",
  scale: "scaleX,scaleY",
  alpha: "opacity"
}, wn = function(e, t) {
  return t.set(t.t, t.p, Math.round((t.s + t.c * e) * 1e4) / 1e4 + t.u, t);
}, Sp = function(e, t) {
  return t.set(t.t, t.p, e === 1 ? t.e : Math.round((t.s + t.c * e) * 1e4) / 1e4 + t.u, t);
}, zp = function(e, t) {
  return t.set(t.t, t.p, e ? Math.round((t.s + t.c * e) * 1e4) / 1e4 + t.u : t.b, t);
}, Mp = function(e, t) {
  return t.set(t.t, t.p, e === 1 ? t.e : e ? Math.round((t.s + t.c * e) * 1e4) / 1e4 + t.u : t.b, t);
}, Tp = function(e, t) {
  var r = t.s + t.c * e;
  t.set(t.t, t.p, ~~(r + (r < 0 ? -0.5 : 0.5)) + t.u, t);
}, jo = function(e, t) {
  return t.set(t.t, t.p, e ? t.e : t.b, t);
}, Xo = function(e, t) {
  return t.set(t.t, t.p, e !== 1 ? t.b : t.e, t);
}, Cp = function(e, t, r) {
  return e.style[t] = r;
}, Ep = function(e, t, r) {
  return e.style.setProperty(t, r);
}, Op = function(e, t, r) {
  return e._gsap[t] = r;
}, Pp = function(e, t, r) {
  return e._gsap.scaleX = e._gsap.scaleY = r;
}, Lp = function(e, t, r, a, n) {
  var s = e._gsap;
  s.scaleX = s.scaleY = r, s.renderTransform(n, s);
}, Dp = function(e, t, r, a, n) {
  var s = e._gsap;
  s[t] = r, s.renderTransform(n, s);
}, st = "transform", Jt = st + "Origin", Bp = function i(e, t) {
  var r = this, a = this.target, n = a.style, s = a._gsap;
  if (e in Dr && n) {
    if (this.tfm = this.tfm || {}, e !== "transform")
      e = _r[e] || e, ~e.indexOf(",") ? e.split(",").forEach(function(o) {
        return r.tfm[o] = Cr(a, o);
      }) : this.tfm[e] = s.x ? s[e] : Cr(a, e), e === Jt && (this.tfm.zOrigin = s.zOrigin);
    else
      return _r.transform.split(",").forEach(function(o) {
        return i.call(r, o, t);
      });
    if (this.props.indexOf(st) >= 0)
      return;
    s.svg && (this.svgo = a.getAttribute("data-svg-origin"), this.props.push(Jt, t, "")), e = st;
  }
  (n || t) && this.props.push(e, t, n[e]);
}, Ko = function(e) {
  e.translate && (e.removeProperty("translate"), e.removeProperty("scale"), e.removeProperty("rotate"));
}, Fp = function() {
  var e = this.props, t = this.target, r = t.style, a = t._gsap, n, s;
  for (n = 0; n < e.length; n += 3)
    e[n + 1] ? e[n + 1] === 2 ? t[e[n]](e[n + 2]) : t[e[n]] = e[n + 2] : e[n + 2] ? r[e[n]] = e[n + 2] : r.removeProperty(e[n].substr(0, 2) === "--" ? e[n] : e[n].replace(es, "-$1").toLowerCase());
  if (this.tfm) {
    for (s in this.tfm)
      a[s] = this.tfm[s];
    a.svg && (a.renderTransform(), t.setAttribute("data-svg-origin", this.svgo || "")), n = $n(), (!n || !n.isStart) && !r[st] && (Ko(r), a.zOrigin && r[Jt] && (r[Jt] += " " + a.zOrigin + "px", a.zOrigin = 0, a.renderTransform()), a.uncache = 1);
  }
}, $o = function(e, t) {
  var r = {
    target: e,
    props: [],
    revert: Fp,
    save: Bp
  };
  return e._gsap || jt.core.getCache(e), t && e.style && e.nodeType && t.split(",").forEach(function(a) {
    return r.save(a);
  }), r;
}, el, kn = function(e, t) {
  var r = qr.createElementNS ? qr.createElementNS((t || "http://www.w3.org/1999/xhtml").replace(/^https/, "http"), e) : qr.createElement(e);
  return r && r.style ? r : qr.createElement(e);
}, ir = function i(e, t, r) {
  var a = getComputedStyle(e);
  return a[t] || a.getPropertyValue(t.replace(es, "-$1").toLowerCase()) || a.getPropertyValue(t) || !r && i(e, za(t) || t, 1) || "";
}, Cs = "O,Moz,ms,Ms,Webkit".split(","), za = function(e, t, r) {
  var a = t || ia, n = a.style, s = 5;
  if (e in n && !r)
    return e;
  for (e = e.charAt(0).toUpperCase() + e.substr(1); s-- && !(Cs[s] + e in n); )
    ;
  return s < 0 ? null : (s === 3 ? "ms" : s >= 0 ? Cs[s] : "") + e;
}, yn = function() {
  yp() && window.document && (zs = window, qr = zs.document, xa = qr.documentElement, ia = kn("div") || {
    style: {}
  }, kn("div"), st = za(st), Jt = st + "Origin", ia.style.cssText = "border-width:0;line-height:0;position:absolute;padding:0", el = !!za("perspective"), $n = jt.core.reverting, Kn = 1);
}, Es = function(e) {
  var t = e.ownerSVGElement, r = kn("svg", t && t.getAttribute("xmlns") || "http://www.w3.org/2000/svg"), a = e.cloneNode(!0), n;
  a.style.display = "block", r.appendChild(a), xa.appendChild(r);
  try {
    n = a.getBBox();
  } catch {
  }
  return r.removeChild(a), xa.removeChild(r), n;
}, Os = function(e, t) {
  for (var r = t.length; r--; )
    if (e.hasAttribute(t[r]))
      return e.getAttribute(t[r]);
}, tl = function(e) {
  var t, r;
  try {
    t = e.getBBox();
  } catch {
    t = Es(e), r = 1;
  }
  return t && (t.width || t.height) || r || (t = Es(e)), t && !t.width && !t.x && !t.y ? {
    x: +Os(e, ["x", "cx", "x1"]) || 0,
    y: +Os(e, ["y", "cy", "y1"]) || 0,
    width: 0,
    height: 0
  } : t;
}, rl = function(e) {
  return !!(e.getCTM && (!e.parentNode || e.ownerSVGElement) && tl(e));
}, Xr = function(e, t) {
  if (t) {
    var r = e.style, a;
    t in Dr && t !== Jt && (t = st), r.removeProperty ? (a = t.substr(0, 2), (a === "ms" || t.substr(0, 6) === "webkit") && (t = "-" + t), r.removeProperty(a === "--" ? t : t.replace(es, "-$1").toLowerCase())) : r.removeAttribute(t);
  }
}, Yr = function(e, t, r, a, n, s) {
  var o = new Zt(e._pt, t, r, 0, 1, s ? Xo : jo);
  return e._pt = o, o.b = a, o.e = n, e._props.push(r), o;
}, Ps = {
  deg: 1,
  rad: 1,
  turn: 1
}, Ip = {
  grid: 1,
  flex: 1
}, Kr = function i(e, t, r, a) {
  var n = parseFloat(r) || 0, s = (r + "").trim().substr((n + "").length) || "px", o = ia.style, l = _p.test(t), p = e.tagName.toLowerCase() === "svg", u = (p ? "client" : "offset") + (l ? "Width" : "Height"), c = 100, h = a === "px", v = a === "%", g, f, x, A;
  if (a === s || !n || Ps[a] || Ps[s])
    return n;
  if (s !== "px" && !h && (n = i(e, t, r, "px")), A = e.getCTM && rl(e), (v || s === "%") && (Dr[t] || ~t.indexOf("adius")))
    return g = A ? e.getBBox()[l ? "width" : "height"] : e[u], vt(v ? n / g * c : n / 100 * g);
  if (o[l ? "width" : "height"] = c + (h ? s : a), f = a !== "rem" && ~t.indexOf("adius") || a === "em" && e.appendChild && !p ? e : e.parentNode, A && (f = (e.ownerSVGElement || {}).parentNode), (!f || f === qr || !f.appendChild) && (f = qr.body), x = f._gsap, x && v && x.width && l && x.time === rr.time && !x.uncache)
    return vt(n / x.width * c);
  if (v && (t === "height" || t === "width")) {
    var w = e.style[t];
    e.style[t] = c + a, g = e[u], w ? e.style[t] = w : Xr(e, t);
  } else
    (v || s === "%") && !Ip[ir(f, "display")] && (o.position = ir(e, "position")), f === e && (o.position = "static"), f.appendChild(ia), g = ia[u], f.removeChild(ia), o.position = "absolute";
  return l && v && (x = na(f), x.time = rr.time, x.width = f[u]), vt(h ? g * n / c : g && n ? c / g * n : 0);
}, Cr = function(e, t, r, a) {
  var n;
  return Kn || yn(), t in _r && t !== "transform" && (t = _r[t], ~t.indexOf(",") && (t = t.split(",")[0])), Dr[t] && t !== "transform" ? (n = Za(e, a), n = t !== "transformOrigin" ? n[t] : n.svg ? n.origin : Si(ir(e, Jt)) + " " + n.zOrigin + "px") : (n = e.style[t], (!n || n === "auto" || a || ~(n + "").indexOf("calc(")) && (n = Ai[t] && Ai[t](e, t, r) || ir(e, t) || ko(e, t) || (t === "opacity" ? 1 : 0))), r && !~(n + "").trim().indexOf(" ") ? Kr(e, t, n, r) + r : n;
}, Rp = function(e, t, r, a) {
  if (!r || r === "none") {
    var n = za(t, e, 1), s = n && ir(e, n, 1);
    s && s !== r ? (t = n, r = s) : t === "borderColor" && (r = ir(e, "borderTopColor"));
  }
  var o = new Zt(this._pt, e.style, t, 0, 1, Go), l = 0, p = 0, u, c, h, v, g, f, x, A, w, _, k, S;
  if (o.b = r, o.e = a, r += "", a += "", a.substring(0, 6) === "var(--" && (a = ir(e, a.substring(4, a.indexOf(")")))), a === "auto" && (f = e.style[t], e.style[t] = a, a = ir(e, t) || a, f ? e.style[t] = f : Xr(e, t)), u = [r, a], No(u), r = u[0], a = u[1], h = r.match(va) || [], S = a.match(va) || [], S.length) {
    for (; c = va.exec(a); )
      x = c[0], w = a.substring(l, c.index), g ? g = (g + 1) % 5 : (w.substr(-5) === "rgba(" || w.substr(-5) === "hsla(") && (g = 1), x !== (f = h[p++] || "") && (v = parseFloat(f) || 0, k = f.substr((v + "").length), x.charAt(1) === "=" && (x = ba(v, x) + k), A = parseFloat(x), _ = x.substr((A + "").length), l = va.lastIndex - _.length, _ || (_ = _ || nr.units[t] || k, l === a.length && (a += _, o.e += _)), k !== _ && (v = Kr(e, t, f, _) || 0), o._pt = {
        _next: o._pt,
        p: w || p === 1 ? w : ",",
        //note: SVG spec allows omission of comma/space when a negative sign is wedged between two numbers, like 2.5-5.3 instead of 2.5,-5.3 but when tweening, the negative value may switch to positive, so we insert the comma just in case.
        s: v,
        c: A - v,
        m: g && g < 4 || t === "zIndex" ? Math.round : 0
      });
    o.c = l < a.length ? a.substring(l, a.length) : "";
  } else
    o.r = t === "display" && a === "none" ? Xo : jo;
  return go.test(a) && (o.e = 0), this._pt = o, o;
}, Ls = {
  top: "0%",
  bottom: "100%",
  left: "0%",
  right: "100%",
  center: "50%"
}, Hp = function(e) {
  var t = e.split(" "), r = t[0], a = t[1] || "50%";
  return (r === "top" || r === "bottom" || a === "left" || a === "right") && (e = r, r = a, a = e), t[0] = Ls[r] || r, t[1] = Ls[a] || a, t.join(" ");
}, Np = function(e, t) {
  if (t.tween && t.tween._time === t.tween._dur) {
    var r = t.t, a = r.style, n = t.u, s = r._gsap, o, l, p;
    if (n === "all" || n === !0)
      a.cssText = "", l = 1;
    else
      for (n = n.split(","), p = n.length; --p > -1; )
        o = n[p], Dr[o] && (l = 1, o = o === "transformOrigin" ? Jt : st), Xr(r, o);
    l && (Xr(r, st), s && (s.svg && r.removeAttribute("transform"), a.scale = a.rotate = a.translate = "none", Za(r, 1), s.uncache = 1, Ko(a)));
  }
}, Ai = {
  clearProps: function(e, t, r, a, n) {
    if (n.data !== "isFromStart") {
      var s = e._pt = new Zt(e._pt, t, r, 0, 0, Np);
      return s.u = a, s.pr = -10, s.tween = n, e._props.push(r), 1;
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
}, Ga = [1, 0, 0, 1, 0, 0], al = {}, il = function(e) {
  return e === "matrix(1, 0, 0, 1, 0, 0)" || e === "none" || !e;
}, Ds = function(e) {
  var t = ir(e, st);
  return il(t) ? Ga : t.substr(7).match(vo).map(vt);
}, ts = function(e, t) {
  var r = e._gsap || na(e), a = e.style, n = Ds(e), s, o, l, p;
  return r.svg && e.getAttribute("transform") ? (l = e.transform.baseVal.consolidate().matrix, n = [l.a, l.b, l.c, l.d, l.e, l.f], n.join(",") === "1,0,0,1,0,0" ? Ga : n) : (n === Ga && !e.offsetParent && e !== xa && !r.svg && (l = a.display, a.display = "block", s = e.parentNode, (!s || !e.offsetParent && !e.getBoundingClientRect().width) && (p = 1, o = e.nextElementSibling, xa.appendChild(e)), n = Ds(e), l ? a.display = l : Xr(e, "display"), p && (o ? s.insertBefore(e, o) : s ? s.appendChild(e) : xa.removeChild(e))), t && n.length > 6 ? [n[0], n[1], n[4], n[5], n[12], n[13]] : n);
}, _n = function(e, t, r, a, n, s) {
  var o = e._gsap, l = n || ts(e, !0), p = o.xOrigin || 0, u = o.yOrigin || 0, c = o.xOffset || 0, h = o.yOffset || 0, v = l[0], g = l[1], f = l[2], x = l[3], A = l[4], w = l[5], _ = t.split(" "), k = parseFloat(_[0]) || 0, S = parseFloat(_[1]) || 0, I, z, C, M;
  r ? l !== Ga && (z = v * x - g * f) && (C = k * (x / z) + S * (-f / z) + (f * w - x * A) / z, M = k * (-g / z) + S * (v / z) - (v * w - g * A) / z, k = C, S = M) : (I = tl(e), k = I.x + (~_[0].indexOf("%") ? k / 100 * I.width : k), S = I.y + (~(_[1] || _[0]).indexOf("%") ? S / 100 * I.height : S)), a || a !== !1 && o.smooth ? (A = k - p, w = S - u, o.xOffset = c + (A * v + w * f) - A, o.yOffset = h + (A * g + w * x) - w) : o.xOffset = o.yOffset = 0, o.xOrigin = k, o.yOrigin = S, o.smooth = !!a, o.origin = t, o.originIsAbsolute = !!r, e.style[Jt] = "0px 0px", s && (Yr(s, o, "xOrigin", p, k), Yr(s, o, "yOrigin", u, S), Yr(s, o, "xOffset", c, o.xOffset), Yr(s, o, "yOffset", h, o.yOffset)), e.setAttribute("data-svg-origin", k + " " + S);
}, Za = function(e, t) {
  var r = e._gsap || new Qo(e);
  if ("x" in r && !t && !r.uncache)
    return r;
  var a = e.style, n = r.scaleX < 0, s = "px", o = "deg", l = getComputedStyle(e), p = ir(e, Jt) || "0", u, c, h, v, g, f, x, A, w, _, k, S, I, z, C, M, B, Q, q, W, X, E, L, P, U, G, V, le, ue, fe, ve, ge;
  return u = c = h = f = x = A = w = _ = k = 0, v = g = 1, r.svg = !!(e.getCTM && rl(e)), l.translate && ((l.translate !== "none" || l.scale !== "none" || l.rotate !== "none") && (a[st] = (l.translate !== "none" ? "translate3d(" + (l.translate + " 0 0").split(" ").slice(0, 3).join(", ") + ") " : "") + (l.rotate !== "none" ? "rotate(" + l.rotate + ") " : "") + (l.scale !== "none" ? "scale(" + l.scale.split(" ").join(",") + ") " : "") + (l[st] !== "none" ? l[st] : "")), a.scale = a.rotate = a.translate = "none"), z = ts(e, r.svg), r.svg && (r.uncache ? (U = e.getBBox(), p = r.xOrigin - U.x + "px " + (r.yOrigin - U.y) + "px", P = "") : P = !t && e.getAttribute("data-svg-origin"), _n(e, P || p, !!P || r.originIsAbsolute, r.smooth !== !1, z)), S = r.xOrigin || 0, I = r.yOrigin || 0, z !== Ga && (Q = z[0], q = z[1], W = z[2], X = z[3], u = E = z[4], c = L = z[5], z.length === 6 ? (v = Math.sqrt(Q * Q + q * q), g = Math.sqrt(X * X + W * W), f = Q || q ? ha(q, Q) * aa : 0, w = W || X ? ha(W, X) * aa + f : 0, w && (g *= Math.abs(Math.cos(w * wa))), r.svg && (u -= S - (S * Q + I * W), c -= I - (S * q + I * X))) : (ge = z[6], fe = z[7], V = z[8], le = z[9], ue = z[10], ve = z[11], u = z[12], c = z[13], h = z[14], C = ha(ge, ue), x = C * aa, C && (M = Math.cos(-C), B = Math.sin(-C), P = E * M + V * B, U = L * M + le * B, G = ge * M + ue * B, V = E * -B + V * M, le = L * -B + le * M, ue = ge * -B + ue * M, ve = fe * -B + ve * M, E = P, L = U, ge = G), C = ha(-W, ue), A = C * aa, C && (M = Math.cos(-C), B = Math.sin(-C), P = Q * M - V * B, U = q * M - le * B, G = W * M - ue * B, ve = X * B + ve * M, Q = P, q = U, W = G), C = ha(q, Q), f = C * aa, C && (M = Math.cos(C), B = Math.sin(C), P = Q * M + q * B, U = E * M + L * B, q = q * M - Q * B, L = L * M - E * B, Q = P, E = U), x && Math.abs(x) + Math.abs(f) > 359.9 && (x = f = 0, A = 180 - A), v = vt(Math.sqrt(Q * Q + q * q + W * W)), g = vt(Math.sqrt(L * L + ge * ge)), C = ha(E, L), w = Math.abs(C) > 2e-4 ? C * aa : 0, k = ve ? 1 / (ve < 0 ? -ve : ve) : 0), r.svg && (P = e.getAttribute("transform"), r.forceCSS = e.setAttribute("transform", "") || !il(ir(e, st)), P && e.setAttribute("transform", P))), Math.abs(w) > 90 && Math.abs(w) < 270 && (n ? (v *= -1, w += f <= 0 ? 180 : -180, f += f <= 0 ? 180 : -180) : (g *= -1, w += w <= 0 ? 180 : -180)), t = t || r.uncache, r.x = u - ((r.xPercent = u && (!t && r.xPercent || (Math.round(e.offsetWidth / 2) === Math.round(-u) ? -50 : 0))) ? e.offsetWidth * r.xPercent / 100 : 0) + s, r.y = c - ((r.yPercent = c && (!t && r.yPercent || (Math.round(e.offsetHeight / 2) === Math.round(-c) ? -50 : 0))) ? e.offsetHeight * r.yPercent / 100 : 0) + s, r.z = h + s, r.scaleX = vt(v), r.scaleY = vt(g), r.rotation = vt(f) + o, r.rotationX = vt(x) + o, r.rotationY = vt(A) + o, r.skewX = w + o, r.skewY = _ + o, r.transformPerspective = k + s, (r.zOrigin = parseFloat(p.split(" ")[2]) || !t && r.zOrigin || 0) && (a[Jt] = Si(p)), r.xOffset = r.yOffset = 0, r.force3D = nr.force3D, r.renderTransform = r.svg ? Qp : el ? nl : Up, r.uncache = 0, r;
}, Si = function(e) {
  return (e = e.split(" "))[0] + " " + e[1];
}, $i = function(e, t, r) {
  var a = Et(t);
  return vt(parseFloat(t) + parseFloat(Kr(e, "x", r + "px", a))) + a;
}, Up = function(e, t) {
  t.z = "0px", t.rotationY = t.rotationX = "0deg", t.force3D = 0, nl(e, t);
}, ta = "0deg", Ea = "0px", ra = ") ", nl = function(e, t) {
  var r = t || this, a = r.xPercent, n = r.yPercent, s = r.x, o = r.y, l = r.z, p = r.rotation, u = r.rotationY, c = r.rotationX, h = r.skewX, v = r.skewY, g = r.scaleX, f = r.scaleY, x = r.transformPerspective, A = r.force3D, w = r.target, _ = r.zOrigin, k = "", S = A === "auto" && e && e !== 1 || A === !0;
  if (_ && (c !== ta || u !== ta)) {
    var I = parseFloat(u) * wa, z = Math.sin(I), C = Math.cos(I), M;
    I = parseFloat(c) * wa, M = Math.cos(I), s = $i(w, s, z * M * -_), o = $i(w, o, -Math.sin(I) * -_), l = $i(w, l, C * M * -_ + _);
  }
  x !== Ea && (k += "perspective(" + x + ra), (a || n) && (k += "translate(" + a + "%, " + n + "%) "), (S || s !== Ea || o !== Ea || l !== Ea) && (k += l !== Ea || S ? "translate3d(" + s + ", " + o + ", " + l + ") " : "translate(" + s + ", " + o + ra), p !== ta && (k += "rotate(" + p + ra), u !== ta && (k += "rotateY(" + u + ra), c !== ta && (k += "rotateX(" + c + ra), (h !== ta || v !== ta) && (k += "skew(" + h + ", " + v + ra), (g !== 1 || f !== 1) && (k += "scale(" + g + ", " + f + ra), w.style[st] = k || "translate(0, 0)";
}, Qp = function(e, t) {
  var r = t || this, a = r.xPercent, n = r.yPercent, s = r.x, o = r.y, l = r.rotation, p = r.skewX, u = r.skewY, c = r.scaleX, h = r.scaleY, v = r.target, g = r.xOrigin, f = r.yOrigin, x = r.xOffset, A = r.yOffset, w = r.forceCSS, _ = parseFloat(s), k = parseFloat(o), S, I, z, C, M;
  l = parseFloat(l), p = parseFloat(p), u = parseFloat(u), u && (u = parseFloat(u), p += u, l += u), l || p ? (l *= wa, p *= wa, S = Math.cos(l) * c, I = Math.sin(l) * c, z = Math.sin(l - p) * -h, C = Math.cos(l - p) * h, p && (u *= wa, M = Math.tan(p - u), M = Math.sqrt(1 + M * M), z *= M, C *= M, u && (M = Math.tan(u), M = Math.sqrt(1 + M * M), S *= M, I *= M)), S = vt(S), I = vt(I), z = vt(z), C = vt(C)) : (S = c, C = h, I = z = 0), (_ && !~(s + "").indexOf("px") || k && !~(o + "").indexOf("px")) && (_ = Kr(v, "x", s, "px"), k = Kr(v, "y", o, "px")), (g || f || x || A) && (_ = vt(_ + g - (g * S + f * z) + x), k = vt(k + f - (g * I + f * C) + A)), (a || n) && (M = v.getBBox(), _ = vt(_ + a / 100 * M.width), k = vt(k + n / 100 * M.height)), M = "matrix(" + S + "," + I + "," + z + "," + C + "," + _ + "," + k + ")", v.setAttribute("transform", M), w && (v.style[st] = M);
}, Vp = function(e, t, r, a, n) {
  var s = 360, o = St(n), l = parseFloat(n) * (o && ~n.indexOf("rad") ? aa : 1), p = l - a, u = a + p + "deg", c, h;
  return o && (c = n.split("_")[1], c === "short" && (p %= s, p !== p % (s / 2) && (p += p < 0 ? s : -s)), c === "cw" && p < 0 ? p = (p + s * Ts) % s - ~~(p / s) * s : c === "ccw" && p > 0 && (p = (p - s * Ts) % s - ~~(p / s) * s)), e._pt = h = new Zt(e._pt, t, r, a, p, Sp), h.e = u, h.u = "deg", e._props.push(r), h;
}, Bs = function(e, t) {
  for (var r in t)
    e[r] = t[r];
  return e;
}, qp = function(e, t, r) {
  var a = Bs({}, r._gsap), n = "perspective,force3D,transformOrigin,svgOrigin", s = r.style, o, l, p, u, c, h, v, g;
  a.svg ? (p = r.getAttribute("transform"), r.setAttribute("transform", ""), s[st] = t, o = Za(r, 1), Xr(r, st), r.setAttribute("transform", p)) : (p = getComputedStyle(r)[st], s[st] = t, o = Za(r, 1), s[st] = p);
  for (l in Dr)
    p = a[l], u = o[l], p !== u && n.indexOf(l) < 0 && (v = Et(p), g = Et(u), c = v !== g ? Kr(r, l, p, g) : parseFloat(p), h = parseFloat(u), e._pt = new Zt(e._pt, o, l, c, h - c, wn), e._pt.u = g || 0, e._props.push(l));
  Bs(o, a);
};
Gt("padding,margin,Width,Radius", function(i, e) {
  var t = "Top", r = "Right", a = "Bottom", n = "Left", s = (e < 3 ? [t, r, a, n] : [t + n, t + r, a + r, a + n]).map(function(o) {
    return e < 2 ? i + o : "border" + o + i;
  });
  Ai[e > 1 ? "border" + i : i] = function(o, l, p, u, c) {
    var h, v;
    if (arguments.length < 4)
      return h = s.map(function(g) {
        return Cr(o, g, p);
      }), v = h.join(" "), v.split(h[0]).length === 5 ? h[0] : v;
    h = (u + "").split(" "), v = {}, s.forEach(function(g, f) {
      return v[g] = h[f] = h[f] || h[(f - 1) / 2 | 0];
    }), o.init(l, v, c);
  };
});
var sl = {
  name: "css",
  register: yn,
  targetTest: function(e) {
    return e.style && e.nodeType;
  },
  init: function(e, t, r, a, n) {
    var s = this._props, o = e.style, l = r.vars.startAt, p, u, c, h, v, g, f, x, A, w, _, k, S, I, z, C, M;
    Kn || yn(), this.styles = this.styles || $o(e), C = this.styles.props, this.tween = r;
    for (f in t)
      if (f !== "autoRound" && (u = t[f], !($t[f] && Vo(f, t, r, a, e, n)))) {
        if (v = typeof u, g = Ai[f], v === "function" && (u = u.call(r, a, e, n), v = typeof u), v === "string" && ~u.indexOf("random(") && (u = Va(u)), g)
          g(this, e, f, u, r) && (z = 1);
        else if (f.substr(0, 2) === "--")
          p = (getComputedStyle(e).getPropertyValue(f) + "").trim(), u += "", Gr.lastIndex = 0, Gr.test(p) || (x = Et(p), A = Et(u), A ? x !== A && (p = Kr(e, f, p, A) + A) : x && (u += x)), this.add(o, "setProperty", p, u, a, n, 0, 0, f), s.push(f), C.push(f, 0, o[f]);
        else if (v !== "undefined") {
          if (l && f in l ? (p = typeof l[f] == "function" ? l[f].call(r, a, e, n) : l[f], St(p) && ~p.indexOf("random(") && (p = Va(p)), Et(p + "") || p === "auto" || (p += nr.units[f] || Et(Cr(e, f)) || ""), (p + "").charAt(1) === "=" && (p = Cr(e, f))) : p = Cr(e, f), h = parseFloat(p), w = v === "string" && u.charAt(1) === "=" && u.substr(0, 2), w && (u = u.substr(2)), c = parseFloat(u), f in _r && (f === "autoAlpha" && (h === 1 && Cr(e, "visibility") === "hidden" && c && (h = 0), C.push("visibility", 0, o.visibility), Yr(this, o, "visibility", h ? "inherit" : "hidden", c ? "inherit" : "hidden", !c)), f !== "scale" && f !== "transform" && (f = _r[f], ~f.indexOf(",") && (f = f.split(",")[0]))), _ = f in Dr, _) {
            if (this.styles.save(f), M = u, v === "string" && u.substring(0, 6) === "var(--") {
              if (u = ir(e, u.substring(4, u.indexOf(")"))), u.substring(0, 5) === "calc(") {
                var B = e.style.perspective;
                e.style.perspective = u, u = ir(e, "perspective"), B ? e.style.perspective = B : Xr(e, "perspective");
              }
              c = parseFloat(u);
            }
            if (k || (S = e._gsap, S.renderTransform && !t.parseTransform || Za(e, t.parseTransform), I = t.smoothOrigin !== !1 && S.smooth, k = this._pt = new Zt(this._pt, o, st, 0, 1, S.renderTransform, S, 0, -1), k.dep = 1), f === "scale")
              this._pt = new Zt(this._pt, S, "scaleY", S.scaleY, (w ? ba(S.scaleY, w + c) : c) - S.scaleY || 0, wn), this._pt.u = 0, s.push("scaleY", f), f += "X";
            else if (f === "transformOrigin") {
              C.push(Jt, 0, o[Jt]), u = Hp(u), S.svg ? _n(e, u, 0, I, 0, this) : (A = parseFloat(u.split(" ")[2]) || 0, A !== S.zOrigin && Yr(this, S, "zOrigin", S.zOrigin, A), Yr(this, o, f, Si(p), Si(u)));
              continue;
            } else if (f === "svgOrigin") {
              _n(e, u, 1, I, 0, this);
              continue;
            } else if (f in al) {
              Vp(this, S, f, h, w ? ba(h, w + u) : u);
              continue;
            } else if (f === "smoothOrigin") {
              Yr(this, S, "smooth", S.smooth, u);
              continue;
            } else if (f === "force3D") {
              S[f] = u;
              continue;
            } else if (f === "transform") {
              qp(this, u, e);
              continue;
            }
          } else f in o || (f = za(f) || f);
          if (_ || (c || c === 0) && (h || h === 0) && !Ap.test(u) && f in o)
            x = (p + "").substr((h + "").length), c || (c = 0), A = Et(u) || (f in nr.units ? nr.units[f] : x), x !== A && (h = Kr(e, f, p, A)), this._pt = new Zt(this._pt, _ ? S : o, f, h, (w ? ba(h, w + c) : c) - h, !_ && (A === "px" || f === "zIndex") && t.autoRound !== !1 ? Tp : wn), this._pt.u = A || 0, _ && M !== u ? (this._pt.b = p, this._pt.e = M, this._pt.r = Mp) : x !== A && A !== "%" && (this._pt.b = p, this._pt.r = zp);
          else if (f in o)
            Rp.call(this, e, f, p, w ? w + u : u);
          else if (f in e)
            this.add(e, f, p || e[f], w ? w + u : u, a, n);
          else if (f !== "parseTransform") {
            Qn(f, u);
            continue;
          }
          _ || (f in o ? C.push(f, 0, o[f]) : typeof e[f] == "function" ? C.push(f, 2, e[f]()) : C.push(f, 1, p || e[f])), s.push(f);
        }
      }
    z && Zo(this);
  },
  render: function(e, t) {
    if (t.tween._time || !$n())
      for (var r = t._pt; r; )
        r.r(e, r.d), r = r._next;
    else
      t.styles.revert();
  },
  get: Cr,
  aliases: _r,
  getSetter: function(e, t, r) {
    var a = _r[t];
    return a && a.indexOf(",") < 0 && (t = a), t in Dr && t !== Jt && (e._gsap.x || Cr(e, "x")) ? r && Ms === r ? t === "scale" ? Pp : Op : (Ms = r || {}) && (t === "scale" ? Lp : Dp) : e.style && !Hn(e.style[t]) ? Cp : ~t.indexOf("-") ? Ep : jn(e, t);
  },
  core: {
    _removeProperty: Xr,
    _getMatrix: ts
  }
};
jt.utils.checkPrefix = za;
jt.core.getStyleSaver = $o;
(function(i, e, t, r) {
  var a = Gt(i + "," + e + "," + t, function(n) {
    Dr[n] = 1;
  });
  Gt(e, function(n) {
    nr.units[n] = "deg", al[n] = 1;
  }), _r[a[13]] = i + "," + e, Gt(r, function(n) {
    var s = n.split(":");
    _r[s[1]] = a[s[0]];
  });
})("x,y,z,scale,scaleX,scaleY,xPercent,yPercent", "rotation,rotationX,rotationY,skewX,skewY", "transform,transformOrigin,svgOrigin,force3D,smoothOrigin,transformPerspective", "0:translateX,1:translateY,2:translateZ,8:rotate,8:rotationZ,8:rotateZ,9:rotateX,10:rotateY");
Gt("x,y,z,top,right,bottom,left,width,height,fontSize,padding,margin,perspective", function(i) {
  nr.units[i] = "px";
});
jt.registerPlugin(sl);
var Qe = jt.registerPlugin(sl) || jt;
Qe.core.Tween;
const An = () => {
  var i;
  return typeof window < "u" && !!((i = window.matchMedia) != null && i.call(window, "(prefers-reduced-motion: reduce)").matches);
}, Je = (i) => An() ? 0 : i, en = (i, e = "bottom") => {
  const t = e === "bottom" ? Qe.fromTo(i, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: Je(0.28), ease: "power3.out", clearProps: "transform" }) : Qe.fromTo(
    i,
    { scale: 0.94, opacity: 0 },
    { scale: 1, opacity: 1, duration: Je(0.3), ease: "back.out(1.6)", clearProps: "transform" }
  ), r = i.querySelectorAll("[data-stagger]"), a = r.length ? Qe.fromTo(
    r,
    { y: 14, opacity: 0 },
    { y: 0, opacity: 1, duration: Je(0.32), ease: "power2.out", stagger: Je(0.045), delay: Je(0.08), clearProps: "transform" }
  ) : void 0;
  return {
    destroy() {
      t.kill(), a == null || a.kill();
    }
  };
}, zi = (i, e = 0.92) => {
  Qe.fromTo(i, { scale: e }, { scale: 1, duration: Je(0.35), ease: "back.out(3)", overwrite: !0, clearProps: "transform" });
}, Yp = (i, e, t, r = 0.6) => {
  const a = { v: i };
  return Qe.to(a, {
    v: e,
    duration: Je(r),
    ease: "power2.out",
    onUpdate: () => t(a.v),
    onComplete: () => t(e)
  });
}, Dt = (i, e = 10) => {
  let t = 0;
  const r = () => {
    cancelAnimationFrame(t), t = requestAnimationFrame(() => {
      i.style.fontSize = "";
      let s = parseFloat(getComputedStyle(i).fontSize), o = 20;
      for (; i.scrollWidth > i.clientWidth + 0.5 && s > e && o--; )
        s -= 1, i.style.fontSize = `${s}px`;
    });
  }, a = new ResizeObserver(r);
  a.observe(i);
  const n = new MutationObserver(r);
  return n.observe(i, { characterData: !0, childList: !0, subtree: !0 }), r(), {
    destroy() {
      cancelAnimationFrame(t), a.disconnect(), n.disconnect();
    }
  };
}, Wp = (i, e) => {
  var t, r;
  i.key === "Escape" && (i.stopPropagation(), e.onclose(), (r = (t = e.returnFocus) == null ? void 0 : t.focus) == null || r.call(t, { preventScroll: !0 }));
};
var Gp = /* @__PURE__ */ O('<div role="dialog" tabindex="-1"><div class="in svelte-gl9p7a"><!></div></div>');
const Zp = {
  hash: "svelte-gl9p7a",
  code: `.pop.svelte-gl9p7a {position:absolute;z-index:20;box-sizing:border-box;border:6px solid #fff;border-radius:24px;background:rgba(8, 7, 10, 0.86);color:#fff;pointer-events:auto;outline:none;transform-origin:40% 100%;}
	/* the point: a small triangle under the box */.pop.svelte-gl9p7a::after {content:'';position:absolute;left:var(--point, 50%);top:calc(100% + 5px);width:28px;height:14px;margin-left:-14px;background:#fff;clip-path:polygon(0 0, 100% 0, 50% 100%);}.pop.light.svelte-gl9p7a {border-color:#08070a;background:#fff;color:#08070a;}.pop.light.svelte-gl9p7a::after {display:none;}.in.svelte-gl9p7a {max-height:calc((100vh / var(--hud-zoom, var(--hud-auto-zoom, 1))) - 330px);overflow:auto;padding:14px 16px 16px;scrollbar-width:none;}.in.svelte-gl9p7a::-webkit-scrollbar {display:none;}
	@media (orientation: landscape) {.pop.svelte-gl9p7a {bottom:calc(100% + 24px);}.at-spin.svelte-gl9p7a,
		.at-bet.svelte-gl9p7a {
			/* kept in from the edge: the corner leans, so its top reaches further out than its foot */right:26px;width:262px;--point: calc(100% + 26px - var(--mw) - 14px - var(--tile) / 2);}.at-menu.svelte-gl9p7a {left:0;width:262px;bottom:calc(100% + 18px);}
	}
	/* phones on their side: little height */
	@media (max-height: 520px) and (orientation: landscape) {.in.svelte-gl9p7a {max-height:calc((100vh / var(--hud-zoom, var(--hud-auto-zoom, 1))) - 285px);padding:9px 12px 10px;}
	}
	@media (orientation: portrait) {.pop.svelte-gl9p7a {border-width:5px;border-radius:20px;}.at-spin.svelte-gl9p7a {left:0;right:0;margin-inline:auto;width:264px;bottom:calc(var(--tile) + 30px);}.at-bet.svelte-gl9p7a {right:0;width:264px;bottom:calc(100% + 16px);--point: calc(100% - 60px);}.at-menu.svelte-gl9p7a {right:0;width:250px;bottom:calc(var(--tile) + 8px);}
	}`
};
function rs(i, e) {
  Rt(e, !0), Xt(i, Zp);
  const t = er(e, "light", 3, !1);
  let r;
  In(() => {
    const l = Qe.fromTo(r, { y: 14, scale: 0.92, opacity: 0 }, {
      y: 0,
      scale: 1,
      opacity: 1,
      duration: Je(0.22),
      ease: "back.out(1.7)",
      clearProps: "transform"
    });
    (r.querySelector("[data-autofocus]") ?? r).focus({ preventScroll: !0 });
    const p = (c) => {
      c.stopPropagation(), c.preventDefault();
    }, u = (c) => {
      const h = c.target;
      !h || r.contains(h) || h.closest("[data-hud-keep]") || (c.stopPropagation(), window.addEventListener("click", p, { capture: !0, once: !0 }), setTimeout(() => window.removeEventListener("click", p, { capture: !0 }), 500), e.onclose());
    };
    return window.addEventListener("pointerdown", u, { capture: !0 }), () => {
      l.kill(), window.removeEventListener("pointerdown", u, { capture: !0 });
    };
  });
  var a = Gp();
  let n;
  a.__keydown = [Wp, e];
  var s = m(a), o = m(s);
  si(o, () => e.children), Vt(a, (l) => r = l, () => r), R(() => {
    n = Ee(a, 1, `pop at-${e.at ?? ""}`, "svelte-gl9p7a", n, { light: t() }), N(a, "aria-label", e.label);
  }), b(i, a), Ht();
}
xr(["keydown"]);
var Jp = /* @__PURE__ */ O('<input type="range" min="0">');
const jp = {
  hash: "svelte-1238ksd",
  code: "input.svelte-1238ksd {-webkit-appearance:none;appearance:none;display:block;width:100%;height:32px;margin:0;background:none;cursor:pointer;touch-action:pan-y;--edge: #fff;--rest: rgba(255, 255, 255, 0.2);}input.light.svelte-1238ksd {--edge: #08070a;--rest: #d9d8dc;}input.svelte-1238ksd:focus-visible {outline:3px solid var(--hud-focus, #ffcf4a);outline-offset:1px;border-radius:10px;}input.svelte-1238ksd::-webkit-slider-runnable-track {box-sizing:border-box;height:14px;border:3px solid var(--edge);border-radius:8px;background:linear-gradient(to right, var(--gh-tile) var(--at), var(--rest) var(--at));}input.svelte-1238ksd::-moz-range-track {box-sizing:border-box;height:14px;border:3px solid var(--edge);border-radius:8px;background:linear-gradient(to right, var(--gh-tile) var(--at), var(--rest) var(--at));}input.svelte-1238ksd::-webkit-slider-thumb {-webkit-appearance:none;box-sizing:border-box;width:28px;height:28px;margin-top:-10px;border:3px solid #08070a;border-radius:50%;background:#fff;}input.svelte-1238ksd::-moz-range-thumb {box-sizing:border-box;width:28px;height:28px;border:3px solid #08070a;border-radius:50%;background:#fff;}input.svelte-1238ksd:disabled {opacity:0.45;cursor:not-allowed;}"
};
function Sn(i, e) {
  Rt(e, !0), Xt(i, jp);
  const t = er(e, "step", 3, 1), r = er(e, "disabled", 3, !1), a = er(e, "light", 3, !1), n = /* @__PURE__ */ J(() => e.max > 0 ? e.value / e.max : 0);
  let s;
  const o = () => {
    e.oninput(Number(s.value)), queueMicrotask(() => s && (s.value = String(e.value)));
  };
  var l = Jp();
  l.__input = o, l.__change = function(...u) {
    var c;
    (c = e.onchange) == null || c.apply(this, u);
  };
  let p;
  Vt(l, (u) => s = u, () => s), R(() => {
    N(l, "max", e.max), N(l, "step", t()), un(l, e.value), l.disabled = r(), N(l, "aria-label", e.label), N(l, "aria-valuetext", e.valueText), N(l, "style", `--at: calc(14px + (100% - 28px) * ${d(n) ?? ""})`), p = Ee(l, 1, "svelte-1238ksd", null, p, { light: a() });
  }), b(i, l), Ht();
}
xr(["input", "change"]);
var Xp = /* @__PURE__ */ Xe('<path class="cut svelte-1frdrpi" d="M10 10 L90 90"></path>'), Kp = /* @__PURE__ */ O('<div class="row svelte-1frdrpi"><button type="button"><svg viewBox="0 0 100 100" aria-hidden="true" class="svelte-1frdrpi"><path d="M36 74 V20 L84 10 V64"></path><path d="M36 38 L84 28"></path><circle cx="24" cy="76" r="12"></circle><circle cx="72" cy="66" r="12"></circle><!></svg></button> <!></div>'), $p = /* @__PURE__ */ Xe('<path class="cut svelte-1frdrpi" d="M10 10 L90 90"></path>'), eu = /* @__PURE__ */ Xe('<path d="M70 32 L88 22 M72 50 H92 M70 68 L88 78"></path>'), tu = /* @__PURE__ */ O('<div class="row svelte-1frdrpi"><button type="button"><svg viewBox="0 0 100 100" aria-hidden="true" class="svelte-1frdrpi"><path d="M10 36 H28 L54 12 V88 L28 64 H10 Z"></path><!></svg></button> <!></div>'), ru = /* @__PURE__ */ O('<div class="rule svelte-1frdrpi"></div>'), au = (i, e) => e.onopen("info"), iu = /* @__PURE__ */ O('<button type="button" class="go svelte-1frdrpi"><svg viewBox="0 0 24 24" aria-hidden="true" class="svelte-1frdrpi"><circle cx="12" cy="12" r="11" fill="currentColor"></circle><path d="M12 10.6 V18 M12 6 V7" stroke="#08070a" stroke-width="3.2" stroke-linecap="round"></path></svg> Game info</button>'), nu = (i, e) => e.onopen("history"), su = /* @__PURE__ */ O('<button type="button" class="go svelte-1frdrpi"><svg viewBox="0 0 24 24" aria-hidden="true" class="svelte-1frdrpi"><circle cx="12" cy="12" r="11" fill="currentColor"></circle><path d="M12 6 V12.6 L16.4 15" fill="none" stroke="#08070a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path></svg> History</button>'), ou = /* @__PURE__ */ O("<!> <!> <!> <!> <!>", 1);
const lu = {
  hash: "svelte-1frdrpi",
  code: ".row.svelte-1frdrpi {display:flex;align-items:center;gap:10px;}.row.svelte-1frdrpi + .row:where(.svelte-1frdrpi) {margin-top:8px;}.pic.svelte-1frdrpi {flex:none;width:38px;height:38px;padding:0;border:0;background:none;color:#08070a;cursor:pointer;}.pic.svelte-1frdrpi svg:where(.svelte-1frdrpi) {display:block;width:100%;height:100%;fill:#fff;stroke:currentColor;stroke-width:8;stroke-linecap:round;stroke-linejoin:round;}.pic.off.svelte-1frdrpi {opacity:0.55;}.pic.svelte-1frdrpi .cut:where(.svelte-1frdrpi) {stroke-width:9;}.rule.svelte-1frdrpi {height:3px;margin:13px 0 12px;border-radius:2px;background:#d9d8dc;}.go[type].svelte-1frdrpi {display:flex;align-items:center;justify-content:center;gap:9px;width:100%;height:44px;border:0;border-radius:16px;background:#08070a;color:#fff;font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);font-size:calc(18px * var(--gh-font-k, 1));letter-spacing:0.03em;text-transform:uppercase;cursor:pointer;}.go.svelte-1frdrpi + .go:where(.svelte-1frdrpi) {margin-top:8px;}.go.svelte-1frdrpi:hover {background:#2a2730;}.go.svelte-1frdrpi svg:where(.svelte-1frdrpi) {width:20px;height:20px;}"
};
function du(i, e) {
  Rt(e, !0), Xt(i, lu);
  const t = /* @__PURE__ */ J(() => e.adapter.capabilities()), r = /* @__PURE__ */ J(() => {
    var c, h;
    return ((h = (c = e.adapter).musicVolume) == null ? void 0 : h.call(c)) ?? (e.adapter.music() ? 1 : 0);
  }), a = /* @__PURE__ */ J(() => {
    var c, h;
    return ((h = (c = e.adapter).soundVolume) == null ? void 0 : h.call(c)) ?? (e.adapter.sound() ? 1 : 0);
  }), n = (c) => e.adapter.setMusicVolume ? e.adapter.setMusicVolume(c) : e.adapter.setMusic(c > 0), s = (c) => e.adapter.setSoundVolume ? e.adapter.setSoundVolume(c) : e.adapter.setSound(c > 0);
  let o = 1, l = 1;
  const p = () => {
    d(r) > 0 && (o = d(r)), n(d(r) > 0 ? 0 : o);
  }, u = () => {
    d(a) > 0 && (l = d(a)), s(d(a) > 0 ? 0 : l);
  };
  rs(i, {
    label: "Menu",
    at: "menu",
    light: !0,
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    children: (c, h) => {
      var v = ou(), g = K(v);
      {
        var f = (C) => {
          var M = Kp(), B = m(M);
          let Q;
          B.__click = p;
          var q = m(B), W = y(m(q), 4);
          {
            var X = (P) => {
              var U = Xp();
              b(P, U);
            };
            D(W, (P) => {
              d(r) === 0 && P(X);
            });
          }
          var E = y(B, 2);
          const L = /* @__PURE__ */ J(() => Math.round(d(r) * 100));
          Sn(E, {
            light: !0,
            label: "Music volume",
            get value() {
              return d(r);
            },
            max: 1,
            step: 0.05,
            get valueText() {
              return `${d(L) ?? ""}%`;
            },
            oninput: n
          }), R(() => {
            Q = Ee(B, 1, "pic svelte-1frdrpi", null, Q, { off: d(r) === 0 }), N(B, "aria-label", d(r) > 0 ? "Mute music" : "Turn music on");
          }), b(C, M);
        };
        D(g, (C) => {
          d(t).music && C(f);
        });
      }
      var x = y(g, 2);
      {
        var A = (C) => {
          var M = tu(), B = m(M);
          let Q;
          B.__click = u;
          var q = m(B), W = y(m(q));
          {
            var X = (U) => {
              var G = $p();
              b(U, G);
            }, E = (U) => {
              var G = eu();
              b(U, G);
            };
            D(W, (U) => {
              d(a) === 0 ? U(X) : U(E, !1);
            });
          }
          var L = y(B, 2);
          const P = /* @__PURE__ */ J(() => Math.round(d(a) * 100));
          Sn(L, {
            light: !0,
            label: "Sound volume",
            get value() {
              return d(a);
            },
            max: 1,
            step: 0.05,
            get valueText() {
              return `${d(P) ?? ""}%`;
            },
            oninput: s,
            onchange: () => {
              var U, G;
              return (G = (U = e.adapter).soundPress) == null ? void 0 : G.call(U);
            }
          }), R(() => {
            Q = Ee(B, 1, "pic svelte-1frdrpi", null, Q, { off: d(a) === 0 }), N(B, "aria-label", d(a) > 0 ? "Mute sound" : "Turn sound on");
          }), b(C, M);
        };
        D(x, (C) => {
          d(t).sound && C(A);
        });
      }
      var w = y(x, 2);
      {
        var _ = (C) => {
          var M = ru();
          b(C, M);
        };
        D(w, (C) => {
          (e.hasInfo || d(t).history) && C(_);
        });
      }
      var k = y(w, 2);
      {
        var S = (C) => {
          var M = iu();
          M.__click = [au, e], b(C, M);
        };
        D(k, (C) => {
          e.hasInfo && C(S);
        });
      }
      var I = y(k, 2);
      {
        var z = (C) => {
          var M = su();
          M.__click = [nu, e], b(C, M);
        };
        D(I, (C) => {
          d(t).history && C(z);
        });
      }
      b(c, v);
    },
    $$slots: { default: !0 }
  }), Ht();
}
xr(["click"]);
var pu = (i, e, t, r) => e(() => t()(r)), uu = /* @__PURE__ */ O('<button type="button" role="radio" class="svelte-bmzky2"> </button>'), cu = /* @__PURE__ */ O('<div class="h svelte-bmzky2"> </div> <div class="chips four svelte-bmzky2" role="radiogroup"></div>', 1), hu = (i, e, t, r) => e(() => $(t, ke(r))), fu = /* @__PURE__ */ O('<button type="button" role="radio" class="svelte-bmzky2"> </button>'), vu = (i, e, t) => e(() => $(t, !d(t))), gu = /* @__PURE__ */ O('<p role="status" class="svelte-bmzky2"> </p>'), mu = /* @__PURE__ */ O('<input inputmode="decimal" placeholder="Amount" aria-label="Loss limit amount" class="svelte-bmzky2"> <!>', 1), bu = /* @__PURE__ */ O('<p role="status" class="svelte-bmzky2"> </p>'), xu = /* @__PURE__ */ O('<input inputmode="decimal" placeholder="Amount" aria-label="Single win limit amount" class="svelte-bmzky2"> <!>', 1), wu = (i, e, t) => e(() => $(t, !d(t))), ku = /* @__PURE__ */ O('<div class="chips one svelte-bmzky2"><button type="button" role="switch" class="svelte-bmzky2"> </button></div>'), yu = /* @__PURE__ */ O("<!> <!> <!> <!> <!>", 1), _u = /* @__PURE__ */ O('<div class="t svelte-bmzky2">Auto play<br>rounds</div> <div class="chips svelte-bmzky2" role="radiogroup" aria-label="Number of rounds"></div> <button type="button"> </button> <!>', 1);
const Au = {
  hash: "svelte-bmzky2",
  code: `.t.svelte-bmzky2,
	.h.svelte-bmzky2 {font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);text-transform:uppercase;}.t.svelte-bmzky2 {margin-bottom:10px;font-size:calc(23px * var(--gh-font-k, 1));line-height:1.02;text-align:center;}.h.svelte-bmzky2 {margin:10px 0 6px;font-size:calc(15px * var(--gh-font-k, 1));line-height:1.1;text-align:center;}.chips.svelte-bmzky2 {display:grid;grid-template-columns:repeat(3, 1fr);gap:7px;}.chips.one.svelte-bmzky2 {grid-template-columns:1fr;margin-top:10px;}.chips.svelte-bmzky2 button:where(.svelte-bmzky2) {height:38px;padding:0;border:3px solid #fff;border-radius:13px;background:rgba(8, 7, 10, 0.6);color:#fff;
		/* numbers in the plain font: display lettering is hard to read this small */font-size:18px;font-weight:900;line-height:1;cursor:pointer;}.chips.four.svelte-bmzky2 button:where(.svelte-bmzky2),
	.chips.one.svelte-bmzky2 button:where(.svelte-bmzky2) {height:32px;font-size:15px;}.chips.svelte-bmzky2 button:where(.svelte-bmzky2):hover {background:rgba(255, 255, 255, 0.2);}.chips.svelte-bmzky2 button[aria-checked='true']:where(.svelte-bmzky2) {background:var(--gh-tile);color:var(--gh-tile-ink);}.more.svelte-bmzky2 {display:block;margin:9px auto -4px;padding:5px 10px;border:0;background:none;color:#fff;font-family:inherit;font-size:14px;font-weight:800;text-decoration:underline;text-underline-offset:3px;cursor:pointer;}.more.set.svelte-bmzky2 {color:#ffcf4a;}input.svelte-bmzky2 {box-sizing:border-box;width:100%;height:36px;margin-top:7px;padding:0 12px;border:3px solid #fff;border-radius:11px;background:#08070a;color:#fff;font:inherit;font-size:16px;font-weight:700;}p.svelte-bmzky2 {margin:5px 0 0;color:#ffcf4a;font-size:13px;font-weight:700;text-align:center;}`
};
function Su(i, e) {
  Rt(e, !0), Xt(i, Au);
  const t = (B, Q = tr, q = tr, W = tr, X = tr) => {
    var E = cu(), L = K(E), P = m(L), U = y(L, 2);
    $e(U, 20, () => ["none", ...a, "custom"], (G) => G, (G, V) => {
      var le = uu();
      le.__click = [pu, M, X, V];
      var ue = m(le);
      R(
        (fe) => {
          N(le, "aria-checked", W() === V), N(le, "aria-label", fe), H(ue, V === "none" ? "Off" : V === "custom" ? "Set" : `${V}×`);
        },
        [
          () => typeof V == "number" ? `${q()} ${e.adapter.format(V * d(x))}` : void 0
        ]
      ), b(G, le);
    }), R(() => {
      H(P, Q()), N(U, "aria-label", Q());
    }), b(B, E);
  }, r = [10, 25, 50, 100, 500, 1 / 0], a = [10, 25, 50, 100], n = globalThis, s = n.__gremoryHudAutoplay ?? {};
  let o = Ke(ke(r.includes(s.rounds) ? s.rounds : 10)), l = Ke(ke(s.stopOnFeature ?? !1)), p = Ke(ke(s.loss ?? "none")), u = Ke(ke(s.lossCustom ?? "")), c = Ke(ke(s.single ?? "none")), h = Ke(ke(s.singleCustom ?? ""));
  const v = /* @__PURE__ */ J(() => d(p) !== "none" || d(c) !== "none" || d(l));
  let g = Ke(!!s.limited);
  Qt(() => {
    n.__gremoryHudAutoplay = {
      rounds: d(o),
      stopOnFeature: d(l),
      loss: d(p),
      lossCustom: d(u),
      single: d(c),
      singleCustom: d(h),
      limited: d(v)
    };
  });
  const f = /* @__PURE__ */ J(() => e.adapter.capabilities()), x = /* @__PURE__ */ J(() => e.adapter.bet() * e.adapter.spinCostMultiplier()), A = (B) => {
    const Q = Number(String(B).replace(/[^0-9.]/g, ""));
    return Number.isFinite(Q) && Q > 0 ? Q : null;
  }, w = (B, Q) => B === "none" ? null : B === "custom" ? A(Q) : B * d(x), _ = /* @__PURE__ */ J(() => w(d(p), d(u))), k = /* @__PURE__ */ J(() => w(d(c), d(h))), S = /* @__PURE__ */ J(() => d(p) === "custom" ? A(d(u)) === null ? "Enter an amount" : A(d(u)) < d(x) ? `At least one spin (${e.adapter.format(d(x))})` : "" : ""), I = /* @__PURE__ */ J(() => d(c) === "custom" && A(d(h)) === null ? "Enter an amount" : ""), z = () => e.adapter.isIdle() && !e.adapter.insufficientBalance() && !d(S) && !d(I), C = () => {
    if (!z()) {
      (d(S) || d(I)) && $(g, !0);
      return;
    }
    e.adapter.startAutoplay({
      rounds: d(o),
      lossLimit: d(_),
      singleWinLimit: d(k),
      stopOnFeature: d(f).stopOnFeature && d(l)
    }), e.onclose();
  }, M = (B) => {
    var Q, q;
    B(), (q = (Q = e.adapter).soundPress) == null || q.call(Q);
  };
  return rs(i, {
    label: "Autoplay",
    at: "spin",
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    children: (B, Q) => {
      var q = _u(), W = y(K(q), 2);
      $e(W, 20, () => r, (G) => G, (G, V) => {
        var le = fu();
        le.__click = [hu, M, o, V];
        var ue = m(le);
        R(() => {
          N(le, "aria-checked", d(o) === V), N(le, "aria-label", V === 1 / 0 ? "Until stopped" : `${V} rounds`), H(ue, V === 1 / 0 ? "∞" : V);
        }), b(G, le);
      });
      var X = y(W, 2);
      let E;
      X.__click = [vu, M, g];
      var L = m(X), P = y(X, 2);
      {
        var U = (G) => {
          var V = yu(), le = K(V);
          t(le, () => "Loss limit", () => "Stop after losing", () => d(p), () => (ae) => $(p, ke(ae)));
          var ue = y(le, 2);
          {
            var fe = (ae) => {
              var ie = mu(), ne = K(ie), he = y(ne, 2);
              {
                var se = (_e) => {
                  var ee = gu(), de = m(ee);
                  R(() => H(de, d(S))), b(_e, ee);
                };
                D(he, (_e) => {
                  d(S) && _e(se);
                });
              }
              R(() => N(ne, "aria-invalid", !!d(S))), fs(ne, () => d(u), (_e) => $(u, _e)), b(ae, ie);
            };
            D(ue, (ae) => {
              d(p) === "custom" && ae(fe);
            });
          }
          var ve = y(ue, 2);
          t(ve, () => "Single win limit", () => "Stop when one win reaches", () => d(c), () => (ae) => $(c, ke(ae)));
          var ge = y(ve, 2);
          {
            var De = (ae) => {
              var ie = xu(), ne = K(ie), he = y(ne, 2);
              {
                var se = (_e) => {
                  var ee = bu(), de = m(ee);
                  R(() => H(de, d(I))), b(_e, ee);
                };
                D(he, (_e) => {
                  d(I) && _e(se);
                });
              }
              R(() => N(ne, "aria-invalid", !!d(I))), fs(ne, () => d(h), (_e) => $(h, _e)), b(ae, ie);
            };
            D(ge, (ae) => {
              d(c) === "custom" && ae(De);
            });
          }
          var ce = y(ge, 2);
          {
            var re = (ae) => {
              var ie = ku(), ne = m(ie);
              ne.__click = [wu, M, l];
              var he = m(ne);
              R(() => {
                N(ne, "aria-checked", d(l)), H(he, `Stop on a bonus: ${(d(l) ? "on" : "off") ?? ""}`);
              }), b(ae, ie);
            };
            D(ce, (ae) => {
              d(f).stopOnFeature && ae(re);
            });
          }
          b(G, V);
        };
        D(P, (G) => {
          d(g) && G(U);
        });
      }
      R(() => {
        E = Ee(X, 1, "more svelte-bmzky2", null, E, { set: d(v) }), N(X, "aria-expanded", d(g)), H(L, `Stop limits${(d(v) ? " on" : "") ?? ""}`);
      }), b(B, q);
    },
    $$slots: { default: !0 }
  }), Ht({ canStart: z, start: C });
}
xr(["click"]);
const ol = [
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
], zu = (i) => i.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), Mu = new RegExp(`\\b(${ol.map(([i]) => zu(i).replace(/ /g, "\\s+")).join("|")})\\b`, "gi"), Tu = new Map(ol.map(([i, e]) => [i, e])), Cu = (i, e) => i === i.toUpperCase() && /[A-Z]/.test(i) ? e.toUpperCase() : /[A-Z]/.test(i[0]) ? i.split(/\s+/).every((a) => /^[A-Z]/.test(a)) ? e.replace(/(^|\s)([a-z])/g, (a, n, s) => n + s.toUpperCase()) : e[0].toUpperCase() + e.slice(1) : e, ll = (i) => i.replace(Mu, (e) => Cu(e, Tu.get(e.toLowerCase().replace(/\s+/g, " ")) ?? e)), dl = ["aria-label", "title", "placeholder", "alt", "aria-description"], zn = (i) => {
  const e = i.nodeValue;
  if (!e) return;
  const t = ll(e);
  t !== e && (i.nodeValue = t);
}, Mn = (i) => {
  for (const e of dl) {
    const t = i.getAttribute(e);
    if (!t) continue;
    const r = ll(t);
    r !== t && i.setAttribute(e, r);
  }
}, Fs = (i) => {
  if (i.nodeType === Node.TEXT_NODE) return zn(i);
  if (i.nodeType !== Node.ELEMENT_NODE) return;
  Mn(i);
  const e = document.createTreeWalker(i, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let t = e.nextNode(); t; t = e.nextNode())
    t.nodeType === Node.TEXT_NODE ? zn(t) : Mn(t);
}, tn = (i, e) => {
  let t;
  const r = () => {
    t || typeof MutationObserver > "u" || (Fs(i), t = new MutationObserver((n) => {
      for (const s of n)
        s.type === "characterData" ? zn(s.target) : s.type === "attributes" ? Mn(s.target) : s.addedNodes.forEach(Fs);
    }), t.observe(i, { subtree: !0, childList: !0, characterData: !0, attributes: !0, attributeFilter: dl }));
  }, a = () => {
    t == null || t.disconnect(), t = void 0;
  };
  return e && r(), {
    update(n) {
      n ? r() : a();
    },
    destroy: a
  };
};
var Eu = /* @__PURE__ */ O('<p class="svelte-3ytjiy"> </p>'), Ou = /* @__PURE__ */ O('<div class="t svelte-3ytjiy"> </div> <div class="v svelte-3ytjiy"> </div> <!> <div class="ends svelte-3ytjiy"><span> </span><span> </span></div> <!>', 1);
const Pu = {
  hash: "svelte-3ytjiy",
  code: `.t.svelte-3ytjiy,
	.v.svelte-3ytjiy {font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);text-align:center;line-height:1.12;text-transform:uppercase;}.t.svelte-3ytjiy {font-size:calc(20px * var(--gh-font-k, 1));}.v.svelte-3ytjiy {margin-bottom:6px;font-size:calc(30px * var(--gh-font-k, 1));}.ends.svelte-3ytjiy {display:flex;justify-content:space-between;margin-top:2px;font-size:15px;font-weight:800;}p.svelte-3ytjiy {margin:8px 0 0;font-size:13.5px;font-weight:700;line-height:1.3;text-align:center;}`
};
function Lu(i, e) {
  Rt(e, !0), Xt(i, Pu);
  const t = /* @__PURE__ */ J(() => e.adapter.betOptions()), r = /* @__PURE__ */ J(() => e.adapter.spinCostMultiplier()), a = /* @__PURE__ */ J(() => {
    var p, u;
    return (u = (p = e.adapter).social) != null && u.call(p) ? "Play" : "Bet";
  }), n = /* @__PURE__ */ J(() => Math.max(0, d(t).reduce((p, u, c) => u <= e.adapter.bet() + 1e-9 ? c : p, 0))), s = /* @__PURE__ */ J(() => d(t).reduce((p, u, c) => u * d(r) <= e.adapter.balance() + 1e-9 ? c : p, 0)), o = (p) => {
    const u = d(t)[p > d(n) ? Math.max(d(n), Math.min(p, d(s))) : p];
    u !== void 0 && u !== e.adapter.bet() && e.adapter.setBet(u);
  }, l = /* @__PURE__ */ J(() => d(a).toLowerCase());
  rs(i, {
    get label() {
      return `Choose ${d(l) ?? ""}`;
    },
    at: "bet",
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    children: (p, u) => {
      var c = Ou(), h = K(c), v = m(h), g = y(h, 2), f = m(g), x = y(g, 2);
      const A = /* @__PURE__ */ J(() => d(t).length - 1), w = /* @__PURE__ */ J(() => e.adapter.format(e.adapter.bet())), _ = /* @__PURE__ */ J(() => !e.adapter.isIdle());
      Sn(x, {
        get label() {
          return d(a);
        },
        get value() {
          return d(n);
        },
        get max() {
          return d(A);
        },
        get valueText() {
          return d(w);
        },
        get disabled() {
          return d(_);
        },
        oninput: o,
        onchange: () => {
          var Q, q;
          return (q = (Q = e.adapter).soundPress) == null ? void 0 : q.call(Q);
        }
      });
      var k = y(x, 2), S = m(k), I = m(S), z = y(S), C = m(z), M = y(k, 2);
      {
        var B = (Q) => {
          var q = Eu(), W = m(q);
          R((X) => H(W, `Each spin costs ${d(r) ?? ""}× the bet: ${X ?? ""}`), [
            () => e.adapter.format(e.adapter.bet() * d(r), 2)
          ]), b(Q, q);
        };
        D(M, (Q) => {
          d(r) !== 1 && Q(B);
        });
      }
      R(
        (Q, q, W) => {
          H(v, d(a)), H(f, Q), H(I, q), H(C, W);
        },
        [
          () => e.adapter.format(e.adapter.bet(), 2),
          () => e.adapter.format(d(t)[0] ?? 0, 2),
          () => e.adapter.format(d(t)[d(t).length - 1] ?? 0, 2)
        ]
      ), b(p, c);
    },
    $$slots: { default: !0 }
  }), Ht();
}
const Du = "data:image/webp;base64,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", Bu = "data:image/webp;base64,UklGRhw4AABXRUJQVlA4WAoAAAAQAAAA3wAA3wAAQUxQSEkUAAAR8Mds+/sp8f9d9+POUNImgGRQgi3YlaBbLGsNZZcthNhL2PVt7+y+3wax6zY3+HaDbbu+fbMtuJ0S367BgiXEugVs5G0hKkGQ1InO3Lnv64/XzOv1fD0ez9fwb0RMAGpdkqqi6aQqADDyoGPPOfecc0+YfvjYERg0qaogYwWAUcMBQNGZkyoapefor1258PrrLzx1v2EAMOHkm1f9fy8H9M8+2vDCX3+58Nzj9+1Co6imTBSYdd+a995ec+/XhyFJxxFVAJCp8xYvX7+Tg/a9+8Lvl728jQO6u7PZz955+udXnjARjarSNlHMeJ6DrjsTSB1FVAHg8EuWre/ngDagc2A38+DAEW6NwQG3v/Tz8w4CgKSpLSL4XtDM3M2M/F03tHOoAhg9557XjCTNzIODhpuZBasNN7Mgyb7X7p87EUBSqUxS1+/pxkHd+OoB0M4gCmD0nF9uJEkzD+YebkaSn/z16gMBqEololjB/mCzxo+OhHYAVQAnLdlI0s2DpYabk+x94up9AGiqQHE/+9mi8YMepJoTBbD3dS+TdHOWHmYkty+bMwJQbUVxHfvZsvGl4Sp1JgrgtEe2kWHOegwzkm/dtj8gKs0oTjCL1mj8BbS+RIER89eQNGedhjm56/enAlAZRNKYd+ms0jgfWlOiwPhFb5Jhwdp1I/nCBQqoDKD4BY2Vun8yUaSWFBi/6APSnPUcFuSr14wFVIAufJnGio0/hdaQCroXbSTNWeNu5DsLxgBJ0fNheFVhNk20bkQhF28gLVjzbuQ7CyYBU9fSWLnxUdSNAic/R1qwA7qRn/zfqt10Vh/x6b5IdZIS9v4lac4O6UaSznYab4bWiAIXbqIbO2iYBdv0horUhSRMXUEah5QRPh2pJhS4fBstOMQ03gCtBVFMXkkah5zGFfWQBKdvogWHns43VGpAoYtJ41A02LsPUnGKA56mO8sNNzPzaHQzM4864cHFiWLWJhpLDbNglW4WNRE8rjRJuMJoLNPNSXLba3+75/L5Xzqu8aRvXnHPijd6SdIsaoDGb0CLSsB9dGeJYU7y479df+peaFmmfP2u53pJWhQX5BFIJSlGLqcFC3Qj+c6Ds8ahUVtF4/4XP95HmhdnU4tS7P0KjQWak1uXzhoJIKkKWpakKgAOvmMjaV7YhyMh5Simv0lj/ubkq1f3AFAVVJ80Ad2XrCctCjI+AUWxis9/QmP27uRTcxKgKmh3UmDEpetJK+mGgrpw+i4acw8jn5oDQAVZigIjF31C90Ii/FCkUrpwutOZu5GvnQGIIl9RYL+lpJVh/BsUhXbhdA9n5mHcvkAhirxFgXnv0qOMzxfThdM9nJkbueogQJF/Ukx4iLT8jA9DUabidA9n5sbtVwKKMhU4aystN+eG7pTKUJzu4cw7jGsPR0ooVRQHvUDLK/yzL0BRpOI0d2feHnxwOBQlK0Y8RIucjOdBUaTic1vDmbczroQklJ0EN9I9H+MdUBSpmLqVzryNW2dDBaWL4kyn52L8HRRFJkxcT2Pexo2HQlGHiplbaXkYXxmepAhJI56kMW/jqwdBUY+KY7bScgjrPQKKEkWxjP3M27i2G4q67MIxW2kZGBdAUaTiTvYzb+OL3VDUp+KYrfS2GV+GShGK82nM27hxChR1qjhmK71dzlOgKFFxbJ9FXs7NB0NRr4pjesPbY3wMihKTTHyfzqzDe0+Com4V88yiTV+RMhSracw6jGeiC/XbhW/S2uF8e5igRMWdNOZtvAldqOMuLKK1wfh9aAmK2bTIy/gnqNQSFA/TqnMeX0SSns3hzNr5TncS1LPosGdoVTk3jkCBolhBY9Zh/cdBUdcJkzaHV2R8FFqA4noa8zbeAkV9K051i6quKSFhWp9FXsaXVKXGoFhEq8b5pQJEh/2TxqzD+qchodYVK2lVBLdPhGSn+AGNeRtvgaLek+y1ObwC5z9FkLviWLPIy7ihS6XmoJhDq8C4AppfeoXG3L4ORe0rltCquCc/xX/RmLfxcSjqX3TEenoFN2aX0gE7PfIK758unQAJ0/ssWjs3O8WjNOZtXApFR1R8n9ba6bkp5tCYd3j/oZI6g+jIN8JaCB6fmaQR67IzLoWiQyq+RIvmyEORslJcQWPmHtOlY0DxC1orR+Ulafxm98yMjyOhY0oas9G9uf6peSluozG7r0E7BxTn0poJbh4NyUhk/NaIzJxvdgk6qWI1ramtY7NS3EZj5sYF0I6S5JDPLAZzrldkLDJ+S0Ru7N0HqaNAcTttMONqpIwUt9OYucWfoOisovoqbbD4MTQfkdGbI3Jzzuk4SDiy12MQXpCT4nIaMw9uGgXpNFD8B/ujIbx3MiQf0X/Tc7P4BRSdV/EjmgX5GR+AIlvFLBpzd57UkaBYSDKcb/WklNOK/JwfjYJ0IiR8Y20fY9UUJGSbcOBnEbkZH4KiMyswdeZLk5GQr+IOGvM7o2NBAZw/PUk+IiPfoecW3NWD1KmApN0TkZFiFp25G59EQidPCRkrfhFWwO3Qjpa1YPxWenbOGUMnxddozD24bRxk6PSzyM/4PBKGyIJhG+gF/Bg6VEqYzmABFwydFFfT8os4Zij1hwKCW8dBhkrQt+nZGV+CoGwRSVqrSZNINQkHfMb8jY9Cy0mqCXWtmlpTzKOV8MNyVNA4ZsLEoz9Xs0dO6AYAldZuKuPiYhJwyIX3P/HPTdt3sHa3f/za76+ZCkhLj5YxqwgRSZjxuHHgqFsO2PvL8dDmgNfo+UVMQyqg8T9JmplHBGs3ws3It3qQmhGM38bILrijB5KbYNSBB4ybQzfWe3zG3x44tpmEoyJYwJbuEiYvWPbqzgjWvvG/VJtQzKbl53xNBAXKuOlPh9Uf40ikpq4p498oQUSxgP0dgNNbuLsE42qkAoCke2+l1V3EtnGQph4t43fQIqCYF7SaM/4WiiYTVpfxaClQzNhE8zoL6ztCUjPAenoJy4qBYt8VpEV99XMBFE2P3NhhoMAFb5AWNdXPB6BoVjCpl9FZkBJGLPqItKijfj6CJC1M2NlxAAX2uvkj0qJuwng/VNB0wiF9wRIeLQuiwF43f0havYTxLqigecXxLOP3hQGiwF4//IwWNRLGBVBBS8cWsgqpMEAUOOr/SKuNMF6HLrRcivPfkOIAUeCaLQyrhzBeC0V9vFKeSEqSEvZ9OOheA2FcgC7URnDjKEg5oqoYMKkCJz1OWnn9vA1dqOa4QraPK0VUExrHT5qyzzggJQXmrWdEYcaH0CUVfT5KID89sARRTQDQM2PRsn9v3f1p75YnzkRCShj5PacVZXxmmAoqFUzazSggeBxSXqKaAKDnyz94ZjubvUsUUGDGFlpB7h9PRkJVPbuKMJ4JzSipAkD3KTc9vp0k3cyj0YzzoIAopq6nlWOcC0VlE3cW8l/ZSFIBMPzYBas2k6SbBZs0X40EAIp91tNKMT4ARfXpLXoRP81DkgLAAfP/ZwNJulmwxeCWbggAKPZ5h16Gx/ujkrQB6wp5Gql9SQGkYxY+3UsyzILVHo7UAMXRuzyKMJ4LRfWKx2gFODcOR7uTAunYH/6LJM2c1Q+GLlxMK8G4Jina8tsiyP5DkNoiCux/w2skaRasPrilGzIQFE/QCnDORJt+WIbxDGg7FJj2yA4yzNle41NIGEyO6ovIzviGJrTn6lJ+0BbFlEf6SXO23XgzdDAoVtEKWAht09dLWY1UneLczaQF2x/RfwBSM/LN/CJsGlJbEo70KCG4rRtSVcLVpDFL4/9C0aRgyqeMzJzvd0HaIpiwnVEAjV+BVqSYR3NmGW7TWtEN9MyMT0lCm9Mb9DKWVJZGvhPGPI2/g6JpxeO07H4ObVPCSloJzn8nkUoUhzCYZ3j/wdLSygJ+1DbF98tg+HRoFdK1/wPhmRiXQNHKvQVcnsF5hRjvqETQc91qRh7hu3oktfSjAq5oW8IRzkL+maQCiGLUNkYWxtugaGlxDQEj3mOUEB6fh1YAdOHPtBw8No8W6QiK5bQSaFxSkeKcPIzXQtEh/quQ4EejRSpJ0xgZeLylCZ0hYXpEETSeB61AhuFOWgbGs6AdQjD8XXohTyG1JArMN2f7jWuR0CGg+FlYEQw7Eqk5UWD8EkbkEDOhHWQeCzHeA21GFRh52UZGsP3GlVB0DEH3FnoRwY9GiQyUFMDkRW+TxgzD+o6WDgLFb8KKoHE+ugCIJkBmPLKNtGCOxoeh6CjzWIjHBoWqADjgO6+QNGeW4b1TJXUSQfcWehF0LhsDYMr8lb1kWDBT42IoOgkUP6OVQefGpb95fidJc2br/tH4lDrNafRC6Gw0C2ZsvA6KziKib9ILoZtZMGuP9ZpQ2d01BcXttFIKNM6BVnd5XSUc3B/1FGZu0ZxxFRTVza8rJPydVkNhHDCaCes7SFIbvlVbKvPqyMi+P1xw2sJdjCaMN0LRgSDDNoTXjBvtoSMB4LR+i0GMa1SlIymupdWKG/nYsYCqDsdi2kDGzVMkoSOJTNgSUR9u5Jq5gCYAomM+oJGMfu48HorOBMUttLpwI9ddCEjCgIqZQTMj3zsBik4lMm5LRC2Yk+suHg5RDK6Y8xbJTx/qgaJjQXELrQYsyDUXDgcUTXdh5uoLL5gKJHQwkfFb3UvzIJ+YB0AFzSf9/FQAKuhkUFxNK8zJv54EiApaFkWXJrRdMb/WJA1/M6wo55uzgKSoVAQ5Kq6sNSi+waKcT42DJpSsuLveoFhFKydi937oQtmKxTWXZP9ej2Kc/0LCEAeKhbRiInZNTmmoI0k30Euh8b/RNdSB4hJaMTQ7DVraktoT6dnNKMbjw32hha2sP3R/UhCNL45GKmtVAZdlltLh/cGCjc+MRipHBP+kZ7cgsy4spZVE45rR0HIwanMBD+TVhStpLNu4ZhS0lIRjIlhrXZhrFoXR+MJ+0EIU19DyW5KTYq5FsHjjO1+ASiGrS/htRopvWDhr0Nj7LUALUDnUIvJ7CikXxdGfhrMWnXxgDFTyw8M05u5cl0TyUEz9mM6aDOP6EwDNTHGsexSwZQzykDTm3zTWp9HvGwdoTimN+Bed2Uf4kUg5iGIFjXXqwfcuVYhKLqL4A40FGs+B5qC4g/2sWSPXng5AJQsVLKaxjLuzUMyiRd0wjHzh9OGAqrRLFPo79rOQtUjtS6l7Yzhr2J1cv3AyAFVpgyhw+HM0lhnRNxWpbYr7aKxnd3LHstNHA0iqUoWoAmNu2U1jqcbvQNulODYsaop0I/nug3MnolFVNSUZMKlqAjB+wTuksaDnkNqV5HkaazzMSH6y6oZTJqHC7q/8bBNpwYKj/3BJ7VF8mcaadzOS3PnKb24775Sj9hvbPXbs2IlHnfKtxU9uImnOoo2Loe1JeL4dYWZeAyTDzDnwp1sat3NAt2DhwU3dIu1QfIXOyp2NXguN4WbmHNzNLFiDxkXQ9jweVpnx0we/cfFaWl0MGgOzNiM2j0lSXcIBfazcuG46gLSEFrVSv8bvQatTuY5WlfGZbqhqwnUMH8qE795PUmWCJytzbpgIBSCKy/ppQxga/wytSjBpJ6Ma9+1ToRhQ8bXttCEMjedAK1J8g8ZqjXOgGLQL09+lDWHcP+5Jqao7qjLeBUWTip7ldB+y0PgHaFV/rMj4mqo0AwVucNqQhcaLoZUIXqFX0/85KJqXhFPW032oEr5rf0lVAG9WY3wEipYVo35MWgxNaHwMWoFgwjZGBRG9UyS1BgVmvEhaDEloPB1aRc/uSoxLoahSFLpwO2lDEo93R4lU0VuJc5ZUAyiw38PGsCEIjZdBWwJGvE9vLfjBKJGKIAocu5wM6yjh1qJHNfE0UgX4VxXGP0FRvShw8nIyLDpBmJmxUjOLVoK9kyEtKVbRqrizLUBKwMnLSZrXWpgZB97x3nOP3X//9Vc0fu/+pavXfcJGM49mGDwOWsGSaha0CdAEnPTITtItaincLNi4de3SRfOm9wxDqxOOnn/f2h0kaRZN2NGSKjinmv9qG6AJ2O+2N0maRb2EmbHxw9X3zJ8+HgOLNp0w4KTT7/uXk3QzjwgL2wfakmD/PlaxIANAFRg+9087SJpFTbiZk2T/+qWXHjsajaKqSQQtiiRVASDTrv/7dg7+6t+mQFqBpJdoFdyTBZAUwORrnu4jaeaFhZuxcefaJRdMFQBIqknQTlEFgElfv3v1O9u3bVoxe9j8O6eItKK4qZLnkLIARBOAgy9bsZ0kzTyKCDdzNm5cdfvsSWhUVUGOkjQBwLDx48cCCd2T0VLC1L5oifx0P0l5ABAVAD1nPbSBjWbmkU+4mTkbd7z6i0umjwQAUU2CnEU1AUBSKKpU/JXWknERNBsASROAYUdd9tsNzkY3M49oR7iZmXPAHeuWLZo9CY1JVVCkiAgapZLTKvD4cJxKRgBEFQCGHX7G91a8YxzYrXIO2vfu6gcvO6kHA6omQS0r/kZrhcYH0ZUXAEmqaBw2dfa19/39jS3BNvZufGHZXZectP8wDKiqgvpOcmSfRSs0ngXNrVGSqmLA1H3IrDMWfm/p//71xbUvDrj2xbW/W7r0loVnzTli8ggMnFRVUPeKm9jfUnjvF9BVwICSVDWh3aKqmgQdUVSfobVC57YvoKuQgUWSDizN6sApCTpqkr0/oLVC57YZUCloaKk4fje9FTr9ckD3DKA4ZTetFXrwobFQ2SOA4tTdtFYYxvUzAN0jgOKUzbRWSCN/PAq6RwDFQa/QvBW6c90MyB4BFCN/Slq0QBp5V0qyJ4AEzP1/0qIFuvFhdMmeAETRfed20rw5Rh/PgyZVGfIBCux3zyckzaMJmr94RDf2EEWBva9bS5JmFtEQRm587pHbzjpir1Ey5AOSAjjurhedA3qQtAtPnnvOWV8+dMLoPQFAVAAc+s0H12zsddI++uPx2ONURePog44+52vT9gK0MYkMsQAAVlA4IKwjAADwcACdASrgAOAAPjEWiUKiISEVKg5AIAMEsYQ4AY//lrH7NaaMXRF1Vfif3r0i7V+tXmP6lewfNx6Q863+B9Rf599gTnD+Yj91f2Q95H/s/uB7yP8T6gv9j/6Hppexl/jP+p7AH7LenJ+5nwh/1v/mfvD8Bn7Sf/v/y+4B6AHoAeof0p/pPoT77/tP5A+h/4789/bvyY/s3/p6FT0/2z/Df4L+0/7n81vu1/N/8bwd+X2oF+IfyX+4/k3/g/2b468AP5v/R/8h+Yf+H50vEA/VH/Wfl5+//1N/wvBM/F/9r2AP5l/cP+F/i/7j+zH0uf1f+//y/+O/c/2lfnX+Y/4v+Z/037afYN/I/6H/qv7t/mv+9/of///3fvM9lX7h+yV+tH/nRnH9rgBEljRKgfCb75GllYdZg3xZuftDVQuwfU6KdyUjnxtOf/v8hXhPy0KDhNBaaLXKPKcKlJQo9emIWF7YH6IMsWJg3X//7KaCww/4E5Q1ERC0kSewKKlfZeahynrLObiXst+0hOTB0DR8S1ApML6+1Tp43Oh1Go4TgV1/Gm9ilhyDnJHzWZJQosp0RprfsAoUGck6rtNLCHykOP6TaIor1L85CNeKphgd+Y8qUEbsn0poozQIYwdYNxl5hOAUAuiOtUBK9JEvZ36fBTwGU9xMQE8bDpRP+CMzS2017p5/oVSBxP+vKyTa8SPN9DsxxCIZiIuRzp5LCmdrAeNzeWXuhyxv42QL5BdZrjn1/We1rdm23hiHO34GisO9/cfAEbt4L9Im9mbDFhJJU+h91ixOOGKYGGl/82zw8JTqMu05LJ2p9ZgRXKbfoiWiUJyV+I87OWA07hctLAwl8wp4Gf9/T/ow4EJOguHd5O3iEY3a2XUYGEjlNblBuzpVAEvHNIBXzB147//LRv/9/J4L//H+YI7/cMDv0lc1i2BN6bHMk4iSY4PwxhVA/ub64ObqkRnuA69IQNf4njB2puTjZC2B/ORFGDoA1lJV/BExkpugvTqUMYlhDZ2PVg25yPqfCmjo+8O2Ew0/hLZZfxnv6a0cxR0aeerrM384PejKlkrzV7nXNtfaNevKViH16w7E2/v3A//zeZ6iTq/1Mq0rCucc6wElzR/7DAxL5JfqYsce9kFDvHtBAsm/v9BSLcCpwl6qSSrq1kxZCFIz1IrXX52y5CHsq+cMqYYN4Xsx6B/SqdvFW4O7El58+sAA/vATgRNEwvrDdceoQPv1yvMvbpyR52h37/OiI9IzIIKM8ri5ocHyBEfi2Z6DXahP5u6CH/vyNdGRkGb2Nf0XTeBNdV3uYE7saK51xwE279ewwjuPWhPHSvM1vSUEbSuZ4KNTzLm7UKpv8Mr2zESEyDHnYMl5M/a6msbe8PrV7wlkOJLSRHrQRMrE0DgUtocYBdUMvyjSg2ZpNE/c4qJpk5Q+vHQPjlLtpFlAsClXYCBheeo9LqzD+gWEZlVBFZaU8aU0k1QhNTETv2Yi8xdNviORbMPmHzHjAxBe3/BP4hwLgDzjZUH0qeVrc5b0b8knO4T23U8aFDeLc8WIigoaKjfBotgUbVs2y7KDA+B8Q9WL3x/Qe266SrKf75s3RS1BrjdAYkALFKL+hQH3s1dma0Lcc3UtD1Sn3GLHPpaGNf0knwmYebe9oDTJEDxdWT3cTajwPxH3sjhJbiJYfVx+iSQnK6aWe5iFYYpdA2Iq3NgSCcqp7SozaPrd6kIZrA+6SU4cj5ElNd7MqRPerUMLIzKeW1QK6EqzV3e+nlbwz/LuAsfA5F/XGhLuLVQbRh9gIG6qRuG71rjzKxlwAZ2WZjqbPGZl39GyOM9EtAiHwCQovPP++JU7YcLFzaClZLuYPTsIKUqI/5JaVxQlTIi/t4lLnsvn9Am1zyR+OCpeqv0xUDB0gDVEM1IEs8zaQOcYF7N4WHlx9gCNjUbFGE96NOwOKMEFMxkm1tZYv4zccZDJHAY2B1RN2dBYjo6oXVKJD+pLt6HffPTb+BwcJdaRY6/dk7JuNbWu2JBqIgDpHNIHZDtK4qXzkWXsufaL2r1JqY/557JDp5GBQ6vs3IAOR0WCVQe5PNfxsNfGV+DlIBSBQoeoG5/XMqlJnDsEphmvDZCoIjoM/34YVlH4IfhKkY4Z6GzGDAOzM4CjJnDjljMRA1L0Me/UFQpnkWjAhT955c3+KVcY9lQ0Y+EFCgZgyVqx6LMT+/lBTpfmhJEyxvB0t6k1JfE+34Yyac7nFSOGs7RaIfTIi7NWos5O7urRl/69M+KMDUM2A5urRPwxJFI719gDJT1EL2chP9XLaWEr4ureIoor7sAYWlA3/Zpbq3kfv5Sn9ZetapKJyfOqasNVCAC2V4QMkxP8yP72YR2RuqLq6Bjfuno4vn3jcUY0lTXnwCHrSMA82KINhneKgXMs+6zMLAmIvzR5ZVL6yoq9O/fzQtRtW+3eBAW9iUuZ5Uwlz56U7POAaESTRbCj583741Hjrva388pe7cWmaruPeC3ZywwPxClXh4cI8A8MabjRkNvKJTj4PG/JWJN3WHJUIfluMph4/7XMJPDJUbvmnciprVGW70+u6zXOHT8TBQ/JLvA5zZFBzQsy9E/O9JImOinMpTEqx89fJDHmKeFpBqkxjjNecqNQZZqPNBqypNlf3gPrwiIt4z1obi5RUxY7xqPCNX1BexD0hKk9XYcaBfDY8o2jKGAMgpE2ffFFIf+SSJn0Ae+PGCpNu+/lT7KSxeQOvzlLk3TJugRbj9UIWX0W7B9QU8ZyQ7kbsuDh8tpNlr9jCraqqn9le9Q2aPylTPHxo3LytTb8Ga+7z/i0/t4z/Z5MZWmrR0Tkk34t6dNS7DLn03eGm1Uc0NZ3vaz/sbtUN9XiqTrD6b1d1tlt7Y9CIrhAJ1dJEBvuu7lcZXh0GiAVeBNu+95NWdZCKoQh+noCeJbLftJDC9it5HOISG9ki+EqWj+PyJY4vLTiR6ARiDwRb3eKa0EuqJSq89H8MUX1BnDvwROdvdfx7Bc6vnNVYvv7QSbMwuygKGCQhVb2Y8L/dzEygeGVa61GovK4r4r+6IDr+AmwdbJ59JP4xdPnRdC2IaLnJFTiD8tJSkv83QBsOmggnz96bv0ntFPZiYj9i1GrnQ9UzNv7w0EoXQCZt6d6KO4G97P5AJyband5GUBg3FEtf5SUS9ii9v8nlMon9bOIAlpAJHhlLDugd2ZYJpmA5kh/t7hgRU/mB46dQNlYRzWkRW3PLdfZQuzTpAZI8jepRfAxH8yaBgk6OJhqC5tGepWmeqgW+glx1t1BYsCssUMpRr4u0PFD06mHVNeH7OctrHXtYBf2ZhnHd/baJj9kxAe/6dh0YLIx/jHJB4vf4I8TX4HdyH1PAtViBgRhr8iLd7m/daFEFyiHEZZAA4DQ6zi+vHuB4bfevBSUIrFXTlQSKdb8gL/2NozoTFV3B+rU5rLynpMB/NpHh+TXANZQ4XBSlCdICfM3SJ1I+mJaAYZuHF4ta1a/5Sl0oeTj4mbeHCxNf3YgAAjQSJ7z1WhyOVHXFQ1Qn2cTz7pjO46Z1lVpfXPgRdrA5Z+7epCeBvi98zZj2y0iCxngO/7dXDc8Jx3MP6h2qvrxXS1ebMjf6gH1RWewpo6PQ+AyAwCl/uUR+RVxOIy4WPZn3pugW4EwjIPLmXvfoqFgBjbSv4AedNlKaNcpTV8guoVF3Hw7HT7juA7rlt6DDz5JDNBJgeH4atg93SiprFnAEHQEDuT8kxl6kihoi78g92qiZ6AvO54QGr+VPdgI7ngZnvxWI870lmQb0uYBtDHuam4HujN9Z26juKat0hP0xPq60CgOScxDdUMu7emabuZUgFskGGb9KNm4ZgtHE/QHxyBWKqzqgyrPK6HV4Ww1D+BIoaokkNrPJVQKpA6hPmg4kjGh02j5uYQJfns8P6P3zwa+uFqiYmy0NO0xXuJDx8YLU6ShjQll+TP0F4LZBnz5phWfuwuaG3WzO3sTZ7W2wzAFKIEzzqCgsrbslvs0D/YxO9oeRAC64gjjAeSlT1ezXIKM1B7y0SKcJOqaH4dX4XvB4Ims71M8Z2NKZBJwKBDz+iO5+Ek0ONpn9YzfYlhox3XCgW+XzNmKn1aDstG/JPyWbrFQZTXOtGqvaDmhzljVA9lWtlHktxYG6KbSiPGR3qTdG3S/zCuXoTA1QAAbHUB0C++IURFOXXeCHh6NRIyCoCov1V0b/D+YSfaDXAd8g95tsBOGKivLiZCOsyhxBbRW9VM/rmMUIfP9vYtgc7eXstdolfZJnt74anA3FbO6hb31g12ocrNLGgIIo72T19fxybglsI7iq7ucvaaxw2oUCUXQzf856BUO/KfiuQCN3+906Pz/rm1KJ632U7wBDIE6djV4be/FLIL4EUJtsBJPV79NS63wzRf3xO3u3XJtpqYMfymb6e6c+37p7hNOSSR0iS3Vs7YGE5c53vStK8T36Sss0acd4EVVYlJbWMNYwLLPzpVufwaHTaBR6/c29aAcQTef++y+JOofwLgBL7x8HV71mjDgL1rnjqQk8njUtvfuOc6KplGWwY4kdtg7FUoCYdEut6iL55wW1QAdozXlBqvKXo0KixTpl9Pi8d90wnDcq1JPyLTA31F/K98PlN0Q17LyNOm3GWgAUrPwqv4s/Z33YzmpybsTLniCUYhfTIwoXBKJVbOVgX35HOoKRq/nHw5Hya0d3b4GVBXMg+Af4XdVrArKitS3P26S83ejBBQAAAHNhfVIQ12vKcGCudZgQhFsrE1/8dNWVrKx8EExfut7cqNHWBUK1LnZxc7R/3v1/VkoZ37mhu/79HkgzoxSYQJAo0rOQspihdB/GTC1njqCgtUQ48IkkNdgXCjzdw9EBfOhcpQOMG525beIAEpBRHvXAUOpqJTB8la4ZaYb8hCqNwQr5TOeosTz4Iewy9nv6k7E1N2HdMVBjRdWB8LbISHfSjH5ALo/o5P0vP2mnmuG1byHwUILCKtjKRpw47lPfv+62rclxEUryfAHDMEmIdpdzGvS12PfsWzdpg3isDd3pfItiMpi8qYAJNM2ypXn+k4Ljmmuy/CrJ/MCdrdtVLWVea0uyAUuYatiLY7J37Lv+h2xN6ravT2jv1ki2A+UPy5Goefo4bbAs5fXI1XOkAYL9YEcGDlfSGEGmloho3asxbWHqBibA7MEtwRV//t2xwAyym0KTkweRgwCLLJcAlSjMNLUoDi7sHJTtCaYjycZ17Cn9ae+8nrHb/nLeSnb/5FKUc1wuvtwl3NLCzD0LNvwrWQUvNG5m81iMda0i9jHustxYqnqdXthtvsyiRKLWt6SIzPLj6DdZr2AZBI+drPquyviK75hIS+s+BLRZjXpwMjHM1i2rD4/xoWdQY7myw+7/xil55TcP0a7K/kl9tdnGUvGFPx+z3zsc//n3klev9t5GQpYmaNqnykzHsP4tMscxYwnsSCqKVVOqQ0iiOtySBpVaKEIBMj9Fa5op9/kyIThXn/G/S24UyT8Hj6K6AAUoIzwyIZ2PiebnalOdFYJ0DqaHBuLeUk0/FFf8FNdAORt3MaecZmjJa3RBobh1GCrjS77rXpzbKZnDbT1OOm95U46fqT1iyelLP1Zc49zGL0+uJrsFbAAbDAP5XnHUrLJ5GtCNU9RDNy7J/DzDlqx5+0Sd43bcgYV53WLFum3fGaoeML5pLlI09tgY3Xa81B/SfoPceyx/lN7WqiY4VgwVFGBhR5A259+UXAIA8WL7KrxnFKWt9N5caVQAGscDKJczdviHXB4x7wMCHvZx9UteSgzvwodUB6qNJJzt87Tras0XerLVAiFCYAUOLRs91tKDpckl5FGFJqGhQOKk//9pNxyua2bK7mgWWUcYZfYlhkq27OTE72kQ1XYCLTvAgNfmBwf35taxKxFAyysZMQDn/4mfWOsSvgz+kEMCrswoCIlo1vpB+BFa+TmCteZUBRwrsucGpUqFAFN6yr9KM/1z5yWjOmNZ/9TuYVxGJ8jldYtHiNHBWB7vztC63j+B4SF+9NIsu2CXuLDzZ+Vu1DtmiZ3FFClVCe5tnkKPmLGDqZiIipGk1qUpJEsLhs5HNFz47F72XW3M5+9HYtz4D+JJ0RCczTbGy9fu8xIpf5m0IIrrJD5HbWNWha0m2ZOBPtFr/uSuFaAmnk+RtUVEqv2YSc3oBWUQDa48O3kT9TAjY4BKRaEYn3MeZBXiquqgBol5KaoXm47hPf8TZHpGhKdSV52MKrBLRNDiYYb6+f1YpgjvWZUN+/a6oTbF3PJfPTBkMZcuDsb5QtT7+7oMjAWvqf6UGTitNZbsRNooAr82RbE96XgKtZ3NCi62Nzg49zjgJ//lK+vkS/Zz5afj2GDwpQHT4OW4jzM4FqHFzEonu1diZqVtimreb5iglhZB7+ZpavHVWzrdL1Mg/cTMmmf7rMVsrIaohDCfDfBxVa7susiKxwZNCP5+cm9MTzMNV9H9iDkS7lF062cIzKGJ3YqNQJe7QN6QkxeTqmS8Hzx9UKygh1Wiogr43623oFBYg61DsqvQvks5QNRMpHGGsv1OnXPb1rGW0qpJUVN9b9IXSvPCcG4m1V43+PXnmXuwOYQTpzYX/jEX6Y/h5jsbcUXe8NhnD6pDksyw9o8emihRBi+lQEhhj96g7LUyiwHaP06AR84fz8YTmxFQClLOAteRVWpcSYSI6bEPx3S+3EFzAmEVv1L59zyWdFo77ZBMKfFFmgeFSTBAZuePCOrG2tYHLZdf5eOALpxJPi1rvcG6IWbx4RMamwHW4zD4JEla7whOjBZAE7Eoe9Yi5NERbg0F+AZB+KgEWweXu7SCSj7BESIR3R2N//mushdAJOS9qKdbkw8z/Ee1e6pHRcQcB1MzjOU5VhHToV1jzYak7lZ6TjhD4rVSCsRv7OnLdg4NMXZKAxN4NfWJWHzESS2QNjq4M+b7TKccWhLdkrkGGhWV1EKQw6DxGZa5cIuBGMxI7I5NamABziyw6eK48TEzECXE+YOInTL2GleKr/uQM4/jE/0BnIwxbWvCRn5P/UgJriFDILAV6xh4KTzQcAqenhEMx9vpj9ZNvr8dOMBR2K8RDXodN7s6RnyXHdAVZriohCd9s/z0uqXnFVpziPeu99cUVlUCQ0QrMWZiqQQ0US3BjZ/W63DlJjb+AmyUps1MXlSs3XkahXfsfzU6RnbC31vuORc82u8XLhL1xptUCTed6nej/IquP7ecCoxDZOdrA+RG41YMTggeTiqvGD1xsB4zxT0fM7F2efa4M5H6hiBhKVhTLSm44L8et+mqHKnkCrDDd3ejjvlXr98Lh4RS76pIXJp//X5H0nb+Edwv7Ab7S0dtenO88z9g8BUida5W/HCRcu+HWp6tRVV8vG4mzOKQqIlaqQJ2NfP3r17VbEMWOPWhKDVT2BgFcM/v/i2UDiYGL/1wYwr8HxgRCfKbsJ6VT00RU08aygHl0osibAHNgfZamKiEdON26ZV2AB/3DB4873C4/Bntu1kLWgr/RFpOaW7ZuJ4nowGw82GSJE8M/RCFwVq/GnzhxfAoFZOdj6QY7FjpKFx0+ghmgihKHssRFTrUVUXlwLVg6DMYTqH1jVEASaio0itztmbPKVKxvitBGsDLDTTArNFSipbL5Dtp5v5fScm7RUhwAXKm6QPfsR4x5DBIpCqdpKcrQ61w7ipwJfsprBlkmAphWnr34xcqDkVEeemdmoBKXNmGt2wANlLvOJIigzKg7KiH+OID3I6zWpAQbxwPzZWv2o//ri8cYvA5B+Yhi4GcQxAntJr9lXLdQb8YHC5mCDGu4cAzcZvg8kW4s95QVbhgNKl3Wo0FXTqZ2vwZAOFpyyfZDHxkQADHs1Qc1ahDB5nDfOu9b7RAwC/u78rsQaBQSHIXr/U7+DhCGbIusgRRr7X3dj1LSdIwJmZmtx+S3q2oiEJ+WYDMwBqqlfwB4yOXupmhGc4sNfkP5/gTtQK7PydEoetv+oX3smUjhs7fHfCxJfgzCQIP+ifP5AcDFiPdCudeyPX9+68IEjRakNIe3vCqVJ5WxDKzpRJ40zDZQ0RAxeiCR7QXfDFaEI35XUJOgw+9QitF8cY7EWRLbXz++odChLonSXTVySmJDU/RyR/dTxAfKGLj2cqxVaEnPQSQjiE6Np+WXothaC8JZjKilT4/tBUj7GmxpOY3i3+JWSSXrYQNcgcyymp4WZuzS0U8zOnyGoHyOcyZQpxEmcMx3h9NQblJBGWcaj/tqgYqOfBGwgrQWcNR00uUSyqpVxpNj069stMB5lboemb1iRVJK9xvoHtsbmZONqB/k1aQ45oeZIupUJHDA2FedRXrnqVVkoWsQlfb6M6iSBzY/wnpMUgakgr2q6sijsFvxqPluQ2vojnSbneSOdmg160HF2fgPMHCTAu0nDL0AUL12B5tt+qSxc1bCLXhYGD+WceXDfHA2L0+h2ReAaRwRwBW185uSYR21JG9ZtMOYTmImYALxpxNOS2Y53GKhMicU968wyDPdSU+T26423IXX0Y4CXyareOLEQoY23eFgEAHJ0gC7CZ+Z363fMue8C+ch00v+VwglWN/VIpYOVfRsiwjl/Lpc4UIS4FddzCffc8YH7GKU9Fgq9VvNdMfNMQBj174wUQQ6pmHdk1kxI1USri1i/Ryu/SCeNnCOAzlfMtR6yx5/SZK5ZMAySq2yAAHLXRWAFNZYauQLgirJM0RCOO2aFaxnkJkQ0TvtmZ6xtWOffoaRvQcZiT8RzPu+XoJgpPG7v0gXVPwDr497lW19UdxyZ5oTZGdv1bZv8glGshDga81kBQXbBfJOl4Zlpv7aT7hGBTs8Z1gFSgjOCNXVqtIG26xPICUv5hkwbZRGRdeWmnFx800iygC/ThFSeuTE0bA6gbZQpH6ZAMfDgPZHa8N5pcZF7Z40eeZAC83/IkIpoRVu2YsvGtw0JkS3EaflDA//v8VNI5uTYCOmqLKYIeJx9tydyyx5Q7zQ4sqMj+8Q8uJfDSmuzVrXhoVfWzlHlNbVXWC4J5I+V6YYKy8QqtbQ+itj1DmEUG49yJMw3bOyNzuhSdM39WxDXRS7gO4VkvbpjiXA5Ww22QZYqyjy4mr4FRhweVTmODA91/4d8qbPeKNqUhHcVCPKK69u0EmqbGsb/xlAwhqmegrj4bGbip9X9n844GuKYPpKkc3U8COfERXjvEe1CXangpQ9viFveQFFjEUvVWmnvft0QRTZJqeX5H6qAvTOfzxYaxmf0ehE5qkZxBEEspZIBCxND+njYP2unt3VgEoLg5nqWLEM+tkE37L9VRsmo32fwwHD+3Z/9iWaHgbjXA2J+ZTcxcQvgp+vKe2cLbWxM0wTGlCOd77S2OmL4ltgJS/3aHUcbqx048z4XH+HOFdw3tr6FdpxNe4iNTHE05LMRhAfxaJfVk/xxqBZzOP6JCsOrT0Cdjizmpp+XWVCaCC4vednJKkY1EvArfCNjlvQjN2umZKXqfr6bYZgbP4K86N3qZAJB1GTZzhDH63/sBmHMhTc+5ZuFItcsgsz1Jul78Qys0HRDZXk8dPHgGfu5pR1WUc32BltKcDhOEpE4qkDdvvIdOXa1jBdRyDXAPzE6LR0kthlA64wDDkI77YJ08eSujkSMfW6GraYaaKcjWIDkPDM/zxEOA2YJR65Q85iNQt80loQuuUFrU2LlIZgTF+EvDzWGym9uhQge+fpTfptjw3cEj4eoLH1lkiCyK+2Ols0wKAyNYkr6AXIy67qIodagZ3AzzTs+/O4v6LLFRPkIv6f3zRravLOSGHzojfp4d55Ja/N8d1tCrwHuuf/7S3pXPUv+OrWDcPSw7GGZAEEFHBr9a3Ahqfx+0xUb6Al6/uoftrEX2yRo6ELz2PvPmiXoKxOVVzjVDtI87MyKHEEzTj7M1OZyuK7slS1/gI88ohjwOQR/KceP8WoxlNPZ2K5efW+EbdxAWeSWNhTv24ssT9ShEtUlXerculADM6fQ4gGwR1FT4sog8PkAsDTO7NGPwTCJdmpbze8t3SmBXdM32S40m6fWl3f1z2kXJxayvPDcRJOYB8EUeflBEGomIqnHLvLCg7h5vAyIFAztOFip4Zjb9+v58meBnespfBqaYwghruKuGUifxuPtdCx/uwCZWGOm9r5+4/Io7HBWswT8sVHnENcSJzwqsOah6YRomI1vdmwphKS/d7eLhJ6TwN+7ABv37gh7uUShNdS/40qbOw7VtJwriR+jmbFRwo+CwdBwtH9ha1KJlhV/sp0tntlGY/gsFWtevT5fXeKYAEFxqxmZBFs1n2Yot4bdpiFbrC0gm8DwrP8q+nZYcrxWimydWV6PKwlq4+aTwS5ZFsD3gHLfHaE9hEboyXjiVcYJvrfd+eCgA5Nj4u7SManxy9dn7ZmzkC2M5xTRzSabvNRKPEj+QYhNbDL2kU2/QaUchgPbRYsp0or7waUqhcM/XYUotsEf2RNeOCtkQlDgpZUN9yZfqTff52ZK4gzZ27VpuRoSsSvK6HiiLDsELd713EoFhdp1176+S4tNsNceb25pSR/CEc6mSigSRubz1w3/Yny7XjnpgPy1QM415SNPXm4Rk+JDWUYV+omoH5cOPiJP4TEDSd4a0kAV4AH+IPwT8dwmV/xt5dQ/zafAWy6SWihH7m2kg9mihDh/WCIu5VxKePmBVLRzmbAC3qqUqnk4YIbs+29aDui4qcPFWTbZv1lt5ozHWanJAcwRhOqH88n0lvOLNw+gKpxnSZm18epZucEv6W3nYBQx1rMeo+3J0+KmSwWQIStN1zCpkMAYbEBcFW+jrJaOIxBVUfgjbxjREZsOvWe4+/REzUqlftFhLoeWL+mVPGJX5myNiBz/0fDnkxqwy1DTpOV6iYlWL4QrKlqup+VnCjoF6LuZcg1kmkULZBb38roCSaGFXWvjS6f8xdn5ga8IgZ2Hu8vA2Rr+bQDEjgLdJwTGk1fwZUXybxBU4Mzz73nCM/yZaVLRG4OtFDF0jHexjK/xdcxt0j+s+Idi0EQMz6vsAtVvWD7P8Chiqd7320+JW8ACxQMl0yXfqVp6ixWAoNXfpSAeYHxt3+Tf59YBO4ZzaWWidTS9ISrODKpFLy4qZSGjDl7Q+Si2+qDYtBKsC0hgr2g6L5BGE2YbpdE2swYLXICoK2qSUnHJh5uvv6ejC6RlEtfFKZY7xNmcHK94BNiYrnQ0p4YU7bmMfn2WprI03wsrWGWlv/qzhOglw+dnPJkxIcqK69F3zhCo1urA26MJJfa5OiZyZ/MkJd0BOKA8MpmpKGdm6U9/52C8d3/z8m4n5iZHQP4eLZKjX4HZF6lpGm4w+ryeVueVTGprUHrEe8e+3lMHweAUVaqySR4wJOgZi73yRT2T+ysgZqm3nDndd9SqEyIuWpMH3169b9DrcO4FdLHbmyGECrLyq2y23gOddgrR/XFugtd9ZQEECrYXXmVH5sQPQ+LH5Efp7KkRPCrnL42gIhcRLeyNmr5oQCfsFP2AvbdaI/EtKg2C62naTnvuquBw2it4z6zmk8A/CpQ6CSnbPXBXTtsFVSPwKXD1RI+Fk3K612QspAsx+hsIBcqWMoGNN2VsJX2B9m07UHe++VCXu//5iuKz7rfE5Dln4ieggD8vWWcVyK5uEBfUrAkUAFSI7T9SJcuLzqHokqmhR2tb6boDUdi/yYcCuqcmC5ppUgr9co4RDrbl9osr4B+O4rb+6b0qK+bhoMVXd7Z4PKfWtPsBGyTgLLNxxrJxM2JamVatXbBYrfDUFVk4j1pbXfcUAIt8paQYLxVFO5M/uHoHS5ZwA9iYCc6SbnDjpqPLienNdXIOFQC0Pf+Q606KMld3ZgupqaX5lKvDSM3dn53bvl+jjfS8gyyd8eOle/99j6G1MmHz934phpXxR+k2G7A0hy/o1mT1hDD96s6iFMkwI8Z5/h7zCt6nM0ioEcaVkLOP3wMAXn0PmogC93hd2sbUpaPxM4ZZ4nzj5sSzGttfTwAXvjM/GHiAx9nAAAG17aEzGjLvSY0eHvaMXPryrULXaCboDJL3EyGGdrb8Yem3yP3tsAznHch/a5dLnhav+ZZQZ5i44espFnXbjhurKd/raDWMOgE1W/9FscyeJxmIB8hf2xOYgQoL5f/gKTgMASDuQwGvGYQcvSj2oD8EAAAiAAAAAAAA=", Fu = (i, e, t) => {
  if (i.key === "Escape") {
    i.stopPropagation(), e();
    return;
  }
  if (i.key !== "Tab") return;
  const r = t();
  if (!r.length) return;
  const a = r[0], n = r[r.length - 1];
  i.shiftKey && document.activeElement === a ? (i.preventDefault(), n.focus()) : !i.shiftKey && document.activeElement === n && (i.preventDefault(), a.focus());
};
var Iu = /* @__PURE__ */ O('<div class="scrim svelte-1geteh3"></div>'), Ru = /* @__PURE__ */ O('<footer class="foot svelte-1geteh3"><!></footer>'), Hu = /* @__PURE__ */ O('<!> <section role="dialog" aria-modal="true" tabindex="-1"><header class="head svelte-1geteh3"><h2 class="title svelte-1geteh3"> </h2> <!> <button class="close svelte-1geteh3" type="button"><svg class="x" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path class="bars svelte-1geteh3" d="M6.6 6.6l10.8 10.8M17.4 6.6L6.6 17.4"></path></svg></button></header> <div class="body svelte-1geteh3"><!></div> <!></section>', 1);
const Nu = {
  hash: "svelte-1geteh3",
  code: `.scrim.svelte-1geteh3 {position:absolute;inset:0;background:rgba(4, 3, 8, 0.72);pointer-events:auto;}.hud-panel.svelte-1geteh3 {position:absolute;display:flex;flex-direction:column;--hud-line: rgba(255, 255, 255, 0.14);--hud-raised: #17151c;box-sizing:border-box;color:#fff;background:#0b0a0f;border:5px solid #fff;border-radius:24px;pointer-events:auto;outline:none;overflow:hidden;
		/* centred with auto margins, not translate(-50%) (which can land on half a pixel and blur the text); fits its
		   content and scrolls inside when too tall */left:0;right:0;margin:auto;top:calc(var(--hud-safe-t) + 16px);bottom:calc(var(--hud-safe-b) + 16px);width:min(1000px, calc(100% - 28px));height:fit-content;max-height:calc(100% - var(--hud-safe-t) - var(--hud-safe-b) - 32px);}
	/* the bonus menu (bare + wide): no box of its own, just the cards over a dimmed game */.dialog.wide.bare.svelte-1geteh3 {background:none;border:0;border-radius:0;overflow:visible;}.dialog.compact.svelte-1geteh3 {width:min(340px, calc(100% - var(--hud-gap) * 2));}.head.svelte-1geteh3 {display:flex;align-items:center;gap:12px;padding:14px 16px 6px 22px;flex:none;}.title.svelte-1geteh3 {margin:0;flex:1;font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);font-size:calc(27px * var(--gh-font-k, 1));line-height:1;letter-spacing:0.02em;text-transform:uppercase;color:#fff;}.title.svelte-1geteh3::after {content:'';display:block;width:48px;height:5px;margin-top:4px;background:var(--gh-tile);}
	/* a white-edged square with a flat block of the game's colour behind its corner */.close.svelte-1geteh3 {display:grid;place-items:center;width:40px;height:40px;padding:0;border:4px solid #fff;border-radius:12px;background:#0b0a0f;box-shadow:4px 4px 0 var(--gh-tile);color:#fff;cursor:pointer;}.close.svelte-1geteh3:hover {background:#2a2730;}.close.svelte-1geteh3:active {translate:3px 3px;box-shadow:1px 1px 0 var(--gh-tile);}.bars.svelte-1geteh3 {fill:none;stroke:currentColor;stroke-width:3.4;stroke-linecap:round;}

	/* flex-basis auto, not 0 (\`flex: 1\`): a dialog is \`height: fit-content\`, and iPhone Safari sizes that from the
	   body's flex-basis, so a 0 basis shrank Game Info to its title and one line of text (Stake review, 2026-12-01).
	   With auto the panel fits its content and still scrolls inside when it hits max-height */.body.svelte-1geteh3 {flex:1 1 auto;min-height:0;overflow:auto;padding:16px 20px 20px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#fff transparent;}.foot.svelte-1geteh3 {flex:none;padding:12px 20px 16px;border-top:1px solid var(--hud-line);}

	/* bare (the bonus menu): no title bar, the close button floats top-right */.bare.svelte-1geteh3 .head:where(.svelte-1geteh3) {position:absolute;top:0;right:0;z-index:2;padding:14px;border-bottom:0;}.bare.svelte-1geteh3 .title:where(.svelte-1geteh3) {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}
	/* the bonus menu: scrolls up and down on phones, with no visible scrollbar */.wide.svelte-1geteh3 .body:where(.svelte-1geteh3) {overflow-x:hidden;overflow-y:auto;scrollbar-width:none;}.wide.svelte-1geteh3 .body:where(.svelte-1geteh3)::-webkit-scrollbar {display:none;}.bare.svelte-1geteh3 .body:where(.svelte-1geteh3) {padding:18px 20px 20px;}

	/* the bonus menu (owner 2026-12-23) takes the whole screen over a dimmed, sharp game (no blur), its
	   name top left with a gold rule under it, the close button top right */.scrim.svelte-1geteh3:has(+ .dialog.wide.bare:where(.svelte-1geteh3)) {background:rgba(12, 8, 6, 0.86);backdrop-filter:none;-webkit-backdrop-filter:none;}.dialog.wide.bare.svelte-1geteh3 {top:calc(var(--hud-safe-t) + 6px);bottom:calc(var(--hud-safe-b) + 6px);max-height:calc(100% - var(--hud-safe-t) - var(--hud-safe-b) - 12px);width:min(1360px, calc(100% - 24px));}.bare.svelte-1geteh3 .head:where(.svelte-1geteh3) {left:0;padding:12px 20px;}.bare.svelte-1geteh3 .title:where(.svelte-1geteh3) {position:static;width:auto;height:auto;overflow:visible;clip:auto;font-family:var(--gh-font);font-size:34px;font-weight:700;line-height:1;letter-spacing:0.04em;color:#f7ecd2;}.bare.svelte-1geteh3 .title:where(.svelte-1geteh3)::after {content:'';display:block;width:64px;height:4px;margin-top:3px;background:var(--gh-buy);}.bare.svelte-1geteh3 .close:where(.svelte-1geteh3) {width:44px;height:44px;border-radius:4px;border:3px solid var(--gh-edge);background:var(--gh-card);box-shadow:none;}.bare.svelte-1geteh3 .body:where(.svelte-1geteh3) {padding:72px 20px 14px;}

	@container hud (max-width: 599px) {.dialog.svelte-1geteh3:not(.bare) {border-width:4px;width:calc(100% - 16px);}.dialog.compact.svelte-1geteh3 {width:min(340px, calc(100% - 24px));}.body.svelte-1geteh3 {padding:12px 14px 18px;}
	}
	/* phones and narrow windows: the bonus menu uses the whole screen height, down over the (blurred) bar, so the
	   list has every bit of room; it scrolls inside */
	@container hud (max-width: 759px) {.dialog.wide.svelte-1geteh3 {top:calc(var(--hud-safe-t) + var(--hud-gap));bottom:calc(var(--hud-safe-b) + var(--hud-gap));max-height:calc(100% - var(--hud-safe-t) - var(--hud-safe-b) - var(--hud-gap) * 2);}
	}`
};
function $a(i, e) {
  Rt(e, !0), Xt(i, Nu);
  const t = /* @__PURE__ */ J(() => e.variant ?? "dialog");
  let r, a, n = !1;
  const s = () => {
    if (n) return;
    n = !0;
    const z = Je(0.18);
    if (!z) return e.onclose();
    const C = Qe.timeline({ onComplete: () => e.onclose() });
    C.to(r, d(t) === "dialog" ? {
      opacity: 0,
      scale: 0.96,
      duration: z,
      ease: "power2.in"
    } : {
      opacity: 0,
      y: 16,
      duration: z,
      ease: "power2.in"
    }, 0), a && C.to(a, { opacity: 0, duration: z }, 0), setTimeout(() => e.onclose(), z * 1e3 + 200);
  }, o = () => [
    ...r.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
  ].filter((z) => !z.hasAttribute("disabled") && z.offsetParent !== null);
  In(() => {
    const z = e.returnFocus ?? document.activeElement;
    (r.querySelector("[data-autofocus]") ?? o()[0] ?? r).focus({ preventScroll: !0 });
    const M = (Q) => {
      Q.stopPropagation(), Q.preventDefault();
    }, B = (Q) => {
      const q = Q.target;
      !q || n || r.contains(q) || q.closest('[role="dialog"]') || (Q.stopPropagation(), window.addEventListener("click", M, { capture: !0, once: !0 }), setTimeout(() => window.removeEventListener("click", M, { capture: !0 }), 500), s());
    };
    return window.addEventListener("pointerdown", B, { capture: !0 }), () => {
      var Q;
      window.removeEventListener("pointerdown", B, { capture: !0 }), (Q = z == null ? void 0 : z.focus) == null || Q.call(z, { preventScroll: !0 });
    };
  });
  var l = Hu(), p = K(l);
  {
    var u = (z) => {
      var C = Iu();
      C.__click = s, Vt(C, (M) => a = M, () => a), b(z, C);
    };
    D(p, (z) => {
      d(t) === "dialog" && z(u);
    });
  }
  var c = y(p, 2);
  let h;
  c.__keydown = [Fu, s, o];
  var v = m(c), g = m(v), f = m(g), x = y(g, 2);
  {
    var A = (z) => {
      var C = ye(), M = K(C);
      si(M, () => e.header), b(z, C);
    };
    D(x, (z) => {
      e.header && z(A);
    });
  }
  var w = y(x, 2);
  w.__click = s;
  var _ = y(v, 2), k = m(_);
  si(k, () => e.children);
  var S = y(_, 2);
  {
    var I = (z) => {
      var C = Ru(), M = m(C);
      si(M, () => e.footer), b(z, C);
    };
    D(S, (z) => {
      e.footer && z(I);
    });
  }
  Vt(c, (z) => r = z, () => r), Ur(c, (z, C) => en == null ? void 0 : en(z, C), () => d(t) === "dialog" ? "scale" : "bottom"), R(() => {
    h = Ee(c, 1, `hud-panel ${d(t) ?? ""} align-${e.align ?? "left"}`, "svelte-1geteh3", h, {
      bare: e.bare,
      compact: e.compact,
      wide: e.wide
    }), N(c, "aria-labelledby", `${e.id ?? ""}-title`), N(g, "id", `${e.id ?? ""}-title`), H(f, e.title), N(w, "aria-label", `Close ${e.title ?? ""}`);
  }), b(i, l), Ht();
}
xr(["click", "keydown"]);
const Ma = 7.2, Uu = -90 * Math.PI / 180, pa = -16 * Math.PI / 180, Is = (i) => `${(12 + Ma * Math.cos(i)).toFixed(2)} ${(12 + Ma * Math.sin(i)).toFixed(2)}`, fa = {
  x: 12 + Ma * Math.cos(pa),
  y: 12 + Ma * Math.sin(pa)
}, Rs = { x: -Math.sin(pa), y: Math.cos(pa) }, ri = { x: Math.cos(pa), y: Math.sin(pa) };
[
  [fa.x + Rs.x * 4.4, fa.y + Rs.y * 4.4],
  [fa.x - ri.x * 3.2, fa.y - ri.y * 3.2],
  [fa.x + ri.x * 3.2, fa.y + ri.y * 3.2]
].map(([i, e]) => `${i.toFixed(2)},${e.toFixed(2)}`).join(" ");
`${Is(Uu)}${Ma}${Ma}${Is(pa)}`;
const Hs = 9.4, Oa = [0, 1, 2, 3, 4].map((i) => {
  const e = (-90 + i * 72) * Math.PI / 180;
  return `${(12 + Hs * Math.cos(e)).toFixed(2)} ${(12 + Hs * Math.sin(e)).toFixed(2)}`;
}), Qu = `M ${Oa[0]} L ${Oa[2]} L ${Oa[4]} L ${Oa[1]} L ${Oa[3]} Z`;
var Vu = /* @__PURE__ */ Xe('<circle cx="12" cy="12" r="10.6" stroke-width="1.6"></circle><path stroke-width="1.6" stroke-linejoin="miter" stroke-miterlimit="10"></path><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"></circle>', 1), qu = /* @__PURE__ */ Xe('<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" fill="currentColor" stroke="none"></rect>'), Yu = /* @__PURE__ */ Xe('<path d="M4.5 12a7.5 7.5 0 0 1 12.8-5.3"></path><path d="M17.6 3.6v3.4h-3.4"></path><path d="M19.5 12a7.5 7.5 0 0 1-12.8 5.3"></path><path d="M6.4 20.4V17h3.4"></path><path d="M10.3 9.3v5.4l4.4-2.7z" fill="currentColor" stroke-width="1.4"></path>', 1), Wu = /* @__PURE__ */ Xe('<path d="M13.2 2.8 5.6 13.4h5.6l-1 7.8 7.6-10.6h-5.6z" fill="currentColor" stroke-width="1.4"></path>'), Gu = /* @__PURE__ */ Xe('<path d="M4 6.5h16"></path><path d="M4 12h11"></path><path d="M4 17.5h7"></path>', 1), Zu = /* @__PURE__ */ Xe('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"></path>'), Ju = /* @__PURE__ */ Xe('<path d="M12 5.5v13M5.5 12h13"></path>'), ju = /* @__PURE__ */ Xe('<path d="M5.5 12h13"></path>'), Xu = /* @__PURE__ */ Xe('<path d="M15.5 9a4.2 4.2 0 0 1 0 6"></path><path d="M18.2 6.5a8 8 0 0 1 0 11"></path>', 1), Ku = /* @__PURE__ */ Xe('<path d="M15.5 9.5l5 5M20.5 9.5l-5 5"></path>'), $u = /* @__PURE__ */ Xe('<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" stroke-width="1.6"></path><!>', 1), ec = /* @__PURE__ */ Xe('<path d="M3.5 3.5l17 17"></path>'), tc = /* @__PURE__ */ Xe('<path d="M9 17.5V6.2l10-2v11"></path><circle cx="6.8" cy="17.6" r="2.3" fill="currentColor"></circle><circle cx="16.8" cy="15.4" r="2.3" fill="currentColor"></circle><!>', 1), rc = /* @__PURE__ */ Xe('<circle cx="12" cy="12" r="8.5"></circle><path d="M12 11v5.5"></path><circle cx="12" cy="7.8" r="0.6" fill="currentColor"></circle>', 1), ac = /* @__PURE__ */ Xe('<path d="M4.2 12a7.8 7.8 0 1 0 2.3-5.5"></path><path d="M4 4.5V8h3.5"></path><path d="M12 8v4.3l2.8 1.8"></path>', 1), ic = /* @__PURE__ */ Xe('<path d="M5 5.5c2.3-1 4.7-1 7 .4 2.3-1.4 4.7-1.4 7-.4v13c-2.3-1-4.7-1-7 .4-2.3-1.4-4.7-1.4-7-.4z"></path><path d="M12 5.9v13"></path>', 1), nc = /* @__PURE__ */ Xe('<path d="M12 3.5l2.4 5.1 5.6.7-4.1 3.9 1 5.5L12 16l-4.9 2.7 1-5.5L4 9.3l5.6-.7z" fill="currentColor" stroke-width="1.4"></path>'), sc = /* @__PURE__ */ Xe('<path d="M5.5 12.5l4.2 4.2 8.8-9.4"></path>'), oc = /* @__PURE__ */ Xe('<path d="M7 9.5l5 5 5-5"></path>'), lc = /* @__PURE__ */ Xe('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><!></svg>');
const dc = {
  hash: "svelte-1qg82sh",
  code: ".hud-icon.svelte-1qg82sh {display:block;flex:none;overflow:visible;}"
};
function rn(i, e) {
  Rt(e, !0), Xt(i, dc);
  const t = er(e, "size", 3, 24), r = er(e, "class", 3, "");
  var a = lc(), n = m(a);
  {
    var s = (l) => {
      var p = Vu(), u = y(K(p));
      N(u, "d", Qu), b(l, p);
    }, o = (l) => {
      var p = ye(), u = K(p);
      {
        var c = (v) => {
          var g = qu();
          b(v, g);
        }, h = (v) => {
          var g = ye(), f = K(g);
          {
            var x = (w) => {
              var _ = Yu();
              b(w, _);
            }, A = (w) => {
              var _ = ye(), k = K(_);
              {
                var S = (z) => {
                  var C = Wu();
                  b(z, C);
                }, I = (z) => {
                  var C = ye(), M = K(C);
                  {
                    var B = (q) => {
                      var W = Gu();
                      b(q, W);
                    }, Q = (q) => {
                      var W = ye(), X = K(W);
                      {
                        var E = (P) => {
                          var U = Zu();
                          b(P, U);
                        }, L = (P) => {
                          var U = ye(), G = K(U);
                          {
                            var V = (ue) => {
                              var fe = Ju();
                              b(ue, fe);
                            }, le = (ue) => {
                              var fe = ye(), ve = K(fe);
                              {
                                var ge = (ce) => {
                                  var re = ju();
                                  b(ce, re);
                                }, De = (ce) => {
                                  var re = ye(), ae = K(re);
                                  {
                                    var ie = (he) => {
                                      var se = $u(), _e = y(K(se));
                                      {
                                        var ee = (te) => {
                                          var j = Xu();
                                          b(te, j);
                                        }, de = (te) => {
                                          var j = Ku();
                                          b(te, j);
                                        };
                                        D(_e, (te) => {
                                          e.name === "sound" ? te(ee) : te(de, !1);
                                        });
                                      }
                                      b(he, se);
                                    }, ne = (he) => {
                                      var se = ye(), _e = K(se);
                                      {
                                        var ee = (te) => {
                                          var j = tc(), oe = y(K(j), 3);
                                          {
                                            var xe = (Z) => {
                                              var Ae = ec();
                                              b(Z, Ae);
                                            };
                                            D(oe, (Z) => {
                                              e.name === "musicOff" && Z(xe);
                                            });
                                          }
                                          b(te, j);
                                        }, de = (te) => {
                                          var j = ye(), oe = K(j);
                                          {
                                            var xe = (Ae) => {
                                              var Be = rc();
                                              b(Ae, Be);
                                            }, Z = (Ae) => {
                                              var Be = ye(), lt = K(Be);
                                              {
                                                var Re = (Pe) => {
                                                  var rt = ac();
                                                  b(Pe, rt);
                                                }, Ue = (Pe) => {
                                                  var rt = ye(), dt = K(rt);
                                                  {
                                                    var pt = (ct) => {
                                                      var et = ic();
                                                      b(ct, et);
                                                    }, ut = (ct) => {
                                                      var et = ye(), ht = K(et);
                                                      {
                                                        var gt = (Se) => {
                                                          var Ze = nc();
                                                          b(Se, Ze);
                                                        }, Ct = (Se) => {
                                                          var Ze = ye(), Le = K(Ze);
                                                          {
                                                            var ft = (ze) => {
                                                              var Ye = sc();
                                                              b(ze, Ye);
                                                            }, Pt = (ze) => {
                                                              var Ye = ye(), mt = K(Ye);
                                                              {
                                                                var bt = (kt) => {
                                                                  var Lt = oc();
                                                                  b(kt, Lt);
                                                                };
                                                                D(
                                                                  mt,
                                                                  (kt) => {
                                                                    e.name === "chevron" && kt(bt);
                                                                  },
                                                                  !0
                                                                );
                                                              }
                                                              b(ze, Ye);
                                                            };
                                                            D(
                                                              Le,
                                                              (ze) => {
                                                                e.name === "check" ? ze(ft) : ze(Pt, !1);
                                                              },
                                                              !0
                                                            );
                                                          }
                                                          b(Se, Ze);
                                                        };
                                                        D(
                                                          ht,
                                                          (Se) => {
                                                            e.name === "bonus" ? Se(gt) : Se(Ct, !1);
                                                          },
                                                          !0
                                                        );
                                                      }
                                                      b(ct, et);
                                                    };
                                                    D(
                                                      dt,
                                                      (ct) => {
                                                        e.name === "rules" ? ct(pt) : ct(ut, !1);
                                                      },
                                                      !0
                                                    );
                                                  }
                                                  b(Pe, rt);
                                                };
                                                D(
                                                  lt,
                                                  (Pe) => {
                                                    e.name === "history" ? Pe(Re) : Pe(Ue, !1);
                                                  },
                                                  !0
                                                );
                                              }
                                              b(Ae, Be);
                                            };
                                            D(
                                              oe,
                                              (Ae) => {
                                                e.name === "info" ? Ae(xe) : Ae(Z, !1);
                                              },
                                              !0
                                            );
                                          }
                                          b(te, j);
                                        };
                                        D(
                                          _e,
                                          (te) => {
                                            e.name === "music" || e.name === "musicOff" ? te(ee) : te(de, !1);
                                          },
                                          !0
                                        );
                                      }
                                      b(he, se);
                                    };
                                    D(
                                      ae,
                                      (he) => {
                                        e.name === "sound" || e.name === "soundOff" ? he(ie) : he(ne, !1);
                                      },
                                      !0
                                    );
                                  }
                                  b(ce, re);
                                };
                                D(
                                  ve,
                                  (ce) => {
                                    e.name === "minus" ? ce(ge) : ce(De, !1);
                                  },
                                  !0
                                );
                              }
                              b(ue, fe);
                            };
                            D(
                              G,
                              (ue) => {
                                e.name === "plus" ? ue(V) : ue(le, !1);
                              },
                              !0
                            );
                          }
                          b(P, U);
                        };
                        D(
                          X,
                          (P) => {
                            e.name === "close" ? P(E) : P(L, !1);
                          },
                          !0
                        );
                      }
                      b(q, W);
                    };
                    D(
                      M,
                      (q) => {
                        e.name === "menu" ? q(B) : q(Q, !1);
                      },
                      !0
                    );
                  }
                  b(z, C);
                };
                D(
                  k,
                  (z) => {
                    e.name === "turbo" ? z(S) : z(I, !1);
                  },
                  !0
                );
              }
              b(w, _);
            };
            D(
              f,
              (w) => {
                e.name === "autoplay" ? w(x) : w(A, !1);
              },
              !0
            );
          }
          b(v, g);
        };
        D(
          u,
          (v) => {
            e.name === "stop" ? v(c) : v(h, !1);
          },
          !0
        );
      }
      b(l, p);
    };
    D(n, (l) => {
      e.name === "spin" ? l(s) : l(o, !1);
    });
  }
  R(() => {
    Ee(a, 0, `hud-icon ${r() ?? ""}`, "svelte-1qg82sh"), N(a, "width", t()), N(a, "height", t());
  }), b(i, a), Ht();
}
const pc = (i, e = tr) => {
  var t = ye(), r = K(t);
  {
    var a = (n) => {
      var s = Pc();
      N(s, "style", `--mark: url(${Du})`), $e(s, 20, () => [1, 2, 3, 4, 5], At, (o, l) => {
        var p = Oc();
        let u;
        R(() => u = Ee(p, 1, "svelte-pk4dgm", null, u, { on: l <= e() })), b(o, p);
      }), R(() => N(s, "aria-label", `Volatility ${e() ?? ""} of 5`)), b(n, s);
    };
    D(r, (n) => {
      e() && n(a);
    });
  }
  b(i, t);
};
var uc = /* @__PURE__ */ O('<span class="lvl svelte-pk4dgm"> </span>'), cc = /* @__PURE__ */ O("<i></i>"), hc = /* @__PURE__ */ O('<img class="face svelte-pk4dgm" alt="" draggable="false">'), fc = /* @__PURE__ */ O('<img class="mk svelte-pk4dgm" alt="" draggable="false">'), vc = (i, e, t) => e(t(), Number(i.currentTarget.value)), gc = (i, e, t) => e(t()), mc = (i, e, t) => e(t()), bc = (i, e, t) => e(t(), i), xc = /* @__PURE__ */ O('<button type="button" tabindex="-1"> </button>'), wc = /* @__PURE__ */ O('<div><p class="readout svelte-pk4dgm" aria-hidden="true"><!> <span class="lbl svelte-pk4dgm">boost</span></p> <div class="track svelte-pk4dgm"><div class="rail svelte-pk4dgm" aria-hidden="true"><div class="fill svelte-pk4dgm"></div> <!> <span><span class="roll svelte-pk4dgm"><!><!></span></span></div> <input type="range" min="0" step="0.001" class="svelte-pk4dgm"> <div class="ticks svelte-pk4dgm" aria-hidden="true"></div></div></div>'), kc = (i, e, t) => {
  var r, a;
  (a = (r = e.adapter).deactivateBonus) == null || a.call(r, t().id);
}, yc = /* @__PURE__ */ O('<button type="button" class="buy ghost svelte-pk4dgm">Turn off</button>'), _c = /* @__PURE__ */ O('<p class="state svelte-pk4dgm"> </p> <!>', 1), Ac = (i, e, t) => e(t()), Sc = (i, e) => $(e, null), zc = /* @__PURE__ */ O('<div class="confirm svelte-pk4dgm" role="group"><button type="button" class="buy two svelte-pk4dgm"><span class="svelte-pk4dgm">Confirm</span> <span class="buy-amount svelte-pk4dgm"> </span></button> <button type="button" class="buy ghost svelte-pk4dgm">Cancel</button></div>'), Mc = (i, e, t) => e(t(), i), Tc = /* @__PURE__ */ O('<p class="state small svelte-pk4dgm"> </p>'), Cc = /* @__PURE__ */ O('<p class="sr svelte-pk4dgm">Balance too low</p>'), Ec = /* @__PURE__ */ O('<button type="button"> </button> <!> <!>', 1), Oc = /* @__PURE__ */ O('<i aria-hidden="true"></i>'), Pc = /* @__PURE__ */ O('<span class="bolts svelte-pk4dgm" role="img"></span>'), Lc = /* @__PURE__ */ O('<img class="bg svelte-pk4dgm" alt="" draggable="false">'), Dc = /* @__PURE__ */ O('<img alt="" draggable="false">'), Bc = /* @__PURE__ */ O("<div></div>"), Fc = /* @__PURE__ */ O('<img alt="" draggable="false">'), Ic = /* @__PURE__ */ O('<span class="hero hero-icon svelte-pk4dgm"><!></span>'), Rc = /* @__PURE__ */ O('<b class="svelte-pk4dgm"> </b>'), Hc = /* @__PURE__ */ O('<img alt="" draggable="false">'), Nc = /* @__PURE__ */ O('<div class="badge svelte-pk4dgm"><!></div>'), Uc = /* @__PURE__ */ O('<i class="svelte-pk4dgm"></i>'), Qc = /* @__PURE__ */ O('<div class="sparks svelte-pk4dgm"></div>'), Vc = /* @__PURE__ */ O("<i></i>"), qc = /* @__PURE__ */ O('<p class="vbar svelte-pk4dgm" style="margin:0"><span class="svelte-pk4dgm">Volatility<span class="sr svelte-pk4dgm"> </span></span><span class="dots svelte-pk4dgm" aria-hidden="true"></span></p>'), Yc = /* @__PURE__ */ O('<li data-stagger=""><div class="thead svelte-pk4dgm"><h3 class="ptitle svelte-pk4dgm"><span class="svelte-pk4dgm"> </span></h3></div> <div class="scene svelte-pk4dgm" aria-hidden="true"><!> <!> <!> <!></div> <div class="info svelte-pk4dgm"><!> <p class="pdesc svelte-pk4dgm"> </p> <!> <p class="pprice svelte-pk4dgm"><span class="amount svelte-pk4dgm"><span class="sr svelte-pk4dgm">Price</span> </span> <span class="mult svelte-pk4dgm"> </span></p> <div class="pact svelte-pk4dgm"><!></div></div></li>'), Wc = /* @__PURE__ */ O('<img alt="" draggable="false" class="svelte-pk4dgm">'), Gc = /* @__PURE__ */ O('<p class="bprice svelte-pk4dgm"><span class="sr svelte-pk4dgm">Price</span> <span class="mult svelte-pk4dgm"> </span></p>'), Zc = /* @__PURE__ */ O('<li data-stagger=""><div class="bart svelte-pk4dgm" aria-hidden="true"><!></div> <div class="bmain svelte-pk4dgm"><div class="bhead svelte-pk4dgm"><h3 class="btitle svelte-pk4dgm"> </h3> <!></div> <p class="bdesc svelte-pk4dgm"> </p> <!></div> <div class="bside svelte-pk4dgm"><!> <!></div></li>'), Jc = /* @__PURE__ */ O('<ul class="bars svelte-pk4dgm" aria-label="Bonus modes"></ul>'), jc = /* @__PURE__ */ O('<ul class="posters svelte-pk4dgm" aria-label="Bonus features"></ul> <!>', 1), Xc = /* @__PURE__ */ O('<img alt="" draggable="false" class="svelte-pk4dgm">'), Kc = /* @__PURE__ */ O("<i></i>"), $c = /* @__PURE__ */ O('<p class="vol svelte-pk4dgm"><span class="sr svelte-pk4dgm"> </span> <span aria-hidden="true" class="svelte-pk4dgm">Volatility</span> <span class="dots svelte-pk4dgm" aria-hidden="true"></span></p>'), eh = /* @__PURE__ */ O('<li data-stagger=""><div class="art svelte-pk4dgm" aria-hidden="true"><!></div> <h3 class="name svelte-pk4dgm"> </h3> <p class="desc svelte-pk4dgm"> </p> <!> <!> <p class="price svelte-pk4dgm"><span class="mult svelte-pk4dgm"> </span> <span class="amount svelte-pk4dgm"><span class="sr svelte-pk4dgm">Price</span> </span></p> <!></li>'), th = /* @__PURE__ */ O('<ul class="cards svelte-pk4dgm" aria-label="Bonus features"></ul>'), rh = (i, e) => e(-1), ah = (i, e) => e(1), ih = (i, e, t, r) => {
  const a = d(e)[Number(i.currentTarget.value)];
  a === void 0 || a === t.adapter.bet() || (t.adapter.setBet(a), $(r, null));
}, nh = (i, e) => {
  var t, r;
  return (r = (t = e.adapter).soundPress) == null ? void 0 : r.call(t);
}, sh = /* @__PURE__ */ O('<div class="fit svelte-pk4dgm"><div class="fit-in svelte-pk4dgm"><!> <div class="purse svelte-pk4dgm" data-stagger=""><div class="cell svelte-pk4dgm"><span class="bet-label svelte-pk4dgm" id="bonus-balance-label">Balance</span> <output class="bet-value svelte-pk4dgm" aria-labelledby="bonus-balance-label"> </output></div> <div class="turn svelte-pk4dgm"><button type="button" class="step svelte-pk4dgm"><i class="chev l svelte-pk4dgm" aria-hidden="true"></i></button> <div class="cell svelte-pk4dgm"><span class="bet-label svelte-pk4dgm" id="bonus-bet-label">Bet</span> <output class="bet-value svelte-pk4dgm" aria-labelledby="bonus-bet-label" aria-live="polite"> </output></div> <button type="button" class="step svelte-pk4dgm"><i class="chev svelte-pk4dgm" aria-hidden="true"></i></button></div> <input class="betbar svelte-pk4dgm" type="range" min="0" step="1"></div></div></div>');
const oh = {
  hash: "svelte-pk4dgm",
  code: `
	/* the fit-to-room wrapper: the content is laid out at full size and scaled down as a whole when it's too tall
	   (its width is widened by the same factor, so the layout itself doesn't change) */.fit.svelte-pk4dgm {position:relative;}.fit-in.svelte-pk4dgm {width:calc(100% / var(--fit, 1));transform:scale(var(--fit, 1));transform-origin:0 0;}
	/* the Bonus Hunt slider: a recessed rail with a glowing, glossy fill and a notch per step, a polished metal
	   handle, and the step names as pills under their notches (the chosen one lit). The rail and labels are inset
	   by the handle's radius so they line up exactly with the real range input's handle */.slider.svelte-pk4dgm {
		/* the slider's own colour: warm gold by default (a game can set --hud-slider to its own) */--sl: var(--hud-slider, #ffc94a);--r: 12px;
		/* how the handle and fill move: gliding onto a step when let go (a soft settle, no bounce), and keeping
		   right up with the finger while held */--glide: 0.36s cubic-bezier(0.22, 1, 0.36, 1);width:100%;margin:2px 0 6px;}.track.svelte-pk4dgm {position:relative;padding-bottom:20px;}
	/* the chosen step, large, above the rail */.readout.svelte-pk4dgm {display:flex;align-items:baseline;justify-content:center;gap:6px;height:24px;margin:0 0 2px;line-height:1;white-space:nowrap;}.readout.svelte-pk4dgm .lvl:where(.svelte-pk4dgm) {font-size:22px;font-weight:900;letter-spacing:0.01em;background:linear-gradient(180deg, #fff6d6, var(--sl) 55%, color-mix(in srgb, var(--sl) 70%, #7a3d00));-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 1px 1px rgba(0, 0, 0, 0.6)) drop-shadow(0 0 8px color-mix(in srgb, var(--sl) 45%, transparent));}.readout.svelte-pk4dgm .lbl:where(.svelte-pk4dgm) {font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:var(--hud-muted);}.rail.svelte-pk4dgm {position:absolute;left:var(--r);right:var(--r);top:9px;height:8px;border-radius:999px;background:linear-gradient(180deg, rgba(0, 0, 0, 0.55), rgba(255, 255, 255, 0.06));box-shadow:inset 0 1px 3px rgba(0, 0, 0, 0.7),
			0 1px 0 rgba(255, 255, 255, 0.08);pointer-events:none;}.fill.svelte-pk4dgm {position:absolute;left:-4px;top:0;bottom:0;width:calc(var(--at) * 100% + 4px);border-radius:999px;background:linear-gradient(180deg, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0) 55%),
			linear-gradient(90deg, color-mix(in srgb, var(--sl) 60%, #6b3300), var(--sl));box-shadow:0 0 8px color-mix(in srgb, var(--sl) 55%, transparent);transition:width var(--glide);}.slider.dragging.svelte-pk4dgm {--glide: 0.05s linear;}
	/* the handle. With art from the game (HudBonus.knob, e.g. one of its coins) it is that picture, and it rolls
	   along the rail: one full turn per step, so it always comes to rest upright. Without art it is a plain inked
	   disc in the slider's colour, drawn flat like the game art (no gloss). The studio's mark sits on its face. Either way it grows a touch while held */.knob.svelte-pk4dgm {position:absolute;top:50%;left:calc(var(--at) * 100%);width:calc(var(--r) * 2 + 2px);height:calc(var(--r) * 2 + 2px);border-radius:50%;translate:-50% -50%;background:var(--sl);box-shadow:0 0 0 2.5px #2a1806,
			0 4px 6px rgba(0, 0, 0, 0.5);transition:left var(--glide),
			scale 0.18s cubic-bezier(0.3, 1.4, 0.5, 1);}.knob.art.svelte-pk4dgm {width:calc(var(--r) * 2 + 18px);height:calc(var(--r) * 2 + 18px);background:none;box-shadow:none;}
	/* its shadow: a soft patch under it (drawn, not a filter: a filter would turn the handle into a small bitmap that
	   blurs when the menu is scaled up) */.knob.art.svelte-pk4dgm::before {content:'';position:absolute;left:6%;right:6%;top:58%;height:52%;border-radius:50%;background:radial-gradient(closest-side, rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0));}
	/* the picture and the mark on it turn together */.roll.svelte-pk4dgm {position:absolute;inset:0;rotate:calc(var(--at) * (var(--n) - 1) * 360deg);transition:rotate var(--glide);}.knob.svelte-pk4dgm .face:where(.svelte-pk4dgm) {display:block;width:100%;height:100%;object-fit:contain;user-select:none;}
	/* the studio's G in white on the handle's face */.mk.svelte-pk4dgm {position:absolute;left:var(--mk-x, 50%);top:var(--mk-y, 50%);width:64%;height:64%;translate:-50% -50%;object-fit:contain;user-select:none;}.track.svelte-pk4dgm:hover .knob:where(.svelte-pk4dgm) {scale:1.07;}.slider.dragging.svelte-pk4dgm .knob:where(.svelte-pk4dgm) {scale:1.16;}.track.svelte-pk4dgm:has(input:where(.svelte-pk4dgm):focus-visible) .knob:where(.svelte-pk4dgm) {outline:2px solid var(--hud-text);outline-offset:3px;}
	/* the level beside the rail and the price give a small pop as the step changes */.readout.svelte-pk4dgm .lvl:where(.svelte-pk4dgm),
	.bprice.svelte-pk4dgm {
		animation: svelte-pk4dgm-step-pop 0.3s cubic-bezier(0.25, 1.5, 0.45, 1);}
	@keyframes svelte-pk4dgm-step-pop {
		from {
			scale: 0.82;
			opacity: 0.5;
		}
	}.notch.svelte-pk4dgm {position:absolute;top:50%;left:calc(var(--k) / (var(--n) - 1) * 100%);width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:rgba(255, 255, 255, 0.22);box-shadow:inset 0 1px 1px rgba(0, 0, 0, 0.6);transition:background 0.2s,
			box-shadow 0.2s,
			scale 0.3s cubic-bezier(0.3, 1.6, 0.5, 1);}.notch.lit.svelte-pk4dgm {background:#fff8e0;box-shadow:0 0 6px var(--sl);scale:1.2;}.slider.svelte-pk4dgm input:where(.svelte-pk4dgm) {position:relative;width:100%;height:26px;margin:0;background:transparent;appearance:none;-webkit-appearance:none;cursor:grab;}.slider.dragging.svelte-pk4dgm input:where(.svelte-pk4dgm) {cursor:grabbing;}.slider.svelte-pk4dgm input:where(.svelte-pk4dgm)::-webkit-slider-runnable-track {height:26px;background:transparent;}.slider.svelte-pk4dgm input:where(.svelte-pk4dgm)::-moz-range-track {height:26px;background:transparent;}
	/* the real range input's own handle is invisible: it keeps its size, so the input's travel matches the rail's */.slider.svelte-pk4dgm input:where(.svelte-pk4dgm)::-webkit-slider-thumb {-webkit-appearance:none;width:calc(var(--r) * 2);height:calc(var(--r) * 2);border:0;border-radius:50%;background:transparent;box-shadow:none;}.slider.svelte-pk4dgm input:where(.svelte-pk4dgm)::-moz-range-thumb {width:calc(var(--r) * 2);height:calc(var(--r) * 2);border:0;border-radius:50%;background:transparent;box-shadow:none;}.slider.svelte-pk4dgm input:where(.svelte-pk4dgm):focus-visible {outline:none;}
	/* the step names, each centred under its notch: small and quiet, the chosen one in gold */.ticks.svelte-pk4dgm {position:absolute;left:var(--r);right:var(--r);bottom:0;height:16px;}.ticks.svelte-pk4dgm button:where(.svelte-pk4dgm) {position:absolute;left:calc(var(--k) / (var(--n) - 1) * 100%);transform:translateX(-50%);padding:2px 1px;border:0;background:none;color:var(--hud-muted);font:inherit;font-size:9.5px;font-weight:800;letter-spacing:0;line-height:1.1;white-space:nowrap;cursor:pointer;transition:color 0.18s,
			transform 0.18s;}.ticks.svelte-pk4dgm button:where(.svelte-pk4dgm):hover {color:var(--hud-text);}.ticks.svelte-pk4dgm button.on:where(.svelte-pk4dgm) {color:var(--sl);transform:translateX(-50%) scale(1.12);text-shadow:0 0 6px color-mix(in srgb, var(--sl) 55%, transparent);}
	/* the step that's switched on right now: a small green light */.ticks.svelte-pk4dgm button.live:where(.svelte-pk4dgm)::after {content:'';position:absolute;top:-4px;right:-5px;width:6px;height:6px;border-radius:50%;background:var(--hud-success, #6ee7a8);box-shadow:0 0 6px var(--hud-success, #6ee7a8);border:1px solid rgba(0, 0, 0, 0.5);}.state.small.svelte-pk4dgm {margin:0;font-size:11px;opacity:0.8;}.bet.svelte-pk4dgm {display:flex;align-items:center;justify-content:center;gap:14px;margin:2px auto 18px;width:fit-content;}.bet-read.svelte-pk4dgm {display:flex;flex-direction:column;align-items:center;gap:2px;}.bet-label.svelte-pk4dgm {font-size:11px;line-height:1;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:var(--hud-muted);}.bet-value.svelte-pk4dgm {min-width:96px;text-align:center;font-size:20px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap;}.step.svelte-pk4dgm {display:grid;place-items:center;width:40px;height:40px;border-radius:50%;border:0;background:rgba(255, 255, 255, 0.1);color:var(--hud-text);cursor:pointer;}.step.svelte-pk4dgm:disabled {opacity:0.3;cursor:not-allowed;}

	/* one row: every bonus side by side, sharing the width. When they don't fit (phones, narrow windows) the row
	   scrolls sideways and snaps card by card, with the next card peeking in so it's clear there is more */.cards.svelte-pk4dgm {display:grid;grid-auto-flow:column;grid-auto-columns:minmax(142px, 1fr);gap:12px;margin:0 -4px;padding:4px 4px 10px;list-style:none;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scroll-padding:0 4px;scrollbar-width:thin;-webkit-overflow-scrolling:touch;}.cards.svelte-pk4dgm > .card:where(.svelte-pk4dgm) {box-sizing:border-box;min-width:0;scroll-snap-align:start;}
	/* narrow screens (phones): a vertical list - two cards across where they fit, one on the narrowest - that
	   scrolls up and down, never sideways */
	@container hud (max-width: 759px) {.cards.svelte-pk4dgm {grid-auto-flow:row;grid-auto-columns:auto;grid-template-columns:repeat(2, minmax(0, 1fr));justify-content:center;max-width:640px;margin:0 auto;padding:4px 0 8px;overflow:visible;scroll-snap-type:none;}.name.svelte-pk4dgm {font-size:15px;}.desc.svelte-pk4dgm {font-size:13.5px;}
	}
	@container hud (max-width: 439px) {.cards.svelte-pk4dgm {grid-template-columns:minmax(0, 1fr);max-width:360px;}
	}.card.svelte-pk4dgm {
		/* the card is a size container, so the price can scale to its width */container-type:inline-size;display:flex;flex-direction:column;align-items:center;gap:7px;padding:16px 12px 14px;border-radius:18px;background:linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015));border:1px solid rgba(255, 222, 160, 0.1);text-align:center;}.card.active.svelte-pk4dgm {border-color:var(--hud-accent);box-shadow:0 0 0 3px var(--hud-accent-soft);}.art.svelte-pk4dgm {display:grid;place-items:center;width:68px;height:68px;border-radius:22px;background:radial-gradient(circle at 50% 35%, var(--hud-accent-soft), transparent 70%);color:var(--hud-accent);}.art.svelte-pk4dgm img:where(.svelte-pk4dgm) {max-width:100%;max-height:100%;}.name.svelte-pk4dgm {margin:0;font-size:14px;font-weight:900;line-height:1.25;min-height:2.5em;display:flex;align-items:center;letter-spacing:0.04em;text-transform:uppercase;}.desc.svelte-pk4dgm {flex:1;margin:0;font-size:12.5px;line-height:1.4;color:var(--hud-muted);}.vol.svelte-pk4dgm {display:flex;align-items:center;gap:8px;margin:0;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--hud-muted);}.dots.svelte-pk4dgm {display:flex;gap:3px;}.dots.svelte-pk4dgm i:where(.svelte-pk4dgm) {width:8px;height:8px;border-radius:50%;background:rgba(255, 255, 255, 0.18);}.dots.svelte-pk4dgm i.on:where(.svelte-pk4dgm) {background:var(--v2, var(--hud-accent));}.price.svelte-pk4dgm {display:flex;flex-direction:column;align-items:center;gap:2px;width:100%;margin:2px 0 4px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap;}
	/* the amount shrinks to fit the card for long amounts (each character is about 0.62em wide), never above 20px */.amount.svelte-pk4dgm {max-width:100%;font-size:min(20px, calc(100cqi / (var(--len, 9) * 0.62)));line-height:1.15;}.mult.svelte-pk4dgm {font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--hud-muted);}.buy.two.svelte-pk4dgm {display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;line-height:1.1;padding:6px 8px;}.buy-amount.svelte-pk4dgm {font-size:min(12px, calc(100cqi / (var(--len, 9) * 0.66)));font-variant-numeric:tabular-nums;letter-spacing:0;}.buy.svelte-pk4dgm {width:100%;min-height:44px;padding:0 8px;border:0;border-radius:12px;background:var(--hud-accent);color:var(--hud-accent-ink);font:inherit;font-size:13px;font-weight:900;letter-spacing:0.04em;text-transform:uppercase;white-space:nowrap;cursor:pointer;}.buy.svelte-pk4dgm:disabled {opacity:0.35;cursor:not-allowed;}
	/* not enough balance: the button says so itself, in the warning colour */.buy.short.svelte-pk4dgm:disabled {opacity:1;background:rgba(255, 255, 255, 0.05);color:var(--hud-danger);box-shadow:inset 0 0 0 1px rgba(255, 255, 255, 0.08);}.buy.ghost.svelte-pk4dgm {background:rgba(255, 255, 255, 0.08);color:var(--hud-text);}.confirm.svelte-pk4dgm {display:grid;gap:8px;width:100%;}.state.svelte-pk4dgm {margin:0;font-size:12px;font-weight:700;color:var(--hud-danger);}.state.svelte-pk4dgm {color:var(--hud-accent);text-transform:uppercase;letter-spacing:0.1em;}.sr.svelte-pk4dgm {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}
	/* ---- roomy layout: wherever there is space the cards sit in a grid (3 across, 2 on medium widths), each laid
	   out compactly so the text can stay large: the icon beside the title and description; the Bonus Hunt slider
	   with its level beside it; then the price on the left and the button on the right. The whole menu is then
	   scaled to fill the panel (see fit), so it never scrolls ---- */
	@container hud (min-width: 760px) {.bet.svelte-pk4dgm {gap:18px;margin:0 auto 12px;}.bet-label.svelte-pk4dgm {font-size:12px;}.bet-value.svelte-pk4dgm {min-width:130px;font-size:26px;}.step.svelte-pk4dgm {width:44px;height:44px;}.cards.svelte-pk4dgm {grid-auto-flow:row;grid-template-columns:repeat(2, minmax(0, 1fr));grid-auto-columns:auto;gap:14px;overflow:visible;scroll-snap-type:none;}.card.svelte-pk4dgm {display:grid;grid-template-columns:60px minmax(0, 1fr) minmax(0, 1.15fr);grid-template-rows:auto auto 1fr auto auto auto;grid-template-areas:'art name name'
				'art desc desc'
				'slider slider slider'
				'vol vol act'
				'price price act'
				'note note note';align-items:center;column-gap:16px;row-gap:0;padding:16px 18px;text-align:left;border-radius:20px;}.art.svelte-pk4dgm {grid-area:art;align-self:start;width:60px;height:60px;border-radius:20px;}.name.svelte-pk4dgm {grid-area:name;align-self:end;justify-content:flex-start;min-height:0;margin-bottom:4px;font-size:20px;letter-spacing:0.03em;}.desc.svelte-pk4dgm {grid-area:desc;align-self:start;font-size:16px;line-height:1.38;}.vol.svelte-pk4dgm {grid-area:vol;align-self:end;margin-top:12px;gap:9px;font-size:13px;}.dots.svelte-pk4dgm {gap:4px;}.dots.svelte-pk4dgm i:where(.svelte-pk4dgm) {width:9px;height:9px;}.price.svelte-pk4dgm {grid-area:price;align-self:start;align-items:flex-start;flex-direction:row;align-items:baseline;flex-wrap:wrap;column-gap:8px;row-gap:0;margin:4px 0 0;}.amount.svelte-pk4dgm {font-size:min(32px, calc(52cqi / (var(--len, 9) * 0.62)));}.mult.svelte-pk4dgm {order:2;font-size:13px;}.card.svelte-pk4dgm > .buy:where(.svelte-pk4dgm),
		.card.svelte-pk4dgm > .confirm:where(.svelte-pk4dgm) {grid-area:act;align-self:end;margin-top:12px;}.card.svelte-pk4dgm > .state:where(.svelte-pk4dgm):not(.small) {grid-area:vol;align-self:end;margin-top:12px;text-align:left;}.card.svelte-pk4dgm > .state.small:where(.svelte-pk4dgm) {grid-area:note;margin-top:6px;text-align:right;}.buy.svelte-pk4dgm {min-height:52px;padding:0 10px;border-radius:14px;font-size:16px;white-space:normal;line-height:1.15;}.buy-amount.svelte-pk4dgm {font-size:min(14px, calc(40cqi / (var(--len, 9) * 0.66)));}.state.svelte-pk4dgm {font-size:14px;}.state.small.svelte-pk4dgm {font-size:13px;}.buy.short.svelte-pk4dgm {font-size:14px;letter-spacing:0.02em;}
		/* the slider: its level, large, on the left; the track on the right */.slider.svelte-pk4dgm {grid-area:slider;display:grid;grid-template-columns:60px minmax(0, 1fr);column-gap:16px;align-items:center;margin:12px 0 0;--r: 14px;}.readout.svelte-pk4dgm {flex-direction:column;align-items:center;justify-content:center;gap:3px;height:auto;margin:0 0 18px;}.readout.svelte-pk4dgm .lvl:where(.svelte-pk4dgm) {font-size:26px;}.readout.svelte-pk4dgm .lbl:where(.svelte-pk4dgm) {font-size:10.5px;}.track.svelte-pk4dgm {padding-bottom:22px;}.rail.svelte-pk4dgm {top:10px;height:10px;}.slider.svelte-pk4dgm input:where(.svelte-pk4dgm) {height:30px;}.slider.svelte-pk4dgm input:where(.svelte-pk4dgm)::-webkit-slider-runnable-track {height:30px;}.slider.svelte-pk4dgm input:where(.svelte-pk4dgm)::-moz-range-track {height:30px;}.notch.svelte-pk4dgm {width:7px;height:7px;margin:-3.5px 0 0 -3.5px;}.ticks.svelte-pk4dgm {height:20px;}.ticks.svelte-pk4dgm button:where(.svelte-pk4dgm) {font-size:13.5px;letter-spacing:0.02em;}
	}
	@container hud (min-width: 900px) {.cards.svelte-pk4dgm {grid-template-columns:repeat(3, minmax(0, 1fr));}
	}
	/* ---- each card's own identity: the game's art for the feature (no tile behind it, a soft glow in the card's
	   colour), a faint wash of that colour from the art's corner, a stepped volatility meter and a button in the
	   card's colour. --acc comes from the game (HudBonus.accent); the HUD accent otherwise ---- */.card.svelte-pk4dgm {--a: var(--acc, var(--hud-accent));position:relative;overflow:hidden;background:radial-gradient(130% 110% at 0% 0%, color-mix(in srgb, var(--a) 16%, transparent), transparent 52%),
			linear-gradient(180deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.012));border:1px solid color-mix(in srgb, var(--a) 20%, rgba(255, 255, 255, 0.06));transition:border-color 0.2s,
			transform 0.2s;}.card.svelte-pk4dgm:hover {border-color:color-mix(in srgb, var(--a) 45%, rgba(255, 255, 255, 0.08));}.card.active.svelte-pk4dgm {border-color:var(--a);box-shadow:0 0 0 1px var(--a),
			0 0 24px color-mix(in srgb, var(--a) 30%, transparent);}.card.has-art.svelte-pk4dgm .art:where(.svelte-pk4dgm) {position:relative;background:none;border-radius:0;overflow:visible;}
	/* a soft pool of the card's colour behind the art */.card.has-art.svelte-pk4dgm .art:where(.svelte-pk4dgm)::before {content:'';position:absolute;inset:-18%;border-radius:50%;background:radial-gradient(circle, color-mix(in srgb, var(--a) 38%, transparent), transparent 66%);filter:blur(2px);}.card.has-art.svelte-pk4dgm .art:where(.svelte-pk4dgm) img:where(.svelte-pk4dgm) {position:relative;width:118%;height:118%;max-width:none;max-height:none;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(0, 0, 0, 0.55));transition:transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);}.card.svelte-pk4dgm:hover .art:where(.svelte-pk4dgm) img:where(.svelte-pk4dgm) {transform:scale(1.06) rotate(-3deg);}.name.svelte-pk4dgm {letter-spacing:0.02em;}
	/* volatility: five bars stepping up, lit in the card's colour */.dots.svelte-pk4dgm {align-items:flex-end;gap:3px;height:12px;}.dots.svelte-pk4dgm i:where(.svelte-pk4dgm) {width:4px;border-radius:2px;background:rgba(255, 255, 255, 0.16);}.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(1) {height:5px;}.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(2) {height:7px;}.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(3) {height:9px;}.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(4) {height:11px;}.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(5) {height:13px;}.dots.svelte-pk4dgm i.on:where(.svelte-pk4dgm) {background:var(--v2, var(--a));box-shadow:0 0 6px color-mix(in srgb, var(--v2, var(--a)) 60%, transparent);}
	/* the button in the card's colour: a light top edge, the colour, a deeper bottom */.buy.svelte-pk4dgm:not(.ghost):not(:disabled) {background:linear-gradient(180deg, color-mix(in srgb, var(--a) 70%, #fff), var(--a) 45%, color-mix(in srgb, var(--a) 78%, #000));color:#120d16;box-shadow:inset 0 1px 0 rgba(255, 255, 255, 0.5),
			0 4px 14px color-mix(in srgb, var(--a) 35%, transparent);text-shadow:0 1px 0 rgba(255, 255, 255, 0.35);}.buy.svelte-pk4dgm:not(.ghost):not(:disabled):hover {filter:brightness(1.08);}.state.svelte-pk4dgm {color:var(--a);}
	@container hud (min-width: 760px) {.card.has-art.svelte-pk4dgm .art:where(.svelte-pk4dgm) {width:64px;height:64px;}.dots.svelte-pk4dgm {height:14px;}.dots.svelte-pk4dgm i:where(.svelte-pk4dgm) {width:5px;}.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(5) {height:14px;}
	}
	/* ================= the showcase layout ================= */
	/* the volatility heat scale: each of the five marks has its own colour, from yellow (1) through amber and orange
	   to red (5). A mark shows its colour when lit, so a low rating reads yellow and the top rating ends in red.
	   --v1 / --v2 / --v3: the mark's light top, its colour, and its deeper foot */.bolts.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(1),
	.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(1) {--v1: #fff4ae;--v2: #ffd84a;--v3: #e0a01c;}.bolts.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(2),
	.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(2) {--v1: #ffe59a;--v2: #ffb838;--v3: #dc8416;}.bolts.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(3),
	.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(3) {--v1: #ffd08c;--v2: #ff922e;--v3: #d2620f;}.bolts.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(4),
	.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(4) {--v1: #ffb48c;--v2: #ff662c;--v3: #c2400c;}.bolts.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(5),
	.dots.svelte-pk4dgm i:where(.svelte-pk4dgm):nth-child(5) {--v1: #ff9c8c;--v2: #f2382a;--v3: #a81414;}.bolts.svelte-pk4dgm {display:inline-flex;align-items:center;gap:3px;}.bolts.svelte-pk4dgm i:where(.svelte-pk4dgm) {width:22px;height:22px;background:rgba(255, 255, 255, 0.22);-webkit-mask:var(--mark) center / contain no-repeat;mask:var(--mark) center / contain no-repeat;}.bolts.svelte-pk4dgm i.on:where(.svelte-pk4dgm) {background:linear-gradient(180deg, var(--v1), var(--v2) 45%, var(--v3));filter:drop-shadow(0 0 4px color-mix(in srgb, var(--v2) 60%, transparent));}

	/* --- posters: tall illustrated cards in a row, the featured one in the middle and taller --- */
	/* every poster the same size (they stretch to the row's height, so their buttons line up), except the featured
	   one, which is wider and rises above the row */.posters.svelte-pk4dgm {--rise: 30px;display:flex;flex-wrap:wrap;justify-content:center;align-items:stretch;gap:14px;margin:4px 0 0;padding:var(--rise) 0 0;list-style:none;}.poster.svelte-pk4dgm {--a: var(--acc, var(--hud-accent));--scene-h: 176px;position:relative;flex:1 1 0;max-width:320px;min-width:170px;display:flex;flex-direction:column;border-radius:22px;overflow:hidden;background:linear-gradient(180deg, color-mix(in srgb, var(--a) 22%, #1b1020), #120a15 70%);border:2px solid color-mix(in srgb, var(--a) 55%, rgba(255, 255, 255, 0.15));box-shadow:0 18px 40px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);text-align:center;transition:transform 0.25s cubic-bezier(0.3, 1.4, 0.5, 1),
			box-shadow 0.25s;}.poster.svelte-pk4dgm:hover {transform:translateY(-4px);box-shadow:0 24px 50px rgba(0, 0, 0, 0.55),
			0 0 30px color-mix(in srgb, var(--a) 35%, transparent),
			inset 0 1px 0 rgba(255, 255, 255, 0.14);}.poster.featured.svelte-pk4dgm {--scene-h: calc(176px + var(--rise));flex-grow:1.4;max-width:440px;margin-top:calc(var(--rise) * -1);border-width:3px;border-color:color-mix(in srgb, var(--a) 75%, #fff);box-shadow:0 22px 50px rgba(0, 0, 0, 0.55),
			0 0 40px color-mix(in srgb, var(--a) 40%, transparent),
			inset 0 1px 0 rgba(255, 255, 255, 0.16);}.poster.active.svelte-pk4dgm {border-color:var(--a);box-shadow:0 0 0 2px var(--a),
			0 0 40px color-mix(in srgb, var(--a) 55%, transparent);}
	/* the scene: the game's world cropped behind the hero art, tinted with the card's colour, and fading into the
	   card below (no turning rays: the art stands on its own; a game can add sparkles, HudBonus.sparkles) */.scene.svelte-pk4dgm {position:relative;height:var(--scene-h);overflow:hidden;}.scene.svelte-pk4dgm .bg:where(.svelte-pk4dgm) {position:absolute;inset:0;width:100%;height:100%;object-fit:cover;
		/* the part of the picture the game picked (HudBonus.backdropFocus): zoomed in around that point */object-position:var(--fx, 50%) var(--fy, 92%);transform:scale(var(--fz, 1.35));transform-origin:var(--fx, 50%) var(--fy, 100%);filter:saturate(1.2);}.scene.svelte-pk4dgm::after {content:'';position:absolute;inset:0;background:linear-gradient(180deg, color-mix(in srgb, var(--a) 30%, transparent), transparent 45%),
			linear-gradient(180deg, transparent 55%, #140b17 100%);pointer-events:none;}
	/* twinkling star sparkles round a poster's art (HudBonus.sparkles): each pops in, turns and fades on its own beat */.sparks.svelte-pk4dgm {position:absolute;inset:0;z-index:2;pointer-events:none;}.sparks.svelte-pk4dgm i:where(.svelte-pk4dgm) {position:absolute;width:var(--s);height:var(--s);translate:-50% -50%;background:radial-gradient(circle, #fff 0 22%, color-mix(in srgb, var(--spk) 70%, #fff) 45%, var(--spk));-webkit-mask:var(--star) center / contain no-repeat;mask:var(--star) center / contain no-repeat;filter:drop-shadow(0 0 5px var(--spk)) drop-shadow(0 0 2px #fff);scale:0;opacity:0;
		animation: svelte-pk4dgm-spark-twinkle var(--t) ease-in-out var(--d) infinite;}
	@keyframes svelte-pk4dgm-spark-twinkle {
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
	}.hero.svelte-pk4dgm {position:absolute;
		/* centred by left + right + auto margins, not left: 50% and translate: -50% (2026-12-16, Storm Area 51 on
		   iPhone and Android: the phones dropped the translate while hero-float animates the transform, so every
		   poster's art sat half its width to the right, the AREA 51 word cut off) */left:0;right:0;margin-inline:auto;bottom:6%;
		/* --hero-k: the game can draw a poster's art bigger (HudBonus.heroScale); capped 14px short of the top so the float and tilt never clip it */height:min(calc(94% - 14px), calc(84% * var(--hero-k, 1)));max-width:min(100%, calc(86% * var(--hero-k, 1)));object-fit:contain;filter:drop-shadow(0 10px 14px rgba(0, 0, 0, 0.6)) drop-shadow(0 0 22px color-mix(in srgb, var(--a) 45%, transparent));
		animation: svelte-pk4dgm-hero-float 3.2s ease-in-out infinite alternate;z-index:1;}
	/* no art from the game: the HUD's bonus icon, large, in the card's colour */
	/* layered art: the first layer sets the size, the rest sit exactly over it, each with its own idle */
	/* shrunk to its first layer (left/right 0 + auto margins centre it): every layer then covers exactly the same box */.hero.layered.svelte-pk4dgm {width:fit-content;aspect-ratio:auto;}.hero.layered.svelte-pk4dgm .part:where(.svelte-pk4dgm) {position:absolute;inset:0;width:100%;height:100%;object-fit:contain;will-change:transform;}.hero.layered.svelte-pk4dgm .part.base:where(.svelte-pk4dgm) {position:relative;display:block;width:auto;max-width:100%;}.part.spin.svelte-pk4dgm {
		animation: svelte-pk4dgm-part-spin 22s linear infinite;}.part.sway-l.svelte-pk4dgm {
		animation: svelte-pk4dgm-part-sway-l 3.4s ease-in-out infinite alternate;}.part.sway-r.svelte-pk4dgm {
		animation: svelte-pk4dgm-part-sway-r 3.4s ease-in-out infinite alternate;}.part.breathe.svelte-pk4dgm {transform-origin:50% 100%;
		animation: svelte-pk4dgm-part-breathe 3.4s ease-in-out infinite alternate;}
	/* (it breathes with the body, so the closed eyes stay on hers) */.part.blink.svelte-pk4dgm {opacity:0;transform-origin:50% 100%;
		animation:
			svelte-pk4dgm-part-blink 4.6s steps(1) infinite,
			svelte-pk4dgm-part-breathe 3.4s ease-in-out infinite alternate;}
	@keyframes svelte-pk4dgm-part-spin {
		to { transform: rotate(360deg); }
	}
	@keyframes svelte-pk4dgm-part-sway-l {
		from { transform: rotate(2deg); }
		to { transform: rotate(-5deg); }
	}
	@keyframes svelte-pk4dgm-part-sway-r {
		from { transform: rotate(-2deg); }
		to { transform: rotate(5deg); }
	}
	@keyframes svelte-pk4dgm-part-breathe {
		from { transform: scale(1, 1); }
		to { transform: scale(1.006, 1.014); }
	}
	@keyframes svelte-pk4dgm-part-blink {
		0%, 93% { opacity: 0; }
		94%, 97% { opacity: 1; }
		98% { opacity: 0; }
	}
	/* art cut off at the bottom stands on the scene's floor, and doesn't float up off it */.hero.grounded.svelte-pk4dgm {bottom:0;height:min(100%, calc(92% * var(--hero-k, 1)));
		animation: none;
		/* the cut line fades into the card instead of running into the title */-webkit-mask-image:linear-gradient(to bottom, #000 72%, transparent 97%);mask-image:linear-gradient(to bottom, #000 72%, transparent 97%);}.hero-icon.svelte-pk4dgm {display:grid;place-items:center;width:60%;color:var(--a);}
	@keyframes svelte-pk4dgm-hero-float {
		to {
			transform: translateY(-7px) rotate(-1.5deg);
		}
	}.info.svelte-pk4dgm {position:relative;z-index:2;flex:1;display:flex;flex-direction:column;align-items:center;gap:8px;
		/* owner 2026-12-22: the wording sits under the picture, never on it */margin-top:0;padding:12px 18px 18px;}
	/* card titles as game lettering, not interface text: the game's own display font (theme.titleFont), a
	   two-tone fill like cel-shaded cartoon letters (cream above, the card's own colour below, split per line), a
	   dark ink outline and a short solid drop under it. The outline and drop are drop-shadow filters, so they follow
	   the letters' real shapes */.ptitle.svelte-pk4dgm > span:where(.svelte-pk4dgm),
	.btitle.svelte-pk4dgm {--ink: #1b1024;font-family:var(--hud-title-font, inherit);font-weight:var(--hud-title-weight, 900);font-synthesis:none;color:transparent;background-image:linear-gradient(
			180deg,
			#fffdf4 0 54%,
			color-mix(in srgb, var(--a, #ffd34a) 46%, #fff6dc) 54% 100%
		);background-size:100% var(--lh);background-repeat:repeat-y;-webkit-background-clip:text;background-clip:text;text-shadow:none;filter:drop-shadow(1.5px 0 0 var(--ink)) drop-shadow(-1.5px 0 0 var(--ink)) drop-shadow(0 1.5px 0 var(--ink)) drop-shadow(0 -1.5px 0 var(--ink))
			drop-shadow(0 3px 0 color-mix(in srgb, var(--a, #ffd34a) 35%, var(--ink)));}
	/* every title sits in the same two-line space, centred in it, and is sized to its card's width so its longest
	   line fits: the names line up across the row whatever their length, and so do the marks, text and prices
	   under them (a narrow card no longer breaks one name over three lines while its neighbour takes two) */.ptitle.svelte-pk4dgm {--lh: 1.06em;display:grid;place-items:center;width:100%;
		/* Valhalla Mystery (owner 2026-12-22): every name on one line, sized to fit its card (--tlen: its letters) */min-height:calc(var(--lh) + 6px);margin:0;font-size:min(30px, calc(90cqi / (var(--tlen, 12) * 0.68)));line-height:1.06;letter-spacing:0.02em;text-transform:uppercase;}.ptitle.svelte-pk4dgm > span:where(.svelte-pk4dgm) {display:block;white-space:nowrap;}
	/* (the featured card stands taller than the row anyway: its name takes only the room it needs) */.pdesc.svelte-pk4dgm {flex:1;margin:0;font-size:17.5px;line-height:1.32;color:rgba(255, 255, 255, 0.88);}.pprice.svelte-pk4dgm {display:flex;flex-direction:column;align-items:center;gap:0;margin:2px 0 0;font-weight:900;font-variant-numeric:tabular-nums;line-height:1.1;}.pprice.svelte-pk4dgm .amount:where(.svelte-pk4dgm) {font-size:min(34px, calc(100cqi / (var(--len, 9) * 0.62)));text-shadow:0 2px 0 rgba(0, 0, 0, 0.5);}.poster.svelte-pk4dgm {container-type:inline-size;}.pact.svelte-pk4dgm {display:grid;justify-items:center;gap:6px;width:100%;}
	/* the pill buttons: white with dark text, a coloured lip under them */.poster.svelte-pk4dgm .buy:where(.svelte-pk4dgm),
	.bar.svelte-pk4dgm .buy:where(.svelte-pk4dgm) {border-radius:999px;font-weight:900;letter-spacing:0.06em;}.poster.svelte-pk4dgm .buy:where(.svelte-pk4dgm) {width:78%;min-height:54px;font-size:21px;}.poster.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled),
	.bar.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled) {background:linear-gradient(180deg, #ffffff, #ececf2);color:#1a1020;text-shadow:none;box-shadow:0 4px 0 color-mix(in srgb, var(--a) 70%, #000),
			0 10px 20px rgba(0, 0, 0, 0.45);transition:transform 0.12s,
			box-shadow 0.12s;}.poster.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled):hover,
	.bar.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled):hover {transform:translateY(-1px);filter:none;box-shadow:0 5px 0 color-mix(in srgb, var(--a) 70%, #000),
			0 0 22px color-mix(in srgb, var(--a) 45%, transparent),
			0 12px 22px rgba(0, 0, 0, 0.45);}.poster.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled):active,
	.bar.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled):active {transform:translateY(3px);box-shadow:0 1px 0 color-mix(in srgb, var(--a) 70%, #000),
			0 4px 10px rgba(0, 0, 0, 0.45);}.poster.svelte-pk4dgm .buy.short:where(.svelte-pk4dgm),
	.bar.svelte-pk4dgm .buy.short:where(.svelte-pk4dgm) {background:rgba(0, 0, 0, 0.35);color:var(--hud-danger);box-shadow:inset 0 0 0 1.5px rgba(255, 255, 255, 0.12);font-size:15px;}.poster.svelte-pk4dgm .confirm:where(.svelte-pk4dgm),
	.bar.svelte-pk4dgm .confirm:where(.svelte-pk4dgm) {justify-items:center;}.poster.svelte-pk4dgm .confirm:where(.svelte-pk4dgm) .buy:where(.svelte-pk4dgm) {width:78%;}

	/* --- bars: slim rows under the posters for the modes you switch on --- */.bars.svelte-pk4dgm {display:flex;flex-wrap:wrap;gap:14px;margin:16px 0 0;padding:0;list-style:none;}.bar.svelte-pk4dgm {--a: var(--acc, var(--hud-accent));flex:1 1 300px;min-width:0;display:grid;grid-template-columns:100px minmax(0, 1fr) auto;align-items:center;gap:14px;padding:6px 14px 14px 10px;border-radius:20px;background:radial-gradient(90% 140% at 0% 50%, color-mix(in srgb, var(--a) 30%, transparent), transparent 60%),
			linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015)),
			#120b16;border:1.5px solid color-mix(in srgb, var(--a) 40%, rgba(255, 255, 255, 0.08));box-shadow:0 10px 24px rgba(0, 0, 0, 0.35);text-align:left;container-type:normal;}.bar.wide-bar.svelte-pk4dgm {flex:1.9 1 520px;}.bar.active.svelte-pk4dgm {border-color:var(--a);box-shadow:0 0 0 1px var(--a),
			0 0 26px color-mix(in srgb, var(--a) 40%, transparent);}.bart.svelte-pk4dgm {position:relative;width:100px;height:100px;margin-top:4px;display:grid;place-items:center;}
	/* placed on the box itself: as a grid item a tall picture's 112% height did not resolve and it drew at its full
	   height, out of the row (Soul Fall's portrait cards, Dec 24 2026); square art looks the same either way */.bart.svelte-pk4dgm img:where(.svelte-pk4dgm) {position:absolute;inset:-6%;width:112%;height:112%;object-fit:contain;filter:drop-shadow(0 5px 7px rgba(0, 0, 0, 0.55)) drop-shadow(0 0 12px color-mix(in srgb, var(--a) 45%, transparent));transition:transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);}.bar.svelte-pk4dgm:hover .bart:where(.svelte-pk4dgm) img:where(.svelte-pk4dgm) {transform:scale(1.08) rotate(-4deg);}.bmain.svelte-pk4dgm {min-width:0;display:flex;flex-direction:column;gap:4px;}.bhead.svelte-pk4dgm {display:flex;align-items:center;flex-wrap:wrap;column-gap:10px;row-gap:2px;}.btitle.svelte-pk4dgm {--lh: 1.1em;margin:0;font-size:23px;line-height:1.1;letter-spacing:0.03em;text-transform:uppercase;}.bar.svelte-pk4dgm .bolts:where(.svelte-pk4dgm) i:where(.svelte-pk4dgm) {width:18px;height:18px;}.bdesc.svelte-pk4dgm {margin:0;font-size:16px;line-height:1.35;color:rgba(255, 255, 255, 0.78);}.bside.svelte-pk4dgm {display:flex;flex-direction:column;align-items:flex-end;gap:6px;}.bprice.svelte-pk4dgm {display:flex;align-items:baseline;gap:6px;margin:0;font-size:28px;font-weight:900;font-variant-numeric:tabular-nums;white-space:nowrap;}.bprice.svelte-pk4dgm .mult:where(.svelte-pk4dgm),
	.pprice.svelte-pk4dgm .mult:where(.svelte-pk4dgm) {font-size:13.5px;font-weight:700;letter-spacing:0.05em;text-transform:uppercase;color:var(--hud-muted);}.bar.svelte-pk4dgm .buy:where(.svelte-pk4dgm) {width:auto;min-width:170px;min-height:52px;padding:0 24px;font-size:19px;}.bar.svelte-pk4dgm .buy.short:where(.svelte-pk4dgm) {font-size:13px;min-width:150px;}.bar.svelte-pk4dgm .state:where(.svelte-pk4dgm),
	.poster.svelte-pk4dgm .state:where(.svelte-pk4dgm) {margin:0;font-size:13px;}
	/* the Bonus Hunt slider inside its bar: compact, beside the level */.bar.svelte-pk4dgm .slider:where(.svelte-pk4dgm) {
		/* fills its column, right up to the price */max-width:none;margin:4px 0 0;display:grid;grid-template-columns:52px minmax(0, 1fr);column-gap:12px;align-items:center;--r: 13px;}.bar.svelte-pk4dgm .readout:where(.svelte-pk4dgm) {flex-direction:column;align-items:center;gap:2px;height:auto;margin:0 0 18px;}.bar.svelte-pk4dgm .readout:where(.svelte-pk4dgm) .lvl:where(.svelte-pk4dgm) {font-size:27px;}.bar.svelte-pk4dgm .readout:where(.svelte-pk4dgm) .lbl:where(.svelte-pk4dgm) {font-size:9.5px;}.bar.svelte-pk4dgm .track:where(.svelte-pk4dgm) {padding-bottom:20px;}.bar.svelte-pk4dgm .rail:where(.svelte-pk4dgm) {top:9px;height:8px;}.bar.svelte-pk4dgm .slider:where(.svelte-pk4dgm) input:where(.svelte-pk4dgm) {height:26px;}.bar.svelte-pk4dgm .ticks:where(.svelte-pk4dgm) button:where(.svelte-pk4dgm) {font-size:14px;}

	/* phones and narrow windows: everything stacks, posters full width with a shorter scene */
	@container hud (max-width: 759px) {.posters.svelte-pk4dgm {flex-direction:column;align-items:center;gap:14px;}
		/* Bonus Hunt (the bar) comes first on phones, straight under the bet, then the posters */.fit-in.svelte-pk4dgm {display:flex;flex-direction:column;}.bet.svelte-pk4dgm {order:0;}.bars.svelte-pk4dgm {order:1;margin-top:0;margin-bottom:14px;}.posters.svelte-pk4dgm {order:2;padding-top:0;}
		/* stacked on a phone: in the game's order, Bonus Boost first (owner 2026-12-22), the featured card no longer
		   pulled to the top */.poster.svelte-pk4dgm,
		.poster.featured.svelte-pk4dgm {--scene-h: 170px;margin-top:0;
			/* (its border inside the width: a 100% card plus its border was 4 px wider than the list, off centre) */box-sizing:border-box;width:100%;max-width:420px;flex:none;}.bars.svelte-pk4dgm {flex-direction:column;align-items:stretch;max-width:420px;margin-inline:auto;}.bar.svelte-pk4dgm,
		.bar.wide-bar.svelte-pk4dgm {flex:none;grid-template-columns:52px minmax(0, 1fr);}.bart.svelte-pk4dgm {width:52px;height:52px;}.bside.svelte-pk4dgm {grid-column:1 / -1;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between;row-gap:10px;}
		/* (2026-12-01, found on a Galaxy Flip: asking to confirm, the bar's two buttons (Confirm with its price, and
		   Cancel), each at least 170 px wide, were put beside the price and ran out past the card's right edge.
		   There they take a row of their own under the price, side by side, sharing the card's whole width) */.bar.svelte-pk4dgm .confirm:where(.svelte-pk4dgm) {flex:1 1 100%;grid-template-columns:minmax(0, 1fr) minmax(0, 1fr);justify-items:stretch;}.bar.svelte-pk4dgm .confirm:where(.svelte-pk4dgm) .buy:where(.svelte-pk4dgm) {min-width:0;width:100%;padding:0 10px;}.bar.svelte-pk4dgm .buy:where(.svelte-pk4dgm) {max-width:100%;}
	}
	/* the narrowest phones: the Bonus Hunt slider's labels (5x 10x 20x 40x MAX) ran into each other. The big level
	   readout beside it goes (the lit label under the slider shows the level) and the slider takes its room */
	@container hud (max-width: 379px) {.bar.svelte-pk4dgm .slider:where(.svelte-pk4dgm) {grid-template-columns:minmax(0, 1fr);}.bar.svelte-pk4dgm .readout:where(.svelte-pk4dgm) {display:none;}.bar.svelte-pk4dgm .ticks:where(.svelte-pk4dgm) button:where(.svelte-pk4dgm) {font-size:12.5px;}

	}
	@media (prefers-reduced-motion: reduce) {.hero.svelte-pk4dgm,
		.hero.layered.svelte-pk4dgm .part:where(.svelte-pk4dgm),
		.sparks.svelte-pk4dgm i:where(.svelte-pk4dgm),
		.readout.svelte-pk4dgm .lvl:where(.svelte-pk4dgm),
		.bprice.svelte-pk4dgm {
			animation: none;}.slider.svelte-pk4dgm {--glide: 0s;}
	}
	/* ================= the house bonus menu (owner 2026-12-23) =================
	   The hall dimmed behind; equal cards edged in bone, the picture filling the top with the name across it; under it the
	   volatility bar, what it does, the price and one button. One colour (theme \`on\`) switches a mode on, another (\`buy\`) buys one round. The
	   balance and bet stand in their own panel below */.posters.svelte-pk4dgm {--rise: 0px;gap:18px;margin:0;}.poster.tile.svelte-pk4dgm {--scene-h: 236px;flex:1 1 0;min-width:200px;max-width:400px;border-radius:6px;background:var(--gh-card);border:3px solid var(--gh-edge);box-shadow:0 0 0 3px var(--gh-card);}.poster.tile.svelte-pk4dgm:hover {transform:translateY(-4px);border-color:#f3e6c8;box-shadow:0 0 0 3px var(--gh-card);}.poster.tile.active.svelte-pk4dgm {border-color:var(--gh-buy);box-shadow:0 0 0 3px var(--gh-card);}.tile.svelte-pk4dgm .thead:where(.svelte-pk4dgm) {position:absolute;inset:0 0 auto;z-index:3;display:grid;place-items:center;height:46px;background:color-mix(in srgb, var(--gh-card) 86%, transparent);}.tile.svelte-pk4dgm .ptitle:where(.svelte-pk4dgm) {min-height:0;padding-top:3px;
		/* sized by the title's length and how wide the game's font runs (theme \`titleWidth\`) */font-size:min(33px, calc(88cqi / (var(--tlen, 12) * var(--gh-font-w, 0.82))));line-height:1;letter-spacing:0.03em;}.tile.svelte-pk4dgm .ptitle:where(.svelte-pk4dgm) > span:where(.svelte-pk4dgm) {font-family:var(--gh-font);font-weight:700;color:#f7ecd2;background:none;filter:none;}.tile.svelte-pk4dgm .scene:where(.svelte-pk4dgm) {border-bottom:3px solid var(--gh-edge);}.tile.active.svelte-pk4dgm .scene:where(.svelte-pk4dgm) {border-bottom-color:var(--gh-buy);}.tile.svelte-pk4dgm .scene:where(.svelte-pk4dgm)::after {content:none;}.tile.svelte-pk4dgm .hero:where(.svelte-pk4dgm) {bottom:3%;height:78%;max-width:92%;filter:drop-shadow(0 7px 5px rgba(0, 0, 0, 0.6));}.tile.svelte-pk4dgm .hero.grounded:where(.svelte-pk4dgm) {bottom:0;height:84%;max-width:100%;-webkit-mask-image:none;mask-image:none;}
	/* the number over the picture: the game's own painted numerals (theme \`digits\`), or its lettering */.badge.svelte-pk4dgm {position:absolute;left:0;right:0;bottom:var(--by, 5%);z-index:2;display:flex;justify-content:center;align-items:flex-end;gap:1px;text-transform:uppercase;filter:drop-shadow(0 4px 2px rgba(0, 0, 0, 0.8));}.badge.svelte-pk4dgm b:where(.svelte-pk4dgm) {font-family:var(--gh-font);font-size:60px;line-height:1;color:#ffcf4a;-webkit-text-stroke:9px #08070a;paint-order:stroke fill;}.badge.svelte-pk4dgm img:where(.svelte-pk4dgm) {height:66px;width:auto;}.badge.svelte-pk4dgm img.x:where(.svelte-pk4dgm) {height:52px;}.tile.svelte-pk4dgm .info:where(.svelte-pk4dgm) {gap:9px;padding:13px 18px 16px;}
	/* volatility: five blocks filling from yellow to red */.vbar.svelte-pk4dgm {display:grid;grid-template-columns:auto minmax(0, 1fr);align-items:center;gap:12px;width:100%;font-size:12px;font-weight:800;letter-spacing:0.1em;text-transform:uppercase;color:#b3a58c;}.vbar.svelte-pk4dgm .dots:where(.svelte-pk4dgm) {display:grid;grid-template-columns:repeat(5, 1fr);align-items:stretch;gap:3px;height:8px;}.vbar.svelte-pk4dgm .dots:where(.svelte-pk4dgm) i:where(.svelte-pk4dgm):nth-child(n) {width:auto;height:100%;border-radius:0;background:color-mix(in srgb, var(--gh-card) 80%, #fff);}.vbar.svelte-pk4dgm .dots:where(.svelte-pk4dgm) i.on:where(.svelte-pk4dgm):nth-child(n) {background:var(--v2);box-shadow:none;}.tile.svelte-pk4dgm .pdesc:where(.svelte-pk4dgm) {font-size:16.5px;line-height:1.32;color:#d5c9b3;text-wrap:balance;}.tile.svelte-pk4dgm .pprice:where(.svelte-pk4dgm) {flex-direction:row;align-items:baseline;justify-content:center;gap:10px;width:100%;margin:0;}.tile.svelte-pk4dgm .pprice:where(.svelte-pk4dgm) .amount:where(.svelte-pk4dgm) {max-width:none;font-family:var(--gh-font);font-size:min(40px, calc(62cqi / (var(--len, 9) * 0.56)));line-height:1;color:#fff6de;text-shadow:none;}.tile.svelte-pk4dgm .pprice:where(.svelte-pk4dgm) .mult:where(.svelte-pk4dgm) {color:#b3a58c;}.tile.svelte-pk4dgm .buy:where(.svelte-pk4dgm),
	.tile.svelte-pk4dgm .confirm:where(.svelte-pk4dgm) .buy:where(.svelte-pk4dgm) {width:100%;min-height:52px;border-radius:3px;font-family:var(--gh-font);font-size:26px;font-weight:700;letter-spacing:0.06em;line-height:1;}.tile.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled) {background:var(--gh-on);color:#fff;box-shadow:inset 0 -4px 0 color-mix(in srgb, var(--gh-on) 68%, #000);text-shadow:none;}.tile.buys.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled) {background:var(--gh-buy);color:#21170a;box-shadow:inset 0 -4px 0 color-mix(in srgb, var(--gh-buy) 74%, #000);}.tile.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled):hover {transform:none;background:color-mix(in srgb, var(--gh-on) 86%, #fff);box-shadow:inset 0 -4px 0 color-mix(in srgb, var(--gh-on) 68%, #000);}.tile.buys.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled):hover {background:color-mix(in srgb, var(--gh-buy) 80%, #fff);box-shadow:inset 0 -4px 0 color-mix(in srgb, var(--gh-buy) 74%, #000);}.tile.svelte-pk4dgm .buy:where(.svelte-pk4dgm):not(.ghost):not(:disabled):active {transform:translateY(2px);box-shadow:none;}.tile.svelte-pk4dgm .buy.ghost:where(.svelte-pk4dgm) {min-height:40px;background:color-mix(in srgb, var(--gh-card) 86%, #fff);color:#e2d6c0;font-size:21px;}
	/* confirm and cancel share the button's one row, so the card (and the row beside it) never grows */.tile.svelte-pk4dgm .confirm:where(.svelte-pk4dgm) {grid-template-columns:1.6fr 1fr;}.tile.svelte-pk4dgm .confirm:where(.svelte-pk4dgm) .buy:where(.svelte-pk4dgm) {min-height:52px;font-size:21px;}.tile.svelte-pk4dgm .buy:where(.svelte-pk4dgm):disabled {opacity:0.5;}.tile.svelte-pk4dgm .buy.short:where(.svelte-pk4dgm):disabled {opacity:1;background:color-mix(in srgb, var(--gh-card) 86%, #fff);color:#b3a58c;box-shadow:none;font-size:21px;}.tile.svelte-pk4dgm .buy-amount:where(.svelte-pk4dgm) {font-size:min(19px, calc(46cqi / (var(--len, 9) * 0.6)));}.tile.svelte-pk4dgm .state:where(.svelte-pk4dgm) {color:var(--gh-buy);font-size:16px;}.buy.svelte-pk4dgm:focus-visible,
	.step.svelte-pk4dgm:focus-visible,
	.betbar.svelte-pk4dgm:focus-visible {outline:3px solid #f3e6c8;outline-offset:2px;}
	/* ---- the balance and bet panel ---- */.purse.svelte-pk4dgm {display:grid;grid-template-columns:1fr 1.25fr;align-items:center;gap:8px 22px;box-sizing:border-box;width:min(500px, 100%);margin:20px auto 4px;padding:10px 20px 12px;border-radius:6px;background:var(--gh-card);border:3px solid var(--gh-edge);box-shadow:0 0 0 3px var(--gh-card);}.purse.svelte-pk4dgm .cell:where(.svelte-pk4dgm) {display:flex;flex-direction:column;align-items:center;gap:5px;min-width:0;}.purse.svelte-pk4dgm .bet-label:where(.svelte-pk4dgm) {font-size:12px;color:#b3a58c;}.purse.svelte-pk4dgm .bet-value:where(.svelte-pk4dgm) {min-width:0;max-width:100%;font-family:var(--gh-font);font-size:min(30px, calc(200px / (var(--len, 9) * 0.56)));font-weight:700;line-height:1;color:#fff6de;}.purse.svelte-pk4dgm .turn:where(.svelte-pk4dgm) {display:grid;grid-template-columns:44px minmax(0, 1fr) 44px;align-items:center;}.purse.svelte-pk4dgm .step:where(.svelte-pk4dgm) {width:44px;height:44px;border-radius:3px;background:none;color:#f7ecd2;}.purse.svelte-pk4dgm .step:where(.svelte-pk4dgm):not(:disabled):hover {background:color-mix(in srgb, var(--gh-card) 86%, #fff);}.chev.svelte-pk4dgm {display:block;width:13px;height:13px;border:solid currentColor;border-width:4px 4px 0 0;rotate:45deg;translate:-3px 0;}.chev.l.svelte-pk4dgm {rotate:-135deg;translate:3px 0;}.betbar.svelte-pk4dgm {grid-column:1 / -1;-webkit-appearance:none;appearance:none;width:100%;height:26px;margin:0;background:none;cursor:pointer;}.betbar.svelte-pk4dgm::-webkit-slider-runnable-track {height:8px;background:linear-gradient(to right, var(--gh-buy) var(--at), color-mix(in srgb, var(--gh-card) 80%, #fff) var(--at));}.betbar.svelte-pk4dgm::-moz-range-track {height:8px;background:linear-gradient(to right, var(--gh-buy) var(--at), color-mix(in srgb, var(--gh-card) 80%, #fff) var(--at));}.betbar.svelte-pk4dgm::-webkit-slider-thumb {-webkit-appearance:none;width:22px;height:22px;margin-top:-7px;border-radius:50%;border:3px solid var(--gh-card);background:#f7ecd2;}.betbar.svelte-pk4dgm::-moz-range-thumb {width:17px;height:17px;border-radius:50%;border:3px solid var(--gh-card);background:#f7ecd2;}.betbar.svelte-pk4dgm:disabled {opacity:0.4;}
	@container hud (max-width: 739px) {.poster.tile.svelte-pk4dgm {--scene-h: 178px;flex:1 1 100%;max-width:400px;}.badge.svelte-pk4dgm img:where(.svelte-pk4dgm) {height:54px;}.badge.svelte-pk4dgm img.x:where(.svelte-pk4dgm) {height:42px;}
		/* the bet stays in reach while the cards scroll */.purse.svelte-pk4dgm {order:3;position:sticky;bottom:0;z-index:5;width:min(400px, 100%);margin:16px auto 3px;padding:8px 14px 6px;}
	}`
};
function lh(i, e) {
  Rt(e, !0), Xt(i, oh);
  const t = (E, L = tr, P = tr) => {
    var U = wc();
    const G = /* @__PURE__ */ J(() => S(L()));
    let V;
    var le = m(U), ue = m(le);
    ps(ue, () => P().id, (ee) => {
      var de = uc(), te = m(de);
      R((j) => H(te, j), [
        () => P().step ?? A(L()) + 1
      ]), b(ee, de);
    });
    var fe = y(le, 2), ve = m(fe), ge = y(m(ve), 2);
    $e(ge, 17, () => L().steps, At, (ee, de, te) => {
      var j = cc();
      let oe;
      N(j, "style", `--k: ${te ?? ""}`), R(() => oe = Ee(j, 1, "notch svelte-pk4dgm", null, oe, {
        lit: te <= d(G) * (L().steps.length - 1) + 0.02
      })), b(ee, j);
    });
    var De = y(ge, 2);
    let ce;
    var re = m(De), ae = m(re);
    {
      var ie = (ee) => {
        var de = hc();
        R(() => N(de, "src", P().knob)), b(ee, de);
      };
      D(ae, (ee) => {
        P().knob && ee(ie);
      });
    }
    var ne = y(ae);
    {
      var he = (ee) => {
        var de = fc();
        N(de, "src", Bu), b(ee, de);
      };
      D(ne, (ee) => {
        P().knobMark !== !1 && ee(he);
      });
    }
    var se = y(ve, 2);
    se.__input = [vc, I, L], se.__change = [gc, z, L], se.__pointerup = [mc, z, L], se.__keydown = [bc, C, L];
    var _e = y(se, 2);
    $e(_e, 21, () => L().steps, At, (ee, de, te) => {
      var j = xc();
      N(j, "style", `--k: ${te ?? ""}`), j.__click = () => w(L(), te);
      let oe;
      var xe = m(j);
      R(
        (Z) => {
          oe = Ee(j, 1, "svelte-pk4dgm", null, oe, { on: Z, live: d(de).active }), H(xe, d(de).step ?? te + 1);
        },
        [() => te === A(L())]
      ), b(ee, j);
    }), R(
      (ee) => {
        V = Ee(U, 1, "slider svelte-pk4dgm", null, V, { dragging: d(_)[L().key] != null }), N(U, "style", `--n: ${L().steps.length ?? ""}; --at: ${d(G) ?? ""}`), ce = Ee(De, 1, "knob svelte-pk4dgm", null, ce, { art: !!P().knob }), N(se, "max", L().steps.length - 1), un(se, ee), N(se, "aria-label", `${P().title ?? ""} level`), N(se, "aria-valuetext", P().step ?? P().title);
      },
      [() => k(L())]
    ), dn("pointercancel", se, () => z(L())), dn("blur", se, () => z(L())), b(E, U);
  }, r = (E, L = tr, P = tr, U = tr) => {
    var G = ye(), V = K(G);
    {
      var le = (fe) => {
        var ve = _c(), ge = K(ve), De = m(ge), ce = y(ge, 2);
        {
          var re = (ae) => {
            var ie = yc();
            ie.__click = [kc, e, P], b(ae, ie);
          };
          D(ce, (ae) => {
            e.adapter.deactivateBonus && ae(re);
          });
        }
        R(() => H(De, `Active${(L().steps.length > 1 && P().step ? ` · ${P().step}` : "") ?? ""}`)), b(fe, ve);
      }, ue = (fe) => {
        var ve = ye(), ge = K(ve);
        {
          var De = (re) => {
            var ae = zc(), ie = m(ae);
            ie.__click = [Ac, X, P];
            var ne = y(m(ie), 2), he = m(ne), se = y(ie, 2);
            se.__click = [Sc, s], R(
              (_e, ee) => {
                N(ae, "aria-label", `Confirm ${P().title ?? ""}`), N(ie, "id", `bonus-confirm-${P().id ?? ""}`), N(ne, "style", `--len: ${_e ?? ""}`), H(he, ee);
              },
              [
                () => e.adapter.format(M(P())).length,
                () => e.adapter.format(M(P()))
              ]
            ), b(re, ae);
          }, ce = (re) => {
            var ae = Ec(), ie = K(ae);
            let ne;
            ie.__click = [Mc, Q, P];
            var he = m(ie), se = y(ie, 2);
            {
              var _e = (te) => {
                var j = Tc(), oe = m(j);
                R(() => H(oe, `Active now: ${U().step ?? U().title ?? ""}`)), b(te, j);
              };
              D(se, (te) => {
                U() && U() !== P() && te(_e);
              });
            }
            var ee = y(se, 2);
            {
              var de = (te) => {
                var j = Cc();
                R(() => N(j, "id", `bonus-low-${P().id ?? ""}`)), b(te, j);
              };
              D(ee, (te) => {
                B(P()) || te(de);
              });
            }
            R(
              (te, j, oe, xe) => {
                ne = Ee(ie, 1, "buy svelte-pk4dgm", null, ne, { short: te }), ie.disabled = j, N(ie, "aria-describedby", oe), H(he, xe);
              },
              [
                () => !B(P()),
                () => !e.adapter.isIdle() || !B(P()),
                () => B(P()) ? void 0 : `bonus-low-${P().id}`,
                () => B(P()) ? P().type === "activate" ? U() ? `Switch to ${P().step ?? P().title}` : "Activate" : "Buy" : "Balance too low"
              ]
            ), b(re, ae);
          };
          D(
            ge,
            (re) => {
              d(s) === P().id ? re(De) : re(ce, !1);
            },
            !0
          );
        }
        b(fe, ve);
      };
      D(V, (fe) => {
        P().active ? fe(le) : fe(ue, !1);
      });
    }
    b(E, G);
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
  ], n = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 0C53 37 63 47 100 50C63 53 53 63 50 100C47 63 37 53 0 50C37 47 47 37 50 0Z"/></svg>')}")`;
  let s = Ke(null);
  const o = /* @__PURE__ */ J(() => e.adapter.betOptions()), l = /* @__PURE__ */ J(() => d(o).findIndex((E) => Math.abs(E - e.adapter.bet()) < 1e-9)), p = (E) => {
    var U, G;
    const L = d(l) < 0 ? d(o).findIndex((V) => V >= e.adapter.bet()) : d(l), P = d(o)[Math.max(0, Math.min(d(o).length - 1, L + E))];
    P !== void 0 && (P !== e.adapter.bet() && ((G = (U = e.adapter).soundPress) == null || G.call(U)), e.adapter.setBet(P), $(s, null));
  }, u = /* @__PURE__ */ J(() => {
    var E, L;
    return (L = (E = e.adapter).social) != null && L.call(E) ? "play" : "bet";
  }), c = /* @__PURE__ */ J(() => {
    const E = [], L = /* @__PURE__ */ new Map();
    for (const P of e.adapter.bonuses()) {
      if (!P.group) {
        E.push({ key: P.id, steps: [P] });
        continue;
      }
      let U = L.get(P.group);
      U || (U = { key: `group:${P.group}`, steps: [] }, L.set(P.group, U), E.push(U)), U.steps.push(P);
    }
    return E;
  }), h = /* @__PURE__ */ J(() => !d(c).length || !d(c).every((E) => E.steps[0].layout === "card")), v = (E) => E.steps[0].layout ?? (E.steps.length > 1 ? "bar" : "poster"), g = /* @__PURE__ */ J(() => {
    const E = d(c).filter((U) => v(U) === "poster").sort((U, G) => (U.steps[0].order ?? 0) - (G.steps[0].order ?? 0));
    let L = E.findIndex((U) => U.steps[0].featured);
    if (L < 0 && E.length > 2 && (L = E.reduce((U, G, V) => G.steps[0].costMultiplier > E[U].steps[0].costMultiplier ? V : U, 0)), L < 0) return E;
    const [P] = E.splice(L, 1);
    return E.splice(Math.floor(E.length / 2), 0, P), E;
  }), f = /* @__PURE__ */ J(() => d(c).filter((E) => v(E) !== "poster"));
  let x = Ke(ke({}));
  const A = (E) => Math.min(E.steps.length - 1, d(x)[E.key] ?? Math.max(0, E.steps.findIndex((L) => L.active))), w = (E, L) => {
    var P, U;
    L !== A(E) && ($(x, ke({ ...d(x), [E.key]: L })), $(s, null), (U = (P = e.adapter).soundPress) == null || U.call(P));
  };
  let _ = Ke(ke({}));
  const k = (E) => d(_)[E.key] ?? A(E), S = (E) => k(E) / Math.max(1, E.steps.length - 1), I = (E, L) => {
    $(_, ke({ ...d(_), [E.key]: L })), w(E, Math.round(L));
  }, z = (E) => {
    d(_)[E.key] != null && $(_, ke({ ...d(_), [E.key]: null }));
  }, C = (E, L) => {
    const P = A(E), U = E.steps.length - 1, G = L.key === "ArrowRight" || L.key === "ArrowUp" || L.key === "PageUp" ? P + 1 : L.key === "ArrowLeft" || L.key === "ArrowDown" || L.key === "PageDown" ? P - 1 : L.key === "Home" ? 0 : L.key === "End" ? U : null;
    G !== null && (L.preventDefault(), z(E), w(E, Math.max(0, Math.min(U, G))));
  }, M = (E) => E.costMultiplier * e.adapter.bet(), B = (E) => M(E) <= e.adapter.balance(), Q = (E, L) => {
    var U, G;
    $(s, ke(E.id)), (G = (U = e.adapter).soundPress) == null || G.call(U);
    const P = L.currentTarget.closest(".card, .poster, .bar");
    P && Qe.fromTo(P, { y: 0 }, {
      y: -6,
      duration: Je(0.12),
      yoyo: !0,
      repeat: 1,
      ease: "power2.out"
    }), queueMicrotask(() => {
      var V;
      return (V = document.getElementById(`bonus-confirm-${E.id}`)) == null ? void 0 : V.focus();
    });
  };
  let q = Ke(void 0), W = Ke(void 0);
  Qt(() => {
    const E = d(q), L = d(W);
    if (!E || !L) return;
    const P = E.closest("section"), U = E.parentElement;
    if (!P || !U) return;
    let G = 0, V = !1;
    const le = (ne) => L.style.setProperty("--fit", String(ne));
    let ue = 1, fe = 1 / 0, ve = "";
    const ge = () => {
      G = 0;
      const ne = getComputedStyle(P), he = getComputedStyle(U);
      if (E.clientWidth < 740) {
        le(1), E.style.height = "";
        return;
      }
      const se = P.offsetParent ?? document.documentElement, _e = /calc\(100% - ([\d.]+)px\)/.exec(ne.maxHeight), ee = _e ? se.clientHeight - parseFloat(_e[1]) : parseFloat(ne.maxHeight);
      if (!isFinite(ee)) return;
      V = !0, E.style.height = "";
      const de = P.offsetHeight - U.clientHeight + parseFloat(he.paddingTop) + parseFloat(he.paddingBottom);
      fe = ee - de - 2;
      const te = Math.min(1.3, Math.max(1, E.clientWidth / 1120));
      let j = 1, oe = 0.55;
      for (let xe = 0; xe < 6; xe++) {
        le(j);
        const Z = L.offsetHeight;
        Z * j <= fe && (oe = Math.max(oe, j));
        const Ae = Math.max(0.55, Math.min(te, fe / Z * 0.985));
        if (Math.abs(Ae - j) < 3e-3) break;
        j = Ae;
      }
      le(oe), ue = oe, E.style.height = `${L.offsetHeight * oe}px`, requestAnimationFrame(() => V = !1);
    }, De = () => {
      V || G || (G = requestAnimationFrame(ge));
    }, ce = () => {
      const ne = `${E.clientWidth}x${document.documentElement.clientHeight}`;
      ne !== ve && (ve = ne, De());
    }, re = () => {
      if (V || G || E.clientWidth < 740) return;
      const ne = L.offsetHeight * ue;
      if (ne > fe) return De();
      E.style.height = `${ne}px`;
    }, ae = new ResizeObserver(ce);
    ae.observe(document.documentElement);
    const ie = new ResizeObserver(re);
    return ie.observe(L), ce(), () => {
      ae.disconnect(), ie.disconnect(), G && cancelAnimationFrame(G);
    };
  });
  const X = (E) => {
    e.adapter.buyBonus(E.id), $(s, null), e.onclose();
  };
  $a(i, {
    id: "hud-bonus",
    title: "Bonus games",
    variant: "dialog",
    bare: !0,
    wide: !0,
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    children: (E, L) => {
      var P = sh(), U = m(P), G = m(U);
      {
        var V = (se) => {
          var _e = jc(), ee = K(_e);
          $e(ee, 21, () => d(g), (j) => j.key, (j, oe) => {
            var xe = Yc();
            const Z = /* @__PURE__ */ J(() => d(oe).steps[A(d(oe))]), Ae = /* @__PURE__ */ J(() => d(oe).steps.find((pe) => pe.active));
            let Be;
            var lt = m(xe), Re = m(lt), Ue = m(Re), Pe = m(Ue), rt = y(lt, 2), dt = m(rt);
            {
              var pt = (pe) => {
                var we = Lc();
                R(() => {
                  var at;
                  N(we, "src", d(Z).backdrop), Ut(we, "--fx", d(Z).backdropFocus ? `${d(Z).backdropFocus.x}%` : void 0), Ut(we, "--fy", d(Z).backdropFocus ? `${d(Z).backdropFocus.y}%` : void 0), Ut(we, "--fz", (at = d(Z).backdropFocus) == null ? void 0 : at.zoom);
                }), b(pe, we);
              };
              D(dt, (pe) => {
                d(Z).backdrop && pe(pt);
              });
            }
            var ut = y(dt, 2);
            {
              var ct = (pe) => {
                var we = Bc();
                let at;
                $e(we, 21, () => d(Z).heroParts, At, (xt, _t, Me) => {
                  var Te = Dc();
                  let Ne;
                  R(() => {
                    Ne = Ee(Te, 1, `part ${d(_t).motion ?? ""}`, "svelte-pk4dgm", Ne, { base: Me === 0 }), N(Te, "src", d(_t).src), Ut(Te, "transform-origin", d(_t).origin);
                  }), b(xt, Te);
                }), R(() => at = Ee(we, 1, "hero layered svelte-pk4dgm", null, at, { grounded: d(Z).heroGrounded })), b(pe, we);
              }, et = (pe) => {
                var we = ye(), at = K(we);
                {
                  var xt = (Me) => {
                    var Te = Fc();
                    let Ne;
                    R(() => {
                      Ne = Ee(Te, 1, "hero svelte-pk4dgm", null, Ne, { grounded: d(Z).heroGrounded }), N(Te, "src", d(Z).icon);
                    }), b(Me, Te);
                  }, _t = (Me) => {
                    var Te = Ic(), Ne = m(Te);
                    rn(Ne, { name: "bonus", size: 96 }), b(Me, Te);
                  };
                  D(
                    at,
                    (Me) => {
                      d(Z).icon ? Me(xt) : Me(_t, !1);
                    },
                    !0
                  );
                }
                b(pe, we);
              };
              D(ut, (pe) => {
                var we;
                (we = d(Z).heroParts) != null && we.length ? pe(ct) : pe(et, !1);
              });
            }
            var ht = y(ut, 2);
            {
              var gt = (pe) => {
                var we = Nc(), at = m(we);
                {
                  var xt = (Me) => {
                    var Te = Rc(), Ne = m(Te);
                    R(() => H(Ne, d(Z).badge)), b(Me, Te);
                  }, _t = (Me) => {
                    var Te = ye(), Ne = K(Te);
                    $e(Ne, 17, () => d(Z).badge, At, (zt, Nt) => {
                      var pr = Hc();
                      let Ir;
                      R(
                        (Rr) => {
                          N(pr, "src", Rr), Ir = Ee(pr, 1, "svelte-pk4dgm", null, Ir, { x: d(Nt) === "x" });
                        },
                        [
                          () => e.digits.replace("{ch}", d(Nt))
                        ]
                      ), b(zt, pr);
                    }), b(Me, Te);
                  };
                  D(at, (Me) => {
                    e.digits ? Me(_t, !1) : Me(xt);
                  });
                }
                R(() => Ut(we, "--by", d(Z).badgeY ? `${d(Z).badgeY}%` : void 0)), b(pe, we);
              };
              D(ht, (pe) => {
                d(Z).badge && pe(gt);
              });
            }
            var Ct = y(ht, 2);
            {
              var Se = (pe) => {
                var we = Qc();
                Ut(we, "--star", n), $e(we, 21, () => a, At, (at, xt) => {
                  var _t = Uc();
                  R(() => N(_t, "style", `left: ${d(xt).x ?? ""}%; top: ${d(xt).y ?? ""}%; --s: ${d(xt).s ?? ""}px; --d: ${d(xt).d ?? ""}s; --t: ${d(xt).t ?? ""}s`)), b(at, _t);
                }), R(() => Ut(we, "--spk", typeof d(Z).sparkles == "string" ? d(Z).sparkles : "#ffd85a")), b(pe, we);
              };
              D(Ct, (pe) => {
                d(Z).sparkles && pe(Se);
              });
            }
            var Ze = y(rt, 2), Le = m(Ze);
            {
              var ft = (pe) => {
                var we = qc(), at = m(we), xt = y(m(at)), _t = m(xt), Me = y(at);
                $e(Me, 20, () => [1, 2, 3, 4, 5], At, (Te, Ne) => {
                  var zt = Vc();
                  let Nt;
                  R(() => Nt = Ee(zt, 1, "svelte-pk4dgm", null, Nt, { on: Ne <= (d(Z).volatility ?? 0) })), b(Te, zt);
                }), R(() => H(_t, `${d(Z).volatility ?? ""} of 5`)), b(pe, we);
              };
              D(Le, (pe) => {
                d(Z).volatility && pe(ft);
              });
            }
            var Pt = y(Le, 2), ze = m(Pt), Ye = y(Pt, 2);
            {
              var mt = (pe) => {
                t(pe, () => d(oe), () => d(Z));
              };
              D(Ye, (pe) => {
                d(oe).steps.length > 1 && pe(mt);
              });
            }
            var bt = y(Ye, 2), kt = m(bt), Lt = y(m(kt), 1, !0), ea = y(kt, 2), lr = m(ea), yt = y(bt, 2), dr = m(yt);
            r(dr, () => d(oe), () => d(Z), () => d(Ae)), R(
              (pe, we) => {
                Be = Ee(xe, 1, "poster tile svelte-pk4dgm", null, Be, {
                  buys: d(Z).type !== "activate",
                  active: !!d(Ae)
                }), Ut(xe, "--acc", d(Z).accent), Ut(xe, "--hero-k", d(Z).heroScale ?? 1), N(Re, "style", `--tlen: ${d(Z).title.length ?? ""}`), H(Pe, d(Z).title), H(ze, d(Z).description), N(bt, "style", `--len: ${pe ?? ""}`), H(Lt, we), H(lr, `${d(Z).costMultiplier ?? ""}× bet`);
              },
              [
                () => e.adapter.format(M(d(Z))).length,
                () => e.adapter.format(M(d(Z)))
              ]
            ), b(j, xe);
          });
          var de = y(ee, 2);
          {
            var te = (j) => {
              var oe = Jc();
              $e(oe, 21, () => d(f), (xe) => xe.key, (xe, Z) => {
                var Ae = Zc();
                const Be = /* @__PURE__ */ J(() => d(Z).steps[A(d(Z))]), lt = /* @__PURE__ */ J(() => d(Z).steps.find((ze) => ze.active));
                let Re;
                var Ue = m(Ae), Pe = m(Ue);
                {
                  var rt = (ze) => {
                    var Ye = Wc();
                    R(() => N(Ye, "src", d(Be).icon)), b(ze, Ye);
                  }, dt = (ze) => {
                    rn(ze, { name: "bonus", size: 36 });
                  };
                  D(Pe, (ze) => {
                    d(Be).icon ? ze(rt) : ze(dt, !1);
                  });
                }
                var pt = y(Ue, 2), ut = m(pt), ct = m(ut), et = m(ct), ht = y(ct, 2);
                pc(ht, () => d(Be).volatility);
                var gt = y(ut, 2), Ct = m(gt), Se = y(gt, 2);
                {
                  var Ze = (ze) => {
                    t(ze, () => d(Z), () => d(Be));
                  };
                  D(Se, (ze) => {
                    d(Z).steps.length > 1 && ze(Ze);
                  });
                }
                var Le = y(pt, 2), ft = m(Le);
                ps(ft, () => d(Be).id, (ze) => {
                  var Ye = Gc(), mt = y(m(Ye), 1, !0), bt = y(mt), kt = m(bt);
                  R(
                    (Lt) => {
                      H(mt, Lt), H(kt, `${d(Be).costMultiplier ?? ""}× bet`);
                    },
                    [
                      () => e.adapter.format(M(d(Be)))
                    ]
                  ), b(ze, Ye);
                });
                var Pt = y(ft, 2);
                r(Pt, () => d(Z), () => d(Be), () => d(lt)), R(() => {
                  Re = Ee(Ae, 1, "bar svelte-pk4dgm", null, Re, {
                    "wide-bar": d(Z).steps.length > 1,
                    active: !!d(lt)
                  }), Ut(Ae, "--acc", d(Be).accent), H(et, d(Be).title), H(Ct, d(Be).description);
                }), b(xe, Ae);
              }), b(j, oe);
            };
            D(de, (j) => {
              d(f).length && j(te);
            });
          }
          b(se, _e);
        }, le = (se) => {
          var _e = th();
          $e(_e, 21, () => d(c), (ee) => ee.key, (ee, de) => {
            var te = eh();
            const j = /* @__PURE__ */ J(() => d(de).steps[A(d(de))]), oe = /* @__PURE__ */ J(() => d(de).steps.find((Le) => Le.active));
            let xe;
            var Z = m(te), Ae = m(Z);
            {
              var Be = (Le) => {
                var ft = Xc();
                R(() => N(ft, "src", d(j).icon)), b(Le, ft);
              }, lt = (Le) => {
                rn(Le, { name: "bonus", size: 44 });
              };
              D(Ae, (Le) => {
                d(j).icon ? Le(Be) : Le(lt, !1);
              });
            }
            var Re = y(Z, 2), Ue = m(Re), Pe = y(Re, 2), rt = m(Pe), dt = y(Pe, 2);
            {
              var pt = (Le) => {
                t(Le, () => d(de), () => d(j));
              };
              D(dt, (Le) => {
                d(de).steps.length > 1 && Le(pt);
              });
            }
            var ut = y(dt, 2);
            {
              var ct = (Le) => {
                var ft = $c(), Pt = m(ft), ze = m(Pt), Ye = y(Pt, 4);
                $e(Ye, 20, () => [1, 2, 3, 4, 5], At, (mt, bt) => {
                  var kt = Kc();
                  let Lt;
                  R(() => Lt = Ee(kt, 1, "svelte-pk4dgm", null, Lt, { on: bt <= d(j).volatility })), b(mt, kt);
                }), R(() => H(ze, `Volatility ${d(j).volatility ?? ""} of 5`)), b(Le, ft);
              };
              D(ut, (Le) => {
                d(j).volatility && Le(ct);
              });
            }
            var et = y(ut, 2), ht = m(et), gt = m(ht), Ct = y(ht, 2), Se = y(m(Ct), 1, !0), Ze = y(et, 2);
            r(Ze, () => d(de), () => d(j), () => d(oe)), R(
              (Le, ft) => {
                xe = Ee(te, 1, "card svelte-pk4dgm", null, xe, {
                  active: !!d(oe),
                  "has-art": !!d(j).icon
                }), Ut(te, "--acc", d(j).accent), H(Ue, d(j).title), H(rt, d(j).description), N(et, "style", `--len: ${Le ?? ""}`), H(gt, `${d(j).costMultiplier ?? ""}× bet`), H(Se, ft);
              },
              [
                () => e.adapter.format(M(d(j))).length,
                () => e.adapter.format(M(d(j)))
              ]
            ), b(ee, te);
          }), b(se, _e);
        };
        D(G, (se) => {
          d(h) ? se(V) : se(le, !1);
        });
      }
      var ue = y(G, 2), fe = m(ue), ve = y(m(fe), 2), ge = m(ve), De = y(fe, 2), ce = m(De);
      ce.__click = [rh, p];
      var re = y(ce, 2), ae = y(m(re), 2), ie = m(ae), ne = y(re, 2);
      ne.__click = [ah, p];
      var he = y(De, 2);
      he.__input = [ih, o, e, s], he.__change = [nh, e], Vt(U, (se) => $(W, se), () => d(W)), Vt(P, (se) => $(q, se), () => d(q)), R(
        (se, _e, ee, de, te, j, oe, xe, Z) => {
          N(ve, "style", `--len: ${se ?? ""}`), H(ge, _e), N(ce, "aria-label", `Lower ${d(u) ?? ""}`), ce.disabled = ee, N(ae, "style", `--len: ${de ?? ""}`), H(ie, te), N(ne, "aria-label", `Raise ${d(u) ?? ""}`), ne.disabled = j, N(he, "max", d(o).length - 1), un(he, oe), he.disabled = xe, N(he, "aria-label", `Choose ${d(u) ?? ""}`), N(he, "aria-valuetext", te), N(he, "style", `--at: ${Z ?? ""}%`);
        },
        [
          () => e.adapter.format(e.adapter.balance()).length,
          () => e.adapter.format(e.adapter.balance()),
          () => !e.adapter.isIdle() || d(l) <= 0,
          () => e.adapter.format(e.adapter.bet()).length,
          () => e.adapter.format(e.adapter.bet()),
          () => !e.adapter.isIdle() || d(l) >= d(o).length - 1,
          () => Math.max(0, d(l)),
          () => !e.adapter.isIdle(),
          () => Math.max(0, d(l)) / Math.max(1, d(o).length - 1) * 100
        ]
      ), b(E, P);
    },
    $$slots: { default: !0 }
  }), Ht();
}
xr([
  "input",
  "change",
  "pointerup",
  "keydown",
  "click"
]);
var dh = /* @__PURE__ */ O('<th scope="col" class="act svelte-1ap0ax2"><span class="sr svelte-1ap0ax2">Replay</span></th>'), ph = (i, e, t) => e(d(t)), uh = /* @__PURE__ */ O('<button type="button" class="watch svelte-1ap0ax2"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor"></path></svg></button>'), ch = /* @__PURE__ */ O('<td class="act svelte-1ap0ax2"><!></td>'), hh = /* @__PURE__ */ O('<tr><td class="svelte-1ap0ax2"> </td><td class="mode svelte-1ap0ax2"> </td><td class="num svelte-1ap0ax2"> </td><td class="num strong svelte-1ap0ax2"> </td><td class="num svelte-1ap0ax2"> </td><!></tr>'), fh = /* @__PURE__ */ O('<table class="table svelte-1ap0ax2"><caption class="svelte-1ap0ax2"> </caption><thead><tr><th scope="col" class="svelte-1ap0ax2">Time</th><th scope="col" class="svelte-1ap0ax2">Mode</th><th scope="col" class="num svelte-1ap0ax2">Bet</th><th scope="col" class="num svelte-1ap0ax2">Win</th><th scope="col" class="num svelte-1ap0ax2">×</th><!></tr></thead><tbody></tbody></table>'), vh = /* @__PURE__ */ O("<p>No rounds played yet this session.</p>"), gh = /* @__PURE__ */ O("<!> <!>", 1), mh = /* @__PURE__ */ O('<h3 class="svelte-1ap0ax2">History</h3> <!>', 1);
const bh = {
  hash: "svelte-1ap0ax2",
  code: `h3.svelte-1ap0ax2 {margin:52px 0 18px;font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);font-size:calc(27px * var(--gh-font-k, 1));line-height:1.1;letter-spacing:0.02em;text-transform:uppercase;color:#fff;}h3.svelte-1ap0ax2::after {content:'';display:block;width:42px;height:5px;margin:5px auto 0;background:var(--gh-tile);}.table.svelte-1ap0ax2 {margin-top:26px;width:100%;border-collapse:collapse;font-size:15px;font-variant-numeric:tabular-nums;}caption.svelte-1ap0ax2 {padding-bottom:6px;font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);font-size:calc(19px * var(--gh-font-k, 1));text-transform:uppercase;color:#fff;}th.svelte-1ap0ax2 {padding:8px 10px;text-align:left;font-size:12px;font-weight:800;text-transform:uppercase;color:var(--hud-muted);}td.svelte-1ap0ax2 {padding:10px;text-align:left;border-top:1px solid var(--hud-line);white-space:nowrap;}.table.svelte-1ap0ax2 .num:where(.svelte-1ap0ax2) {text-align:right;}.strong.svelte-1ap0ax2 {font-weight:800;}tr.win.svelte-1ap0ax2 .strong:where(.svelte-1ap0ax2) {color:var(--hud-success);}.mode.svelte-1ap0ax2 {max-width:160px;overflow:hidden;text-overflow:ellipsis;color:var(--hud-muted);}.act.svelte-1ap0ax2 {width:1%;padding-left:4px;padding-right:4px;text-align:right;}.watch.svelte-1ap0ax2 {display:inline-grid;place-items:center;width:30px;height:30px;border:0;border-radius:50%;background:rgba(255, 255, 255, 0.08);color:#fff;cursor:pointer;}.watch.svelte-1ap0ax2:hover:not(:disabled) {background:var(--gh-tile);color:var(--gh-tile-ink);}.watch.svelte-1ap0ax2:disabled {opacity:0.4;cursor:default;}.sr.svelte-1ap0ax2 {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}
	@container hud (max-width: 599px) {th.svelte-1ap0ax2:nth-child(2),
		td.svelte-1ap0ax2:nth-child(2) {display:none;}td.svelte-1ap0ax2,
		th.svelte-1ap0ax2 {padding:8px 6px;}
	}`
};
function xh(i, e) {
  Rt(e, !0), Xt(i, bh);
  const t = (g, f = tr, x = tr) => {
    var A = fh(), w = m(A), _ = m(w), k = y(w), S = m(k), I = y(m(S), 5);
    {
      var z = (M) => {
        var B = dh();
        b(M, B);
      };
      D(I, (M) => {
        e.adapter.replayRound && M(z);
      });
    }
    var C = y(k);
    $e(C, 21, x, (M) => M.id, (M, B) => {
      var Q = hh();
      let q;
      var W = m(Q), X = m(W), E = y(W), L = m(E), P = y(E), U = m(P), G = y(P), V = m(G), le = y(G), ue = m(le), fe = y(le);
      {
        var ve = (ge) => {
          var De = ch(), ce = m(De);
          {
            var re = (ae) => {
              var ie = uh();
              ie.__click = [ph, p, B], R(
                (ne) => {
                  ie.disabled = !d(l), N(ie, "aria-label", `Replay the ${d(B).mode ?? ""} round from ${ne ?? ""}`), N(ie, "title", d(l) ? "Replay this round" : "Available when the reels stop");
                },
                [() => s(d(B).time)]
              ), b(ae, ie);
            };
            D(ce, (ae) => {
              d(B).replayable && ae(re);
            });
          }
          b(ge, De);
        };
        D(fe, (ge) => {
          e.adapter.replayRound && ge(ve);
        });
      }
      R(
        (ge, De, ce, re) => {
          q = Ee(Q, 1, "svelte-1ap0ax2", null, q, { win: d(B).win > 0 }), H(X, ge), H(L, d(B).mode), H(U, De), H(V, ce), H(ue, `${re ?? ""}×`);
        },
        [
          () => s(d(B).time),
          () => e.adapter.format(d(B).bet),
          () => e.adapter.format(d(B).win),
          () => o(d(B)).toFixed(2)
        ]
      ), b(M, Q);
    }), R(() => H(_, f())), b(g, A);
  }, r = /* @__PURE__ */ J(() => [...e.adapter.history()]), a = /* @__PURE__ */ J(() => d(r).filter((g) => g.win > 0).sort((g, f) => f.win - g.win).slice(0, 5)), n = /* @__PURE__ */ J(() => [...d(r)].sort((g, f) => f.time - g.time).slice(0, 50)), s = (g) => new Date(g).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }), o = (g) => g.bet > 0 ? g.win / g.bet : 0, l = /* @__PURE__ */ J(() => !!e.adapter.replayRound && e.adapter.isIdle() && e.adapter.autoplayRemaining() === 0), p = (g) => {
    var f, x;
    !d(l) || !g.replayable || ((x = (f = e.adapter).soundPress) == null || x.call(f), e.onclose(), e.adapter.replayRound(g.id));
  };
  var u = mh(), c = y(K(u), 2);
  {
    var h = (g) => {
      var f = vh();
      b(g, f);
    }, v = (g) => {
      var f = gh(), x = K(f);
      {
        var A = (_) => {
          t(_, () => "Biggest wins", () => d(a));
        };
        D(x, (_) => {
          d(a).length && _(A);
        });
      }
      var w = y(x, 2);
      t(w, () => "Latest rounds", () => d(n)), b(g, f);
    };
    D(c, (g) => {
      d(r).length === 0 ? g(h) : g(v, !1);
    });
  }
  b(i, u), Ht();
}
xr(["click"]);
var wh = /* @__PURE__ */ O('<span><b class="svelte-ep1938">RTP</b> </span>'), kh = /* @__PURE__ */ O('<span><b class="svelte-ep1938">Max win</b> </span>'), yh = /* @__PURE__ */ O('<h3 class="major svelte-ep1938"> </h3>'), _h = /* @__PURE__ */ O("<h3> </h3>"), Ah = /* @__PURE__ */ O('<p class="svelte-ep1938"> </p>'), Sh = /* @__PURE__ */ O('<li class="svelte-ep1938"> </li>'), zh = /* @__PURE__ */ O('<ul class="list svelte-ep1938"></ul>'), Mh = /* @__PURE__ */ O('<figcaption class="svelte-ep1938"> </figcaption>'), Th = /* @__PURE__ */ O('<figure><img class="img svelte-ep1938" decoding="async"> <!></figure>'), Ch = /* @__PURE__ */ O('<li class="svelte-ep1938"><span class="g-pic svelte-ep1938"><img alt="" decoding="async" class="svelte-ep1938"></span> <span class="g-body svelte-ep1938"><b class="svelte-ep1938"> </b> <span> </span></span></li>'), Eh = /* @__PURE__ */ O('<ul class="guide svelte-ep1938"></ul>'), Oh = /* @__PURE__ */ O("<i></i>"), Ph = /* @__PURE__ */ O('<li class="svelte-ep1938"><span class="l-no svelte-ep1938"></span> <span class="l-grid svelte-ep1938"></span></li>'), Lh = /* @__PURE__ */ O('<ol class="lines svelte-ep1938"></ol>'), Dh = /* @__PURE__ */ O('<span> </span> <span class="dash svelte-ep1938">to</span> <span> </span>', 1), Bh = /* @__PURE__ */ O("<span> </span>"), Fh = /* @__PURE__ */ O('<div class="tile svelte-ep1938"><img alt="" class="svelte-ep1938"> <span class="tname svelte-ep1938"> </span> <span class="tval svelte-ep1938"><!></span></div>'), Ih = /* @__PURE__ */ O('<p class="note svelte-ep1938"> </p>'), Rh = /* @__PURE__ */ O('<li class="sym gallery svelte-ep1938"><h4 class="svelte-ep1938"> </h4> <div class="tiles svelte-ep1938"></div> <!></li>'), Hh = /* @__PURE__ */ O('<img alt="" class="svelte-ep1938">'), Nh = /* @__PURE__ */ O("<span> </span>"), Uh = /* @__PURE__ */ O('<tr><th scope="row" class="svelte-ep1938"> </th><td class="svelte-ep1938"> </td></tr>'), Qh = /* @__PURE__ */ O('<p class="note svelte-ep1938"> </p>'), Vh = /* @__PURE__ */ O('<li class="sym svelte-ep1938"><div class="sym-art svelte-ep1938"><!></div> <div class="sym-body svelte-ep1938"><h4 class="svelte-ep1938"> </h4> <table class="svelte-ep1938"><caption class="sr svelte-ep1938"> </caption><tbody></tbody></table> <!></div></li>'), qh = /* @__PURE__ */ O('<ul class="pays svelte-ep1938"></ul>'), Yh = /* @__PURE__ */ O("<!> <!>", 1), Wh = /* @__PURE__ */ O('<h2 class="svelte-ep1938"> </h2> <div class="facts svelte-ep1938"><!> <!> <span><b class="svelte-ep1938">Bet</b> </span></div> <!>', 1), Gh = /* @__PURE__ */ O("<div><!></div>"), Zh = /* @__PURE__ */ O('<p class="version svelte-ep1938"> </p>'), Jh = /* @__PURE__ */ O('<div class="content svelte-ep1938"><!> <!> <!></div>');
const jh = {
  hash: "svelte-ep1938",
  code: `
	/* one page, one scroll (owner 2026-12-23): big centred headings with a short rule in the game's colour */.content.svelte-ep1938 {max-width:860px;margin:0 auto;font-size:16px;font-weight:600;line-height:1.55;color:#c9c7cf;text-align:center;}.content.svelte-ep1938 h2:where(.svelte-ep1938),
	.content.svelte-ep1938 h3:where(.svelte-ep1938) {font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);line-height:1.1;letter-spacing:0.02em;text-transform:uppercase;color:#fff;}.content.svelte-ep1938 h2:where(.svelte-ep1938) {margin:0 0 10px;font-size:calc(32px * var(--gh-font-k, 1));}.content.svelte-ep1938 h3:where(.svelte-ep1938) {margin:26px 0 8px;font-size:calc(19px * var(--gh-font-k, 1));}.content.svelte-ep1938 h3.major:where(.svelte-ep1938) {margin:52px 0 18px;font-size:calc(27px * var(--gh-font-k, 1));}.content.svelte-ep1938 h3.major:where(.svelte-ep1938)::after {content:'';display:block;width:42px;height:5px;margin:5px auto 0;background:var(--gh-tile);}.content.svelte-ep1938 p:where(.svelte-ep1938) {margin:0 0 12px;}.content.svelte-ep1938 .list:where(.svelte-ep1938) {margin:0 0 14px;padding:0;list-style:none;}.content.svelte-ep1938 .list:where(.svelte-ep1938) li:where(.svelte-ep1938) {margin-bottom:9px;}.facts.svelte-ep1938 {display:flex;flex-wrap:wrap;justify-content:center;gap:4px 24px;}.facts.svelte-ep1938 b:where(.svelte-ep1938) {color:#fff;font-weight:900;}
	/* a screenshot or picture, framed, with its caption under it */.fig.svelte-ep1938 {margin:12px auto 16px;max-width:min(100%, 480px);}.img.svelte-ep1938 {display:block;width:100%;height:auto;margin:0 auto;border-radius:12px;}
	/* a wide picture (a whole control bar, a menu) uses the panel's full width */.fig.wide.svelte-ep1938 {max-width:100%;}.fig.svelte-ep1938 figcaption:where(.svelte-ep1938) {margin-top:6px;font-size:12px;line-height:1.4;color:var(--hud-muted);text-align:center;}
	/* the paylines: each a small board of cells, its line's cells filled */.lines.svelte-ep1938 {margin:6px 0 14px;padding:0;list-style:none;display:grid;grid-template-columns:repeat(auto-fill, minmax(92px, 1fr));gap:10px 12px;}.lines.svelte-ep1938 li:where(.svelte-ep1938) {display:flex;align-items:center;gap:6px;}.l-no.svelte-ep1938 {flex:none;width:18px;text-align:right;font-size:12px;font-weight:700;color:var(--hud-muted);}.l-grid.svelte-ep1938 {display:grid;grid-template-columns:repeat(var(--cols), 1fr);gap:2px;flex:1;max-width:70px;}.l-grid.svelte-ep1938 i:where(.svelte-ep1938) {aspect-ratio:1;background:var(--hud-line);}.l-grid.svelte-ep1938 i.on:where(.svelte-ep1938) {background:var(--gh-tile);}
	/* a picture guide: the control or symbol on the left, its name and job beside it */.guide.svelte-ep1938 {margin:6px 0 14px;padding:0;list-style:none;display:grid;gap:0;text-align:left;}.guide.svelte-ep1938 li:where(.svelte-ep1938) {display:flex;align-items:center;gap:14px;padding:10px 4px;border-bottom:1px solid var(--hud-line);}.g-pic.svelte-ep1938 {flex:none;width:132px;display:flex;justify-content:center;}.g-pic.svelte-ep1938 img:where(.svelte-ep1938) {display:block;max-width:132px;max-height:72px;object-fit:contain;border-radius:6px;}.g-body.svelte-ep1938 {display:flex;flex-direction:column;gap:2px;font-size:15px;line-height:1.45;}.g-body.svelte-ep1938 b:where(.svelte-ep1938) {font-size:12px;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;color:var(--gh-tile);}.pays.svelte-ep1938 {display:flex;flex-wrap:wrap;justify-content:center;gap:12px;margin:0;padding:0;list-style:none;}.sym.svelte-ep1938 {box-sizing:border-box;flex:0 1 270px;display:flex;gap:12px;padding:12px;border-radius:14px;background:#17151c;text-align:left;}.sym-art.svelte-ep1938 {display:grid;place-items:center;width:64px;height:64px;flex:none;border-radius:12px;background:rgba(0, 0, 0, 0.3);font-weight:900;color:var(--gh-tile);}.sym-art.svelte-ep1938 img:where(.svelte-ep1938) {max-width:100%;max-height:100%;}.sym-body.svelte-ep1938 {min-width:0;flex:1;}.sym.svelte-ep1938 h4:where(.svelte-ep1938) {margin:0 0 4px;font-size:13px;font-weight:900;letter-spacing:0.04em;text-transform:uppercase;}.sym.svelte-ep1938 table:where(.svelte-ep1938) {width:100%;border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums;}.sym.svelte-ep1938 th:where(.svelte-ep1938) {text-align:left;font-weight:700;color:var(--hud-muted);padding:1px 0;}.sym.svelte-ep1938 td:where(.svelte-ep1938) {text-align:right;font-weight:800;white-space:nowrap;}
	/* a gallery card (e.g. the game's coins): the panel's full width, one tile per member */.sym.gallery.svelte-ep1938 {flex-basis:100%;flex-direction:column;gap:10px;}
	/* as many tiles to a row as fit, the last row centred (never one tile stranded on its own at the left) */.tiles.svelte-ep1938 {display:flex;flex-wrap:wrap;justify-content:center;gap:8px;}.tile.svelte-ep1938 {flex:1 1 96px;max-width:180px;display:flex;flex-direction:column;align-items:center;gap:4px;padding:12px 8px 10px;border-radius:12px;background:radial-gradient(circle at 50% 28%, color-mix(in srgb, var(--tile) 22%, transparent), transparent 62%),
			rgba(0, 0, 0, 0.28);border:1px solid color-mix(in srgb, var(--tile) 30%, var(--hud-line));text-align:center;}.tile.svelte-ep1938 img:where(.svelte-ep1938) {width:54px;height:54px;object-fit:contain;filter:drop-shadow(0 4px 6px rgba(0, 0, 0, 0.45));margin-bottom:2px;}.tname.svelte-ep1938 {font-size:11px;font-weight:900;letter-spacing:0.08em;text-transform:uppercase;color:var(--tile);}.tval.svelte-ep1938 {display:flex;flex-direction:column;align-items:center;font-size:13px;font-weight:800;line-height:1.25;font-variant-numeric:tabular-nums;white-space:nowrap;}.tval.svelte-ep1938 .dash:where(.svelte-ep1938) {font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--hud-muted);}.sym.gallery.svelte-ep1938 .note:where(.svelte-ep1938) {margin:0 !important;text-align:center;}
	@container hud (max-width: 599px) {.sym.svelte-ep1938 {flex-basis:100%;}.g-pic.svelte-ep1938 {width:84px;}.g-pic.svelte-ep1938 img:where(.svelte-ep1938) {max-width:84px;}
	}.note.svelte-ep1938 {margin:4px 0 0 !important;font-size:12px;color:var(--hud-muted);}.version.svelte-ep1938 {margin-top:18px !important;font-size:12px;color:var(--hud-muted);}.sr.svelte-ep1938 {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}`
};
function Xh(i, e) {
  Rt(e, !0), Xt(i, jh);
  const t = er(e, "at", 3, "info"), r = /* @__PURE__ */ J(() => e.adapter.capabilities()), a = (l) => {
    if (t() !== "history") return;
    const p = l.closest(".body");
    if (!p) return;
    const u = () => p.scrollTop += (l.getBoundingClientRect().top - p.getBoundingClientRect().top) / (p.getBoundingClientRect().height / p.offsetHeight || 1) - 8, c = new ResizeObserver(u);
    c.observe(p.querySelector(".content"));
    const h = () => c.disconnect();
    for (const v of [
      "wheel",
      "touchstart",
      "pointerdown",
      "keydown"
    ]) p.addEventListener(v, h, { once: !0, passive: !0 });
    return requestAnimationFrame(u), { destroy: h };
  }, n = 5, s = (l) => {
    const p = l.pays;
    if (p.length <= n) return p;
    const u = /* @__PURE__ */ new Set();
    for (let c = 0; c < n; c++) u.add(Math.round(c * (p.length - 1) / (n - 1)));
    return p.filter((c, h) => u.has(h));
  }, o = /* @__PURE__ */ J(() => e.info ? "Game info" : "History");
  $a(i, {
    id: "hud-info",
    get title() {
      return d(o);
    },
    variant: "dialog",
    get onclose() {
      return e.onclose;
    },
    get returnFocus() {
      return e.returnFocus;
    },
    children: (l, p) => {
      var u = Jh(), c = m(u);
      {
        var h = (A) => {
          var w = Wh(), _ = K(w), k = m(_), S = y(_, 2), I = m(S);
          {
            var z = (W) => {
              var X = wh(), E = y(m(X));
              R(() => H(E, ` ${e.info.rtp ?? ""}`)), b(W, X);
            };
            D(I, (W) => {
              e.info.rtp && W(z);
            });
          }
          var C = y(I, 2);
          {
            var M = (W) => {
              var X = kh(), E = y(m(X));
              R(() => H(E, ` ${e.info.maxWin ?? ""}`)), b(W, X);
            };
            D(C, (W) => {
              e.info.maxWin && W(M);
            });
          }
          var B = y(C, 2), Q = y(m(B)), q = y(S, 2);
          $e(q, 17, () => e.info.sections, (W) => W.id, (W, X) => {
            var E = Yh(), L = K(E);
            {
              var P = (G) => {
                var V = yh(), le = m(V);
                R(() => H(le, d(X).label)), b(G, V);
              };
              D(L, (G) => {
                var V;
                ((V = d(X).blocks[0]) == null ? void 0 : V.type) === "heading" && d(X).blocks[0].major || G(P);
              });
            }
            var U = y(L, 2);
            $e(U, 17, () => d(X).blocks, At, (G, V) => {
              var le = ye(), ue = K(le);
              {
                var fe = (ge) => {
                  var De = _h();
                  let ce;
                  var re = m(De);
                  R(() => {
                    ce = Ee(De, 1, "svelte-ep1938", null, ce, { major: d(V).major }), H(re, d(V).text);
                  }), b(ge, De);
                }, ve = (ge) => {
                  var De = ye(), ce = K(De);
                  {
                    var re = (ie) => {
                      var ne = Ah(), he = m(ne);
                      R(() => H(he, d(V).text)), b(ie, ne);
                    }, ae = (ie) => {
                      var ne = ye(), he = K(ne);
                      {
                        var se = (ee) => {
                          var de = zh();
                          $e(de, 21, () => d(V).items, At, (te, j) => {
                            var oe = Sh(), xe = m(oe);
                            R(() => H(xe, d(j))), b(te, oe);
                          }), b(ee, de);
                        }, _e = (ee) => {
                          var de = ye(), te = K(de);
                          {
                            var j = (xe) => {
                              var Z = Th();
                              let Ae;
                              var Be = m(Z), lt = y(Be, 2);
                              {
                                var Re = (Ue) => {
                                  var Pe = Mh(), rt = m(Pe);
                                  R(() => H(rt, d(V).caption)), b(Ue, Pe);
                                };
                                D(lt, (Ue) => {
                                  d(V).caption && Ue(Re);
                                });
                              }
                              R(
                                (Ue) => {
                                  Ae = Ee(Z, 1, "fig svelte-ep1938", null, Ae, { wide: d(V).wide }), N(Be, "src", Ue), N(Be, "alt", d(V).alt);
                                },
                                [
                                  () => {
                                    var Ue, Pe;
                                    return (Pe = (Ue = e.adapter).social) != null && Pe.call(Ue) && d(V).socialSrc ? d(V).socialSrc : d(V).src;
                                  }
                                ]
                              ), b(xe, Z);
                            }, oe = (xe) => {
                              var Z = ye(), Ae = K(Z);
                              {
                                var Be = (Re) => {
                                  var Ue = Eh();
                                  $e(Ue, 21, () => d(V).items, At, (Pe, rt) => {
                                    var dt = Ch(), pt = m(dt), ut = m(pt), ct = y(pt, 2), et = m(ct), ht = m(et), gt = y(et, 2), Ct = m(gt);
                                    R(
                                      (Se) => {
                                        N(ut, "src", Se), H(ht, d(rt).title), H(Ct, d(rt).text);
                                      },
                                      [
                                        () => {
                                          var Se, Ze;
                                          return (Ze = (Se = e.adapter).social) != null && Ze.call(Se) && d(rt).socialSrc ? d(rt).socialSrc : d(rt).src;
                                        }
                                      ]
                                    ), b(Pe, dt);
                                  }), b(Re, Ue);
                                }, lt = (Re) => {
                                  var Ue = ye(), Pe = K(Ue);
                                  {
                                    var rt = (pt) => {
                                      var ut = Lh();
                                      $e(ut, 21, () => d(V).lines, At, (ct, et, ht) => {
                                        var gt = Ph(), Ct = m(gt);
                                        Ct.textContent = ht + 1;
                                        var Se = y(Ct, 2);
                                        $e(Se, 21, () => Array.from({ length: d(V).rows }, (Ze, Le) => Le), At, (Ze, Le) => {
                                          var ft = ye(), Pt = K(ft);
                                          $e(Pt, 17, () => d(et), At, (ze, Ye) => {
                                            var mt = Oh();
                                            let bt;
                                            R(() => bt = Ee(mt, 1, "svelte-ep1938", null, bt, { on: d(Ye) === d(Le) })), b(ze, mt);
                                          }), b(Ze, ft);
                                        }), R(
                                          (Ze) => {
                                            N(gt, "aria-label", `Line ${ht + 1}: rows ${Ze ?? ""} from the top`), Ut(Se, "--cols", d(et).length);
                                          },
                                          [
                                            () => d(et).map((Ze) => Ze + 1).join(", ")
                                          ]
                                        ), b(ct, gt);
                                      }), b(pt, ut);
                                    }, dt = (pt) => {
                                      var ut = ye(), ct = K(ut);
                                      {
                                        var et = (ht) => {
                                          var gt = qh();
                                          $e(gt, 21, () => d(V).symbols, At, (Ct, Se) => {
                                            var Ze = ye(), Le = K(Ze);
                                            {
                                              var ft = (ze) => {
                                                var Ye = Rh(), mt = m(Ye), bt = m(mt), kt = y(mt, 2);
                                                $e(kt, 21, () => d(Se).gallery, At, (lr, yt) => {
                                                  var dr = Fh(), pe = m(dr), we = y(pe, 2), at = m(we), xt = y(we, 2), _t = m(xt);
                                                  {
                                                    var Me = (Ne) => {
                                                      var zt = Dh(), Nt = K(zt), pr = m(Nt), Ir = y(Nt, 4), Rr = m(Ir);
                                                      R(
                                                        (Hi, ei) => {
                                                          H(pr, Hi), H(Rr, ei);
                                                        },
                                                        [
                                                          () => e.adapter.format(d(yt).pays * e.adapter.bet()),
                                                          () => e.adapter.format(d(yt).upTo * e.adapter.bet())
                                                        ]
                                                      ), b(Ne, zt);
                                                    }, Te = (Ne) => {
                                                      var zt = Bh(), Nt = m(zt);
                                                      R((pr) => H(Nt, pr), [
                                                        () => e.adapter.format(d(yt).pays * e.adapter.bet())
                                                      ]), b(Ne, zt);
                                                    };
                                                    D(_t, (Ne) => {
                                                      d(yt).upTo !== void 0 && d(yt).upTo !== d(yt).pays ? Ne(Me) : Ne(Te, !1);
                                                    });
                                                  }
                                                  R(() => {
                                                    Ut(dr, "--tile", d(yt).color ?? "var(--gh-tile)"), N(pe, "src", d(yt).image), H(at, d(yt).name);
                                                  }), b(lr, dr);
                                                });
                                                var Lt = y(kt, 2);
                                                {
                                                  var ea = (lr) => {
                                                    var yt = Ih(), dr = m(yt);
                                                    R(() => H(dr, d(Se).note)), b(lr, yt);
                                                  };
                                                  D(Lt, (lr) => {
                                                    d(Se).note && lr(ea);
                                                  });
                                                }
                                                R(() => H(bt, d(Se).name)), b(ze, Ye);
                                              }, Pt = (ze) => {
                                                var Ye = Vh(), mt = m(Ye), bt = m(mt);
                                                {
                                                  var kt = (Me) => {
                                                    var Te = Hh();
                                                    R(() => N(Te, "src", d(Se).image)), b(Me, Te);
                                                  }, Lt = (Me) => {
                                                    var Te = Nh(), Ne = m(Te);
                                                    R((zt) => H(Ne, zt), [() => d(Se).name.slice(0, 2)]), b(Me, Te);
                                                  };
                                                  D(bt, (Me) => {
                                                    d(Se).image ? Me(kt) : Me(Lt, !1);
                                                  });
                                                }
                                                var ea = y(mt, 2), lr = m(ea), yt = m(lr), dr = y(lr, 2), pe = m(dr), we = m(pe), at = y(pe);
                                                $e(at, 21, () => s(d(Se)), At, (Me, Te) => {
                                                  var Ne = Uh(), zt = m(Ne), Nt = m(zt), pr = y(zt), Ir = m(pr);
                                                  R(
                                                    (Rr) => {
                                                      H(Nt, d(Te).count), H(Ir, Rr);
                                                    },
                                                    [
                                                      () => e.adapter.format(d(Te).pays * e.adapter.bet())
                                                    ]
                                                  ), b(Me, Ne);
                                                });
                                                var xt = y(dr, 2);
                                                {
                                                  var _t = (Me) => {
                                                    var Te = Qh(), Ne = m(Te);
                                                    R(() => H(Ne, d(Se).note)), b(Me, Te);
                                                  };
                                                  D(xt, (Me) => {
                                                    d(Se).note && Me(_t);
                                                  });
                                                }
                                                R(
                                                  (Me) => {
                                                    H(yt, d(Se).name), H(we, `${d(Se).name ?? ""} pays at ${Me ?? ""} bet`);
                                                  },
                                                  [
                                                    () => e.adapter.format(e.adapter.bet())
                                                  ]
                                                ), b(ze, Ye);
                                              };
                                              D(Le, (ze) => {
                                                d(Se).gallery ? ze(ft) : ze(Pt, !1);
                                              });
                                            }
                                            b(Ct, Ze);
                                          }), b(ht, gt);
                                        };
                                        D(
                                          ct,
                                          (ht) => {
                                            d(V).type === "paytable" && ht(et);
                                          },
                                          !0
                                        );
                                      }
                                      b(pt, ut);
                                    };
                                    D(
                                      Pe,
                                      (pt) => {
                                        d(V).type === "lines" ? pt(rt) : pt(dt, !1);
                                      },
                                      !0
                                    );
                                  }
                                  b(Re, Ue);
                                };
                                D(
                                  Ae,
                                  (Re) => {
                                    d(V).type === "guide" ? Re(Be) : Re(lt, !1);
                                  },
                                  !0
                                );
                              }
                              b(xe, Z);
                            };
                            D(
                              te,
                              (xe) => {
                                d(V).type === "image" ? xe(j) : xe(oe, !1);
                              },
                              !0
                            );
                          }
                          b(ee, de);
                        };
                        D(
                          he,
                          (ee) => {
                            d(V).type === "list" ? ee(se) : ee(_e, !1);
                          },
                          !0
                        );
                      }
                      b(ie, ne);
                    };
                    D(
                      ce,
                      (ie) => {
                        d(V).type === "text" ? ie(re) : ie(ae, !1);
                      },
                      !0
                    );
                  }
                  b(ge, De);
                };
                D(ue, (ge) => {
                  d(V).type === "heading" ? ge(fe) : ge(ve, !1);
                });
              }
              b(G, le);
            }), b(W, E);
          }), R(
            (W) => {
              H(k, e.info.title), H(Q, ` ${W ?? ""}`);
            },
            [
              () => e.adapter.format(e.adapter.bet())
            ]
          ), b(A, w);
        };
        D(c, (A) => {
          e.info && A(h);
        });
      }
      var v = y(c, 2);
      {
        var g = (A) => {
          var w = Gh(), _ = m(w);
          xh(_, {
            get adapter() {
              return e.adapter;
            },
            get onclose() {
              return e.onclose;
            }
          }), Ur(w, (k) => a == null ? void 0 : a(k)), b(A, w);
        };
        D(v, (A) => {
          d(r).history && A(g);
        });
      }
      var f = y(v, 2);
      {
        var x = (A) => {
          var w = Zh(), _ = m(w);
          R(() => H(_, `Version ${e.info.version ?? ""}`)), b(A, w);
        };
        D(f, (A) => {
          var w;
          (w = e.info) != null && w.version && A(x);
        });
      }
      b(l, u);
    },
    $$slots: { default: !0 }
  }), Ht();
}
var Kh = (i, e) => e("resume"), $h = (i, e) => e("skip"), ef = /* @__PURE__ */ O('<button type="button" class="go ghost svelte-zgk0n2">Skip to result</button>'), tf = /* @__PURE__ */ O(`<div class="body svelte-zgk0n2"><p class="lead svelte-zgk0n2">Your last round didn't finish.</p> <dl class="facts svelte-zgk0n2"><div class="svelte-zgk0n2"><dt class="svelte-zgk0n2">Round</dt><dd class="svelte-zgk0n2"> </dd></div> <div class="svelte-zgk0n2"><dt class="svelte-zgk0n2">Bet</dt><dd class="svelte-zgk0n2"> </dd></div></dl> <p class="note svelte-zgk0n2"><!></p> <div class="actions svelte-zgk0n2"><button id="hud-resume-go" type="button" class="go svelte-zgk0n2">Resume</button> <!></div></div>`);
const rf = {
  hash: "svelte-zgk0n2",
  code: ".body.svelte-zgk0n2 {display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;max-width:300px;margin:0 auto;}.lead.svelte-zgk0n2 {margin:0;font-size:15px;font-weight:900;}.facts.svelte-zgk0n2 {display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin:0;}.facts.svelte-zgk0n2 div:where(.svelte-zgk0n2) {padding:7px 10px;border-radius:10px;background:rgba(255, 255, 255, 0.06);}dt.svelte-zgk0n2 {font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--hud-muted);}dd.svelte-zgk0n2 {margin:1px 0 0;font-size:14px;font-weight:900;font-variant-numeric:tabular-nums;}.note.svelte-zgk0n2 {margin:0;font-size:12px;color:var(--hud-muted);line-height:1.45;}.actions.svelte-zgk0n2 {display:grid;gap:6px;width:100%;}.go.svelte-zgk0n2 {width:100%;min-height:40px;border:0;border-radius:10px;background:var(--hud-accent);color:var(--hud-accent-ink);font:inherit;font-size:13px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer;}.go.ghost.svelte-zgk0n2 {background:rgba(255, 255, 255, 0.08);color:var(--hud-text);}"
};
function af(i, e) {
  Rt(e, !0), Xt(i, rf);
  let t = !1;
  const r = (a) => {
    var n, s;
    t || (t = !0, (s = (n = e.adapter).soundPress) == null || s.call(n), a === "skip" && e.resume.onskip ? e.resume.onskip() : e.resume.onresume());
  };
  Qt(() => {
    queueMicrotask(() => {
      var a;
      return (a = document.getElementById("hud-resume-go")) == null ? void 0 : a.focus();
    });
  }), $a(i, {
    id: "hud-resume",
    title: "Unfinished round",
    variant: "dialog",
    align: "center",
    compact: !0,
    onclose: () => r("resume"),
    children: (a, n) => {
      var s = tf(), o = y(m(s), 2), l = m(o), p = y(m(l)), u = m(p), c = y(l, 2), h = y(m(c)), v = m(h), g = y(o, 2), f = m(g);
      {
        var x = (I) => {
          var z = ds("The result is already decided: you win the same either way.");
          b(I, z);
        }, A = (I) => {
          var z = ds("It continues where it stopped.");
          b(I, z);
        };
        D(f, (I) => {
          e.resume.onskip ? I(x) : I(A, !1);
        });
      }
      var w = y(g, 2), _ = m(w);
      _.__click = [Kh, r];
      var k = y(_, 2);
      {
        var S = (I) => {
          var z = ef();
          z.__click = [$h, r], b(I, z);
        };
        D(k, (I) => {
          e.resume.onskip && I(S);
        });
      }
      R(
        (I) => {
          H(u, e.resume.title), H(v, I);
        },
        [
          () => e.adapter.format(e.resume.bet)
        ]
      ), b(a, s);
    },
    $$slots: { default: !0 }
  }), Ht();
}
xr(["click"]);
var nf = /* @__PURE__ */ O('<p class="note svelte-vrn3sx"> </p>'), sf = /* @__PURE__ */ O('<div class="body svelte-vrn3sx"><p class="lead svelte-vrn3sx"> </p> <!> <div class="actions svelte-vrn3sx"><button id="hud-message-go" type="button" class="go svelte-vrn3sx"> </button></div></div>');
const of = {
  hash: "svelte-vrn3sx",
  code: ".body.svelte-vrn3sx {display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;max-width:300px;margin:0 auto;}.lead.svelte-vrn3sx {margin:0;font-size:15px;font-weight:900;}.note.svelte-vrn3sx {margin:0;font-size:12px;color:var(--hud-muted);line-height:1.45;}.actions.svelte-vrn3sx {display:grid;gap:6px;width:100%;}.go.svelte-vrn3sx {width:100%;min-height:40px;border:0;border-radius:10px;background:var(--hud-accent);color:var(--hud-accent-ink);font:inherit;font-size:13px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer;}"
};
function lf(i, e) {
  Rt(e, !0), Xt(i, of);
  const t = () => {
    var r, a;
    (a = (r = e.adapter).soundPress) == null || a.call(r), e.message.onaction();
  };
  Qt(() => {
    queueMicrotask(() => {
      var r;
      return (r = document.getElementById("hud-message-go")) == null ? void 0 : r.focus();
    });
  }), $a(i, {
    id: "hud-message",
    get title() {
      return e.message.title;
    },
    variant: "dialog",
    align: "center",
    compact: !0,
    onclose: t,
    children: (r, a) => {
      var n = sf(), s = m(n), o = m(s), l = y(s, 2);
      {
        var p = (v) => {
          var g = nf(), f = m(g);
          R(() => H(f, e.message.note)), b(v, g);
        };
        D(l, (v) => {
          e.message.note && v(p);
        });
      }
      var u = y(l, 2), c = m(u);
      c.__click = t;
      var h = m(c);
      R(() => {
        H(o, e.message.text), H(h, e.message.action);
      }), b(r, n);
    },
    $$slots: { default: !0 }
  }), Ht();
}
xr(["click"]);
var df = (i, e, t) => e(t.replay.start), pf = /* @__PURE__ */ O(`<p class="lead svelte-povfiy"> </p> <dl class="facts svelte-povfiy"><div class="svelte-povfiy"><dt class="svelte-povfiy">Base bet</dt><dd class="svelte-povfiy"> </dd></div> <div class="svelte-povfiy"><dt class="svelte-povfiy">Cost</dt><dd class="svelte-povfiy"> </dd></div> <div class="wide hl svelte-povfiy"><dt class="svelte-povfiy">Amount spent</dt><dd class="svelte-povfiy"> </dd></div></dl> <p class="note svelte-povfiy">A replay of a finished round. No bet is placed and your balance doesn't change.</p> <div class="actions svelte-povfiy"><button id="hud-replay-go" type="button" class="go svelte-povfiy">Start replay</button></div>`, 1), uf = (i, e, t) => e(t.replay.again), cf = (i, e, t) => e(t.replay.exit), hf = /* @__PURE__ */ O('<button type="button" class="go ghost svelte-povfiy">Back to game</button>'), ff = /* @__PURE__ */ O('<p class="lead svelte-povfiy"> </p> <dl class="facts svelte-povfiy"><div class="wide svelte-povfiy"><dt class="svelte-povfiy">Total win</dt><dd> </dd></div> <div class="svelte-povfiy"><dt class="svelte-povfiy"> </dt><dd class="svelte-povfiy"> </dd></div> <div class="svelte-povfiy"><dt class="svelte-povfiy">Win ×</dt><dd class="svelte-povfiy"> </dd></div></dl> <div class="actions svelte-povfiy"><button id="hud-replay-go" type="button" class="go svelte-povfiy">Replay again</button> <!></div>', 1), vf = /* @__PURE__ */ O('<p class="note svelte-povfiy"> </p>'), gf = /* @__PURE__ */ O(`<p class="lead svelte-povfiy">This round couldn't be loaded.</p> <!>`, 1), mf = /* @__PURE__ */ O('<div class="body svelte-povfiy"><!></div>');
const bf = {
  hash: "svelte-povfiy",
  code: ".body.svelte-povfiy {display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;max-width:300px;margin:0 auto;}.lead.svelte-povfiy {margin:0;font-size:15px;font-weight:900;}.facts.svelte-povfiy {display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;margin:0;}.facts.svelte-povfiy div:where(.svelte-povfiy) {padding:7px 10px;border-radius:10px;background:rgba(255, 255, 255, 0.06);}dt.svelte-povfiy {font-size:10px;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;color:var(--hud-muted);}dd.svelte-povfiy {margin:1px 0 0;font-size:14px;font-weight:900;font-variant-numeric:tabular-nums;}.note.svelte-povfiy {margin:0;font-size:12px;color:var(--hud-muted);line-height:1.45;}.actions.svelte-povfiy {display:grid;gap:6px;width:100%;}.go.svelte-povfiy {display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:40px;border:0;border-radius:10px;background:var(--hud-accent);color:var(--hud-accent-ink);font:inherit;font-size:13px;font-weight:900;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer;}.facts.svelte-povfiy .wide:where(.svelte-povfiy) {grid-column:1 / -1;}.facts.svelte-povfiy .hl:where(.svelte-povfiy) dd:where(.svelte-povfiy) {color:var(--hud-accent);}.total.svelte-povfiy {font-size:22px !important;}.total.win.svelte-povfiy {color:var(--hud-success);}.go.ghost.svelte-povfiy {background:rgba(255, 255, 255, 0.08);color:var(--hud-text);}"
};
function xf(i, e) {
  Rt(e, !0), Xt(i, bf);
  const t = /* @__PURE__ */ J(() => e.replay.bet > 0 ? e.replay.spent / e.replay.bet : 1), r = /* @__PURE__ */ J(() => Number.isInteger(Math.round(d(t) * 100) / 100) ? `${Math.round(d(t))}` : d(t).toFixed(2)), a = /* @__PURE__ */ J(() => e.replay.phase === "done" ? "Replay finished" : e.replay.phase === "error" ? "Replay unavailable" : "Replay"), n = (s) => {
    var o, l;
    (l = (o = e.adapter).soundPress) == null || l.call(o), e.onclose(), s == null || s();
  };
  Qt(() => {
    e.replay.phase, queueMicrotask(() => {
      var s;
      return (s = document.getElementById("hud-replay-go")) == null ? void 0 : s.focus();
    });
  }), $a(i, {
    id: "hud-replay",
    get title() {
      return d(a);
    },
    variant: "dialog",
    align: "center",
    compact: !0,
    get onclose() {
      return e.onclose;
    },
    children: (s, o) => {
      var l = mf(), p = m(l);
      {
        var u = (h) => {
          var v = pf(), g = K(v), f = m(g), x = y(g, 2), A = m(x), w = y(m(A)), _ = m(w), k = y(A, 2), S = y(m(k)), I = m(S), z = y(k, 2), C = y(m(z)), M = m(C), B = y(x, 4), Q = m(B);
          Q.__click = [df, n, e], R(
            (q, W) => {
              H(f, e.replay.title), H(_, q), H(I, `${d(r) ?? ""}× bet`), H(M, W);
            },
            [
              () => e.adapter.format(e.replay.bet),
              () => e.adapter.format(e.replay.spent)
            ]
          ), b(h, v);
        }, c = (h) => {
          var v = ye(), g = K(v);
          {
            var f = (A) => {
              var w = ff(), _ = K(w), k = m(_), S = y(_, 2), I = m(S), z = y(m(I));
              let C;
              var M = m(z), B = y(I, 2), Q = m(B), q = m(Q), W = y(Q), X = m(W), E = y(B, 2), L = y(m(E)), P = m(L), U = y(S, 2), G = m(U);
              G.__click = [uf, n, e];
              var V = y(G, 2);
              {
                var le = (ue) => {
                  var fe = hf();
                  fe.__click = [cf, n, e], b(ue, fe);
                };
                D(V, (ue) => {
                  e.replay.exit && ue(le);
                });
              }
              R(
                (ue, fe, ve) => {
                  H(k, e.replay.title), C = Ee(z, 1, "total svelte-povfiy", null, C, { win: e.replay.win > 0 }), H(M, ue), H(q, d(t) !== 1 ? "Total bet" : "Bet"), H(X, fe), H(P, `${ve ?? ""}×`);
                },
                [
                  () => e.adapter.format(e.replay.win),
                  () => e.adapter.format(e.replay.spent),
                  () => (e.replay.spent > 0 ? e.replay.win / e.replay.spent : 0).toFixed(2)
                ]
              ), b(A, w);
            }, x = (A) => {
              var w = gf(), _ = y(K(w), 2);
              {
                var k = (S) => {
                  var I = vf(), z = m(I);
                  R(() => H(z, e.replay.error)), b(S, I);
                };
                D(_, (S) => {
                  e.replay.error && S(k);
                });
              }
              b(A, w);
            };
            D(
              g,
              (A) => {
                e.replay.phase === "done" ? A(f) : A(x, !1);
              },
              !0
            );
          }
          b(h, v);
        };
        D(p, (h) => {
          e.replay.phase === "ready" ? h(u) : h(c, !1);
        });
      }
      b(s, l);
    },
    $$slots: { default: !0 }
  }), Ht();
}
xr(["click"]);
const wf = "data:image/webp;base64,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", kf = "data:image/webp;base64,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", yf = "data:image/webp;base64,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";
var _f = /* @__PURE__ */ O('<span class="art svelte-15wipsl" aria-hidden="true"><img class="wing l svelte-15wipsl" alt="" draggable="false"> <img class="wing r svelte-15wipsl" alt="" draggable="false"> <img alt="" draggable="false" class="svelte-15wipsl"></span> <span class="tab svelte-15wipsl" aria-hidden="true"> </span>', 1), Af = (i, e) => {
  var t, r;
  return (r = (t = e()).exit) == null ? void 0 : r.call(t);
}, Sf = /* @__PURE__ */ O('<button type="button" class="menu svelte-15wipsl" aria-label="Back to game"><svg viewBox="0 0 100 100" aria-hidden="true" class="svelte-15wipsl"><path class="ln svelte-15wipsl" d="M22 22 L78 78 M78 22 L22 78"></path></svg></button>'), zf = /* @__PURE__ */ O('<!> <span class="tile bonus svelte-15wipsl" role="img" aria-label="Replay of a finished round"><!></span>', 1), Mf = (i, e) => e("menu", i), Tf = (i, e, t, r) => {
  var a, n;
  d(e) && t.adapter.deactivateBonus ? (t.adapter.deactivateBonus(d(e).id), (n = (a = t.adapter).soundPress) == null || n.call(a), zi(i.currentTarget, 0.88)) : r("bonus", i);
}, Cf = /* @__PURE__ */ O('<button type="button"><!></button>'), Ef = /* @__PURE__ */ O('<button type="button" class="menu svelte-15wipsl" aria-label="Menu" aria-haspopup="dialog"><svg viewBox="0 0 100 100" aria-hidden="true" class="svelte-15wipsl"><path class="ln svelte-15wipsl"></path></svg></button> <!>', 1), Of = /* @__PURE__ */ O('<div class="readout balance svelte-15wipsl"><span class="r-label svelte-15wipsl" id="hud-balance-label">Replay</span> <output class="r-value svelte-15wipsl" aria-labelledby="hud-balance-label"> </output></div>'), Pf = /* @__PURE__ */ O('<div><span class="r-label svelte-15wipsl" id="hud-balance-label">Balance</span> <output class="r-value svelte-15wipsl" aria-labelledby="hud-balance-label"><span class="rv svelte-15wipsl"><span class="rv-size svelte-15wipsl" aria-hidden="true"> </span><span class="svelte-15wipsl"> </span></span></output></div>'), Lf = /* @__PURE__ */ Xe('<g><path class="arc svelte-15wipsl" d="M20.5 43 A30 30 0 0 1 74 32"></path><path class="tip svelte-15wipsl" d="M85 19 V47.5 H56.5 Z"></path></g>'), Df = /* @__PURE__ */ O('<span class="count svelte-15wipsl"> </span>'), Bf = /* @__PURE__ */ O('<span class="warn svelte-15wipsl" aria-hidden="true">Balance too low</span>'), Ff = (i, e, t, r) => d(e) ? t.adapter.stopAutoplay() : r("autoplay", i), If = /* @__PURE__ */ Xe('<path class="ln svelte-15wipsl" d="M24 24 L76 76 M76 24 L24 76"></path>'), Rf = /* @__PURE__ */ Xe('<path class="arc svelte-15wipsl" d="M74 38 A29 29 0 1 0 79 54"></path><path class="tip svelte-15wipsl" d="M84 16 V45 H55 Z"></path>', 1), Hf = /* @__PURE__ */ O('<button type="button"><svg viewBox="0 0 100 100" aria-hidden="true" class="svelte-15wipsl"><!></svg></button>'), Nf = (i, e, t) => {
  e.adapter.setTurboLevel ? e.adapter.setTurboLevel((d(t) + 1) % 3) : e.adapter.setTurbo(!e.adapter.turbo()), zi(i.currentTarget, 0.85);
}, Uf = /* @__PURE__ */ O('<button type="button" class="small turbo svelte-15wipsl"><svg viewBox="0 0 100 100" aria-hidden="true" class="svelte-15wipsl"><path class="tip svelte-15wipsl" d="M34 12 H72 L63 38 H78 L38 90 L46 57 H26 Z"></path></svg></button>'), Qf = /* @__PURE__ */ O('<div role="group"><div class="bet-value svelte-15wipsl"><span class="r-label svelte-15wipsl"> </span> <span class="r-value svelte-15wipsl"> </span></div></div>'), Vf = (i, e) => e(-1, i), qf = (i, e) => e("bet", i), Yf = (i, e) => e(1, i), Wf = /* @__PURE__ */ O('<div role="group"><button type="button" class="step svelte-15wipsl"><svg viewBox="0 0 100 100" aria-hidden="true" class="svelte-15wipsl"><path class="ch svelte-15wipsl" d="M66 14 L30 50 L66 86"></path></svg></button> <button type="button" class="bet-value svelte-15wipsl" aria-haspopup="dialog"><span> </span> <span class="r-value svelte-15wipsl"> </span></button> <button type="button" class="step svelte-15wipsl"><svg viewBox="0 0 100 100" aria-hidden="true" class="svelte-15wipsl"><path class="ch svelte-15wipsl" d="M34 14 L70 50 L34 86"></path></svg></button></div>'), Gf = /* @__PURE__ */ O('<div class="hud svelte-15wipsl"><div class="frame svelte-15wipsl"><div class="sr svelte-15wipsl" aria-live="polite" aria-atomic="true"> </div> <div class="dock svelte-15wipsl" role="toolbar" aria-label="Game controls"><div class="side left svelte-15wipsl"><!> <!> <!></div> <div><span class="r-label svelte-15wipsl" id="hud-win-label">Win</span> <output class="r-value svelte-15wipsl" aria-labelledby="hud-win-label" data-hud-win=""><span class="rv svelte-15wipsl"><span class="rv-size svelte-15wipsl" aria-hidden="true"> </span><span class="svelte-15wipsl"> </span></span></output></div> <div class="side right svelte-15wipsl"><button type="button" class="tile spin svelte-15wipsl"><span class="face svelte-15wipsl" aria-hidden="true"><svg viewBox="0 0 100 100"></svg> <!></span> <span class="tab svelte-15wipsl" aria-hidden="true"> </span> <!></button> <!> <!> <!> <!></div></div> <!></div></div>');
const Zf = {
  hash: "svelte-15wipsl",
  code: `.frame.svelte-15wipsl {position:absolute;inset:0;
		/* room the panels keep clear at the bottom (they open above the controls) */--hud-bar-h: 60px;--hud-gap: 12px;--hud-lift: 0px;--hud-dock-w: calc(100% - 36px);--hud-safe-b: env(safe-area-inset-bottom, 0px);--hud-safe-t: env(safe-area-inset-top, 0px);
		/* sized to the screen by itself; a game that needs its own size sets --hud-zoom on the page */zoom:var(--hud-zoom, var(--hud-auto-zoom, 1));}.hud.svelte-15wipsl {--ink: #08070a;--white: #ffffff;--gold: #ffcf4a;--glass: rgba(8, 7, 10, 0.72);position:absolute;inset:0;z-index:40;
		/* nothing in the HUD may reach past the screen's edges, or phones let the whole page slide sideways */overflow:hidden;overflow:clip;text-rendering:geometricPrecision;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;font-variant-numeric:tabular-nums;pointer-events:none;container:hud / inline-size;color:var(--hud-text);font-family:var(--hud-font, 'proxima-nova', 'Segoe UI', system-ui, -apple-system, sans-serif);-webkit-tap-highlight-color:transparent;}.hud.svelte-15wipsl button {font-family:inherit;}.hud.svelte-15wipsl svg {shape-rendering:geometricPrecision;}.hud.svelte-15wipsl :focus-visible {outline:3px solid var(--gold);outline-offset:3px;}button.svelte-15wipsl {padding:0;border:0;background:none;color:var(--white);cursor:pointer;-webkit-user-select:none;user-select:none;touch-action:manipulation;pointer-events:auto;}button.svelte-15wipsl:disabled {cursor:not-allowed;}svg.svelte-15wipsl {display:block;overflow:visible;}.arc.svelte-15wipsl,
	.ln.svelte-15wipsl,
	.ch.svelte-15wipsl {fill:none;stroke:currentColor;stroke-width:13.5;}.ln.svelte-15wipsl,
	.ch.svelte-15wipsl {stroke-linecap:round;stroke-linejoin:round;}.ch.svelte-15wipsl {stroke-width:17;}.tip.svelte-15wipsl {fill:currentColor;stroke:currentColor;stroke-width:4;stroke-linejoin:round;}

	/* ---------- the two big tiles ---------- */.tile.svelte-15wipsl {position:relative;display:grid;place-items:center;width:var(--tile);height:var(--tile);border:calc(var(--tile) * 0.04) solid var(--ink);border-radius:calc(var(--tile) * 0.17);transition:translate 0.14s ease-out,
			filter 0.14s;}button.tile.svelte-15wipsl:hover:not(:disabled) {translate:0 -3px;}button.tile.svelte-15wipsl:active:not(:disabled) {translate:0 3px;}.tab.svelte-15wipsl {position:absolute;left:50%;top:calc(var(--tile) * -0.04);z-index:3;transform:translate(-50%, -52%);padding:0.12em 0.6em;border-radius:calc(var(--tile) * 0.04);font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);font-size:calc(var(--tile) * 0.128 * var(--gh-font-k, 1));line-height:1.12;letter-spacing:0.02em;text-transform:uppercase;white-space:nowrap;}.spin.svelte-15wipsl {border-color:var(--white);background:var(--glass);}.spin.svelte-15wipsl .tab:where(.svelte-15wipsl) {background:var(--white);color:var(--ink);}.spin.svelte-15wipsl:hover:not(:disabled) {background:rgba(8, 7, 10, 0.86);}.spin.svelte-15wipsl:disabled .face:where(.svelte-15wipsl),
	.spin.svelte-15wipsl:disabled .tab:where(.svelte-15wipsl) {opacity:0.55;}.face.svelte-15wipsl {position:absolute;inset:0;display:grid;place-items:center;}.arrows.svelte-15wipsl {grid-area:1 / 1;width:54%;height:54%;transform-origin:50% 50%;}
	/* autoplay: the spins left stand in the middle, the arrows wide and faint round them */.arrows.faint.svelte-15wipsl {width:82%;height:82%;opacity:0.32;}.count.svelte-15wipsl {grid-area:1 / 1;font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);font-size:calc(var(--tile) * 0.27 * var(--gh-font-k, 1));line-height:1;}.warn.svelte-15wipsl {position:absolute;right:-4px;bottom:calc(100% + var(--tile) * 0.14);padding:0.4em 0.8em 0.35em;border:3px solid var(--white);border-radius:9px;background:#d8352f;color:var(--white);font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);font-size:calc(var(--tile) * 0.105 * var(--gh-font-k, 1));line-height:1.1;text-transform:uppercase;white-space:nowrap;}
	/* BONUS: a flat two-tone tile in the game's colour, the studio's G standing out over its edge */.bonus.svelte-15wipsl {background:linear-gradient(-16deg, rgba(0, 0, 0, 0.2) 48%, transparent 48.4%) border-box,
			var(--gh-tile);}.bonus.svelte-15wipsl .tab:where(.svelte-15wipsl) {background:var(--ink);color:var(--white);}.art.svelte-15wipsl {position:absolute;left:50%;top:54%;width:122%;aspect-ratio:666 / 516;transform:translate(-50%, -50%);pointer-events:none;}.art.svelte-15wipsl img:where(.svelte-15wipsl) {position:absolute;inset:0;width:100%;height:100%;transition:rotate 0.2s cubic-bezier(0.3, 1.6, 0.5, 1);}.wing.l.svelte-15wipsl {transform-origin:30% 50%;
		animation: svelte-15wipsl-wing-l 3.2s ease-in-out infinite alternate;}.wing.r.svelte-15wipsl {transform-origin:70% 50%;
		animation: svelte-15wipsl-wing-r 3.2s ease-in-out infinite alternate;}
	@keyframes svelte-15wipsl-wing-l {
		to {
			transform: rotate(5deg);
		}
	}
	@keyframes svelte-15wipsl-wing-r {
		to {
			transform: rotate(-5deg);
		}
	}.bonus.svelte-15wipsl:hover:not(:disabled) .wing.l:where(.svelte-15wipsl) {rotate:13deg;}.bonus.svelte-15wipsl:hover:not(:disabled) .wing.r:where(.svelte-15wipsl) {rotate:-13deg;}button.bonus.svelte-15wipsl:disabled {filter:grayscale(0.6) brightness(0.6);}button.bonus.svelte-15wipsl:disabled .wing:where(.svelte-15wipsl) {animation-play-state:paused;}
	/* a feature mode is on: the tile's edge and tab turn gold and it says what a press does */.bonus.on.svelte-15wipsl {border-color:var(--gold);}.bonus.on.svelte-15wipsl .tab:where(.svelte-15wipsl) {background:var(--gold);color:var(--ink);}

	/* ---------- small buttons ---------- */.menu.svelte-15wipsl {display:grid;place-items:center;border-radius:13px;background:var(--ink);}.menu.svelte-15wipsl svg:where(.svelte-15wipsl) {width:30px;height:30px;}.menu.svelte-15wipsl .ln:where(.svelte-15wipsl) {stroke-width:14;}.menu.svelte-15wipsl:hover:not(:disabled) {background:#2a2730;}.small.svelte-15wipsl {display:grid;place-items:center;width:54px;height:54px;border:4px solid var(--white);border-radius:14px;background:var(--glass);}.small.svelte-15wipsl svg:where(.svelte-15wipsl) {width:62%;height:62%;}.small.svelte-15wipsl:hover:not(:disabled) {background:rgba(8, 7, 10, 0.9);}.small.svelte-15wipsl:disabled,
	.menu.svelte-15wipsl:disabled {opacity:0.45;}.menu.svelte-15wipsl:active:not(:disabled),
	.small.svelte-15wipsl:active:not(:disabled) {scale:0.93;}.turbo[data-level='1'].svelte-15wipsl,
	.turbo[data-level='1'].svelte-15wipsl:hover:not(:disabled) {background:var(--white);color:var(--ink);}.turbo[data-level='2'].svelte-15wipsl,
	.turbo[data-level='2'].svelte-15wipsl:hover:not(:disabled),
	.autoplay.running.svelte-15wipsl,
	.autoplay.running.svelte-15wipsl:hover:not(:disabled) {border-color:var(--gold);background:var(--gold);color:var(--ink);}

	/* ---------- numbers: white, inked round so they read on any scene ---------- */.readout.svelte-15wipsl,
	.bet-value.svelte-15wipsl {display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:0;}.r-label.svelte-15wipsl {padding:0.14em 0.55em 0.08em;border-radius:6px;background:rgba(8, 7, 10, 0.62);color:var(--white);font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);font-size:calc(19px * var(--gh-font-k, 1));line-height:1.12;letter-spacing:0.02em;text-transform:uppercase;white-space:nowrap;}.r-value.svelte-15wipsl {display:block;max-width:100%;overflow:hidden;
		/* room under the line for commas and descenders, given back so the layout does not grow */padding:2px 5px 0.3em;margin-bottom:-0.2em;color:var(--white);font-family:var(--gh-font);font-weight:var(--hud-title-weight, 900);font-size:calc(30px * var(--gh-font-k, 1));line-height:1.08;text-align:center;white-space:nowrap;-webkit-text-stroke:6px var(--ink);paint-order:stroke fill;}
	/* a counting readout keeps the width of the amount it is counting to, so nothing moves while it counts */.rv.svelte-15wipsl {display:inline-grid;justify-items:center;}.rv.svelte-15wipsl > span:where(.svelte-15wipsl) {grid-area:1 / 1;}.rv-size.svelte-15wipsl {visibility:hidden;}.balance.feeding.svelte-15wipsl .r-value:where(.svelte-15wipsl),
	.win.has-win.svelte-15wipsl .r-value:where(.svelte-15wipsl),
	.bet.boosted.svelte-15wipsl .r-value:where(.svelte-15wipsl) {color:var(--gold);}.balance.low.svelte-15wipsl .r-value:where(.svelte-15wipsl) {color:#ff8a7a;}.feed-spark {position:absolute;left:0;top:0;width:11px;height:11px;margin:-6px 0 0 -6px;border-radius:50%;pointer-events:none;z-index:30;background:#ffcf4a;border:2px solid #08070a;}.bet.svelte-15wipsl {display:flex;align-items:center;justify-content:space-between;}.bet-value.svelte-15wipsl {flex:1;}.bet-value.svelte-15wipsl:disabled .r-value:where(.svelte-15wipsl) {opacity:0.75;}.step.svelte-15wipsl {flex:none;display:grid;place-items:center;width:44px;height:48px;}.step.svelte-15wipsl svg:where(.svelte-15wipsl) {width:30px;height:30px;filter:drop-shadow(0 0 1.5px var(--ink)) drop-shadow(0 0 1.5px var(--ink));}.step.svelte-15wipsl:hover:not(:disabled) svg:where(.svelte-15wipsl) {scale:1.15;}.step.svelte-15wipsl:active:not(:disabled) svg:where(.svelte-15wipsl) {scale:0.88;}.step.svelte-15wipsl:disabled {opacity:0.35;}.dock.svelte-15wipsl {position:absolute;left:0;right:0;pointer-events:none;}

	/* ---------- landscape: the two bottom corners, each leaning in a touch ---------- */
	@media (orientation: landscape) {.hud.svelte-15wipsl {--tile: 172px;--foot: 74px;--mw: 54px;--edgeL: max(16px, env(safe-area-inset-left, 0px));--edgeR: max(16px, env(safe-area-inset-right, 0px));
			/* how far in from each side of the screen the corners stand: against the reels' border when the game says
			   where it is (--hud-reels-l / --hud-reels-r, the border's distance from the screen's sides), never off
			   the screen. Without them, on the screen's edges */--group: calc(var(--mw) + 14px + var(--tile));--z: var(--hud-zoom, var(--hud-auto-zoom, 1));}
		/* the dock itself is only the strip under the reels: games stand their reels on its top edge */.dock.svelte-15wipsl {bottom:calc(6px + var(--hud-safe-b));height:46px;}.side.svelte-15wipsl {position:absolute;bottom:0;width:var(--group);height:calc(var(--foot) + var(--tile));}.side.svelte-15wipsl > * {position:absolute;}.left.svelte-15wipsl {left:max(var(--edgeL), calc(var(--hud-reels-l, 0px) / var(--z) - var(--group) - 16px));transform:rotate(-4deg) skewX(-1deg);}.right.svelte-15wipsl {right:max(var(--edgeR), calc(var(--hud-reels-r, 0px) / var(--z) - var(--group) - 16px));transform:rotate(4deg) skewX(-1deg);}.menu.svelte-15wipsl {left:0;top:calc(var(--tile) * 0.13);width:var(--mw);height:calc(var(--tile) * 0.72);}.left.svelte-15wipsl .tile:where(.svelte-15wipsl),
		.left.svelte-15wipsl .balance:where(.svelte-15wipsl) {right:0;}.right.svelte-15wipsl .tile:where(.svelte-15wipsl),
		.right.svelte-15wipsl .bet:where(.svelte-15wipsl) {left:0;}.tile.svelte-15wipsl {top:0;}.small.svelte-15wipsl {right:0;}.autoplay.svelte-15wipsl {top:calc(var(--tile) * 0.5 - 60px);}.turbo.svelte-15wipsl {top:calc(var(--tile) * 0.5 + 6px);}.balance.svelte-15wipsl,
		.bet.svelte-15wipsl {bottom:2px;width:var(--tile);height:62px;}
		/* the arrows stand just outside the tile's width, so the amount gets all of it */.right.svelte-15wipsl .bet:where(.svelte-15wipsl) {left:-26px;width:calc(var(--tile) + 52px);}.win.svelte-15wipsl {position:absolute;left:50%;bottom:0;transform:translateX(-50%);flex-direction:row;gap:8px;max-width:46%;height:100%;}
	}
	/* phones on their side */
	@media (max-height: 520px) and (orientation: landscape) {.hud.svelte-15wipsl {--tile: 132px;--mw: 48px;}.small.svelte-15wipsl {width:48px;height:48px;}.autoplay.svelte-15wipsl {top:calc(var(--tile) * 0.5 - 54px);}
	}

	/* ---------- upright phones and tablets: two rows under the reels, SPIN in the middle ---------- */
	@media (orientation: portrait) {.hud.svelte-15wipsl {--tile: 96px;}.frame.svelte-15wipsl {--hud-bar-h: 172px;--hud-gap: 8px;--hud-dock-w: min(600px, calc(100% - 16px));}.dock.svelte-15wipsl {bottom:calc(10px + var(--hud-safe-b));width:var(--hud-dock-w);height:172px;margin-inline:auto;display:grid;grid-template-columns:minmax(0, 1fr) var(--tile) minmax(0, 1fr);grid-template-rows:60px minmax(0, 1fr);grid-template-areas:'balance win bet'
				'bonus spin right';column-gap:8px;align-items:center;}.side.svelte-15wipsl {display:contents;}.balance.svelte-15wipsl {grid-area:balance;}.win.svelte-15wipsl {grid-area:win;}.bet.svelte-15wipsl {grid-area:bet;}.spin.svelte-15wipsl {grid-area:spin;align-self:end;}.bonus.svelte-15wipsl {--tile: 86px;grid-area:bonus;align-self:end;justify-self:center;margin-bottom:4px;}.menu.svelte-15wipsl,
		.small.svelte-15wipsl {grid-area:right;
			/* three to the right of SPIN, never touching, down to the narrowest phones */width:min(42px, calc((50cqi - 64px) / 3 - 3px));height:46px;border-radius:11px;border-width:3px;align-self:end;margin-bottom:24px;}.menu.svelte-15wipsl {justify-self:start;}.menu.svelte-15wipsl svg:where(.svelte-15wipsl) {width:24px;height:24px;}.autoplay.svelte-15wipsl {justify-self:center;}.turbo.svelte-15wipsl {justify-self:end;}.r-label.svelte-15wipsl {font-size:calc(15px * var(--gh-font-k, 1));}.r-value.svelte-15wipsl {font-size:calc(23px * var(--gh-font-k, 1));-webkit-text-stroke-width:5px;}.win.svelte-15wipsl {min-width:0;}.r-label.long.svelte-15wipsl {font-size:calc(11.5px * var(--gh-font-k, 1));}.step.svelte-15wipsl {width:28px;height:46px;}.step.svelte-15wipsl svg:where(.svelte-15wipsl) {width:24px;height:24px;}.warn.svelte-15wipsl {right:50%;translate:50% 0;}
	}
	/* upright tablets: the same two rows, larger */
	@media (orientation: portrait) and (min-width: 600px) {.hud.svelte-15wipsl {--tile: 138px;}.frame.svelte-15wipsl {--hud-bar-h: 226px;--hud-dock-w: min(860px, calc(100% - 32px));}.dock.svelte-15wipsl {height:226px;grid-template-rows:72px minmax(0, 1fr);}.bonus.svelte-15wipsl {--tile: 126px;}.menu.svelte-15wipsl,
		.small.svelte-15wipsl {width:68px;height:68px;border-radius:16px;border-width:4px;margin-bottom:34px;}.menu.svelte-15wipsl svg:where(.svelte-15wipsl) {width:36px;height:36px;}.r-label.svelte-15wipsl {font-size:calc(20px * var(--gh-font-k, 1));}.r-label.long.svelte-15wipsl {font-size:calc(18px * var(--gh-font-k, 1));}.r-value.svelte-15wipsl {font-size:calc(32px * var(--gh-font-k, 1));}
	}
	@media (prefers-reduced-motion: reduce) {.wing.svelte-15wipsl {
			animation: none;}
	}.sr.svelte-15wipsl {position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);}`
};
function Jf(i, e) {
  Rt(e, !0), Xt(i, Zf);
  const t = (T) => {
    var F = _f(), Y = K(F), me = m(Y);
    N(me, "src", kf);
    var Ce = y(me, 2);
    N(Ce, "src", yf);
    var Fe = y(Ce, 2);
    N(Fe, "src", wf);
    var He = y(Y, 2), Ie = m(He);
    R(() => H(Ie, d(W))), b(T, F);
  }, r = er(e, "theme", 3, "gremory"), a = er(e, "keyboardSpin", 3, !0), n = er(e, "initialPanel", 3, null), s = er(e, "resume", 3, null), o = er(e, "replay", 3, null), l = er(e, "message", 3, null);
  let p = Ke(!1), u = "";
  Qt(() => {
    var F;
    const T = ((F = o()) == null ? void 0 : F.phase) ?? "";
    T !== u && (u = T, $(p, ke(T === "ready" || T === "done" || T === "error")));
  });
  let c = Ke(1280), h = Ke(720);
  const v = /* @__PURE__ */ J(() => d(h) > d(c) * 1.05 ? d(c) < 600 ? 1 : Math.min(1, (d(c) - 24) / 880) : d(h) < 520 ? Math.max(0.6, Math.min(d(c) / 1150, 0.78)) : Math.max(0.5, Math.min(2.4, d(c) / 1500, d(h) / 1e3))), g = /* @__PURE__ */ J(() => Ad(r())), f = /* @__PURE__ */ J(() => e.adapter.capabilities()), x = /* @__PURE__ */ J(() => e.adapter.spinState()), A = /* @__PURE__ */ J(() => e.adapter.isIdle()), w = /* @__PURE__ */ J(() => e.adapter.autoplayRemaining()), _ = /* @__PURE__ */ J(() => d(w) !== 0);
  let k = Ke(ke(n())), S = Ke(null);
  const I = (T, F) => {
    var Y, me;
    $(S, ke((F == null ? void 0 : F.currentTarget) ?? document.activeElement)), $(k, ke(d(k) === T ? null : T)), (me = (Y = e.adapter).soundPress) == null || me.call(Y);
  }, z = () => $(k, null), C = /* @__PURE__ */ J(() => !!l() || !!o() || !!s()), M = /* @__PURE__ */ J(() => e.adapter.betOptions()), B = /* @__PURE__ */ J(() => {
    const T = e.adapter.bet(), F = d(M).findIndex((Y) => Math.abs(Y - T) < 1e-9);
    return F >= 0 ? F : d(M).findIndex((Y) => Y > T) - 1;
  }), Q = /* @__PURE__ */ J(() => d(A) && !d(_)), q = /* @__PURE__ */ J(() => e.adapter.bonuses().find((T) => T.active && T.type === "activate")), W = /* @__PURE__ */ J(() => o() ? "Replay" : d(q) ? "Turn off" : "Bonus"), X = /* @__PURE__ */ J(() => e.adapter.spinCostMultiplier()), E = /* @__PURE__ */ J(() => d(X) > 1), L = /* @__PURE__ */ J(() => {
    var T, F;
    return (F = (T = e.adapter).social) != null && F.call(T) ? "Play" : "Bet";
  }), P = /* @__PURE__ */ J(() => d(E) ? `Total ${d(L).toLowerCase()}` : d(L)), U = /* @__PURE__ */ J(() => e.adapter.bet() * d(X)), G = (T, F) => {
    var me, Ce;
    const Y = d(M)[Math.max(0, Math.min(d(M).length - 1, d(B) + T))];
    Y === void 0 || !d(Q) || T > 0 && Y * d(X) > e.adapter.balance() || (e.adapter.setBet(Y), (Ce = (me = e.adapter).soundPress) == null || Ce.call(me), zi(F.currentTarget, 0.86), Be && Qe.fromTo(Be, { y: T > 0 ? 6 : -6, opacity: 0.4 }, {
      y: 0,
      opacity: 1,
      duration: Je(0.22),
      ease: "power2.out"
    }));
  };
  let V = 0;
  const le = /* @__PURE__ */ J(() => o() ? o().phase === "ready" ? "Start replay" : o().phase === "done" ? "Replay again" : "Replay playing" : d(x) === "stop" || d(x) === "stop_disabled" ? d(_) ? "Stop autoplay" : "Stop" : e.adapter.insufficientBalance() ? "Spin (balance too low)" : "Spin"), ue = /* @__PURE__ */ J(() => o() ? o().phase !== "ready" && o().phase !== "done" : d(x) === "spin_disabled" || d(x) === "stop_disabled"), fe = () => {
    var F;
    const T = performance.now();
    if (!(T - V < 300 || d(ue))) {
      if (V = T, Z && zi(Z, 0.9), o()) {
        $(p, !1), o().phase === "ready" ? o().start() : o().again();
        return;
      }
      d(_) ? e.adapter.stopAutoplay() : d(k) === "autoplay" ? (F = d(xe)) == null || F.start() : (d(k) === "bet" && z(), e.adapter.spin());
    }
  };
  let ve = Ke(""), ge = 0;
  Qt(() => {
    const T = e.adapter.win();
    T > ge && T > 0 && $(ve, `You won ${e.adapter.format(T)}`), ge = T;
  });
  let De = !1;
  Qt(() => {
    De && !d(_) && $(ve, "Autoplay stopped"), !De && d(_) && $(ve, ke(d(w) === 1 / 0 ? "Autoplay started" : `Autoplay started, ${d(w)} spins`)), De = d(_);
  });
  let ce = Ke(0), re;
  Qt(() => {
    const T = e.adapter.win();
    if (re == null || re.kill(), T <= 0) {
      $(ce, 0);
      return;
    }
    re = Yp(gr(() => d(ce)), T, (F) => $(ce, ke(F)), Math.min(1.4, 0.4 + T / (gr(() => e.adapter.bet()) * 20 || 1))), lt && Qe.fromTo(lt, { scale: 1.12 }, {
      scale: 1,
      duration: Je(0.5),
      ease: "back.out(2)"
    });
  });
  let ae = Ke(ke(e.adapter.balance())), ie, ne, he = Ke(void 0), se = Ke(!1);
  Qt(() => {
    const T = e.adapter.balance(), F = gr(() => d(ae));
    ie == null || ie.kill(), ne == null || ne.kill();
    const Y = T > F && gr(() => e.adapter.win()) > 0;
    if (!Y || !d(he) || !lt || An()) {
      // Zombee (Dec 24): the round's win stays in the WIN readout until the next spin (it used to drop to 0 here)
      Y && (re == null || re.kill(), $(ce, ke(gr(() => e.adapter.win())))), $(ae, ke(T)), $(se, !1);
      return;
    }
    const me = re != null && re.isActive() ? re.duration() - re.time() : 0;
    ne = Qe.delayedCall(me + Je(0.2), () => _e(F, T));
  });
  const _e = (T, F) => {
    $(se, !0), j();
    const Y = Je(Math.min(1.1, 0.55 + (F - T) / (e.adapter.bet() * 40 || 1)));
    // Zombee (Dec 24): the balance counts up, but the WIN readout keeps the round's whole win until the next spin. It
    // used to drain to 0 at the same time, stalling part-way through its own count-up and flashing sub-cent amounts.
    re != null && re.isActive() || $(ce, ke(gr(() => e.adapter.win()))), ie = Qe.to({ v: T }, {   // a count-up still running finishes on its own
      v: F,
      delay: Je(0.32),
      duration: Y,
      ease: "power2.out",
      onUpdate() {
        $(ae, ke(this.targets()[0].v));
      },
      onComplete: () => {
        $(ae, ke(F)), $(se, !1), d(he) && Qe.fromTo(d(he), { scale: 1.1 }, {
          scale: 1,
          duration: Je(0.45),
          ease: "back.out(2.2)"
        });
      }
    });
  };
  let ee = Ke(""), de = Ke("");
  const te = (T, F) => {
    const Y = F.replace(/[0-9]/g, "8");
    return Y.length > T.length ? Y : T;
  };
  Qt(() => {
    var F, Y;
    const T = ((Y = (F = e.adapter).balanceDecimals) == null ? void 0 : Y.call(F)) ?? 2;
    $(ee, ke(te(gr(() => d(ee)), e.adapter.format(Math.max(d(ae), e.adapter.balance()), T))));
  }), Qt(() => {
    $(de, ke(te(gr(() => d(de)), e.adapter.format(Math.max(d(ce), e.adapter.win())))));
  });
  const j = () => {
    if (!lt || !d(he) || !oe) return;
    const T = lt.getBoundingClientRect(), F = d(he).getBoundingClientRect(), Y = oe.getBoundingClientRect(), me = T.left + Math.min(T.width, 60) / 2 - Y.left, Ce = T.top + T.height / 2 - Y.top, Fe = F.left + Math.min(F.width, 80) / 2 - Y.left, He = F.top + F.height / 2 - Y.top;
    for (let Ie = 0; Ie < 12; Ie++) {
      const be = document.createElement("span");
      be.className = "feed-spark", be.setAttribute("aria-hidden", "true"), oe.appendChild(be);
      const We = 18 + Math.random() * 22;
      Qe.set(be, {
        x: me + (Math.random() - 0.5) * 30,
        y: Ce + (Math.random() - 0.5) * 10,
        scale: 0.6 + Math.random() * 0.6,
        opacity: 0
      }), Qe.timeline({
        delay: Je(Ie * 0.035),
        onComplete: () => be.remove()
      }).to(be, { opacity: 1, duration: Je(0.08) }).to(
        be,
        {
          x: Fe + (Math.random() - 0.5) * 16,
          duration: Je(0.42),
          ease: "power2.in"
        },
        0
      ).to(
        be,
        {
          y: Ce - We,
          duration: Je(0.18),
          ease: "power1.out"
        },
        0
      ).to(
        be,
        {
          y: He,
          duration: Je(0.24),
          ease: "power2.in"
        },
        Je(0.18)
      ).to(
        be,
        {
          opacity: 0,
          scale: 0.2,
          duration: Je(0.12)
        },
        Je(0.36)
      );
    }
  };
  let oe, xe = Ke(void 0), Z, Ae, Be, lt, Re, Ue, Pe;
  Qt(() => {
    const T = !d(A), F = e.adapter.turbo(), Y = d(_);
    if (!(!Ae || An())) {
      if (T && !Re)
        Pe == null || Pe.kill(), Pe = void 0, Qe.killTweensOf(Ae), Qe.to(Ae, {
          rotation: "-=34",
          duration: 0.13,
          ease: "power2.in"
        }), Re = Qe.to(Ae, {
          rotation: "+=360",
          duration: F ? 0.42 : 0.7,
          ease: "none",
          repeat: -1,
          paused: !0
        }), Qe.delayedCall(0.13, () => {
          Re && (Re.timeScale(0.2).play(), Qe.to(Re, {
            timeScale: 1,
            duration: 0.4,
            ease: "power2.in"
          }));
        });
      else if (!T && Re) {
        Re.kill(), Re = void 0;
        const me = Number(Qe.getProperty(Ae, "rotation")) || 0;
        Qe.to(Ae, {
          rotation: Math.ceil((me + 60) / 180) * 180,
          duration: 0.6,
          ease: "back.out(1.8)"
        }), Ue && Qe.fromTo(Ue, { scale: 0.94 }, {
          scale: 1,
          duration: 0.6,
          ease: "elastic.out(1, 0.45)",
          delay: 0.3
        });
      }
      !T && !Y && !Pe && (Pe = Qe.to(Ae, {
        keyframes: [
          {
            rotation: "+=22",
            duration: 0.18,
            ease: "power2.out"
          },
          {
            rotation: "-=22",
            duration: 0.5,
            ease: "elastic.out(1, 0.35)"
          }
        ],
        repeat: -1,
        repeatDelay: 3.6,
        delay: 2.5
      }));
    }
  });
  const rt = (T) => {
    if (!a() || !d(f).spacebar || d(k) || d(C) || T.code !== "Space" && T.code !== "Enter") return;
    const F = document.activeElement;
    F && F !== document.body && F.closest('button, input, select, textarea, a, [role="dialog"]') || (T.preventDefault(), T.repeat || fe());
  };
  In(() => {
    const T = Qe.context(
      () => {
        Qe.from(oe.querySelector(".dock"), {
          y: 40,
          opacity: 0,
          duration: Je(0.5),
          ease: "power3.out"
        });
      },
      oe
    );
    return () => {
      T.revert(), Re == null || Re.kill(), re == null || re.kill(), Pe == null || Pe.kill();
    };
  });
  var dt = Gf();
  dn("keydown", nn, rt);
  var pt = m(dt), ut = m(pt), ct = m(ut), et = y(ut, 2), ht = m(et), gt = m(ht);
  {
    var Ct = (T) => {
      var F = zf(), Y = K(F);
      {
        var me = (He) => {
          var Ie = Sf();
          Ie.__click = [Af, o], R(() => Ie.disabled = o().phase === "playing"), b(He, Ie);
        };
        D(Y, (He) => {
          o().exit && He(me);
        });
      }
      var Ce = y(Y, 2), Fe = m(Ce);
      t(Fe), b(T, F);
    }, Se = (T) => {
      var F = Ef(), Y = K(F);
      Y.__click = [Mf, I];
      var me = m(Y), Ce = m(me), Fe = y(Y, 2);
      {
        var He = (Ie) => {
          var be = Cf();
          let We;
          be.__click = [Tf, q, e, I];
          var Mt = m(be);
          t(Mt), R(() => {
            We = Ee(be, 1, "tile bonus svelte-15wipsl", null, We, { on: !!d(q) }), N(be, "aria-label", d(q) ? `Turn off ${d(q).title}` : "Bonus"), N(be, "aria-haspopup", d(q) ? void 0 : "dialog"), N(be, "aria-expanded", d(q) ? void 0 : d(k) === "bonus"), be.disabled = !d(A) || d(_);
          }), b(Ie, be);
        };
        D(Fe, (Ie) => {
          d(f).buyBonus && e.adapter.bonuses().length && Ie(He);
        });
      }
      R(() => {
        N(Y, "data-hud-keep", d(k) === "menu" ? "" : void 0), N(Y, "aria-expanded", d(k) === "menu"), N(Ce, "d", d(k) === "menu" ? "M22 22 L78 78 M78 22 L22 78" : "M14 24 H86 M14 50 H86 M14 76 H86");
      }), b(T, F);
    };
    D(gt, (T) => {
      o() ? T(Ct) : T(Se, !1);
    });
  }
  var Ze = y(gt, 2);
  {
    var Le = (T) => {
      var F = Of(), Y = y(m(F), 2), me = m(Y);
      Ur(Y, (Ce) => Dt == null ? void 0 : Dt(Ce)), R(() => H(me, o().title)), b(T, F);
    }, ft = (T) => {
      var F = Pf();
      let Y;
      var me = y(m(F), 2), Ce = m(me), Fe = m(Ce), He = m(Fe), Ie = y(Fe), be = m(Ie);
      Vt(me, (We) => $(he, We), () => d(he)), Ur(me, (We) => Dt == null ? void 0 : Dt(We)), R(
        (We, Mt) => {
          Y = Ee(F, 1, "readout balance svelte-15wipsl", null, Y, { low: We, feeding: d(se) }), H(He, d(ee)), H(be, Mt);
        },
        [
          () => e.adapter.insufficientBalance(),
          () => {
            var We, Mt;
            return e.adapter.format(d(ae), ((Mt = (We = e.adapter).balanceDecimals) == null ? void 0 : Mt.call(We)) ?? 2);
          }
        ]
      ), b(T, F);
    };
    D(Ze, (T) => {
      o() ? T(Le) : T(ft, !1);
    });
  }
  var Pt = y(Ze, 2);
  {
    var ze = (T) => {
      const F = /* @__PURE__ */ J(() => !!e.info);
      du(T, {
        get adapter() {
          return e.adapter;
        },
        get hasInfo() {
          return d(F);
        },
        onclose: z,
        get returnFocus() {
          return d(S);
        },
        onopen: (Y) => $(k, ke(Y))
      });
    };
    D(Pt, (T) => {
      d(k) === "menu" && !d(C) && T(ze);
    });
  }
  var Ye = y(ht, 2);
  let mt;
  var bt = y(m(Ye), 2), kt = m(bt), Lt = m(kt), ea = m(Lt), lr = y(Lt), yt = m(lr);
  Vt(bt, (T) => lt = T, () => lt), Ur(bt, (T) => Dt == null ? void 0 : Dt(T));
  var dr = y(Ye, 2), pe = m(dr);
  pe.__click = fe;
  var we = m(pe), at = m(we);
  let xt;
  $e(at, 20, () => [0, 180], At, (T, F) => {
    var Y = Lf();
    R(() => N(Y, "transform", `rotate(${F ?? ""} 50 50)`)), b(T, Y);
  }), Vt(at, (T) => Ae = T, () => Ae);
  var _t = y(at, 2);
  {
    var Me = (T) => {
      var F = Df(), Y = m(F);
      R(() => H(Y, d(w) === 1 / 0 ? "∞" : d(w))), b(T, F);
    };
    D(_t, (T) => {
      d(_) && T(Me);
    });
  }
  Vt(we, (T) => Ue = T, () => Ue);
  var Te = y(we, 2), Ne = m(Te), zt = y(Te, 2);
  {
    var Nt = (T) => {
      var F = Bf();
      b(T, F);
    };
    D(zt, (T) => {
      !o() && d(A) && !d(k) && e.adapter.insufficientBalance() && T(Nt);
    });
  }
  Vt(pe, (T) => Z = T, () => Z);
  var pr = y(pe, 2);
  {
    var Ir = (T) => {
      var F = Hf();
      let Y;
      F.__click = [Ff, _, e, I];
      var me = m(F), Ce = m(me);
      {
        var Fe = (Ie) => {
          var be = If();
          b(Ie, be);
        }, He = (Ie) => {
          var be = Rf();
          b(Ie, be);
        };
        D(Ce, (Ie) => {
          d(_) || d(k) === "autoplay" ? Ie(Fe) : Ie(He, !1);
        });
      }
      R(() => {
        Y = Ee(F, 1, "small autoplay svelte-15wipsl", null, Y, { running: d(_) }), N(F, "data-hud-keep", d(k) === "autoplay" ? "" : void 0), N(F, "aria-label", d(_) ? `Autoplay running, ${d(w) === 1 / 0 ? "until stopped" : `${d(w)} spins left`}. Stop autoplay` : "Autoplay settings"), N(F, "aria-haspopup", d(_) ? void 0 : "dialog"), N(F, "aria-expanded", d(_) ? void 0 : d(k) === "autoplay"), F.disabled = !d(_) && !d(A);
      }), b(T, F);
    };
    D(pr, (T) => {
      d(f).autoplay && !o() && T(Ir);
    });
  }
  var Rr = y(pr, 2);
  {
    var Hi = (T) => {
      var F = Uf();
      const Y = /* @__PURE__ */ J(() => {
        var me, Ce;
        return ((Ce = (me = e.adapter).turboLevel) == null ? void 0 : Ce.call(me)) ?? (e.adapter.turbo() ? 1 : 0);
      });
      F.__click = [Nf, e, Y], R(() => {
        N(F, "data-level", d(Y)), N(F, "aria-label", d(Y) === 2 ? "Super turbo (on)" : d(Y) === 1 ? "Turbo (on)" : "Turbo (off)"), N(F, "aria-pressed", d(Y) > 0);
      }), b(T, F);
    };
    D(Rr, (T) => {
      d(f).turbo && T(Hi);
    });
  }
  var ei = y(Rr, 2);
  {
    var pl = (T) => {
      var F = Qf();
      let Y;
      var me = m(F), Ce = m(me), Fe = m(Ce), He = y(Ce, 2), Ie = m(He);
      Ur(He, (be) => Dt == null ? void 0 : Dt(be)), R(
        (be, We) => {
          Y = Ee(F, 1, "bet svelte-15wipsl", null, Y, {
            boosted: o().spent > o().bet + 1e-9
          }), N(F, "aria-label", d(L)), H(Fe, be), H(Ie, We);
        },
        [
          () => o().spent > o().bet + 1e-9 ? `Total ${d(L).toLowerCase()}` : d(L),
          () => e.adapter.format(o().spent)
        ]
      ), b(T, F);
    }, ul = (T) => {
      var F = Wf();
      let Y;
      var me = m(F);
      me.__click = [Vf, G];
      var Ce = y(me, 2);
      Ce.__click = [qf, I];
      var Fe = m(Ce);
      let He;
      var Ie = m(Fe), be = y(Fe, 2), We = m(be);
      Vt(be, (wr) => Be = wr, () => Be), Ur(be, (wr) => Dt == null ? void 0 : Dt(wr));
      var Mt = y(Ce, 2);
      Mt.__click = [Yf, G], R(
        (wr, Ni, Ui, Qi, Hr) => {
          Y = Ee(F, 1, "bet svelte-15wipsl", null, Y, { boosted: d(E) }), N(F, "data-hud-keep", d(k) === "bet" ? "" : void 0), N(F, "aria-label", d(L)), N(me, "aria-label", `Lower ${wr ?? ""}`), me.disabled = !d(Q) || d(B) <= 0, N(Ce, "aria-label", `${d(P) ?? ""} ${Ni ?? ""}${Ui ?? ""}, choose ${wr ?? ""}`), N(Ce, "aria-expanded", d(k) === "bet"), Ce.disabled = !d(Q), He = Ee(Fe, 1, "r-label svelte-15wipsl", null, He, { long: d(E) }), H(Ie, d(P)), H(We, Qi), N(Mt, "aria-label", `Raise ${wr ?? ""}`), Mt.disabled = Hr;
        },
        [
          () => d(L).toLowerCase(),
          () => e.adapter.format(d(U)),
          () => d(E) ? ` (${e.adapter.format(e.adapter.bet())} × ${d(X)})` : "",
          () => e.adapter.format(d(U), 2),
          () => !d(Q) || d(B) >= d(M).length - 1 || (d(M)[d(B) + 1] ?? 1 / 0) * d(X) > e.adapter.balance()
        ]
      ), b(T, F);
    };
    D(ei, (T) => {
      o() ? T(pl) : T(ul, !1);
    });
  }
  var cl = y(ei, 2);
  {
    var hl = (T) => {
      var F = ye(), Y = K(F);
      {
        var me = (Fe) => {
          Vt(
            Su(Fe, {
              get adapter() {
                return e.adapter;
              },
              onclose: z,
              get returnFocus() {
                return d(S);
              }
            }),
            (He) => $(xe, ke(He)),
            () => d(xe)
          );
        }, Ce = (Fe) => {
          var He = ye(), Ie = K(He);
          {
            var be = (We) => {
              Lu(We, {
                get adapter() {
                  return e.adapter;
                },
                onclose: z,
                get returnFocus() {
                  return d(S);
                }
              });
            };
            D(
              Ie,
              (We) => {
                d(k) === "bet" && We(be);
              },
              !0
            );
          }
          b(Fe, He);
        };
        D(Y, (Fe) => {
          d(k) === "autoplay" ? Fe(me) : Fe(Ce, !1);
        });
      }
      b(T, F);
    };
    D(cl, (T) => {
      d(C) || T(hl);
    });
  }
  var fl = y(et, 2);
  {
    var vl = (T) => {
      lf(T, {
        get adapter() {
          return e.adapter;
        },
        get message() {
          return l();
        }
      });
    }, gl = (T) => {
      var F = ye(), Y = K(F);
      {
        var me = (Fe) => {
          var He = ye(), Ie = K(He);
          {
            var be = (We) => {
              xf(We, {
                get adapter() {
                  return e.adapter;
                },
                get replay() {
                  return o();
                },
                onclose: () => $(p, !1)
              });
            };
            D(Ie, (We) => {
              d(p) && We(be);
            });
          }
          b(Fe, He);
        }, Ce = (Fe) => {
          var He = ye(), Ie = K(He);
          {
            var be = (Mt) => {
              af(Mt, {
                get adapter() {
                  return e.adapter;
                },
                get resume() {
                  return s();
                }
              });
            }, We = (Mt) => {
              var wr = ye(), Ni = K(wr);
              {
                var Ui = (Hr) => {
                  lh(Hr, {
                    get adapter() {
                      return e.adapter;
                    },
                    get digits() {
                      return d(g).digits;
                    },
                    onclose: z,
                    get returnFocus() {
                      return d(S);
                    }
                  });
                }, Qi = (Hr) => {
                  var as = ye(), ml = K(as);
                  {
                    var bl = (Vi) => {
                      Xh(Vi, {
                        get adapter() {
                          return e.adapter;
                        },
                        get info() {
                          return e.info;
                        },
                        get at() {
                          return d(k);
                        },
                        onclose: z,
                        get returnFocus() {
                          return d(S);
                        }
                      });
                    };
                    D(
                      ml,
                      (Vi) => {
                        (d(k) === "info" && e.info || d(k) === "history") && Vi(bl);
                      },
                      !0
                    );
                  }
                  b(Hr, as);
                };
                D(
                  Ni,
                  (Hr) => {
                    d(k) === "bonus" ? Hr(Ui) : Hr(Qi, !1);
                  },
                  !0
                );
              }
              b(Mt, wr);
            };
            D(
              Ie,
              (Mt) => {
                s() ? Mt(be) : Mt(We, !1);
              },
              !0
            );
          }
          b(Fe, He);
        };
        D(
          Y,
          (Fe) => {
            o() ? Fe(me) : Fe(Ce, !1);
          },
          !0
        );
      }
      b(T, F);
    };
    D(fl, (T) => {
      l() ? T(vl) : T(gl, !1);
    });
  }
  Vt(dt, (T) => oe = T, () => oe), Ur(dt, (T, F) => tn == null ? void 0 : tn(T, F), () => {
    var T, F;
    return !!((F = (T = e.adapter).social) != null && F.call(T));
  }), R(
    (T, F, Y) => {
      N(dt, "style", T), N(dt, "data-theme", d(g).name), Ut(pt, "--hud-auto-zoom", d(v)), H(ct, d(ve)), mt = Ee(Ye, 1, "readout win svelte-15wipsl", null, mt, { "has-win": d(ce) > 0 }), H(ea, d(de)), H(yt, F), N(pe, "data-hud-keep", d(k) === "autoplay" || d(k) === "bet" ? "" : void 0), N(pe, "aria-label", d(k) === "autoplay" ? "Start autoplay" : d(le)), N(pe, "aria-keyshortcuts", a() && d(f).spacebar ? "Space" : void 0), pe.disabled = d(ue), xt = Ee(at, 0, "arrows svelte-15wipsl", null, xt, { faint: d(_) }), H(Ne, Y);
    },
    [
      () => Sd(d(g)),
      () => e.adapter.format(d(ce)),
      () => o() ? "Replay" : d(x).startsWith("stop") ? "Stop" : d(k) === "autoplay" ? "Start" : "Spin"
    ]
  ), gs("innerWidth", (T) => $(c, ke(T))), gs("innerHeight", (T) => $(h, ke(T))), b(i, dt), Ht();
}
xr(["click"]);
function jf(i, e) {
  const t = ke({
    v: e.values,
    replay: null,
    resume: null,
    message: null
  }), r = e.actions, a = () => t.v;
  let n = () => {
  };
  const o = fd(Jf, {
    target: i,
    props: {
      adapter: {
        balance: () => a().balance,
        win: () => a().win,
        bet: () => a().bet,
        betOptions: () => a().betOptions,
        // reads the values so every amount redraws when the game changes currency (it is set after the first draw)
        format: (l, p) => (a(), r.format(l, p)),
        spinState: () => a().spinState,
        isIdle: () => a().idle,
        insufficientBalance: () => a().insufficient,
        autoplayRemaining: () => a().autoRemaining,
        autoplayTotal: () => a().autoTotal,
        turbo: () => a().turbo,
        turboLevel: () => a().turboLevel,
        sound: () => a().sound,
        music: () => a().music,
        bonuses: () => a().bonuses,
        spinCostMultiplier: () => a().spinCost,
        history: () => a().history,
        replayRound: (l) => {
          var p;
          return (p = r.replayRound) == null ? void 0 : p.call(r, l);
        },
        capabilities: () => ({
          autoplay: !0,
          turbo: !0,
          buyBonus: !0,
          spacebar: !0,
          sound: !0,
          music: !0,
          history: !0,
          stopOnFeature: !0,
          ...a().capabilities || {}
        }),
        social: () => !!a().social,
        spin: () => r.spin(),
        setBet: (l) => r.setBet(l),
        startAutoplay: (l) => r.startAutoplay(l),
        stopAutoplay: () => r.stopAutoplay(),
        setTurbo: (l) => r.setTurbo(l),
        setTurboLevel: (l) => {
          var p;
          return (p = r.setTurboLevel) == null ? void 0 : p.call(r, l);
        },
        setSound: (l) => r.setSound(l),
        setMusic: (l) => r.setMusic(l),
        buyBonus: (l) => r.buyBonus(l),
        deactivateBonus: (l) => {
          var p;
          return (p = r.deactivateBonus) == null ? void 0 : p.call(r, l);
        },
        notifyFeature: () => n(),
        soundPress: () => {
          var l;
          return (l = r.soundPress) == null ? void 0 : l.call(r);
        }
      },
      info: e.info,
      theme: e.theme,
      keyboardSpin: e.keyboardSpin ?? !0,
      get replay() {
        return t.replay;
      },
      get resume() {
        return t.resume;
      },
      get message() {
        return t.message;
      }
    }
  });
  return {
    set: (l) => {
      t.v = l;
    },
    setReplay: (l) => {
      t.replay = l;
    },
    setResume: (l) => {
      t.resume = l;
    },
    setMessage: (l) => {
      t.message = l;
    },
    onFeature: (l) => {
      n = l;
    },
    destroy: () => gd(o)
  };
}
export {
  jf as mountZombeeHud
};
