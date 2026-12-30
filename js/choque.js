/* =====================================================================
   ¿CHOCAREMOS CON ANDRÓMEDA? — simulación del encuentro
   ---------------------------------------------------------------------
   Cada punto representa a millones de estrellas y se mueve por la
   gravedad de las dos galaxias (sus halos de materia oscura). Los puntos
   no se atraen entre sí: es un cálculo «restringido», el mismo truco con
   el que en 1972 se explicaron las colas de las galaxias que chocan.
   Unidades: kpc, miles de millones de años y 10 000 millones de soles.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, KPC = SS.K.PC * 1000, G = 44985, KMS = 1.02271, h = SS.h, ic = SS.icono;

  class Fisica {
    /* o: { n: direccion de Andrómeda, ejesA, ejesB, muestraA, muestraB } ; cada muestra: { p: [x, y, z…], c: [r, g, b, tipo…] } en kpc y ejes del disco */
    constructor(o) {
      const A = this.A = { v0: 220 * KMS, rt: 95, rc: .9 }, B = this.B = { v0: 250 * KMS, rt: 108, rc: 1.1 }; for (const x of [A, B]) x.M = x.v0 ** 2 * x.rt / G;
      const eA = o.ejesA.z.map(x => -x), t = V.uni(V.cruz(eA, o.n)); this.n = o.n; this.t = t; this.orbita(110, 34, 3.1); this.T0 = this.peri - .27; this.H = .0015;
      const nA = o.muestraA.p.length / 3, nB = o.muestraB.p.length / 3, n = this.N = nA + nB; this.nA = nA; this.P = new Float32Array(n * 3); this.Q = new Float32Array(n * 3); this.col = new Uint8Array(n * 4); this.ini = new Float32Array(n * 3);
      const poner = (m, e, i0) => { for (let i = 0; i < m.p.length / 3; i++) for (let k = 0; k < 3; k++) this.ini[(i0 + i) * 3 + k] = e.x[k] * m.p[i * 3] + e.y[k] * m.p[i * 3 + 1] + e.z[k] * m.p[i * 3 + 2]; this.col.set(m.c, i0 * 4); }; poner(o.muestraA, o.ejesA, 0); poner(o.muestraB, o.ejesB, nA); this.eA = eA; this.eB = o.ejesB.z; this.claves = []; this.alInicio();
    }
    /* trayectoria de los dos centros: caen uno hacia el otro y pierden velocidad al atravesarse */
    orbita(vr, vt, k) {
      const { A, B } = this, dt = .001, n = 12001, D = this.D = new Float32Array(n * 2); let x = 770, y = 0, u = -vr * KMS, w = vt * KMS; this.peri = 0;
      for (let i = 0; i < n; i++) { D[i * 2] = x; D[i * 2 + 1] = y; const r2 = x * x + y * y, r = Math.sqrt(r2), f = q => q.M * Math.min(1, r * r2 / ((r2 + q.rc ** 2) * q.rt)), a = -G * (f(A) + f(B)) / (r2 + 4) / Math.max(r, 1e-6), v = Math.hypot(u, w), z = r < A.rt + B.rt ? -k * v / (r2 + 60) * Math.min(1, (A.rt + B.rt - r) / 80) : 0; u += (a * x + z * u) * dt; w += (a * y + z * w) * dt; const xs = x, ys = y; x += u * dt; y += w * dt; if (!this.peri && Math.hypot(x, y) > Math.hypot(xs, ys)) this.peri = i * dt; }
    }
    separacion(t) { const q = Math.min(11.999, Math.max(0, t)) * 1000, i = Math.floor(q), f = q - i, D = this.D; return [D[i * 2] + (D[i * 2 + 2] - D[i * 2]) * f, D[i * 2 + 1] + (D[i * 2 + 3] - D[i * 2 + 1]) * f]; }
    centros(t) { const [x, y] = this.separacion(t), d = V.sum(V.esc(this.n, x), V.esc(this.t, y)), m = this.A.M + this.B.M; return [V.esc(d, -this.B.M / m), V.esc(d, this.A.M / m)]; }
    /* antes del encuentro los discos viajan enteros, girando despacio */
    rigido(t) {
      const [a, b] = this.centros(t); for (const [e, c, i0, i1] of [[this.eA, a, 0, this.nA], [this.eB, b, this.nA, this.N]]) { const q = Math.max(0, (t - this.T0 + 1.2) / 1.2), f = t * .9 + 25 * 1.2 * (q < 1 ? q ** 3 - q ** 4 / 2 : q - .5), co = Math.cos(f), si = Math.sin(f), o = this.ini, P = this.P; for (let i = i0 * 3; i < i1 * 3; i += 3) { const x = o[i], y = o[i + 1], z = o[i + 2], q = (e[0] * x + e[1] * y + e[2] * z) * (1 - co); P[i] = c[0] + x * co + (e[1] * z - e[2] * y) * si + e[0] * q; P[i + 1] = c[1] + y * co + (e[2] * x - e[0] * z) * si + e[1] * q; P[i + 2] = c[2] + z * co + (e[0] * y - e[1] * x) * si + e[2] * q; } } this.t0 = t; }
    alInicio() { this.rigido(0); this.t0 = 0; this.suelta = false; }
    /* cada estrella recibe la velocidad con la que daría vueltas en círculo */
    soltar() {
      this.rigido(this.T0); const [a, b] = this.centros(this.T0), [a2, b2] = this.centros(this.T0 + .002), { P, Q } = this;
      for (const [g, e, c, c2, i0, i1] of [[this.A, this.eA, a, a2, 0, this.nA], [this.B, this.eB, b, b2, this.nA, this.N]]) { const vc = V.esc(V.res(c2, c), 500); for (let i = i0; i < i1; i++) { const j = i * 3, r = [P[j] - c[0], P[j + 1] - c[1], P[j + 2] - c[2]], d2 = V.dot(r, r), v = g.v0 * Math.sqrt(d2 / (d2 + g.rc ** 2)); let u = V.cruz(e, r); if (this.col[i * 4 + 3] < 40) u = V.cruz(V.uni([Math.sin(i * 12.9) , Math.sin(i * 78.2 + 1), Math.sin(i * 37.7 + 2)]), r); const m = V.mod(u) || 1, z = 1 + .05 * Math.sin(i * 91.7); Q[j] = vc[0] + u[0] / m * v * z; Q[j + 1] = vc[1] + u[1] / m * v * z; Q[j + 2] = vc[2] + u[2] / m * v * z; } }
      this.t0 = this.T0; this.suelta = true; this.claves = [this.copia()];
    }
    copia() { return { t: this.t0, P: this.P.slice(), Q: this.Q.slice() }; }
    paso() {
      const H = this.H, [a, b] = this.centros(this.t0 + H * .5), { P, Q, A, B } = this, n = this.N * 3, va = A.v0 ** 2, vb = B.v0 ** 2, ca = A.rc ** 2, cb = B.rc ** 2, ta = A.rt ** 2, tb = B.rt ** 2, a0 = a[0], a1 = a[1], a2 = a[2], b0 = b[0], b1 = b[1], b2 = b[2];
      for (let i = 0; i < n; i += 3) {
        const x = P[i], y = P[i + 1], z = P[i + 2], dx = x - a0, dy = y - a1, dz = z - a2, ex = x - b0, ey = y - b1, ez = z - b2, r = dx * dx + dy * dy + dz * dz, s = ex * ex + ey * ey + ez * ez; let f = va / (r + ca), g = vb / (s + cb); if (r > ta) f *= Math.sqrt(ta / r); if (s > tb) g *= Math.sqrt(tb / s);
        const u = Q[i] -= (dx * f + ex * g) * H, v = Q[i + 1] -= (dy * f + ey * g) * H, w = Q[i + 2] -= (dz * f + ez * g) * H; P[i] = x + u * H; P[i + 1] = y + v * H; P[i + 2] = z + w * H;
      }
      if (this.revuelto === undefined) { let i = Math.round((this.peri + .1) * 1000); const D = this.D, r = j => Math.hypot(D[j * 2], D[j * 2 + 1]); while (r(i + 1) > r(i)) i++; while (r(i + 1) < r(i)) i++; this.revuelto = i / 1000; }
      /* al fundirse, la gravedad cambia tan deprisa que desordena las órbitas: el disco acaba en una bola */
      if (this.t0 > this.revuelto) { const m = this.peine = ((this.peine || 0) + 5) % 16, g = .16 * Math.min(1, (this.t0 - this.revuelto) / .3); let z = this.semilla = ((this.semilla || 7) * 16807) % 2147483647; for (let i = m * 3; i < n; i += 48) { const u = Q[i], v = Q[i + 1], w = Q[i + 2], s = Math.sqrt(u * u + v * v + w * w), k = s * g * 9.3e-10; z = z * 16807 % 2147483647; const a = u + (z - 1073741823) * k; z = z * 16807 % 2147483647; const b = v + (z - 1073741823) * k; z = z * 16807 % 2147483647; const c = w + (z - 1073741823) * k, q = s / (Math.sqrt(a * a + b * b + c * c) || 1); Q[i] = a * q; Q[i + 1] = b * q; Q[i + 2] = c * q; } this.semilla = z || 7; }
      this.t0 += H; const k = this.claves; if (this.t0 - k[k.length - 1].t >= .25) k.push(this.copia());
    }
    /* avanza hasta t sin pasar de `ms` milisegundos ; devuelve si ha llegado */
    hasta(t, ms) {
      if (t < this.T0) { this.rigido(t); this.suelta = false; return true; } if (!this.suelta) { if (this.claves.length) this.volver(t); else this.soltar(); } if (t < this.t0 - this.H * 1.5) this.volver(t); else { const u = this.claves[this.claves.length - 1]; if (u.t > this.t0 + .25 && u.t <= t) this.volver(t); }
      const q = performance.now(); while (this.t0 < t - this.H * .5) { this.paso(); if (performance.now() - q > ms) return this.t0 >= t - this.H * .5; } return true;
    }
    volver(t) { let k = this.claves[0]; for (const c of this.claves) if (c.t <= t) k = c; this.P.set(k.P); this.Q.set(k.Q); this.t0 = k.t; this.suelta = true; }
  }

  /* reparte puntos según el brillo de la imagen de la galaxia, con sus colores ; bul: radio del bulbo en kpc */
  function muestra(img, R, n, bul, semilla) {
    const N = 256, z = SS.azar(semilla), p = new Float32Array(n * 3), c = new Uint8Array(n * 4), W = new Float64Array(N * N); let s = 0; const gauss = () => Math.sqrt(-2 * Math.log(1 - z() * .9999)) * Math.cos(6.2832 * z());
    for (let i = 0; i < N * N; i++) { const x = (i % N + .5) / N * 2 - 1, y = 1 - (Math.floor(i / N) + .5) / N * 2, l = img ? (img[i * 4] + img[i * 4 + 1] + img[i * 4 + 2]) / 765 : Math.exp(-Math.hypot(x, y) * 4) * (.6 + .4 * Math.cos(2 * (Math.atan2(y, x) + 3.2 * Math.log(Math.hypot(x, y) + .01)))); s += Math.hypot(x, y) < 1 ? Math.max(0, l - .035) ** 1.25 : 0; W[i] = s; }
    for (let k = 0; k < n; k++) {
      const q = z() * s; let a = 0, b = N * N - 1; while (a < b) { const m = a + b >> 1; if (W[m] < q) a = m + 1; else b = m; } const x = ((a % N + z()) / N * 2 - 1) * R, y = (1 - (Math.floor(a / N) + z()) / N * 2) * R, r = Math.hypot(x, y), enB = z() < Math.exp(-((r / bul) ** 2)) * .85;
      p[k * 3] = x; p[k * 3 + 1] = y; p[k * 3 + 2] = gauss() * (enB ? bul * .42 : .16 + .012 * r); let f = img ? [img[a * 4], img[a * 4 + 1], img[a * 4 + 2]] : r < bul ? [255, 214, 160] : [190, 208, 255]; const m = Math.max(...f, 1); f = f.map((v, i) => 255 * (v / m) ** 1.5 * (enB ? [1, .84, .60][i] : 1)); c.set([f[0], f[1], f[2], enB ? 20 : z() < .16 ? 250 : 120], k * 4);
    }
    return { p, c };
  }

  const FASES = [
    [0, 'Hoy', 'Andrómeda está a 2,5 millones de años luz y se acerca a unos 110 kilómetros por segundo. Es la única galaxia grande que viene hacia nosotros.'],
    [.1, 'Cada vez más cerca', 'La gravedad acelera la caída. Vista desde la Tierra, Andrómeda crecería hasta ocupar medio cielo.'],
    ['p', 'El primer encuentro', 'Las dos galaxias se atraviesan. Las estrellas casi nunca chocan, porque entre una y otra hay billones de kilómetros. Pero la gravedad lo revuelve todo.'],
    ['c', 'Ríos de estrellas', 'La atracción arranca largas colas de estrellas y las lanza al vacío. El gas se comprime y se encienden millones de estrellas nuevas. Al Sol le quedaría poco: pronto sería una gigante roja.'],
    ['v', 'Vuelven a caer', 'Se alejan, pero no lo bastante. La materia oscura que las rodea las frena, y caen otra vez, y otra, cada vez más juntas.'],
    ['f', 'Una sola galaxia', 'Queda una galaxia nueva, grande y casi redonda. Los astrónomos la llaman en broma Lactómeda. De los brazos espirales no queda nada.'],
  ];

  const C = SS.Choque = { activo: false, Fisica, muestra, t: 0, pausa: false, fin: 9 }; let fi = null, malla = null, u = null, pide = null, caja = null, meta = null, fase = -1, prep = null, barra, salida, texto;
  C.fondo = new THREE.Scene(); C.visible = false;
  /* cada punto del cálculo se dibuja varias veces, repartido por su entorno: en las colas, a lo largo de su camino. Una parte hace de resplandor */
  const vert = SS.GL.base + `attribute vec4 aC; attribute vec3 aQ; uniform vec3 uRel, uCa, uCb; uniform float uPix, uPpx, uVis, uBrote, uViejo, uCop; varying vec3 vC; void main(){ int k = gl_InstanceID; float nu = step(.8, aC.a), bu = step(aC.a, .3); vec3 p = position; bool ha = k == 1 && gl_VertexID%3 == 0 && nu < .5;
    if (k > 0) { vec3 g = vec3(float(gl_VertexID & 4095), float(gl_VertexID >> 12), float(k*3)), e = azar3(g) + azar3(g + vec3(0.,0.,1.)) - 1.; float lej = smoothstep(16., 46., min(distance(p, uCa), distance(p, uCb))), lq = length(aQ); p += e*mix(mix(.75, 1.1, bu), 2.6, lej); if (lq > .001) p += aQ/lq*(azar3(g + vec3(0.,0.,2.)).x*2. - 1.)*4.5*lej; }
    vec3 r = uRel + p; float d = length(r), R = ha ? 1.7 : mix(mix(.40, .20, nu), .75, bu), s = R/(d*uPix), q = clamp(s, 1.15*uPpx, 46.), f = min(1., s*s/(q*q)); vec3 c = aC.rgb*aC.rgb; c = mix(c, mix(vec3(.45,.68,1.), vec3(1.,.42,.55), step(.93, fract(position.x*7.31+float(gl_VertexID)*.137)))*1.35, nu*(.30+.70*uBrote)); c = mix(c, dot(c, vec3(.33))*vec3(1.35,1.02,.66), uViejo*.8); f *= ha ? .10 : uCop < 1.5 ? 1. : nu > .5 ? (k == 0 ? .5 : .5/(uCop - 1.)) : 1./uCop; vC = c*f*uVis*mix(mix(.085, .30 + .75*uBrote, nu), .055, bu); gl_PointSize = 2.*q + 1.; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*r, 1.); }`;
  const frag = `varying vec3 vC; void main(){ vec2 p = gl_PointCoord*2.-1.; float k = dot(p,p); if (k > 1.) discard; gl_FragColor = vec4(vC*(exp(-k*3.2)-.04), 0.); }`;

  async function pixeles(n) { try { const b = await SS.Tex.leer('gal_' + n + '_1k'), c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(b, 0, 0, 256, 256); b.close && b.close(); return g.getImageData(0, 0, 256, 256).data; } catch (e) { return null; } }
  /* reparte las estrellas y compila el programa ; solo la primera vez */
  C.preparar = () => prep = prep || (async () => {
    const M = SS.motor, [a, b] = await Promise.all([pixeles('via'), pixeles('sb')]), via = M.galaxias.via, an = M.galaxias.lista.find(g => g.d.id === 'andromeda').d, q = M.calidad > 1 ? 1 : M.calidad ? .7 : .4, n = V.uni(V.res(an.pos, via.pos));
    fi = C.fisica = new Fisica({ n, ejesA: via.ejes, ejesB: an.ejes, muestraA: muestra(a, 16.8, Math.round(24000 * q), 2.6, 11), muestraB: muestra(b, 26, Math.round(32000 * q), 3.6, 12) });
    FASES[2][0] = fi.peri - .16; FASES[3][0] = fi.peri + .16; let i = Math.round((fi.peri + .1) * 1000); const D = fi.D, r = j => Math.hypot(D[j * 2], D[j * 2 + 1]); while (r(i + 1) > r(i)) i++; FASES[4][0] = i / 1000; while (i < 11900 && Math.max(r(i), r(i + 150)) > 6) i++; FASES[5][0] = i / 1000 + .1; C.fin = Math.min(11, i / 1000 + 1.6);
    const g = new THREE.InstancedBufferGeometry(), at = new THREE.BufferAttribute(fi.P, 3), aq = new THREE.BufferAttribute(fi.Q, 3); g.instanceCount = M.calidad > 1 ? 7 : M.calidad ? 4 : 1; at.setUsage(THREE.DynamicDrawUsage); aq.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', at); g.setAttribute('aQ', aq); g.setAttribute('aC', new THREE.BufferAttribute(fi.col, 4, true)); u = { uRel: { value: new THREE.Vector3() }, uPix: { value: .001 }, uPpx: { value: 1 }, uVis: { value: 1 }, uBrote: { value: 0 }, uViejo: { value: 0 }, uCop: { value: g.instanceCount }, uCa: { value: new THREE.Vector3() }, uCb: { value: new THREE.Vector3() } };
    malla = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: vert, fragmentShader: frag, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor })); malla.frustumCulled = false; await M.compilar(malla, C.fondo); C.fondo.add(malla); C.listo = true;
    C.sol = [...Array(fi.nA).keys()].reduce((m, i) => { const x = fi.ini[i * 3], y = fi.ini[i * 3 + 1], z = fi.ini[i * 3 + 2], e = via.ejes, d = Math.abs(V.dot([x, y, z], e.x)) + Math.abs(V.dot([x, y, z], e.y) + 8.2) + Math.abs(V.dot([x, y, z], e.z)) * 3; return d < m[1] ? [i, d] : m; }, [0, 1e9])[0];
  })();
  C.pos = () => V.mez(SS.centroGal, SS.destinos.get('andromeda').pos, .58);                       // centro de masas
  const lugar = v => V.sum(C.pos(), V.esc(v, KPC)); C.marcas = () => { if (!C.listo) return []; const [a, b] = fi.centros(C.t), i = C.sol * 3, r = V.mod(V.res(a, b)) > 12 ? [['Vía Láctea', lugar(a), 13], ['Andrómeda', lugar(b), 19]] : [['Lactómeda', lugar(a), 0]]; if (8.2 * KPC > 15 * SS.Cam.cam.dist * SS.motor.ctx.pix * SS.motor.ctx.ppx) r.push(['El Sol', lugar([fi.P[i], fi.P[i + 1], fi.P[i + 2]]), 0]); return r; };
  /* distancia desde la que caben las dos */
  C.encuadre = (t, m = C.mira(t)) => {
    const W = innerWidth, H = innerHeight, L = C.cine ? [0, W, H * .13, H * .87] : SS.ui.libre || [0, W, 54, H], k = Math.tan(SS.Cam.cam.fovT * Math.PI / 360) / (H / 2), tx = Math.max(70, (L[1] - L[0]) / 2 - 14) * k, ty = Math.max(70, (L[3] - L[2]) / 2 - 14) * k, d = V.uni(V.cruz([0, 0, 1], m)), a = V.cruz(m, d), R = SS.mez(25, 44, SS.suave(FASES[5][0] - .5, FASES[5][0] + .7, t)); let D = 0;
    for (const q of [t, Math.min(11.9, t + .3)]) for (const c of fi.centros(q)) D = Math.max(D, V.dot(c, m) + Math.max((Math.abs(V.dot(c, d)) + R) / tx, (Math.abs(V.dot(c, a)) + R) / ty)); return D * KPC;
  };
  /* al principio se mira de lado, para que quepan las dos ; luego, desde arriba de su órbita */
  C.mira = t => { const v = V.uni(V.mez(C.dir0, C.dir, SS.suave(fi.peri - 1.5, fi.peri - .2, t))), a = C.giro || 0; return [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a), v[2]]; };
  C.ritmo = t => SS.mez(.34, .085, SS.suave(fi.peri - 1.9, fi.peri - .7, t)) * (1 + 1.2 * SS.suave(C.fin - 1.3, C.fin, t));

  /* se mueve hasta un momento ; si aún no está calculado, avanza un poco en cada fotograma */
  C.ir = (t, ms = 12) => { meta = SS.lim(t, 0, C.fin); if (fi.hasta(meta, ms)) { C.t = meta; meta = null; } else C.t = fi.t0; malla.geometry.attributes.position.needsUpdate = malla.geometry.attributes.aQ.needsUpdate = true; const [a, b] = fi.centros(C.t); u.uCa.value.set(...a); u.uCb.value.set(...b); };
  C.abrir = async (o = {}) => {
    if (SS.Recorrido.activo) SS.Recorrido.salir(); SS.ui.cerrar && SS.ui.cerrar(); if (!C.listo && !o.cine) SS.ui.aviso('Repartiendo las estrellas de las dos galaxias…', 2500); await C.preparar(); C.activo = true; C.cine = !!o.cine; fi.H = o.cine ? .003 : .0015; C.pausa = false; C.t = o.t || 0; fase = -1; C.ir(C.t); document.body.classList.add('simulando');
    const n = fi.n, k = V.uni(V.cruz(n, fi.t)), dir = V.uni(V.sum(V.esc(k, .86), V.esc(fi.t, -.5))); C.dir = dir[2] < 0 ? V.esc(dir, -1) : dir; let l = V.uni(V.cruz(n, [0, 0, 1])); if (V.dot(l, C.dir) < 0) l = V.esc(l, -1); C.dir0 = V.uni(V.sum(l, [0, 0, .12])); C.giro = 0; C.abierta = performance.now(); SS.Cam.irA('choque', { dir: o.cine ? C.dir : C.mira(C.t), dist: C.encuadre(C.t), corte: o.cine ? 1 : 0, dur: 4.5 }); if (!o.cine) pintar();
  };
  C.calculando = () => meta !== null;
  C.salir = () => { if (!C.activo) return; C.activo = false; C.visible = false; document.body.classList.remove('simulando'); if (caja) { caja.hidden = true; caja.replaceChildren(); caja = null; } SS.ui.hueco(); };
  SS.on('foco', id => { if (C.activo && id !== 'choque') C.salir(); });

  function pintar() {
    caja = document.getElementById('relato'); const b = (i, t, f) => h('button', { 'aria-label': t, title: t, html: ic(i), onclick: f }), jugar = () => { C.pausa = !C.pausa; if (!C.pausa && C.t >= C.fin - .01) C.ir(0); botones(); }, man = h('div.man'), botones = () => man.replaceChildren(h('span.paso', {}, 'Uno de los futuros posibles'), h('div', {}, b('ant', 'Volver al principio', () => { C.ir(0); C.pausa = false; C.abierta = performance.now() - 5000; botones(); }), b(C.pausa ? 'jugar' : 'pausa', C.pausa ? 'Seguir' : 'Pausar', jugar), h('button.bot', { onclick: () => { C.salir(); SS.ui.visitar('vialactea'); } }, 'Salir')));
    barra = h('input', { type: 'range', min: 0, max: 1000, value: 0, 'aria-label': 'Tiempo transcurrido', oninput: e => { C.pausa = true; botones(); C.ir(e.target.value / 1000 * C.fin); } }); salida = h('output'); texto = h('div.cont', { 'aria-live': 'polite' }); botones(); C.botones = botones; caja.replaceChildren(texto, h('div.hora', {}, barra, salida), man); caja.hidden = false; SS.ui.hueco();
  }
  const cuando = t => t < .01 ? 'Hoy' : t < .95 ? `Dentro de ${SS.num(Math.round(t * 20) * 50, 0)} millones de años` : `Dentro de ${SS.num(Math.round(t * 10) * 100, 0)} millones de años`;
  C.actualizar = ctx => {
    if (!C.activo || !C.listo) { C.visible = false; return; } C.visible = true; const cam = SS.Cam.cam; if (meta !== null) C.ir(meta); else if (!C.pausa && !C.cine && !cam.vuelo && !(C.t < .001 && performance.now() - C.abierta < 11500)) { const t = C.t + Math.min(ctx.dt, .05) * C.ritmo(C.t); if (t >= C.fin) { C.pausa = true; C.botones && C.botones(); } else C.ir(t, 9); if (performance.now() - (cam.manual || 0) > 3000) { cam.distT = C.encuadre(C.t); if ((cam.manual || 0) < C.abierta) { if (!SS.opc.movReducido) C.giro += ctx.dt * .02; const m = C.mira(C.t), k = 1 - Math.exp(-ctx.dt * 1.4); cam.azT += SS.Cam.corto(Math.atan2(m[1], m[0]) - cam.azT) * k; cam.elT += (Math.asin(m[2]) - cam.elT) * k; } } }
    const r = V.res(C.pos(), ctx.cam); u.uRel.value.set(r[0] / KPC, r[1] / KPC, r[2] / KPC); u.uPix.value = ctx.pix; u.uPpx.value = ctx.ppx; const p = fi.peri; u.uBrote.value = SS.suave(p - .05, p + .25, C.t) * SS.mez(1, .25, SS.suave(C.fin - 1.6, C.fin, C.t)); u.uViejo.value = SS.suave(FASES[4][0], C.fin - .3, C.t); u.uVis.value = 24000 / fi.nA * (SS.Choque.luz || .7);
    if (caja && !C.cine) { let k = 0; FASES.forEach((f, i) => { if (C.t >= f[0]) k = i; }); if (k !== fase) { fase = k; texto.replaceChildren(h('h3', {}, FASES[k][1]), h('p', {}, SS.fino(FASES[k][2]))); SS.ui.hueco(); } if (document.activeElement !== barra || !C.pausa) barra.value = C.t / C.fin * 1000; salida.textContent = SS.fino(cuando(C.t)); }
  };
  SS.fichas.choque = { k: 'Simulación', f: 'Uno de los futuros posibles de nuestra galaxia.', t: ['Andrómeda y la Vía Láctea se acercan. Durante años se dio por hecho que chocarían dentro de unos 4 500 millones de años. En 2025, un estudio con datos de los telescopios Hubble y Gaia rebajó esa certeza: hay cerca de un 50 % de posibilidades de que ocurra en los próximos 10 000 millones de años.'], v: 'Esto es un cálculo simplificado, no una predicción. Cada punto representa a millones de estrellas y solo siente la gravedad de las dos galaxias. La forma del encuentro cambia mucho con pequeñas diferencias en la velocidad de Andrómeda.' };
})(SS);
