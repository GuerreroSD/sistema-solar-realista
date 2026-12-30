/* =====================================================================
   ARRANQUE — comprueba el equipo, carga la Tierra y abre la portada
   ===================================================================== */
(function (SS) {
  'use strict';
  const $ = s => document.querySelector(s), lienzo = $('#lienzo'), M = SS.motor, por = $('#portada'), bar = $('#carga i'), txt = $('#carga p');
  const fallo = (t, d) => { $('#carga').hidden = true; const e = $('#bots'); e.hidden = false; e.replaceChildren(SS.h('p', { style: 'max-width:34em;margin:0' }, SS.h('b', {}, t), ' ', d)); };
  let gl = null; try { gl = document.createElement('canvas').getContext('webgl2'); } catch (e) { /* sin WebGL */ }
  if (!gl) { fallo('Este navegador no puede mostrar gráficos 3D.', 'Prueba con una versión reciente de Chrome, Edge, Firefox o Safari, y comprueba que la aceleración por hardware está activada en los ajustes.'); return; }
  const suelta = gl.getExtension('WEBGL_lose_context'); if (suelta) suelta.loseContext();

  SS.prepararCuerpos(SS.datos.lunas); SS.tiempo.d = SS.Efem.deFecha(new Date());
  try { M.iniciar(lienzo); } catch (e) { fallo('No se han podido iniciar los gráficos 3D.', 'Cierra otras pestañas pesadas y recarga la página.'); return; }
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); M.listo = false; por.classList.remove('fuera'); por.hidden = false; fallo('El controlador gráfico se ha reiniciado.', 'Recarga la página para seguir.'); });
  SS.Cam.conectar(lienzo); SS.ui.montar();

  /* ---- portada: la cara de noche de la Tierra, con el Sol asomando por el borde mientras se carga el resto ---- */
  const V = SS.V3, G = Math.PI / 180, hoy = () => SS.Efem.deFecha(new Date());
  const cerca = innerWidth > innerHeight, enPortada = SS.portada = { t: 0, hora: 0 }, plano = () => { const x = SS.opc.movReducido ? 1 : 1 - Math.exp(-enPortada.t / 7); return cerca ? SS.asoma('tierra', 'sol', 1.62, SS.mez(-3.2, .55, x) + enPortada.t * .004, 41, .44, .34) : SS.asoma('tierra', 'sol', 1.9, SS.mez(-3.2, .55, x) + enPortada.t * .004, 72, .25, .42); };
  SS.Cam.irA('tierra', { corte: 1 }); SS.Cam.hueco(0, 0, true); enPortada.hora = SS.horaDeLuces(plano().dir); SS.fijarFecha(SS.tiempo.d + enPortada.hora);
  const amanece = dt => { if (!enPortada.fuera) { M.expoK = 14; enPortada.t += Math.min(dt, .05) * (M.dib.get('tierra') && M.dib.get('tierra').listo ? 1 : 0); const p = plano(); SS.Cam.poner(p.dir, p.dist, p.gy, p.gp); } }; SS.on('cuadro', amanece); M.sinOrbitas = true; M.arrancar();

  let listo = false; const t0 = performance.now(); const mira = setInterval(() => {
    const o = M.dib.get('tierra'), hecho = o && o.listo, tex = !SS.Tex.ocupado(), t = (performance.now() - t0) / 1000, p = hecho ? (tex ? 1 : .86) : Math.min(.8, .1 + t / (t + 5)); bar.style.width = p * 100 + '%'; txt.textContent = hecho ? 'Colocando los mapas…' : 'Preparando la Tierra…'; if (!(hecho && (tex || t > 14))) return; clearInterval(mira); abrir();
  }, 120);
  const destino = () => { const id = decodeURIComponent(location.hash.slice(1)); return id && (SS.cuerpos.has(id) || SS.destinos.has(id)) ? id : null; };
  function abrir() {
    listo = true; $('#carga').hidden = true; const b = $('#bots'); b.hidden = false; const d = destino(); if (d) { entrar(() => SS.ui.visitar(d)); return; } $('#explorar').focus({ preventScroll: true });
    /* con la portada ya visible, se preparan los mundos más visitados sin que se note */
    const suelos = ids => M.calidad && M.paisaje && SS.opc.paisaje !== false ? M.paisaje.adelantar(M.calidad, ids) : null; M.calentar(['luna', 'marte']).then(() => suelos(['luna'])).then(() => M.calentar(M.calidad ? ['sol', 'jupiter', 'saturno', 'venus'] : [])).then(() => M.galaxias.preparar(M.calidad)).then(() => suelos(['tierra', 'marte']));
  }
  /* la Tierra gira hasta la hora de verdad durante el vuelo */
  function alPresente() { const d0 = SS.tiempo.d, t0 = performance.now(); let u = d0; const paso = () => { if (Math.abs(SS.tiempo.d - u) > .002) return;   /* alguien ha elegido otra fecha: se respeta */ const x = Math.min(1, (performance.now() - t0) / 2600), g = x * x * (3 - 2 * x); SS.fijarFecha(u = d0 + (hoy() - d0) * g); if (x < 1) requestAnimationFrame(paso); }; paso(); }
  function entrar(f) { if (!listo) return; por.classList.add('fuera'); setTimeout(() => { por.hidden = true; }, 800); document.body.classList.add('listo'); enPortada.fuera = true; M.expoK = 1; $('#ui').hidden = false; $('#etiquetas').hidden = false; M.sinOrbitas = false; SS.ui.hueco(); lienzo.focus({ preventScroll: true }); if (f) { if (enPortada.hora) SS.fijarFecha(hoy()); f(); } else { SS.Cam.irA('tierra', { dur: 3.2 }); alPresente(); if (innerWidth <= 700) SS.Ficha.plegar(true); } }
  $('#explorar').onclick = () => { entrar(); SS.ui.aviso(matchMedia('(pointer: coarse)').matches ? 'Arrastra para girar, usa dos dedos para acercarte y toca un nombre para viajar' : 'Arrastra para girar, usa la rueda para acercarte y haz clic en un nombre para viajar', 6500); };
  /* dentro de otra página, los enlaces deben ser sencillos para que se abran fuera */
  if (window.top !== window) ['pointerdown', 'keydown'].forEach(t => addEventListener(t, e => { const a = e.target.closest && e.target.closest('a[target]'); if (a) a.removeAttribute('target'); }, true));
  $('#peli').onclick = () => { if (listo) SS.Cine.empezar(); };
  $('#guiar').onclick = () => entrar(() => { SS.ui.abrir('recorridos'); }); SS.entrar = entrar;
  /* la dirección recuerda el último mundo visitado, para poder compartirla o guardarla */
  SS.on('llegada', id => { if (!document.body.classList.contains('listo') || !SS.cuerpos.has(id)) return; try { location.replace('#' + id); } catch (e) { /* no disponible */ } }); addEventListener('hashchange', () => { const d = destino(); if (d && d !== SS.Cam.cam.foco) SS.ui.visitar(d); });
})(SS);
