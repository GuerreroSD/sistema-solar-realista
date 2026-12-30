/* =====================================================================
   CÁMARA — de unos metros a miles de millones de años luz
   ---------------------------------------------------------------------
   Posición en km y doble precisión, siempre alrededor de un «foco».
   Los viajes siguen la trayectoria óptima de zoom y desplazamiento de
   Van Wijk y Nuij (2003): se aleja, cruza y se acerca sin mareos.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, KPC = SS.K.PC * 1e3;
  const cam = {
    pos: [0, -3e8, 1e8], foco: 'sol', dist: 5e8, distT: 5e8, az: -1.2, azT: -1.2, el: .4, elT: .4, gy: 0, gp: 0, gyT: 0, gpT: 0, fov: 42, fovT: 42,
    frente: [0, 1, 0], derecha: [1, 0, 0], arriba: [0, 0, 1], seguir: false, vuelo: null, manual: 0,
    hx: 0, hy: 0, hxT: 0, hyT: 0, esc: 1,   // desplazamiento del centro (px) para que los paneles no tapen lo que se mira
  };
  let min = () => 1, max = 1.2e24, base = null;
  const q = new THREE.Quaternion(), mt = new THREE.Matrix4();
  /* direcciones a partir de acimut y elevación, en la base (eclíptica o ejes del cuerpo) */
  const eclip = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const marco = () => (cam.seguir && base && base(cam.foco)) || eclip;
  const dirDe = (az, el, B) => { const c = Math.cos(el), a = c * Math.cos(az), b = c * Math.sin(az), s = Math.sin(el); return [0, 1, 2].map(k => B.x[k] * a + B.y[k] * b + B.z[k] * s); };
  const angDe = (d, B) => [Math.atan2(V.dot(d, B.y), V.dot(d, B.x)), Math.asin(SS.lim(V.dot(d, B.z), -1, 1))];
  const corto = a => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };

  /* al alejarse mucho del Sol, el centro de la vista pasa poco a poco al centro de la galaxia */
  function centro(id, dist) {
    const p = SS.posDe(id); if (SS.esLocal(id) && dist > KPC) { const w = SS.suave(Math.log(1.5 * KPC), Math.log(45 * KPC), Math.log(dist)); return V.mez(p, SS.centroGal, w); } return p;
  }
  function limites(id) { const r = SS.radioDe(id); return [Math.max(r * (SS.minDe ? SS.minDe(id) : 1.06), 1e-3), max]; }

  function irA(id, o = {}) {
    const p1 = SS.posDe(id); if (!p1) return; if (cam.obs) { cam.obs = null; SS.avisa('observador', null); } const B0 = marco(), [mn] = limites(id), r = SS.radioDe(id); let w1 = Math.max(mn, o.dist || SS.distIdeal(id)); if (!o.corte && !o.exacta && w1 > r * 2.4) w1 *= cam.esc;
    const c0 = centro(cam.foco, cam.dist), u1 = V.mod(V.res(p1, c0)), w0 = cam.dist, rho = 1.35;
    cam.seguir = !!o.seguir; const B1 = (cam.seguir && base(id)) || eclip; const d0 = dirDe(cam.az, cam.el, B0); let d1;
    const des = SS.destinos.get(id); if (o.dir) d1 = V.uni(o.dir); else if (des && des.dir && o.az === undefined) d1 = V.uni(des.dir); else if (o.az !== undefined) d1 = dirDe(o.az, o.el ?? .25, B1);
    else {                                            // por defecto: vista tres cuartos con el Sol de lado, para ver el relieve
      const s = V.uni(V.res(SS.posDe(des && des.host || 'sol'), p1)), h = V.uni(V.cruz([0, 0, 1], s)); d1 = SS.esLocal(id) && id !== 'sol' ? V.uni(V.sum(V.sum(V.esc(s, .78), V.esc(h, V.dot(h, d0) < 0 ? -.62 : .62)), [0, 0, .24])) : V.uni([d0[0], d0[1], SS.lim(d0[2], .15, .6)]);
      const lb = SS.cuerpos.get(id); if (lb && lb.lobulos) { const x = SS.ejesDe(id).x; d1 = V.uni(V.res(d1, V.esc(x, V.dot(d1, x) * .82))); }   // los cuerpos de dos partes se miran de costado
    }
    let S, uu, ww; const cerca = u1 < 1e-6 * Math.max(w0, w1) || (u1 < (w0 + w1) * .02);
    if (cerca) { S = Math.abs(Math.log(w1 / w0)) / rho; uu = s => (S ? SS.suave(0, 1, s / S) : 1); ww = s => w0 * Math.exp(Math.log(w1 / w0) * (S ? s / S : 1)); }
    else {
      const b0 = (w1 * w1 - w0 * w0 + rho ** 4 * u1 * u1) / (2 * w0 * rho * rho * u1), b1 = (w1 * w1 - w0 * w0 - rho ** 4 * u1 * u1) / (2 * w1 * rho * rho * u1), r0 = -Math.asinh(b0), r1 = -Math.asinh(b1); S = (r1 - r0) / rho;
      const ch = Math.cosh(r0), sh = Math.sinh(r0); uu = s => (w0 * ch * Math.tanh(rho * s + r0) - w0 * sh) / (rho * rho * u1); ww = s => w0 * ch / Math.cosh(rho * s + r0);
    }
    const dur = SS.opc.movReducido || o.corte ? .01 : (o.dur || SS.lim(1.1 + S * .40, 1.4, 6.5)); const a0 = cam.foco;
    cam.vuelo = { t: 0, dur, S, uu, ww, d0, d1, de: a0, a: id, B1, w0, w1, gy: cam.gy, gp: cam.gp, fov0: cam.fov, fov1: o.fov || 42, fin: o.fin, sig: cam.seguir && !o.dir && o.az !== undefined ? [o.az, o.el ?? .25] : null };
    cam.foco = id; cam.fovT = o.fov || 42; if (o.corte) SS.motor.salto = true; SS.avisa('foco', id);
  }
  function terminar(v) {
    cam.vuelo = null; const B = marco(), [a, e] = angDe(v.d1, B); cam.az = cam.azT = a; cam.el = cam.elT = e; cam.dist = cam.distT = v.w1; cam.gy = cam.gp = cam.gyT = cam.gpT = 0; cam.fov = cam.fovT = v.fov1; if (v.fin) v.fin(); SS.avisa('llegada', cam.foco);
  }
  /* observador: de pie en un lugar, con su horizonte, mirando adonde quiera o siguiendo a un cuerpo.
     o: { pos(), base() → {x norte, y este, z cénit}, sigue, lugar, az, alt, fov } */
  function observar(o) { cam.vuelo = null; cam.obs = o; cam.foco = o.sigue || o.lugar; cam.seguir = false; cam.gy = cam.gp = cam.gyT = cam.gpT = 0; cam.fov = cam.fovT = o.fov || 60; cam.oaz = cam.oazT = o.az || 0; cam.oal = cam.oalT = o.alt || 0; SS.motor.salto = true; SS.avisa('foco', cam.foco); SS.avisa('observador', o); }
  const giro = (f, r, a) => { const px = 2 * Math.tan(cam.fov * Math.PI / 360) / Math.max(1, innerHeight), gy = cam.gy + Math.atan(cam.hx * px), gp = cam.gp - Math.atan(cam.hy * px); if (gy || gp) { const cy = Math.cos(gy), sy = Math.sin(gy), cp = Math.cos(gp), sp = Math.sin(gp), f1 = V.sum(V.esc(f, cy), V.esc(r, sy)); r = V.sum(V.esc(r, cy), V.esc(f, -sy)); f = V.sum(V.esc(f1, cp), V.esc(a, sp)); a = V.cruz(r, f); } cam.frente = f; cam.derecha = r; cam.arriba = a; mt.set(r[0], a[0], -f[0], 0, r[1], a[1], -f[1], 0, r[2], a[2], -f[2], 0, 0, 0, 0, 1); q.setFromRotationMatrix(mt); return q; };
  function actualizar(dt) {
    let F, dir; const v = cam.vuelo; { const k = SS.opc.movReducido ? 1 : 1 - Math.exp(-dt * 3.4); cam.hx += (cam.hxT - cam.hx) * k; cam.hy += (cam.hyT - cam.hy) * k; }
    if (cam.obs) {
      const o = cam.obs, k = 1 - Math.exp(-dt * 9), B = o.base(), P = o.pos(), Z = SS.posDe(cam.foco), r0 = V.res(P, Z); cam.pos = P; cam.centro = Z; cam.dist = cam.distT = Math.max(1e-3, V.mod(r0)); if (o.nave) { const e = SS.lim(cam.esc, 1, 1.45), g = o.escV || 1; if (e !== g) { o.escV = e; cam.fovT = Math.atan(Math.tan(cam.fovT * Math.PI / 360) * e / g) * 360 / Math.PI; } } cam.fov += (cam.fovT - cam.fov) * k; cam.oaz += (cam.oazT - cam.oaz) * k; cam.oal += (cam.oalT - cam.oal) * k;
      const [a1, e1] = angDe(V.uni(r0), marco()); cam.az = cam.azT = a1; cam.el = cam.elT = e1; let az = cam.oaz, al = cam.oal; if (o.sigue) { const [a, e] = angDe(V.uni(V.res(SS.posDe(o.sigue), P)), B); az += a; al += e; }
      al = SS.lim(al, -1.5, 1.5); cam.miraAz = az; cam.miraAlt = al; const f = dirDe(az, al, B), r = V.uni(V.cruz(f, B.z)); return giro(f, r, V.cruz(r, f));
    }
    if (v) {
      if (v.sig) v.d1 = dirDe(v.sig[0], v.sig[1], (base && base(v.a)) || eclip); v.t += dt / v.dur; const x = Math.min(1, v.t), s = x * x * x * (x * (x * 6 - 15) + 10), g = Math.min(1, Math.max(0, SS.suave(0, .85, x))); const A = centro(v.de, v.ww(0)), Z = centro(v.a, v.w1);
      const u = SS.lim(v.uu(s * v.S), 0, 1); F = u > .999999 ? Z : V.mez(A, Z, u); cam.dist = v.ww(s * v.S);
      let c = SS.lim(V.dot(v.d0, v.d1), -1, 1), om = Math.acos(c); if (om > 3.05) { const l = V.uni(V.cruz(v.d0, [.1, .2, 1])); dir = V.uni(V.sum(V.sum(V.esc(v.d0, Math.cos(g * Math.PI)), V.esc(l, Math.sin(g * Math.PI))), V.esc(v.d1, g * .02))); } else if (om < 1e-4) dir = v.d1; else { const k = 1 / Math.sin(om); dir = V.uni(V.sum(V.esc(v.d0, Math.sin((1 - g) * om) * k), V.esc(v.d1, Math.sin(g * om) * k))); }
      cam.gy = v.gy * (1 - g); cam.gp = v.gp * (1 - g); cam.fov = SS.mez(v.fov0, v.fov1, g); if (x >= 1) { terminar(v); F = centro(cam.foco, cam.dist); dir = v.d1; }
    } else {
      const k = 1 - Math.exp(-dt * 9), [mn, mx] = limites(cam.foco); cam.distT = SS.lim(cam.distT, mn, mx); cam.elT = SS.lim(cam.elT, -1.553, 1.553); cam.az += (cam.azT - cam.az) * k; cam.el += (cam.elT - cam.el) * k; cam.gy += (cam.gyT - cam.gy) * k; cam.gp += (cam.gpT - cam.gp) * k; cam.fov += (cam.fovT - cam.fov) * k;
      cam.dist = Math.exp(SS.mez(Math.log(cam.dist), Math.log(cam.distT), k)); if (!(cam.dist >= mn)) cam.dist = mn; F = centro(cam.foco, cam.dist); dir = dirDe(cam.az, cam.el, marco());
    }
    cam.pos = V.sum(F, V.esc(dir, cam.dist)); cam.centro = F;
    const up = (!v && cam.seguir) ? marco().z : [0, 0, 1]; let f = V.esc(dir, -1), r = V.cruz(f, up); if (V.mod(r) < 1e-6) r = [1, 0, 0]; r = V.uni(r); let a = V.cruz(r, f);
    return giro(f, r, a);
  }

  /* ---- ratón, dedos y teclado ---- */
  function conectar(el) {
    const p = new Map(); let modo = null, prev = null, tEmp = 0, mov = 0; const esc = () => 2 * Math.tan(cam.fov * Math.PI / 360) / el.clientHeight;
    const gana = () => { const r = SS.radioDe(cam.foco), k = SS.lim((cam.dist - r) / cam.dist, .02, 1); return SS.lim(k * 1.25, .03, 1) * Math.PI * 1.15 / el.clientHeight * (cam.fov / 42); };
    const soltarVuelo = () => { if (cam.vuelo) { const v = cam.vuelo; if (v.t > .55) { v.w1 = cam.dist; } } };
    el.addEventListener('pointerdown', e => { el.setPointerCapture(e.pointerId); p.set(e.pointerId, [e.clientX, e.clientY]); mov = 0; tEmp = performance.now(); prev = null; modo = p.size > 1 ? 'pinza' : (e.button === 2 || e.shiftKey ? 'mirar' : 'girar'); cam.manual = performance.now(); el.focus({ preventScroll: true }); });
    el.addEventListener('pointermove', e => {
      if (!p.has(e.pointerId)) return; const a = p.get(e.pointerId), dx = e.clientX - a[0], dy = e.clientY - a[1]; p.set(e.pointerId, [e.clientX, e.clientY]); mov += Math.abs(dx) + Math.abs(dy); cam.manual = performance.now(); if (cam.vuelo) return;
      if (p.size >= 2) { const [u, w] = [...p.values()], d = Math.hypot(u[0] - w[0], u[1] - w[1]), m = [(u[0] + w[0]) / 2, (u[1] + w[1]) / 2]; if (prev) { zoom(prev.d / Math.max(d, 1)); if (cam.obs) { prev = { d, m }; return; } cam.azT -= (m[0] - prev.m[0]) * gana(); cam.elT += (m[1] - prev.m[1]) * gana(); } prev = { d, m }; return; }
      if (cam.obs) { cam.oazT -= dx * esc() / Math.max(.2, Math.cos(cam.miraAlt || 0)); cam.oalT = SS.lim(cam.oalT + dy * esc(), -3, 3); } else if (modo === 'mirar') { cam.gyT -= dx * esc(); cam.gpT = SS.lim(cam.gpT + dy * esc(), -1.45, 1.45); } else { cam.azT -= dx * gana() / Math.max(.25, Math.cos(cam.elT)); cam.elT += dy * gana(); }
    });
    const fin = e => { const era = p.size; p.delete(e.pointerId); prev = null; if (e.type === 'pointerup' && era === 1 && mov < 7 && performance.now() - tEmp < 450 && e.button === 0) SS.avisa('toque', { x: e.clientX, y: e.clientY }); if (p.size === 1) modo = 'girar'; };
    el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin); el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('dblclick', e => SS.avisa('dobleToque', { x: e.clientX, y: e.clientY }));
    el.addEventListener('wheel', e => { e.preventDefault(); if (cam.vuelo) return; cam.manual = performance.now(); const k = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? 300 : 1; zoom(Math.exp(SS.lim(e.deltaY * k, -400, 400) * (e.ctrlKey ? .006 : .0016))); }, { passive: false });
  }
  function zoom(f) { if (cam.obs) { cam.fovT = SS.lim(cam.fovT * f, .15, 95); return; } const r = SS.radioDe(cam.foco) * .995, d = cam.distT, alt = Math.max(d - r, r * .004 + 1e-6), n = r + alt * f; const lejos = SS.suave(3, 30, d / r); cam.distT = SS.mez(n, d * f, lejos); const [mn, mx] = limites(cam.foco); cam.distT = SS.lim(cam.distT, mn, mx); }
  const girar = (a, b) => { if (cam.obs) { const k = cam.fov / 60; cam.oazT += a * k; cam.oalT += b * k; return; } cam.azT += a; cam.elT += b; cam.manual = performance.now(); };
  function fijarSeguir(si) { const d = dirDe(cam.az, cam.el, marco()); cam.seguir = si; const [a, e] = angDe(d, marco()); cam.az = cam.azT = a; cam.el = cam.elT = e; }
  /* coloca la cámara sin vuelo: dirección desde el centro, distancia y desvío de la mirada */
  const poner = (dir, dist, gy = 0, gp = 0) => { cam.vuelo = null; const [a, e] = angDe(dir, marco()); cam.az = cam.azT = a; cam.el = cam.elT = e; cam.dist = cam.distT = dist; cam.gy = cam.gyT = gy; cam.gp = cam.gpT = gp; };
  SS.Cam = { cam, irA, poner, observar, actualizar, conectar, zoom, girar, fijarSeguir, corto, alinear(f) { base = f; }, mirar(gy, gp) { cam.gyT = gy; cam.gpT = gp; }, hueco(x, y, ya) { cam.hxT = x; cam.hyT = y; if (ya) { cam.hx = x; cam.hy = y; } } };
})(SS);
