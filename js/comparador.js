/* =====================================================================
   COMPARADOR — dos mundos a escala y barras con sus datos
   ===================================================================== */
(function (SS) {
  'use strict';
  const h = SS.h, caja = document.getElementById('compara'), G0 = 6.6743e-11, UA = SS.K.UA;
  const FILA = ['mercurio', 'venus', 'tierra', 'luna', 'marte', 'jupiter', 'saturno', 'urano', 'neptuno', 'pluton'];
  const GRUPOS = [['Estrella y planetas', ['sol', 'mercurio', 'venus', 'tierra', 'marte', 'jupiter', 'saturno', 'urano', 'neptuno']], ['Lunas', ['luna', 'io', 'europa', 'ganimedes', 'calisto', 'titan', 'encelado', 'rea', 'japeto', 'titania', 'triton', 'caronte']], ['Planetas enanos y asteroides', ['pluton', 'eris', 'haumea', 'makemake', 'ceres', 'vesta']]];
  const TEMP = { mercurio: 167, venus: 464, tierra: 15, luna: -20, marte: -63, jupiter: -108, saturno: -139, urano: -197, neptuno: -201, pluton: -229 };
  const radioG = c => (c.gas ? c.r[0] : c.radio) * 1e3, grav = c => G0 * c.m / radioG(c) ** 2, orb = id => (SS.fichas[id === 'luna' ? 'tierra' : id] || {}).o, vol = c => 4 / 3 * Math.PI * c.r[0] * c.r[1] * c.r[2];
  const dias = d => d < 2.2 ? SS.sig(d * 24, 3) + ' horas' : d < 800 ? SS.sig(d, 3) + ' días' : SS.sig(d / 365.25, 3) + ' años';
  const T = (x, b) => { const k = x / b; return k > .985 && k < 1.015 ? '' : k >= 1 ? `${SS.sig(k, 3)} veces la Tierra` : `${SS.sig(k * 100, 2)} % de la Tierra`; };
  const MED = [
    { k: 'Diámetro', v: c => 2 * Math.max(...c.r), t: x => SS.num(Math.round(x)) + ' km', nota: 'En este gráfico el Sol mediría 10 veces más que Júpiter.', rel: 1 },
    { k: 'Masa', v: c => c.m, t: x => SS.sig(x / 5.97217e24, 3) + ' Tierras', nota: 'Júpiter pesa 2,5 veces más que todos los demás planetas juntos.' },
    { k: 'Gravedad', v: grav, t: x => SS.sig(x, 3) + ' m/s²', nota: 'En Saturno pesarías casi lo mismo que aquí: tiene mucha masa, pero muy repartida. En los planetas de gas se mide a la altura de las nubes.', rel: 1 },
    { k: 'Densidad', v: c => c.m / vol(c) / 1e12, t: x => SS.sig(x, 3) + ' g/cm³', nota: 'El agua tiene 1. Saturno es menos denso que el agua.', rel: 1 },
    { k: 'Temperatura media', v: (c, id) => TEMP[id] + 273.15, t: x => SS.num(Math.round(x - 273.15)) + ' °C', nota: 'Las barras empiezan en el cero absoluto, −273 °C. En los planetas de gas se toma a la altura donde la presión es como la del aire de la Tierra.' },
    { k: 'Duración del día', v: (c, id) => ({ mercurio: 175.94, venus: 116.75, luna: 29.53, tierra: 1, marte: 1.0275, pluton: 6.387 })[id] || Math.abs(c.P) / 24, t: dias, nota: 'De un mediodía al siguiente. En Venus y en Mercurio el día dura más que varias de nuestras semanas.' },
    { k: 'Duración del año', v: (c, id) => id === 'luna' ? null : orb(id)[1] * 365.25, t: dias, nota: 'Cuanto más lejos del Sol, más largo es el camino y más despacio se recorre.' },
    { k: 'Distancia al Sol', v: (c, id) => id === 'luna' ? null : orb(id)[0], t: x => SS.sig(x, 3) + ' UA', nota: 'Una UA es la distancia de la Tierra al Sol: 149,6 millones de km.' },
    { k: 'Lunas conocidas', v: c => c.hijos.length, t: x => SS.num(x), nota: 'Casi todas son rocas de pocos kilómetros. Se siguen descubriendo.' },
  ];
  const ART = { tierra: 'la Tierra', luna: 'la Luna', sol: 'el Sol' }, art = c => ART[c.id] || c.nombre, may = s => s[0].toUpperCase() + s.slice(1), de = c => ('de ' + art(c)).replace('de el ', 'del ');
  let a = 'tierra', b = 'jupiter', med = 0;
  const op = sel => GRUPOS.map(([n, l]) => h('optgroup', { label: n }, l.map(id => h('option', { value: id, selected: id === sel }, SS.cuerpos.get(id).nombre))));
  function escalas() {
    const z = caja.querySelector('#escalas'); if (!z) return; const W = z.clientWidth, H = z.clientHeight, A = SS.cuerpos.get(a), B = SS.cuerpos.get(b), D = SS.datos.comparador || {}, anc = c => c.id === 'saturno' ? 2.27 : 1, dA = 2 * Math.max(...A.r), dB = 2 * Math.max(...B.r), gap = W * .05; let k = (H * .80) / Math.max(dA, dB); k = Math.min(k, (W - gap * 3) / (dA * anc(A) + dB * anc(B)));
    const tot = (dA * anc(A) + dB * anc(B)) * k + gap; let x = (W - tot) / 2; z.replaceChildren(); [[A, dA], [B, dB]].forEach(([c, d]) => {
      const w = d * k, an = w * anc(c), cx = x + an / 2, cy = H * .46, im = D[c.id]; x += an + gap; if (im) { const q = w * im[1]; z.append(h('div.bola', { style: `width:${q}px;height:${q}px;left:${cx - q / 2}px;top:${cy - q / 2}px;background-image:url(${im[0]});mix-blend-mode:screen` })); } else z.append(h('div.bola', { style: `width:${w}px;height:${w}px;left:${cx - w / 2}px;top:${cy - w / 2}px;border-radius:50%;background:radial-gradient(circle at 35% 35%, ${c.color}, #111 85%)` }));
      if (w < 9) z.append(h('div', { style: `position:absolute;left:${cx - 9}px;top:${cy - 9}px;width:18px;height:18px;border:1px solid rgba(255,255,255,.65);border-radius:50%` })); const lim = SS.lim(cx, 74, W - 74); z.append(h('div.rot', { style: `left:${lim}px;top:${Math.min(H - 48, cy + Math.max(w / 2, 12) + 6)}px` }, h('b', {}, c.nombre), h('span', {}, `${SS.num(Math.round(d))} km`))); });
    const [g, p] = dA >= dB ? [A, B] : [B, A], r = Math.max(dA, dB) / Math.min(dA, dB), v = vol(g) / vol(p); caja.querySelector('#frase').textContent = SS.fino(a === b ? 'Son el mismo mundo. Elige otro para comparar.' : r < 1.12 ? `${may(art(g))} y ${art(p)} miden casi lo mismo de ancho.` : `${may(art(p))} cabe ${SS.sig(r, r < 2 ? 2 : 3)} veces a lo ancho ${de(g)}. Por volumen, dentro cabría ${SS.num(+v.toPrecision(v < 10 ? 2 : 3))} veces.`);
  }
  function barras() {
    const m = MED[med], z = caja.querySelector('#barras'), L = FILA.map(id => { const c = SS.cuerpos.get(id); return { id, c, v: m.v(c, id) }; }).filter(x => x.v !== null && x.v !== undefined && !isNaN(x.v)), mx = Math.max(...L.map(x => x.v)), tie = L.find(x => x.id === 'tierra').v;
    z.replaceChildren(...L.map(x => h('div.fb' + (x.id === a || x.id === b ? '.act' : ''), { role: 'listitem' }, h('span', {}, x.c.nombre), h('div.z', {}, h('i', { style: `width:calc((100% - 210px) * ${(x.v / mx).toFixed(5)})` }), h('em', {}, SS.fino(m.t(x.v)), m.rel && x.id !== 'tierra' ? h('span.suave', {}, '  ' + SS.fino(T(x.v, tie))) : ''))))); caja.querySelector('#bnota').textContent = SS.fino(m.nota); caja.querySelectorAll('#medidas .chip').forEach((e, i) => e.setAttribute('aria-pressed', String(i === med)));
  }
  let antes = null; const obs = new ResizeObserver(() => { if (!caja.hidden) escalas(); });
  function abrir(id) {
    if (id && id !== 'sol' && id !== a) { b = a === id ? b : a; a = id; if (a === b) b = 'tierra'; } else if (id === 'sol') { a = 'sol'; if (b === 'sol') b = 'tierra'; } antes = document.activeElement; SS.ui.cerrar();
    const sel = (v, f, n) => h('label', {}, h('span.peq.suave', {}, n), h('select', { onchange: e => { f(e.target.value); escalas(); barras(); } }, op(v)));
    caja.setAttribute('aria-label', 'Comparar mundos'); caja.replaceChildren(h('div.cab', {}, h('h2', {}, 'Comparar mundos'), h('button.cerrar', { 'aria-label': 'Cerrar', html: SS.icono('cerrar'), onclick: cerrar })), h('div.cuerpo.rueda', {}, h('div.elige', {}, sel(a, v => { a = v; }, 'Primer mundo'), sel(b, v => { b = v; }, 'Segundo mundo')), h('div', { id: 'escalas', 'aria-hidden': 'true' }), h('p', { id: 'frase', 'aria-live': 'polite' }), h('div.grupos', { id: 'medidas', style: 'margin:24px 0 6px' }, MED.map((m, i) => h('button.chip', { onclick: () => { med = i; barras(); } }, m.k))), h('div', { id: 'barras', role: 'list' }), h('p.suave.peq', { id: 'bnota', style: 'margin-top:12px' })));
    caja.hidden = false; SS.motor.congelado = true; escalas(); barras(); obs.observe(caja.querySelector('#escalas')); SS.pedirDato('comparador').then(escalas).catch(() => {}); caja.querySelector('select').focus();
  }
  /* la misma ventana sirve para leer los créditos completos */
  function creditos() {
    antes = null; SS.ui.cerrar(); const c = h('div.cuerpo.rueda.texto', { tabindex: 0 }, h('p.suave', {}, 'Cargando…')); caja.setAttribute('aria-label', 'Créditos y licencias');
    caja.replaceChildren(h('div.cab', {}, h('h2', {}, 'Créditos y licencias'), h('button.cerrar', { 'aria-label': 'Cerrar', html: SS.icono('cerrar'), onclick: cerrar })), c); caja.hidden = false; SS.motor.congelado = true; c.focus();
    SS.pedirDato('creditos').then(t => { c.innerHTML = t; }).catch(() => { c.textContent = 'No se han podido cargar los créditos.'; });
  }
  function cerrar() { caja.hidden = true; SS.motor.congelado = false; obs.disconnect(); if (antes && antes.focus) antes.focus(); }
  SS.Comparador = { abrir, cerrar, creditos };
})(SS);
