/* =====================================================================
   ACABADO — alto rango dinámico, halo de luz y revelado final
   ---------------------------------------------------------------------
   La escena se dibuja con luz real (sin recortar los brillos). Después
   se añade el halo que produce cualquier ojo u objetivo, el resplandor
   del Sol y una curva de revelado de tipo fotográfico (ACES).
   ===================================================================== */
(function (SS) {
  'use strict';
  let ren, W = 0, H = 0, esc, niv = [], mB, mS, mF; const N = 6;
  const op = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false };
  const mat = (f, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: SS.GL.vertPantalla, fragmentShader: f });
  function iniciar(r) {
    ren = r;
    mB = mat(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float uPri;
      vec3 q(vec2 o){ vec3 c = texture(t, vUv + o*px).rgb; c = min(c, vec3(60.)); if (uPri > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 1.5, l)*.85 + .15; c /= 1. + l*.06; } return c; }
      void main(){ vec3 a = q(vec2(0.))*.125, b = (q(vec2(-1.,-1.))+q(vec2(1.,-1.))+q(vec2(-1.,1.))+q(vec2(1.,1.)))*.125, c = (q(vec2(-2.,0.))+q(vec2(2.,0.))+q(vec2(0.,-2.))+q(vec2(0.,2.)))*.0625, d = (q(vec2(-2.,-2.))+q(vec2(2.,-2.))+q(vec2(-2.,2.))+q(vec2(2.,2.)))*.03125; gl_FragColor = vec4(a+b+c+d, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, uPri: { value: 0 } });
    mS = mat(`varying vec2 vUv; uniform sampler2D t, t2; uniform vec2 px; uniform float k;
      void main(){ vec3 s = vec3(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) s += texture(t, vUv + vec2(i,j)*px).rgb*(i == 0 ? 2. : 1.)*(j == 0 ? 2. : 1.); gl_FragColor = vec4(texture(t2, vUv).rgb + s/16.*k, 1.); }`, { t: { value: null }, t2: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .85 } });
    mF = mat(SS.GL.base + `varying vec2 vUv; uniform sampler2D tE, tB; uniform vec2 uSol, uRes; uniform vec4 uGla; uniform vec3 uGlaC; uniform float uHalo, uSem, uFund;
      vec3 rrt(vec3 v){ vec3 a = v*(v+.0245786)-.000090537, b = v*(.983729*v+.4329510)+.238081; return a/b; }
      vec3 aces(vec3 c){ c = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c; c = rrt(c); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c, 0., 1.); }
      void main(){
        vec3 c = texture(tE, vUv).rgb; c = max(c, 0.) + texture(tB, vUv).rgb*uHalo;
        if (uGla.x > 0.) { vec2 d = (vUv - uSol)*vec2(uRes.x/uRes.y, 1.); float r = length(d), an = atan(d.y, d.x); float f = uGla.y; float g = .55*exp(-r/(.020*f)) + .115*exp(-r/(.10*f)) + .022*exp(-r/(.42*f)); float ry = pow(.5+.5*ruido(vec3(cos(an)*7., sin(an)*7., 3.)), 3.)*.7 + pow(.5+.5*ruido(vec3(cos(an)*23., sin(an)*23., 9.)), 4.); g += ry*.10*exp(-r/(.085*f)); c += uGlaC*g*uGla.x; }
        vec2 z = vUv - .5; c *= 1. - .16*dot(z,z)*2.; c = aces(c*1.28); c = mix(c*12.92, 1.055*pow(max(c,vec3(1e-5)), vec3(1./2.4)) - .055, step(.0031308, c));
        vec3 n = azar3(vec3(gl_FragCoord.xy, uSem)); c += (n.x + n.y - 1.)/255.; gl_FragColor = vec4(c*uFund, 1.); }`, { tE: { value: null }, tB: { value: null }, uSol: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2(1, 1) }, uGla: { value: new THREE.Vector4() }, uGlaC: { value: new THREE.Vector3(1, .95, .88) }, uHalo: { value: .06 }, uSem: { value: 0 }, uFund: { value: 1 } });
  }
  function tamano(w, h, muestras) {
    if (w === W && h === H && esc && esc.samples === muestras) return; W = w; H = h; if (esc) esc.dispose(); niv.forEach(n => { n.a.dispose(); n.b.dispose(); }); niv = [];
    esc = new THREE.WebGLRenderTarget(w, h, Object.assign({}, op, { depthBuffer: true, samples: muestras })); let a = w, b = h; for (let i = 0; i < N; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); niv.push({ a: new THREE.WebGLRenderTarget(a, b, op), b: new THREE.WebGLRenderTarget(a, b, op), w: a, h: b }); }
  }
  /* gla: { x, y (0..1), fuerza, tam, color } */
  function revelar(gla, seg) {
    mB.uniforms.uPri.value = 1; let src = esc.texture, sw = W, sh = H; for (let i = 0; i < N; i++) { mB.uniforms.t.value = src; mB.uniforms.px.value.set(1 / sw, 1 / sh); SS.pase(ren, mB, niv[i].a); src = niv[i].a.texture; sw = niv[i].w; sh = niv[i].h; mB.uniforms.uPri.value = 0; }
    for (let i = N - 2; i >= 0; i--) { mS.uniforms.t.value = i === N - 2 ? niv[N - 1].a.texture : niv[i + 1].b.texture; mS.uniforms.t2.value = niv[i].a.texture; mS.uniforms.px.value.set(1 / niv[i + 1].w, 1 / niv[i + 1].h); SS.pase(ren, mS, niv[i].b); }
    const u = mF.uniforms; u.tE.value = esc.texture; u.tB.value = niv[0].b.texture; u.uRes.value.set(W, H); u.uSem.value = Math.floor(seg * 60) % 997; if (gla) { u.uSol.value.set(gla.x, gla.y); u.uGla.value.set(gla.fuerza, gla.tam, 0, 0); if (gla.color) u.uGlaC.value.set(...gla.color); } else u.uGla.value.x = 0; SS.pase(ren, mF, null);
  }
  SS.Post = { iniciar, tamano, revelar, get escena() { return esc; }, fundido(x) { mF.uniforms.uFund.value = x; } };
})(SS);
