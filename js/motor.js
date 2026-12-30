/* =====================================================================
   MOTOR — calcula y dibuja cada fotograma
   ---------------------------------------------------------------------
   Orden: tiempo → posiciones → cámara → luz y sombras → dibujo por capas
   (universo, galaxia, estrellas, Sistema Solar) → acabado.
   Las posiciones están en km, heliocéntricas y en doble precisión; a la
   tarjeta gráfica solo le llegan distancias relativas a la cámara.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, UA = SS.K.UA, PC = SS.K.PC, RAD = Math.PI / 180;
  const T = SS.tiempo = { d: 0, veloc: 1, pausa: false, minD: -73000, maxD: 73000 };
  const M = SS.motor = { fps: 60, listo: false, espera: false, telon: 1, filtroSol: 0, corte: null, escalaRes: 1, calidad: 2, extras: [], expo: 1 };
  let ren, camara, escena, cielo, luceros, lienzo, ctx = {}, cuadroN = 0, ultimo = 0, seg = 0, W = 1, H = 1, muestras = 4, tEsp = 0;
  const cuerpos = () => SS.cuerpos, dib = new Map(), orbitas = new Map(), anillos = new Map(), cache = { n: -1, p: new Map(), e: new Map() };
  const destinos = SS.destinos = new Map();                              // estrellas, nebulosas, galaxias… { pos, radio, … }

  /* ---- posiciones y ejes, calculados como mucho una vez por fotograma ---- */
  const fresco = () => { if (cache.n !== cuadroN) { cache.n = cuadroN; cache.p.clear(); cache.e.clear(); } };
  SS.posEn = (id, d) => {
    if (id === 'sol') return [0, 0, 0]; const c = SS.cuerpos.get(id); if (!c) { const x = destinos.get(id); return x ? (x.posEn ? x.posEn(d) : x.pos) : null; }
    if (c.cod) return V.sum(SS.posEn(c.padre, d), SS.Efem.posRel(c.cod, d)); if (c.orb) return c.paso ? posPaso(c, d) : SS.Efem.posElementos(c.orb, d); return SS.Efem.posPlaneta(id, d);
  };
  /* encuentro cercano (Apofis, 2029): tabla del JPL enlazada con las órbitas de antes y de después */
  function posPaso(c, d) {
    const T = c.paso, n = T.p.length / 3, a = T.t0, b = a + T.dt * (n - 1), en = i => V.sum(SS.Efem.posPlaneta('tierra', a + T.dt * i), T.p.slice(i * 3, i * 3 + 3)), K = SS.Efem.posElementos;
    if (d <= a) { const w = SS.suave(a - 90, a, d), k = K(c.orb, d); return w > 0 ? V.sum(k, V.esc(V.res(en(0), K(c.orb, a)), w)) : k; } if (d >= b) { const w = SS.suave(b + 40, b, d), k = K(T.orb, d); return w > 0 ? V.sum(k, V.esc(V.res(en(n - 1), K(T.orb, b)), w)) : k; }
    const x = (d - a) / T.dt, i = Math.min(n - 2, Math.floor(x)), s = x - i, P = j => { j = SS.lim(j, 0, n - 1) * 3; return [T.p[j], T.p[j + 1], T.p[j + 2]]; }, p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2); return V.sum(SS.Efem.posPlaneta('tierra', d), [0, 1, 2].map(k => .5 * (2 * p1[k] + (p2[k] - p0[k]) * s + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * s * s + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * s * s * s)));
  }
  SS.posDe = id => { fresco(); let p = cache.p.get(id); if (!p) { const c = SS.cuerpos.get(id), w = SS.YSi && SS.YSi.pos[id]; if (c && c.cod) { c._rel = SS.Efem.posRel(c.cod, T.d); p = w ? w() : V.sum(SS.posDe(c.padre), c._rel); } else p = w ? w() : SS.posEn(id, T.d); cache.p.set(id, p); } return p; };
  /* cambia la fecha y descarta las posiciones ya calculadas */
  SS.fijarFecha = d => { T.d = SS.lim(d, T.minD, T.maxD); cuadroN++; SS.avisa('tiempo'); };
  SS.radioDe = id => { const c = SS.cuerpos.get(id) || destinos.get(id); return c ? (c.r ? Math.max(...c.r) : c.radio) : 1; };
  SS.esLocal = id => { const c = SS.cuerpos.get(id); return !!c || !!(destinos.get(id) || {}).local; };
  SS.minDe = id => { const c = SS.cuerpos.get(id); if (!c) return (destinos.get(id) || {}).min || 1.2; return c.tipo === 'estrella' ? 1.12 : c.gas ? 1.05 : c.id === 'tierra' ? 1.05 : c.radio < 60 ? 1.35 : 1.035; };
  SS.distIdeal = id => { const c = SS.cuerpos.get(id); if (!c) { const x = destinos.get(id); return x ? x.vista || x.radio * 4 : 1; } const R = Math.max(...c.r); if (id === 'saturno') return R * (innerWidth > innerHeight ? 6.8 : 8.2); if (c.tipo === 'cometa') return Math.max(R * 5.4, 9); return R * (c.tipo === 'estrella' ? 4.6 : 4.1); };
  SS.centroGal = V.esc(SS.dirGal(0, 0), 8178 * PC);
  const alAzar = new Map();
  SS.ejesDe = id => {
    fresco(); let e = cache.e.get(id); if (e) return e; const c = SS.cuerpos.get(id) || destinos.get(id);
    if (!c || (!c.cod && (SS.Efem.ROT[id] || id === 'tierra')) || id === 'luna' || id === 'fobos0') e = SS.Efem.ejes(id, T.d);
    if (!e) {
      const o = c.cod && SS.Efem.lunas.get(c.cod);
      if (o && !c.P && o.tipo !== 'i') { let z = o.h; if (z[2] < 0 && c.padre !== 'pluton') z = V.esc(z, -1);   // norte según la IAU: en el sistema de Plutón manda el sentido de giro
         SS.posDe(id); let x = V.esc(c._rel, -1); x = V.uni(V.res(x, V.esc(z, V.dot(x, z)))); e = { x, y: V.cruz(z, x), z }; }
      else { let a = alAzar.get(id); if (!a) { const f = SS.azar([...id].reduce((s, ch) => s * 31 + ch.charCodeAt(0) | 0, 7)); const z = V.uni([f() - .5, f() - .5, .35 + f() * .6]); const x = V.uni(V.cruz([0, 1, .01], z)); a = { z, x, y: V.cruz(z, x) }; alAzar.set(id, a); }
        const w = ((T.d * 24 / (c.P || 24)) % 1) * Math.PI * 2, cs = Math.cos(w), sn = Math.sin(w); const x = [0, 1, 2].map(k => a.x[k] * cs + a.y[k] * sn); e = { x, y: V.cruz(a.z, x), z: a.z }; }
    }
    cache.e.set(id, e); return e;
  };

  /* ---- proyección a pantalla (para etiquetas y clics) ---- */
  SS.proyectar = (p, rel) => { const r = rel ? p : V.res(p, ctx.cam), z = V.dot(r, ctx.frente); if (z <= 0) return null; const k = 1 / (z * ctx.tan); return { x: (.5 + .5 * V.dot(r, ctx.derecha) * k * H / W) * ctx.cw, y: (.5 - .5 * V.dot(r, ctx.arriba) * k) * ctx.ch, z }; };
  SS.rayo = (x, y) => { const u = (x / ctx.cw * 2 - 1) * ctx.tan * W / H, v = (1 - y / ctx.ch * 2) * ctx.tan; return V.uni([0, 1, 2].map(k => ctx.frente[k] + ctx.derecha[k] * u + ctx.arriba[k] * v)); };
  /* ¿tapa algún cuerpo grande este punto? */
  SS.tapado = (p, menos) => { const r = V.res(p, ctx.cam), d = V.mod(r), u = V.esc(r, 1 / d); if (M.paisaje && M.paisaje.activo && M.paisaje.sobre(u) < 0) return true; for (const L of [M.visibles, M.tapan || []]) for (const b of L) { if (b.id === menos || b.rpx < 3) continue; const t = V.dot(b.rel, u); if (t <= 0 || t > d) continue; const q = V.res(b.rel, V.esc(u, t)); if (V.dot(q, q) < b.R * b.R * .97) return true; } return false; };

  /* fracción del disco `b` (radio angular ab) que queda tapada por `a` */
  function solape(as, ao, sep) { if (sep >= as + ao) return 0; if (sep <= Math.abs(ao - as)) return ao >= as ? 1 : (ao / as) ** 2; const x = (sep * sep + as * as - ao * ao) / (2 * sep), y = Math.sqrt(Math.max(0, as * as - x * x)); return SS.lim((as * as * Math.acos(SS.lim(x / as, -1, 1)) + ao * ao * Math.acos(SS.lim((sep - x) / ao, -1, 1)) - sep * y) / (Math.PI * as * as), 0, 1); }
  SS.solape = solape;
  function solVisibleDesde(p, menos) { const rs = V.esc(p, -1), ds = V.mod(rs), us = V.esc(rs, 1 / ds), as = Math.asin(Math.min(1, 695700 / ds)); let v = 1; for (const b of M.visibles) { if (b.id === menos || b.id === 'sol') continue; const r = V.res(b.pos, p), d = V.mod(r); if (d > ds) continue; const u = V.esc(r, 1 / d), sep = Math.asin(Math.min(1, V.mod(V.cruz(u, us)))); if (V.dot(u, us) <= 0) continue; v = Math.min(v, 1 - solape(as, Math.asin(Math.min(1, b.R / d)), sep)); } return v; }
  SS.solVisibleDesde = solVisibleDesde;
  /* si una luna está dentro de la sombra de su planeta, primer momento en que vuelve a darle el Sol */
  SS.finDeSombra = (id, d0 = T.d) => {
    const c = SS.cuerpos.get(id); if (!c || c.tipo !== 'luna' || id === 'luna') return d0; const q = SS.cuerpos.get(c.padre), R = Math.max(...q.r) + c.radio * .6;
    const dentro = d => { const p = SS.posEn(id, d), s = V.uni(V.esc(p, -1)), r = V.res(SS.posEn(c.padre, d), p), a = V.dot(r, s); return a > 0 && V.mod(V.res(r, V.esc(s, a))) < R; };
    if (!dentro(d0)) return d0; for (let k = 1; k < 900; k++) { const d = d0 + k / 288; if (!dentro(d)) return d + 1 / 96; } return d0;
  };

  /* cuerpos que pueden proyectar sombra sobre `b` */
  function ocultadores(b) {
    const c = b.c, fam = []; if (c.padre && c.padre !== 'sol') { fam.push(c.padre); if (c.radio > 200) for (const h of SS.cuerpos.get(c.padre).hijos) if (h !== c.id) { const x = SS.cuerpos.get(h); if (x.radio > 150) fam.push(h); } } for (const h of c.hijos) { const x = SS.cuerpos.get(h); if (x.radio > c.radio * .0012 && x.radio > 5) fam.push(h); }
    const s = V.esc(b.pos, -1), ds = V.mod(s), u = V.esc(s, 1 / ds), out = [];
    for (const h of fam) { const p = V.res(SS.posDe(h), b.pos), al = V.dot(p, u); if (al <= 0) continue; const x = SS.cuerpos.get(h), R = Math.max(...x.r), f = V.mod(V.res(p, V.esc(u, al))); if (f < b.R + R + al * 695700 / ds * 1.3) out.push({ id: h, p, r: R, k: R / V.mod(p) }); }
    out.sort((a, z) => (z.id === c.padre) - (a.id === c.padre) || z.k - a.k); return out.slice(0, 4);
  }

  function iniciar(cv) {
    lienzo = cv; ren = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'high-performance', logarithmicDepthBuffer: true, preserveDrawingBuffer: false }); ren.autoClear = false; ren.outputColorSpace = THREE.LinearSRGBColorSpace; ren.toneMapping = THREE.NoToneMapping; ren.debug.checkShaderErrors = !!SS.depurar; ren.info.autoReset = false;
    const gl = ren.getContext(), ex = gl.getExtension('WEBGL_debug_renderer_info'); M.gpu = ex ? gl.getParameter(ex.UNMASKED_RENDERER_WEBGL) : ''; const debil = /intel|uhd|iris|mali|adreno|swiftshader|basic render|llvmpipe|vega \d|radeon\(tm\) graphics|apple gpu/i.test(M.gpu), movil = matchMedia('(pointer: coarse)').matches;
    deFabrica = /swiftshader|basic render|llvmpipe/i.test(M.gpu) ? 0 : debil || movil ? 1 : 2; ponCalidad(SS.opc.calidad);
    camara = new THREE.PerspectiveCamera(42, 1, 1e-4, 1e15); camara.matrixAutoUpdate = true; escena = new THREE.Scene(); SS.Tex.iniciar(ren); SS.Post.iniciar(ren); luceros = new SS.Luceros(700); escena.add(luceros.obj); M.ren = ren; M.escena = escena; M.camara = camara; M.ctx = ctx; M.visibles = []; M.dib = dib;
    cielo = M.cielo = new SS.Cielo(); if (SS.Galaxias) { M.galaxias = new SS.Galaxias(); M.universo = new SS.Universo(M.galaxias); M.extras.push(M.universo, M.galaxias); }
    if (SS.Nebulosas) M.extras.push(M.nebulosas = new SS.Nebulosas()); if (SS.Agujero) M.extras.push(M.agujero = new SS.Agujero(escena)); if (SS.Choque) { M.extras.push(SS.Choque); destinos.set('choque', { id: 'choque', nombre: 'Encuentro con Andrómeda', tipo: 'simulacion', get pos() { return SS.Choque.pos(); }, radio: 3e4 * PC, vista: 1.2e6 * PC, min: .4 }); } if (SS.Menores) M.menores = new SS.Menores(escena, luceros); if (SS.Naves) M.naves = new SS.Naves(escena); if (SS.Penachos) M.extras.push(M.penachos = new SS.Penachos(escena)); if (SS.Sistemas) M.sistemas = new SS.Sistemas(escena, cielo); if (SS.Paisaje) M.paisaje = new SS.Paisaje(ren); return M;
  }
  function medir() { const pr = Math.min(window.devicePixelRatio || 1, 2) * M.escalaRes, w = lienzo.clientWidth || innerWidth, h = lienzo.clientHeight || innerHeight, a = Math.max(2, Math.round(w * pr)), b = Math.max(2, Math.round(h * pr)); if (a !== W || b !== H) { W = a; H = b; ren.setPixelRatio(1); ren.setSize(a, b, false); } ctx.cw = w; ctx.ch = h; ctx.ppx = pr; SS.Post.tamano(W, H, muestras); }

  function objeto(c) { let o = dib.get(c.id); if (o) return o; if (c.tipo === 'estrella') { o = new SS.Estrella(c); escena.add(o.malla, o.corona); } else { o = new SS.Planeta(c, ren); escena.add(o.malla); if (o.capa) escena.add(o.capa); if (c.anillos) { o.an = new SS.Anillos(c.anillos, c, o.u); escena.add(o.an.malla); } }
    /* se compila sin parar el dibujo; hasta que todas sus partes están listas no se enseña ninguna */
    o.listo = false; o.usado = seg; const gr = [o.malla, o.capa, o.corona, o.an && o.an.malla].filter(Boolean); gr.forEach(m => { m.visible = false; }); Promise.all(gr.map(m => ren.compileAsync(m, camara, escena))).catch(() => {}).then(() => { o.listo = true; }); dib.set(c.id, o); return o; }
  SS.objeto = id => objeto(SS.cuerpos.get(id)); M.compilar = (m, esc) => ren.compileAsync(m, camara, esc || escena).catch(() => {});
  /* compila por adelantado, de uno en uno, los mundos que probablemente se visitarán */
  M.calentar = async ids => { for (const id of ids) { if (dib.has(id)) continue; const o = SS.objeto(id); while (!o.listo) await new Promise(r => setTimeout(r, 120)); } };
  /* al salir de viaje se prepara el destino, para que esté completo al llegar */
  M.preparar = id => {
    if (!M.listo) return; const c = SS.cuerpos.get(id), d = destinos.get(id); if (c) { const o = objeto(c); o.usado = seg; if (o.preparar) o.preparar(M.calidad); } if (c || !d) return;
    if (d.tipo === 'nebulosa') M.nebulosas.preparar(id); else if (d.tipo === 'agujero') M.agujero.preparar(M.calidad); else if (/^(galaxia|cumulo|cuasar|universo)$/.test(d.tipo)) M.galaxias.preparar(M.calidad); else if (/^(estrella|sistema|exoplaneta)$/.test(d.tipo)) M.sistemas.preparar(id);
  }; SS.on('foco', id => M.preparar(id));

  /* osculadora actualizada solo cuando hace falta */
  function orbitaDe(c) {
    let o = orbitas.get(c.id); if (!o) { o = new SS.Orbita(c.color || '#889'); o.ult = NaN; escena.add(o.obj); orbitas.set(c.id, o); }
    const luna = !!c.cod, paso = luna ? c.periodo || 27.3 : 365; if (!(Math.abs(o.ult - T.d) < paso * .004)) { const h = luna ? (c.periodo || 27.3) * 2e-4 : .02, f = luna ? d => SS.Efem.posRel(c.cod, d) : d => SS.posEn(c.id, d), a = f(T.d - h), b = f(T.d + h), r = f(T.d), v = V.esc(V.res(b, a), 1 / (2 * h)); const n = luna ? 2 * Math.PI / c.periodo : 0, gm = luna ? n * n * c.a ** 3 : SS.Efem.GM_SOL * 86400 ** 2; o.fijar(r, v, luna && c.cod === 301 ? 403503.2 * 86400 ** 2 : gm); o.ult = T.d; } return o;
  }

  function corte(o, id) { if (!o.u.uAbre) return; const on = M.corte === id; if (o.cor && o.cor.userData.u !== o.u) { escena.remove(o.cor); o.cor.material.dispose(); o.cor = null; }
    if (on && !o.cor) { const m = o.cor = SS.mallaCorte(o.u); escena.add(m); ren.compileAsync(m, camara, escena).finally(() => { m.userData.listo = true; }); } const ve = on && o.cor.userData.listo; o.u.uAbre.value = ve ? 1 : 0; if (o.cor) o.cor.visible = !!ve && o.listo; if (!on) return; const e = SS.ejesDe(id), B = M.corteBase; o.u.uCorte.value.set(V.dot(B.x, e.x), V.dot(B.x, e.y), V.dot(B.x, e.z), V.dot(B.y, e.x), V.dot(B.y, e.y), V.dot(B.y, e.z), V.dot(B.z, e.x), V.dot(B.z, e.y), V.dot(B.z, e.z)); }
  function cuadro(ahora) {
    if (!M.listo) return; const dt = Math.min(.1, Math.max(.0005, (ahora - ultimo) / 1000)); ultimo = ahora; cuadroN++; seg += dt; if (!M.congelado) paso(dt); }
  function paso(dt) {
    ren.info.reset(); medir(); if (!T.pausa && !M.espera) { T.d = SS.lim(T.d + T.veloc * dt / 86400, T.minD, T.maxD); if (T.d === T.minD || T.d === T.maxD) { T.pausa = true; SS.avisa('tiempo'); } }
    if (SS.recorridoPaso) SS.recorridoPaso(dt); const q = SS.Cam.actualizar(dt), C = SS.Cam.cam; camara.quaternion.copy(q); camara.position.set(0, 0, 0); camara.fov = C.fov; camara.aspect = W / H; camara.updateProjectionMatrix(); camara.updateMatrixWorld(true);
    const tan = Math.tan(C.fov * RAD / 2); Object.assign(ctx, { cam: C.pos, frente: C.frente, derecha: C.derecha, arriba: C.arriba, tan, pix: 2 * tan / H, dt, seg, dias: T.d, veloc: T.pausa ? 0 : T.veloc, calidad: M.calidad, filtroSol: M.filtroSol, dist: C.dist, foco: C.foco, alto: H });
    { const n = destinos.get(C.foco); ctx.cercaNave = n && n.tipo === 'sonda' ? SS.suave(3e3, 30, C.dist) : 0; } ctx.fecha = SS.Efem.aFecha(T.d); const dSol = V.mod(C.pos), foco = SS.cuerpos.get(C.foco);
    ctx.telescopio = C.obs && C.foco !== 'sol' ? SS.lim(1.5 * Math.log2(40 / C.fov), 0, 4.2) : 0;   // al ampliar desde un sitio fijo se ven astros más débiles
    SS.Tex.actualizar(M.fps > 45 ? 7 : 4);

    /* ---- exposición: como una cámara que mide la luz del cuerpo enfocado ---- */
    let dF = foco && foco.id !== 'sol' ? V.mod(SS.posDe(foco.id)) : UA; if (foco && foco.id === 'sol') dF = SS.lim(dSol, .3 * UA, 40 * UA); const nave = !foco && destinos.get(C.foco), esNave = nave && nave.tipo === 'sonda'; if (esNave) dF = V.mod(SS.posDe(C.foco)); const sup = foco && dib.get(foco.id) && dib.get(foco.id).modoSup && foco.sup && foco.sup.alb, alb = foco && foco.id !== 'sol' ? (foco.expAlb || (sup ? foco.sup.alb : foco.id === 'tierra' ? .50 : foco.alb)) : esNave && M.naves && M.naves.mundo && M.naves.mundo.c !== 'sol' ? Math.max(.4, ((c => c.expAlb || c.alb || .4)(SS.cuerpos.get(M.naves.mundo.c)))) : .4;
    const ob = C.obs && C.obs.suelo ? SS.cuerpos.get(C.obs.lugar) : null; let expoS = 0; if (ob) { const po = SS.posDe(ob.id), h = V.dot(V.uni(V.res(C.pos, po)), V.uni(V.esc(po, -1))); ctx.solAlt = h; expoS = .95 / Math.pow(SS.lim(ob.id === 'tierra' ? .5 : ob.expAlb || ob.alb, .035, 1), .54) * (V.mod(po) / UA) ** 2; expoS *= (ob.atm && C.obs.sigue !== 'sol' ? 1 + (C.obs.ysi ? 1.5 : 9) * SS.suave(.02, -.17, h) : ob.id === 'marte' ? (M.paisaje && M.paisaje.conPolvo ? .85 : .16) : 1) * (M.paisaje ? M.paisaje.ajuste(h, expoS / (V.mod(po) / UA) ** 2, C.obs.sigue) : 1); }
    /* eclipse de Luna: dentro de la sombra solo queda luz roja, unas diez mil veces más débil; la cámara abre el diafragma */
    let eclip = 1; if (foco && foco.id === 'luna') { const p = SS.posDe('luna'), r = V.res(SS.posDe('tierra'), p), sep = Math.acos(SS.lim(V.dot(V.uni(r), V.uni(V.esc(p, -1))), -1, 1)) / RAD; eclip = SS.mez(1, 15, SS.suave(.88, .5, sep)); }
    if (foco && !ob && foco.id !== 'sol') { const R = SS.radioDe(foco.id), c = SS.suave(2.1, 1.25, C.dist / R); if (c > 0) { const p = SS.posDe(foco.id), h = V.dot(V.uni(V.res(C.pos, p)), V.uni(V.esc(p, -1))); eclip *= SS.mez(1, 1 / Math.pow(SS.lim(h + .06, .10, 1), .62), c * SS.suave(-.12, .02, h)); } }
    const exo = expoS ? expoS / 1 : foco || esNave || !M.sistemas ? null : M.sistemas.exposicion(ctx), obj = SS.opc.brillo * (M.expoK || 1) * eclip * (exo || .95 / Math.pow(SS.lim(alb, .035, 1), .54) * (dF / UA) ** 2); M.expo = M.expo > 0 && !M.salto ? Math.exp(SS.mez(Math.log(M.expo), Math.log(obj), 1 - Math.exp(-dt * 2.6))) : obj; M.salto = false;

    /* ---- qué cuerpos se ven ---- */
    const vis = M.visibles = []; luceros.empezar(); M.puntosUI = []; M.tapan = [];
    const lejosSS = C.dist > 3e4 * UA && SS.esLocal(C.foco) || dSol > 4e4 * UA; const usa = new Set(), uOrb = new Set();
    const mira = (c, forzar) => {
      const pos = SS.posDe(c.id), rel = V.res(pos, C.pos), d = V.mod(rel), R = Math.max(...c.r); let es = 1; if (SS.opc.ampliar && c.tipo !== 'luna') es = Math.max(1, Math.min(4000, d / (R * (c.id === 'sol' ? 60 : 95)))); if (SS.opc.agrandar) es = SS.opc.agrandar[c.id] || es; const rpx = R * es / (d * ctx.pix), b = { id: c.id, c, pos, rel, d, R: R * es, rpx, es }; if (V.dot(rel, C.frente) + R * es * 9 < 0 && c.id !== 'sol' && !c.anillos) { b.fuera = true; if (V.dot(rel, C.frente) + R * 60 < 0) return b; } vis.push(b); return b; };
    if (!lejosSS) {
      const sol = mira(SS.cuerpos.get('sol'));
      for (const c of SS.cuerpos.values()) {
        if (c.padre !== 'sol') continue; const b = mira(c); const fam = c.hijos.length ? b.d : 0; if (c.hijos.length) { const amax = c.id === 'tierra' ? 4e5 : c.id === 'marte' ? 2.4e4 : c.id === 'pluton' ? 6.5e4 : 3e7; if (fam < amax * 55 || (foco && foco.padre === c.id)) { const cerca = fam < amax * 9; for (const h of c.hijos) { const l = SS.cuerpos.get(h); if (l.irregular && !cerca && C.foco !== h) continue; if (SS.opc.ampliar && b.es > 1.01 && l.a < b.R * 1.3) continue; mira(l); } } }
      }
    } else { const s = SS.cuerpos.get('sol'); mira(s); }
    /* ---- dibujar ---- */
    M.solVis = 1;
    for (const b of vis) {
      const c = b.c; b.dSol = V.mod(b.pos) || 1; const col = c.color; if (c.id === 'sol') continue; const mesh = b.rpx > .55 && !b.fuera || (c.anillos && b.rpx * 2.4 > 1); const L = V.esc(b.pos, -1 / b.dSol);
      if (mesh) {
        const o = objeto(c); usa.add(c.id); const ocl = b.rpx > 2.5 ? ocultadores(b) : []; let brillo = null, rojo = 0; if (c.padre !== 'sol') { const p = SS.cuerpos.get(c.padre), r = V.esc(c._rel, -1), dp = V.mod(r), up = V.esc(r, 1 / dp), sp = V.uni(V.esc(SS.posDe(c.padre), -1)), fz = (1 - V.dot(up, sp)) / 2; brillo = { d: up, i: p.alb * .67 * (p.r[0] / dp) ** 2 * fz * fz * 1.2, c: c.padre === 'tierra' ? [.75, .88, 1] : c.padre === 'marte' ? [1, .72, .5] : [1, .93, .82] }; if (c.id === 'luna' && ocl.length && ocl[0].id === 'tierra') rojo = .016; }
        if (o.listo) { o.actualizar(ctx, { pos: b.pos, ejes: SS.ejesDe(c.id), rpx: b.rpx, sol: L, dSol: b.dSol, luz: M.expo * (UA / b.dSol) ** 2, ocl, brillo, rojo, escala: b.es }); if (o.capa) o.capa.renderOrder = ob === c ? 21 : 20;   /* el aire que se respira se pinta el último, por delante de todo */
          if (o.an) { o.an.malla.visible = !SS.opc.ampliar || b.es === 1; o.an.actualizar(T.d); } } else { o.malla.visible = false; o.espera = true; }
        corte(o, c.id); o.usado = seg;
      }
      if (b.rpx < 2.2 && !b.fuera) { const us = V.dot(V.uni(V.esc(b.rel, -1)), L), fase = Math.max(.004, ((1 + us) / 2) ** 1.6), fl = c.alb * fase * (b.R / b.d) ** 2 / (b.dSol / UA) ** 2; let m = -26.74 - 2.5 * Math.log10(Math.max(fl, 1e-40)); if (c.tipo === 'cometa' || c.tipo === 'interestelar') m -= 9 * SS.suave(4, .8, b.dSol / UA); const cap = 3.1 - 2.5 * Math.log10(SS.mez(34, 1.2, SS.suave(.12, 1.1, b.rpx))); b.mag = m; luceros.poner(b.rel, Math.max(m - ctx.telescopio, cap), c.lin || (c.lin = new THREE.Color(col).convertSRGBToLinear().toArray().map((x, i, a) => Math.pow(x / Math.max(...a), .8)))); }
      /* de noche, la Luna deslumbra a simple vista: un resplandor que se retira al acercar el zum */
      if (c.tipo === 'luna' && C.obs && C.obs.suelo && !C.obs.ysi && b.rpx >= 2.2 && b.rpx < 24 && !b.fuera && b.R / b.d > .002) { const f = (1 + V.dot(V.uni(V.esc(b.rel, -1)), L)) / 2; luceros.poner(b.rel, 3.1 - 2.5 * Math.log10((6 + 230 * f * f) * c.alb / .12 * SS.suave(24, 7, b.rpx) + 1e-3), [1, .96, .88]); }
      if (b.rpx < 60) M.puntosUI.push(b);
    }
    const s = vis.find(x => x.id === 'sol'); let gla = null; if (s) {
      s.dSol = 1; const m = -26.74 + 5 * Math.log10(Math.max(s.d / UA, 1e-3)); s.mag = m; let v = 1; const us = V.esc(s.rel, 1 / s.d), as = Math.asin(Math.min(1, 695700 / s.d)); let tapa = null; for (const b of vis) { if (b.id === 'sol' || b.d > s.d || b.rpx < .5) continue; const u = V.esc(b.rel, 1 / b.d); if (V.dot(u, us) <= 0) continue; const q = 1 - solape(as, Math.asin(Math.min(1, b.R / b.d)), Math.asin(Math.min(1, V.mod(V.cruz(u, us))))); if (q < v) { v = q; tapa = b; } } M.solVis = v;
      if (s.rpx > .3) { const o = objeto(s.c); usa.add('sol'); corte(o, 'sol'); if (o.listo) o.actualizar(ctx, { pos: s.pos, ejes: SS.ejesDe('sol'), rpx: s.rpx, visible: v, atenua: M.paisaje && M.paisaje.conPolvo ? 22 : 1, act: SS.actividadSolar(2000 + T.d / 365.25) }); else o.malla.visible = o.corona.visible = false; }
      if (s.rpx < 1.6) luceros.poner(s.rel, Math.max(m, 3.1 - 2.5 * Math.log10(160)), [1, .96, .9]);
      const p = SS.proyectar(s.pos); if (p && s.rpx < 700) { const k = SS.suave(-7, -21, m) * Math.pow(v, .35) * SS.suave(170, 26, s.rpx) * (M.paisaje && M.paisaje.activo ? M.paisaje.uV.uBru.value.w > 0 ? 0 : M.paisaje.solTapado * (M.paisaje.conPolvo ? .22 : 1) : 1);
      if (tapa && v > 0 && v < .3) { const o = SS.proyectar(tapa.rel, true); if (o) { const dx = p.x - o.x, dy = p.y - o.y, n = Math.hypot(dx, dy) || 1, r = s.rpx / ctx.ppx * SS.suave(.3, 0, v) * .96; p.x += dx / n * r; p.y += dy / n * r; } }
      if (k > .002 && p.x > -ctx.cw && p.x < 2 * ctx.cw && p.y > -ctx.ch && p.y < 2 * ctx.ch) gla = { x: p.x / ctx.cw, y: 1 - p.y / ctx.ch, fuerza: k * 1.9 * (M.filtroSol && C.foco === 'sol' ? 0 : 1), tam: SS.mez(.22, 1.12, SS.suave(-16, -27, m)) + s.rpx / H * 5, color: [1, .95, .88] }; }
    }
    for (const [id, o] of dib) if (!usa.has(id)) { o.malla.visible = false; if (o.capa) o.capa.visible = false; if (o.corona) o.corona.visible = false; if (o.cor) o.cor.visible = false; if (o.an) o.an.malla.visible = false; if (seg - (o.usado || 0) > 25 && o.soltar) { o.soltar(); o.usado = seg; } }

    /* ---- órbitas ---- */
    if (!lejosSS && SS.opc.orbitas && !M.sinOrbitas && !C.obs) for (const b of vis) {
      const c = b.c; if (c.id === 'sol' || c.sinOrbita) continue; const luna = c.tipo === 'luna', a = luna ? c.a : c.orb ? Math.abs(c.orb.a) * UA : V.mod(b.pos); let al;
      if (luna) { if (!SS.opc.orbitasLunas) continue; const pp = SS.posDe(c.padre), dp = V.mod(V.res(pp, C.pos)), px = a / (dp * ctx.pix); if (c.menor && !(foco && foco.id === c.id)) { if (!SS.opc.todasLunas) continue; } al = SS.suave(14, 60, px) * SS.suave(H * 14, H * 2.2, px) * (c.menor ? .16 : c.irregular ? .28 : .5); if (foco && foco.id === c.id) al = Math.max(al, .55 * SS.suave(H * 400, H * 40, px)); if (foco && foco.tipo === 'luna' && foco.id !== c.id) al *= .55; }
      else { const px = a / (V.mod(C.pos) * ctx.pix), prin = c.tipo === 'planeta'; if (!prin && !(foco && foco.id === c.id) && c.id !== 'pluton' && c.id !== 'ceres' && !SS.opc.orbitasMenores) continue; al = SS.suave(5, 26, px) * (prin ? .62 : .34) * SS.suave(H * 900, H * 60, px); if (foco && foco.id === c.id) al = Math.max(al, .4 * SS.suave(3, 40, V.mod(b.pos) / b.d)); if (foco && foco.id !== 'sol' && C.dist < a * .02 && foco.id !== c.id) al *= .28; }
      al *= 1 - ctx.cercaNave; if (al < .005) continue; const o = orbitaDe(c); uOrb.add(c.id); o.actualizar(ctx, b.rel, luna ? c._rel : b.pos, al * (M.alfaOrb ?? 1), b.R * 1.02);
    }
    for (const [id, o] of orbitas) if (!uOrb.has(id)) o.obj.visible = false;

    ctx.atenuaCielo = SS.mez(1, .55, foco && foco.id !== 'sol' ? SS.suave(60, 700, (vis.find(x => x.id === C.foco) || { rpx: 0 }).rpx) : 0) * (s && s.rpx > 60 ? SS.mez(1, .35, SS.suave(60, 300, s.rpx) * M.solVis) : 1);
    /* dentro de una atmósfera, el cielo de día apaga las estrellas */
    let dia = 0; if (SS.opc.atmosfera !== false) for (const b of vis) { const a = b.c.atm && SS.AIRE[b.c.atm]; if (!a || b.es > 1.01) continue; const alt = b.d - b.c.radio; if (alt > a.h) continue; const sn = -V.dot(b.rel, V.esc(b.pos, -1)) / (b.d * b.dSol); dia = SS.suave(-.24, .03, sn) * Math.exp(-Math.max(0, alt) / a.HR * .7) * SS.mez(.12, 1, M.solVis) * (a.HR < 60 ? 1 : 0); } ctx.dia = dia; ctx.atenuaCielo *= (1 - dia) ** 3 * (C.obs && C.obs.suelo ? 1 / SS.mez(1, .55, 0) : 1);
    if (ob && C.obs.ysi && C.obs.ysi !== 'andromeda') ctx.atenuaCielo *= .4;   // con esa luz en el cielo se verían muchas menos estrellas
    if (ob && !ob.atm && M.paisaje && M.paisaje.activo) ctx.atenuaCielo *= SS.mez(1, C.obs.nave ? .22 : .75, SS.suave(-.01, .06, ctx.solAlt) * M.solVis);
    ctx.totalidad = ob && ctx.solAlt > -.05 ? SS.suave(.6, .02, M.solVis) : 0;
    ctx.agujero = SS.suave(3.2e10, 2.6e9, V.mod(V.res(C.pos, SS.centroGal))); cielo.actualizar(ctx); if (M.menores) { M.menores.son.actualizar(ctx, luceros); M.menores.actualizar(ctx, vis); } if (M.naves) M.naves.actualizar(ctx, luceros); if (M.sistemas) { const g = M.sistemas.actualizar(ctx, luceros); if (g) gla = g; } if (M.agujero) M.agujero.estrellas(ctx, luceros); luceros.cerrar(ctx); for (const x of M.extras) x.actualizar(ctx, vis);
    if (M.paisaje) M.paisaje.actualizar(ctx);
    /* de pie en un mundo cuyo suelo aún no está listo, la imagen espera en negro, con el reloj parado, en vez de enseñarlo a medias */
    { const f = !!(M.paisaje && M.paisaje.falta); tEsp = f ? tEsp + dt : 0; const e = f && tEsp < 12; if (e !== M.espera) { M.espera = e; document.body.classList.toggle('espera', e); } if (e) { M.telon = 0; M.salto = true; } else M.telon = Math.min(1, M.telon + dt * 1.8); SS.Post.fundido(M.telon * M.telon * (3 - 2 * M.telon)); }
    if (M.sinDibujar) return;
    ren.setRenderTarget(SS.Post.escena); ren.setClearColor(0, 1); ren.clear(true, true, false); for (const x of M.extras) if (x.fondo && x.visible !== false) ren.render(x.fondo, camara); ren.render(cielo.escena, camara); ren.clearDepth(); ren.render(escena, camara); if (M.paisaje) M.paisaje.dibujar(); SS.Post.revelar(gla, seg);
    SS.avisa('cuadro', dt); medirFps(dt);
  }
  /* Calidad: detalle de los mapas y del terreno, y resolución con la que se dibuja. «Máxima» dibuja más grande que la pantalla y luego reduce,
     como quien hace una foto enorme y la imprime pequeña: los bordes finos salen limpios. */
  let deFabrica = 2; const NIVEL = { baja: 0, media: 1, alta: 2, maxima: 2 };
  function ponCalidad(c) { const p = Math.min(window.devicePixelRatio || 1, 2); M.auto = !(c in NIVEL); M.calidad = NIVEL[c] ?? deFabrica; M.escalaRes = c === 'maxima' ? Math.min(2, p * 1.5) / p : [.65, .85, 1][M.calidad]; muestras = [0, 2, 4][M.calidad]; }
  /* Ajuste automático: si va lento, dibuja con menos resolución. Si al bajarla no va más rápido es que el límite está en otro sitio
     (un navegador que ahorra batería a 30 imágenes por segundo, por ejemplo): entonces se devuelve la nitidez y no se insiste. */
  let acu = 0, nf = 0, esp = 0, ensayo = null, techo = 0;
  function medirFps(dt) {
    acu += dt; nf++; if (acu < 1) return; M.fps = nf / acu; acu = nf = 0;
    if (!M.auto) { ensayo = null; techo = esp = 0; return; }
    if (document.hidden || SS.Tex.ocupado() || seg < 6) return;
    if (ensayo) {
      if (++ensayo.n < 2) return; ensayo.s += M.fps; if (ensayo.n < 4) return;
      if (ensayo.s / 3 < ensayo.fps * 1.06) { M.escalaRes = ensayo.esc; muestras = ensayo.m; techo = ensayo.fps; }
      ensayo = null; esp = 0; return;
    }
    if (M.fps >= 38) { esp = Math.max(0, esp - 1); techo = 0; } else if (!techo || M.fps < techo * .8) esp++;
    if (esp >= 3 && M.escalaRes > .5) { ensayo = { esc: M.escalaRes, m: muestras, fps: M.fps, n: 0, s: 0 }; M.escalaRes = Math.max(.5, M.escalaRes * .84); if (M.escalaRes < .75 && muestras > 2) muestras = 2; }
  }
  M.iniciar = iniciar; M.cuadro = cuadro; M.paso = paso; M.reloj = () => seg; M.arrancar = () => { M.listo = true; ultimo = performance.now(); const f = t => { requestAnimationFrame(f); cuadro(t); }; requestAnimationFrame(f); }; M.nuevoCuadro = () => { cuadroN++; };
  M.calidadA = c => { SS.opc.calidad = c; ponCalidad(c); SS.guardar(); };
  SS.Cam.alinear(id => SS.cuerpos.has(id) ? SS.ejesDe(id) : M.naves ? M.naves.ejes(id) : null);
})(SS);
