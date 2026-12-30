/* =====================================================================
   VISTAS — mirar el cielo desde un lugar y revivir eventos reales
   ---------------------------------------------------------------------
   El observador se coloca de pie en un punto de un mundo, con su propio
   horizonte: norte, este y cénit. Con las posiciones calculadas para la
   fecha, el cielo que se ve es el que había o habrá allí ese día.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, M = SS.motor, G = Math.PI / 180, E = SS.vistas = {};

  /* norte, este y cénit de un lugar, y su posición sobre el elipsoide */
  function marco(id, lat, lon) { const e = SS.ejesDe(id), c = Math.cos(lat * G), s = Math.sin(lat * G), cl = Math.cos(lon * G), sl = Math.sin(lon * G), m = (a, b, d) => [0, 1, 2].map(k => e.x[k] * a + e.y[k] * b + e.z[k] * d); return { x: m(-s * cl, -s * sl, c), y: m(-sl, cl, 0), z: m(c * cl, c * sl, s) }; }
  function punto(id, lat, lon, alt = 0) {
    const e = SS.ejesDe(id), c = SS.cuerpos.get(id), r = c.base || c.r, n = [Math.cos(lat * G) * Math.cos(lon * G), Math.cos(lat * G) * Math.sin(lon * G), Math.sin(lat * G)], q = Math.hypot(r[0] * n[0], r[1] * n[1], r[2] * n[2]), p = [0, 1, 2].map(k => r[k] * r[k] * n[k] / q + n[k] * alt);
    return V.sum(SS.posDe(id), [0, 1, 2].map(k => e.x[k] * p[0] + e.y[k] * p[1] + e.z[k] * p[2]));
  }
  E.marco = marco; E.punto = punto;

  /* altura del terreno (km) leída del mapa de relieve en la tarjeta gráfica */
  let rt, mat;
  E.altura = (id, lat, lon) => {
    const o = M.dib.get(id), ren = M.ren; if (!o || !o.alt || !o.u.uAltK || o.alt.nivel < 0) return 0; const k = o.u.uAltK.value;
    rt = rt || new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); mat = mat || new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, p: { value: new THREE.Vector2() } }, vertexShader: SS.GL.vertPantalla, fragmentShader: 'uniform sampler2D t; uniform vec2 p; void main(){ float v = textureLod(t, p, 0.).r*255.; gl_FragColor = vec4(floor(v)/255., fract(v), 0., 1.); }' });
    mat.uniforms.t.value = o.u.uAlt.value; mat.uniforms.p.value.set(((lon / 360 + .5) % 1 + 1) % 1, .5 - lat / 180); const b = new Uint8Array(4); SS.pase(ren, mat, rt); ren.readRenderTargetPixels(rt, 0, 0, 1, 1, b); ren.setRenderTarget(null); const h = (k.x + k.y * (b[0] + b[1] / 255) / 255) * k.z; if (!k.w) return h;
    const c = SS.cuerpos.get(id), p = V.res(punto(id, lat, lon), SS.posDe(id)); return k.w + h - V.mod(p) + 0 * c.radio;
  };

  /* de pie en un lugar. o: { id, lat, lon, nombre, sigue, az, alt, fov, h (km sobre el suelo) } */
  E.desde = o => {
    const id = o.id || 'tierra', c = SS.cuerpos.get(id); let base = o.h ?? (id === 'tierra' ? 1.6 : Math.min(2.4, c.radio * .004)), suelo = 0, t = 0; const med = () => { if (performance.now() > t) { t = performance.now() + 1500; suelo = Math.max(id === 'tierra' ? 0 : -1e9, E.altura(id, o.lat, o.lon)); } return suelo; };
    SS.objeto(id); SS.Cam.observar({ lugar: id, nombre: o.nombre, lat: o.lat, lon: o.lon, tz: o.tz, sigue: o.sigue, az: (o.az || 0) * G, alt: (o.alt || 0) * G, fov: o.fov, ojo: o.ojo, nave: o.nave, ysi: o.ysi, suelo: true, base: () => marco(id, o.lat, o.lon), pos: () => punto(id, o.lat, o.lon, med() + base) });
  };
  /* desde el centro de un mundo, sin que su propio cuerpo tape la vista (tránsitos y conjunciones) */
  E.desdeEspacio = o => { const id = o.id || 'tierra', R = SS.radioDe(id) * 1.4; SS.Cam.observar({ lugar: id, nombre: o.nombre, sigue: o.sigue, az: 0, alt: (o.alt || 0) * G, fov: o.fov, base: () => ({ x: [1, 0, 0], y: [0, -1, 0], z: [0, 0, 1] }), pos: () => { const p = SS.posDe(id); return V.sum(p, V.esc(V.uni(V.res(SS.posDe(o.sigue), p)), R)); } }); };

  const fecha = f => SS.Efem.deFecha(new Date(f)), ritmo = (v, p) => { SS.tiempo.veloc = v; SS.tiempo.pausa = !!p; SS.avisa('tiempo'); };
  /* reproduce uno de los eventos del calendario (contenido-cosmos.js) */
  E.evento = async ev => {
    const d = fecha(ev.f), S = 1 / 86400; if (ev.q === 'sonda') { const k = SS.momentos[ev.id].findIndex(m => m[0].slice(0, 7) === ev.f.slice(0, 7)); if (k >= 0) { await SS.ui.momento(ev.id, k); return; } await SS.ui.sondas(); }
    if (ev.q === 'sol') { SS.fijarFecha(d - (ev.du / 2 + 40) * S); ritmo(10); E.desde({ lat: ev.lat, lon: ev.lon, tz: ev.tz, nombre: ev.l, sigue: 'sol', fov: 6.5 }); }
    else if (ev.q === 'luna') { SS.fijarFecha(d); const u = V.uni(V.res(SS.posDe('tierra'), SS.posDe('luna'))); SS.fijarFecha(d - 118 / 1440); ritmo(600); SS.Cam.irA('luna', { dir: V.sum(u, [0, 0, .04]), dist: 1737 * 4.6 }); }
    else if (ev.q === 'transito') { SS.fijarFecha(d - 3.6 / 24); ritmo(1800); E.desdeEspacio({ sigue: 'sol', fov: .82, nombre: 'La Tierra' }); }
    else if (ev.q === 'conjuncion') { SS.fijarFecha(d - .62); ritmo(7200); E.desdeEspacio({ sigue: ev.id, fov: ev.fov || 1, nombre: 'La Tierra' }); }
    else if (ev.q === 'nave') SS.visitarNave(ev.k, false, ev.f);
    else if (ev.q === 'lugar') { SS.fijarFecha(d); ritmo(1); const R = SS.radioDe(ev.id); SS.Cam.irA(ev.id, { seguir: true, az: ev.lon * G, el: ev.lat * G, dist: R * (ev.id === 'luna' ? 1.12 : 1.3) }); }
    else if (ev.q === 'cometa') { SS.fijarFecha(d); ritmo(86400 / 4); E.cometa(ev.id); }
    else { SS.fijarFecha(d); ritmo(ev.v || 1); const o = {}; if (ev.o && ev.o.mira) { const p = SS.posDe(ev.id), u = V.uni(V.res(p, SS.posDe(ev.o.mira))), h = V.uni(V.cruz(u, [0, 0, 1])); o.dir = V.uni(V.sum(u, V.sum(V.esc(h, .22), [0, 0, .10]))); } SS.Cam.irA(ev.id, o); }
  };
  /* cometa entero, con sus colas: desde un lado y con el Sol fuera de cuadro */
  E.cometa = (id, dur) => { const p = SS.posDe(id), s = V.uni(V.esc(p, -1)), h = V.uni(V.cruz([0, 0, 1], s)), a = V.cruz(s, h); SS.Cam.irA(id, { dir: V.uni(V.sum(V.sum(V.esc(h, .78), V.esc(a, .55)), V.esc(s, .12))), dist: SS.lim(V.mod(p) * .16, 6e6, 9e7), dur }); };

  /* ciudades para mirar el cielo: nombre, país, latitud, longitud, zona horaria */
  E.ciudades = [
    ['Santiago', 'Chile', -33.45, -70.67, 'America/Santiago'], ['Talca', 'Chile', -35.43, -71.67, 'America/Santiago'], ['San Pedro de Atacama', 'Chile', -22.91, -68.2, 'America/Santiago'], ['Punta Arenas', 'Chile', -53.16, -70.92, 'America/Punta_Arenas'],
    ['Buenos Aires', 'Argentina', -34.6, -58.38, 'America/Argentina/Buenos_Aires'], ['Montevideo', 'Uruguay', -34.9, -56.19, 'America/Montevideo'], ['Asunción', 'Paraguay', -25.28, -57.64, 'America/Asuncion'], ['La Paz', 'Bolivia', -16.5, -68.15, 'America/La_Paz'], ['Lima', 'Perú', -12.05, -77.04, 'America/Lima'], ['Quito', 'Ecuador', -.18, -78.47, 'America/Guayaquil'], ['Bogotá', 'Colombia', 4.71, -74.07, 'America/Bogota'], ['Caracas', 'Venezuela', 10.48, -66.9, 'America/Caracas'],
    ['Panamá', 'Panamá', 8.98, -79.52, 'America/Panama'], ['San José', 'Costa Rica', 9.93, -84.08, 'America/Costa_Rica'], ['Managua', 'Nicaragua', 12.11, -86.24, 'America/Managua'], ['Tegucigalpa', 'Honduras', 14.07, -87.19, 'America/Tegucigalpa'], ['San Salvador', 'El Salvador', 13.69, -89.22, 'America/El_Salvador'], ['Ciudad de Guatemala', 'Guatemala', 14.63, -90.51, 'America/Guatemala'], ['Ciudad de México', 'México', 19.43, -99.13, 'America/Mexico_City'], ['La Habana', 'Cuba', 23.11, -82.37, 'America/Havana'], ['Santo Domingo', 'República Dominicana', 18.49, -69.93, 'America/Santo_Domingo'], ['San Juan', 'Puerto Rico', 18.47, -66.11, 'America/Puerto_Rico'],
    ['Madrid', 'España', 40.42, -3.7, 'Europe/Madrid'], ['Barcelona', 'España', 41.39, 2.17, 'Europe/Madrid'], ['Sevilla', 'España', 37.39, -5.98, 'Europe/Madrid'], ['Las Palmas', 'España', 28.12, -15.43, 'Atlantic/Canary'], ['Malabo', 'Guinea Ecuatorial', 3.75, 8.78, 'Africa/Malabo'], ['São Paulo', 'Brasil', -23.55, -46.63, 'America/Sao_Paulo'], ['Nueva York', 'Estados Unidos', 40.71, -74.01, 'America/New_York'], ['Los Ángeles', 'Estados Unidos', 34.05, -118.24, 'America/Los_Angeles'], ['Londres', 'Reino Unido', 51.51, -.13, 'Europe/London'], ['París', 'Francia', 48.86, 2.35, 'Europe/Paris'], ['Roma', 'Italia', 41.9, 12.5, 'Europe/Rome'], ['El Cairo', 'Egipto', 30.04, 31.24, 'Africa/Cairo'], ['Nairobi', 'Kenia', -1.29, 36.82, 'Africa/Nairobi'], ['Nueva Delhi', 'India', 28.61, 77.21, 'Asia/Kolkata'], ['Tokio', 'Japón', 35.68, 139.69, 'Asia/Tokyo'], ['Sídney', 'Australia', -33.87, 151.21, 'Australia/Sydney'], ['Tromsø', 'Noruega', 69.65, 18.96, 'Europe/Oslo'], ['Base Amundsen-Scott', 'Polo Sur', -89.99, 0, 'Pacific/Auckland'],
  ].map(x => ({ nombre: x[0], pais: x[1], lat: x[2], lon: x[3], tz: x[4] }));
  /* ciudad con la misma zona horaria que este equipo */
  E.ciudadPorDefecto = () => { let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* sin datos */ } return E.ciudades.find(c => c.tz === z) || E.ciudades.find(c => c.nombre === 'Madrid'); };

  /* cielos de otros mundos: lugares con una vista que merece la pena */
  E.cielos = [
    { n: 'La Tierra desde la Luna', id: 'luna', lat: -9, lon: 83, sigue: 'tierra', fov: 32, alt: -7, h: 3, t: 'Desde el borde de la cara visible, la Tierra se ve baja, sobre el horizonte. Casi no se mueve: en el cielo lunar siempre está en el mismo sitio.' },
    { n: 'Puesta de sol en Marte', id: 'marte', lat: -4.59, lon: 137.44, sigue: 'sol', fov: 44, sol: 3.5, t: 'El polvo de Marte deja pasar mejor la luz azul alrededor del Sol, así que allí el atardecer es azul. Lugar: el cráter Gale.' },
    { n: 'Júpiter desde Europa', id: 'europa', lat: 6, lon: 74, sigue: 'jupiter', fov: 46, alt: -7, t: 'Júpiter ocupa en el cielo de Europa 24 veces el ancho de la Luna llena.' },
    { n: 'Júpiter desde Ío', id: 'io', lat: 8, lon: 70, sigue: 'jupiter', fov: 58, alt: -8.7, t: 'Ío está tan cerca que Júpiter mide casi 20 grados de ancho.' },
    { n: 'Saturno desde Mimas', id: 'mimas', lat: 14, lon: 64, sigue: 'saturno', fov: 74, alt: -10.5, t: 'Los anillos se ven de canto, como una línea, porque Mimas gira en su mismo plano.' },
    { n: 'Saturno desde Jápeto', id: 'japeto', lat: 6, lon: 83.5, sigue: 'saturno', fov: 13, alt: -2.5, t: 'Jápeto es la única luna grande con la órbita inclinada, así que desde allí sí se ven los anillos abiertos.' },
    { n: 'Caronte desde Plutón', id: 'pluton', lat: 10, lon: 80, sigue: 'caronte', fov: 26, alt: -4, t: 'Plutón y Caronte se dan siempre la misma cara: Caronte nunca sale ni se pone.' },
    { n: 'El Sol desde Mercurio', id: 'mercurio', lat: 30.5, lon: 160, sigue: 'sol', fov: 40, sol: 14, alt: -6, t: 'El Sol se ve hasta tres veces más ancho que desde la Tierra.' },
    { n: 'Neptuno desde Tritón', id: 'triton', lat: -12, lon: 77.5, sigue: 'neptuno', fov: 34, alt: -5, t: 'Tritón gira al revés que Neptuno y se le acerca muy poco a poco.' },
  ];
  /* busca, hacia delante, el momento en que el Sol está a `h` grados sobre el horizonte y bajando */
  E.horaSol = (id, lat, lon, h, d0) => { const c = SS.cuerpos.get(id), P = Math.abs(c.P || 24) / 24, dia = id === 'mercurio' ? 176 : id === 'venus' ? 117 : P * 1.03, alt = d => { SS.fijarFecha(d); const m = marco(id, lat, lon); return Math.asin(V.dot(V.uni(V.esc(SS.posDe(id), -1)), m.z)) / G; }; let a = alt(d0), n = 480; for (let i = 1; i <= n; i++) { const d = d0 + dia * 1.1 * i / n, b = alt(d); if (a > h && b <= h) return d; a = b; } return d0; };
  /* próximo momento en que el Sol está alto en un lugar, para ver el suelo con buena luz; null si allí no sale en todo un día */
  E.deDia = (id, lat, lon) => {
    const T = SS.tiempo, d0 = T.d, c = SS.cuerpos.get(id), P = id === 'mercurio' ? 176 : id === 'venus' ? 117 : id === 'luna' ? 29.6 : (c.periodo || Math.abs(c.P || 24) / 24) * 1.03, n = 120, S = [];
    for (let i = 0; i <= n; i++) { T.d = d0 + P * i / n; SS.motor.nuevoCuadro(); S.push(V.dot(V.uni(V.esc(SS.posDe(id), -1)), marco(id, lat, lon).z)); }
    T.d = d0; SS.motor.nuevoCuadro(); const mx = Math.max(...S), u = Math.min(.5, mx * .8); if (mx < .1) return null; return S[0] > Math.min(.22, u) ? d0 : SS.finDeSombra(id, d0 + P * S.findIndex(x => x >= u) / n);
  };
  /* próximo momento en que el astro que se mira está bien iluminado y es de día en el lugar */
  E.mejorMomento = o => {
    const c = SS.cuerpos.get(o.id), P = c.periodo || Math.abs(c.P) / 24, d0 = SS.tiempo.d; let m = -9, r = d0; for (let i = 0; i <= 72; i++) { const d = d0 + P * 1.06 * i / 72; SS.fijarFecha(d); const p = punto(o.id, o.lat, o.lon), z = marco(o.id, o.lat, o.lon).z, t = V.uni(V.res(SS.posDe(o.sigue), p)), s = V.uni(V.esc(p, -1)), h = V.dot(s, z), k = (1 - V.dot(t, s)) / 2, q = 1.3 * k + .8 * SS.suave(.05, .25, h) - 1.5 * SS.suave(.75, .95, V.dot(t, s)); if (q > m + .02) { m = q; r = d; } } SS.fijarFecha(r); return r;
  };
  /* primer momento, desde d0, en que es noche cerrada en un lugar; cerca de los polos, el más oscuro del día */
  E.noche = (lat, lon, d0) => { let m = 9, r = d0; for (let i = 0; i <= 96; i++) { const d = d0 + i / 96; SS.fijarFecha(d); const h = V.dot(V.uni(V.esc(SS.posDe('tierra'), -1)), marco('tierra', lat, lon).z); if (h < -.26) return i ? d + .015 : d; if (h < m) { m = h; r = d; } } return r; };

  /* ---- constelaciones: vistas desde la Tierra, o desde un lado para descubrir su profundidad ---- */
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function prepararCons(c) {
    const id = 'con_' + c.k; if (SS.destinos.has(id)) return id; const PC = SS.K.PC, p = M.cielo.pos, L = [...new Set(c.s)].map(i => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]), D = L.map(V.mod).sort((a, b) => a - b); let ab = 0; for (const x of L) ab = Math.max(ab, Math.acos(SS.lim(V.dot(V.uni(x), c.c), -1, 1)));
    const med = D[D.length >> 1], fondo = Math.max(D[Math.floor(D.length * .9)] - D[0], med * .8), X = SS.dirARDec(0, 0), Z = SS.dirARDec(0, 90), Y = V.cruz(Z, X), de = Math.asin(V.dot(c.c, Z)) / G, ar = (Math.atan2(V.dot(c.c, Y), V.dot(c.c, X)) / G + 360) % 360, dia = ((ar / 15 - 21 + 48) % 24) / 24 * 365.25, mes = MES[new Date(Date.UTC(2025, 8, 22) + dia * 864e5).getUTCMonth()];
    SS.destinos.set(id, { id, tipo: 'constelacion', nombre: c.es, la: c.la, cid: c.id, k: c.k, local: true, pos: V.esc(c.c, med * PC), radio: med * PC * Math.tan(Math.min(ab, 1)), vista: Math.max(fondo, med * Math.tan(Math.min(ab, 1)) * 2) * PC * 1.5, dir: V.uni(V.sum(V.cruz(c.c, [0, 0, 1]), [0, 0, .25])), min: .02, color: '#9fb6da', ab, de, mes, cerca: D[0], lejos: D[D.length - 1] }); return id;
  }
  E.constelacion = c => {
    const id = prepararCons(c), d = SS.destinos.get(id), X = SS.dirARDec(0, 0), Z = SS.dirARDec(0, 90), Y = V.cruz(X, Z); SS.opc.constelaciones = true; SS.avisa('opciones');
    SS.Cam.observar({ lugar: 'tierra', nombre: c.es, nota: 'Vista desde la Tierra', cons: c.id, sigue: id, az: 0, alt: 0, fov: SS.lim(d.ab * 2.5 / G, 16, 88), base: () => ({ x: X, y: Y, z: Z }), pos: () => V.sum(SS.posDe('tierra'), V.esc(c.c, 6e4)) });
  };
  E.cielo = k => { const o = E.cielos[k]; if (o.sigue !== 'sol') E.mejorMomento(o); if (o.sol !== undefined) SS.fijarFecha(E.horaSol(o.id, o.lat, o.lon, o.sol, SS.tiempo.d)); ritmo(o.sol !== undefined && o.id === 'marte' ? 60 : 60); E.desde(o); };
})(SS);
