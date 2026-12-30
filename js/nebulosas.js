/* =====================================================================
   NEBULOSAS — nubes de gas fotografiadas por el Hubble y la ESO
   ---------------------------------------------------------------------
   Posición, distancia y tamaño reales. De frente (como se ve desde la
   Tierra) se muestra la fotografía. La profundidad casi nunca se conoce,
   así que al rodearla el volumen es una suposición: cada zona de la foto
   se convierte en una nubecilla colocada a una profundidad inventada.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, { AL } = SS.K, RAD = Math.PI / 180;
  const aditiva = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor };
  let geoN; const N = 150;
  const rejilla = () => { if (geoN) return geoN; const p = new Float32Array(N * N * 3), f = SS.azar(5); for (let i = 0; i < N * N; i++) { p[i * 3] = ((i % N) + f()) / N * 2 - 1; p[i * 3 + 1] = (Math.floor(i / N) + f()) / N * 2 - 1; p[i * 3 + 2] = f(); } geoN = new THREE.BufferGeometry(); geoN.setAttribute('position', new THREE.BufferAttribute(p, 3)); return geoN; };
  const plano = new THREE.PlaneGeometry(2, 2);

  class Nebulosas {
    constructor() {
      this.fondo = new THREE.Scene(); this.lista = [];
      for (const [id, nombre, ar, de, al, ancho, prof, clase, texto, credito] of SS.nebulosas) {
        const n = SS.dirARDec(ar, de), E = V.uni(V.cruz(SS.dirARDec(0, 90), n)), No = V.cruz(n, E), pos = V.esc(n, al * AL), R = ancho * AL / 2, k = 'neb_' + id;
        SS.destinos.set(k, { id: k, nombre, tipo: 'nebulosa', local: true, pos, radio: R, vista: R * 3.1, min: .12, dir: V.esc(n, -1), color: '#e8b9c4', al, ancho, clase, texto, credito });
        this.lista.push({ id: k, pos, R, n, E, No, prof, capa: /planetaria|supernova|Burbuja/.test(clase) ? 1 : 0, tex: null, plano: null, nube: null });
      }
    }
    crear(o) {
      o.tex = SS.Tex.mapa(o.id, { srgb: true, fijo: true }); const u = o.u = { uRel: { value: new THREE.Vector3() }, uE: { value: new THREE.Vector3(...o.E) }, uN: { value: new THREE.Vector3(...o.No) }, uZ: { value: new THREE.Vector3(...o.n) }, uMapa: o.tex.u, uVis: { value: 0 }, uFr: { value: 1 }, uProf: { value: o.prof }, uCapa: { value: o.capa }, uPix: { value: .001 }, uPpx: { value: 1 }, uMax: { value: 200 } };
      const borde = `float borde(vec2 p){ return smoothstep(1., .80, max(abs(p.x), abs(p.y)))*smoothstep(1.22, .88, length(p)); }`;
      o.plano = new THREE.Mesh(plano, new THREE.ShaderMaterial(Object.assign({ uniforms: u, side: THREE.DoubleSide, vertexShader: `uniform vec3 uRel, uE, uN; varying vec2 vP; void main(){ vP = position.xy; vec3 X = uRel + uE*position.x + uN*position.y; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*X, 1.); }`, fragmentShader: `uniform sampler2D uMapa; uniform float uVis, uFr; varying vec2 vP; ${borde} void main(){ vec3 c = texture2D(uMapa, vec2(.5 - .5*vP.x, .5 - .5*vP.y)).rgb; gl_FragColor = vec4(c*1.15*uVis*uFr*borde(vP), 1.); }` }, aditiva)));
      o.nube = new THREE.Points(rejilla(), new THREE.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: SS.GL.base + `uniform sampler2D uMapa; uniform vec3 uRel, uE, uN, uZ; uniform float uVis, uFr, uProf, uCapa, uPix, uPpx, uMax; varying vec3 vC; ${borde}
        void main(){
          vec2 p = position.xy; vec3 c = textureLod(uMapa, vec2(.5 - .5*p.x, .5 - .5*p.y), 3.4).rgb; float l = dot(c, vec3(.3,.5,.2)), r = length(p); vec3 h = azar3(vec3(float(gl_VertexID%512), float(gl_VertexID/512), 3.));
          float g = (h.x + h.y + h.z)/1.5 - 1., zc = sqrt(max(.02, .82 - r*r))*(h.x < .5 ? -1. : 1.)*mix(.55, 1.05, h.y), zn = .75*ruido(vec3(p*2.1, 4.)) + .35*ruido(vec3(p*5.3, 9.)) + .30*g; float z = uProf*mix(zn, zc, uCapa);
          vec3 X = uRel + uE*p.x + uN*p.y + uZ*z; float d = length(X), s = (8.5/${N}.)*mix(1., 1.9, h.z)/(d*uPix); if (l < .004) { gl_Position = vec4(2.,2.,2.,1.); gl_PointSize = 0.; return; }
          float s1 = clamp(s, 1.5*uPpx, uMax); gl_PointSize = s1; vC = c*(1.-uFr)*uVis*borde(p)*.052*min(1., s*s/(s1*s1))*smoothstep(.02, .30, d); gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*X, 1.); }`, fragmentShader: `varying vec3 vC; void main(){ vec2 p = gl_PointCoord*2.-1.; float r = dot(p,p); gl_FragColor = vec4(vC*exp(-r*2.6)*smoothstep(1.,.5,r), 1.); }` }, aditiva)));
      o.listo = false; for (const m of [o.plano, o.nube]) { m.frustumCulled = m.visible = false; this.fondo.add(m); } Promise.all([o.plano, o.nube].map(m => SS.motor.compilar(m, this.fondo))).then(() => { o.listo = true; });
    }
    preparar(id) { const o = this.lista.find(x => x.id === id); if (o && !o.plano) this.crear(o); }
    actualizar(ctx) {
      let alguna = false; for (const o of this.lista) {
        const rel = V.res(o.pos, ctx.cam), d = V.mod(rel), px = o.R / (d * ctx.pix), foco = ctx.foco === o.id, vis = foco ? SS.suave(1.5, 10, px) : SS.suave(26, 90, px) * SS.suave(8, 5, d / o.R + 0) + SS.suave(60, 200, px) * SS.suave(40, 20, d / o.R), del = V.dot(rel, ctx.frente) + o.R * 1.8 > 0;
        if (vis <= .002 || !del) { if (o.plano) o.plano.visible = o.nube.visible = false; if (o.tex && o.tex.nivel > 0 && !foco) o.tex.soltar(); continue; } if (!o.plano) this.crear(o); alguna = true;
        o.tex.pedir(px > 300 && ctx.calidad ? '2k' : '1k'); const c = -V.dot(rel, o.n) / d * -1, fr = SS.suave(.80, .975, c) * SS.suave(1.0, 1.9, d / o.R); o.u.uRel.value.set(rel[0] / o.R, rel[1] / o.R, rel[2] / o.R); o.u.uVis.value = Math.min(1, vis); o.u.uFr.value = fr; o.u.uPix.value = ctx.pix; o.u.uPpx.value = ctx.ppx; o.u.uMax.value = ctx.calidad > 1 ? 420 : 200; o.plano.visible = o.listo && fr > .003; o.nube.visible = o.listo && fr < .997;
      }
      this.visible = alguna;
    }
  }
  SS.Nebulosas = Nebulosas;
})(SS);
