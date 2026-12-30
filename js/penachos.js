/* =====================================================================
   PENACHOS — los géiseres de Encélado y los volcanes de Ío
   ---------------------------------------------------------------------
   Encélado: los chorros nacen en cuatro grietas del polo sur, las «rayas
   de tigre», situadas donde las midió la nave Cassini (Spitale y Porco,
   2007). Ío: cuatro de sus penachos más constantes, con su altura.
   Son polvo y hielo muy finos: brillan sobre todo a contraluz. En la
   realidad son más tenues; aquí están reforzados para que se aprecien.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, UA = SS.K.UA, G = Math.PI / 180;
  const dirDe = (la, lo) => [Math.cos(la * G) * Math.cos(lo * G), Math.cos(la * G) * Math.sin(lo * G), Math.sin(la * G)];

  /* cada chorro: { b base (km), e eje, h altura característica, a apertura, w ancho inicial, i brillo, c color, t tipo } */
  function encelado(R) {
    const f = SS.azar(11), L = [], u = [Math.cos(30 * G), Math.sin(30 * G)];
    /* grietas: separación del polo (grados), tramo activo y actividad */
    for (const [sep, s0, s1, n, act] of [[-9.6, -14, 14, 20, 1], [-.5, -14, 18, 20, 1], [7.8, -13, 11, 13, .62], [14.8, -11, 5, 8, .45]]) for (let k = 0; k < n; k++) {
      const s = SS.mez(s0, s1, (k + f()) / n), x = u[0] * s - u[1] * sep, y = u[1] * s + u[0] * sep, d = dirDe(-90 + Math.hypot(x, y), -Math.atan2(y, x) / G), t = [f() - .5, f() - .5, f() - .5], fu = f() * f();
      L.push({ b: V.esc(d, R - 2), e: V.uni(V.sum(d, V.esc(t, .42))), h: 34 + 105 * fu, a: .035 + .06 * f(), w: 2.2, i: act * (.35 + 1.1 * f()), c: [.86, .94, 1], t: 0 });
      if (k % 4 === 1) L.push({ b: V.esc(d, R - 3), e: d, h: 150, a: .30, w: 16, i: act * .30, c: [.80, .90, 1], t: 0 });
    }
    return L;
  }
  const io = R => [['Pele', -18.7, 104.7, 300, 560, .5, [1, .88, .76]], ['Prometeo', -1.5, -153.9, 85, 135, 1, [.78, .88, 1]], ['Amirani', 24.5, -114.7, 95, 150, .8, [.80, .89, 1]], ['Marduk', -28.4, 150.1, 110, 170, .7, [.84, .90, 1]]].map(p => { const d = dirDe(p[1], p[2]); return { b: V.esc(d, R - 2), e: d, h: p[3], a: 0, w: p[4], i: p[5], c: p[6], t: 1 }; });

  const VS = `#include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 aBase, aEje, aCol; attribute vec4 aDat; attribute vec2 aMas; uniform vec3 uRel; uniform mat3 uRot; uniform float uR; varying vec2 vU; varying vec3 vP, vC; varying vec4 vD; varying float vA;
    void main(){ vA = aDat.z > 8. ? 1. : 0.;
      bool som = aMas.y > .5; float s = som ? position.y*1.45 - .35 : position.y*position.y, H = aDat.x*(som ? s : s*4.6), w = som ? aDat.z*1.12 : aDat.z + max(H, 0.)*aDat.y*2.;
      vec3 eje = uRot*aEje, c = uRel + uRot*aBase + eje*H, l = cross(eje, normalize(c)); float m = length(l); vec3 X = c + l/max(m, 1e-3)*position.x*w*(som ? 1. : 2.1);
      vU = vec2(position.x, som ? s : H/aDat.x); vP = X - uRel; vC = aCol*aDat.w; vD = vec4(aMas.y, m, aMas.x, som ? aDat.z*aDat.z/(2.*uR*aDat.x) : aDat.z/w);
      gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*X, 1.);
      #include <logdepthbuf_vertex>
    }`;
  const FS = SS.GL.base + `#include <logdepthbuf_pars_fragment>
    varying vec2 vU; varying vec3 vP, vC; varying vec4 vD; varying float vA; uniform vec3 uRel, uSol; uniform float uR, uLuz, uSeg;
    void main(){
      #include <logdepthbuf_fragment>
      float I;
      if (vD.x > .5) {                                  // sombrilla: lo que sube cae en arco, y el borde se ve más denso
        float x = vU.x*1.12, s = vU.y + vD.w*x*x, t = max(s, 0.) + x*x, r = length(vec2(x, s)), an = atan(x, s + .14);
        float borde = exp(-pow((t - .88)/.12, 2.))*.62, velo = smoothstep(1.08, .62, t)*.26, tallo = exp(-x*x/(.0025 + .03*s*s))*smoothstep(.95, .05, s)*.75;
        I = (borde + velo + tallo)*(.55 + .75*sat1(.5 + .9*ruido(vec3(an*6.5, r*1.6 - uSeg*.05, vD.z)) + .5*ruido(vec3(an*17., r*2.6 - uSeg*.07, vD.z + 5.))))*smoothstep(-.02, .22, s)*smoothstep(.30, .85, vD.y);
      } else {                                          // chorro: se abre y se apaga al subir
        float x = vU.x*2.1; I = exp(-x*x*1.6)*exp(-vU.y*1.15)*sqrt(vD.w)*smoothstep(4.6, 3.2, vU.y)*smoothstep(.12, .75, vD.y);
        I *= (.82 + .30*ruido(vec3(vU.x*2., vU.y*4. - uSeg*.22, vD.z)))*smoothstep(0., mix(.07, .55, vA), vU.y);
      }
      float a = dot(vP, uSol), sombra = a < 0. ? smoothstep(uR*.985, uR*1.012, length(vP - uSol*a)) : 1.;
      float c = dot(uSol, normalize(uRel + vP)), fase = .75/pow(1.25 - c, 1.5) + .22;   // polvo fino: brilla mucho más a contraluz
      if (vD.x > .5) fase = .42 + .85*smoothstep(-.4, 1., c);
      gl_FragColor = vec4(vC*max(I, 0.)*fase*sombra*uLuz, 0.);
    }`;

  class Penachos {
    constructor(escena) { this.escena = escena; this.m = new Map(); this.def = { encelado: [encelado, .16], io: [io, .30] }; }
    crear(id) {
      const [f, k] = this.def[id], c = SS.cuerpos.get(id), R = Math.min(...c.r), L = f(R), g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 1, 6, 14); const xy = p.attributes.position; for (let i = 0; i < xy.count; i++) xy.setY(i, xy.getY(i) + .5);
      g.index = p.index; g.setAttribute('position', xy); g.instanceCount = L.length; const at = (n, t, h) => { const a = new Float32Array(L.length * t); L.forEach((x, i) => a.set(h(x, i), i * t)); g.setAttribute(n, new THREE.InstancedBufferAttribute(a, t)); };
      at('aBase', 3, x => x.b); at('aEje', 3, x => x.e); at('aCol', 3, x => x.c); at('aDat', 4, x => [x.h, x.a, x.w, x.i * k]); at('aMas', 2, (x, i) => [i * 3.7, x.t]);
      const v = () => ({ value: new THREE.Vector3() }), u = { uRel: v(), uSol: v(), uRot: { value: new THREE.Matrix3() }, uR: { value: R }, uLuz: { value: 1 }, uSeg: { value: 0 } };
      const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
      const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.renderOrder = 19; o.visible = false; o.userData.u = u; this.escena.add(o); this.m.set(id, o); return o;
    }
    actualizar(ctx, vis) {
      for (const id of ['encelado', 'io']) {
        const b = vis.find(x => x.id === id), on = !!b && !b.fuera && b.rpx > 9 && b.es < 1.01 && !SS.motor.corte; let o = this.m.get(id); if (!on) { if (o) o.visible = false; continue; } o = o || this.crear(id);
        const u = o.userData.u, e = SS.ejesDe(id), dS = V.mod(b.pos); u.uRel.value.set(...b.rel); u.uRot.value.set(e.x[0], e.y[0], e.z[0], e.x[1], e.y[1], e.z[1], e.x[2], e.y[2], e.z[2]); u.uSol.value.set(...V.esc(b.pos, -1 / dS)); u.uSeg.value = ctx.seg % 4000;
        u.uLuz.value = SS.motor.expo * (UA / dS) ** 2 * SS.solVisibleDesde(b.pos, id) * SS.suave(9, 26, b.rpx); o.visible = u.uLuz.value > 1e-4;
      }
    }
  }
  SS.Penachos = Penachos;
})(SS);
