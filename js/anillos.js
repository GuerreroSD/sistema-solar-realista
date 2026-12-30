/* =====================================================================
   ANILLOS — perfiles medidos y luz calculada como en una nube delgada
   ---------------------------------------------------------------------
   Saturno: opacidad medida por la Voyager 2 (una muestra cada 5 km) y
   color de Cassini. Los demás se construyen con los radios, anchuras y
   opacidades publicados. Los muy tenues van reforzados para poder verse
   (el factor aparece en la ficha del planeta).
   ===================================================================== */
(function (SS) {
  'use strict';
  const hechos = {}, V = SS.V3;
  /* [radio km, anchura km, opacidad normal] ; difusos: [desde, hasta, opacidad] */
  const TABLAS = {
    jupiter: { r0: 92000, r1: 226000, max: .02, col: [.62, .45, .34], polvo: 1, refuerzo: 900, difusos: [[92000, 122500, 1e-6], [122500, 129130, 5.9e-6], [129130, 181350, 1e-7], [129130, 221900, 3e-8]], finos: [] },
    urano: { r0: 37000, r1: 52000, max: 2.5, col: [.075, .073, .074], difusos: [[37000, 39500, .0008]], finos: [[41837, 2, .3], [42234, 3, .4], [42570, 3.2, .3], [44718, 7.5, .5], [45661, 9, .28], [47175, 2.4, .22], [47627, 4.2, .8], [48300, 5.2, .45], [50023, 2, .1], [51149, 58, 1.5]] },
    neptuno: { r0: 40900, r1: 63600, max: .25, col: [.16, .12, .10], polvo: .6, refuerzo: 25, difusos: [[40900, 42900, 9e-5], [53250, 57200, 1.4e-4]], finos: [[53200, 113, .003], [57200, 80, .0012], [62932, 40, .0045]], arcos: true },
    haumea: { r0: 2150, r1: 2420, max: 1.2, col: [.42, .40, .38], difusos: [], finos: [[2287, 70, .5]] },
    quaoar: { r0: 2400, r1: 4300, max: 1.2, col: [.28, .22, .19], difusos: [], finos: [[2520, 10, .4], [4057, 60, .12]] },
    cariclo: { r0: 380, r1: 415, max: 1.2, col: [.30, .28, .26], difusos: [], finos: [[391, 7, .4], [405, 3, .06]] },
  };
  function perfil(id) {
    if (hechos[id]) return hechos[id]; if (id === 'tierra') { const s = perfil('saturno'), k = 6378.1 / 60268; return hechos[id] = Object.assign({}, s, { r0: s.r0 * k, r1: s.r1 * k }); } let r0, r1, n, tau, col, mx, pol = 0;
    if (id === 'saturno') { const a = SS.datos.anillos.saturno; r0 = a.r0; r1 = a.r1; n = a.n; mx = 3; tau = SS.bytes(a.tau); col = SS.bytes(a.color); }
    else {
      const T = TABLAS[id], k = T.refuerzo || 1; r0 = T.r0; r1 = T.r1; n = 4096; mx = T.max; pol = T.polvo || 0; const dr = (r1 - r0) / n, t = new Float32Array(n), az = SS.azar(r0 | 0);
      for (const [a, b, o] of T.difusos) for (let i = 0; i < n; i++) { const r = r0 + (i + .5) * dr, w = (b - a) * .08; t[i] += o * k * SS.suave(a - w, a + w, r) * SS.suave(b + w * .4, b - w * .4, r) * (.85 + .3 * az()); }
      for (const [c, w, o] of T.finos) { const i0 = (c - r0) / dr, h = Math.max(w / dr / 2, .5), m = Math.min(1, w / dr / (2 * h)); for (let i = Math.floor(i0 - h - 1); i <= i0 + h + 1; i++) if (i >= 0 && i < n) t[i] = Math.max(t[i], o * k * m * SS.suave(h + 1, h - .5, Math.abs(i + .5 - i0))); }
      tau = new Uint8Array(n); col = new Uint8Array(n * 3); const s = T.col.map(x => Math.round(255 * (1.055 * Math.pow(x, 1 / 2.4) - .055))); for (let i = 0; i < n; i++) { tau[i] = Math.round(255 * Math.sqrt(Math.min(1, t[i] / mx))); col.set(s, i * 3); }
    }
    const d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = col[i * 3]; d[i * 4 + 1] = col[i * 3 + 1]; d[i * 4 + 2] = col[i * 3 + 2]; d[i * 4 + 3] = tau[i]; }
    const t = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat, THREE.UnsignedByteType); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    return hechos[id] = { t, r0, r1, mx, pol, arcos: id === 'neptuno' ? 1 : 0 };
  }
  const F = SS.GL.base + SS.GL.anillos + /* glsl */`
  #include <logdepthbuf_pars_fragment>
  varying vec3 vRel; uniform vec3 uRad, uCam, uSol, uLuz; uniform float uSolAng, uPix, uPolvo, uArcos, uGiro;
  void main(){
    #include <logdepthbuf_fragment>
    float dist = length(vRel); vec3 V = vRel/dist, P = uCam + vRel; float r = length(P.xy), dr = length(vec2(dFdx(r), dFdy(r))); if (r < uAni.x || r > uAni.y) discard;
    vec4 a = anilloEn(r, dr); float tau = tauDe(a.a);
    if (uArcos > 0. && r > 62700.) { float g = mod(degrees(atan(P.y,P.x)) + uGiro, 360.); float k = 0.; k += exp(-pow((g-20.)/4.8,2.)) + .9*exp(-pow((g-33.)/2.,2.)) + .8*exp(-pow((g-36.5)/1.4,2.)) + .7*exp(-pow((g-47.)/2.2,2.)) + .5*exp(-pow((g-53.)/1.2,2.)); tau *= 1. + 14.*k; }
    /* estructura fina que el perfil no resuelve: ondas radiales y grumos alargados por la rotación */
    if (dr < 4. && tau > .02) { float n = ruido(vec3(r*.55, 0., 1.)) + .7*ruido(vec3(r*1.9, 3., 2.))*smoothstep(1.4,.3,dr) + .5*ruido(vec3(r*7., 5., 2.))*smoothstep(.4,.08,dr); tau *= 1. + .28*n*smoothstep(4.,1.,dr); if (dr < .35) { float an = atan(P.y,P.x)*r; tau *= 1. + .5*ruido(vec3((r + an*.42)*11., an*1.4, 4.))*smoothstep(.35,.05,dr); } }
    if (tau < 1e-5) discard; float mv = max(abs(V.z), .004), ms = max(abs(uSol.z), .0015); bool ilum = uCam.z*uSol.z > 0.; float cs = clamp(dot(-V, uSol),-1.,1.), al = acos(cs);
    float I = ilum ? ms/(ms+mv)*(1.-exp(-tau*(1./ms+1./mv))) : (abs(ms-mv) < 1e-3 ? tau/ms*exp(-tau/ms) : ms/(ms-mv)*(exp(-tau/ms)-exp(-tau/mv)));
    float fr = pow(max(.5-.5*cs,0.), 1.), dl = exp(-tau*2.5), P1 = (1.05 + .55*exp(-al/.12) - .28*smoothstep(0.,2.6,al)), P2 = .25 + 9.*pow(fr, 9.), Ph = mix(P1, P1*.35 + P2*.55, max(uPolvo, .45*dl));
    /* luz que se dispersa varias veces dentro del anillo B: la cara oscura no es negra del todo */
    vec3 c = a.rgb*Ph*(I*1.45 + (ilum ? .10*(1.-exp(-tau)) : .035*exp(-tau*.55)*(1.-exp(-tau*2.))));
    vec3 p = P/uRad, l = uSol/uRad; float ll = length(l); l /= ll; float t = -dot(p,l); float sh = 1.; if (t > 0.) { float b = length(p + l*t), w = max(t/ll*uSolAng/uRad.x, dr/uRad.x) + 1e-4; sh = smoothstep(1.-w, 1.+w, b); }
    vec3 pl = vec3(0.); { float rr = r/uRad.x; pl = a.rgb*(1.-exp(-tau/mv))*.030/(rr*rr)*smoothstep(-.35,.6, dot(normalize(P), uSol)); }
    gl_FragColor = vec4((c*sh + pl)*uLuz, 1.-exp(-tau/mv));
  }`;
  class Anillos {
    constructor(id, def, uP) {
      const p = this.p = perfil(id); this.u = { uAnillo: { value: p.t }, uAni: { value: new THREE.Vector4(p.r0, p.r1, p.mx, 1) }, uPolvo: { value: p.pol }, uArcos: { value: p.arcos }, uGiro: { value: 0 }, uRad: uP.uRad, uCam: uP.uCam, uSol: uP.uSol, uLuz: uP.uLuz, uSolAng: uP.uSolAng, uPix: uP.uPix, uRot: uP.uRot };
      this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 24, 24), new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, fragmentShader: F, vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        uniform vec3 uCam; uniform vec4 uAni; uniform mat3 uRot; varying vec3 vRel; void main(){ vRel = vec3(position.xy*uAni.y*1.001, 0.) - uCam; vec4 mv = vec4(mat3(viewMatrix)*(uRot*vRel), 1.); gl_Position = projectionMatrix*mv;
        #include <logdepthbuf_vertex>
        }` })); this.malla.frustumCulled = false; this.malla.renderOrder = 10;
    }
    actualizar(d) { this.u.uGiro.value = -(d * 820.1194) % 360; }
  }
  Anillos.uniformes = id => { const p = perfil(id); return { uAnillo: { value: p.t }, uAni: { value: new THREE.Vector4(p.r0, p.r1, p.mx, id === 'saturno' ? 1 : 0) } }; };
  Anillos.TABLAS = TABLAS; SS.Anillos = Anillos;
})(SS);
