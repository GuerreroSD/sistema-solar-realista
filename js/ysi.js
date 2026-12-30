/* =====================================================================
   ¿Y SI…? — el cielo de tu ciudad con un solo cambio
   ---------------------------------------------------------------------
   Los tamaños en el cielo son exactos: cada mundo se pone a la distancia
   a la que está hoy la Luna, y los anillos guardan la proporción de los
   de Saturno. Lo que no se calcula son las mareas que nos destrozarían.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, G = Math.PI / 180, M = SS.motor, T = SS.tiempo;
  const Y = SS.YSi = { activo: null, pos: {}, gal: null, luz: null, an: null };
  const sitioLuna = () => V.sum(SS.posEn('tierra', T.d), SS.Efem.posRel(301, T.d)), ciudad = () => (SS.ui && SS.ui.ciudad) || SS.vistas.ciudadPorDefecto();
  const altura = (c, u) => Math.asin(V.dot(u, SS.vistas.marco('tierra', c.lat, c.lon).z)) / G, desde = (c, o) => SS.vistas.desde(Object.assign({ lat: c.lat, lon: c.lon, tz: c.tz }, o)), ritmo = v => { T.pausa = false; T.veloc = v; SS.avisa('tiempo'); };
  /* próximo atardecer con la Luna casi llena y a la altura pedida ; sol: altura del Sol en ese momento */
  function tarde(c, al, sol) {
    const hoy = new Date(); let m = 1e9, r = T.d; for (let f = 118; f <= 174; f += 8) { const d = SS.vistas.horaSol('tierra', c.lat, c.lon, sol, SS.Efem.deFecha(Astronomy.SearchMoonPhase(f, hoy, 40).date) - .5); SS.fijarFecha(d); const e = Math.abs(altura(c, V.uni(SS.Efem.posRel(301, d))) - al); if (e < m) { m = e; r = d; } } SS.fijarFecha(r);
  }
  /* luz que llega al suelo desde el planeta o desde los anillos: dirección e intensidad (Sol = 1). De noche va reforzada, como hace el ojo al acostumbrarse */
  const refuerzo = h => SS.mez(1, 44, SS.suave(.03, -.16, h)), luzDe = id => h => { const p = SS.posDe('tierra'), r = V.res(SS.posDe(id), p), d = V.mod(r), u = V.esc(r, 1 / d), c = SS.cuerpos.get(id), f = (1 - V.dot(u, V.uni(V.esc(p, -1)))) / 2; return { u, i: c.alb * .8 * (c.r[0] / d) ** 2 * f * f * refuerzo(h) }; };
  const luzAnillos = h => { const e = SS.ejesDe('tierra'), t = SS.posDe('tierra'), o = V.res(SS.Cam.cam.pos, t), a0 = Math.atan2(V.dot(o, e.y), V.dot(o, e.x)), s = V.uni(V.esc(t, -1)); let u = [0, 0, 0], n = 0; for (let i = -3; i <= 3; i++) { const a = a0 + i * .3, p = V.esc(V.sum(V.esc(e.x, Math.cos(a)), V.esc(e.y, Math.sin(a))), 12100), q = V.dot(p, s); if (q < 0 && V.mod(V.res(p, V.esc(s, q))) < 6378) continue; u = V.sum(u, V.uni(V.res(p, o))); n++; } return n ? { u: V.uni(u), i: .028 * n / 7 * refuerzo(h) } : null; };
  const vecino = (id, al, baja, fov) => (c, k) => { Y.pos = { [id]: sitioLuna, luna: () => SS.posEn(id, T.d) }; Y.luz = luzDe(id); tarde(c, al, 9); desde(c, { nombre: c.nombre, sigue: id, alt: -baja, fov, ysi: k }); ritmo(60); };

  Y.lista = [
    { k: 'jupiter', id: 'jupiter', n: 'Júpiter en el lugar de la Luna', s: '41 veces más ancho que ella', ver: vecino('jupiter', 19, 6, 54),
      t: 'Júpiter, a la distancia de la Luna. De noche nos alumbraría como un día muy nublado. Y no giraría él a nuestro alrededor: la Tierra le daría una vuelta cada día y medio.' },
    { k: 'saturno', id: 'saturno', n: 'Saturno en el lugar de la Luna', s: 'Sus anillos medirían 79 lunas en fila', ver: vecino('saturno', 25, 8, 66),
      t: 'Saturno, a la distancia de la Luna. De punta a punta, los anillos ocuparían 39 grados de cielo: casi cuatro puños con el brazo estirado.' },
    { k: 'anillos', id: 'tierra', n: 'La Tierra con anillos', s: 'Como los de Saturno, a su misma proporción',
      t: 'Un arco de este a oeste, siempre en el mismo lugar del cielo. Al hacerse de noche, la sombra de la Tierra lo corta. Un estudio de 2024 propone que hace 466 millones de años tuvimos uno de verdad.',
      ver(c, k) {
        const a = Math.abs(c.lat); if (a < 15 || a > 46) c = SS.vistas.ciudades.find(x => x.nombre === (c.lat < 0 ? 'Santiago' : 'Madrid')); const hoy = SS.Efem.deFecha(new Date()); let d = hoy; const an = new Date().getUTCFullYear(), dec = q => { const p = SS.posEn('tierra', q), z = SS.dirARDec(0, 90); return -V.dot(V.uni(p), z); };
        if (dec(hoy) * (c.lat < 0 ? -1 : 1) < .2) d = SS.Efem.deFecha(new Date(Date.UTC(an, c.lat < 0 ? 11 : 5, 21, 12))); if (d < hoy) d += 365.25; SS.fijarFecha(SS.vistas.horaSol('tierra', c.lat, c.lon, 11, d)); montarAnillo(); Y.luz = luzAnillos; desde(c, { nombre: c.nombre, az: c.lat < 0 ? 8 : 172, alt: 17, fov: 74, ysi: k }); ritmo(120);
      } },
    { k: 'andromeda', id: null, punto: '#c3d2f2', n: 'Andrómeda junto a la Luna', s: 'En el cielo es seis veces más ancha que ella',
      t: 'Las dos a la misma escala. Andrómeda es así de grande en el cielo de verdad, pero su luz es tan débil que los ojos solo captan el centro. Aquí le hemos dado el brillo que haría falta para verla entera.',
      ver(c, k) {
        const an = new Date().getUTCFullYear(), n = SS.vistas.noche(c.lat, c.lon, SS.Efem.deFecha(new Date(Date.UTC(an, 9, 24, 12)))), u = V.uni(SS.destinos.get('andromeda').pos); let m = -9, r = n; for (let i = 0; i < 40; i++) { const d = n + i / 96; SS.fijarFecha(d); if (altura(c, V.uni(V.esc(SS.posDe('tierra'), -1))) > -15) continue; const h = altura(c, u); if (h > m) { m = h; r = d; } } SS.fijarFecha(r); Y.gal = 'andromeda'; const p31 = SS.destinos.get('andromeda').pos;
        Y.pos = { luna: () => { const p = SS.posEn('tierra', T.d), v = V.uni(V.res(p31, p)), l = V.uni(V.cruz(v, SS.vistas.marco('tierra', c.lat, c.lon).z)); return V.sum(p, V.esc(V.uni(V.sum(v, V.esc(l, Math.tan(3.1 * G)))), 384400)); } };
        desde(c, { nombre: c.nombre, sigue: 'andromeda', az: 1.5, alt: -SS.lim(m - 3, -1, 1), fov: innerWidth > innerHeight ? 9.5 : 15, ysi: k }); ritmo(60);
      } },
  ];
  /* los anillos usan los mismos datos de luz y cámara que la esfera de la Tierra */
  function montarAnillo() { const o = SS.objeto('tierra'); if (!Y.an || Y.an.de !== o.u) { if (Y.an) { M.escena.remove(Y.an.malla); Y.an.malla.material.dispose(); } Y.an = new SS.Anillos('tierra', null, o.u); Y.an.de = o.u; M.escena.add(Y.an.malla); } Y.an.malla.visible = true; }

  Y.ver = k => { const x = Y.lista.find(q => q.k === k); if (!x) return; Y.salir(); Y.activo = k; x.ver(ciudad(), k); if (SS.ui && !SS.Recorrido.activo) SS.ui.aviso(SS.fino(x.t), 16000); };
  Y.salir = () => { Y.activo = null; Y.pos = {}; Y.gal = Y.luz = null; if (Y.an) Y.an.malla.visible = false; SS.fijarFecha(T.d); };
  SS.on('observador', o => { if (Y.activo && !(o && o.ysi)) Y.salir(); });
})(SS);
