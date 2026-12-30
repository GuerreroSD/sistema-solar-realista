/* =====================================================================
   OTROS SISTEMAS — visitar estrellas y sus planetas
   ---------------------------------------------------------------------
   Estrellas: posición, brillo y color reales (HYG). El tamaño se calcula
   con la ley de Stefan-Boltzmann, o se usa el medido si se conoce.
   Exoplanetas: radio, masa, año y distancia del NASA Exoplanet Archive.
   Nadie ha visto su superficie: el aspecto es una recreación según su
   tamaño y temperatura, y la orientación de las órbitas es supuesta.
   Zona habitable: modelo de Kopparapu et al. (2013).
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, { UA, PC } = SS.K, RS = 695700, RT = 6378.1, M = SS.motor;
  const Q = SS.sis = { exo: null, pos: null, cat: null };
  /* se compilan sin parar el dibujo y no se enseñan hasta estar listos */
  const compilar = (o, ...m) => { o.listo = false; m.forEach(x => { x.visible = false; }); Promise.all(m.map(x => M.compilar(x))).then(() => { o.listo = true; }); };
  const hex = T => { const c = SS.colorTemp(T).map(x => Math.round(255 * Math.pow(x, 1 / 2.2))); return '#' + c.map(x => x.toString(16).padStart(2, '0')).join(''); };

  /* corrección bolométrica (Flower 1996, coeficientes de Torres 2010) */
  const pol = (c, x) => c.reduceRight((s, k) => s * x + k, 0);
  const bc = T => { const l = Math.log10(T); return l < 3.7 ? pol([-19053.7291496456, 15514.4866764412, -4212.78819301717, 381.476328422343], l) : l < 3.9 ? pol([-37051.0203809015, 38567.2629965804, -15065.1486316025, 2617.24637119416, -170.623810323864], l) : pol([-118115.450538963, 137145.973583929, -63623.3812100225, 14741.2923562646, -1705.87278406872, 78.8731721804990], l); };
  function fisica(abs, bv, nombre) {
    const f = SS.estrellasFis && SS.estrellasFis[nombre]; if (f) return { T: f[0], R: f[1], L: f[2], medida: true };
    const b = SS.lim(bv ?? .6, -.33, 1.9), T = SS.lim(4600 * (1 / (.92 * b + 1.7) + 1 / (.92 * b + .62)), 2600, 30000), L = Math.pow(10, .4 * (4.74 - abs - SS.lim(bc(T), -4, 0))); return { T, L, R: Math.sqrt(L) / (T / 5772) ** 2 };
  }
  const poner = (id, o) => { const R = o.R * RS; o = Object.assign({ id, local: true, radio: R, vista: R * 4.6, min: 1.12, color: hex(o.T || 9000), r: [R, R, R] }, o); SS.destinos.set(id, o); return o; };
  Q.fisica = fisica;

  /* ---- estrellas con nombre y cualquier otra del catálogo ---- */
  Q.preparar = cielo => { Q.cat = cielo; for (const x of cielo.nombres) { if (SS.destinos.has('e' + x.i)) continue; poner('e' + x.i, Object.assign({ nombre: x.nombre, tipo: 'estrella', pos: V.esc(x.p, PC), al: x.al, esp: x.esp, con: x.con, mag: x.mag, i: x.i }, fisica(x.M, x.bv, x.nombre))); } };
  Q.estrella = i => { const id = 'e' + i; if (SS.destinos.has(id)) return id; const c = Q.cat, p = [c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]], d = V.mod(p), abs = c.M[i], bv = (c.ci[i] - 40) / 50; poner(id, Object.assign({ nombre: 'Estrella sin nombre propio', anonima: true, tipo: 'estrella', pos: V.esc(p, PC), al: d * 3.26156, mag: abs + 5 * Math.log10(Math.max(d, 1e-6)) - 5, i }, fisica(abs, bv))); return id; };

  /* ---- sistemas con exoplanetas ---- */
  const NOM = { 'Proxima Cen': 'Próxima Centauri', "Barnard's star": 'Estrella de Barnard', 'eps Eri': 'Épsilon Eridani', 'tau Cet': 'Tau Ceti', 'eps Ind A': 'Épsilon Indi A', "Teegarden's Star": 'Estrella de Teegarden', '55 Cnc': '55 Cancri', '51 Peg': '51 Pegasi', 'ups And': 'Ípsilon Andromedae', 'bet Pic': 'Beta Pictoris', 'alf Tau': 'Aldebarán', 'alf Ari': 'Hamal', 'KOI-351': 'Kepler-90' };
  Q.nombre = n => NOM[n] || n; let pend;
  Q.cargar = () => pend = pend || SS.pedirDato('exoplanetas').then(D => { Q.exo = D.sis; Q.pos = SS.f32(D.pos); Q.nPlan = D.sis.reduce((s, x) => s + x[4].length, 0); SS.avisa('catalogo'); return Q; });
  const kopp = (T, c) => { const t = SS.lim(T, 2600, 7200) - 5780; return c[0] + c[1] * t + c[2] * t * t + c[3] * t ** 3 + c[4] * t ** 4; };
  Q.zona = (T, L) => [Math.sqrt(L / kopp(T, [1.0512, 1.3242e-4, 1.5418e-8, -7.9895e-12, -1.8328e-15])), Math.sqrt(L / kopp(T, [.3438, 5.8942e-5, 1.6558e-9, -3.0045e-12, -5.2983e-16]))];
  /* hasta unas dos veces la Tierra y a más de mil grados: el gas ligero se ha perdido y la roca está fundida */
  const lava = p => p.R < 2.1 && p.Teq > 1100, gas = p => p.R >= 1.8 && !lava(p);
  Q.clase = p => lava(p) ? 'Mundo de lava' : p.R >= 8 ? (p.Teq > 1000 ? 'Júpiter caliente' : 'Gigante gaseoso') : p.R >= 3.5 ? 'Tipo Neptuno' : p.R >= 1.8 ? 'Subneptuno' : p.R >= 1.25 ? 'Supertierra' : 'Planeta rocoso';
  /* prepara el sistema i como destino y devuelve su id */
  Q.sistema = i => {
    const id = 'x' + i; if (SS.destinos.has(id)) return id; const s = Q.exo[i], pos = V.esc([Q.pos[i * 3], Q.pos[i * 3 + 1], Q.pos[i * 3 + 2]], PC), psr = /^PSR/.test(s[0]) || (!s[2] && !s[3] && /PSR/.test(s[0])); let T = s[2] || (s[3] && s[3] < .6 ? 3300 : 5600), R = s[3] || (T < 3900 ? .4 : T < 5300 ? .75 : 1); if (psr) { T = 30000; R = 1.7e-5; }
    const L = psr ? .02 : R * R * (T / 5772) ** 4, f = SS.azar(i * 7919 + 13), n = V.uni([(f() - .5) * .5, (f() - .5) * .5, 1]), u = V.uni(V.cruz([0, 1, 0], n)), v = V.cruz(n, u), masa = psr ? 1.4 : R < .7 ? Math.max(.08, R) : Math.pow(R, .8), pl = [];
    for (const q of s[4]) {
      let [let_, Rp, m, P, a, Teq, an] = q; if (!P && a) P = 365.25 * Math.sqrt(a ** 3 / masa); if (!a && P) a = Math.cbrt(masa * (P / 365.25) ** 2); if (!a) continue; if (!Rp) Rp = m > 100 ? 12 : m > 10 ? 4.2 : m > 0 ? Math.pow(m, .28) : 2; if (!Teq) Teq = 278.5 * Math.pow(L, .25) / Math.sqrt(a);
      const k = pl.length, fi = f() * 2 * Math.PI, pid = id + 'p' + k, al = a * UA, rel = d => { const w = fi + 2 * Math.PI * ((d / P) % 1), c = Math.cos(w) * al, z = Math.sin(w) * al; return [0, 1, 2].map(j => u[j] * c + v[j] * z); }, letra = String(let_).trim().split(' ').pop(), rk = Rp * RT;
      const p = { id: pid, k, host: id, letra, nombre: Q.nombre(s[0]) + ' ' + letra, R: Rp, m, P, a, Teq, an, rel }; pl.push(p);
      SS.destinos.set(pid, { id: pid, tipo: 'exoplaneta', nombre: p.nombre, local: true, host: id, p, pos: V.sum(pos, rel(0)), posEn: d => V.sum(pos, rel(d)), radio: rk, r: [rk, rk, rk], vista: rk * 4.2, min: 1.05, color: colorExo(p), P: Math.max(8, P < 40 ? P * 24 : 20) });
    }
    const amax = Math.max(...pl.map(p => p.a)), or = pl.map(p => p.a).sort((x, y) => x - y), ref = or[Math.min(or.length - 1, Math.floor(or.length * .6))];
    poner(id, { nombre: Q.nombre(s[0]), clave: s[0], tipo: 'sistema', pos, T, R, L, al: s[1] * 3.26156, pl, n, u, v, psr, amax, vista: Math.max(Math.min(amax, ref * 6) * UA * 3.1, R * RS * 5), min: psr ? 3 : 1.12 }); return id;
  };
  /* sistema que corresponde a una estrella del cielo, si tiene planetas conocidos */
  Q.deEstrella = id => { const e = SS.destinos.get(id); if (!e || !Q.exo) return null; if (e.sis !== undefined) return e.sis; const p = V.esc(e.pos, 1 / PC), d = V.mod(p), u = V.uni(p); let r = null; for (let i = 0; i < Q.exo.length; i++) { const q = [Q.pos[i * 3], Q.pos[i * 3 + 1], Q.pos[i * 3 + 2]], dq = V.mod(q); if (Math.abs(dq - d) < d * .06 + .02 && V.dot(q, u) / dq > .9999985) { r = i; break; } } return e.sis = r; };
  function colorExo(p) { return /^HD 189733/.test(p.nombre) ? '#5b86ee' : p.R >= 8 ? (p.Teq < 180 ? '#e6cdac' : p.Teq < 350 ? '#eef1f2' : p.Teq < 900 ? '#8fb2e6' : p.Teq < 1500 ? '#b08a72' : '#ff9f6a') : gas(p) ? (p.Teq < 700 ? '#a9d3ea' : '#e2c3a0') : p.Teq > 900 ? '#ff8a58' : p.Teq > 330 ? '#cfa987' : p.Teq > 200 ? '#9fc3d8' : '#dde6ee'; }

  function defExo(D) {
    const p = D.p, h = SS.azar(p.k * 31 + D.host.length * 77 + Math.round(p.P * 10))() * 90, o = { id: D.id, nombre: D.nombre, tipo: 'exoplaneta', r: D.r, radio: D.radio, alb: .3, color: D.color, exo: { t: [1, 1, 1], e: [0, 0, 0, 0] } }, T = p.Teq;
    if (gas(p)) {
      if (p.R >= 7) { o.tex = { mapa: 'jupiter' }; o.gas = [1, .6]; o.alb = .4; o.exo.t = T < 180 ? [1, 1, 1] : T < 350 ? [.98, 1.06, 1.14] : T < 900 ? [.30, .50, 1.0] : T < 1500 ? [.62, .44, .34] : [.80, .50, .36]; }
      else if (p.R >= 3.5) { o.tex = { mapa: 'neptuno' }; o.gas = [4, .25]; o.alb = .4; o.exo.t = T < 300 ? [1, 1, 1] : T < 800 ? [1.15, 1.05, .95] : [1.6, .95, .62]; } else { o.tex = { mapa: 'urano' }; o.gas = [3, 0]; o.alb = .4; o.exo.t = T < 330 ? [.86, .98, 1.12] : T < 800 ? [1.25, 1.05, .85] : [1.5, .92, .62]; }
      if (/^HD 189733/.test(D.nombre)) o.exo.t = [.10, .27, 1.05];   // el único con color medido (Hubble, 2013): azul intenso
      if (T > 1100) { const k = Math.min(1, (T - 1100) / 2200), c = SS.colorTemp(Math.max(1000, T)); o.exo.e = [c[0] * k * .55, c[1] * k * .55, c[2] * k * .55, 0]; }
    } else { o.det = [.5, .25, .08]; o.ll = .6; const c = T > 900 ? [[.035, .028, .026], [.10, .07, .055]] : T > 330 ? [[.24, .15, .095], [.46, .34, .24]] : T > 200 ? [[.06, .10, .15], [.30, .27, .21]] : [[.52, .57, .62], [.82, .85, .89]]; o.proc = { c1: c[0], c2: c[1], f: 1.7, s: h }; o.alb = (c[0][1] + c[1][1]) / 2; if (T > 180 && T < 330 && p.R > .7) o.exo.e = [0, 0, 0, -(.45 + .4 * SS.azar(Math.round(h * 100))())]; if (T > 900) o.exo.e = [1.5, .34, .05, 1]; }
    return o;
  }

  /* anillo que marca la zona habitable */
  class Zona {
    constructor() {
      const n = 180, p = new Float32Array((n + 1) * 6), ix = []; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; p.set([Math.cos(a), Math.sin(a), 0, Math.cos(a), Math.sin(a), 1], i * 6); if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); const v = () => ({ value: new THREE.Vector3() });
      this.u = { uRel: v(), uU: v(), uV: v(), uR: { value: new THREE.Vector2() }, uA: { value: 0 } }; this.obj = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        uniform vec3 uRel, uU, uV; uniform vec2 uR; varying float vK; void main(){ vK = position.z; vec3 X = uRel + (uU*position.x + uV*position.y)*mix(uR.x, uR.y, position.z); gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*X, 1.);
        #include <logdepthbuf_vertex>
        }`, fragmentShader: `#include <logdepthbuf_pars_fragment>
        varying float vK; uniform float uA; void main(){
        #include <logdepthbuf_fragment>
        float b = smoothstep(0.,.04,vK)*smoothstep(1.,.96,vK); gl_FragColor = vec4(vec3(.10,.55,.30)*uA*b*(.55 + .45*pow(abs(vK*2.-1.), 6.)), 0.); }` })); this.obj.frustumCulled = false; this.obj.visible = false; this.obj.renderOrder = 9;
    }
    poner(ctx, rel, u, v, z, a) { const px = z[1] * UA / (V.mod(rel) * ctx.pix), k = a * SS.suave(.15, 1.1, ctx.dist / (z[1] * UA)) * SS.suave(6, 40, px) * SS.suave(ctx.alto * 30, ctx.alto * 5, px); this.obj.visible = k > .004; if (!this.obj.visible) return; this.u.uRel.value.set(...rel); this.u.uU.value.set(...u); this.u.uV.value.set(...v); this.u.uR.value.set(z[0] * UA, z[1] * UA); this.u.uA.value = k; }
  }

  class Sistemas {
    constructor(escena, cielo) { this.escena = escena; this.cielo = cielo; this.h = null; this.dib = new Map(); this.zona = new Zona(); this.zonaSol = new Zona(); escena.add(this.zona.obj, this.zonaSol.obj); Q.preparar(cielo); }
    anfitrion(ctx) {
      const f = SS.destinos.get(ctx.foco); let h = f && (f.tipo === 'exoplaneta' ? SS.destinos.get(f.host) : f.tipo === 'estrella' || f.tipo === 'sistema' ? f : null); const cerca = x => x && V.mod(V.res(x.pos, ctx.cam)) < 6e4 * UA; if (!cerca(h)) h = cerca(this.h) ? this.h : null;
      if (h && h.tipo === 'estrella') { Q.cargar(); const s = Q.deEstrella(h.id); if (s !== null && s !== undefined && !h.pl) { const x = SS.destinos.get(Q.sistema(s)); h.pl = x.pl; h.u = x.u; h.v = x.v; h.amax = x.amax; h.sisId = x.id; if (!h.movido) { h.movido = true; for (const p of x.pl) { const D = SS.destinos.get(p.id); D.host = h.id; p.host = h.id; D.posEn = d => V.sum(h.pos, p.rel(d)); } } } }
      if (h !== this.h) { if (this.h) this.ocultar(this.h); this.h = h; if (h && h.indice === undefined) h.indice = h.i ?? this.indiceDe(h); } this.cielo.uE.uOculta.value = h ? h.indice : -1; return h;
    }
    indiceDe(h) { const c = this.cielo, p = V.esc(h.pos, 1 / PC), d = V.mod(p); let b = Math.max(.02, d * .02) ** 2, r = -1; for (let i = 0; i < c.n; i++) { const x = c.pos[i * 3] - p[0], y = c.pos[i * 3 + 1] - p[1], z = c.pos[i * 3 + 2] - p[2], q = x * x + y * y + z * z; if (q < b) { b = q; r = i; } } return r; }
    ocultar(h) { const o = this.dib.get(h.id); if (!o) return; o.est.malla.visible = o.est.corona.visible = false; for (const p of o.pl) { if (p.o) p.o.ocultar(); p.orb.obj.visible = false; } this.zona.obj.visible = false; }
    crear(h) {
      if (this.dib.size > 5) { const [k, o] = [...this.dib].find(([k]) => !this.h || k !== this.h.id); this.dib.delete(k); this.escena.remove(o.est.malla, o.est.corona); o.est.mat.dispose(); for (const p of o.pl) { this.escena.remove(p.orb.obj); if (p.o) { this.escena.remove(p.o.malla); p.o.mat.dispose(); } } }
      const est = new SS.Estrella({ id: h.id, r: h.r, radio: h.radio, temp: h.T }); compilar(est, est.malla, est.corona); this.escena.add(est.malla, est.corona); const o = { est, pl: [] }; this.dib.set(h.id, o); this.masPlanetas(h, o); return o;
    }
    mundo(x) { if (!x.o) { x.o = new SS.Planeta(defExo(SS.destinos.get(x.p.id)), M.ren); compilar(x.o, x.o.malla); this.escena.add(x.o.malla); } return x.o; }
    /* al salir de viaje se crean la estrella y el planeta de destino, para que estén completos al llegar */
    preparar(id) { const d = SS.destinos.get(id), h = d && d.tipo === 'exoplaneta' ? SS.destinos.get(d.host) : d; if (!h || !h.radio || !h.T) return; const o = this.dib.get(h.id) || this.crear(h); this.masPlanetas(h, o); const x = o.pl.find(x => x.p.id === id); if (x) this.mundo(x); }
    masPlanetas(h, o) { if (!h.pl || o.pl.length) return; for (const p of h.pl) { const orb = new SS.Orbita(SS.destinos.get(p.id).color), r = p.rel(0), a = p.a * UA, w = 2 * Math.PI / p.P, r2 = p.rel(p.P / 4); orb.fijar(r, V.esc(V.uni(r2), a * w), w * w * a ** 3); this.escena.add(orb.obj); o.pl.push({ p, orb, o: null }); } }
    /* cuánto hay que abrir el diafragma: null = no hay ninguna estrella visitada */
    exposicion(ctx) { const f = SS.destinos.get(ctx.foco || SS.Cam.cam.foco); if (!f) return null; if (f.tipo === 'exoplaneta') { const h = SS.destinos.get(f.host), alb = gas(f.p) ? .4 : f.p.Teq > 900 ? .12 : f.p.Teq > 330 ? .26 : f.p.Teq > 200 ? .2 : .7; return .95 / Math.pow(alb, .54) * f.p.a ** 2 / h.L; } if (f.tipo === 'estrella' || f.tipo === 'sistema') { const a = f.pl && f.pl.length ? f.pl[Math.floor(f.pl.length / 2)].a : Math.sqrt(f.L); return 1.56 * a * a / f.L; } return null; }
    actualizar(ctx, luceros) {
      const fo = SS.cuerpos.get(ctx.foco); this.zonaSol.poner(ctx, V.esc(ctx.cam, -1), [1, 0, 0], [0, 1, 0], Q.zona(5772, 1), SS.opc.zonaHab && fo ? .16 : 0);
      const h = this.anfitrion(ctx); if (!h) return null; const o = this.dib.get(h.id) || this.crear(h); this.masPlanetas(h, o); const rel = V.res(h.pos, ctx.cam), d = V.mod(rel), rpx = h.radio / (d * ctx.pix), col = SS.colorTemp(h.T);
      const m = 4.83 - 2.5 * Math.log10(h.L) + 5 * Math.log10(d / PC) - 5; if (rpx > .4 && o.est.listo) o.est.actualizar(ctx, { pos: h.pos, ejes: SS.ejesDe(h.id), rpx, visible: 1, act: h.T < 4000 ? .75 : .4 }); else o.est.malla.visible = o.est.corona.visible = false; if (rpx < 1.6) luceros.poner(rel, Math.max(m, 3.1 - 2.5 * Math.log10(160)), col);
      if (rpx > 3) M.tapan.push({ id: h.id, rel, R: h.radio, rpx }); if (rpx < 60) M.puntosUI.push({ id: h.id, c: h, rel, d, R: h.radio, rpx, es: 1 }); const f = SS.destinos.get(ctx.foco);
      for (const x of o.pl) {
        const p = x.p, D = SS.destinos.get(p.id), r = p.rel(ctx.dias), pos = V.sum(h.pos, r), rl = V.res(pos, ctx.cam), dd = V.mod(rl), px = D.radio / (dd * ctx.pix), a = p.a * UA, del = V.dot(rl, ctx.frente) + D.radio * 4 > 0, s = V.esc(r, -1 / a), pa = a / (d * ctx.pix);
        if ((px > .55 || ctx.foco === p.id) && del) { if (this.mundo(x).listo) x.o.actualizar(ctx, { pos, ejes: SS.ejesDe(p.id), rpx: px, sol: s, dSol: a / h.R, luz: M.expo * h.L / p.a ** 2, ocl: [], brillo: null, rojo: 0, escala: 1 }); } else if (x.o) x.o.ocultar();
        if (px < 2.2 && del) { const us = V.dot(V.uni(V.esc(rl, -1)), s), fl = .35 * Math.max(.02, ((1 + us) / 2) ** 1.6) * h.L * (D.radio / dd) ** 2 / p.a ** 2; luceros.poner(rl, Math.max(Math.min(-26.74 - 2.5 * Math.log10(Math.max(fl, 1e-40)), 2.2), 3.1 - 2.5 * Math.log10(SS.mez(34, 1.2, SS.suave(.12, 1.1, px)))), x.lin || (x.lin = new THREE.Color(D.color).convertSRGBToLinear().toArray())); }
        if (px > 3) M.tapan.push({ id: p.id, rel: rl, R: D.radio, rpx: px }); if (del && px < 60) M.puntosUI.push({ id: p.id, c: D, rel: rl, d: dd, R: D.radio, rpx: px, es: 1 });
        x.orb.actualizar(ctx, rl, r, SS.opc.orbitas && !M.sinOrbitas ? SS.suave(5, 26, pa) * .55 * SS.suave(ctx.alto * 900, ctx.alto * 60, pa) * (f && f.id === p.id ? 1 : f && f.tipo === 'exoplaneta' && ctx.dist < a * .02 ? .3 : 1) : 0, D.radio * 1.02);
      }
      if (h.pl) this.zona.poner(ctx, rel, h.u, h.v, Q.zona(h.T, h.L), h.psr || SS.opc.zonaHab === false && 0 ? 0 : .22); else this.zona.obj.visible = false;
      const q = SS.proyectar(rel, true); if (!q || rpx > 700) return null; const k = SS.suave(-7, -21, m) * SS.suave(170, 26, rpx); return k > .002 && q.x > -ctx.cw && q.x < 2 * ctx.cw && q.y > -ctx.ch && q.y < 2 * ctx.ch ? { x: q.x / ctx.cw, y: 1 - q.y / ctx.ch, fuerza: k * 1.7, tam: SS.mez(.22, 1.12, SS.suave(-16, -27, m)) + rpx / ctx.alto * 5, color: col.map(c => .35 + .65 * c) } : null;
    }
  }
  SS.Sistemas = Sistemas;
})(SS);
