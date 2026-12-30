/* =====================================================================
   GALAXIAS — la Vía Láctea y sus vecinas, dibujadas en volumen
   ---------------------------------------------------------------------
   Cada galaxia espiral es un disco con espesor: la luz y el polvo salen
   de una fotografía real vista de frente (corregida de inclinación) y se
   integran a lo largo de cada rayo, por eso de canto aparece la banda
   oscura de polvo. Posición, tamaño e inclinación son los medidos.
   La Vía Láctea usa la ilustración científica de NASA/JPL-Caltech
   (R. Hurt): nadie la ha fotografiado desde fuera.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, PC = SS.K.PC, KPC = PC * 1e3, MPC = PC * 1e6, RAD = Math.PI / 180;

  /* id, nombre, AR°, Dec°, distancia Mpc, diámetro kpc, mapa, inclinación°, ángulo de posición°, extra
     mapa 'e' = elíptica o esferoidal (extra.q = achatamiento) */
  const G = [
    ['andromeda', 'Andrómeda (M31)', 10.6847, 41.2688, .778, 46.6, 'sb', 77, 35, { bul: [.17, .075] }],
    ['triangulo', 'Galaxia del Triángulo (M33)', 23.4621, 30.6600, .84, 18.7, 'm33', 54, 23],
    ['gnm', 'Gran Nube de Magallanes', 80.894, -69.756, .0499, 9.9, 'gnm', 34, 150, { esp: .05, bul: [.3, .02], br: 1.15 }],
    ['pnm', 'Pequeña Nube de Magallanes', 13.187, -72.829, .0624, 5.8, 'pnm', 62, 45, { esp: .14, bul: [.3, .02], br: 1.1 }],
    ['m32', 'M32', 10.6743, 40.8652, .763, 2.4, 'e', 0, 170, { q: .75, br: 1.2 }],
    ['m110', 'M110', 10.0921, 41.6853, .81, 5.2, 'e', 0, 170, { q: .52, br: .55 }],
    ['ngc147', 'NGC 147', 8.3005, 48.5089, .71, 3, 'e', 0, 28, { q: .58, br: .35 }], ['ngc185', 'NGC 185', 9.7415, 48.3374, .62, 2.6, 'e', 0, 43, { q: .77, br: .45 }],
    ['ngc6822', 'Galaxia de Barnard (NGC 6822)', 296.2404, -14.8034, .50, 2.2, 'irr', 50, 10, { esp: .12, br: .6 }],
    ['ic10', 'IC 10', 5.0723, 59.3038, .72, 1.9, 'irr', 45, 130, { esp: .15, br: .7 }], ['ic1613', 'IC 1613', 16.1992, 2.1178, .75, 3.5, 'irr', 38, 50, { esp: .12, br: .4 }], ['wlm', 'Wolf-Lundmark-Melotte', .4923, -15.4609, .97, 3.2, 'irr', 74, 4, { esp: .14, br: .5 }],
    ['sagden', 'Enana de Sagitario', 283.8313, -30.5453, .026, 5.2, 'e', 0, 100, { q: .38, br: .16 }], ['fornax', 'Enana de Fornax', 39.9971, -34.4492, .143, 1.6, 'e', 0, 41, { q: .70, br: .25 }], ['escultor', 'Enana de Escultor', 15.0388, -33.7089, .086, .9, 'e', 0, 99, { q: .68, br: .22 }],
    ['leo1', 'Leo I', 152.1171, 12.3064, .254, .9, 'e', 0, 79, { q: .79, br: .25 }], ['leo2', 'Leo II', 168.37, 22.1517, .233, .7, 'e', 0, 12, { q: .87, br: .2 }], ['draco', 'Enana del Dragón', 260.0517, 57.9153, .076, .6, 'e', 0, 89, { q: .69, br: .14 }], ['osamenor', 'Enana de la Osa Menor', 227.2854, 67.2225, .076, .7, 'e', 0, 53, { q: .44, br: .14 }], ['sextante', 'Enana del Sextante', 153.2625, -1.6147, .086, 1, 'e', 0, 56, { q: .65, br: .12 }], ['carinad', 'Enana de Carina', 100.4029, -50.9661, .105, .6, 'e', 0, 65, { q: .67, br: .14 }],
    ['m81', 'Galaxia de Bode (M81)', 148.8882, 69.0653, 3.63, 29.4, 'sb', 59, 157], ['m82', 'Galaxia del Cigarro (M82)', 148.9685, 69.6797, 3.53, 12.5, 'irr', 80, 65, { esp: .07, br: 1.5 }],
    ['ngc253', 'Galaxia del Escultor (NGC 253)', 11.888, -25.2883, 3.5, 27, 'm83', 78, 52], ['cena', 'Centaurus A (NGC 5128)', 201.3651, -43.0191, 3.8, 30, 'e', 0, 35, { q: .78, br: 1, banda: 1 }],
    ['m83', 'Molinillo austral (M83)', 204.2538, -29.8658, 4.7, 17.5, 'm83', 24, 44], ['m94', 'M94', 192.7212, 41.1203, 4.66, 15, 'sb', 35, 105], ['m64', 'Ojo Negro (M64)', 194.1821, 21.6827, 5.3, 16.5, 'sb', 60, 115, { polvo: 2.2 }],
    ['ngc4565', 'Galaxia de la Aguja (NGC 4565)', 189.0866, 25.9877, 12.7, 58, 'sb', 87.5, 136, { polvo: 1.6 }], ['m101', 'Galaxia del Molinete (M101)', 210.8023, 54.349, 6.7, 52, 'm101', 18, 39],
    ['m51', 'Galaxia del Remolino (M51)', 202.4696, 47.1952, 8.58, 23.5, 'm51', 22, 4, { rt: 9.5 }], ['ngc5195', 'NGC 5195', 202.4983, 47.2661, 8.62, 9, 'e', 0, 80, { q: .8, br: .9 }], ['m63', 'Galaxia del Girasol (M63)', 198.9555, 42.0293, 8.9, 30, 'm74', 57, 105],
    ['m104', 'Galaxia del Sombrero (M104)', 189.9976, -11.6231, 9.55, 32, 'sb', 84, 90, { bul: [.42, .20], polvo: 2.6, br: 1.0, alto: .72 }], ['m74', 'Galaxia Fantasma (M74)', 24.1739, 15.7836, 9.8, 29, 'm74', 9, 25], ['m66', 'M66', 170.0626, 12.9915, 10, 29, 'n1300', 62, 173], ['m106', 'M106', 184.7396, 47.304, 7.6, 41, 'sb', 68, 150],
    ['m77', 'M77 (Cetus A)', 40.6696, -.0133, 14, 30, 'sb', 40, 70], ['m87', 'M87 (Virgo A)', 187.7059, 12.3911, 16.4, 42, 'e', 0, 160, { q: .92, br: 1.25 }], ['m49', 'M49', 187.445, 8.0004, 17.1, 46, 'e', 0, 155, { q: .81, br: 1.1 }], ['m60', 'M60', 190.9167, 11.5526, 16.8, 37, 'e', 0, 105, { q: .81, br: 1.05 }], ['m86', 'M86', 186.5493, 12.9462, 16.8, 42, 'e', 0, 130, { q: .65, br: .9 }], ['m100', 'M100', 185.7289, 15.8223, 17, 36, 'm101', 30, 30],
    ['ngc1300', 'NGC 1300', 49.9208, -19.4111, 18.7, 34, 'n1300', 48, 106], ['ngc1232', 'NGC 1232', 47.4396, -20.5792, 18.4, 40, 'n1232', 30, 108], ['ngc1365', 'Gran Galaxia Barrada (NGC 1365)', 53.4015, -36.1404, 18.6, 60, 'n1300', 40, 32], ['ngc1316', 'Fornax A (NGC 1316)', 50.6738, -37.2082, 19, 60, 'e', 0, 50, { q: .7, br: 1 }],
    ['ngc4889', 'NGC 4889 (cúmulo de Coma)', 195.0338, 27.977, 99, 73, 'e', 0, 80, { q: .66, br: 1.1 }], ['ngc1275', 'Perseus A (NGC 1275)', 49.9507, 41.5117, 73, 48, 'e', 0, 110, { q: .78, br: 1.1, banda: .5 }], ['ic1101', 'IC 1101', 227.7337, 5.7445, 350, 240, 'e', 0, 25, { q: .55, br: .9 }],
  ];

  const vert = `uniform vec3 uRel; uniform mat3 uEje; uniform float uH; varying vec3 vP; void main(){ vP = uRel + uEje*vec3(position.xy, position.z*uH); gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*vP, 1.); }`;
  const disco = SS.GL.base + /* glsl */`
  uniform vec3 uRel, uTono; uniform mat3 uEje; uniform float uH, uPix, uTam, uBri, uVis, uPolvo, uEsp, uSem; uniform vec2 uBul; uniform sampler2D uMapa; varying vec3 vP;
  /* integral exacta de un perfil sech² vertical en un tramo del rayo */
  float columna(float za, float zb, float ds, float h){ float u = clamp(za/h,-18.,18.), v = clamp(zb/h,-18.,18.), d = v-u; if (abs(d) < .05) { float c = cosh(.5*(u+v)); return ds/(2.*h*c*c); } return ds*(tanh(v)-tanh(u))/(2.*h*d); }
  void main(){
    vec3 d = normalize(vP)*uEje, o = -(uRel*uEje); float z = abs(d.z) < 1e-6 ? 1e-6 : d.z;
    float A = max(dot(d.xy,d.xy), 1e-7), B = dot(o.xy,d.xy), D = B*B - A*(dot(o.xy,o.xy)-1.); if (D <= 0.) discard; D = sqrt(D);
    float a = (-uH-o.z)/z, b = (uH-o.z)/z, t0 = max(max((-B-D)/A, min(a,b)), 0.), t1 = min((-B+D)/A, max(a,b)); if (t1 <= t0) discard;
    float dt = (t1-t0)/float(PASOS), j = azar1(gl_FragCoord.xy + uSem), ta = t0, tc = -o.z/z; vec3 S = vec3(0.), T = vec3(1.);
    for (int i = 0; i <= PASOS; i++) {
      float tb = min(t1, t0 + dt*(float(i)+j)), ds = tb-ta; if (ds <= 0.) continue; float ts = clamp(tc, ta, tb); vec3 p = o + d*ts; float r = length(p.xy), ro = r/uBul.x, bu = exp(-ro*ro);
      float hu = max(ts*uPix, ts == tc ? 0. : ds*.28*sqrt(A)); vec4 m = textureLod(uMapa, vec2(.5+.5*p.x, .5-.5*p.y), max(log2(max(hu*uTam*.5, 1e-3)), 0.));
      float za = o.z+z*ta, zb = o.z+z*tb, q = columna(za, zb, ds, uEsp*(.75+.5*r) + uBul.y*bu)*smoothstep(uH, uH*.45, abs(.5*(za+zb))), qd = columna(za, zb, ds, uEsp*.36);
      vec3 ext = vec3(.70,1.,1.42)*max(m.a-.25,0.)*1.3333*uPolvo*qd*(1.-.75*bu), k = exp(-ext); S += T*m.rgb*q*mix((1.-k)/max(ext, vec3(1e-5)), vec3(1.), step(ext, vec3(1e-4))); T *= k; ta = tb;
    }
    S *= uBri*uTono; S /= 1. + .42*luma(S); gl_FragColor = vec4(S*uVis, (1. - dot(T, vec3(.3333)))*uVis);
  }`;
  const elip = SS.GL.base + /* glsl */`
  uniform vec3 uRel, uEli, uCol; uniform mat3 uEje; uniform float uBri, uVis, uBanda; varying vec3 vP;
  void main(){ vec3 d = normalize(vP)*uEje, o = -(uRel*uEje), os = o/uEli, e = normalize(d/uEli); float tm = -dot(os,e), b = length(os + e*tm); if (b > 1.) discard; float w = smoothstep(-.35,.35,tm);
    float I = exp(-3.67*(sqrt(max(b,1e-5)/.20) - 1.))*.30*smoothstep(1.,.55,b); vec3 c = uCol*I*uBri; c /= 1. + .30*luma(c); float al = 0.;
    if (uBanda > 0.) { vec3 n = normalize(vec3(.25,.95,.18)); float t = -dot(o,n)/dot(d,n); vec3 p = o + d*t; float r = length(p), k = 2.6*exp(-pow((r-.17)/.075,2.))*(.65+.8*fbm(p*17.,4)); vec3 T = exp(-vec3(.6,1.,1.5)*max(k,0.)*uBanda); c *= mix(vec3(1.), T, .72); c += vec3(.35,.45,.75)*k*.05*uBanda; }
    gl_FragColor = vec4(c*w*uVis, 0.); }`;
  const capa = { transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
  const caja = new THREE.BoxGeometry(2, 2, 2);

  /* ejes de un disco visto desde la Tierra: eje mayor en el ángulo de posición y la inclinación dada */
  function ejesCielo(ar, de, inc, ap) {
    const n = SS.dirARDec(ar, de), polo = SS.dirARDec(0, 90), E = V.uni(V.cruz(polo, n)), N = V.cruz(n, E), c = Math.cos(ap * RAD), s = Math.sin(ap * RAD), m = V.sum(V.esc(N, c), V.esc(E, s)), q = V.sum(V.esc(N, -s), V.esc(E, c));
    const z = V.uni(V.sum(V.esc(n, -Math.cos(inc * RAD)), V.esc(q, Math.sin(inc * RAD)))), x = m; return { x, y: V.cruz(z, x), z, n, N, E };
  }
  SS.ejesCielo = ejesCielo;
  const m3 = e => new THREE.Matrix3().set(e.x[0], e.y[0], e.z[0], e.x[1], e.y[1], e.z[1], e.x[2], e.y[2], e.z[2]);

  const pasosDe = c => (c > 1 ? 40 : c ? 26 : 16), material = (g, pasos) => new THREE.ShaderMaterial(Object.assign({ defines: g.d.mapa === 'e' ? {} : { PASOS: pasos }, uniforms: g.u, vertexShader: vert, fragmentShader: g.d.mapa === 'e' ? elip : disco }, capa));

  class Galaxia {
    constructor(d) {
      this.d = d; const v = x => ({ value: x }); this.u = { uRel: v(new THREE.Vector3()), uEje: v(m3(d.ejes)), uH: v(d.alto || .34), uPix: v(.001), uBri: v(d.br || 1), uVis: v(1), uPolvo: v(d.polvo || 1), uEsp: v(d.esp || .017), uSem: v(0), uBul: v(new THREE.Vector2(...(d.bul || [.13, .055]))), uTono: v(new THREE.Vector3(...(d.tono || [1, 1, 1]))) };
      if (d.mapa === 'e') { const q = d.q || .8; Object.assign(this.u, { uEli: v(new THREE.Vector3(1, q, (1 + q) / 2)), uCol: v(new THREE.Vector3(1, .80, .56)), uBanda: v(d.banda || 0) }); this.u.uH.value = 1; }
      else { this.tex = SS.Tex.mapa('gal_' + d.mapa, { srgb: true, fijo: true }); this.u.uMapa = this.tex.u; this.u.uTam = this.tex.ancho; }
      this.mat = null; this.malla = null;
    }
    crear(pasos) { this.pasos = pasos; if (this.mat) this.mat.dispose(); this.mat = material(this, pasos); if (!this.malla) { this.malla = new THREE.Mesh(caja, this.mat); this.malla.frustumCulled = false; } else this.malla.material = this.mat; }
  }

  class Galaxias {
    constructor() {
      this.fondo = new THREE.Scene(); this.lista = [];
      const via = this.via = { id: 'vialactea', nombre: 'Vía Láctea', pos: SS.centroGal, R: 16.76 * KPC, mapa: 'via', bul: [.17, .058], esp: .0125, polvo: 2.1, br: 1.15, tono: [1.10, 1, .84], ejes: { x: SS.deGalactica([0, -1, 0]), y: SS.deGalactica([1, 0, 0]), z: SS.deGalactica([0, 0, 1]) } };
      this.lista.push(new Galaxia(via)); SS.destinos.set('vialactea', { id: 'vialactea', nombre: 'Vía Láctea', tipo: 'galaxia', pos: SS.centroGal, radio: 15 * KPC, vista: 44 * KPC, dir: SS.deGalactica([-.62, -.42, .60]), min: .002, color: '#c9d4f0' });
      for (const [id, nombre, ar, de, mpc, kpc, mapa, inc, ap, ex = {}] of G) {
        const ejes = ejesCielo(ar, de, inc, ap), pos = V.esc(ejes.n, mpc * MPC), R = ex.rt ? ex.rt * KPC : kpc * .5 * KPC * (mapa === 'e' ? 1.7 : 1.12); this.lista.push(new Galaxia(Object.assign({ id, nombre, pos, R, mapa, ejes }, ex)));
        SS.destinos.set(id, { id, nombre, tipo: 'galaxia', pos, radio: kpc * .5 * KPC, vista: kpc * 1.75 * KPC, dir: V.uni(V.sum(V.esc(ejes.n, -1), V.esc(ejes.x, .12))), min: .15, ar, de, mpc, kpc, enana: kpc < 4, color: mapa === 'e' ? '#f0d9b8' : '#c3d2f2' });
      }
      /* nubes de estrellas sueltas de la Vía Láctea (se cargan al alejarse) */
      this.uN = { uRel: { value: new THREE.Vector3() }, uEje: { value: m3(via.ejes) }, uPpx: { value: 1 }, uVis: { value: 0 } }; this.nubes = null; this.pidiendo = false;
    }
    /* compila por adelantado, sin parar el dibujo, lo que hará falta al salir de la galaxia */
    preparar(calidad) {
      if (this.prep) return this.prep; const v = this.lista[0], e = this.lista.find(g => g.d.mapa === 'e'), p = pasosDe(calidad);
      this.muestras = [...[...new Set([p, Math.min(24, p), 12])].map(n => material(v, n)), material(e, 0)].map(m => new THREE.Mesh(caja, m)); return this.prep = Promise.all(this.muestras.map(m => SS.motor.compilar(m, this.fondo))).then(() => { this.listas = true; });
    }
    cargarNubes() {
      if (this.pidiendo) return; this.pidiendo = true;
      SS.pedirDato('galaxia3d').then(D => {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(SS.i16(D.pos), 3)); g.setAttribute('aC', new THREE.BufferAttribute(SS.bytes(D.col), 4, true));
        const n = new THREE.Points(g, new THREE.ShaderMaterial(Object.assign({}, capa, { side: THREE.FrontSide, uniforms: this.uN, vertexShader: `attribute vec4 aC; uniform vec3 uRel; uniform mat3 uEje; uniform float uPpx, uVis; varying vec3 vC; void main(){ vec3 r = uRel + uEje*(position/32000.); float d = length(r), k = aC.a*aC.a*.62/(d*d+.05), s = clamp(1.5*sqrt(k)*2.2, 1.35, 4.2); gl_PointSize = s*uPpx + 1.; vC = aC.rgb*min(k*2.4/(s*s), 1.1)*uVis; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*r, 1.); }`, fragmentShader: `varying vec3 vC; void main(){ vec2 p = gl_PointCoord*2.-1.; float a = exp(-dot(p,p)*2.6); gl_FragColor = vec4(vC*a, 0.); }` })));
        n.frustumCulled = false; return SS.motor.compilar(n, this.fondo).then(() => { this.nubes = n; this.fondo.add(n); });
      }).catch(e => console.warn(e.message));
    }
    actualizar(ctx) {
      if (SS.Choque && SS.Choque.activo) { this.visible = false; return; }   // en la simulación solo salen las dos galaxias que chocan
      const solo = SS.YSi && SS.YSi.gal, dS = V.mod(ctx.cam) / PC, vis = solo ? .85 * SS.suave(-.10, -.24, ctx.solAlt ?? -1) : SS.suave(380, 3300, dS), pasos = pasosDe(ctx.calidad); this.visible = vis > 0 && !(ctx.agujero > .999); if (this.visible && !this.listas) { this.preparar(ctx.calidad); this.visible = false; } if (!this.visible) { for (const g of this.lista) if (g.malla) g.malla.visible = false; if (this.nubes) this.nubes.visible = false; return; }
      const orden = []; for (const g of this.lista) {
        const d = g.d, rel = V.res(d.pos, ctx.cam), D = V.mod(rel), px = d.R / (Math.max(D - d.R, d.R * .1) * ctx.pix), del = V.dot(rel, ctx.frente) + d.R * 1.5 > 0; if (px < 1.1 || !del || solo && d.id !== solo) { if (g.malla) g.malla.visible = false; if (g.tex && g.tex.nivel > 0 && px < 40) g.tex.soltar(); continue; }
        const N = px < 60 ? 12 : px < 240 ? Math.min(24, pasos) : pasos; if (!g.malla) { g.crear(N); this.fondo.add(g.malla); } else if (g.pasos !== N && g.d.mapa !== 'e') g.crear(N);
        if (g.tex) g.tex.pedir(px > 420 && ctx.calidad ? '2k' : '1k'); g.u.uRel.value.set(rel[0] / d.R, rel[1] / d.R, rel[2] / d.R); g.u.uPix.value = ctx.pix; g.u.uSem.value = Math.floor(ctx.seg * 24) % 64 * 7; const cl = V.mod(V.res(ctx.cam, d.pos)) / d.R; g.u.uVis.value = vis * SS.suave(1.1, 3, px); g.u.uBri.value = (d.br || 1) * SS.mez(.55, 1, SS.suave(.5, 1.6, cl)) * (d.id === 'vialactea' ? SS.mez(.05, 1, SS.suave(0, .03, cl)) : 1); g.malla.visible = true; orden.push([D, g]);
      }
      orden.sort((a, b) => b[0] - a[0]).forEach((x, i) => { x[1].malla.renderOrder = 100 + i; });
      const v = this.lista[0]; if (v.malla && v.malla.visible) { this.cargarNubes(); if (this.nubes) { const D = V.mod(V.res(ctx.cam, v.d.pos)) / v.d.R; this.nubes.visible = D < 14; this.uN.uRel.value.copy(v.u.uRel.value); this.uN.uPpx.value = ctx.ppx; this.uN.uVis.value = vis * SS.suave(14, 5, D) * (ctx.calidad ? 1 : .8); this.nubes.geometry.setDrawRange(0, ctx.calidad > 1 ? Infinity : ctx.calidad ? 40000 : 15000); this.nubes.renderOrder = v.malla.renderOrder + .5; } } else if (this.nubes) this.nubes.visible = false;
    }
  }
  SS.Galaxias = Galaxias; SS.Galaxias.CATALOGO = G;
})(SS);
