/* =====================================================================
   CONTENIDO — nombres e historia de las constelaciones
   ---------------------------------------------------------------------
   Una constelación es un dibujo visto desde aquí: sus estrellas suelen
   estar a distancias muy distintas. El modelo permite comprobarlo.
   ===================================================================== */
(function (SS) {
  'use strict';
  /* nombres más usados en español */
  SS.nombreCons = { Ari: 'Aries', Tau: 'Tauro', Gem: 'Géminis', Cnc: 'Cáncer', Leo: 'Leo', Vir: 'Virgo', Lib: 'Libra', Sco: 'Escorpio', Psc: 'Piscis', CMa: 'Can Mayor', CMi: 'Can Menor', Aur: 'Auriga', Com: 'Cabellera de Berenice', CVn: 'Lebreles', Lep: 'Liebre', LMi: 'Leo Menor', Oct: 'Octante', Pic: 'Pintor', Cae: 'Buril', Vul: 'Zorra', Cet: 'Ballena', Dor: 'Dorada', Vel: 'Velas' };
  SS.textoCons = {
    Ori: 'El cazador de la mitología griega. Las tres estrellas de su cinturón, las Tres Marías, se reconocen desde cualquier país porque están justo sobre el ecuador celeste.',
    Cru: 'La más pequeña de las 88. Prolongando su brazo largo cuatro veces y media se llega al polo sur celeste: así se orientaban los navegantes.',
    UMa: 'Contiene el Carro, siete estrellas que casi todo el hemisferio norte sabe encontrar. Dos de ellas, Merak y Dubhe, apuntan a la estrella Polar.',
    UMi: 'En la punta de su cola está la estrella Polar, que marca el norte porque el eje de la Tierra apunta casi hacia ella.',
    Cas: 'Una W fácil de ver junto a la Vía Láctea, al otro lado de la Polar respecto a la Osa Mayor. Representa a una reina vanidosa.',
    Sco: 'Una de las pocas que se parecen a lo que su nombre dice. Su corazón es Antares, una supergigante roja. En el mito mató a Orión: cuando uno sale, el otro se pone.',
    Sgr: 'Un arquero que mucha gente reconoce como una tetera. Detrás de ella, a 26 700 años luz, está el centro de la Vía Láctea.',
    Leo: 'Una hoz de estrellas dibuja la melena del león, con Régulo al pie.', Tau: 'El ojo del toro es Aldebarán. Aquí están los dos cúmulos de estrellas más famosos: las Híades y las Pléyades.',
    Gem: 'Cástor y Pólux, los dos hermanos, marcan las cabezas. Cástor es en realidad un grupo de seis estrellas.', CMa: 'El perro que sigue a Orión. Su estrella Sirio es la más brillante de la noche.',
    CMi: 'El segundo perro de Orión: casi solo se ven dos estrellas, Proción y Gomeisa.', Cen: 'Aquí está Alfa Centauri, el sistema de estrellas más cercano al nuestro. Junto con Hadar señala hacia la Cruz del Sur.',
    Car: 'La quilla de la nave de los Argonautas. Contiene a Canopus, la segunda estrella más brillante de la noche.', Vel: 'Las velas de la nave de los Argonautas. Antes formaba una sola constelación enorme con Carina y Popa.', Pup: 'La popa de la nave de los Argonautas. Antes formaba una sola constelación enorme con Carina y Velas.',
    Peg: 'Un gran cuadrado de estrellas forma el cuerpo del caballo alado. En 1995 se halló aquí 51 Pegasi b, el primer planeta conocido de otra estrella como el Sol.', And: 'La princesa encadenada. Dentro se distingue una mancha borrosa: es la galaxia de Andrómeda, a 2,5 millones de años luz.',
    Per: 'Su estrella Algol se atenúa durante unas horas cada 2,87 días, porque otra pasa por delante. En agosto parecen salir de aquí las Perseidas.', Cyg: 'Una cruz que vuela a lo largo de la Vía Láctea. Deneb, la cola, es una de las estrellas más luminosas que se ven a simple vista.',
    Lyr: 'Pequeña, pero con Vega, una de las estrellas más brillantes del cielo. El telescopio Kepler buscó planetas entre esta constelación y el Cisne.', Aql: 'Altair, su estrella principal, gira sobre sí misma en unas 9 horas y por eso está achatada.',
    Vir: 'La segunda más extensa. Detrás de ella, a 54 millones de años luz, está el gran cúmulo de galaxias de Virgo.', Hya: 'La más extensa de las 88, y una de las más difíciles de seguir porque sus estrellas son tenues.',
    Aqr: 'El aguador. Aquí está TRAPPIST-1, con siete planetas del tamaño de la Tierra.', Ari: 'Hace 2 000 años el Sol estaba aquí al empezar la primavera del norte. Hoy ese punto cae en Piscis, porque el eje de la Tierra se balancea muy despacio.',
    Psc: 'Dos peces atados por una cuerda. Aquí está hoy el punto en el que el Sol cruza el ecuador celeste en marzo.', Cnc: 'La más tenue del zodiaco. En su centro hay un cúmulo de estrellas que se ve como una nubecita: el Pesebre.',
    Lib: 'En la Antigüedad estas estrellas eran las pinzas de Escorpio. Los nombres árabes de dos de ellas todavía lo dicen.', Cap: 'Una cabra con cola de pez. Es una de las figuras más antiguas: ya la usaban en Mesopotamia.',
    Oph: 'El que lleva la serpiente. El Sol pasa por aquí entre el 30 de noviembre y el 17 de diciembre, aunque no figura entre los signos del zodiaco.', Ser: 'La serpiente que sujeta Ofiuco. Es la única constelación partida en dos: la cabeza a un lado y la cola al otro.',
    Boo: 'Arturo, su estrella principal, es la más brillante de la mitad norte del cielo. Se encuentra siguiendo la curva del mango del Carro.', Dra: 'Se enrosca alrededor del polo norte celeste. Hace casi 5 000 años era su estrella Thuban la que marcaba el norte.',
    PsA: 'Casi vacía salvo por Fomalhaut, una estrella joven rodeada de anillos de polvo.', Dor: 'Contiene casi toda la Gran Nube de Magallanes, una galaxia vecina que se ve a simple vista desde el sur.', Tuc: 'Aquí está la Pequeña Nube de Magallanes y, a su lado, 47 Tucanae, uno de los cúmulos globulares más brillantes.',
    Oct: 'Rodea el polo sur celeste. El sur no tiene una estrella polar brillante: la más cercana al polo apenas se ve.', Eri: 'Un río larguísimo que acaba en Achernar, una estrella muy achatada por lo rápido que gira.', Cet: 'Contiene a Mira, una gigante roja que durante meses deja de verse a simple vista y luego vuelve.',
    Com: 'Recuerda a una persona real, la reina Berenice II de Egipto, que ofreció su melena para que su marido volviera de la guerra.', CrB: 'Un semicírculo casi perfecto de siete estrellas: la corona que Dioniso regaló a Ariadna.', Aur: 'El cochero. Su estrella Capela son en realidad cuatro: dos gigantes amarillas y dos enanas rojas.',
  };
  /* de dónde viene cada una */
  const HOL = 'Phe Gru Pav Tuc Hyi Dor Vol Cha Mus Aps TrA Ind', LAC = 'Ant Cae Cir For Hor Men Mic Nor Oct Pic Pyx Ret Scl Tel', HEV = 'CVn Lac LMi Lyn Sct Sex Vul', PLA = 'Cam Mon Col';
  SS.origenCons = id => HOL.includes(id) ? 'Es una de las doce constelaciones del sur que trazaron unos navegantes neerlandeses hacia 1597.' : LAC.includes(id) ? 'La creó el astrónomo Nicolas-Louis de Lacaille tras observar el cielo desde el cabo de Buena Esperanza en 1751 y 1752. Casi todas las suyas son instrumentos.' : HEV.includes(id) ? 'La añadió Johannes Hevelius a finales del siglo XVII para llenar un hueco del cielo.' : PLA.includes(id) ? 'La introdujo el cartógrafo Petrus Plancius hacia 1600.' : id === 'Cru' ? 'Los griegos la veían como parte del Centauro; se separó en el siglo XVI.' : id === 'Com' ? 'Ptolomeo ya la mencionaba; se volvió constelación propia en el siglo XVI.' : 'Viene de la Antigüedad: Ptolomeo ya la describió en el siglo II.';
})(SS);
