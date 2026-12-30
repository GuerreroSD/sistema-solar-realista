/* =====================================================================
   ETIQUETAS — nombres sobre el espacio y qué hay bajo el puntero
   ---------------------------------------------------------------------
   Varias veces por segundo se reúnen todos los candidatos visibles, se
   ordenan por importancia y se colocan sin que se pisen. Las elegidas
   se mueven en todos los fotogramas junto con su astro.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, M = SS.motor, { UA, AL, PC } = SS.K, KPC = PC * 1e3, MPC = PC * 1e6, RAD = Math.PI / 180;
  const caja = document.getElementById('etiquetas'), vivas = new Map(), libres = [], pincel = document.createElement('canvas').getContext('2d'), anchos = new Map();
  let espera = 0, lista = [];
  const medir = (t, f) => { const k = f + t; let a = anchos.get(k); if (!a) { pincel.font = f; a = pincel.measureText(t).width; anchos.set(k, a); } return a; };
  const enPantalla = (q, m = 0) => q && q.x > -m && q.x < M.ctx.cw + m && q.y > -m && q.y < M.ctx.ch + m;

  /* brazos de la Vía Láctea: Reid et al. 2019. [nombre, ángulo galactocéntrico desde el Sol hacia l = 90°, radio kpc] */
  const BRAZOS = [['Brazo de Perseo', 40, 9.3], ['Brazo de Orión (el nuestro)', 9, 8.26], ['Brazo de Sagitario-Carina', -38, 7.1], ['Brazo de Escudo-Centauro', -62, 5.9], ['Brazo de Norma', 62, 3.9], ['Brazo exterior', 58, 12.4]].map(([t, b, r]) => ({ t, p: V.sum(SS.centroGal, SS.deGalactica([-r * KPC * Math.cos(b * RAD), r * KPC * Math.sin(b * RAD), 0])) }));

  function reunir() {
    const c = [], ctx = M.ctx, C = SS.Cam.cam, foco = C.foco, F = SS.cuerpos.get(foco), O = SS.opc, dSol = V.mod(C.pos), obs = C.obs, alt = ctx.ch, pon = (id, t, pos, pr, cls, o) => { const q = SS.proyectar(V.res(pos(), C.pos), true); if (enPantalla(q, 4)) c.push(Object.assign({ id, t, pos, pr, cls, x: q.x, y: q.y }, o)); };
    const cenit = obs && obs.suelo ? obs.base().z : null, hundido = (u, m) => cenit && V.dot(u, cenit) < m; /* de pie en el suelo: lo que queda bajo el horizonte no lleva nombre */
    const dF = SS.destinos.get(foco), fCons = dF && dF.tipo === 'constelacion' ? dF.cid : null; if (!O.etiquetas && !obs) return c; const bf = M.visibles.find(b => b.id === foco), grande = bf ? bf.rpx : 0;
    if (SS.Choque && SS.Choque.activo) { if (!SS.Choque.cine) SS.Choque.marcas().forEach(([t, p, R], i) => pon('ch' + t, t, () => (SS.Choque.marcas()[i] || [0, p])[1], 90 - i, 'galaxia', { off: SS.lim(R * KPC / (C.dist * ctx.pix * ctx.ppx), 12, 90) })); return c; }
    if (O.etiquetas) {
      /* mundos del Sistema Solar y de otros sistemas */
      for (const b of M.puntosUI) {
        const k = b.c, q = SS.proyectar(b.rel, true); if (!enPantalla(q, 4)) continue; if (ctx.cercaNave > .5 && !/planeta|luna|estrella/.test(k.tipo) && V.mod(b.rel) > 5e6) continue; const esF = b.id === foco; if (!esF && C.obs && !C.obs.suelo && /asteroide|cometa|enano/.test(k.tipo)) continue; if (!esF && (k.tipo === 'asteroide' || k.tipo === 'enano' && k.id !== 'pluton' && k.id !== 'ceres') && C.dist < .04 * UA && !(F && F.tipo === k.tipo) && !O.orbitasMenores) continue;   // de cerca de un mundo, los astros diminutos y lejanos solo estorban
        let pr, cls = '', id = b.fijo ? null : b.id, off = Math.max(9, Math.min(b.rpx / ctx.ppx, 60) + 7);
        if (k.tipo === 'luna') { const p = SS.posDe(k.padre), r = V.res(p, C.pos), s = V.mod(V.res(b.pos, p)) / (V.mod(r) * ctx.pix * ctx.ppx); if (!esF && s < 26) continue; if (k.irregular && !esF && !O.todasLunas && !(F && F.id === k.padre && s > 60 && k.radio > 14)) continue; if (k.menor && !esF && !O.todasLunas) continue; pr = 52 + Math.log(k.radio) * 4 - (F && (F.id === k.padre || F.padre === k.padre || F.padre === k.id) ? 0 : 26); cls = k.radio < 180 ? 'menor' : 'luna'; }
        else if (k.tipo === 'planeta') pr = 104; else if (k.tipo === 'enano') pr = k.id === 'pluton' || k.id === 'ceres' ? 62 : 44; else if (k.tipo === 'cometa' || k.tipo === 'interestelar') { if (!esF && (b.mag > 7.5 || b.mag === undefined) && b.dSol > 3 * UA) continue; pr = 48 - (b.dSol > 6 * UA ? 24 : 0); cls = 'menor'; } else if (k.tipo === 'asteroide') { if (!esF && !(F && F.tipo === 'asteroide') && dSol > 12 * UA) continue; pr = 34; cls = 'menor'; } else if (k.tipo === 'exoplaneta') pr = 92; else if (k.tipo === 'estrellaS') { pr = k.nombre === 'S2' ? 70 : 40; cls = 'estrella'; } else pr = 98;
        if (obs && obs.suelo && k.tipo !== 'planeta' && k.tipo !== 'luna' && k.tipo !== 'enano' && k.tipo !== 'cometa') continue; if (obs && obs.suelo && (b.mag > 6.2 || ctx.dia > .6 && b.mag > -2)) continue;
        if (SS.tapado(b.pos || V.sum(C.pos, b.rel), b.id) || b.rpx < 3 && hundido(V.uni(b.rel), .012)) continue; const pos = b.fijo ? null : () => SS.posDe(b.id), n = b.fijo ? V.sum(C.pos, b.rel) : null; c.push({ id: 'b' + b.id, ir: id, t: k.nombre, pos: pos || (() => n), pr: esF ? 200 : pr, cls: cls + (esF ? ' foco' : ''), x: q.x, y: q.y, off });
      }
      /* cuerpos grandes en pantalla que no son el foco (por ejemplo, Júpiter detrás de Ío) */
      for (const b of M.visibles) if (b.rpx >= 60 && b.id !== foco && !(obs && obs.lugar === b.id)) { const q = SS.proyectar(b.rel, true); if (q && enPantalla(q, 0) && !SS.tapado(b.pos, b.id)) c.push({ id: 'b' + b.id, ir: b.id, t: b.c.nombre, pos: () => SS.posDe(b.id), pr: 90, cls: 'tenue', x: q.x, y: q.y, off: 0, centro: true }); }
      const sol = M.visibles.find(b => b.id === 'sol'); if (sol && sol.rpx < 60 && dSol < 1.5e4 * UA) { if (!SS.tapado([0, 0, 0], 'sol')) pon('bsol', 'Sol', () => [0, 0, 0], foco === 'sol' ? 200 : 120, '', { ir: 'sol', off: Math.max(12, sol.rpx / ctx.ppx + 8) }); }
      else if (dSol >= 1.5e4 * UA && dSol < 130 * KPC && foco !== 'sgra') pon('aqui', dSol < 60 * AL ? 'Sol' : dSol < 3e4 * AL ? 'El Sol, nuestra estrella' : 'Estás aquí: Sistema Solar', () => [0, 0, 0], 130, 'aqui', { ir: 'sol', off: 10, marca: 1 });
      /* sondas */
      for (const d of SS.destinos.values()) if (d.tipo === 'sonda' && (O.sondas || d.id === foco) && dSol < 4000 * UA) { if (ctx.dias < d.t0 || d.fin && ctx.dias > d.fin) continue; const p = SS.posDe(d.id), dN = p ? V.mod(V.res(p, C.pos)) : 0; if (!p || d.radio > 3 * dN * ctx.pix || d.cerca && dN > d.cerca) continue; pon('s' + d.id, d.nombre, () => SS.posDe(d.id), foco === d.id ? 200 : 58, 'sonda', { ir: d.id, off: 9 }); }
      /* estrellas con nombre */
      const pcS = dSol / PC, vec = !obs && !fCons && pcS > .9 && pcS < 17; if (pcS < 2500 && !(ctx.agujero > 0)) {
        const cerca = pcS < .4, lim = ctx.cercaNave > .5 ? .5 : obs && obs.suelo ? (ctx.dia > .5 ? -9 : 2.1) : cerca ? (O.constelaciones ? 2.6 : grande > 260 * ctx.ppx ? -3 : F && C.dist < 60 * UA ? .75 : 1.3) : 2.1;
        for (const x of M.cielo.nombres) { const r = V.res(V.esc(x.p, PC), C.pos), d = V.mod(r) / PC, m = x.M + 5 * Math.log10(Math.max(d, 1e-9)) - 5, id = 'e' + x.i, esF = id === foco, enC = fCons && x.con === fCons, dS = vec ? V.mod(x.p) : 99, vz = dS < 6.3; if (m > (enC ? 5.2 : lim) && !(d < 2.6 && !cerca) && !vz && !esF) continue; if (M.sistemas && M.sistemas.h && M.sistemas.h.id === id) continue; const q = SS.proyectar(r, true); if (!enPantalla(q) || hundido(V.uni(r), .022)) continue; if (SS.tapado(V.sum(C.pos, r), null)) continue; if (esF && SS.radioDe(id) / (d * PC * ctx.pix) > 60) continue; c.push({ id, ir: id, t: vz && !esF ? `${x.nombre}, ${SS.num(dS * 3.26156, 1)} años luz` : x.nombre, pos: () => V.esc(x.p, PC), pr: esF ? 200 : vz ? 66 - dS * 3 - x.M * .3 : 40 - m * 5 + (d < 2.6 ? 12 : 0) + (enC ? 60 : 0), cls: 'estrella' + (esF ? ' foco' : vz ? ' vecina' : ''), x: q.x, y: q.y, off: 9 }); }
      }
      /* nebulosas, galaxias, cúmulos y cuásares */
      const D = dSol / MPC, dG = V.mod(V.res(C.pos, SS.centroGal)) / KPC;
      for (const d of SS.destinos.values()) {
        const esF = d.id === foco; let pr = 0, cls = d.tipo; if (d.tipo === 'nebulosa') { if (!esF && (dSol < 60 * PC || dSol > 9 * KPC)) continue; } else if (d.tipo === 'galaxia') { if (d.id === 'vialactea' ? dG < 45 : dSol < 16 * KPC) continue; } else if (d.tipo === 'cumulo') { if (D < (d.id === 'grupolocal' ? 1.6 : 9)) continue; } else if (d.tipo === 'cuasar') { if (D < 420) continue; } else if (d.tipo === 'agujero') { if (dG > 60 || dG < 1e-6 || dSol < 300 * PC) continue; } else continue;
        const r = V.res(d.pos, C.pos), dd = V.mod(r), px = d.radio / (dd * ctx.pix * ctx.ppx), gl = d.tipo === 'galaxia' && D > .1 && D < 4 && d.mpc < 1.6; if (gl && d.id !== 'vialactea' && px < 5) cls += ' vecina'; if (d.tipo === 'galaxia') { if (px < (gl ? .12 : d.enana ? 5 : 2.4) && !esF) continue; if (px > alt * .9 && !esF) continue; pr = 46 + 9 * Math.log(Math.max(px, .4)) - (d.enana ? 12 : 0) + (d.id === 'vialactea' ? 40 : 0); if (D > 60) pr -= 20; } else if (d.tipo === 'nebulosa') { if (px < 2.5 && !esF) continue; pr = 48 + 5 * Math.log(px); } else if (d.tipo === 'cumulo') { if ((px < 7 || px > 900) && !esF) continue; pr = 50 + 7 * Math.log(px); } else if (d.tipo === 'cuasar') pr = 40; else pr = 72;
        const q = SS.proyectar(r, true); if (!enPantalla(q)) continue; if (esF && px > 40) continue; c.push({ id: 'd' + d.id, ir: d.id, t: d.id === 'sgra' ? 'Sagitario A*, el centro' : d.nombre, pos: () => SS.posDe(d.id), pr: esF ? 200 : pr, cls: cls + (esF ? ' foco' : ''), x: q.x, y: q.y, off: d.tipo === 'cumulo' ? 0 : Math.min(26, 7 + px * .5), centro: d.tipo === 'cumulo' });
      }
      if (dG > 9 && dG < 95 && dSol > 6 * KPC) { const z = Math.abs(V.dot(V.uni(V.res(C.pos, SS.centroGal)), SS.deGalactica([0, 0, 1]))); if (z > .3) for (const b of BRAZOS) pon('z' + b.t, b.t, () => b.p, 44, 'brazo', { off: 0, centro: true }); }
      if (dSol > 6500 * MPC) pon('cmb', 'Radiación cósmica de fondo', () => V.esc(C.arriba, 13877 * MPC * .94), 60, 'cumulo', { off: 0, centro: true });
      /* lugares sobre la superficie */
      for (const b of M.visibles) if (b.rpx > 150 * ctx.ppx && SS.lugares[b.id] && b.es < 1.01 && !(obs && obs.suelo)) {
        const o = M.dib.get(b.id); if (b.c.nubosa && !(o && o.modoSup) || M.corte === b.id) continue; const rel = V.esc(b.rel, -1), cen = SS.proyectar(b.rel, true);
        SS.lugares[b.id].forEach((l, i) => { const m = SS.vistas.marco(b.id, l[1], l[2]).z, p = SS.vistas.punto(b.id, l[1], l[2]), r = V.res(p, C.pos); if (V.dot(m, V.uni(r)) > -.12) return; pon('l' + b.id + i, l[0], () => SS.vistas.punto(b.id, l[1], l[2]), 76 - i * .8, 'lugar', { off: 9, lugar: [b.id, i] }); });
      }
    }
    /* constelaciones y puntos cardinales */
    if (fCons) pon('c' + dF.k, dF.nombre, () => dF.pos, 150, 'cons', { off: 0, centro: true });
    else if (O.constelaciones && dSol < 60 * PC && !(ctx.dia > .5)) for (const k of M.cielo.cons) { if (hundido(k.c, .05)) continue; const d = V.esc(k.c, 1e16); pon('c' + k.k, k.es, () => V.sum(C.pos, d), 32, 'cons', { off: 0, centro: true, cons: k }); }
    if (O.etiquetas && obs && obs.nave && M.paisaje && M.paisaje.activo) M.paisaje.piezas.forEach(([t, p], i) => pon('z' + obs.nave.k + i + t, t, () => M.paisaje.dondePieza(p), 230 - i, 'pieza', { off: 10, marca: 1 }));
    if (obs && obs.suelo) { const B = obs.base(); ['Norte', 'NE', 'Este', 'SE', 'Sur', 'SO', 'Oeste', 'NO'].forEach((t, i) => { const a = i * Math.PI / 4; pon('k' + t, t, () => { const B = obs.base(); return V.sum(C.pos, V.esc(V.sum(V.esc(B.x, Math.cos(a)), V.esc(B.y, Math.sin(a))), 1e5)); }, 240 - (i % 2) * 40, 'card', { off: 0, centro: true }); }); }
    return c;
  }

  function colocar(c) {
    c.forEach(k => { if (vivas.has(k.id)) k.pr += 7; }); c.sort((a, b) => b.pr - a.pr); const cajas = SS.ui && SS.ui.zonas ? SS.ui.zonas().slice() : [], out = [], max = M.ctx.cw < 700 ? 34 : 84, sup = 54, nv = M.naves && M.naves.marca; if (nv && nv.r > 24) { const r = nv.r * .66; cajas.push([nv.x - r, nv.y - r, nv.x + r, nv.y + r]); }
    const choca = (x, y, w, h) => { for (const b of cajas) if (x < b[2] && x + w > b[0] && y < b[3] && y + h > b[1]) return true; return false; };
    for (const k of c) {
      if (out.length >= max) break; const gr = /brazo|cons/.test(k.cls), w = medir(k.t, (k.cls.includes('foco') || k.cls.includes('aqui') ? '600 ' : '500 ') + (gr ? '15px' : k.cls === 'card' ? '17px' : '13px') + ' Archivo, sans-serif') + 6, h = 18, o = k.off || 0, prev = vivas.get(k.id);
      const op = k.centro ? [[-w / 2, -9]] : [[o, -9], [-w - o, -9], [-w / 2, o - 2], [-w / 2, -o - 16]]; let s = -1; const orden = prev && !k.centro ? [prev.s, 0, 1, 2, 3] : [0, 1, 2, 3];
      for (const i of orden) { const q = op[i]; if (!q) continue; const x = k.x + q[0], y = k.y + q[1]; if (x < 4 || x + w > M.ctx.cw - 4 || y < sup && !k.cls.includes('foco') || y + h > M.ctx.ch - 6) continue; if (!choca(x, y, w, h)) { s = i; break; } } if (s < 0) continue;
      k.dx = op[s][0]; k.dy = op[s][1]; k.s = s; k.w = w; cajas.push([k.x + k.dx, k.y + k.dy, k.x + k.dx + w, k.y + k.dy + h]); out.push(k);
    }
    const quedan = new Set(out.map(k => k.id)); for (const [id, v] of vivas) if (!quedan.has(id)) { v.el.classList.remove('v'); libres.push(v.el); vivas.delete(id); }
    for (const k of out) { const v = vivas.get(k.id); if (v) { k.el = v.el; if (v.cls !== k.cls) k.el.className = 'et v ' + k.cls; if (v.t !== k.t) k.el.textContent = k.t; } else { const i = libres.findIndex(e => !e.dataset.t || performance.now() - e.dataset.t > 260), el = i >= 0 ? libres.splice(i, 1)[0] : document.createElement('span'); if (!el.parentNode) caja.appendChild(el); el.textContent = k.t; el.className = 'et ' + k.cls; k.el = el; k.nueva = true; } k.el.dataset.t = performance.now(); k.el.style.setProperty('--px', (-k.dx).toFixed(1) + 'px'); k.el.style.setProperty('--py', (-k.dy).toFixed(1) + 'px'); vivas.set(k.id, k); }
    lista = out;
  }
  /* en cada fotograma: mover ; ocho veces por segundo: volver a elegir */
  function actualizar(dt) {
    espera -= dt; if (espera <= 0) { espera = .125; colocar(reunir()); }
    for (const k of vivas.values()) { const q = SS.proyectar(V.res(k.pos(), M.ctx.cam), true); if (!q) { k.el.classList.remove('v'); continue; } k.x = q.x; k.y = q.y; k.el.style.transform = `translate3d(${(q.x + k.dx).toFixed(1)}px,${(q.y + k.dy).toFixed(1)}px,0)`; if (k.nueva) { k.nueva = false; const e = k.el; requestAnimationFrame(() => e.classList.add('v')); } else if (!k.el.classList.contains('v')) k.el.classList.add('v'); }
  }
  /* ¿qué hay en este punto? primero las etiquetas, luego los astros */
  function enPunto(x, y, rapido) {
    for (const k of lista) if (x > k.x + k.dx - 5 && x < k.x + k.dx + k.w + 3 && y > k.y + k.dy - 6 && y < k.y + k.dy + 24 && (k.ir || k.lugar || k.cons)) return k.lugar ? { lugar: k.lugar } : k.cons ? { cons: k.cons } : { id: k.ir };
    const u = SS.rayo(x, y); let m = null, best = 1e9; const px = M.ctx.pix * M.ctx.ppx;
    for (const b of M.visibles) { if (b.fuera || SS.Cam.cam.obs && SS.Cam.cam.obs.lugar === b.id) continue; const t = V.dot(b.rel, u); if (t <= 0) continue; const s = V.mod(V.res(b.rel, V.esc(u, t))) / (b.d * px), r = b.rpx / M.ctx.ppx; const tope = Math.max(r, matchMedia('(pointer: coarse)').matches ? 22 : 13); if (s > tope) continue; if (b.c.tipo === 'luna' && b.c.menor && r < 1 && !(SS.opc.todasLunas)) continue; const z = r > 13 ? b.d * 1e-12 + (s < r ? 0 : 4) : s; if (z < best) { best = z; m = b.id; } }
    if (m) return { id: m, cuerpo: true }; for (const b of M.puntosUI) { if (b.fijo || !SS.destinos.has(b.id)) continue; const t = V.dot(b.rel, u); if (t > 0 && V.mod(V.res(b.rel, V.esc(u, t))) / (b.d * px) < 14) return { id: b.id }; }
    for (const d of SS.destinos.values()) { if (!/galaxia|nebulosa|sonda/.test(d.tipo)) continue; const dS = V.mod(M.ctx.cam); if (d.tipo === 'galaxia' && dS < 16 * KPC || d.tipo === 'nebulosa' && (dS < 60 * PC || dS > 9 * KPC) || d.tipo === 'sonda' && !SS.opc.sondas || d.id === SS.Cam.cam.foco) continue; const p = SS.posDe(d.id); if (!p) continue; const r = V.res(p, M.ctx.cam), t = V.dot(r, u); if (t <= 0) continue; const D = V.mod(r), s = V.mod(V.res(r, V.esc(u, t))) / (D * px), R = d.radio / (D * px); if (R < 1.5 && d.tipo !== 'sonda' || R > M.ctx.ch) continue; if (s < Math.max(13, R * .6)) return { id: d.id }; }
    if (rapido) return null; const dS = V.mod(M.ctx.cam); if (dS < 3000 * PC && !(M.ctx.dia > .6)) { const i = M.cielo.buscar(M.ctx, x, y); if (i >= 0) return { id: SS.sis.estrella(i) }; }
    if (dS > .5 * MPC && dS < 1500 * MPC) { const g = M.universo.buscar(M.ctx, x, y); if (g) return { gal: g }; } return null;
  }
  SS.Etiquetas = { actualizar, enPunto, vaciar() { espera = 0; }, get lista() { return lista; } };
})(SS);
