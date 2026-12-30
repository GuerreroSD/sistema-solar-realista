/* =====================================================================
   TEXTURAS — imágenes gigantes sin servidor y sin tirones
   ---------------------------------------------------------------------
   Un navegador no deja que WebGL lea imágenes de file://, así que cada
   mapa se guarda como WebP en base64 dentro de texturas/<nombre>.js.
   Se carga primero el nivel 1k; el 4k y el 8k solo al acercarse. La
   subida a la tarjeta gráfica se hace por franjas, repartida en varios
   fotogramas, y los niveles altos se liberan al alejarse.
   ===================================================================== */
(function (SS) {
  'use strict';
  let gl, ren, aniso = 1, extAniso, maxTex = 4096;
  const ORDEN = ['1k', '2k', '4k', '6k', '8k'];
  const mapas = new Map(), imagenes = {}, cola = [];
  let subida = null, cargando = 0;
  SS.imagen = (nombre, b64) => { imagenes[nombre] = b64; };

  function iniciar(renderer) {
    ren = renderer; gl = renderer.getContext(); maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    extAniso = gl.getExtension('EXT_texture_filter_anisotropic'); if (extAniso) aniso = Math.min(16, gl.getParameter(extAniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
  }
  const enlazar = t => { ren.state.activeTexture(gl.TEXTURE0); ren.state.bindTexture(gl.TEXTURE_2D, t); };
  function pixeles(w, h, c, datos, o) {            // textura pequeña hecha a mano
    const t = gl.createTexture(); enlazar(t); limpiar();
    gl.texImage2D(gl.TEXTURE_2D, 0, c === 1 ? gl.R8 : (o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8), w, h, 0, c === 1 ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, datos);
    parametros(o, false); return t;
  }
  function limpiar() {
    const s = ren.state.pixelStorei ? ren.state : gl;
    s.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); s.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); s.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    s.pixelStorei(gl.UNPACK_ALIGNMENT, 1); s.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); s.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); s.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
  }
  function parametros(o, mips) {
    const P = (k, v) => gl.texParameteri(gl.TEXTURE_2D, k, v);
    P(gl.TEXTURE_WRAP_S, o.fijo ? gl.CLAMP_TO_EDGE : gl.REPEAT); P(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    P(gl.TEXTURE_MAG_FILTER, gl.LINEAR); P(gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (extAniso && mips) gl.texParameterf(gl.TEXTURE_2D, extAniso.TEXTURE_MAX_ANISOTROPY_EXT, aniso);
  }

  class Mapa {
    constructor(nombre, o) {
      this.nombre = nombre; this.o = o; const info = SS.indiceTex[nombre]; if (!info) console.warn('Falta la textura', nombre);
      this.info = info || { n: [], c: [.5, .5, .5], m: .5 }; this.niveles = ORDEN.filter(k => this.info.n.includes(k));
      this.nivel = -1; this.quiero = -1; this.pedido = -1; this.uso = 0;
      const c = o.canal === 1 ? new Uint8Array([Math.round((o.vacio ?? .5) * 255)]) : new Uint8Array([...this.info.c.map(x => Math.round(255 * Math.min(1, (x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055)))), 255]);
      this.tex = new THREE.ExternalTexture(pixeles(1, 1, o.canal === 1 ? 1 : 4, c, o)); this.base = this.tex.sourceTexture; this.u = { value: this.tex }; this.ancho = { value: 1 };
    }
    /* pide un nivel de detalle: '1k', '4k', '8k'… (se queda con el mejor disponible que no lo supere) */
    pedir(k) {
      this.uso = performance.now(); let q = -1; const tope = ORDEN.indexOf(k); this.niveles.forEach((n, i) => { if (ORDEN.indexOf(n) <= tope && parseInt(n) * 1024 <= maxTex) q = i; });
      if (q < 0 && this.niveles.length) q = 0; if (q === this.quiero) return this; this.quiero = q; this.avanzar(); return this;
    }
    avanzar() {
      if (this.quiero <= this.nivel || this.pedido > this.nivel) return;
      const sig = this.nivel < 0 ? 0 : this.quiero; this.pedido = sig; cola.push({ m: this, i: sig, pr: this.nivel < 0 ? 0 : 1 }); cola.sort((a, b) => a.pr - b.pr); atender();
    }
    poner(tex, i, w) {
      const vieja = this.tex.sourceTexture; this.tex.sourceTexture = tex; this.nivel = i; this.pedido = -1; this.ancho.value = w; if (vieja) gl.deleteTexture(vieja); ren.state.unbindTexture();
      SS.avisa('textura', this); this.avanzar();
    }
    /* vuelve al nivel 1k para ahorrar memoria, salvo que otro objeto la esté usando: varias galaxias comparten imagen */
    soltar() { if (this.nivel <= 0 || this.pedido > this.nivel || performance.now() - this.uso < 4000) return; this.quiero = 0; this.nivel = -1; this.avanzar(); }
  }
  async function leer(archivo) {
    let img; const url = 'texturas/' + archivo + (SS.imagenesSueltas ? '.webp' : '.js');
    if (SS.imagenesSueltas) { const r = await fetch(url); if (!r.ok) throw new Error('No se pudo cargar ' + url); img = await r.blob(); }   // versión en línea: archivos WebP normales
    else { if (!imagenes[archivo]) await SS.cargarScript(url); const s = imagenes[archivo]; delete imagenes[archivo]; SS.olvidarScript(url); img = new Blob([SS.bytes(s)], { type: 'image/webp' }); }
    return createImageBitmap(img, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  }
  function atender() {
    while (cargando < 3 && cola.length) {
      const t = cola.shift(), n = t.m.niveles[t.i]; cargando++;
      leer(t.m.nombre + '_' + n).then(b => { listas.push({ m: t.m, i: t.i, b }); }).catch(e => { console.warn(e.message); t.m.pedido = -1; t.m.niveles = t.m.niveles.filter(x => x !== n); }).finally(() => { cargando--; atender(); });
    }
  }
  const listas = [];
  /* se llama en cada fotograma: sube unas pocas franjas */
  function actualizar(presupuesto) {
    const t0 = performance.now();
    while (performance.now() - t0 < presupuesto) {
      if (!subida) {
        if (!listas.length) return; const q = listas.shift(), w = q.b.width, h = q.b.height, r = q.m.o.canal === 1, t = gl.createTexture(); enlazar(t);
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, r ? gl.R8 : (q.m.o.srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8), w, h); parametros(q.m.o, true); subida = { q, t, y: 0, w, h, r };
      }
      const s = subida, n = Math.min(s.h - s.y, Math.max(64, Math.round(1.6e6 / s.w))); enlazar(s.t); limpiar(); (ren.state.pixelStorei ? ren.state : gl).pixelStorei(gl.UNPACK_SKIP_ROWS, s.y);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, s.y, s.w, n, s.r ? gl.RED : gl.RGBA, gl.UNSIGNED_BYTE, s.q.b); s.y += n; limpiar();
      if (s.y >= s.h) { gl.generateMipmap(gl.TEXTURE_2D); s.q.b.close(); subida = null; s.q.m.poner(s.t, s.q.i, s.w); return; }
    }
  }
  function mapa(nombre, o = {}) {
    const k = nombre + (o.canal || 4); if (!mapas.has(k)) mapas.set(k, new Mapa(nombre, Object.assign({ canal: 4, srgb: true }, o))); return mapas.get(k);
  }
  const ocupado = () => cola.length + listas.length + cargando + (subida ? 1 : 0);
  SS.indiceTex = SS.indiceTex || {};
  SS.Tex = { leer, iniciar, mapa, actualizar, ocupado, mapas, get max() { return maxTex; } };
})(SS);
