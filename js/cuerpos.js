/* =====================================================================
   CATÁLOGO DE CUERPOS — medidas físicas y qué mapa usa cada uno
   ---------------------------------------------------------------------
   r: semiejes en km (a, b, c) · alb: albedo geométrico · m: masa en kg
   P: rotación en horas (negativa = retrógrada) · tex: mapas reales
   Fuentes: NASA/JPL (Planetary Physical Parameters, Satellite Physical
   Parameters) e informe IAU WGCCRE 2015.
   ===================================================================== */
(function (SS) {
  'use strict';
  const M = SS.cuerpos = new Map();
  const C = (id, o) => { o.id = id; if (!Array.isArray(o.r)) o.r = [o.r, o.r, o.r]; o.radio = o.radio || (o.r[0] + o.r[1] + o.r[2]) / 3; o.hijos = []; M.set(id, o); return o; };

  C('sol', { nombre: 'Sol', tipo: 'estrella', r: 695700, alb: 1, m: 1.98841e30, P: 609.12, color: '#ffd9a0', temp: 5772 });
  C('mercurio', { nombre: 'Mercurio', tipo: 'planeta', padre: 'sol', r: [2440.53, 2440.53, 2438.26], alb: .142, m: 3.30103e23, P: 1407.5, color: '#b8aca0', tex: { mapa: 'mercurio', rel: 'mercurio_rel', alt: ['mercurio_alt', -10065, 17772] }, det: [.55, .20, .10], ll: 1 });
  C('venus', { nombre: 'Venus', tipo: 'planeta', padre: 'sol', r: 6051.8, alb: .689, m: 4.86731e24, P: -5832.6, color: '#efd9a8', tex: { mapa: 'venus_nubes' }, atm: 'venus', nubosa: 65, sup: { mapa: 'venus_sup', rel: 'venus_rel', alt: ['venus_alt', 1419 - 2000, 11004], alb: .21, sat: .84, det: [.05, .30, .08] } });
  C('tierra', { nombre: 'Tierra', tipo: 'planeta', padre: 'sol', r: [6378.137, 6378.137, 6356.752], alb: .36, m: 5.97217e24, P: 23.9345, color: '#7fb4e8', tex: { mapa: 'tierra_dia', rel: 'tierra_rel', alt: ['tierra_alt', 0, 5738] }, atm: 'tierra', brillo: 1.35, det: [0, .16, .10], sup: { fondo: true } });
  C('marte', { nombre: 'Marte', tipo: 'planeta', padre: 'sol', r: [3396.19, 3396.19, 3376.20], alb: .17, m: 6.41691e23, P: 24.6229, color: '#e09a6c', tex: { mapa: 'marte', rel: 'marte_rel', alt: ['marte_alt', -7559, 27162] }, atm: 'marte', brillo: 1.12, expAlb: .23, sat: 1.22, relK: .52, det: [.22, .28, .10], ll: .45 });
  C('jupiter', { nombre: 'Júpiter', tipo: 'planeta', padre: 'sol', r: [71492, 71492, 66854], alb: .538, m: 1.898125e27, P: 9.925, color: '#e6cdac', tex: { mapa: 'jupiter' }, gas: [1, 1], atm: 'jupiter', expAlb: .66 });
  C('saturno', { nombre: 'Saturno', tipo: 'planeta', padre: 'sol', r: [60268, 60268, 54364], alb: .499, m: 5.68317e26, P: 10.656, color: '#ecd9ae', tex: { mapa: 'saturno' }, gas: [2, .45], atm: 'saturno', expAlb: .56, anillos: 'saturno' });
  C('urano', { nombre: 'Urano', tipo: 'planeta', padre: 'sol', r: [25559, 25559, 24973], alb: .488, m: 8.68099e25, P: -17.24, color: '#bfe6ea', tex: { mapa: 'urano' }, gas: [3, 0], atm: 'urano', anillos: 'urano' });
  C('neptuno', { nombre: 'Neptuno', tipo: 'planeta', padre: 'sol', r: [24764, 24764, 24341], alb: .442, m: 1.024092e26, P: 16.11, color: '#9ccbea', tex: { mapa: 'neptuno' }, gas: [4, .25], atm: 'neptuno', anillos: 'neptuno' });
  C('pluton', { nombre: 'Plutón', tipo: 'enano', padre: 'sol', r: 1188.3, alb: .52, expAlb: 1.25, m: 1.3025e22, P: -153.2935, color: '#dcbfa2', tex: { mapa: 'pluton', rel: 'pluton_rel', alt: ['pluton_alt', -3155, 7918] }, cara: [12, 172, '2015-07-14T11:45:00Z'], atm: 'pluton', det: [.12, .30, .08], ll: .35 });

  /* planetas enanos, asteroides y centauros con entidad propia (órbita: datos/menores.js) */
  const enano = (id, sb, nombre, r, alb, o) => C(id, Object.assign({ nombre, tipo: 'enano', padre: 'sol', sb, r, alb }, o));
  enano('ceres', '1', 'Ceres', [483.1, 481, 445.9], .09, { m: 9.3839e20, P: 9.07417, color: '#a9a49c', tex: { mapa: 'ceres', rel: 'ceres_rel', alt: ['ceres_alt', -12222 * .5, 29370 * .5] }, det: [.50, .20, .08], ll: .9 });
  enano('haumea', '136108', 'Haumea', [1161, 852, 513], .51, { m: 4.006e21, P: 3.9155, color: '#e6e2dc', proc: { c1: [.80, .76, .70], c2: [.93, .92, .90], f: 1.4, s: 3 }, det: [.35, .25, .08], ll: .25, anillos: 'haumea', artistico: true });
  enano('makemake', '136472', 'Makemake', [717, 717, 710], .81, { m: 3.1e21, P: 22.827, color: '#d9b08a', proc: { c1: [.62, .42, .29], c2: [.86, .72, .58], f: 1.8, s: 8 }, det: [.30, .25, .08], ll: .25, artistico: true });
  enano('eris', '136199', 'Eris', 1163, .96, { m: 1.638e22, P: 378.9, color: '#ece9e4', proc: { c1: [.80, .78, .74], c2: [.95, .94, .92], f: 1.6, s: 14 }, det: [.22, .25, .06], ll: .2, artistico: true });
  enano('gonggong', '225088', 'Gonggong', 615, .14, { m: 1.75e21, P: 22.4, color: '#b9765a', proc: { c1: [.34, .15, .09], c2: [.55, .33, .22], f: 1.9, s: 21 }, det: [.45, .25, .10], ll: .6, artistico: true });
  enano('quaoar', '50000', 'Quaoar', [643, 569, 540], .11, { m: 1.2e21, P: 17.68, color: '#a8806a', proc: { c1: [.28, .18, .13], c2: [.46, .34, .26], f: 1.9, s: 27 }, det: [.45, .25, .10], ll: .6, anillos: 'quaoar', artistico: true });
  enano('sedna', '90377', 'Sedna', 500, .32, { P: 10.27, color: '#c46a48', proc: { c1: [.42, .14, .07], c2: [.62, .30, .18], f: 1.7, s: 33 }, det: [.40, .25, .10], ll: .5, artistico: true });
  enano('orcus', '90482', 'Orcus', 455, .23, { m: 6.1e20, P: 10.5, color: '#b0aca6', proc: { c1: [.34, .33, .32], c2: [.55, .54, .52], f: 1.9, s: 39 }, det: [.45, .25, .08], ll: .6, artistico: true });
  const ast = (id, sb, nombre, r, alb, o) => C(id, Object.assign({ nombre, tipo: 'asteroide', padre: 'sol', sb, r, alb, ll: .8, det: [.7, .35, .10], artistico: true }, o));
  ast('vesta', '4', 'Vesta', [286.3, 278.6, 223.2], .423, { m: 2.59076e20, P: 5.3421, color: '#c3b9a8', tex: { mapa: 'vesta', rel: 'vesta_rel', alt: ['vesta_forma', 211000, 83000, 'abs'] }, det: [.45, .20, .08], artistico: false });
  ast('palas', '2', 'Palas', [284, 266, 224], .155, { m: 2.04e20, P: 7.8132, color: '#a3a3a6', proc: { c1: [.12, .12, .13], c2: [.20, .20, .21], f: 2, s: 41 }, forma: [.05, 2, 1] });
  ast('higia', '10', 'Higia', [225, 215, 212], .072, { m: 8.7e19, P: 13.83, color: '#85807c', proc: { c1: [.05, .05, .05], c2: [.10, .095, .09], f: 2, s: 43 }, forma: [.03, 5, 1] });
  ast('psique', '16', 'Psique', [139, 119, 85.5], .12, { m: 2.287e19, P: 4.196, color: '#a99c90', proc: { c1: [.13, .115, .10], c2: [.24, .21, .185], f: 2.2, s: 47 }, forma: [.07, 7, 1] });
  ast('eros', '433', 'Eros', [17.2, 5.6, 5.6], .25, { m: 6.687e15, P: 5.27, color: '#b89a7c', proc: { c1: [.24, .185, .14], c2: [.36, .29, .225], f: 2.4, s: 51 }, forma: [.05, 9, 1.2], base: [17.9, 17.9, 17.9], union: 1.4, lobulos: [[-8, -1.1, 0], [9.6, 5.5, 5.3], [8.2, -1.1, 0], [9.1, 5, 5], [0, -1, 0], [8, 4.4, 4.6]] });
  ast('ida', '243', 'Ida', [29.9, 12.7, 9.3], .238, { m: 4.2e16, P: 4.634, color: '#ab9c8a', proc: { c1: [.18, .16, .135], c2: [.28, .25, .21], f: 2.4, s: 55 }, forma: [.055, 11, 1.1], base: [30.5, 30.5, 30.5], union: 2.2, lobulos: [[-13, -1.6, 0], [17.2, 11.9, 9.1], [14, -1.6, .5], [16, 10.2, 8.3], [0, -1.5, 0], [15, 10.6, 8.4]] });
  ast('lutecia', '21', 'Lutecia', [60.5, 50.5, 37.5], .19, { m: 1.7e18, P: 8.168, color: '#a59d92', proc: { c1: [.16, .15, .135], c2: [.25, .235, .21], f: 2.2, s: 57 }, forma: [.09, 13, 1] });
  ast('bennu', '101955', 'Bennu', [.2826, .2705, .2499], .044, { m: 7.329e10, P: 4.296, color: '#6f6d6c', proc: { c1: [.030, .030, .031], c2: [.060, .058, .057], f: 3, s: 61 }, forma: [.045, 15, 2.6], det: [.35, 1.2, .25] });
  ast('ryugu', '162173', 'Ryugu', [.502, .502, .438], .045, { m: 4.5e11, P: 7.6326, color: '#6d6a68', proc: { c1: [.032, .030, .029], c2: [.055, .052, .050], f: 3, s: 63 }, forma: [.045, 17, 2.6], det: [.35, 1.2, .25] });
  ast('itokawa', '25143', 'Itokawa', [.2675, .147, .1045], .29, { m: 3.51e10, P: 12.132, color: '#b3a08a', proc: { c1: [.22, .19, .155], c2: [.36, .31, .26], f: 3, s: 65 }, forma: [.05, 19, 1.8], base: [.28, .28, .28], union: .02, lobulos: [[-.1, .004, 0], [.172, .14, .104], [.155, -.012, .004], [.112, .1, .092], [.07, 0, 0], [.09, .082, .078]], det: [.15, 1.3, .2] });
  ast('apofis', '99942', 'Apofis', [.225, .160, .150], .30, { m: 6.1e10, P: 30.56, color: '#b7a48c', proc: { c1: [.23, .195, .155], c2: [.35, .30, .24], f: 3, s: 67 }, forma: [.10, 21, 1.5], det: [.2, 1.2, .2] });
  ast('didimo', '65803', 'Dídimo', [.4245, .4245, .3105], .15, { m: 5.4e11, P: 2.26, color: '#a89c8c', proc: { c1: [.13, .115, .10], c2: [.21, .19, .165], f: 3, s: 69 }, forma: [.05, 23, 2.2], det: [.2, 1.2, .2] });
  ast('arrokoth', '486958', 'Arrokoth', [18, 10, 5], .21, { m: 7.5e14, P: 15.92, color: '#b0644a', proc: { c1: [.30, .125, .075], c2: [.42, .21, .14], f: 2.2, s: 71 }, forma: [.03, 25, .8], base: [20.7, 20.7, 20.7], union: .5, lobulos: [[-10.1, 0, 0], [10.6, 9.95, 4.6], [7.55, 0, 0], [7.87, 6.92, 4.87], [0, 0, 0], [2.4, 3.2, 2.9]], det: [.25, .3, .1] });
  ast('cariclo', '10199', 'Cariclo', [143.8, 135.2, 99.1], .037, { P: 7.004, color: '#7d7672', proc: { c1: [.03, .029, .028], c2: [.055, .052, .049], f: 2, s: 73 }, forma: [.05, 27, 1], anillos: 'cariclo' });

  /* cometas y objetos interestelares */
  const com = (id, sb, nombre, r, o) => C(id, Object.assign({ nombre, tipo: 'cometa', padre: 'sol', sb, r, alb: .045, ll: .8, det: [.35, .9, .2], color: '#9fd8d0', proc: { c1: [.028, .026, .024], c2: [.055, .050, .046], f: 2.4, s: r[0] * 7 }, forma: [.16, r[0], 1.4], cola: 1, artistico: true }, o));
  com('halley', '1P', 'Halley', [7.6, 4.1, 4.1], { P: 52.8, m: 2.2e14, cola: 1.2, polvo: 3, forma: [.06, 7.6, 1.5], base: [7.8, 7.8, 7.8], union: .8, lobulos: [[-3.1, 0, 0], [4.5, 3.9, 3.7], [3.6, .3, 0], [4, 3.2, 3.1], [0, 0, 0], [3.2, 2.9, 2.8]] });
  com('halebopp', 'C_1995_O1', 'Hale-Bopp', [30, 30, 28], { P: 11.35, cola: 1.7, polvo: 26 });
  com('chury', '67P', '67P/Churyumov-Guerasimenko', [2.2, 2.05, 1.65], { P: 12.4, m: 9.982e12, cola: .5, polvo: .4, tam: 'Dos partes, de 4,1 y 2,6 km', forma: [.055, 2.2, 1.7], base: [2.45, 2.45, 2.45], union: .35, lobulos: [[-1.1, 0, 0], [.95, 2.05, 1.65], [1.15, .12, .08], [1.2, 1.12, .92], [-.05, .02, 0], [.95, .82, .78]] });
  com('encke', '2P', 'Encke', [2.4, 2.4, 2.2], { P: 11.08, cola: .4, polvo: .15 });
  com('neowise', 'C_2020_F3', 'NEOWISE', [2.5, 2.5, 2.4], { P: 7.58, cola: 1, polvo: 5 });
  com('tsuchinshan', 'C_2023_A3', 'Tsuchinshan-ATLAS', [1.6, 1.6, 1.5], { P: 14, cola: 1.2, polvo: 6 });
  com('mcnaught', 'C_2006_P1', 'McNaught', [12, 12, 11], { P: 21, cola: 1.6, polvo: .55, estrias: 1 });
  com('hyakutake', 'C_1996_B2', 'Hyakutake', [2.1, 2.1, 2], { P: 6.23, cola: 1.3, polvo: 1 });
  com('swift', '109P', 'Swift-Tuttle', [13, 13, 12], { P: 67.5, cola: 1.1 });
  com('oumuamua', '1I', '1I/ʻOumuamua', [.115, .111, .019], { P: 7.34, alb: .1, cola: 0, tipo: 'interestelar', color: '#d9967c', proc: { c1: [.09, .055, .042], c2: [.15, .10, .08], f: 2, s: 81 }, forma: [.06, 31, 1] });
  com('borisov', '2I', '2I/Borisov', [.24, .24, .22], { P: 8, cola: .5, tipo: 'interestelar' });
  com('atlas3i', '3I', '3I/ATLAS', [1.3, 1.3, 1.2], { P: 16.2, cola: .7, tipo: 'interestelar' });

  /* ---- lunas: nombre en español, semiejes, albedo y, si existe, mapa real ---- */
  const L = SS.lunasFis = {
    301: ['luna', 'Luna', [1738.1, 1737.4, 1736.0], .12, { m: 7.346e22, tex: { mapa: 'luna', rel: 'luna_rel', alt: ['luna_alt', 2179 - 10000, 16750] }, det: [.62, .16, .05], ll: 1, brillo: 1.15, color: '#cfcac2' }],
    401: ['fobos', 'Fobos', [13.0, 11.4, 9.1], .071, { base: [11.1, 11.1, 11.1], m: 1.0659e16, tex: { mapa: 'fobos', rel: 'fobos_rel', alt: ['fobos_alt', -2932, 5842] }, det: [.50, .30, .08], ll: 1, color: '#a08c7c' }],
    402: ['deimos', 'Deimos', [7.8, 6.0, 5.1], .068, { m: 1.4762e15, proc: { c1: [.055, .048, .041], c2: [.09, .08, .069], f: 1.6, s: 91 }, forma: [.09, 35, .35], det: [.28, .10, .06], color: '#a89684' }],
    501: ['io', 'Ío', [1829.4, 1819.4, 1815.7], .63, { m: 8.9319e22, expAlb: .76, tex: { mapa: 'io' }, det: [0, .30, .05], ll: .3, color: '#e8d27c' }],
    502: ['europa', 'Europa', [1562.6, 1560.3, 1559.5], .67, { m: 4.7998e22, tex: { mapa: 'europa' }, det: [.03, .34, .06], ll: .25, color: '#e4d8c4' }],
    503: ['ganimedes', 'Ganimedes', 2631.2, .43, { m: 1.4819e23, tex: { mapa: 'ganimedes' }, det: [.40, .24, .06], ll: .45, color: '#b8aa98' }],
    504: ['calisto', 'Calisto', 2410.3, .20, { m: 1.0759e23, tex: { mapa: 'calisto' }, det: [.60, .20, .08], ll: .8, color: '#8f8072' }],
    505: ['amaltea', 'Amaltea', [125, 73, 64], .09, { m: 2.08e18, proc: { c1: [.13, .05, .03], c2: [.21, .10, .06], f: 1.8, s: 95 }, forma: [.09, 37, 1], color: '#b06a4c' }],
    514: ['tebe', 'Tebe', [58, 49, 42], .047, {}], 515: ['adrastea', 'Adrastea', [10, 8, 7], .1, {}], 516: ['metis', 'Metis', [30, 20, 17], .061, {}],
    506: ['himalia', 'Himalia', [102.5, 75, 70], .057, {}], 507: ['elara', 'Elara', 39.95, .046, {}], 508: ['pasifae', 'Pasífae', 28.9, .044, {}], 509: ['sinope', 'Sinope', 17.5, .042, {}], 510: ['lisitea', 'Lisitea', 21.1, .036, {}], 511: ['carme', 'Carme', 23.35, .035, {}], 512: ['ananke', 'Ananké', 14.55, .038, {}], 513: ['leda', 'Leda', 10.75, .034, {}],
    601: ['mimas', 'Mimas', [207.8, 196.7, 190.6], .962, { m: 3.7509e19, tex: { mapa: 'mimas' }, det: [.62, .16, .05], ll: .2, color: '#d6d3ce' }],
    602: ['encelado', 'Encélado', [256.6, 251.4, 248.3], 1.0, { m: 1.0805e20, tex: { mapa: 'encelado' }, det: [.12, .34, .04], ll: .12, color: '#f0f2f4', geiseres: true }],
    603: ['tetis', 'Tetis', [538.4, 528.3, 526.3], .99, { m: 6.1749e20, tex: { mapa: 'tetis' }, det: [.58, .16, .05], ll: .2, color: '#e2ded8' }],
    604: ['dione', 'Dione', [563.4, 561.3, 559.6], .90, { m: 1.0955e21, tex: { mapa: 'dione' }, det: [.55, .16, .05], ll: .2, color: '#d9d4cc' }],
    605: ['rea', 'Rea', [765, 763.1, 762.4], .90, { m: 2.3065e21, tex: { mapa: 'rea' }, det: [.58, .16, .05], ll: .22, color: '#d4cec4' }],
    606: ['titan', 'Titán', [2575.1, 2574.8, 2574.5], .22, { m: 1.3452e23, atm: 'titan', nubosa: 145, liso: [.62, .40, .16], brillo: 1.5, sup: { mapa: 'titan_sup', alb: .10, det: [0, .035, .09] }, color: '#e3a94c' }],
    607: ['hiperion', 'Hiperión', [180.1, 133, 102.7], .3, { m: 5.62e18, proc: { c1: [.24, .19, .15], c2: [.40, .34, .28], f: 2.2, s: 99 }, forma: [.12, 39, 1.2], det: [1.25, .2, .10], P: 312, color: '#b9a48e' }],
    608: ['japeto', 'Jápeto', [745.7, 745.7, 712.1], .32, { m: 1.8056e21, tex: { mapa: 'japeto' }, det: [.60, .16, .05], ll: .4, color: '#a89c8c' }],
    609: ['febe', 'Febe', [109.4, 108.5, 101.8], .081, { m: 8.292e18, tex: { mapa: 'febe' }, forma: [.035, 41, 1], det: [.7, .2, .08], P: 9.2735, color: '#8a8580' }],
    610: ['jano', 'Jano', [101.7, 93, 76.3], .71, { m: 1.898e18 }], 611: ['epimeteo', 'Epimeteo', [64.9, 57.3, 53], .73, { m: 5.266e17 }], 612: ['helena', 'Helena', [22.5, 19.6, 13.3], 1, {}], 613: ['telesto', 'Telesto', [16.3, 11.8, 9.8], 1, {}], 614: ['calipso', 'Calipso', [15.3, 9.3, 6.3], 1, {}],
    615: ['atlas', 'Atlas', [20.5, 17.8, 9.4], .4, { forma: [.03, 43, .3] }], 616: ['prometeo', 'Prometeo', [68.2, 41.6, 28.2], .6, { m: 1.595e17 }], 617: ['pandora', 'Pandora', [52.2, 40.8, 31.5], .5, { m: 1.371e17 }], 618: ['pan', 'Pan', [17.2, 15.4, 10.4], .5, { forma: [.03, 45, .3] }],
    632: ['metone', 'Metone', [1.94, 1.29, 1.21], .6, { forma: [.005, 4, .1] }], 633: ['palene', 'Palene', [2.88, 2.08, 1.84], .6, {}], 634: ['polideuco', 'Polideuco', [1.5, 1.2, 1], .6, {}], 635: ['dafnis', 'Dafnis', [4.6, 4.5, 2.8], .5, {}], 649: ['ante', 'Ante', .9, .6, {}], 653: ['egeon', 'Egeón', [.7, .25, .2], .5, {}],
    701: ['ariel', 'Ariel', [581.1, 577.9, 577.7], .53, { m: 1.2331e21, tex: { mapa: 'ariel', rel: 'ariel_rel' }, relK: .8, cara: [-46, 0, '1986-01-24T16:30:00Z'], det: [.42, .22, .05], ll: .3, color: '#cbc4ba', parcial: true }],
    702: ['umbriel', 'Umbriel', 584.7, .26, { m: 1.2885e21, tex: { mapa: 'umbriel', rel: 'umbriel_rel' }, relK: .8, cara: [-50, 0, '1986-01-24T17:00:00Z'], det: [.60, .18, .05], ll: .6, color: '#8c8882', parcial: true }],
    703: ['titania', 'Titania', 788.9, .35, { m: 3.4550e21, tex: { mapa: 'titania', rel: 'titania_rel' }, relK: .8, cara: [-46, 0, '1986-01-24T15:00:00Z'], det: [.48, .20, .05], ll: .4, color: '#b3a698', parcial: true }],
    704: ['oberon', 'Oberón', 761.4, .31, { m: 3.1104e21, tex: { mapa: 'oberon', rel: 'oberon_rel' }, relK: .8, cara: [-50, 0, '1986-01-24T15:30:00Z'], det: [.58, .18, .05], ll: .5, color: '#a39184', parcial: true }],
    705: ['miranda', 'Miranda', [240.4, 234.2, 232.9], .32, { m: 6.293e19, tex: { mapa: 'miranda', rel: 'miranda_rel' }, relK: .8, cara: [-70, 0, '1986-01-24T17:00:00Z'], det: [.42, .30, .05], ll: .3, color: '#bcbab6', parcial: true }],
    715: ['puck', 'Puck', 81, .11, {}], 706: ['cordelia', 'Cordelia', 20.1, .07, {}], 707: ['ofelia', 'Ofelia', 21.4, .07, {}], 708: ['bianca', 'Bianca', 25.7, .07, {}], 709: ['cresida', 'Crésida', 39.8, .07, {}], 710: ['desdemona', 'Desdémona', 32, .07, {}], 711: ['julieta', 'Julieta', 46.8, .07, {}], 712: ['porcia', 'Porcia', 67.6, .07, {}], 713: ['rosalinda', 'Rosalinda', 36, .07, {}], 714: ['belinda', 'Belinda', 40.3, .07, {}], 725: ['perdita', 'Perdita', 13, .07, {}], 726: ['mab', 'Mab', 12, .1, {}], 727: ['cupido', 'Cupido', 9, .07, {}],
    716: ['caliban', 'Calibán', 21, .22, {}], 717: ['sicorax', 'Sícorax', 78.5, .065, {}], 718: ['prospero', 'Próspero', 25, .045, {}], 719: ['setebos', 'Setebos', 24, .04, {}], 720: ['stephano', 'Stephano', 16, .04, {}],
    801: ['triton', 'Tritón', [1353.4, 1352.6, 1352.4], .72, { m: 2.1390e22, expAlb: 1.35, tex: { mapa: 'triton' }, cara: [-20, 5, '1989-08-25T06:00:00Z'], atm: 'triton', det: [.06, .34, .06], ll: .15, color: '#dccfc2', parcial: true }],
    802: ['nereida', 'Nereida', 178.5, .24, {}], 803: ['nayade', 'Náyade', [48, 30, 26], .072, {}], 804: ['talasa', 'Talasa', [54, 50, 26], .091, {}], 805: ['despina', 'Despina', [90, 74, 64], .09, {}], 806: ['galatea', 'Galatea', [102, 92, 72], .079, {}], 807: ['larisa', 'Larisa', [108, 102, 84], .091, {}], 808: ['proteo', 'Proteo', [218, 208, 201], .096, { m: 4.4e19 }], 814: ['hipocampo', 'Hipocampo', 17.4, .09, {}], 809: ['halimede', 'Halimede', 31, .04, {}], 813: ['neso', 'Neso', 30, .04, {}],
    901: ['caronte', 'Caronte', 606, .35, { m: 1.5897e21, tex: { mapa: 'caronte', rel: 'caronte_rel', alt: ['caronte_alt', -13158 * .8, 19251 * .8] }, cara: [14, 2, '2015-07-14T11:45:00Z'], det: [.40, .22, .05], ll: .45, color: '#b0a8a0', parcial: true }],
    902: ['nix', 'Nix', [24.9, 16.6, 15.6], .56, {}], 903: ['hidra', 'Hidra', [25.4, 18.1, 15.5], .83, {}], 904: ['cerbero', 'Cerbero', [9.5, 5, 4.5], .56, {}], 905: ['estigia', 'Estigia', [8, 4.5, 4], .65, {}],
  };
  /* tono de las lunas sin mapa según el planeta */
  const TONO = { marte: [.07, .06, .05], jupiter: [.055, .045, .037], saturno: [.50, .48, .45], urano: [.075, .073, .072], neptuno: [.085, .080, .076], pluton: [.55, .54, .52] };
  SS.prepararCuerpos = datosLunas => {
    SS.Efem.prepararLunas(datosLunas);
    for (const o of SS.Efem.lunas.values()) {
      const f = L[o.cod], sem = o.cod % 997, az = SS.azar(o.cod), nom = f ? f[1] : o.nombre.replace(/_/g, ' ').replace(/^S(\d{4}) ([A-Z])/, 'S/$1 $2'), id = f ? f[0] : 'luna' + o.cod;
      const r = f ? f[2] : 1 + 2.2 * az() * az(), alb = f ? f[3] : .05, ex = f ? f[4] : {}, irr = o.tipo === 'i', t = irr ? [.055, .046, .040] : TONO[o.planeta];
      const def = Object.assign({ nombre: nom, tipo: 'luna', padre: o.planeta, cod: o.cod, r, alb, color: '#a9a49e', ll: alb > .4 ? .2 : .8, det: [.6, .25, .08], menor: !f, irregular: irr, periodo: o.P, a: o.a, e: o.e }, ex);
      if (!def.tex && !def.proc && !def.liso) { const k = alb / Math.max(.02, t[0]); def.proc = { c1: t.map(x => x * k * .75), c2: t.map(x => x * k * 1.15), f: 2, s: sem }; def.forma = def.forma || [.10, sem, 1]; def.artistico = true; }
      if (irr && !def.P) def.P = 6 + 12 * az(); const c = C(id, def); if (!c.a) c.a = 384400;
    }
    M.get('luna').a = 384400;
    for (const c of M.values()) if (c.padre) M.get(c.padre).hijos.push(c.id);
    if (SS.datos.apofis) M.get('apofis').paso = SS.datos.apofis;
    for (const c of M.values()) if (c.sb) { const s = SS.datos.menores[c.sb]; c.orb = s; if (s) { s.tp = s.tp; } else console.warn('Sin órbita', c.id); }
  };
  SS.C = id => M.get(id);
})(SS);
