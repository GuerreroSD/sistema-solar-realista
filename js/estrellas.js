/* =====================================================================
   CIELO — 119 625 estrellas reales en 3D, Vía Láctea y constelaciones
   ---------------------------------------------------------------------
   Cada estrella está en su posición real (catálogo HYG, distancias de
   Hipparcos), así que al viajar cambian su brillo aparente y la forma de
   las constelaciones. El resplandor de fondo es el mapa de la NASA hecho
   con 1 700 millones de estrellas de Gaia.
   ===================================================================== */
(function (SS) {
  'use strict';
  const PC = SS.K.PC, V = SS.V3;
  /* matriz ecuatorial J2000 -> galáctica; E2G es la misma partiendo de la eclíptica */
  const G = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]];
  const e = 23.4392911 * Math.PI / 180, ce = Math.cos(e), se = Math.sin(e);
  const E2G = G.map(f => [f[0], f[1] * ce + f[2] * se, -f[1] * se + f[2] * ce]);
  SS.aGalactica = v => E2G.map(f => V.dot(f, v));
  SS.deGalactica = v => [0, 1, 2].map(k => E2G[0][k] * v[0] + E2G[1][k] * v[1] + E2G[2][k] * v[2]);
  SS.matGal = new THREE.Matrix3().set(...E2G[0], ...E2G[1], ...E2G[2]);
  /* AR (°), declinación (°) -> vector unitario eclíptico */
  SS.dirARDec = (ar, de) => SS.Efem.polo(ar, de);
  SS.dirGal = (l, b) => { const q = Math.PI / 180, c = Math.cos(b * q); return SS.deGalactica([c * Math.cos(l * q), c * Math.sin(l * q), Math.sin(b * q)]); };

  SS.GLpunto = /* glsl */`
  varying vec3 vC; varying float vR, vI, vK;
  /* F: flujo relativo ; devuelve tamaño en píxeles. El perfil se mide en píxeles de la página: una estrella brilla igual en cualquier pantalla */
  float puntoTam(float F, float ppx){ float s; if (F <= 1.) { vI = pow(F, .72); s = 2.3; } else { vI = pow(F, .58); s = 2.*sqrt(1.84*(pow(vI/.016, .625) - 1.)); s = mix(2.3, s, min(1., log2(F)*.5)); } s = min(s, 52.); vR = s*ppx; vK = max(ppx, 1.); return vR + 1.; }`;
  SS.GLpuntoF = /* glsl */`
  varying vec3 vC; varying float vR, vI, vK;
  void main(){ vec2 p = (gl_PointCoord*2.-1.)*(vR+1.)*.5/vK; float r2 = dot(p,p), R = vR*.5/vK, c = exp(-r2/1.15); float a = vI*(vI > 1. ? pow(1. + r2/1.84, -1.6) : c)*smoothstep(1., .55, sqrt(r2)/(R+.5/vK));
    #ifdef PROF
      #include <logdepthbuf_fragment>
    #endif
    gl_FragColor = vec4(vC*a + vec3(.25)*a*c*step(1.4,vI), 0.); }`;
  const aditiva = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };

  class Cielo {
    constructor() {
      this.escena = new THREE.Scene(); const D = SS.datos.estrellas, n = D.n, pos = SS.f32(D.pos), mg = SS.i16(D.mag), ci = SS.bytes(D.ci), col = new Uint8Array(n * 3), M = new Float32Array(n);
      for (let i = 0; i < n; i++) { const bv = (ci[i] - 40) / 50, T = 4600 * (1 / (.92 * bv + 1.7) + 1 / (.92 * bv + .62)), c = SS.colorTemp(T); for (let k = 0; k < 3; k++) col[i * 3 + k] = Math.round(255 * Math.pow(c[k], 1.05)); M[i] = mg[i] / 1000; }
      this.n = n; this.pos = pos; this.M = M; this.ci = ci; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aM', new THREE.BufferAttribute(M, 1)); g.setAttribute('aC', new THREE.BufferAttribute(col, 3, true));
      this.uE = { uCam: { value: new THREE.Vector3() }, uLim: { value: 3.1 }, uPpx: { value: 1 }, uBri: { value: 1 }, uOculta: { value: -1 } };
      this.puntos = new THREE.Points(g, new THREE.ShaderMaterial(Object.assign({ uniforms: this.uE, vertexShader: SS.GLpunto + `attribute float aM; attribute vec3 aC; uniform vec3 uCam; uniform float uLim, uPpx, uBri; uniform int uOculta;
        void main(){ if (gl_VertexID == uOculta) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; } vec3 r = position - uCam; float d = max(length(r), 1e-7), m = aM + 2.17147241*log(d) - 5., F = exp(-.92103404*(m - uLim)); if (F < .0012) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; } gl_PointSize = puntoTam(F, uPpx); vI *= uBri; vC = aC; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*(r/d*100.), 1.); }`, fragmentShader: SS.GLpuntoF }, aditiva)));
      this.puntos.frustumCulled = false; this.puntos.renderOrder = 2; this.escena.add(this.puntos);
      /* Vía Láctea panorámica */
      this.via = SS.Tex.mapa('via_lactea', { srgb: false }); this.uV = { uMapa: this.via.u, uGal: { value: SS.matGal }, uBri: { value: 1 } };
      this.fondo = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial(Object.assign({ uniforms: this.uV, side: THREE.BackSide, vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.); }`, fragmentShader: `varying vec3 vD; uniform sampler2D uMapa; uniform mat3 uGal; uniform float uBri;
        void main(){ vec3 d = normalize(uGal*vD); vec2 uv = vec2(.5 - atan(d.y,d.x)/6.28318530718, .5 - asin(clamp(d.z,-1.,1.))/3.14159265359), dx = dFdx(uv), dy = dFdy(uv); dx.x -= floor(dx.x+.5); dy.x -= floor(dy.x+.5); vec3 c = pow(textureGrad(uMapa, uv, dx, dy).rgb, vec3(2.6)); c = max(c - .0012, 0.); gl_FragColor = vec4(c*uBri, 0.); }` }, aditiva)));
      this.fondo.frustumCulled = false; this.fondo.renderOrder = 1; this.escena.add(this.fondo);
      /* constelaciones: líneas entre estrellas reales */
      const seg = [], sk = []; this.cons = SS.datos.constelaciones.lista; this.cons.forEach((c, i) => { c.k = i; if (SS.nombreCons && SS.nombreCons[c.id]) c.es = SS.nombreCons[c.id]; }); for (const c of this.cons) for (let k = 0; k < c.s.length; k += 2) { sk.push(c.k, c.k); const a = c.s[k] * 3, b = c.s[k + 1] * 3; seg.push(pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2]); }
      const gl = new THREE.BufferGeometry(); gl.setAttribute('position', new THREE.BufferAttribute(new Float32Array(seg), 3)); gl.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(sk), 1)); this.uC = { uCam: this.uE.uCam, uA: { value: 0 }, uSel: { value: -1 }, uOtras: { value: .3 } };
      this.lineas = new THREE.LineSegments(gl, new THREE.ShaderMaterial(Object.assign({ uniforms: this.uC, vertexShader: `attribute float aK; uniform vec3 uCam; uniform float uSel, uOtras; varying float vF; void main(){ vec3 r = position - uCam; float d = length(r); vF = smoothstep(.0, .2, d)*(uSel < 0. ? 1. : abs(aK-uSel) < .5 ? 2.3 : uOtras); gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*(r/max(d,1e-6)*100.), 1.); }`, fragmentShader: `uniform float uA; varying float vF; void main(){ gl_FragColor = vec4(vec3(.30,.46,.72)*uA*vF, 0.); }` }, aditiva)));
      this.lineas.frustumCulled = false; this.lineas.renderOrder = 3; this.escena.add(this.lineas);
      const ALIAS = { Ran: 'Épsilon Eridani', Keid: '40 Eridani' }; this.nombres = SS.datos.constelaciones.nombres.map(x => ({ nombre: ALIAS[x[0]] || x[0], i: x[1], mag: x[2], al: x[3], esp: x[4], con: x[5], bv: x[6], p: [pos[x[1] * 3], pos[x[1] * 3 + 1], pos[x[1] * 3 + 2]], M: M[x[1]] }));
      this.aCons = 0;
    }
    /* estrella más brillante cerca de un punto de la pantalla */
    buscar(ctx, x, y) {
      const u = SS.rayo(x, y), c = V.esc(ctx.cam, 1 / PC), p = this.pos, M = this.M, lim = Math.cos(14 * ctx.pix * ctx.ppx); let b = 1e9, r = -1;
      for (let i = 0; i < this.n; i++) { const a = p[i * 3] - c[0], e = p[i * 3 + 1] - c[1], f = p[i * 3 + 2] - c[2], d2 = a * a + e * e + f * f, d = Math.sqrt(d2), k = (a * u[0] + e * u[1] + f * u[2]) / d; if (k < lim) continue; const m = M[i] + 2.17147 * Math.log(d) - 5; if (m > 7.2) continue; const s = m + 5 * Math.sqrt(Math.max(0, (1 - k) / (1 - lim))); if (s < b) { b = s; r = i; } } return r;
    }
    actualizar(ctx) {
      const c = V.esc(ctx.cam, 1 / PC), d = V.mod(c); this.uE.uCam.value.set(...c); this.uE.uPpx.value = ctx.ppx; const tenue = ctx.atenuaCielo; this.uE.uBri.value = SS.opc.estrellas * tenue * SS.suave(6e4, 6e3, d) * (1 - (ctx.agujero || 0)); this.puntos.visible = d < 6e4;
      /* desde fuera, las estrellas del catálogo forman una burbuja: se sube la sensibilidad para verla entera */
      this.uE.uLim.value = 3.1 + 1.4 * SS.suave(200, 4000, d) + 4.6 * SS.suave(90, 800, d) * SS.suave(5200, 1700, d);
      this.uE.uLim.value += ctx.telescopio; const f = SS.suave(3200, 260, d); this.uV.uBri.value = .42 * SS.opc.estrellas * tenue * f * SS.suave(1.5, 15, SS.Cam.cam.fov) * (1 - .97 * (ctx.totalidad || 0)); this.fondo.visible = f > 0; if (this.fondo.visible) this.via.pedir(ctx.calidad > 1 ? '8k' : ctx.calidad > 0 ? '4k' : '4k');
      const fc = SS.destinos.get(ctx.foco); this.aCons += ((SS.opc.constelaciones || fc && fc.tipo === 'constelacion' ? .55 : 0) - this.aCons) * Math.min(1, ctx.dt * 5); this.uC.uSel.value = fc && fc.tipo === 'constelacion' ? fc.k : -1; this.uC.uOtras.value += ((SS.Cam.cam.obs || SS.Cam.cam.vuelo && d < .5 ? .3 : 0) - this.uC.uOtras.value) * Math.min(1, ctx.dt * 4); this.uC.uA.value = this.aCons * (fc && fc.tipo === 'constelacion' ? 1 : SS.suave(3000, 500, d)); this.lineas.visible = this.aCons > .01;
    }
  }
  SS.Cielo = Cielo;

  /* planetas, lunas y asteroides lejanos: puntos con su magnitud real */
  class Luceros {
    constructor(max) {
      this.max = max; const g = this.g = new THREE.BufferGeometry(); this.p = new Float32Array(max * 3); this.m = new Float32Array(max); this.c = new Float32Array(max * 3); const A = (n, a, k) => { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); }; A('position', this.p, 3); A('aM', this.m, 1); A('aC', this.c, 3);
      this.u = { uLim: { value: 3.1 }, uPpx: { value: 1 }, uBri: { value: 1 } };
      this.obj = new THREE.Points(g, new THREE.ShaderMaterial({ defines: { PROF: 1 }, uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        ` + SS.GLpunto + `attribute float aM; attribute vec3 aC; uniform float uLim, uPpx, uBri; void main(){ float F = min(exp(-.92103404*(aM - uLim)), 4096.); gl_PointSize = puntoTam(F, uPpx); vI *= uBri; vC = aC; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*position, 1.);
        #include <logdepthbuf_vertex>
        }`, fragmentShader: `#include <logdepthbuf_pars_fragment>
        ` + SS.GLpuntoF })); this.obj.frustumCulled = false; this.obj.renderOrder = 30; this.n = 0;
    }
    empezar() { this.n = 0; }
    poner(rel, mag, c) { const i = this.n; if (i >= this.max) return; this.p[i * 3] = rel[0]; this.p[i * 3 + 1] = rel[1]; this.p[i * 3 + 2] = rel[2]; this.m[i] = mag; this.c[i * 3] = c[0]; this.c[i * 3 + 1] = c[1]; this.c[i * 3 + 2] = c[2]; this.n++; }
    cerrar(ctx) { this.g.setDrawRange(0, this.n); for (const k of ['position', 'aM', 'aC']) this.g.attributes[k].needsUpdate = true; this.u.uPpx.value = ctx.ppx; this.u.uBri.value = SS.opc.estrellas * (1 - .985 * (ctx.dia || 0)); }
  }
  SS.Luceros = Luceros;
})(SS);
