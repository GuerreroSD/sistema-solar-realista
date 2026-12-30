/* =====================================================================
   CUERPOS MENORES — asteroides, colas de cometas y sondas espaciales
   ---------------------------------------------------------------------
   Asteroides: 47 478 órbitas reales (JPL); cada punto resuelve la
   ecuación de Kepler en la propia tarjeta gráfica.
   Cometas: la cola de polvo se calcula con el modelo de Finson y
   Probstein (1968): miles de granos soltados en días distintos, a los que
   la luz del Sol empuja más cuanto más pequeños son. La cola de iones
   apunta en contra del Sol, arrastrada por el viento solar.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, UA = SS.K.UA, GM = SS.Efem.GM_SOL * 86400 ** 2;
  const aditiva = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };

  /* ---- cinturón de asteroides, troyanos, centauros y objetos transneptunianos ---- */
  SS.gruposAst = [
    { id: 'principal', nombre: 'Cinturón principal', k: [0, 1, 2], color: '#c9b79a' }, { id: 'cercanos', nombre: 'Cercanos a la Tierra', k: [7, 8, 9, 10, 4], color: '#ff8f6b' },
    { id: 'troyanos', nombre: 'Troyanos de Júpiter', k: [3], color: '#8fd19e' }, { id: 'centauros', nombre: 'Centauros', k: [5], color: '#e0a3d8' }, { id: 'transnep', nombre: 'Cinturón de Kuiper y disco disperso', k: [6], color: '#a9bfda' }];
  class Asteroides {
    constructor(escena) { this.escena = escena; this.u = { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uPpx: { value: 1 }, uVis: { value: 0 }, uLejos: { value: 1 }, uKui: { value: 1 }, uCol: { value: Array.from({ length: 11 }, () => new THREE.Vector3(1, 1, 1)) } }; for (const g of SS.gruposAst) { const c = new THREE.Color(g.color).convertSRGBToLinear(); for (const k of g.k) this.u.uCol.value[k].set(c.r, c.g, c.b); } this.obj = null; }
    cargar() {
      if (this.pedido) return; this.pedido = true; SS.pedirDato('asteroides').then(D => {
        const g = new THREE.BufferGeometry(), n = D.n; this.n = n; this.ep = D.epoca - 51544.5; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const A = (k, a, c, nm) => g.setAttribute(k, new THREE.BufferAttribute(a, c, nm)); A('aA', SS.f32(D.a), 1, false); A('aE', SS.u16(D.e), 1, true); A('aAng', SS.u16(D.ang), 4, true); A('aH', SS.bytes(D.h), 1, false); A('aK', SS.bytes(D.k), 1, false);
        this.obj = new THREE.Points(g, new THREE.ShaderMaterial(Object.assign({ uniforms: this.u, vertexShader: `#include <common>
          #include <logdepthbuf_pars_vertex>
          attribute float aA, aE, aH, aK; attribute vec4 aAng; uniform float uT, uPpx, uVis, uLejos, uKui; uniform vec3 uCam, uCol[11]; varying vec3 vC;
          void main(){
            float n = .01720209895/(aA*sqrt(aA)), M = aAng.w*PI2 + n*uT; M = mod(M + PI, PI2) - PI; float E = M + aE*sin(M)/(1. - sin(M+aE) + sin(M)); if (aE > .8) E = PI*sign(M);
            for (int i = 0; i < 6; i++) E -= (E - aE*sin(E) - M)/(1. - aE*cos(E));
            float x = aA*(cos(E)-aE), y = aA*sqrt(1.-aE*aE)*sin(E), ci = cos(aAng.x*PI2), si = sin(aAng.x*PI2), cO = cos(aAng.y*PI2), sO = sin(aAng.y*PI2), cw = cos(aAng.z*PI2), sw = sin(aAng.z*PI2);
            vec3 P = vec3(cO*cw-sO*sw*ci, sO*cw+cO*sw*ci, sw*si)*x + vec3(-cO*sw-sO*cw*ci, -sO*sw+cO*cw*ci, cw*si)*y, r = P - uCam; float d = length(r), H = (aH-20.)*.1, b = clamp(1.45 - (H-9.)*.085, .22, 1.6);
            float s = clamp(1.5 + (12.-H)*.12, 1.35, 3.2)*(1. + .55*smoothstep(2.5,.4,d)); gl_PointSize = s*uPpx + 1.; int k = int(aK+.5); vC = uCol[k]*b*uVis*.55*(k == 6 ? uKui : k == 5 ? 1. : uLejos); gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*(r*149597870.7), 1.);
            #include <logdepthbuf_vertex>
          }`, fragmentShader: `#include <logdepthbuf_pars_fragment>
          varying vec3 vC; void main(){
            #include <logdepthbuf_fragment>
            vec2 p = gl_PointCoord*2.-1.; float r = dot(p,p); gl_FragColor = vec4(vC*exp(-r*2.2)*smoothstep(1.05,.6,r), 0.); }` }, aditiva)));
        this.obj.frustumCulled = false; this.obj.renderOrder = 28; this.escena.add(this.obj);
      }).catch(e => console.warn(e.message));
    }
    actualizar(ctx) {
      const rs = V.mod(ctx.cam) / UA, f = SS.cuerpos.get(ctx.foco), cerca = f ? ctx.dist / UA : 1; let v = SS.opc.asteroides ? SS.suave(900, 240, rs) * SS.suave(.004, .12, f && f.id === 'sol' ? 1 : cerca) : 0; if (f && f.padre === 'sol' && (f.tipo === 'asteroide') && SS.opc.asteroides) v = Math.max(v, .5); if (M.ocultarAst || SS.Cam.cam.obs) v = 0; v *= 1 - (ctx.cercaNave || 0); if (v > 0) this.cargar(); if (!this.obj) return; this.obj.visible = v > .003;
      this.u.uVis.value = v; this.u.uLejos.value = SS.mez(1, .035, SS.suave(5, 75, rs)); this.u.uKui.value = SS.mez(.55, .85, SS.suave(20, 120, rs)); this.u.uT.value = ctx.dias - this.ep; this.u.uCam.value.set(ctx.cam[0] / UA, ctx.cam[1] / UA, ctx.cam[2] / UA); this.u.uPpx.value = ctx.ppx;
    }
  }

  /* ---- cometas ---- */
  const NB = 22, NT = 46, prof = `#include <common>
    #include <logdepthbuf_pars_vertex>
    `;
  class Cola {
    constructor(def, escena) {
      this.def = def; const g = this.g = new THREE.BufferGeometry(), n = NB * NT; this.pos = new Float32Array(n * 3); this.bri = new Float32Array(n); const ix = [], gr = new Float32Array(n * 2); for (let j = 0; j < NT; j++) for (let i = 0; i < NB; i++) gr.set([i / (NB - 1), j / (NT - 1)], (j * NB + i) * 2); for (let j = 0; j < NT - 1; j++) for (let i = 0; i < NB - 1; i++) { const a = j * NB + i; ix.push(a, a + 1, a + NB, a + 1, a + NB + 1, a + NB); }
      g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aB', new THREE.BufferAttribute(this.bri, 1).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aG', new THREE.BufferAttribute(gr, 2)); g.setIndex(ix); const v = () => ({ value: new THREE.Vector3() });
      this.u = { uEst: { value: def.estrias ?? .35 }, uRel: v(), uDir: v(), uLargo: { value: 1 }, uAncho: { value: 1 }, uAct: { value: 0 }, uSeg: { value: 0 }, uRc: { value: 1 }, uSem: { value: def.r[0] } };
      const m = (extra, vs, fs) => Object.assign(new THREE.ShaderMaterial(Object.assign({ uniforms: this.u, side: THREE.DoubleSide, vertexShader: prof + vs, fragmentShader: SS.GL.base + `#include <logdepthbuf_pars_fragment>
        ` + fs }, aditiva, extra)));
      this.polvo = new THREE.Mesh(g, m({}, `attribute float aB; attribute vec2 aG; uniform vec3 uRel; varying float vB; varying vec3 vL; varying vec2 vG; void main(){ vB = aB; vG = aG; vL = position*1e-7; gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*(uRel+position), 1.);
        #include <logdepthbuf_vertex>
        }`, `varying float vB; varying vec3 vL; varying vec2 vG; uniform float uAct, uEst, uSem; void main(){
        #include <logdepthbuf_fragment>
        /* estrías: polvo soltado a la vez, que se separa según su tamaño */
        float e = sat1(.5 + .8*ruido(vec3(vG.y*38., vG.x*2.4, uSem)) + .45*ruido(vec3(vG.y*90., vG.x*3.1, uSem + 4.))); e = mix(1., .30 + 1.05*e, uEst*smoothstep(.12, .45, vG.y)*smoothstep(.06, .30, vG.x));
        gl_FragColor = vec4(vec3(1.,.90,.72)*vB*uAct*e*(.92+.12*ruido(vL*3.)), 0.); }`));
      this.ion = new THREE.Mesh(new THREE.PlaneGeometry(1, 2, 80, 1), m({}, `uniform vec3 uRel, uDir; uniform float uLargo, uAncho; varying vec2 vU; void main(){ float s = position.x + .5; vU = vec2(s, position.y); vec3 c = uRel + uDir*uLargo*s, n = normalize(cross(uDir, normalize(c))); vec3 X = c + n*position.y*uAncho*(.10 + s*.9); gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*X, 1.);
        #include <logdepthbuf_vertex>
        }`, `varying vec2 vU; uniform float uAct, uSeg, uSem; void main(){
        #include <logdepthbuf_fragment>
        float s = vU.x, y = vU.y, w = y*(1.+.10*sin(s*9.+uSem)); float f = 0.; for (int k = 0; k < 4; k++) { float c = (float(k)-1.5)*.23 + .10*ruido(vec3(s*2.6 - uSeg*.01, float(k)*7., uSem)); f += exp(-pow((w-c*s*1.3)/(.085+.05*s), 2.))*(.55+.45*ruido(vec3(s*14.-uSeg*.05, float(k)*3., uSem))); }
        float b = (f*.75 + exp(-w*w*7.)*.35)*pow(max(1.-s,0.),1.6)*smoothstep(0.,.02,s)*smoothstep(1.,.45,abs(y)); gl_FragColor = vec4(vec3(.26,.50,1.)*b*uAct*.34, 0.); }`));
      this.coma = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m({}, `uniform vec3 uRel; uniform float uRc; varying vec2 vU; void main(){ vU = position.xy; vec4 mv = vec4(mat3(viewMatrix)*uRel, 1.); mv.xy += position.xy*uRc; gl_Position = projectionMatrix*mv;
        #include <logdepthbuf_vertex>
        }`, `varying vec2 vU; uniform float uAct; void main(){
        #include <logdepthbuf_fragment>
        float r = length(vU); if (r > 1.) discard; float b = .030/(r+.010)*pow(1.-r,1.8); gl_FragColor = vec4((vec3(.30,.92,.66)*b*smoothstep(0.,.25,r) + vec3(1.,.96,.88)*b*exp(-r*7.))*uAct, 0.); }`));
      for (const o of [this.polvo, this.ion, this.coma]) { o.frustumCulled = false; o.visible = false; escena.add(o); } this.polvo.renderOrder = 12; this.ion.renderOrder = 13; this.coma.renderOrder = 14; this.ult = 1e99;
    }
    calcular(d) {                                     // Finson-Probstein: rejilla (empuje beta, edad del grano)
      const o = this.def.orb, r0 = SS.Efem.posElementos(o, d), tm = SS.lim(46 * Math.sqrt(V.mod(r0) / UA), 14, 90), P = this.pos, X = [], Q = [];
      for (let j = 0; j < NT; j++) {
        const ta = tm * Math.pow(j / (NT - 1), 1.7), t = d - ta, h = .01, a = SS.Efem.posElementos(o, t - h), b = SS.Efem.posElementos(o, t + h), p0 = V.esc(V.sum(a, b), .5), v0 = V.esc(V.res(b, a), .5 / h), q = Math.pow(UA / V.mod(p0), 3.2); Q.push(q);
        for (let i = 0; i < NB; i++) {
          const be = .012 + .95 * Math.pow(i / (NB - 1), 1.8), mu = GM * (1 - be), n = 8, dt = ta / n; let x = p0[0], y = p0[1], z = p0[2], u = v0[0], v = v0[1], w = v0[2]; if (dt > 0) for (let k = 0; k < n; k++) { let R = x * x + y * y + z * z, f = -mu / (R * Math.sqrt(R)); u += f * x * dt * .5; v += f * y * dt * .5; w += f * z * dt * .5; x += u * dt; y += v * dt; z += w * dt; R = x * x + y * y + z * z; f = -mu / (R * Math.sqrt(R)); u += f * x * dt * .5; v += f * y * dt * .5; w += f * z * dt * .5; }
          const m = (j * NB + i) * 3; P[m] = x - r0[0]; P[m + 1] = y - r0[1]; P[m + 2] = z - r0[2];
        }
      }
      const at = (j, i) => { const m = (SS.lim(j, 0, NT - 1) * NB + SS.lim(i, 0, NB - 1)) * 3; return [P[m], P[m + 1], P[m + 2]]; };
      for (let j = 0; j < NT; j++) for (let i = 0; i < NB; i++) { const A = V.mod(V.cruz(V.res(at(j + 1, i), at(j - 1, i)), V.res(at(j, i + 1), at(j, i - 1)))), x = j / (NT - 1), y = i / (NB - 1), ta0 = tm * (Math.pow(Math.min(1, x + 1 / NT), 1.7) - Math.pow(Math.max(0, x - 1 / NT), 1.7)), db = .95 * (Math.pow(Math.min(1, y + 1 / NB), 1.8) - Math.pow(Math.max(0, y - 1 / NB), 1.8)); const s = 1.1e11 * (this.def.polvo ?? 1.5) * Q[j] * ta0 * db / Math.max(A, 1e6) * Math.pow(.05 + y, -.35); this.bri[j * NB + i] = .82 * (1 - Math.exp(-s)) * SS.suave(1, .55, x) * SS.suave(0, .10, y) * SS.suave(1, .72, y) * SS.suave(0, .04, x); }
      this.g.attributes.position.needsUpdate = this.g.attributes.aB.needsUpdate = true;
    }
    actualizar(ctx, b) {
      const rs = V.mod(b.pos) / UA, act = this.def.cola * SS.suave(6, 1.1, rs) * Math.min(1.6, Math.pow(1 / Math.max(rs, .25), .5)); if (act < .01 || ctx.oculta) { this.ocultar(); return; }
      if (Math.abs(this.ult - ctx.dias) > (ctx.veloc > 3e5 ? .15 : .02)) { this.calcular(ctx.dias); this.ult = ctx.dias; }
      const u = this.u, r = V.uni(b.pos), h = .01, v = V.esc(V.res(SS.Efem.posElementos(this.def.orb, ctx.dias + h), SS.Efem.posElementos(this.def.orb, ctx.dias - h)), .5 / h / 86400), dir = V.uni(V.res(V.esc(r, 420), v)); u.uRel.value.set(...b.rel); u.uDir.value.set(...dir); u.uLargo.value = .42 * UA * Math.min(1.5, act) * Math.sqrt(Math.min(rs, 1.6)); u.uAncho.value = u.uLargo.value * .085; const dentro = SS.suave(2, 60, b.d / 1e3); u.uAct.value = Math.min(1.25, act) * SS.mez(.012, 1, dentro); u.uSeg.value = ctx.seg % 5000; u.uRc.value = 1.35e5 * Math.sqrt(Math.min(2, act));
      const px = u.uLargo.value / (b.d * ctx.pix), on = px > 3; this.polvo.visible = this.ion.visible = on; this.coma.visible = u.uRc.value / (b.d * ctx.pix) > .8;
    }
    ocultar() { this.polvo.visible = this.ion.visible = this.coma.visible = false; }
  }

  /* ---- sondas: trayectorias reales (Horizons) ---- */
  const SON = { voyager1: ['Voyager 1', '#9fd3ff'], voyager2: ['Voyager 2', '#ffb48f'], pioneer10: ['Pioneer 10', '#d7c48a'], pioneer11: ['Pioneer 11', '#b7d39a'], newhorizons: ['New Horizons', '#f59ec0'], cassini: ['Cassini', '#e8d59a'], galileo: ['Galileo', '#d9a3a3'], juno: ['Juno', '#a9b8ff'], parker: ['Parker Solar Probe', '#ffcf6b'], rosetta: ['Rosetta', '#9fe0cf'], iss: ['Estación Espacial Internacional', '#dfe9f5'], hubble: ['Telescopio Hubble', '#c9d6ea'], webb: ['Telescopio James Webb', '#f0c46f'] };
  SS.SONDAS = SON;
  class Sondas {
    constructor(escena) { this.escena = escena; this.l = []; }
    cargar() {
      if (this.pedido) return; this.pedido = true; this.prom = Promise.all([SS.pedirDato('sondas'), SS.pedirDato('encuentros')]).then(([D]) => {
        for (const id in D) {
          const { t, p } = D[id], n = t.length, km = p.map(x => [x[0] * 1e3, x[1] * 1e3, x[2] * 1e3]), [nombre, color] = SON[id];
          /* interpolación de Hermite; más allá del último dato, en línea recta (ya no la frena casi nada) */
          const vel = i => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return V.esc(V.res(km[b], km[a]), 1 / (t[b] - t[a])); };
          const posEn = d => { if (d <= t[0]) return km[0]; if (d >= t[n - 1]) { return V.sum(km[n - 1], V.esc(V.esc(V.res(km[n - 1], km[n - 2]), 1 / (t[n - 1] - t[n - 2])), d - t[n - 1])); } let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (t[m] <= d) a = m; else b = m; } const h = t[b] - t[a], s = (d - t[a]) / h, va = vel(a), vb = vel(b), s2 = s * s, s3 = s2 * s; return [0, 1, 2].map(k => (2 * s3 - 3 * s2 + 1) * km[a][k] + (s3 - 2 * s2 + s) * h * va[k] + (-2 * s3 + 3 * s2) * km[b][k] + (s3 - s2) * h * vb[k]); };
          const pts = [], tt = []; for (let i = 0; i < n - 1; i++) { const k = 5; for (let j = 0; j < k; j++) { const d = t[i] + (t[i + 1] - t[i]) * j / k; pts.push(...posEn(d)); tt.push(d); } } pts.push(...km[n - 1]); tt.push(t[n - 1]); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.map(x => x / UA)), 3)); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(tt), 1));
          const c = new THREE.Color(color).convertSRGBToLinear(), u = { uCam: { value: new THREE.Vector3() }, uT: { value: 0 }, uC: { value: new THREE.Vector3(c.r, c.g, c.b) }, uA: { value: 0 }, uVen: { value: id === 'parker' ? 75 : 1e9 } }; const o = new THREE.Line(g, new THREE.ShaderMaterial(Object.assign({ uniforms: u, vertexShader: prof + `
            attribute float aT; uniform vec3 uCam; varying float vT, vD; void main(){ vT = aT; vec3 r = (position-uCam)*149597870.7; vD = length(r); gl_Position = projectionMatrix*vec4(mat3(viewMatrix)*r, 1.);
            #include <logdepthbuf_vertex>
            }`, fragmentShader: `#include <logdepthbuf_pars_fragment>
            uniform vec3 uC; uniform float uT, uA, uVen; varying float vT, vD; void main(){
            #include <logdepthbuf_fragment>
            float f = (vT < uT ? 1. : .16)*smoothstep(uVen, uVen*.7, abs(vT-uT)); gl_FragColor = vec4(uC*uA*f*smoothstep(2e5,4e6,vD), 0.); }` }, aditiva))); o.frustumCulled = false; o.renderOrder = 16; o.visible = false; this.escena.add(o);
          this.l.push({ id, nombre, color, o, u, t0: t[0], t1: t[n - 1], posEn, c: [c.r, c.g, c.b] }); SS.destinos.set(id, { id, nombre, tipo: 'sonda', local: true, pos: km[n - 1], posEn: SS.tramosNave(id, posEn), radio: .004, vista: 1.2e6, min: 2, color, t0: t[0], t1: t[n - 1] });
        } SS.prepararNaves(); SS.avisa('catalogo');
      }).catch(e => console.warn(e.message)); return this.prom;
    }
    actualizar(ctx, luceros) {
      const f = SS.destinos.get(ctx.foco), on = SS.opc.sondas || (f && f.tipo === 'sonda'); if (on) this.cargar(); const rs = V.mod(ctx.cam) / UA, v = SS.suave(4000, 700, rs);
      for (const s of this.l) { const sel = f && f.id === s.id, vis = on && v > 0 && ctx.dias >= s.t0 && (SS.opc.sondas || sel); s.o.visible = !!vis; if (!vis) continue; s.u.uCam.value.set(ctx.cam[0] / UA, ctx.cam[1] / UA, ctx.cam[2] / UA); s.u.uT.value = ctx.dias; s.u.uA.value = v * (sel ? .85 - .5 * ctx.cercaNave : (f && f.tipo === 'sonda' ? .22 : .5) * (1 - ctx.cercaNave)); const D = SS.destinos.get(s.id); if (D.fin && ctx.dias > D.fin) continue; const r = V.res(SS.posDe(s.id), ctx.cam); if (D.radio < 1.2 * V.mod(r) * ctx.pix) luceros.poner(r, .6, s.c); }
    }
  }

  const M = SS.motor;
  class Menores {
    constructor(escena, luceros) { this.ast = new Asteroides(escena); this.son = new Sondas(escena); this.colas = new Map(); this.escena = escena; this.luceros = luceros; }
    actualizar(ctx, vis) {
      this.ast.actualizar(ctx); const v = new Set(); for (const b of vis) if (b.c.cola && !(SS.opc.ampliar && b.es > 1.01)) { v.add(b.id); let c = this.colas.get(b.id); if (!c) { if (V.mod(b.pos) > 6 * UA) continue; c = new Cola(b.c, this.escena); this.colas.set(b.id, c); } c.actualizar(ctx, b); } for (const [id, c] of this.colas) if (!v.has(id)) c.ocultar();
    }
  }
  SS.Menores = Menores;
})(SS);
