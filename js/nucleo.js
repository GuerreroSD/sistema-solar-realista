/* =====================================================================
   NÚCLEO — espacio de nombres común, registro de datos y utilidades
   ---------------------------------------------------------------------
   Todo el programa cuelga del objeto global SS. Los archivos se cargan
   como scripts clásicos para que index.html funcione con doble clic,
   sin servidor y sin conexión a internet.
   ===================================================================== */
(function () {
  'use strict';
  const SS = window.SS = window.SS || {};

  /* ---- datos: cada archivo de /datos llama a SS.dato("nombre", {...}) ---- */
  SS.datos = {};
  SS.dato = (nombre, objeto) => { SS.datos[nombre] = objeto; };

  /* ---- carga de scripts bajo demanda (texturas y catálogos grandes) ---- */
  const cargados = new Map();
  SS.cargarScript = url => {
    if (cargados.has(url)) return cargados.get(url);
    const p = new Promise((ok, mal) => {
      const e = document.createElement('script'); e.async = true; e.src = url;
      e.onload = () => { e.remove(); ok(); };
      e.onerror = () => { e.remove(); cargados.delete(url); mal(new Error('No se pudo cargar ' + url)); };
      document.head.appendChild(e);
    });
    cargados.set(url, p); return p;
  };
  SS.olvidarScript = url => cargados.delete(url);
  SS.pedirDato = async nombre => {
    if (!SS.datos[nombre]) await SS.cargarScript('datos/' + nombre + '.js');
    return SS.datos[nombre];
  };

  /* ---- base64 -> arreglos con tipo ---- */
  SS.bytes = s => {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
    const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a;
  };
  SS.f32 = s => { const a = SS.bytes(s); return new Float32Array(a.buffer, a.byteOffset, a.byteLength >> 2); };
  SS.i16 = s => { const a = SS.bytes(s); return new Int16Array(a.buffer, a.byteOffset, a.byteLength >> 1); };
  SS.u16 = s => { const a = SS.bytes(s); return new Uint16Array(a.buffer, a.byteOffset, a.byteLength >> 1); };

  /* ---- números y texto ---- */
  SS.lim = (x, a, b) => Math.min(b, Math.max(a, x));
  SS.mez = (a, b, t) => a + (b - a) * t;
  SS.suave = (a, b, x) => { const t = SS.lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  SS.azar = semilla => { let s = semilla >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const fmt = {};
  SS.num = (x, dec = 0) => {                       // formato numérico en español: 149 597 870,7
    const k = dec; fmt[k] = fmt[k] || new Intl.NumberFormat('es-ES', { maximumFractionDigits: dec, useGrouping: 'always' });
    return fmt[k].format(x).replace(/\./g, '\u202F');
  };
  SS.sig = (x, c = 3) => { if (!x) return '0'; const d = Math.max(0, c - 1 - Math.floor(Math.log10(Math.abs(x)))); return SS.num(+x.toPrecision(c), Math.min(d, 8)); };
  const UA = 149597870.7, AL = 9.4607304725808e12, PC = 3.0856775814913673e13;
  SS.K = { UA, AL, PC, C: 299792.458 };
  SS.distancia = km => {
    const a = Math.abs(km);
    if (a < 1) return SS.sig(km * 1000, 3) + ' m';
    if (a < 1e4) return SS.sig(km, 3) + ' km';
    if (a < 1e6) return SS.num(+km.toPrecision(4)) + ' km';
    if (a < 3e7) return SS.sig(km / 1e6, 3) + ' millones de km';
    if (a < 0.2 * AL) return SS.sig(km / UA, 3) + ' UA';
    if (a < 1e4 * AL) return SS.sig(km / AL, 3) + ' años luz';
    if (a < 1e6 * AL) return SS.num(+(km / AL).toPrecision(3)) + ' años luz';
    if (a < 1e9 * AL) return SS.sig(km / AL / 1e6, 3) + ' millones de años luz';
    return SS.sig(km / AL / 1e9, 3) + ' mil millones de años luz';
  };
  SS.tiempoLuz = km => {
    const s = km / SS.K.C;
    if (s < 1) return SS.sig(s * 1000, 2) + ' milisegundos'; if (s < 90) return SS.sig(s, 3) + ' s'; if (s < 5400) return SS.sig(s / 60, 3) + ' min';
    if (s < 172800) return SS.sig(s / 3600, 3) + ' h'; if (s < 3.15576e7) return SS.sig(s / 86400, 3) + ' días';
    const a = s / 3.15576e7; if (a < 1e6) return SS.sig(a, 3) + ' años'; if (a < 1e9) return SS.sig(a / 1e6, 3) + ' millones de años'; return SS.sig(a / 1e9, 3) + ' mil millones de años';
  };
  SS.masa = kg => { const e = Math.floor(Math.log10(kg)); const s = String(e).replace(/[0-9]/g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+c]).replace('-', '⁻'); return SS.num(kg / 10 ** e, 3) + ' × 10' + s + ' kg'; };
  SS.sinTilde = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  /* ---- preferencias guardadas en este equipo ---- */
  const CLAVE = 'sistema-solar-realista';
  let guardado = {}; try { guardado = JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; } catch (e) { /* sin almacenamiento */ }
  SS.opc = Object.assign({
    calidad: 'auto', orbitas: true, orbitasLunas: true, etiquetas: true, constelaciones: false, asteroides: true, sondas: false, redSimulada: true, todasLunas: false, orbitasMenores: false, zonaHab: false,
    ampliar: false, relieve: 1, luzNoche: 0.0, estrellas: 1, brillo: 1, narrar: false, atmosfera: true, paisaje: true, movReducido: matchMedia('(prefers-reduced-motion: reduce)').matches,
  }, guardado);
  SS.guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(SS.opc)); } catch (e) { /* sin almacenamiento */ } };

  /* ---- avisos entre módulos ---- */
  const oyentes = {};
  SS.on = (ev, f) => { (oyentes[ev] = oyentes[ev] || []).push(f); };
  SS.avisa = (ev, dato) => { for (const f of oyentes[ev] || []) f(dato); };
})();
