/* =====================================================================
   PELÍCULA — un viaje de unos cinco minutos, sin botones y con música
   ---------------------------------------------------------------------
   Todo se dibuja en el momento con el mismo modelo que el resto. La
   música también se genera aquí, nota a nota: no hay ningún archivo.
   Teclas: espacio pausa · flechas cambian de escena · M música · Esc sale
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, G = Math.PI / 180, M = SS.motor, T = SS.tiempo, K = SS.Cam, C = K.cam, h = SS.h, ic = SS.icono, PC = SS.K.PC, mez = SS.mez;
  const Ci = SS.Cine = { activo: false, prisa: 1, i: 0, pausa: false, musica: true }, hoy = () => SS.Efem.deFecha(new Date()), dia = s => SS.Efem.deFecha(new Date(s)), ancho = () => innerWidth > innerHeight;

  /* cámara junto a `id` con `astro` asomando por su borde.  D: distancia en radios · del: grados sobre el borde · incl: por qué lado · X, Y: lugar en la pantalla (-1 a 1) */
  SS.asoma = (id, astro, D, del, incl, X, Y, fov = 42) => {
    const p = SS.posDe(id), q = SS.posDe(astro), R = SS.radioDe(id), t = Math.tan(fov * G / 2); let dir = [0, 0, 0], s = V.uni(V.res(q, p));
    for (let i = 0; i < 3; i++) { const hh = V.uni(V.cruz(s, [0, 0, 1])), u = V.cruz(hh, s), r = Math.asin(1 / D) + del * G; dir = V.uni(V.sum(V.esc(s, -Math.cos(r)), V.esc(V.sum(V.esc(hh, Math.cos(incl * G)), V.esc(u, Math.sin(incl * G))), Math.sin(r)))); s = V.uni(V.res(q, V.sum(p, V.esc(dir, R * D)))); }
    const f = V.esc(dir, -1), d = V.uni(V.cruz(f, [0, 0, 1])), a = V.cruz(d, f), ax = Math.atan(X * t * innerWidth / innerHeight), ay = Math.atan(Y * t); let gy = 0, gp = 0;
    for (let i = 0; i < 14; i++) { const f1 = V.sum(V.esc(f, Math.cos(gy)), V.esc(d, Math.sin(gy))), d1 = V.sum(V.esc(d, Math.cos(gy)), V.esc(f, -Math.sin(gy))), f2 = V.sum(V.esc(f1, Math.cos(gp)), V.esc(a, Math.sin(gp))), a2 = V.sum(V.esc(a, Math.cos(gp)), V.esc(f1, -Math.sin(gp))), z = V.dot(s, f2); gy += Math.atan2(V.dot(s, d1), z) - ax; gp += Math.atan2(V.dot(s, a2), z) - ay; }
    return { dir, dist: R * D, gy, gp };
  };
  /* de las horas cercanas, la que pone ciudades encendidas en esta cara de la Tierra */
  SS.horaDeLuces = dir => { const e = SS.ejesDe('tierra'), L = Math.atan2(V.dot(dir, e.y), V.dot(dir, e.x)) / G; let m = 400; for (const l of [4, -96, 102, 62]) { const q = ((L - l) % 360 + 540) % 360 - 180; if (Math.abs(q) < Math.abs(m)) m = q; } return m / 360.9856; };

  /* ================= música ================= */
  class Musica {
    constructor(ctx, salida) {
      const c = this.c = ctx; this.vol = c.createGain(); this.vol.gain.value = 0; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = .02; comp.release.value = .4; this.vol.connect(comp).connect(salida || c.destination);
      this.eco = c.createConvolver(); this.eco.buffer = this.sala(6.5); const vuelta = c.createGain(); vuelta.gain.value = .85; this.eco.connect(vuelta).connect(this.vol); this.seco = c.createGain(); this.seco.gain.value = .55; this.seco.connect(this.vol); this.fuerza = .3; this.azar = SS.azar(1977); this.n = 0; this.sig = c.currentTime + .1; this.aire();
    }
    /* eco de una sala enorme: ruido que se apaga y se oscurece */
    sala(seg) { const c = this.c, n = Math.floor(seg * c.sampleRate), b = c.createBuffer(2, n, c.sampleRate), f = SS.azar(42); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, a = .02 + .5 * (1 - t) ** 3; y += (f() * 2 - 1 - y) * a; d[i] = y * Math.exp(-6.2 * t) * Math.min(1, i / 900); } } return b; }
    aire() { const c = this.c, n = c.sampleRate * 4, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0), f = SS.azar(7); for (let i = 0; i < n; i++) d[i] = f() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; s.loop = true; const p = c.createBiquadFilter(); p.type = 'bandpass'; p.frequency.value = 420; p.Q.value = .7; const g = c.createGain(); g.gain.value = .010; const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .045; lg.gain.value = 260; l.connect(lg).connect(p.frequency); s.connect(p).connect(g).connect(this.eco); s.start(); l.start(); this.fijos = [s, l]; }
    /* una nota larga: dos ondas casi iguales que se mecen */
    colchon(m, t, dur, g, pan) {
      const c = this.c, f = 440 * 2 ** ((m - 69) / 12), gan = c.createGain(), fil = c.createBiquadFilter(), pa = c.createStereoPanner(); pa.pan.value = pan; fil.type = 'lowpass'; fil.Q.value = .4; const k = 380 + 1500 * this.fuerza; fil.frequency.setValueAtTime(k * .5, t); fil.frequency.linearRampToValueAtTime(k, t + dur * .45); fil.frequency.linearRampToValueAtTime(k * .45, t + dur + 3);
      gan.gain.setValueAtTime(0, t); gan.gain.linearRampToValueAtTime(g, t + 2.8); gan.gain.setValueAtTime(g, t + dur - .5); gan.gain.linearRampToValueAtTime(0, t + dur + 3.4); fil.connect(gan).connect(pa); pa.connect(this.eco); pa.connect(this.seco);
      for (const [ti, de, v] of [['sawtooth', -5, .34], ['sawtooth', 6, .34], ['triangle', 0, .8]]) { const o = c.createOscillator(), og = c.createGain(); o.type = ti; o.frequency.value = f; o.detune.value = de; og.gain.value = v; o.connect(og).connect(fil); o.start(t); o.stop(t + dur + 3.5); }
    }
    bajo(m, t, dur, g) { const c = this.c, o = c.createOscillator(), o2 = c.createOscillator(), a = c.createGain(), b = c.createGain(), f = 440 * 2 ** ((m - 69) / 12); o.frequency.value = f; o2.frequency.value = f * 2; b.gain.value = .22; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 1.2); a.gain.setValueAtTime(g, t + dur - 1); a.gain.linearRampToValueAtTime(0, t + dur + 1.6); o.connect(a); o2.connect(b).connect(a); a.connect(this.seco); for (const x of [o, o2]) { x.start(t); x.stop(t + dur + 1.7); } }
    /* campana: una onda que hace vibrar a otra */
    campana(m, t, g, pan) { const c = this.c, f = 440 * 2 ** ((m - 69) / 12), o = c.createOscillator(), mo = c.createOscillator(), mg = c.createGain(), a = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan; o.frequency.value = f; mo.frequency.value = f * 2.001; mg.gain.setValueAtTime(f * 1.1, t); mg.gain.exponentialRampToValueAtTime(f * .02, t + 1.4); mo.connect(mg).connect(o.frequency); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .012); a.gain.exponentialRampToValueAtTime(g * .001, t + 4.2); o.connect(a).connect(p); p.connect(this.eco); const s = c.createGain(); s.gain.value = .3; p.connect(s).connect(this.seco); o.start(t); mo.start(t); o.stop(t + 4.3); mo.stop(t + 4.3); }
    /* se escriben los compases con un poco de adelanto */
    seguir(adelanto = 2.5) {
      /* re menor: acordes de cuatro notas, bajo y escala para las campanas */
      const A = [[38, [62, 65, 69, 76]], [34, [62, 65, 70, 74]], [41, [60, 65, 69, 72]], [36, [60, 64, 67, 74]], [43, [58, 62, 67, 72]], [34, [58, 65, 69, 74]], [33, [60, 64, 69, 71]], [38, [57, 62, 64, 69]]], E = [74, 76, 77, 81, 84, 86, 88, 93];
      while (this.sig < this.c.currentTime + adelanto) {
        const t = this.sig, D = 8.2, [b, n] = A[this.n % A.length], F = this.fuerza, z = this.azar; this.bajo(b, t, D, .16 + .16 * F); n.forEach((m, i) => this.colchon(m - (i === 0 ? 12 : 0), t + i * .22, D, .030 + .022 * F, (i - 1.5) * .42)); if (F > .55) this.colchon(n[3] + 12, t + 1.5, D - 1.5, .016 * F, .3);
        let u = .6 + z() * 1.2; while (u < D) { if (z() < .35 + .6 * F) this.campana(E[Math.floor(z() * E.length)] - (z() < .3 ? 12 : 0), t + u, .020 + .030 * z() * (.5 + F), z() * 1.6 - .8); u += (z() < .5 ? 1.025 : 2.05) * (F > .6 ? .5 : 1); } this.n++; this.sig += D;
      }
    }
    volumen(v, seg = 2) { const g = this.vol.gain, t = this.c.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + seg); }
  }
  Ci.Musica = Musica;

  /* ================= escenas ================= */
  const fija = (id, fov = 42) => { K.irA(id, { corte: 1, fov }); C.vuelo = null; C.fov = C.fovT = fov; K.hueco(0, 0, true); }, ver = p => K.poner(p.dir, p.dist, p.gy, p.gp), lg = (a, b, x) => Math.exp(mez(Math.log(a), Math.log(b), x));
  /* curva suave que pasa por los puntos [x, y] sin pasarse de largo */
  const curva = (P, x) => { const n = P.length - 1, s = [], m = [0]; for (let i = 0; i < n; i++) s[i] = (P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]); for (let i = 1; i < n; i++) m[i] = s[i - 1] * s[i] > 0 ? 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]) : 0; m[n] = 0; let i = 0; while (i < n - 1 && x > P[i + 1][0]) i++; const k = P[i + 1][0] - P[i][0], u = SS.lim((x - P[i][0]) / k, 0, 1), a = u * u, b = a * u; return P[i][1] * (2 * b - 3 * a + 1) + m[i] * k * (b - 2 * a + u) + P[i + 1][1] * (3 * a - 2 * b) + m[i + 1] * k * (b - a); };
  /* igual, para distancias que se multiplican: P = [[x, distancia], …] */
  const lejos = (P, x) => Math.exp(curva(P.map(p => [p[0], Math.log(p[1])]), x));
  /* dirección desde `id`: az grados a partir del Sol, el grados sobre la eclíptica */
  const lado = (id, az, el) => { const s = V.esc(SS.posDe(id), -1), p = V.uni([s[0], s[1], 0]), k = V.cruz([0, 0, 1], p); return V.sum(V.esc(V.sum(V.esc(p, Math.cos(az * G)), V.esc(k, Math.sin(az * G))), Math.cos(el * G)), [0, 0, Math.sin(el * G)]); };
  const orbita = (id, a, b, x) => K.poner(lado(id, mez(a[0], b[0], x), mez(a[1], b[1], x)), SS.radioDe(id) * lg(a[2], b[2], x), mez(a[3] || 0, b[3] || 0, x) * G, mez(a[4] || 0, b[4] || 0, x) * G);
  /* sobre un punto del suelo, cerca y mirando hacia el horizonte */
  const sobre = (id, lat, lon, R, gy, gp) => K.poner(SS.vistas.marco(id, lat, lon).z, SS.radioDe(id) * R, gy * G, gp * G);
  const suelo = () => M.paisaje && (!SS.opc.paisaje || M.paisaje.fade >= 1), mirada = { az: 0, al: 0 }, anota = () => { mirada.az = C.oazT; mirada.al = C.oalT; mirada.fov = C.fovT; }, mueve = (daz, dal, k = 1) => { C.oaz = C.oazT = mirada.az + daz * G; C.oal = C.oalT = mirada.al + dal * G; C.fov = C.fovT = mirada.fov * k; };
  const casa = () => (SS.ui && SS.ui.ciudad) || SS.vistas.ciudadPorDefecto();

  Ci.escenas = [
    { t: 'Un viaje por el universo', s: 'Desde casa hasta el borde de lo que se puede ver', d: 16, f: .15,
      ini() { SS.fijarFecha(hoy()); fija('tierra'); SS.fijarFecha(T.d + SS.horaDeLuces(SS.asoma('tierra', 'sol', 1.62, 0, 41, .44, .3).dir)); M.expoK = 14; },
      mueve(x) { ver(ancho() ? SS.asoma('tierra', 'sol', 1.62, mez(-2.6, 1.1, x ** .7), 41, .44, .28) : SS.asoma('tierra', 'sol', 1.9, mez(-2.6, 1.1, x ** .7), 72, .25, .3)); } },
    { t: 'La Luna', s: 'Detrás de ella asoma la Tierra', d: 14, f: .2, pre: 'luna',
      ini() { SS.fijarFecha(SS.Efem.deFecha(Astronomy.SearchMoonPhase(277, new Date(), 40).date)); fija('luna', 17); M.expoK = .95; }, mueve(x) { ver(SS.asoma('luna', 'tierra', ancho() ? 2.5 : 3.2, mez(-1.5, 3, x), 60, ancho() ? .30 : 0, .30, 17)); } },
    { t: 'Mar de la Tranquilidad', s: 'Julio de 1969: dos personas pisan otro mundo', d: 14, f: .3, suelo: 1, ini() { SS.visitarNave('apolo11'); anota(); }, mueve(x) { mueve(mez(-13, 1, x), mez(-7, -8.5, x), mez(1.12, .92, x)); } },
    { t: 'El Sol', s: 'En él cabrían 1,3 millones de Tierras', d: 13, f: .45, pre: 'sol', ini() { SS.fijarFecha(hoy()); fija('sol'); M.filtroSol = 2; T.veloc = 3600; }, listo: () => { const o = M.dib.get('sol'); return o && o.u.uFiltro.value === 2; }, mueve(x) { orbita('sol', [20, 4, 2.15, 17, 9], [34, 7, 1.75, 21, 12], x); } },
    { t: 'Marte', s: 'Valles Marineris, un cañón de 4 000 km', d: 14, f: .4, pre: 'marte', ini() { SS.fijarFecha(SS.vistas.horaSol('marte', -8, -66, 33, hoy())); fija('marte'); M.expoK = .8; SS.opc.relieve = .4; }, mueve(x) { sobre('marte', mez(-24, -17, x), mez(-88, -60, x), mez(2.75, 2.15, x), ancho() ? -5 : 0, mez(4, 9, x)); } },
    { t: 'Atardecer en Marte', s: 'Allí el cielo se vuelve azul junto al Sol', d: 11, f: .3, suelo: 1, ini() { SS.vistas.cielo(1); anota(); T.veloc = 24; M.expoK = 1.4; }, mueve(x) { mueve(mez(-3, 2, x), 0, mez(1.1, .8, x)); } },
    { t: 'Júpiter', s: 'La Gran Mancha Roja es una tormenta más ancha que la Tierra', d: 14, f: .5, pre: 'jupiter', ini() { SS.fijarFecha(SS.vistas.horaSol('jupiter', -21, -56, 38, hoy())); fija('jupiter'); M.expoK = .72; T.veloc = 600; }, mueve(x) { sobre('jupiter', mez(-20, -25, x), mez(-88, -54, x), mez(3.2, 2.15, x), ancho() ? mez(-9, -6, x) : 0, mez(0, 8, x)); } },
    { t: 'El cielo de Europa', s: 'Bajo este hielo puede haber más agua que en todos nuestros mares', d: 13, f: .4, suelo: 1, ini() { SS.vistas.cielo(2); anota(); T.veloc = 600; }, mueve(x) { mueve(mez(9, -5, x), mez(0, 1, x), mez(1, .88, x)); } },
    { t: 'Saturno', s: 'Sus anillos, a contraluz', d: 16, f: .6, pre: 'saturno', ini() { SS.fijarFecha(dia('2030-06-01T00:00:00Z')); fija('saturno'); M.expoK = 2.2; }, mueve(x) { const q = SS.suave(.05, 1, x); K.poner(lado('saturno', mez(178.5, ancho() ? 191 : 184, q), mez(.5, -15, q)), 60268 * mez(7, 5.7, q) * (ancho() ? 1 : 2), 0, 0); } },
    { t: 'Encélado', s: 'Un océano escondido que se escapa al espacio', d: 12, f: .4, pre: 'encelado', ini() { SS.fijarFecha(hoy()); fija('encelado'); SS.opc.luzNoche = .25; }, mueve(x) { orbita('encelado', [138, 3, 5.6, 0, -4.2], [148, 1, 4.6, 0, -5], x); } },
    { t: 'El cometa Halley', s: 'Volverá en julio de 2061', d: 12, f: .5, pre: 'halley', ini() { SS.fijarFecha(dia('2061-08-06T00:00:00Z')); fija('halley'); T.veloc = 21600; }, mueve(x) { const p = SS.posDe('halley'), s = V.uni(V.esc(p, -1)), k = V.uni(V.cruz([0, 0, 1], s)), a = V.cruz(s, k), g = mez(-.3, .5, x); K.poner(V.uni(V.sum(V.sum(V.esc(k, .78), V.esc(a, .55)), V.esc(s, g))), SS.lim(V.mod(p) * .16, 6e6, 9e7) * mez(1.05, .7, x), (ancho() ? 11 : 3) * G, 10 * G); } },
    { t: 'Voyager 1', s: 'Lo más lejos que ha llegado algo hecho por nosotros', d: 13, f: .45, antes() { SS.ui.sondas(); }, async ini() { SS.fijarFecha(hoy()); SS.opc.sondas = true; await SS.ui.sondas(); fija('voyager1'); M.expoK = .8; }, mueve(x) { const r = SS.radioDe('voyager1'); K.poner(lado('voyager1', mez(74, 22, x), mez(8, 24, x)), r * lg(5, 8.6, x), 0, 0); } },
    { t: 'La Vía Láctea', s: 'El Sol es una estrella entre cien mil millones, como poco', d: 21, f: .75, pre: 'vialactea', ini() { SS.opc.sondas = false; SS.opc.orbitas = true; SS.opc.estrellas = 1.7; fija('sol'); M.sinOrbitas = false; }, mueve(x) { const d = lejos([[0, 1.3e10], [.13, 6e10], [.29, .2 * PC], [.42, 40 * PC], [.72, 2600 * PC], [1, 44e3 * PC]], x), v = SS.destinos.get('vialactea').dir; if (x > .3) M.sinOrbitas = true; K.poner(V.uni(V.mez([-.3, -.7, .55], v, SS.suave(.15, .95, x))), d, 0, 0); } },
    { t: 'Orión', s: 'Aquí están naciendo estrellas ahora mismo', d: 13, f: .6, pre: 'neb_orion', ini() { fija('neb_orion'); }, mueve(x) { const n = SS.destinos.get('neb_orion'); K.poner(girar(V.uni(n.dir || V.esc(n.pos, -1)), mez(-7, 7, x)), (n.vista || n.radio * 4) * mez(1.05, .62, x), 0, 0); } },
    { t: 'Sagitario A*', s: 'Cuatro millones de soles de los que no escapa ni la luz', d: 14, f: .7, pre: 'sgra', ini() { fija('sgra'); }, mueve(x) { const n = SS.destinos.get('sgra'); K.poner(girar(V.uni(n.dir || [.3, -.8, .2]), mez(-24, 18, x)), (n.vista || n.radio * 4) * mez(1.5, .85, x), 0, 0); } },
    { t: 'Andrómeda', s: 'Viene hacia aquí y podría fundirse con nuestra galaxia', d: 18, f: .85, antes() { SS.Choque.preparar(); }, ini() { SS.Choque.abrir({ cine: true, t: 3.45 }); }, listo: () => SS.Choque.listo && SS.Choque.activo && !SS.Choque.calculando(), mueve(x) { const A = SS.Choque; if (!A.listo || !A.activo || t === 0) return; A.ir(3.45 + 3.95 * x ** 1.3, 11); const m = girar(A.dir, mez(-16, 18, x)), D = A.encuadre(A.t, m); this.D = t < .3 || !(this.D > 0) ? D : mez(D, this.D, Math.exp((this.u - t) * 1.5)); this.u = t; K.poner(m, this.D * .95, 0, 0); } },
    { t: 'La red cósmica', s: 'Cientos de miles de galaxias y, al fondo, la luz más antigua', d: 21, f: 1, ini() { fija('vialactea'); }, mueve(x) { const o = SS.destinos.get('observable'); K.poner(girar(V.uni([-.5, -.6, mez(.35, .5, x)]), mez(-26, 20, x)), lejos([[0, 5e7 * PC], [.16, 1.4e8 * PC], [.52, 8.5e8 * PC], [.68, 3.5e9 * PC], [1, o.radio * (ancho() ? 4.1 : 6.6)]], x), 0, 0); } },
    { t: 'Y esto es casa', s: 'El único mundo donde sabemos que hay vida', d: 18, f: .5, pre: 'tierra', ini() { const c = casa(); SS.fijarFecha(SS.vistas.horaSol('tierra', c.lat, c.lon, 42, hoy() - 1)); fija('tierra'); this.z = SS.vistas.marco('tierra', c.lat * .75, c.lon).z; },
      mueve(x) { const q = 1 - (1 - Math.min(1, x / .72)) ** 3; K.poner(girar(this.z, mez(34, 0, x)), lg(2e23, 6378 * 3.1, q) * mez(1, .9, SS.suave(.6, 1, x)), 0, 0); } },
  ];
  function girar(v, a) { const c = Math.cos(a * G), s = Math.sin(a * G); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]; }

  /* ================= proyección ================= */
  let caja = null, velo, tit, sub, cab, turno = 0, t = 0, viva = null, guardado = null, mus = null, tMus = 0, quieto = 0, saliendo = false; const espera = ms => new Promise(r => setTimeout(r, ms));
  function montar() {
    const b = (i, n, f, on) => h('button', { 'aria-label': n, title: n, class: on ? 'on' : '', onclick: e => { e.stopPropagation(); f(); }, html: ic(i) });
    velo = h('div.velo'); tit = h('h2'); sub = h('p'); cab = h('div.tit', { 'aria-live': 'polite' }, tit, sub);
    const man = h('div.man'), pinta = () => man.replaceChildren(b('ant', 'Escena anterior', () => rodar(Ci.i - 1)), b(Ci.pausa ? 'jugar' : 'pausa', Ci.pausa ? 'Seguir' : 'Pausar', pausar), b('sig', 'Escena siguiente', () => rodar(Ci.i + 1)), b('voz', Ci.musica ? 'Quitar la música' : 'Poner la música', sonido, Ci.musica), b('completa', 'Pantalla completa', () => SS.ui.completa()), h('button.bot', { onclick: Ci.salir }, 'Salir')); Ci.pinta = pinta; pinta();
    caja = h('div', { id: 'cine', role: 'dialog', 'aria-label': 'Película' }, h('div.banda.ar'), h('div.banda.ab'), velo, cab, man, h('div.hilo', {}, h('i'))); document.body.append(caja); const despierta = () => { quieto = 0; caja.classList.add('despierto'); }; caja.addEventListener('pointermove', despierta); caja.addEventListener('pointerdown', despierta); caja.addEventListener('focusin', despierta);
  }
  function pausar() { Ci.pausa = !Ci.pausa; Ci.pinta(); if (mus) mus.c[Ci.pausa ? 'suspend' : 'resume'](); }
  function sonido() { Ci.musica = !Ci.musica; Ci.pinta(); if (Ci.musica && !mus) sonar(); else if (mus) mus.volumen(Ci.musica ? .9 : 0, .8); }
  function sonar() { try { const A = window.AudioContext || window.webkitAudioContext; mus = new Musica(new A()); mus.seguir(); mus.volumen(.9, 4); } catch (e) { mus = null; } }
  const teclas = e => { if (!Ci.activo) return; const k = e.key; if (k === 'Escape') Ci.salir(); else if (k === ' ') { if (e.target.closest && e.target.closest('#cine button')) return; pausar(); } else if (k === 'ArrowRight') rodar(Ci.i + 1); else if (k === 'ArrowLeft') rodar(Ci.i - 1); else if (k === 'm' || k === 'M') sonido(); else if (k === 'Tab' || k === 'Enter' || k.startsWith('F')) return; e.preventDefault(); e.stopPropagation(); };

  async function rodar(i) {
    if (i < 0) i = 0; if (i >= Ci.escenas.length) return fin(); const yo = ++turno, p = Ci.escenas[i]; Ci.i = i; saliendo = true; caja.classList.remove('luz', 'fin'); cab.classList.remove('ver'); await espera(viva ? 950 : 60); if (yo !== turno) return; viva = null;
    M.expoK = 1; M.filtroSol = 0; M.sinOrbitas = true; Object.assign(SS.opc, OPC); T.pausa = false; T.veloc = 1; if (SS.YSi) SS.YSi.salir(); try { await p.ini(); if (yo !== turno) return; p.mueve(0); } catch (e) { console.warn('Escena omitida:', p.t, e); if (yo === turno) rodar(i + 1); return; } M.salto = true; if (mus) mus.fuerza = p.f; const t0 = performance.now(); await espera(220);
    const id = C.obs ? C.obs.lugar : C.foco, falta = () => { const o = SS.cuerpos.has(id) && M.dib.get(id); return (o && !o.listo) || SS.Tex.ocupado() || (p.suelo && !suelo()) || (p.listo && !p.listo()); }; while (falta() && performance.now() - t0 < 9000) { await espera(60); if (yo !== turno) return; }
    M.salto = true; await espera(90); if (yo !== turno) return; t = 0; viva = p; saliendo = false; tit.textContent = p.t; sub.textContent = SS.fino(p.s); caja.classList.add('luz'); const q = Ci.escenas[i + 1]; espera(700).then(() => { if (yo === turno) cab.classList.add('ver'); }); espera(3200).then(() => { if (yo === turno && q) { if (q.pre) M.preparar(q.pre); if (q.suelo) M.paisaje.preparar(M.ctx.calidad); if (q.antes) q.antes(); } });
  }
  const OPC = { orbitas: false, orbitasLunas: false, etiquetas: false, constelaciones: false, asteroides: false, sondas: false, ampliar: false, agrandar: false, luzNoche: 0, zonaHab: false, orbitasMenores: false, todasLunas: false, paisaje: true, atmosfera: true, brillo: 1, relieve: 1, estrellas: 1 };

  Ci.empezar = (i = 0) => {
    if (Ci.activo) return; if (SS.Recorrido.activo) SS.Recorrido.salir(); if (SS.ui.cerrar) SS.ui.cerrar(); if (M.corte) SS.abrirCorte(null); Ci.activo = true; Ci.pausa = false; SS.portada.fuera = true; guardado = { opc: Object.assign({}, SS.opc), portada: !document.body.classList.contains('listo'), hash: location.hash }; document.body.classList.add('cine'); montar(); addEventListener('keydown', teclas, true); if (Ci.musica) sonar(); quieto = 0; SS.ui.hueco(); K.hueco(0, 0, true); rodar(i); };
  function fin() { turno++; saliendo = true; viva = null; caja.classList.remove('luz'); cab.classList.remove('ver'); caja.classList.add('fin', 'despierto'); if (mus) { mus.fuerza = .15; mus.volumen(0, 7); } const b = h('div.telon', {}, h('h2', {}, 'Ahora te toca a ti'), h('p', {}, 'Todo lo que has visto se puede visitar, girar y tocar.'), h('div.bots', {}, h('button.bot.pri', { onclick: Ci.salir }, 'Explorar'), h('button.bot', { onclick: () => { b.remove(); if (mus) mus.volumen(.9, 2); rodar(0); } }, 'Volver a verla'))); espera(1000).then(() => { if (Ci.activo && caja.classList.contains('fin')) { caja.append(b); b.querySelector('.pri').focus({ preventScroll: true }); } }); }
  Ci.salir = () => {
    if (!Ci.activo) return; Ci.activo = false; turno++; viva = null; removeEventListener('keydown', teclas, true); if (mus) { const m = mus; mus = null; if (m.c.state === 'suspended') m.c.resume(); m.volumen(0, .8); setTimeout(() => m.c.close(), 1100); } caja.remove(); caja = null; document.body.classList.remove('cine'); Object.assign(SS.opc, guardado.opc); M.expoK = 1; M.filtroSol = 0; M.sinOrbitas = false; T.pausa = false; T.veloc = 1; SS.fijarFecha(hoy());
    K.irA('tierra', { corte: 1 }); SS.avisa('opciones'); SS.avisa('tiempo'); if (guardado.portada) SS.entrar(); else { SS.ui.hueco(); K.irA('tierra', { corte: 1 }); }
  };
  Ci.ir = (i, x = 0) => rodar(i).then(() => { if (viva) t = x * viva.d; });
  SS.on('cuadro', dt => {
    if (!Ci.activo) return; if (mus && !Ci.pausa && (tMus += dt) > .4) { tMus = 0; mus.seguir(); } quieto += dt; if (quieto > 2.8 && caja && !caja.classList.contains('fin') && !Ci.pausa && !caja.querySelector('.man:hover')) caja.classList.remove('despierto');
    if (!viva || Ci.pausa) return; t += Math.min(dt, .1) * Ci.prisa; const p = viva, x = Math.min(1, t / p.d); p.mueve(x); if (t > 8.2) cab.classList.remove('ver'); caja.querySelector('.hilo i').style.width = (Ci.i + x) / Ci.escenas.length * 100 + '%'; if (t > p.d - .9 && !saliendo) rodar(Ci.i + 1);
  });
})(SS);
