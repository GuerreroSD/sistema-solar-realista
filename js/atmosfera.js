/* =====================================================================
   ATMÓSFERAS — tablas precalculadas en la tarjeta gráfica
   ---------------------------------------------------------------------
   Modelo de dispersión de Rayleigh y Mie. Para cada planeta con aire se
   calculan una vez dos tablas: la transmitancia hacia el espacio y la
   luz dispersada varias veces (método de Hillaire, 2020).
   Los coeficientes están en 1/km y las alturas de escala en km.
   ===================================================================== */
(function (SS) {
  'use strict';
  const v3 = (a, b, c) => new THREE.Vector3(a, b, c);
  /* rs: radio del suelo ; h: espesor ; R: Rayleigh ; M/A: Mie dispersión y absorción ; O: capa absorbente [coef, centro, semiancho] ; g ; k: refuerzo visual */
  SS.AIRE = {
    tierra: { h: 100, HR: 8.4, HM: 1.2, R: [.005802, .013558, .0331], M: [.0022, .0022, .0022], A: [.0003, .0003, .0003], O: [.00065, .001881, .000085], oc: 25, oa: 15, g: .8, suelo: .12 },
    venus: { h: 45, HR: 5.2, HM: 4.4, R: [.0010, .0018, .0030], M: [.030, .028, .023], A: [.0002, .0012, .0050], O: [0, 0, 0], oc: 20, oa: 10, g: .72, suelo: .75, sobre: 0 },
    marte: { h: 95, HR: 11.1, HM: 10.2, R: [.00006, .00013, .00029], M: [.0042, .0039, .0034], A: [.00012, .00055, .00140], O: [0, 0, 0], oc: 30, oa: 10, g: .74, dg: .10, suelo: .25 },
    titan: { h: 420, HR: 42, HM: 44, R: [.00012, .00028, .00062], M: [.0135, .0094, .0040], A: [.0002, .0022, .0075], O: [.0, .0, .0], oc: 300, oa: 60, g: .62, suelo: .2 },
    pluton: { h: 220, HR: 45, HM: 48, R: [.0000045, .000010, .000024], M: [.000050, .000066, .000092], A: [0, 0, 0], O: [0, 0, 0], oc: 30, oa: 10, g: .55, suelo: .5 },
    triton: { h: 60, HR: 14, HM: 9, R: [.000004, .000009, .00002], M: [.00016, .00018, .00020], A: [0, 0, 0], O: [0, 0, 0], oc: 30, oa: 10, g: .6, suelo: .6 },
    jupiter: { h: 420, HR: 27, HM: 34, R: [.00016, .00036, .00085], M: [.0012, .00105, .0008], A: [.00004, .00012, .0003], O: [0, 0, 0], oc: 50, oa: 20, g: .66, suelo: .5 },
    saturno: { h: 620, HR: 59.5, HM: 72, R: [.00007, .00016, .00037], M: [.00085, .00074, .00054], A: [.00003, .0001, .00024], O: [0, 0, 0], oc: 50, oa: 20, g: .66, suelo: .5 },
    urano: { h: 300, HR: 27.7, HM: 30, R: [.00018, .00042, .0010], M: [.00022, .00026, .00028], A: [.00016, .00002, 0], O: [0, 0, 0], oc: 50, oa: 20, g: .6, suelo: .5 },
    neptuno: { h: 260, HR: 20, HM: 24, R: [.00018, .00042, .0010], M: [.00022, .00027, .0003], A: [.00020, .00003, 0], O: [0, 0, 0], oc: 50, oa: 20, g: .6, suelo: .5 },
  };
  /* Marte visto de pie: el polvo en suspensión de un día corriente, ocho veces más que en los mapas hechos desde órbita */
  SS.AIRE.marte_suelo = Object.assign({}, SS.AIRE.marte, { M: [.0336, .0285, .0250], A: [.0006, .0068, .0120], g: .68, dg: .13 });
  const escena = new THREE.Scene(), camara = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; escena.add(quad);
  SS.pase = (ren, mat, destino) => { quad.material = mat; ren.setRenderTarget(destino); ren.render(escena, camara); };
  const hechas = new Map();

  function uniformes(a, radio) {
    return {
      uAt0: { value: new THREE.Vector4(radio, radio + a.h, a.HR, a.HM) }, uAt1: { value: new THREE.Vector4(a.g, a.oc, a.oa, a.dg || 0) },
      uBR: { value: v3(...a.R) }, uBM: { value: v3(...a.M) }, uBA: { value: v3(...a.A) }, uBO: { value: v3(...a.O) },
    };
  }
  function tablas(ren, id, radio) {
    if (hechas.has(id)) return hechas.get(id);
    const a = SS.AIRE[id], U = uniformes(a, radio), op = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
    const T = new THREE.WebGLRenderTarget(256, 64, op), M = new THREE.WebGLRenderTarget(32, 32, op), previo = ren.getRenderTarget(), auto = ren.autoClear; ren.autoClear = false;
    const mt = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: U, vertexShader: SS.GL.vertPantalla, fragmentShader: SS.GL.base + SS.GL.atmosfera + /* glsl */`
      varying vec2 vUv;
      void main(){
        float H = sqrt(uAt0.y*uAt0.y - uAt0.x*uAt0.x), rho = H*((vUv.y*64.-.5)/63.), r = sqrt(rho*rho + uAt0.x*uAt0.x), a = uAt0.y - r, b = rho + H, d = a + ((vUv.x*256.-.5)/255.)*(b-a);
        float mu = d <= 0. ? 1. : clamp((H*H - rho*rho - d*d)/(2.*r*d), -1., 1.), dt = d/60.; vec3 s = vec3(0.), x, y, e;
        for (int i = 0; i < 60; i++){ float t = (float(i)+.5)*dt; medio(sqrt(r*r + t*t + 2.*r*mu*t) - uAt0.x, x, y, e); s += e*dt; }
        gl_FragColor = vec4(exp(-s), 1.);
      }` });
    SS.pase(ren, mt, T);
    const mm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.assign({ uTrans: { value: T.texture }, uSuelo: { value: a.suelo } }, U), vertexShader: SS.GL.vertPantalla, fragmentShader: SS.GL.base + SS.GL.atmosfera + /* glsl */`
      varying vec2 vUv; uniform sampler2D uTrans; uniform float uSuelo;
      void main(){
        float mus = (vUv.x*32.-.5)/31.*2.-1., r0 = uAt0.x + max(.001,(vUv.y*32.-.5)/31.)*(uAt0.y-uAt0.x)*.999; vec3 L = vec3(sqrt(max(0.,1.-mus*mus)), 0., mus), S2 = vec3(0.), F = vec3(0.);
        for (int k = 0; k < 64; k++){
          float ct = 1.-2.*(float(k)+.5)/64., ph = 2.39996323*float(k), st = sqrt(1.-ct*ct); vec3 V = vec3(st*cos(ph), st*sin(ph), ct), A = vec3(0.,0.,r0);
          float b = r0*ct, cg = r0*r0 - uAt0.x*uAt0.x, dg = b*b - cg, tf = haciaTope(r0, ct); bool toca = dg > 0. && b < 0.; if (toca) tf = max(0., -b - sqrt(dg));
          float dt = tf/20.; vec3 tr = vec3(1.);
          for (int i = 0; i < 20; i++){
            vec3 X = V*((float(i)+.5)*dt) + A; float r = length(X), mu = dot(X,L)/r, mh = -sqrt(max(0.,1.-(uAt0.x*uAt0.x)/(r*r))); vec3 dr, dm, de; medio(r-uAt0.x, dr, dm, de);
            vec3 sg = dr + dm, T = mu > mh ? texture(uTrans, uvTrans(r, mu)).rgb : vec3(0.), q = exp(-de*dt), in1 = (1.-q)/max(de, vec3(1e-9));
            S2 += tr*sg*T*in1/(4.*PI)*(1./64.); F += tr*sg*in1*(1./64.); tr *= q;
          }
          if (toca) { vec3 X = A + V*tf; float mu = dot(normalize(X),L); if (mu > 0.) S2 += tr*texture(uTrans, uvTrans(uAt0.x, mu)).rgb*mu*uSuelo/PI*(1./64.); }
        }
        gl_FragColor = vec4(S2/max(1.-F, vec3(.02)), 1.);
      }` });
    SS.pase(ren, mm, M); ren.setRenderTarget(previo); ren.autoClear = auto; mt.dispose(); mm.dispose();
    const r = { U: Object.assign({ uTrans: { value: T.texture }, uMulti: { value: M.texture } }, U), T, M, a }; hechas.set(id, r); return r;
  }
  SS.Atm = { tablas };
})(SS);
