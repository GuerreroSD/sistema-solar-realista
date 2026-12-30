/* =====================================================================
   ÓRBITAS — cintas finas que pasan exactamente por cada cuerpo
   ---------------------------------------------------------------------
   Se dibuja la elipse (o hipérbola) osculadora: la que seguiría el cuerpo
   si solo lo atrajera su astro central. Los vértices se calculan en la
   tarjeta gráfica como diferencia respecto a la posición actual, para no
   perder precisión al acercarse.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3; let geo;
  function cinta(n) {
    if (geo) return geo; const p = new Float32Array((n + 1) * 6), ix = []; for (let i = 0; i <= n; i++) { const t = i / n * 2 - 1; p.set([t, 1, 0, t, -1, 0], i * 6); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } }
    geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setIndex(ix); return geo;
  }
  const vs = `#include <common>
  #include <logdepthbuf_pars_vertex>
  uniform vec3 uP, uQ, uRel; uniform float uE0, uGrosor, uPix, uHip, uFmax; varying float vS, vL, vD;
  void main(){
    float t = position.x, d = sign(t)*pow(abs(t), 2.4)*(uHip > 0. ? 1. : PI); vec3 X, T;
    if (uHip > 0.) { float F = clamp(uE0 + d*(d > 0. ? max(uFmax-uE0,.001) : max(uFmax+uE0,.001)), -uFmax, uFmax), h = (F-uE0)*.5, m = (F+uE0)*.5; X = uP*(-2.*sinh(m)*sinh(h)) + uQ*(2.*cosh(m)*sinh(h)); T = -uP*sinh(F) + uQ*cosh(F); vL = .35; }
    else { float s = sin(d*.5), m = uE0 + d*.5; X = uP*(-2.*sin(m)*s) + uQ*(2.*cos(m)*s); T = -uP*sin(uE0+d) + uQ*cos(uE0+d); vL = d < 0. ? 1. + d/PI2 : d/PI2; }     // brillo: más intenso justo detrás del cuerpo
    X = mat3(viewMatrix)*(uRel + X); T = normalize(mat3(viewMatrix)*T); vec3 n = cross(T, normalize(X)); float ln = length(n); n = ln > 1e-5 ? n/ln : vec3(0.,1.,0.); vD = length(X); vS = position.y;
    X += n*position.y*(uGrosor*.5+.6)*uPix*vD; vec4 mv = vec4(X, 1.); gl_Position = projectionMatrix*mv;
    #include <logdepthbuf_vertex>
  }`;
  const fs = `#include <logdepthbuf_pars_fragment>
  uniform vec3 uColor; uniform float uAlfa, uGrosor, uCerca; varying float vS, vL, vD;
  void main(){
    #include <logdepthbuf_fragment>
    float b = abs(vS)*(uGrosor*.5+.6), a = smoothstep(uGrosor*.5+.6, uGrosor*.5-.5, b)*uAlfa*mix(.20, 1., vL*vL)*smoothstep(uCerca*.35, uCerca, vD); if (a < .002) discard; gl_FragColor = vec4(uColor*a, a*.4);
  }`;
  class Orbita {
    constructor(color) {
      const v = () => ({ value: new THREE.Vector3() }); this.u = { uP: v(), uQ: v(), uRel: v(), uE0: { value: 0 }, uGrosor: { value: 1.3 }, uPix: { value: .001 }, uHip: { value: 0 }, uFmax: { value: 3 }, uColor: { value: new THREE.Color(color).convertSRGBToLinear() }, uAlfa: { value: .5 }, uCerca: { value: 1 } };
      this.obj = new THREE.Mesh(cinta(420), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: vs.replace('#include <common>', '#include <common>\n'), fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.obj.frustumCulled = false; this.obj.renderOrder = 15; this.a = 0;
    }
    /* r, v: posición y velocidad respecto al centro (km, km/día) ; gm en km³/día² */
    fijar(r, v, gm) { this.o = SS.Efem.osculadora(r, v, gm); return this.o; }
    actualizar(ctx, rel, r, alfa, cerca) {
      const o = this.o, u = this.u; if (!o) return; this.a = alfa; this.obj.visible = alfa > .004; if (!this.obj.visible) return;
      if (o.e < 1) { const b = o.a * Math.sqrt(1 - o.e * o.e), P = V.esc(o.P, o.a), Q = V.esc(o.Q, b); u.uP.value.set(...P); u.uQ.value.set(...Q); u.uE0.value = Math.atan2(V.dot(r, o.Q) / b, V.dot(r, o.P) / o.a + o.e); u.uHip.value = 0; }
      else { const a = Math.abs(o.a), b = a * Math.sqrt(o.e * o.e - 1); u.uP.value.set(...V.esc(o.P, a)); u.uQ.value.set(...V.esc(o.Q, b)); u.uE0.value = Math.asinh(V.dot(r, o.Q) / b); u.uHip.value = 1; u.uFmax.value = Math.acosh(Math.max(1.01, (70 * SS.K.UA / a + 1) / o.e)); }
      u.uRel.value.set(...rel); u.uPix.value = ctx.pix; u.uAlfa.value = alfa; u.uCerca.value = Math.max(cerca, 1e-3); u.uGrosor.value = 1.25 * ctx.ppx;
    }
  }
  SS.Orbita = Orbita;
})(SS);
