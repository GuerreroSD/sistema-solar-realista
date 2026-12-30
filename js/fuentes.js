/* =====================================================================
   FUENTES — de dónde sale cada cosa
   ---------------------------------------------------------------------
   SS.fuentes: resumen que se lee en el panel de ayuda.
   SS.creditos: autoría de la imagen de cada astro, que aparece al pie de
   su ficha. La lista completa, con las licencias, está en CREDITOS.md.
   ===================================================================== */
(function (SS) {
  'use strict';
  SS.fuentes = [
    ['Posiciones de planetas y lunas', 'Astronomy Engine y JPL de la NASA (Horizons y elementos medios de los satélites)'],
    ['Asteroides, cometas y naves', 'JPL de la NASA (SBDB y Horizons)'],
    ['Modelos de las naves', 'Hechos a mano para este proyecto, a partir de sus medidas publicadas'],
    ['La Tierra', 'NASA Blue Marble y Black Marble, NOAA ETOPO 2022'],
    ['La Luna', 'NASA SVS, CGI Moon Kit (sonda LRO)'],
    ['Mapas de planetas y lunas', 'NASA, JPL-Caltech, USGS, Space Science Institute, Lunar and Planetary Institute y Universidad Johns Hopkins, con datos de MESSENGER, Magallanes, Viking, MGS, Galileo, Voyager, Cassini, Dawn y New Horizons'],
    ['Nubes de la Tierra y de Venus, Júpiter, Saturno y Neptuno', 'Mapas de Solar System Scope, CC BY 4.0, retocados'],
    ['Anillos de Saturno', 'Voyager 2 (PDS Ring-Moon Systems Node) y Cassini (NASA/JPL/Space Science Institute)'],
    ['Chorros de Encélado', 'Situados según Spitale y Porco, 2007'],
    ['Estrellas', 'Catálogo HYG 4.1 (Hipparcos, Yale y Gliese), CC BY-SA 4.0'],
    ['Vía Láctea vista desde dentro', 'NASA SVS, Deep Star Maps 2020 (Gaia)'], ['Vía Láctea vista desde fuera', 'NASA/JPL-Caltech/R. Hurt (SSC/Caltech)'],
    ['Líneas de las constelaciones', 'd3-celestial, de Olaf Frohn (licencia BSD)'],
    ['Exoplanetas', 'NASA Exoplanet Archive'], ['Nebulosas y galaxias', 'Fotografías de ESA/Hubble y NASA, y de ESO, CC BY 4.0. El autor de cada una figura en su ficha'],
    ['Galaxias y cuásares', '2MRS, 2dFGRS y SDSS DR16Q, a través de VizieR (CDS)'], ['Estrellas de Sagitario A*', 'Gillessen y otros, 2017'], ['Radiación cósmica de fondo', 'ESA y la colaboración Planck'],
    ['Programas', 'three.js y Astronomy Engine (licencia MIT). Letra: Archivo, de Omnibus-Type (SIL OFL)'],
  ];

  /* [autoría, página de origen, 1 si es CC BY 4.0]. Los nombres se dejan tal como los piden sus autores */
  const H = i => `https://esahubble.org/images/${i}/`, E = i => `https://www.eso.org/public/images/${i}/`, J = i => `https://photojournal.jpl.nasa.gov/catalog/${i}`, SSS = ['Solar System Scope', 'https://www.solarsystemscope.com/textures/', 1], GAL = 'NASA/JPL-Caltech/USGS', LPI = i => ['NASA/JPL-Caltech/Space Science Institute/Lunar and Planetary Institute', J(i)], DAWN = 'NASA/JPL-Caltech/UCLA/MPS/DLR/IDA', NH = i => ['NASA/Johns Hopkins University Applied Physics Laboratory/Southwest Research Institute', J(i)];
  SS.creditos = {
    neb_orion: ['NASA, ESA, M. Robberto (Space Telescope Science Institute/ESA) and the Hubble Space Telescope Orion Treasury Project Team', H('heic0601a'), 1],
    neb_cangrejo: ['NASA, ESA and Allison Loll/Jeff Hester (Arizona State University). Acknowledgement: Davide De Martin (ESA/Hubble)', H('heic0515a'), 1],
    neb_anillo: ['NASA, ESA, and C. Robert O’Dell (Vanderbilt University).', H('heic1310a'), 1],
    neb_mariposa: ['NASA, ESA and the Hubble SM4 ERO Team', H('heic0910h'), 1],
    neb_ojogato: ['ESA, NASA, HEIC and The Hubble Heritage Team (STScI/AURA)', H('heic0414a'), 1],
    neb_burbuja: ['NASA, ESA, Hubble Heritage Team', H('heic1608a'), 1],
    neb_pilares: ['NASA, ESA/Hubble and the Hubble Heritage Team', H('heic1501a'), 1],
    neb_aguila: ['ESO', E('eso0926a'), 1], neb_helice: ['ESO', E('eso0907a'), 1], neb_laguna: ['ESO', E('eso0936a'), 1], neb_trifida: ['ESO', E('eso0930a'), 1], neb_caballo: ['ESO', E('eso0202a'), 1], neb_omega: ['ESO', E('eso0925a'), 1],
    neb_tarantula: ['ESO/R. Fosbury (ST-ECF)', E('eso0650a'), 1], neb_carina: ['ESO. Acknowledgement: VPHAS+ Consortium/Cambridge Astronomical Survey Unit', E('eso1250a'), 1],
    /* galaxias, por mapa: varias usan la foto de otra parecida */
    gal_m101: ['Image: European Space Agency & NASA. Acknowledgements: Project Investigators for the original Hubble data: K.D. Kuntz (GSFC), F. Bresolin (University of Hawaii), J. Trauger (JPL), J. Mould (NOAO), and Y.-H. Chu (University of Illinois, Urbana). Image processing: Davide De Martin (ESA/Hubble). CFHT image: Canada-France-Hawaii Telescope/J.-C. Cuillandre/Coelum. NOAO image: George Jacoby, Bruce Bohannan, Mark Hanna/NOAO/AURA/NSF', H('heic0602a'), 1, 'm101'],
    gal_m74: ['NASA, ESA, and The Hubble Heritage (STScI/AURA)-ESA/Hubble Collaboration', H('heic0719a'), 1, 'm74'],
    gal_m51: ['NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)', H('heic0506a'), 1, 'm51'],
    gal_m83: ['NASA, ESA, and the Hubble Heritage Team (STScI/AURA) Acknowledgement: William Blair (Johns Hopkins University)', H('heic1403a'), 1, 'm83'],
    gal_n1300: ['NASA, ESA, and The Hubble Heritage Team (STScI/AURA)', H('opo0501a'), 1, 'ngc1300'],
    gal_n1232: ['ESO', E('eso9845d'), 1, 'ngc1232'], gal_m33: ['ESO', E('eso1424a'), 1, 'triangulo'],
    gal_gnm: ['NASA/Goddard Space Flight Center Scientific Visualization Studio. Gaia DR2: ESA/Gaia/DPAC', 'https://svs.gsfc.nasa.gov/4851'], vialactea: ['NASA/JPL-Caltech/R. Hurt (SSC/Caltech)', J('PIA10748')],
    /* mundos */
    mercurio: ['NASA/Johns Hopkins University Applied Physics Laboratory/Carnegie Institution of Washington', 'https://trek.nasa.gov/mercury/'], venus: ['Nubes: Solar System Scope. Superficie: NASA/JPL-Caltech/USGS', SSS[1], 1],
    tierra: ['NASA Earth Observatory, NOAA NCEI. Nubes: Solar System Scope', 'https://science.nasa.gov/earth/earth-observatory/', 1], luna: ['NASA’s Scientific Visualization Studio', 'https://svs.gsfc.nasa.gov/4720'], marte: ['NASA/JPL/USGS y NASA/GSFC (MOLA)', 'https://trek.nasa.gov/mars/'], fobos: ['NASA/USGS y ESA/DLR/FU Berlin', 'https://trek.nasa.gov/'],
    jupiter: SSS, saturno: ['Solar System Scope. Anillos: NASA/JPL/Space Science Institute', SSS[1], 1], neptuno: SSS,
    io: [GAL, 'https://astrogeology.usgs.gov/search'], europa: [GAL, 'https://astrogeology.usgs.gov/search'], ganimedes: [GAL, 'https://astrogeology.usgs.gov/search'], calisto: [GAL, 'https://astrogeology.usgs.gov/search'],
    mimas: LPI('PIA18437'), encelado: LPI('PIA18435'), tetis: LPI('PIA18439'), dione: LPI('PIA18434'), rea: LPI('PIA18438'), japeto: LPI('PIA18436'), titan: ['NASA/JPL-Caltech/Space Science Institute/USGS', 'https://astrogeology.usgs.gov/search'], febe: ['NASA/JPL/Space Science Institute', J('PIA07775')],
    miranda: ['NASA/JPL/USGS', J('PIA01490')], ariel: ['NASA/JPL', J('PIA00041')], umbriel: ['NASA/JPL', J('PIA00040')], titania: ['NASA/JPL', J('PIA00039')], oberon: ['NASA/JPL', J('PIA00034')], triton: ['NASA/JPL-Caltech/Lunar & Planetary Institute', J('PIA18668')],
    pluton: NH('PIA11707'), caronte: ['NASA/Johns Hopkins University Applied Physics Laboratory/Southwest Research Institute/USGS', 'https://astrogeology.usgs.gov/search'], ceres: [DAWN, 'https://trek.nasa.gov/ceres/'], vesta: [DAWN, 'https://trek.nasa.gov/vesta/'],
  };
  SS.creditos.gal_pnm = SS.creditos.gal_gnm; SS.creditos.gal_sb = SS.creditos.gal_m74;
  /* crédito que corresponde a un astro: { t, u, cc, de } ; «de» es la galaxia fotografiada cuando no es la misma */
  SS.creditoDe = id => { const g = SS.Galaxias && SS.Galaxias.CATALOGO.find(x => x[0] === id), c = SS.creditos[id] || (g && SS.creditos['gal_' + g[6]]); if (!c) return null; const o = g && c[3] && c[3] !== id ? SS.destinos.get(c[3]) : null; return { t: c[0], u: c[1], cc: c[2], de: o && (/\(([^)]+)\)/.exec(o.nombre) || [0, o.nombre])[1] }; };
})(SS);
