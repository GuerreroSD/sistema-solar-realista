/* =====================================================================
   SAGITARIO A* — el agujero negro del centro de la Vía Láctea
   ---------------------------------------------------------------------
   Cada rayo de luz se sigue paso a paso por el espacio curvado (métrica
   de Schwarzschild, sin rotación). Por eso se ve la parte trasera del
   disco por encima y por debajo de la sombra. El disco brillante es una
   recreación: el gas real es mucho más tenue y brilla sobre todo en
   ondas de radio. Las estrellas S tienen sus órbitas medidas
   (Gillessen et al. 2017, ApJ 837, 30).
   Unidad del sombreador: radio de Schwarzschild (12,7 millones de km).
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, M = SS.motor, { UA } = SS.K, RAD = Math.PI / 180, RS = 1.27e7, AS = 8178 * UA;   // 1 segundo de arco a 8 178 pc, en km
  /* estrella, semieje ("), excentricidad, inclinación, nodo, argumento, paso por el pericentro, periodo (años), tipo (e: joven y azul, l: vieja y rojiza) */
  const ES = [['S2', 0.1255, 0.8839, 134.18, 226.94, 65.51, 2002.33, 16, 'e'], ['S4', 0.357, 0.3905, 80.33, 258.84, 290.8, 1957.4, 77, 'e'], ['S8', 0.4047, 0.8031, 74.37, 315.43, 346.7, 1983.64, 92.9, 'e'], ['S9', 0.2724, 0.644, 82.41, 156.6, 150.6, 1976.71, 51.3, 'e'], ['S12', 0.2987, 0.8883, 33.56, 230.1, 317.9, 1995.59, 58.9, 'e'], ['S13', 0.2641, 0.425, 24.7, 74.5, 245.2, 2004.86, 49, 'e'], ['S14', 0.2863, 0.9761, 100.59, 226.38, 334.59, 2000.12, 55.3, 'e'], ['S17', 0.3559, 0.397, 96.83, 191.62, 326, 1991.19, 76.6, 'l'], ['S18', 0.2379, 0.471, 110.67, 49.11, 349.46, 1993.86, 41.9, 'e'], ['S21', 0.219, 0.764, 58.8, 259.64, 166.4, 2027.4, 37, 'l'], ['S23', 0.253, 0.56, 48, 249, 39, 2024.7, 45.8, 'e'], ['S29', 0.428, 0.728, 105.8, 161.96, 346.5, 2025.96, 101, 'e'], ['S31', 0.449, 0.5497, 109.03, 137.16, 308, 2018.07, 108, 'e'], ['S38', 0.1416, 0.8201, 171.1, 101.06, 17.99, 2003.19, 19.2, 'l'], ['S39', 0.37, 0.9236, 89.36, 159.03, 23.3, 2000.06, 81.1, ''], ['S55', 0.1078, 0.7209, 150.1, 325.5, 331.5, 2009.34, 12.8, ''], ['S60', 0.3877, 0.7179, 126.87, 170.54, 29.37, 2023.89, 87.1, 'e'], ['S175', 0.414, 0.9867, 88.53, 326.83, 68.52, 2009.51, 96.2, 'e']];
  const vs = `varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = vec4(position.xy, 0., 1.); }`;
  const fs = SS.GL.base + /* glsl */`
  varying vec2 vQ; uniform vec3 uC, uF, uR, uU; uniform vec2 uTan; uniform float uSeg, uVis, uPix; 
  vec3 estrellas(vec3 d){
    vec3 s = vec3(0.); float f = 26.;
    for (int k = 0; k < 4; k++) { vec3 i = floor(d*f), h = azar3(i + float(k)*57.); if (h.z < .34) { vec3 g = azar3(i + 311. + float(k)*13.), o = normalize(i + .5 + (h - .5)*.7); float a = length(d - o), w = uPix*mix(1.1, 2., pow(g.x, 6.)), b = pow(g.x, 9.)*1.5 + .03; s += mix(vec3(1.,.72,.46), vec3(.72,.84,1.), g.y)*b*exp(-a*a/(w*w)); } f *= 2.1; }
    float n = .5 + .5*fbm(d*3.1, 4); return s + vec3(.050,.034,.024)*n*n;
  }
  vec3 gas(float T){ float x = clamp(T, 0., 2.6); return vec3(smoothstep(.0,.55,x)*1.25, pow(smoothstep(.12,1.25,x),1.25), pow(smoothstep(.55,2.3,x),1.35))*(.25 + x*x*1.15); }
  void main(){
    vec3 d = normalize(uF + uR*vQ.x*uTan.x + uU*vQ.y*uTan.y), x = uC; float tc = -dot(x, d); vec3 q = x + d*tc; float b = length(q), cs = tc/length(x); vec3 S = vec3(0.); float T = 1.; bool cae = false;
    vec3 dl = normalize(d - q/max(b,1e-3)*(1.+cs)/max(b, 3.)), dr = dl;                      // lejos: desviación débil de Einstein
    if (b < 21. && (tc > 0. || dot(x,x) < 625.)) {
      if (dot(x,x) > 625.) x += d*max(0., tc - sqrt(max(0., 625. - b*b))); vec3 v = d; vec3 L = cross(x, v); float h2 = dot(L,L);
      for (int i = 0; i < PASOS; i++) {
        float r2 = dot(x,x), r = sqrt(r2); if (r < 1.02) { cae = true; break; } if (r2 > 640. && dot(x,v) > 0.) break;
        float h = clamp(.085*(r - .75), .012, 1.4); vec3 a = -1.5*h2*x/(r2*r2*r); v += a*h*.5; vec3 y = x + v*h; float s2 = dot(y,y); v += -1.5*h2*y/(s2*s2*sqrt(s2))*h*.5;
        if (x.z*y.z < 0.) {                                                                  // cruza el plano del disco
          float t = x.z/(x.z - y.z); vec3 p = mix(x, y, t); float ro = length(p.xy); if (ro > 2.6 && ro < 13.5) {
            float om = sqrt(.5/(ro*ro*ro)), an = uSeg*om*3.2, ve = sqrt(.5/(ro - 1.)); vec2 e = vec2(cos(an)*p.x + sin(an)*p.y, -sin(an)*p.x + cos(an)*p.y); float th = atan(e.y, e.x);
            float fi = .5 + .5*fbm(vec3(cos(th)*2.4, sin(th)*2.4, ro*1.9), 5), hi = pow(.5 + .5*ruido(vec3(cos(th)*1.3, sin(th)*1.3, ro*5.5)), 1.6), den = smoothstep(2.6, 3.3, ro)*smoothstep(13.5, 6., ro)*(.30 + .95*fi*fi + .45*hi);
            vec3 vg = vec3(-p.y, p.x, 0.)/ro*ve, n = -normalize(v); float g = sqrt(1. - 1./ro)*sqrt(1. - ve*ve)/(1. - dot(vg, n)); float Te = 1.55*pow(3.2/ro, .75)*g; S += T*gas(Te)*den*g*g*1.15; T *= exp(-den*1.25); if (T < .02) break; } }
        x = y;
      }
      dr = normalize(v); dr = normalize(mix(dr, dl, smoothstep(15., 21., b)));
    }
    if (!cae) S += T*estrellas(dr); gl_FragColor = vec4(S*uVis, uVis);
  }`;

  class Agujero {
    constructor(escena) {
      this.fondo = new THREE.Scene(); this.escena = escena; const v = () => ({ value: new THREE.Vector3() });
      this.u = { uC: v(), uF: v(), uR: v(), uU: v(), uTan: { value: new THREE.Vector2() }, uSeg: { value: 0 }, uVis: { value: 0 }, uPix: { value: .001 } };
      const n = SS.dirGal(0, 0), E = V.uni(V.cruz(SS.dirARDec(0, 90), n)), No = V.cruz(n, E), z = V.uni(V.sum(V.esc(No, .80), V.sum(V.esc(E, .42), V.esc(n, -.42)))), x = V.uni(V.cruz([.3, 1, .2], z)); this.B = { x, y: V.cruz(z, x), z };
      const dir = V.uni(V.sum(V.esc(this.B.x, .97), V.esc(z, .155))); this.pos = SS.centroGal;
      SS.destinos.set('sgra', { id: 'sgra', nombre: 'Sagitario A*', tipo: 'agujero', local: true, pos: this.pos, radio: RS, vista: RS * 38, min: 2.2, dir, color: '#f3b27a', al: 26670 });
      this.est = ES.map(([nom, a, e, i, Om, w, Tp, P, t]) => { const cO = Math.cos(Om * RAD), sO = Math.sin(Om * RAD), cw = Math.cos(w * RAD), sw = Math.sin(w * RAD), ci = Math.cos(i * RAD), si = Math.sin(i * RAD), m = (no, ea, le) => V.sum(V.sum(V.esc(No, no), V.esc(E, ea)), V.esc(n, le)); return { nom, a: a * AS, e, P: P * 365.25, tp: (Tp - 2000) * 365.25, p: m(cO * cw - sO * sw * ci, sO * cw + cO * sw * ci, sw * si), q: m(-cO * sw - sO * cw * ci, -sO * sw + cO * cw * ci, cw * si), T: t === 'l' ? 4600 : 21000, L: nom === 'S2' ? 25000 : t === 'l' ? 600 : 6000, orb: null, c: { nombre: nom, color: t === 'l' ? '#ffcf9a' : '#b9d0ff', tipo: 'estrellaS' } }; });
    }
    rel(s, d) { const X = 2 * Math.PI * ((((d - s.tp) / s.P) % 1 + 1) % 1); let E = X + s.e * Math.sin(X) * (s.e > .8 ? 1.2 : 1); if (s.e > .8) E = X < .6 ? Math.min(Math.PI, Math.cbrt(6 * X) || 0) : X > 5.7 ? 2 * Math.PI - Math.cbrt(6 * (2 * Math.PI - X)) : E; for (let k = 0; k < 14; k++) { const f = E - s.e * Math.sin(E) - X, g = 1 - s.e * Math.cos(E), dE = f / g; E -= SS.lim(dE, -.9, .9); if (Math.abs(dE) < 1e-10) break; } const x = s.a * (Math.cos(E) - s.e), y = s.a * Math.sqrt(1 - s.e * s.e) * Math.sin(E); return [0, 1, 2].map(k => s.p[k] * x + s.q[k] * y); }
    crear(pasos) { if (this.malla && this.pasos === pasos) return; this.pasos = pasos; const m = new THREE.ShaderMaterial({ defines: { PASOS: pasos }, uniforms: this.u, vertexShader: vs, fragmentShader: fs, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); if (this.malla) { this.malla.material.dispose(); this.malla.material = m; } else { this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); this.malla.frustumCulled = false; this.fondo.add(this.malla); } this.listo = false; M.ren.compileAsync(this.malla, M.camara, this.fondo).finally(() => { this.listo = true; }); }
    preparar(calidad) { this.crear(calidad > 1 ? 260 : calidad ? 170 : 110); }
    /* las estrellas S se dibujan junto con el resto de los puntos brillantes */
    estrellas(ctx, luceros) {
      const rel = V.res(this.pos, ctx.cam), D = V.mod(rel), ve = D < 4e4 * UA; for (const s of this.est) { if (!ve) { if (s.orb) s.orb.obj.visible = false; continue; }
        const r = this.rel(s, ctx.dias), p = V.sum(rel, r), d = V.mod(p), m = 4.83 - 2.5 * Math.log10(s.L) + 5 * Math.log10(d / SS.K.PC / 10); if (V.dot(p, ctx.frente) > 0) { luceros.poner(p, Math.max(m + 7, -2.4), SS.colorTemp(s.T)); M.puntosUI.push({ id: s.nom.toLowerCase(), c: s.c, rel: p, d, R: 4e6, rpx: 1, es: 1, fijo: true }); }
        if (!s.orb) { s.orb = new SS.Orbita(s.c.color); const w = 2 * Math.PI / s.P, h = s.P * 1e-5, r1 = this.rel(s, 1234), v = V.esc(V.res(this.rel(s, 1234 + h), this.rel(s, 1234 - h)), 1 / (2 * h)); s.orb.fijar(r1, v, w * w * s.a ** 3); this.escena.add(s.orb.obj); }
        const px = s.a / (D * ctx.pix); s.orb.actualizar(ctx, p, r, SS.opc.orbitas && !M.sinOrbitas ? (s.nom === 'S2' ? .8 : .38) * SS.suave(6, 30, px) * SS.suave(ctx.alto * 300, ctx.alto * 20, px) : 0, 1e6); }
    }
    actualizar(ctx) {
      const v = ctx.agujero || 0; this.visible = v > .002; if (!this.visible) return; this.preparar(ctx.calidad); const c = V.esc(V.res(ctx.cam, this.pos), 1 / RS), B = this.B, a = w => [V.dot(w, B.x), V.dot(w, B.y), V.dot(w, B.z)];
      this.u.uC.value.set(...a(c)); this.u.uF.value.set(...a(ctx.frente)); this.u.uR.value.set(...a(ctx.derecha)); this.u.uU.value.set(...a(ctx.arriba)); this.u.uTan.value.set(ctx.tan * ctx.cw / ctx.ch, ctx.tan); this.u.uSeg.value = ctx.seg; this.u.uVis.value = this.listo ? v : 0; this.u.uPix.value = ctx.pix; this.malla.visible = this.listo;
    }
  }
  SS.Agujero = Agujero;
})(SS);
