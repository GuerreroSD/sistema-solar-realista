# Sistema Solar realista

Un modelo 3D educativo del universo, en español y a escala. Empieza en la Tierra, y desde ahí puedes acercarte a una sonda de unos metros o alejarte sin cortes hasta el borde del universo observable. Los planetas están donde están de verdad en la fecha que marque el reloj.

![Portada: la Tierra de noche con las luces de las ciudades y la Vía Láctea al fondo](capturas/portada.jpg)

## Cómo abrirlo

1. Descarga el proyecto entero (unos 380 MB) con **Code → Download ZIP** y descomprímelo, o clónalo:
   ```
   git clone https://github.com/GuerreroSD/sistema-solar-realista.git
   ```
2. Haz doble clic en `index.html`.

No hay nada que instalar ni compilar, y funciona sin internet. Hace falta un navegador reciente con gráficos 3D (WebGL 2). Está probado en Chrome y en Edge; en Firefox y Safari no se ha comprobado.

## Qué contiene

- **Sistema Solar:** el Sol en cinco tipos de luz, los 8 planetas, las 460 lunas conocidas y 47 478 asteroides con su órbita real.
- **Naves:** 13 con su trayectoria, como las Voyager, la Cassini o el Webb, y 8 en el lugar donde se posaron, del Apolo 11 a la Huygens.
- **Más allá:** 119 625 estrellas, más de 6 000 exoplanetas, 15 nebulosas, el agujero negro de la Vía Láctea, unas 150 000 galaxias de catálogos reales y la radiación cósmica de fondo.
- **Para ver:** una película de cinco minutos con música, una simulación del encuentro con Andrómeda y cuatro cielos imaginarios, como Júpiter en el lugar de la Luna.
- **Para aprender:** 10 recorridos guiados con 95 paradas, 27 eventos con fecha, 26 preguntas, comparador de mundos, cortes del interior y glosario.

| | |
|---|---|
| ![Saturno con sus anillos y las órbitas de sus lunas](capturas/saturno.jpg) | ![El rover Curiosity sobre el suelo de Marte](capturas/curiosity.jpg) |
| Saturno y sus lunas | El Curiosity en el cráter Gale |
| ![El Sol en luz ultravioleta, con la corona brillante](capturas/sol.jpg) | ![La Vía Láctea y Andrómeda deformadas por la gravedad](capturas/andromeda.jpg) |
| El Sol en luz ultravioleta (171 Å) | Encuentro simulado con Andrómeda |

![Red cósmica: galaxias en filamentos](capturas/red-cosmica.jpg)

*La red cósmica: en tonos cálidos, galaxias reales; en azul, una simulación que rellena lo que falta por cartografiar.*

## Controles básicos

| Acción | Cómo |
|---|---|
| Girar | Arrastrar |
| Acercar y alejar | Rueda, o dos dedos |
| Viajar a un astro | Clic en él o en su nombre |
| Buscar | `/` |
| Parar o seguir el tiempo | `Espacio` |

El resto de controles, ideas para clase y soluciones a problemas comunes están en [LEEME.md](LEEME.md).

## Qué es real y qué no

Las posiciones, los tamaños, las distancias y los catálogos son reales, y los mapas salen de fotos de naves siempre que existen. Son recreaciones, entre otras cosas, las rocas del suelo, los modelos de las naves, la actividad del Sol y el aspecto de los exoplanetas. Cada ficha lo indica en «Qué es real aquí», y [LEEME.md](LEEME.md#qué-es-real-y-qué-es-una-recreación) reúne la lista completa y los márgenes de error.

## Tecnología

JavaScript sin paso de compilación, [three.js](https://threejs.org/) para los gráficos y [Astronomy Engine](https://github.com/cosinekitty/astronomy) para las posiciones de los astros. El código está comentado en español.

## Créditos

Usa mapas, fotos y datos de NASA, USGS, NOAA, ESA/Hubble, ESO y Solar System Scope, entre otros. La autoría completa y las licencias están en [CREDITOS.md](CREDITOS.md) y en [`licencias/`](licencias/). Si compartes el proyecto, inclúyelos. Ninguna de estas instituciones respalda el proyecto.

## Licencia

El código propio y los textos del proyecto tienen licencia [MIT](LICENSE): puedes usarlos, modificarlos y compartirlos si conservas el aviso de autoría.

La licencia MIT **no** cubre el material de terceros, que mantiene la suya: los mapas y las fotos de `texturas/` (y las imágenes derivadas de ellos), los catálogos de `datos/`, el tipo de letra y las bibliotecas de `js/lib/`. Por ejemplo, `datos/estrellas.js` es CC BY-SA 4.0. El detalle está en [CREDITOS.md](CREDITOS.md) y en [`licencias/`](licencias/).
