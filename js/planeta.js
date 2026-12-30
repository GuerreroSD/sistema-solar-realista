/* =====================================================================
   PLANETA — un cuerpo sólido o gaseoso listo para dibujar
   ---------------------------------------------------------------------
   Cada fotograma recibe la posición de la cámara y del Sol, las pasa a
   los ejes del cuerpo (en doble precisión) y rellena los uniformes.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, geos = {}, v3 = a => new THREE.Vector3(a[0], a[1], a[2]);
  function rejilla(nb, nr) {
    const k = nb + 'x' + nr; if (geos[k]) return geos[k];
    const p = new Float32Array((nb + 1) * (nr + 1) * 3), ix = new Uint32Array(nb * nr * 6); let q = 0;
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= nb; i++) { p[q++] = i / nb * 2 - 1; p[q++] = j / nr; p[q++] = 0; } q = 0;
    for (let j = 0; j < nr; j++) for (let i = 0; i < nb; i++) { const a = j * (nb + 1) + i, b = a + nb + 1; ix[q++] = a; ix[q++] = b; ix[q++] = b + 1; ix[q++] = a; ix[q++] = b + 1; ix[q++] = a + 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return geos[k] = g;
  }
  const NIV = [[10, 40, 14], [60, 96, 32], [260, 224, 80], [900, 448, 160], [1e9, 720, 250]];
  let geoAire;

  class Planeta {
    constructor(def, ren) {
      this.def = def; this.ren = ren; this.modoSup = false; this.crear();
    }
    crear() {
      const d = this.def, D = {}, sup = this.modoSup && d.sup, tx = Object.assign({}, d.tex || {}, sup && sup.mapa ? { mapa: sup.mapa, rel: sup.rel, alt: sup.alt } : {}); this.tx = tx;
      const r = d.base || d.r, media = (n) => (SS.indiceTex[n] || { m: .5 }).m, det = (sup && sup.det) || d.det;
      const alb = sup && sup.alb ? sup.alb : d.alb;
      let kAlb = 1; if (tx.mapa) kAlb = d.id === 'tierra' ? d.brillo : (d.gas ? alb * 1.25 : Math.min(.95, alb * (alb > .5 ? 1.05 : 1.15))) / media(tx.mapa) * (d.brillo && !sup ? d.brillo : 1);
      const vec = n => ({ value: new THREE.Vector3() }), u = this.u = {
        uRad: { value: v3(r) }, uCam: vec(), uEc: vec(), uE1: vec(), uE2: vec(), uRot: { value: new THREE.Matrix3() }, uD: { value: 10 }, uTmax: { value: 1.6 }, uJunta: { value: 0 },
        uSol: vec(), uLuz: vec(), uPix: { value: .001 }, uAlb: { value: kAlb }, uSat: { value: (sup && sup.sat) || d.sat || 1 }, uAncho: { value: 1024 }, uAmb: { value: 0 }, uLL: { value: d.ll ?? .5 }, uDias: { value: 0 }, uSolAng: { value: .0047 },
        uOcl: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uNOcl: { value: 0 }, uRojo: { value: new THREE.Vector4(.95, .22, .05, 0) }, uBri: { value: new THREE.Vector4(0, 0, 1, 0) }, uBriC: { value: new THREE.Vector3(1, 1, 1) },
        uDet: { value: new THREE.Vector4(...(det || [0, 0, 0]), det ? 1 : 0) }, uSeg: { value: 0 }, uMag: { value: new THREE.Vector3(.048, -.154, .987) },
      };
      this.texs = []; this.alt = this.rel = null;
      if (tx.mapa) { this.mapa = SS.Tex.mapa(tx.mapa, { srgb: true }); u.uMapa = this.mapa.u; u.uAncho = this.mapa.ancho; this.texs.push([this.mapa, 1]); } else { this.mapa = null; u.uAncho.value = 512; }
      if (det && det[0] > 0 && !d.gas) D.CRATERES = 1;
      if (d.gas) { D.GAS = 1; u.uGas = { value: new THREE.Vector4(d.gas[0], 0, d.gas[1], 0) }; }
      if (d.liso && !sup) { D.PROC = 1; u.uC1 = { value: v3(d.liso.map(x => x * .97)) }; u.uC2 = { value: v3(d.liso.map(x => x * 1.03)) }; u.uProc = { value: new THREE.Vector4(1.2, 3, 0, 0) }; u.uDet.value.w = 0; }
      if (d.proc) { D.PROC = 1; u.uC1 = { value: v3(d.proc.c1) }; u.uC2 = { value: v3(d.proc.c2) }; u.uProc = { value: new THREE.Vector4(d.proc.f, d.proc.s, 0, 0) }; }
      if (d.exo) { D.EXO = 1; u.uTinte = { value: v3(d.exo.t) }; u.uEmis = { value: new THREE.Vector4(...d.exo.e) }; }
      if (d.forma) { D.FORMA = 1; u.uForma = { value: new THREE.Vector4(d.forma[0], d.forma[1], d.forma[2], 0) }; }
      if (d.lobulos) { D.LOBULOS = 1; u.uLob = { value: d.lobulos.map(v3) }; u.uUnion = { value: d.union }; }
      if (tx.rel) { D.RELIEVE = 1; this.rel = SS.Tex.mapa(tx.rel, { canal: 1, srgb: false }); u.uRel = this.rel.u; u.uExag = { value: 1 }; this.texs.push([this.rel, .8]); }
      if (tx.alt) { D.ALTURA = 1; const a = tx.alt; this.alt = SS.Tex.mapa(a[0], { canal: 1, srgb: false, vacio: Math.max(0, Math.min(1, a[3] === 'abs' ? .5 : -a[1] / a[2])) }); u.uAlt = this.alt.u; u.uAltLod = { value: 0 }; if (a[3] === 'abs') { D.ALT_ABS = 1; u.uAltK = { value: new THREE.Vector4(0, a[2] / 1000, 1, a[1] / 1000) }; } else u.uAltK = { value: new THREE.Vector4(a[1] / 1000, a[2] / 1000, 1, 0) }; }
      if (d.id === 'tierra') { D.TIERRA = 1; const T = (n, o) => SS.Tex.mapa(n, o); this.meses = null; u.uMesA = { value: null }; u.uMesB = { value: null }; u.uMezMes = { value: 0 }; u.uVerNubes = { value: 1 }; u.uNubDesp = { value: 0 }; this.noche = T('tierra_noche', { srgb: true }); this.nubes = T('tierra_nubes', { canal: 1, srgb: false, vacio: 0 }); this.agua = T('tierra_agua', { canal: 1, srgb: false, vacio: 0 }); u.uNoche = this.noche.u; u.uNubes = this.nubes.u; u.uAgua = this.agua.u; this.texs.push([this.noche, 1], [this.nubes, 1], [this.agua, .9]); }
      this.radAire = (d.radio) + (d.nubosa && !sup ? d.nubosa : 0);
      if (d.nubosa && !sup) { const k = 1 + d.nubosa / d.radio; u.uRad.value.multiplyScalar(k); }
      this.aire = null; if (d.atm && !(sup && d.nubosa)) { D.AIRE = 1; const R = (u.uRad.value.x + u.uRad.value.y + u.uRad.value.z) / 3; this.aire = SS.Atm.tablas(this.ren, d.atm, R); Object.assign(u, this.aire.U); u.uAire = { value: 1 }; }
      if (d.anillos && SS.Anillos) { D.ANILLOS = 1; Object.assign(u, SS.Anillos.uniformes(d.anillos)); }
      const cap = SS.interiores && SS.interiores[d.id]; if (cap) { D.CORTE = 1; Object.assign(u, SS.uniformesCorte(d.id)); }
      this.mat = new THREE.ShaderMaterial({ defines: D, uniforms: u, vertexShader: SS.GL.planetaV, fragmentShader: SS.GL.planetaF });
      this.malla = this.malla || new THREE.Mesh(rejilla(40, 14), this.mat); this.malla.material = this.mat; this.malla.frustumCulled = false; this.malla.renderOrder = 0;
      if (this.aire) {
        geoAire = geoAire || new THREE.SphereGeometry(1, 128, 80); this.matAire = new THREE.ShaderMaterial({ defines: d.id === 'tierra' ? { TIERRA: 1 } : {}, uniforms: u, vertexShader: SS.GL.aireV, fragmentShader: SS.GL.aireF, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
        if (this.capa) this.capa.material = this.matAire; else { this.capa = new THREE.Mesh(geoAire, this.matAire); this.capa.frustumCulled = false; this.capa.renderOrder = 20; }
      } else if (this.capa) this.capa.visible = false;
      const a = tx.alt, R = Math.min(...r); this.hmax = d.forma ? d.forma[0] * 1.7 : a ? (a[3] === 'abs' ? .12 : Math.max(0, (a[1] + a[2]) / 1000 / R)) : 0;
    }
    /* pide los mapas por adelantado */
    preparar(calidad) { for (const [m] of this.texs) { m.pedir('1k'); m.pedir(calidad > 0 ? '4k' : '2k'); } if (this.alt) this.alt.pedir('2k'); }
    /* alterna entre lo que se ve desde el espacio y la superficie bajo las nubes */
    verSuperficie(si) { if (!this.def.sup || si === this.modoSup) return; this.modoSup = si; if (this.def.id === 'tierra') return; const m = this.mat, ma = this.matAire; this.crear(); setTimeout(() => { m.dispose(); if (ma) ma.dispose(); }, 5000); }   // se borra más tarde: puede estar compilándose todavía
    prepararTierra(fecha) {
      const m = fecha.getUTCMonth() + (fecha.getUTCDate() - 15.5) / 30.5, a = Math.floor(m), f = m - a, nm = k => 'tierra_mes' + String(((k % 12) + 12) % 12 + 1).padStart(2, '0');
      const A = SS.Tex.mapa(nm(a), { srgb: true }), B = SS.Tex.mapa(nm(a + 1), { srgb: true }); this.mesA = A; this.mesB = B; this.u.uMesA.value = A.tex; this.u.uMesB.value = B.tex; this.u.uMezMes.value = f;
    }
    /* ctx: { cam, pix, alto, luz, tierraFecha, seg, dias } ; est: { pos, ejes, rpx, sol, dSol, ocl, brillo } */
    actualizar(ctx, est) {
      const u = this.u, r = u.uRad.value, e = est.ejes, rel = V.res(ctx.cam, est.pos), b = [V.dot(rel, e.x), V.dot(rel, e.y), V.dot(rel, e.z)], esc = est.escala || 1;
      if (esc !== 1) { b[0] /= esc; b[1] /= esc; b[2] /= esc; }
      u.uCam.value.set(b[0], b[1], b[2]); const c = [b[0] / r.x, b[1] / r.y, b[2] / r.z], D = Math.max(1.00001, V.mod(c)), ec = V.uni(c); u.uD.value = D; u.uEc.value.set(...ec);
      const f = ctx.frente, fb = [V.dot(f, e.x) / r.x, V.dot(f, e.y) / r.y, V.dot(f, e.z) / r.z], k = V.dot(fb, ec); let t = V.res(fb, V.esc(ec, k)); const tm = V.mod(t); if (tm < 1e-7 * V.mod(fb) || !(tm > 0)) t = Math.abs(ec[2]) < .9 ? V.cruz([0, 0, 1], ec) : V.cruz([1, 0, 0], ec);
      const e1 = V.uni(t), e2 = V.cruz(ec, e1); u.uE1.value.set(...e1); u.uE2.value.set(...e2); u.uJunta.value = SS.suave(1.6, 1.05, D) * SS.suave(.2, .8, tm / V.mod(fb));
      const ex = (SS.opc.relieve || 1), hm = this.hmax * (this.def.forma ? 1 : ex); u.uTmax.value = this.def.lobulos ? 3.135 : Math.min(3.1, Math.acos(1 / D) + Math.acos(1 / (1 + hm)) + .012 + (this.def.forma ? .12 : 0));
      u.uRot.value.set(e.x[0] * esc, e.y[0] * esc, e.z[0] * esc, e.x[1] * esc, e.y[1] * esc, e.z[1] * esc, e.x[2] * esc, e.y[2] * esc, e.z[2] * esc);
      const aB = w => [V.dot(w, e.x), V.dot(w, e.y), V.dot(w, e.z)], s = aB(est.sol); u.uSol.value.set(...s); u.uLuz.value.set(1, .985, .96).multiplyScalar(est.luz); u.uAmb.value = est.luz * (.0012 + .16 * (SS.opc.luzNoche || 0)); u.uSolAng.value = 695700 / est.dSol; u.uPix.value = ctx.pix;
      u.uNOcl.value = est.ocl.length; est.ocl.forEach((o, i) => { const q = aB(o.p); u.uOcl.value[i].set(q[0], q[1], q[2], o.r); }); u.uRojo.value.w = est.rojo || 0;
      if (est.brillo) { const q = aB(est.brillo.d); u.uBri.value.set(q[0], q[1], q[2], est.brillo.i * est.luz); u.uBriC.value.set(...est.brillo.c); } else u.uBri.value.w = 0;
      if (u.uExag) u.uExag.value = ex * (this.def.relK || 1); if (u.uAltK) u.uAltK.value.z = u.uAltK.value.w ? 1 : ex;
      const dn = Math.max(D - 1, .004), need = Math.PI * 2 / (ctx.pix * Math.max(dn, .0001)), niv = need > 4700 ? '8k' : need > 1150 ? '4k' : '1k'; this.necesita = need;
      if (this.mapa || this.def.id === 'tierra') for (const [m, q] of this.texs) m.pedir(need * q > 4700 && ctx.calidad > 1 ? '8k' : need * q > 1150 ? (ctx.calidad > 0 ? '4k' : '2k') : '1k');
      if (this.alt) { this.alt.pedir('2k'); u.uAltLod.value = Math.max(0, Math.log2(this.alt.ancho.value / (est.rpx > 260 ? 1500 : est.rpx > 60 ? 600 : 200))); }
      if (this.def.gas) u.uGas.value.y = ctx.dias % 8000; const viva = Math.abs(ctx.veloc) <= 60; u.uSeg.value = viva ? ctx.seg % 5000 : ctx.seg % 5000;
      if (this.def.id === 'tierra') { this.prepararTierra(ctx.fecha); const m4 = need > 1150 && ctx.calidad > 0 ? '4k' : '1k'; this.mesA.pedir(m4); this.mesB.pedir(m4); u.uVerNubes.value = (this.modoSup ? 0 : 1) * SS.suave(2.5, 14, V.mod(rel) - 6371); u.uNubDesp.value = -((ctx.dias * .008) % 1); }
      const n = NIV.find(x => est.rpx < x[0]); this.malla.geometry = rejilla(ctx.calidad > 0 ? n[1] : Math.max(32, n[1] >> 1), ctx.calidad > 0 ? n[2] : Math.max(12, n[2] >> 1));
      this.malla.visible = true; if (this.capa) this.capa.visible = !!this.aire && SS.opc.atmosfera !== false && this.aire.a.h / r.x * est.rpx > .25; if (u.uAire) u.uAire.value = SS.opc.atmosfera === false ? 0 : 1;
    }
    ocultar() { this.malla.visible = false; if (this.capa) this.capa.visible = false; }
    soltar() { for (const [m] of this.texs) if (m.nivel > 0) m.soltar(); if (this.def.id === 'tierra' && this.mesA) { this.mesA.soltar(); this.mesB.soltar(); } }
  }
  SS.Planeta = Planeta; SS.rejilla = rejilla;
})(SS);
