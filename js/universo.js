/* =====================================================================
   UNIVERSO — cientos de miles de galaxias reales y la red cósmica
   ---------------------------------------------------------------------
   2MRS: todas las galaxias brillantes hasta ~600 millones de años luz.
   2dFGRS: dos «cuñas» profundas del cielo.  SDSS DR16Q: cuásares.
   La red cósmica que rellena el resto es una SIMULACIÓN (espectro
   Lambda-CDM y aproximación de Zel'dóvich) y se puede apagar.
   Distancias comóviles con H0 = 67,7 km/s/Mpc y materia = 0,311.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, MPC = SS.K.PC * 1e6;
  SS.comovil = z => { let s = 0; const n = 400, h = z / n; for (let i = 0; i < n; i++) { const x = (i + .5) * h; s += h / Math.sqrt(.311 * (1 + x) ** 3 + 9e-5 * (1 + x) ** 4 + .689); } return 299792.458 / 67.7 * s; };
  /* edad del universo (miles de millones de años) cuando salió la luz con corrimiento z */
  SS.edadEn = z => { let s = 0; const a1 = 1 / (1 + z), n = 600; for (let i = 0; i < n; i++) { const a = (i + .5) / n * a1; s += a1 / n / (a * Math.sqrt(.311 / a ** 3 + 9e-5 / a ** 4 + .689)); } return s * 977.8 / 67.7; };

  /* cúmulos y grandes estructuras: nombre, AR, Dec, distancia Mpc, radio Mpc */
  const EST = [
    ['cvirgo', 'Cúmulo de Virgo', 187.3, 12.7, 16.7, 1.7], ['cfornax', 'Cúmulo de Fornax', 54.6, -35.5, 19.5, 1.4], ['ccentauro', 'Cúmulo de Centauro', 192.2, -41.3, 52, 2], ['chidra', 'Cúmulo de Hidra', 159.2, -27.5, 56, 2], ['cnorma', 'Cúmulo de Norma (Gran Atractor)', 243.9, -60.9, 68, 2.4], ['cperseo', 'Cúmulo de Perseo', 49.95, 41.51, 73.6, 2.6], ['ccoma', 'Cúmulo de Coma', 194.95, 27.98, 99, 3], ['cleo', 'Cúmulo de Leo (Abell 1367)', 176.15, 19.77, 94, 2.2], ['chercules', 'Cúmulo de Hércules', 241.3, 17.75, 157, 2.6], ['cshapley', 'Supercúmulo de Shapley', 202, -31.5, 200, 16], ['cboreal', 'Supercúmulo de la Corona Boreal', 230.7, 27.7, 315, 12], ['muralla', 'Gran Muralla de Sloan', 190, 1, 325, 45], ['bootes', 'Vacío de Bootes', 218, 46, 215, 45],
  ];
  /* objetos muy lejanos: nombre, AR, Dec, corrimiento al rojo */
  const LEJ = [['3c273', 'Cuásar 3C 273', 187.2779, 2.0524, .158], ['ton618', 'TON 618', 187.1042, 31.4768, 2.219], ['ulas1342', 'ULAS J1342+0928', 205.5337, 9.4774, 7.54], ['gnz11', 'GN-z11', 189.1061, 62.242, 10.6], ['jades14', 'JADES-GS-z14-0', 53.0829, -27.8556, 14.18], ['momz14', 'MoM-z14', 150.0933, 2.2732, 14.44]];

  const aditiva = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
  const fPunto = `varying vec3 vC; void main(){ vec2 p = gl_PointCoord*2.-1.; float a = exp(-dot(p,p)*2.4)*smoothstep(1.05,.6,dot(p,p)); gl_FragColor = vec4(vC*a, 0.); }`;
  const PROY = `gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*(r/d*100.), 1.);`;

  class Universo {
    constructor(galaxias) {
      this.fondo = new THREE.Scene(); this.u = { uCam: { value: new THREE.Vector3() }, uPix: { value: .001 }, uPpx: { value: 1 }, uMax: { value: 180 }, uD: { value: 0 } }; this.capas = {}; this.pedidos = {}; this.gal = galaxias;
      for (const [id, nombre, ar, de, mpc, r] of EST) SS.destinos.set(id, { id, nombre, tipo: 'cumulo', pos: V.esc(SS.dirARDec(ar, de), mpc * MPC), radio: r * MPC, vista: r * (r > 10 ? 5 : 2.3) * MPC, min: .02, mpc, color: '#e9c9a0' });
      for (const [id, nombre, ar, de, z] of LEJ) { const mpc = SS.comovil(z); SS.destinos.set(id, { id, nombre, tipo: 'cuasar', pos: V.esc(SS.dirARDec(ar, de), mpc * MPC), radio: .02 * MPC, vista: 2600 * MPC, min: 1, mpc, z, color: '#f3b7a4' }); }
      SS.destinos.set('grupolocal', { id: 'grupolocal', nombre: 'Grupo Local', tipo: 'cumulo', pos: V.esc(SS.dirARDec(10.68, 41.27), .39 * MPC), radio: 1 * MPC, vista: 1.75 * MPC, dir: V.uni(V.sum(V.uni(V.cruz(SS.dirARDec(10.68, 41.27), [0, 0, 1])), [0, 0, .42])), min: .001, mpc: .39, color: '#cfe0ff' });
      SS.destinos.set('laniakea', { id: 'laniakea', nombre: 'Laniakea', tipo: 'cumulo', pos: V.esc(SS.dirARDec(200, -45), 40 * MPC), radio: 80 * MPC, vista: 330 * MPC, min: .0005, mpc: 40, color: '#f0d7a8' });
      SS.destinos.set('observable', { id: 'observable', nombre: 'Universo observable', tipo: 'universo', pos: [0, 0, 0], radio: 13877 * MPC, vista: 34500 * MPC, min: .00001, color: '#f0b98a' });
      this.lej = LEJ; this.est = EST;
    }
    pedir(nombre, f) { if (this.pedidos[nombre]) return; this.pedidos[nombre] = true; SS.pedirDato(nombre).then(D => { const o = f(D); o.frustumCulled = false; return SS.motor.compilar(o, this.fondo).then(() => { this.capas[nombre] = o; this.fondo.add(o); }); }).catch(e => console.warn(e.message)); }
    /* galaxias de 2MRS: de cerca, cada punto se convierte en una galaxia con forma */
    crear2mrs(D) {
      const n = D.n, pos = SS.f32(D.pos), mk = SS.bytes(D.mk), ti = SS.bytes(D.tipo), a = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = Math.max(1, mk[i]); a[i * 2 + 1] = ti[i]; }
      for (const g of this.gal.lista) { if (g.d.id === 'vialactea') continue; const p = V.esc(g.d.pos, 1 / MPC), dg = V.mod(p), u = V.esc(p, 1 / dg); for (let i = 0; i < n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], c = x * u[0] + y * u[1] + z * u[2]; if (c <= 0) continue; const d2 = x * x + y * y + z * z; if (c * c > d2 * .9999985 && Math.abs(Math.sqrt(d2) - dg) < Math.max(3, dg * .75)) a[i * 2] = 0; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aG', new THREE.BufferAttribute(a, 2)); this.pos2 = pos; this.atlas = SS.Tex.mapa('gal_atlas', { srgb: true, fijo: true });
      this.u2 = Object.assign({ uAtlas: this.atlas.u, uVis: { value: 1 } }, this.u);
      return new THREE.Points(g, new THREE.ShaderMaterial(Object.assign({ uniforms: this.u2, vertexShader: SS.GL.base + `attribute vec2 aG; uniform vec3 uCam; uniform float uPix, uPpx, uMax, uVis, uD; varying vec3 vC; varying vec4 vO; varying float vS, vT;
        void main(){ if (aG.x < .5) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; } vec3 r = position - uCam; float d = max(length(r),1e-6), MK = -(aG.x/20.+15.), T = aG.y-10., R = clamp(.0175*pow(10., -.152*(MK+24.2)), .002, .06), s = R/(d*uPix); vec3 h = azar3(vec3(float(gl_VertexID%2048), float(gl_VertexID/2048), 5.));
          float q = max(.17, h.y); vO = vec4(cos(h.x*TAU), sin(h.x*TAU), T < -.5 ? mix(1.,.62,h.y) : q, floor(h.z*(T > 8.5 ? 0. : T > 4.5 ? 3. : 7.)) + (T > 8.5 ? 7. : 0.)); if (T > .5 && T < 3.5) vO.w = h.z < .55 ? 3. : (h.z < .8 ? 4. : 2.); vT = T; vS = s;
          vC = T < .5 ? vec3(1.,.80,.57) : (T < 4.5 ? vec3(1.,.88,.74) : mix(vec3(.74,.85,1.), vec3(1.,.93,.80), smoothstep(40.,160.,uD))); float min_ = 1.05*uPpx, ap = clamp(pow(10., -.25*(MK + 2.17147*log(d) + 25. - 8.4)), .05, 1.5), es = mix(.30, .15, smoothstep(60.,500.,uD))*clamp(-(MK+20.5)*.30, .22, 1.7), f = max(s*s/(min_*min_)*.8, mix(ap*mix(1., .34, smoothstep(.05,.4,uD)), es, smoothstep(6.,70.,uD))); vC *= s < min_ ? min(f, 1.5) : 1.; vC *= uVis; gl_PointSize = min(2.*max(s, min_), uMax*2.) + 1.; ${PROY} }`,
        fragmentShader: `uniform sampler2D uAtlas; varying vec3 vC; varying vec4 vO; varying float vS, vT; void main(){ vec2 p = gl_PointCoord*2.-1.; float k; if (vS < 5.) { k = dot(p,p); gl_FragColor = vec4(vC*exp(-k*2.6)*smoothstep(1.05,.6,k), 0.); return; }
          vec2 e = vec2(vO.x*p.x+vO.y*p.y, -vO.y*p.x+vO.x*p.y); float b = length(e*vec2(1.,1.2)); e.y /= vO.z; float r = length(e); if (vT < .5) { float I = exp(-3.67*(sqrt(max(r,1e-4)/.22)-1.))*.24*smoothstep(1.,.5,r); gl_FragColor = vec4(vC*I/(1.+.3*I), 0.); return; }
          vec3 c = vec3(0.); if (r < 1.) { vec2 t = vec2(mod(vO.w,4.), floor(vO.w/4.)); c = textureLod(uAtlas, (t + .5 + e*.485)/vec2(4.,2.), max(log2(126./vS/vO.z*.8), 0.)).rgb; } c += vec3(1.,.82,.6)*exp(-b*b*70.)*.55; gl_FragColor = vec4(c*vC/max(vC.r,.01)*max(vC.r,vC.b)*1.05, 0.); }` }, aditiva)));
    }
    nube(pos, n, esc, norm, vtx, u) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3, norm)); return new THREE.Points(g, new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({ uEsc: { value: esc }, uVis: { value: 1 } }, this.u, u || {}), vertexShader: `uniform vec3 uCam; uniform float uPix, uPpx, uEsc, uVis, uD; varying vec3 vC; ${vtx}`, fragmentShader: fPunto }, aditiva))); }
    crearRed(D) {
      const g = new THREE.InstancedBufferGeometry(), c = []; g.setAttribute('position', new THREE.BufferAttribute(SS.u16(D.pos), 3, true)); g.setAttribute('aD', new THREE.BufferAttribute(SS.bytes(D.den), 1, true)); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) c.push(i, j, k); g.setAttribute('aCel', new THREE.InstancedBufferAttribute(new Float32Array(c), 3)); g.instanceCount = 27;
      this.nRed = D.n; return new THREE.Points(g, new THREE.ShaderMaterial(Object.assign({ uniforms: Object.assign({ uEsc: { value: D.lado }, uVis: { value: 0 }, uHalo: { value: .8 } }, this.u), vertexShader: `attribute vec3 aCel; attribute float aD; uniform vec3 uCam; uniform float uPix, uPpx, uEsc, uVis, uD, uHalo; varying vec3 vC;
        void main(){ vec3 w = (position - .5 + aCel)*uEsc; float rs = length(w), f = smoothstep(130.,240.,rs)*smoothstep(940.,640.,rs)*uVis; bool ha = gl_VertexID%11 == 4 && aD > .56; if (f < .002) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; } vec3 r = w - uCam; float d = length(r), s = ha ? clamp(9./(d*uPix), 7., 22.) : clamp(.75/(d*uPix), 1.5, 5.); if (ha) f *= uHalo*min(1., 12./(s*s)); gl_PointSize = s*uPpx + 1.; vC = mix(vec3(.17,.30,.84), mix(vec3(.38,.46,1.), vec3(.72,.82,1.), smoothstep(.75,1.,aD)), smoothstep(.42,.80,aD))*f*(.12+1.7*aD*aD*aD); ${PROY} }`, fragmentShader: fPunto }, aditiva)));
    }
    crearCmb() {
      const T = this.tCmb = SS.Tex.mapa('cmb', { srgb: true }); T.pedir('4k'); this.uF = { uMapa: T.u, uGal: { value: SS.matGal }, uCam: this.u.uCam, uVis: { value: 0 }, uFuera: { value: 0 } };
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial(Object.assign({}, aditiva, { side: THREE.DoubleSide, uniforms: this.uF, vertexShader: `uniform vec3 uCam; varying vec3 vN, vR; void main(){ vN = normalize(position); vR = vN*13877. - uCam; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*(vR*.001), 1.); }`, fragmentShader: `uniform sampler2D uMapa; uniform mat3 uGal; uniform float uVis, uFuera; varying vec3 vN, vR; void main(){ vec3 n = normalize(vN), d = uGal*n; vec2 uv = vec2(.5 - atan(d.y,d.x)/6.28318530718, .5 - asin(clamp(d.z,-1.,1.))/3.14159265359), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x+.5); dy.x -= floor(dy.x+.5); vec3 c = textureGrad(uMapa, uv, dx, dy).rgb; float mu = dot(n, -normalize(vR)), fr = pow(1.-abs(mu), 2.2); float k = mu > 0. ? uFuera*(.030 + .55*fr) : mix(.15, .055 + .28*fr, uFuera); gl_FragColor = vec4(c*k*uVis, 0.); }` })));
      m.frustumCulled = false; m.renderOrder = -5; SS.motor.compilar(m, this.fondo).then(() => { this.cmb = m; this.fondo.add(m); });
    }
    actualizar(ctx) {
      const c = V.esc(ctx.cam, 1 / MPC), D = V.mod(c); this.visible = D > .02; if (!this.visible) return; this.u.uCam.value.set(...c); this.u.uPix.value = ctx.pix; this.u.uPpx.value = ctx.ppx; this.u.uMax.value = ctx.calidad > 1 ? 160 : 80; this.u.uD.value = D; const q = ctx.calidad, K = this.capas, S = SS.suave;
      if (D > .02) this.pedir('galaxias2mrs', d => this.crear2mrs(d)); if (K.galaxias2mrs) { this.u2.uVis.value = S(.03, .5, D) * S(9000, 1800, D) / (1 + (D / 1100) ** 1.7); K.galaxias2mrs.visible = this.u2.uVis.value > 0; if (D > 1) this.atlas.pedir('1k'); }
      if (D > 25) { this.pedir('galaxias2df', d => this.nube(SS.i16(d.pos), d.n, d.esc, true, `void main(){ vec3 r = position*uEsc*1.00003 - uCam; float d = length(r), s = clamp(.03/(d*uPix), 1.7, 6.); gl_PointSize = s*uPpx + 1.; vC = mix(vec3(1.,.90,.70), vec3(1.,.52,.34), smoothstep(.04,.62,length(position)))*mix(.7,1.2,fract(float(gl_VertexID)*.618))*.20*uVis; ${PROY} }`));
        if (SS.opc.redSimulada !== false) this.pedir('redcosmica', d => this.crearRed(d)); }
      if (D > 350) this.pedir('cuasares', d => this.nube(SS.i16(d.pos), d.n, d.esc, true, `void main(){ vec3 r = position*uEsc*1.00003 - uCam; float d = length(r); gl_PointSize = 1.9*uPpx + 1.; vC = mix(vec3(.55,.66,1.), vec3(1.,.55,.38), smoothstep(.22,.85,length(position)))*.34*uVis; ${PROY} }`));
      if (K.galaxias2df) { const v = S(40, 260, D) * S(26000, 5000, D); K.galaxias2df.material.uniforms.uVis.value = v / (1 + (D / 900) ** 1.5); K.galaxias2df.visible = v > 0; K.galaxias2df.geometry.setDrawRange(0, q ? Infinity : 45000); }
      if (K.cuasares) { const v = S(500, 3000, D); K.cuasares.material.uniforms.uVis.value = v * .85 / (1 + (D / 9000) ** 1.6); K.cuasares.visible = v > 0; K.cuasares.geometry.setDrawRange(0, q ? Infinity : 35000); }
      if (K.redcosmica) { const v = SS.opc.redSimulada === false ? 0 : S(35, 210, D) * S(16000, 3800, D), fr = q > 1 ? 1 : q ? .32 : .12; K.redcosmica.visible = v > .001; K.redcosmica.geometry.setDrawRange(0, Math.round(this.nRed * fr)); K.redcosmica.material.uniforms.uVis.value = v * SS.lim(innerHeight * ctx.ppx / 1080, .5, 1.3) * ((SS.Cine && SS.Cine.activo ? 1.45 : .85) / (1 + (D / 420) ** 1.7)) / Math.pow(fr, .7); }
      if (D > 1200 && !this.tCmb) this.crearCmb(); if (this.cmb) { this.uF.uVis.value = S(1500, 9000, D); this.uF.uFuera.value = S(13000, 17000, D); this.cmb.visible = this.uF.uVis.value > 0; }
    }
    /* galaxia de 2MRS más cercana a un punto de la pantalla (para poder pulsarla) */
    buscar(ctx, x, y) { if (!this.pos2) return null; const u = SS.rayo(x, y), c = this.u.uCam.value, p = this.pos2; let m = .99994, r = null; for (let i = 0; i < p.length; i += 3) { const a = p[i] - c.x, b = p[i + 1] - c.y, e = p[i + 2] - c.z, d = Math.sqrt(a * a + b * b + e * e), k = (a * u[0] + b * u[1] + e * u[2]) / d; if (k > m) { m = k; r = [p[i], p[i + 1], p[i + 2]]; } } return r; }
  }
  SS.Universo = Universo;
})(SS);
