/* =====================================================================
   EFEMÉRIDES — dónde está y cómo gira cada cuerpo en una fecha dada
   ---------------------------------------------------------------------
   · Planetas, Luna y Plutón: biblioteca Astronomy Engine (precisión ~1').
   · Lunas de Galileo: teoría L1.2 (también en Astronomy Engine).
   · Resto de lunas: órbitas ajustadas a JPL Horizons (1960-2092).
   · Asteroides y cometas: elementos osculadores del JPL.
   Sistema de referencia: eclíptica y equinoccio J2000, eje Z al norte
   eclíptico. Distancias en km. El tiempo es «d»: días desde J2000.0 (TT).
   ===================================================================== */
(function (SS) {
  'use strict';
  const A = Astronomy, UA = 149597870.7, RAD = Math.PI / 180, DOSPI = Math.PI * 2;
  const EPS = 23.4392911 * RAD, CE = Math.cos(EPS), SE = Math.sin(EPS);

  /* ---- utilidades de vectores ([x,y,z] en doble precisión) ---- */
  const V = {
    sum: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    res: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    esc: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cruz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    mod: a => Math.hypot(a[0], a[1], a[2]),
    uni: a => { const m = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / m, a[1] / m, a[2] / m]; },
    mez: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  };
  /* ecuatorial J2000 -> eclíptica J2000 */
  const ecl = v => [v[0], CE * v[1] + SE * v[2], -SE * v[1] + CE * v[2]];
  const polo = (ar, dec) => ecl([Math.cos(dec * RAD) * Math.cos(ar * RAD), Math.cos(dec * RAD) * Math.sin(ar * RAD), Math.sin(dec * RAD)]);

  /* ---- tiempo ---- */
  const J2000 = Date.UTC(2000, 0, 1, 12, 0, 0);
  let cacheT = { d: NaN, t: null };
  const tiempo = d => { if (cacheT.d !== d) cacheT = { d, t: A.AstroTime.FromTerrestrialTime(d) }; return cacheT.t; };
  /* fecha civil UTC <-> d (TT) */
  const deFecha = f => A.MakeTime(f).tt;
  const aFecha = d => { const t = tiempo(d); return new Date(J2000 + t.ut * 86400000); };

  /* ---- Kepler ---- */
  function kepler(M, e) {
    M = M % DOSPI; if (M > Math.PI) M -= DOSPI; if (M < -Math.PI) M += DOSPI;
    let E = e < .8 ? M : Math.PI * Math.sign(M || 1);
    for (let k = 0; k < 30; k++) { const dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= dE; if (Math.abs(dE) < 1e-12) break; }
    return E;
  }
  function keplerHip(M, e) {
    let F = Math.asinh(M / e);
    for (let k = 0; k < 60; k++) { const dF = (e * Math.sinh(F) - F - M) / (e * Math.cosh(F) - 1); F -= dF; if (Math.abs(dF) < 1e-12) break; }
    return F;
  }
  /* base orbital (P hacia el periastro, Q perpendicular en el plano) */
  function basePQ(i, om, w) {
    const ci = Math.cos(i), si = Math.sin(i), co = Math.cos(om), so = Math.sin(om), cw = Math.cos(w), sw = Math.sin(w);
    return [[cw * co - sw * so * ci, cw * so + sw * co * ci, sw * si], [-sw * co - cw * so * ci, -sw * so + cw * co * ci, cw * si]];
  }
  /* órbita heliocéntrica a partir de elementos (sirve para elipses e hipérbolas) */
  const GM_SOL = 132712440041.94;                     // km³/s²
  function posElementos(o, d) {
    /* cometas con órbitas medidas en cada visita: los planetas las cambian un poco en cada vuelta */
    if (o.ap) { const L = o.ap; let k = 0; while (k < L.length - 1 && d > L[k + 1].tp) k++; if (d < L[0].tp || k === L.length - 1) return posElementos(L[k], d); const s = (d - L[k].tp) / (L[k + 1].tp - L[k].tp), w = SS.suave(.40, .60, s); if (w <= 0) return posElementos(L[k], d); if (w >= 1) return posElementos(L[k + 1], d); const p = posElementos(L[k], d), q = posElementos(L[k + 1], d); return [0, 1, 2].map(j => p[j] + (q[j] - p[j]) * w); }
    if (!o.B) o.B = basePQ(o.i * RAD, o.om * RAD, o.w * RAD);
    const a = o.a * UA, e = o.e; let x, y;
    if (e < 1) {
      const n = o.n ? o.n * RAD : Math.sqrt(GM_SOL / (a * a * a)) * 86400;
      const E = kepler(n * (d - o.tp), e); x = a * (Math.cos(E) - e); y = a * Math.sqrt(1 - e * e) * Math.sin(E);
    } else {
      const b = Math.abs(a), n = Math.sqrt(GM_SOL / (b * b * b)) * 86400, F = keplerHip(n * (d - o.tp), e);
      x = b * (e - Math.cosh(F)); y = b * Math.sqrt(e * e - 1) * Math.sinh(F);
    }
    const P = o.B[0], Q = o.B[1]; return [P[0] * x + Q[0] * y, P[1] * x + Q[1] * y, P[2] * x + Q[2] * y];
  }

  /* ---- polos y rotación (IAU WGCCRE 2015): ar, dec, W0, W1 (°/día) ---- */
  const ROT = {
    sol: [286.13, 63.87, 84.176, 14.1844], mercurio: [281.0103, 61.4155, 329.5988, 6.1385108], venus: [272.76, 67.16, 160.2, -1.4813688],
    marte: [317.681, 52.887, 176.63, 350.89198226], jupiter: [268.057, 64.495, 284.95, 870.536], saturno: [40.589, 83.537, 38.9, 810.7939024],
    urano: [257.311, -15.175, 203.81, -501.1600928], neptuno: [299.36, 43.46, 249.978, 541.1397757], pluton: [132.993, -6.163, 302.695, 56.3625225],
    ceres: [291.418, 66.764, 170.65, 952.1532], vesta: [309.031, 42.235, 285.39, 1617.3329428], fobos: [317.68, 52.9, 35.06, 1128.844585],
    haumea: [282.6, -13.0, 0, 2207.1], makemake: [40, 60, 0, 378.6], eris: [110, 50, 0, 22.8], sedna: [60, 50, 0, 841], quaoar: [258, 54, 0, 488], gonggong: [120, 40, 0, 386],
    orcus: [90, 40, 0, 859], bennu: [85.65, -60.17, 140.7, 2011.146], eros: [11.35, 17.22, 326.07, 1639.38864745], itokawa: [90.53, -66.3, 0, 712.143], halley: [90, 60, 0, 163.6], '67p': [69.54, 64.11, 114.69, 696.543884683],
  };
  const PLANETAS = { mercurio: 'Mercury', venus: 'Venus', tierra: 'Earth', marte: 'Mars', jupiter: 'Jupiter', saturno: 'Saturn', urano: 'Uranus', neptuno: 'Neptune', pluton: 'Pluto' };

  /* eje norte de rotación (para Venus/Urano: norte según la IAU) y meridiano origen, en eclípticas */
  function ejes(id, d) {
    if (id === 'tierra' || id === 'luna') {
      const r = A.RotationAxis(id === 'tierra' ? 'Earth' : 'Moon', tiempo(d)), n = [r.north.x, r.north.y, r.north.z];
      return base(ecl(n), nodo(r.ra * 15, r.dec), r.spin);
    }
    const r = ROT[id]; if (!r) return null; const T = d / 36525; let ar = r[0], de = r[1], W = r[2] + (r[3] * d) % 360;
    if (id === 'neptuno') { const N = (357.85 + 52.316 * T) * RAD; ar += .7 * Math.sin(N); de -= .51 * Math.cos(N); W -= .48 * Math.sin(N); }
    return base(polo(ar, de), nodo(ar, de), W);
  }
  const nodo = ar => ecl([-Math.sin(ar * RAD), Math.cos(ar * RAD), 0]);          // nodo del ecuador sobre el ecuador terrestre J2000
  function base(z, n, W) { const m = V.cruz(z, n), c = Math.cos(W * RAD), s = Math.sin(W * RAD), x = [0, 1, 2].map(k => n[k] * c + m[k] * s); return { x, y: V.cruz(z, x), z }; }

  /* ---- lunas ----
     Cada fila de datos/lunas.js: [planeta, nombre, código, periodo, tipo, a, e, …]
     r = regular (plano medio + libración), i = irregular (elementos con precesión), t = sin vectores del JPL (circular aproximada).
     Los elementos se ajustaron a vectores de JPL Horizons entre 1960 y 2092, con época 2026-12-23. */
  const CENTRO = { Mars: 'marte', Jupiter: 'jupiter', Saturn: 'saturno', Uranus: 'urano', Neptune: 'neptuno', Pluto: 'pluton', Earth: 'tierra' };
  const lunas = new Map(); let epocaL = 0;
  function prepararLunas(datos) {
    epocaL = datos.epoca;
    for (const f of datos.filas) {
      const o = { planeta: CENTRO[f[0]], nombre: f[1], cod: f[2], P: f[3], tipo: f[4], a: f[5], e: f[6] }, q = f.slice(7);
      if (o.tipo === 'r') { o.h = q.slice(0, 3); o.x = q.slice(3, 6); o.y = V.cruz(o.h, o.x);[o.w, o.wp, o.l, o.n] = q.slice(6, 10); if (q.length > 10) o.lib = q.slice(10, 13); }
      else if (o.tipo === 'i') [o.i, o.om, o.op, o.w, o.wp, o.l, o.n] = q;
      else { const r = ROT[o.planeta] || [0, 90]; o.h = polo(r[0], r[1]); o.x = nodo(r[0]); o.y = V.cruz(o.h, o.x); o.w = 0; o.wp = 0; o.l = q[0]; o.n = DOSPI / o.P; }
      lunas.set(o.cod, o);
    }
  }
  function posLuna(cod, d) {
    const o = lunas.get(cod); if (!o) return null; const t = d - epocaL, w = o.w + o.wp * t; let l = o.l + o.n * t;
    if (o.lib) l += o.lib[1] * Math.sin(o.lib[0] * t) + o.lib[2] * Math.cos(o.lib[0] * t);
    const E = kepler(l - w, o.e), x = o.a * (Math.cos(E) - o.e), y = o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E);
    if (o.tipo === 'i') { const B = basePQ(o.i, o.om + o.op * t, w); return [0, 1, 2].map(k => B[0][k] * x + B[1][k] * y); }
    const c = Math.cos(w), s = Math.sin(w), u = x * c - y * s, v = x * s + y * c; return [0, 1, 2].map(k => o.x[k] * u + o.y[k] * v);
  }
  const GAL = { 501: 'io', 502: 'europa', 503: 'ganymede', 504: 'callisto' };
  let cacheJ = { d: NaN };
  function posRel(cod, d) {                       // posición de una luna respecto a su planeta
    if (cod === 301) { const v = A.GeoMoon(tiempo(d)); return V.esc(ecl([v.x, v.y, v.z]), UA); }
    if (GAL[cod]) { if (cacheJ.d !== d) cacheJ = { d, j: A.JupiterMoons(tiempo(d)) }; const v = cacheJ.j[GAL[cod]]; return V.esc(ecl([v.x, v.y, v.z]), UA); }
    return posLuna(cod, d);
  }
  /* posición heliocéntrica de los planetas */
  function posPlaneta(id, d) { const v = A.HelioVector(PLANETAS[id], tiempo(d)); return V.esc(ecl([v.x, v.y, v.z]), UA); }

  /* elementos osculadores a partir de dos posiciones muy próximas: sirven para dibujar la órbita que pasa EXACTAMENTE por el cuerpo */
  function osculadora(r, v, gm) {
    const h = V.cruz(r, v), R = V.mod(r), v2 = V.dot(v, v), a = 1 / (2 / R - v2 / gm);
    const ev = V.res(V.esc(V.cruz(v, h), 1 / gm), V.esc(r, 1 / R)), e = V.mod(ev);
    const P = e > 1e-9 ? V.esc(ev, 1 / e) : V.uni(r), Q = V.uni(V.cruz(h, P));
    return { a, e, P, Q, h: V.uni(h), E0: Math.atan2(V.dot(r, Q) / Math.sqrt(Math.max(1e-12, 1 - e * e)), V.dot(r, P) + a * e) };
  }

  SS.V3 = V;
  SS.Efem = { UA, RAD, ecl, polo, tiempo, deFecha, aFecha, kepler, basePQ, posElementos, posPlaneta, posRel, posLuna, ejes, prepararLunas, osculadora, lunas, ROT, GM_SOL, PLANETAS };
})(typeof window !== 'undefined' ? (window.SS = window.SS || {}) : (globalThis.SS = globalThis.SS || {}));
