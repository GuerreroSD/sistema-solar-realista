/* =====================================================================
   PAISAJE — el suelo de cada mundo, visto de pie
   ---------------------------------------------------------------------
   Lo que es real: el color medio del lugar (del mapa), el relieve grande
   cuando hay mapa de alturas, la curvatura, la luz del Sol y el cielo.
   Lo que es una recreación: rocas, cráteres pequeños, dunas y grietas,
   hechos con reglas distintas para cada mundo según lo que se sabe de él.

   Como el observador no se mueve, el relieve se calcula una sola vez en
   una tabla polar (acimut × distancia). En ella se guarda también la
   mayor pendiente vista hasta cada distancia: así, encontrar qué trozo
   de suelo se ve en cada píxel es una simple búsqueda por mitades.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3, G = Math.PI / 180, E0 = 1.25;   // E0: ángulo más bajo que cubre la tabla (rad)
  const v2 = (a = 0, b = 0) => ({ value: new THREE.Vector2(a, b) }), v3 = (a = 0, b = 0, c = 0) => ({ value: new THREE.Vector3(a, b, c) }), v4 = (a = 0, b = 0, c = 0, d = 0) => ({ value: new THREE.Vector4(a, b, c, d) });

  /* ---- reglas de cada mundo (metros) ----
     mon: montes suaves, crestas, mesas, anchura · ond: ondulación [alto, ancho] · cra: cráteres [grandes, pequeños, fondo]
     dun: dunas [alto, ancho] y rizos [alto, ancho] · hie: crestas de hielo [alto, separación], placas [grieta, tamaño]
     roc: rocas [cantidad, tamaño, redondez, altura] · rug: aspereza · ojo: altura de los ojos · rc: color de la roca respecto al suelo
     ton: manchas de tono · cla: claridad del suelo · tin: tinte · col: color propio · bru: neblina que tapa el cielo [r, g, b, alcance] · real: cuánto pesa el mapa de alturas
     vet: dónde hay vetas de otro color [crestas, grietas, dunas, manchas] ; vA y vB: colores de las vetas · nie: altura (m) desde la que hay nieve · mata: arbustos [r, g, b, cantidad] */
  const BASE = { mon: [1500, 0, 0, 13000], ond: [2.2, 90], cra: [.55, .62, 1], dun: [0, 1, 0, 1], hie: [0, 1, 0, 1], roc: [.17, 2.2, 0, .8], rug: .03, ojo: 5, rc: [1.12, 1.12, 1.12], ton: .20, real: 0, vet: [0, 0, 0, 0], vA: [.1, .1, .1], vB: [.5, .5, .5], nie: 1e9, mata: [0, 0, 0, 0] };
  const REGLAS = {
    luna: { mon: [1500, 0, 0, 15000], real: .8, cla: .72 }, mercurio: { mon: [1300, 0, 0, 14000], roc: [.13, 2, 0, .75], real: .7, cla: .7 },
    marte: { mon: [160, 0, 1000, 17000], ond: [1.6, 70], cra: [.16, .05, .6], dun: [1.3, 34, .045, .62], roc: [.34, 1.0, .1, .72], rug: .025, ojo: 3.4, rc: [.66, .60, .60], ton: .16, real: .8, tin: [1.05, 1.03, .90], vet: [0, 0, .75, .5], vA: [.095, .066, .052], vB: [.30, .165, .080] },
    venus: { mon: [620, 0, 0, 21000], ond: [1.2, 120], cra: [0, 0, 0], hie: [0, 1, .10, 1.25], roc: [.20, .50, .1, .42], rug: .03, ojo: 2.2, rc: [.72, .74, .78], ton: .34, col: [.150, .118, .094], vet: [0, -.9, 0, .5], vA: [.095, .080, .070], vB: [.225, .175, .130], bru: [.60, .335, .085, 9000], real: .6 },
    titan: { mon: [420, 0, 0, 16000], ond: [1.0, 80], cra: [0, 0, 0], dun: [0, 1, .012, .8], roc: [.72, .34, 1, .62], rug: .018, ojo: 1.7, rc: [1.42, 1.44, 1.42], ton: .30, col: [.205, .172, .140], vet: [0, 0, .5, .45], vA: [.080, .058, .042], vB: [.25, .21, .17], bru: [.50, .255, .062, 11000] },
    io: { mon: [0, 5600, 0, 30000], ond: [3, 160], cra: [0, 0, 0], hie: [0, 1, .05, 9], roc: [.10, 1.5, 0, .7], rug: .05, ojo: 5, rc: [.50, .46, .40], ton: .30, vet: [0, -.35, 0, 1.15], vA: [.075, .060, .040], vB: [.80, .78, .66] },
    europa: { mon: [120, 0, 0, 9000], ond: [2, 140], cra: [.02, .02, .5], hie: [95, 1700, .10, 14], roc: [.12, 3.0, 0, 1.0], rug: .05, ojo: 7, rc: [1.05, 1.08, 1.12], ton: .16, cla: 1.15, vet: [.85, .8, 0, .35], vA: [.33, .185, .115], vB: [.82, .87, .93] },
    ganimedes: { mon: [420, 0, 0, 11000], cra: [.42, .30, .7], hie: [60, 1500, 0, 1], roc: [.12, 2.4, 0, .9], rc: [1.18, 1.2, 1.24], ton: .24, vet: [-.7, 0, 0, .6], vA: [.17, .145, .12], vB: [.62, .62, .62] },
    calisto: { mon: [700, 0, 0, 12000], cra: [.72, .45, .7], roc: [.22, 2.4, 0, .9], rc: [1.7, 1.72, 1.75], ton: .30, cla: 1.1, vet: [0, 0, 0, .7], vA: [.075, .062, .050], vB: [.50, .50, .50] },
    encelado: { mon: [260, 0, 0, 5000], ond: [2.4, 60], cra: [.05, .02, .5], hie: [46, 760, .12, 11], roc: [.20, 3.4, 0, 1.0], rug: .06, ojo: 6, rc: [1, 1.02, 1.05], ton: .07, vet: [-.5, -.95, 0, .3], vA: [.70, .78, .86], vB: [.48, .72, .88] },
    triton: { mon: [330, 0, 0, 7000], cra: [.05, .03, .5], hie: [55, 2600, .06, 7], roc: [.10, 1.8, 0, .8], rc: [.92, .92, .95], ton: .16, vet: [-.5, .7, 0, .7], vA: [.26, .20, .17], vB: [.86, .84, .82] },
    pluton: { mon: [0, 2700, 0, 13000], ond: [2.2, 110], cra: [.06, .02, .5], hie: [0, 1, .16, 16], roc: [.13, 2.6, 0, 1.0], rug: .05, ojo: 6, rc: [1.25, 1.22, 1.2], ton: .18, cla: 1.5, tin: [.82, 1, 1.12], real: .6, vet: [0, .7, 0, .8], vA: [.17, .075, .040], vB: [.66, .60, .52], nie: 700 },
    japeto: { mon: [900, 1300, 0, 13000], cra: [.6, .42, .8], roc: [.14, 2.2, 0, .8], rc: [.9, .88, .86], ton: .22, cla: .5, vet: [0, -.5, 0, 1.1], vA: [.050, .038, .028], vB: [.40, .38, .34] },
    caronte: { mon: [500, 1500, 0, 13000], cra: [.35, .28, .8], real: .6 }, miranda: { mon: [0, 2400, 0, 7000], cra: [.45, .4, .8], hie: [70, 900, 0, 1] },
    tierra: { mon: [120, 760, 0, 15000], ond: [2.6, 130], cra: [0, 0, 0], roc: [.10, .75, .45, .6], rug: .045, ojo: 2.6, rc: [1.25, 1.2, 1.15], ton: .30, real: 1, vet: [0, 0, 0, .9], vA: [.050, .068, .026], vB: [.24, .185, .105] },
  };

  /* ---- ruido y formas del terreno ---- */
  const comun = /* glsl */`
  #define TAU 6.28318530718
  #define PI 3.14159265359
  #define sat1(x) clamp(x, 0., 1.)
  uint hh(ivec2 c){ uvec2 q = uvec2(c)*uvec2(1597334673u, 3812015801u); uint n = (q.x ^ q.y)*1597334673u; n ^= n >> 15; n *= 2246822519u; return n ^ (n >> 13); }
  float h1(ivec2 c){ return float(hh(c))*(1./4294967296.); }
  vec2 h2(ivec2 c){ uint n = hh(c); return vec2(n & 65535u, n >> 16)*(1./65536.); }
  float gn(vec2 p){ vec2 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.-15.)+10.); ivec2 c = ivec2(i);
    return 1.45*mix(mix(dot(h2(c)*2.-1., f), dot(h2(c+ivec2(1,0))*2.-1., f-vec2(1,0)), u.x), mix(dot(h2(c+ivec2(0,1))*2.-1., f-vec2(0,1)), dot(h2(c+ivec2(1,1))*2.-1., f-vec2(1,1)), u.x), u.y); }
  const mat2 GI = mat2(.8,.6,-.6,.8);
  uniform int uU;                                    // vale siempre 1: así el compilador no desenrolla los bucles y termina mucho antes
  uniform vec4 uMR; uniform float uE1, uR;            // ojo, r1, rmáx, parte cercana de la tabla ; ángulo en r1 ; radio del mundo (m)
  uniform vec4 uS0;                                   // mapa de sombras: centro, alcance y zona de detalle parejo
  vec2 planoS(vec2 c){ c -= uS0.xy; return c/(max(length(c), uS0.w) + uS0.z); }
  float rDe(float v){ return v < uMR.w ? uMR.x/tan(mix(${E0.toFixed(3)}, uE1, v/uMR.w)) : uMR.y*pow(uMR.z/uMR.y, (v-uMR.w)/(1.-uMR.w)); }
  float vDe(float r){ return r < uMR.y ? uMR.w*(atan(uMR.x/max(r,1e-3)) - ${E0.toFixed(3)})/(uE1 - ${E0.toFixed(3)}) : uMR.w + (1.-uMR.w)*log(r/uMR.y)/log(uMR.z/uMR.y); }
  `;

  const horno = /* glsl */`
  varying vec2 vUv; uniform vec2 uSem, uTam; uniform vec4 uMon, uMonR, uCra, uDun, uHie, uRoc, uOnd, uVen, uSitio, uAltK, uVet; uniform float uRug, uReal, uH0, uPlano; uniform vec2 uNr; uniform vec4 uNav; uniform sampler2D uAlt;
  float fb(vec2 p, float l, int n, float g, float fp){ float s = 0., a = 1.; for (int i = 0; i < n*uU; i++){ if (l < fp*2.) break; s += a*gn(p/l + float(i)*17.31)*smoothstep(fp*2., fp*5., l); a *= g; l *= .49; p = GI*p; } return s; }
  float cresta(vec2 p, float l, int n, float g, float fp){ float s = 0., a = .62, w = 1.; for (int i = 0; i < n*uU; i++){ if (l < fp*2.) break; float v = 1. - min(abs(gn(p/l + float(i)*9.17))*2.1, 1.); v *= v; s += a*v*w*smoothstep(fp*2., fp*5., l); w = sat1(v*1.7); a *= g; l *= .47; p = GI*p; } return s; }
  float bic(vec2 uv){ vec2 s = vec2(textureSize(uAlt, 0)), p = uv*s - .5, i = floor(p), f = p - i, g = 1. - f, w0 = g*g*g/6., w1 = (4. - 6.*f*f + 3.*f*f*f)/6., w3 = f*f*f/6., w2 = 1. - w0 - w1 - w3, a = w0 + w1, b = w2 + w3, x0 = (i - .5 + w1/a)/s, x1 = (i + 1.5 + w3/b)/s;
    return mix(mix(textureLod(uAlt, x1, 0.).r, textureLod(uAlt, vec2(x0.x, x1.y), 0.).r, a.x), mix(textureLod(uAlt, vec2(x1.x, x0.y), 0.).r, textureLod(uAlt, x0, 0.).r, a.x), a.y); }
  /* cráteres de un tamaño: altura y claridad de los restos */
  vec2 cra(vec2 p, float s, float dens, float fp){
    float ve = smoothstep(fp*3., fp*8., s); if (ve <= 0.) return vec2(0.); vec2 q = p/s, i0 = floor(q - .5), o = vec2(0.);
    for (int k = 0; k < 4*uU; k++){ ivec2 c = ivec2(i0) + ivec2(k & 1, k >> 1); vec2 h = h2(c), j = h2(c + ivec2(7919, 104)); if (j.x > dens) continue; vec2 d = q - (vec2(c) + .5 + (h - .5)*.5); float r = .11 + .25*j.y*j.y, l = length(d), x = l/r; if (x > 2.6) continue; x *= 1. + .07*gn(d/r*1.6 + h*31.);
      float vejez = h1(c + ivec2(53, 9001)), pr = r*s*mix(.40, .10, vejez), z = x < 1. ? pr*(max(x*x*1.24, .16 + .10*vejez) - 1.) : pr*.24*exp(-(x - 1.)*3.1); o += vec2(z, (1. - vejez)*exp(-max(x - 1., 0.)*2.2)*smoothstep(.75, 1.05, x)); }
    return o*ve; }
  /* sombra de contacto alrededor de las rocas (las piedras son mallas, más abajo; el azar es el mismo) */
  float contacto(vec2 p, float s, float dens, float fp){
    float ve = smoothstep(fp*2., fp*5., s), o = 1.; if (ve <= 0.) return o; vec2 q = p/s, i0 = floor(q - .5);
    for (int k = 0; k < 4*uU; k++){ ivec2 c = ivec2(i0) + ivec2(k & 1, k >> 1); vec2 h = h2(c), j = h2(c + ivec2(917, 4111)); if (j.x > dens) continue;
      float rr = .285*(.30 + .70*j.y*j.y), g = h.x*TAU; vec2 d = (q - (vec2(c) + .5 + (h - .5)*.44))/rr; d = mat2(cos(g), -sin(g), sin(g), cos(g))*d; d.y *= 1. + .55*h.y; o = min(o, mix(.38, 1., smoothstep(.70, 1.75, length(d)))); }
    return mix(1., o, ve); }
  /* placas separadas por grietas (Voronoi): distancia al borde, azar de la placa */
  vec2 placa(vec2 p){ vec2 i0 = floor(p); float a = 9., b = 9.; ivec2 ca = ivec2(0); for (int k = 0; k < 9*uU; k++){ ivec2 c = ivec2(i0) + ivec2(k%3 - 1, k/3 - 1); vec2 d = vec2(c) + .5 + (h2(c) - .5)*.86 - p; float l = dot(d, d); if (l < a) { b = a; a = l; ca = c; } else if (l < b) b = l; } return vec2(sqrt(b) - sqrt(a), h1(ca + 71)); }

  float alto(vec2 p, float r, float fp, out vec3 m){
    vec2 q = p + uSem; float z = 0.; m = vec3(0., 0., 1.); float az = atan(p.y, p.x), da = az - uVen.x; da -= TAU*floor(da/TAU + .5); float ven = exp(-pow(da/max(uVen.y, .05), 4.)), wm = smoothstep(uMonR.x, uMonR.y, r);
    if (wm > 0.) {
      vec2 w = q + uMon.w*.20*vec2(fb(q, uMon.w*.8, 3, .5, fp), fb(q.yx + 311., uMon.w*.8, 3, .5, fp)); float zm = 0., zr = 0.;
      if (uReal > 0.) { zr = ((uAltK.x + uAltK.y*bic(uSitio.xy + vec2(p.y*uSitio.z, -p.x*uSitio.w)))*uAltK.z*1000. - uH0)*uReal; }
      if (uMon.x > 0.) zm += uMon.x*pow(sat1(.42 + .62*fb(w, uMon.w, 8, .43, fp)), 1.8);
      if (uMon.y > 0.) { float ma = smoothstep(-.30, .42, fb(q + 77., uMon.w*1.9, 2, .5, fp)), k = cresta(w, uMon.w, 9, .50, fp); zm += uMon.y*k*ma*mix(1., sat1(abs(zr)/900.)*1.5 + .25, step(.001, uReal)); }
      if (uMon.z > 0.) { float k = sat1(.46 + .62*fb(w, uMon.w, 6, .5, fp)), t = k*7., e = floor(t) + smoothstep(.34, .60, fract(t)); zm += uMon.z*mix(k, e/7., .78)*smoothstep(.40, .62, k) + uMon.z*.05*fb(q, uMon.w*.05, 5, .5, fp)*smoothstep(.4,.6,k); }
      z += zm*wm + zr*smoothstep(uMonR.x*.5, uMonR.y, r);
      float tope = r*mix(uVen.w, uVen.z, ven); z = z > 0. ? tope*(1. - exp(-z/max(tope, 1.))) : z;           // nada tapa lo que se ha venido a ver
    }
    z += uOnd.x*fb(q, uOnd.y, 4, .5, fp)*smoothstep(uOnd.y*.05, uOnd.y*.8, r) + uOnd.x*5.*fb(q + 40., uOnd.y*6., 3, .5, fp)*smoothstep(uOnd.y*.6, uOnd.y*5., r);
    if (uCra.x + uCra.y > 0.) { float s = 3400.*uMonR.z; for (int i = 0; i < 9*uU; i++){ float g = smoothstep(200., 20., s), w = s > 9. ? smoothstep(.75*s, 1.9*s, r) : smoothstep(.5*s, 1.1*s, r); if (w > 0.) { vec2 c = cra(q + float(i)*137., s, mix(uCra.x, uCra.y, g), fp); z += c.x*uCra.z*w; m.y += c.y*.55*w; } s *= .345; } }
    if (uHie.x > 0.) { float l = uHie.y, a = uHie.x; for (int i = 0; i < 4*uU; i++){ float w = smoothstep(.25*l, 1.1*l, r); if (w > 0. && l > fp*4.) { vec2 k = GI*q + l*.35*vec2(gn(q/(l*2.7) + 3.), gn(q/(l*2.7) + 9.)); float u = abs(gn(vec2(k.x/l, k.y/(l*3.4)) + float(i)*5.3))*2.2, e = (u - .115)/.075, lad = exp(-e*e) + .22*exp(-u*u*9.); z += a*lad*w*(.55 + .45*gn(q/(l*4.) + 21.)); m.y -= .35*exp(-u*u*260.)*w; m.x += uVet.x*sat1(1.5*exp(-u*u*22.))*w*(i < 3 ? 1. : .6)*smoothstep(-.5, .2, gn(q/(l*6.) + 2.)); } q = GI*q; l *= .31; a *= .30; } q = p + uSem; }
    if (uDun.x > 0.) { vec2 k = GI*q; float ph = k.x/uDun.y + .9*gn(q/(uDun.y*4.1)) + .35*gn(q/(uDun.y*1.3)), t = fract(ph), pz = smoothstep(-.15, .45, gn(q/(uDun.y*5.3) + 4.)); z += uDun.x*pz*(t < .72 ? smoothstep(0., .72, t) : smoothstep(1., .72, t))*smoothstep(uDun.y*.3, uDun.y*1.2, r); m.x += uVet.z*pz*smoothstep(uDun.y*.3, uDun.y*1.2, r); }
    if (uDun.z > 0. && uDun.w > fp*3.) { vec2 k = GI*q; float ph = k.x/uDun.w + .55*gn(q/(uDun.w*5.)) + .22*gn(q/(uDun.w*1.7)), t = fract(ph), pz = smoothstep(-.25, .25, gn(q/(uDun.w*11.) + 8.)); float ri = t < .68 ? smoothstep(0., .68, t) : smoothstep(1., .68, t); z += uDun.z*pz*ri*smoothstep(fp*3., fp*7., uDun.w); m.x += uVet.z*.55*pz*(ri - .35)*smoothstep(fp*2., fp*5., uDun.w); }
    if (uHie.z > 0.) { float s = uHie.w; vec2 k = q/s + .16*vec2(gn(q/s*1.7), gn(q/s*1.7 + 5.)); if (s > fp*4.) { vec2 v = placa(k); float g = smoothstep(.01, .15, v.x), f = smoothstep(fp*4., fp*9., s), gg = smoothstep(.0, .045, v.x + .02*gn(q/s*7.)); z += uHie.z*s*.16*((v.y - .5)*1.2 + (g - 1.)*.9)*f*smoothstep(.4*s, 1.2*s, r); m.y += (v.y - .5)*.6*f; m.z *= mix(1., mix(.30, 1., gg), f); m.x += uVet.y*(1. - smoothstep(.02, .13, v.x))*f; } }
    float nav = 0., pas = 0.; if (uNav.w > 0.) { float nd = length(uNav.xy); vec2 e = uNav.xy/nd; float a = dot(p, e); pas = step(0., a)*step(a, nd + uNav.z)*step(abs(p.x*e.y - p.y*e.x), uNav.z*1.25*a/nd + .9); float dn = length(p - uNav.xy); nav = smoothstep(uNav.z*1.2, uNav.z, dn); z *= 1. - .94*smoothstep(uPlano*1.6, uPlano, dn); m.z *= mix(.62, 1., smoothstep(.15*uNav.z, 1.05*uNav.z, dn)); }
    if (uRoc.x > 0.) { float s = uRoc.y*3.6, d = uRoc.x; for (int i = 0; i < 5*uU; i++){ float gr = .55 + .9*smoothstep(-.4, .5, gn(q/(s*6.) + float(i)*3.7)); float w = smoothstep(s*.30, s*.62, r)*smoothstep(1., .6, r/(s*(uNr.x - uNr.y*float(i))))*(1. - max(nav, s > 1. ? pas : 0.)); m.z = min(m.z, mix(1., contacto(q + float(i)*53.7, s, min(d*gr, .92), fp), w)); s *= .46; d *= 1.34; } }
    z += uRug*(fb(q, 1.1, 6, .55, fp) + 1.4*fb(q + 9., 6., 3, .5, fp)); m.y += .75*fb(q + 5., 42., 5, .62, fp) + .5*fb(q + 3., 2.1, 4, .6, fp);
    if (uVet.w > 0.) { float n = fb(q + 13., 190., 7, .62, fp); m.x += uVet.w*(smoothstep(.12, .52, n) - smoothstep(-.12, -.52, n)); }
    return z; }

  void main(){
    float az = vUv.x*TAU, dv = 1./uTam.y, v0 = vUv.y - .5*dv, r1 = rDe(vUv.y + .5*dv), rc = rDe(vUv.y), dr = r1 - rDe(max(v0, 0.)); vec2 d = vec2(cos(az), sin(az)); float zM = -1e9; vec3 mM = vec3(0.,0.,1.);
    for (int i = 0; i < SUB*uU; i++){ float r = rDe(max(v0 + (float(i) + .5)/float(SUB)*dv, 0.)), fp = max(TAU*r/uTam.x*.55, dr/float(SUB)*.40); vec3 m; float z = alto(d*r, r, fp, m); z += (rc - r)*0.; if (z > zM) { zM = z; mM = m; } }
    gl_FragColor = vec4(zM, clamp(mM.x, -1., 1.), clamp(mM.y, -2., 2.), mM.z);
  }`;

  /* mayor pendiente vista hasta cada distancia */
  const maximo = /* glsl */`
  varying vec2 vUv; uniform sampler2D t; uniform float uPaso, uFil; void main(){
    if (uPaso <= 0.) { float r = rDe(vUv.y), z = textureLod(t, vUv, 0.).r; gl_FragColor = vec4((z - r*r/(2.*uR) - uMR.x)/r); return; }
    float a = textureLod(t, vUv, 0.).r, y = vUv.y - uPaso/uFil; gl_FragColor = vec4(y > 0. ? max(a, textureLod(t, vec2(vUv.x, y), 0.).r) : a);
  }`;

  /* ---- dibujo ---- */
  const verV = /* glsl */`
  varying vec2 vP; flat varying vec3 vCielo, vSolC; uniform vec3 uL; uniform vec2 uTan;
  void main(){ vP = position.xy*uTan; gl_Position = vec4(position.xy, 0., 1.); vCielo = vec3(0.); vSolC = vec3(1.);
    #ifdef AIRE
      vec3 A = vec3(0., 0., uAt0.x + .004), tr; vSolC = solEnAire(A.z, max(uL.z, -.05)); vec2 s = normalize(uL.xy + 1e-5);
      vec3 c = dispersar(A, vec3(0.,0.,1.), haciaTope(A.z, 1.), uL, 12, 1.6, tr); for (int i = 0; i < 4; i++){ vec2 l = vec2(-s.y, s.x), h = i == 0 ? s*.34 + l*.94 : i == 1 ? s*.34 - l*.94 : i == 2 ? -s*.87 + l*.5 : -s*.87 - l*.5; vec3 d = normalize(vec3(h, .62)); c += dispersar(A, d, haciaTope(A.z, d.z), uL, 12, 1.6, tr); } vCielo = c/4.5;
    #endif
  }`;
  const verF = /* glsl */`
  varying vec2 vP; flat varying vec3 vCielo, vSolC; uniform sampler2D tH, tM, uMapa; uniform vec3 uF, uDx, uDy, uL, uLuz, uRocC, uBriD, uBriC, uCol; uniform vec4 uSitio, uBru; uniform vec2 uTam; uniform float uPix, uFade, uLL, uAmb, uSolV, uAlb, uSat, uTono, uMicro, uBriI, uSolAn, uConMapa, uRojoI;
  float zEn(vec2 p){ float r = length(p); vec2 u = vec2(atan(p.y, p.x)/TAU, clamp(vDe(r), .5/uTam.y, 1.-.5/uTam.y)); return textureLod(tH, u, 0.).r - r*r/(2.*uR); }
  float sombra(vec2 p, float z, float r){ if (uL.z < -.02) return 0.; float s = 1., t = max(.02, r*.006), an = max(uSolAn, .004); for (int i = 0; i < PASOS*uU; i++){ vec2 q = p + uL.xy*t; float l = length(q); if (l > uMR.z) break; float d = z + uL.z*t - zEn(q); s = min(s, .5 + .5*d/(t*an + .002*l)); if (s <= 0.) return 0.; t *= 1.33; } s = sat1(s); return s*s*(3.-2.*s); }
  float gra(vec2 p, float fp){ float s = 0., l = .52, a = 1.; for (int i = 0; i < 6*uU; i++){ if (l < fp*2.) break; s += a*gn(p/l + float(i)*7.7)*smoothstep(fp*2., fp*5., l); a *= .56; l *= .46; p = GI*p; } return s; }
  uniform vec4 uNav, uHue; uniform vec2 uNavG;
  uniform sampler2D tS; uniform vec3 uS1, uS2, uVeA, uVeB; uniform vec2 uNie; uniform float uHaySom, uLod;
  /* sombra que arrojan las rocas: mapa de profundidad visto desde el Sol, más fino cerca del observador. Guarda también qué roca es, para que ninguna se tape a sí misma */
  float sombraRoca(vec3 W, float sesgo, float id){
    if (uHaySom <= 0.) return 1.; vec2 c = planoS(vec2(dot(W, uS1), dot(W, uS2))); if (length(c) > .97) return 1.; ivec2 T = textureSize(tS, 0); vec2 u = (c*.5 + .5)*vec2(T) - .5, i = floor(u), f = u - i; float d = dot(W, uL) + sesgo, s = 0.;
    #if PASOS > 30
      for (int k = 0; k < 16*uU; k++){ int x = (k & 3) - 1, y = (k >> 2) - 1; vec2 t = texelFetch(tS, ivec2(i) + ivec2(x, y), 0).rg; s += (x < 0 ? 1. - f.x : x > 1 ? f.x : 1.)*(y < 0 ? 1. - f.y : y > 1 ? f.y : 1.)*(abs(t.g - id) < .01 ? 1. : step(t.r, d)); } return s/9.;
    #else
      for (int y = 0; y < 2; y++) for (int x = 0; x < 2; x++){ vec2 t = texelFetch(tS, ivec2(i) + ivec2(x, y), 0).rg; s += (x < 1 ? 1. - f.x : f.x)*(y < 1 ? 1. - f.y : f.y)*(abs(t.g - id) < .01 ? 1. : step(t.r, d)); } return s;
    #endif
  }
  /* luz de un cielo cubierto: llega de todas partes, algo más desde el lado del Sol */
  vec3 nublado(vec3 n, vec3 am, float ao){ return am*ao*(.80*(.35 + .65*n.z) + 1.05*max(dot(n, normalize(vec3(uL.xy, max(uL.z, 0.) + .35))), 0.)); }
  float hondo(float w){ return log2(max(w, .1)*10.)/log2(uMR.z*40.); }
  vec3 bruma(vec3 d){ float lu = .05 + .95*smoothstep(-.12, .55, uL.z), c = max(dot(d, uL), 0.), h = sat1(d.z); return uBru.rgb*lu*(mix(vec3(1.), vec3(.80,.74,.70), pow(h, .7)) + .30*pow(c, 5.) + .55*pow(c, 60.)); }
  void main(){
    vec3 d = normalize(uF + uDx*vP.x + uDy*vP.y); float ch = max(length(d.xy), 1e-4), tg = d.z/ch, az = atan(d.y, d.x)/TAU, fin = 1. - .5/uTam.y, top = textureLod(tM, vec2(az, fin), 0.).r, px = uPix*.75;
    float al = 1. - smoothstep(-px, px, tg - top); vec3 fondo = vec3(0.); if (uBru.w > 0.) fondo = bruma(d); if (al <= 0.) { if (uBru.w > 0.) { gl_FragDepth = 1.; gl_FragColor = vec4(fondo, 1.)*uFade; return; } discard; } tg = min(tg, top - 1e-5);
    float a = .5/uTam.y, b = fin; for (int i = 0; i < 14*uU; i++){ float c = .5*(a + b); if (textureLod(tM, vec2(az, c), 0.).r >= tg) b = c; else a = c; }
    float v = b, r = rDe(v), dv = 1./uTam.y; vec2 di = d.xy/ch, p = di*r; vec4 h = textureLod(tH, vec2(az, v), 0.); float da = 1.2/uTam.x, r1 = rDe(max(v - dv, 0.)), r2 = rDe(min(v + dv, 1.));
    float hr = (textureLod(tH, vec2(az, v + dv), 0.).r - textureLod(tH, vec2(az, v - dv), 0.).r)/max(r2 - r1, 1e-4), ha = (textureLod(tH, vec2(az + da, v), 0.).r - textureLod(tH, vec2(az - da, v), 0.).r)/(2.*da*TAU*r); hr = clamp(hr, tg, 4.); ha = clamp(ha, -4., 4.);      // una ladera que cae más que la mirada no puede verse
    float fp = r*uPix*max(1., .35*r/uMR.x); vec2 g = vec2(0.); float gr = 0.; if (uMicro > 0. && fp < .25) { float e = max(fp*.8, .004); gr = gra(p, fp); g = vec2(gra(p + vec2(e, 0.), fp) - gr, gra(p + vec2(0., e), fp) - gr)/e*uMicro; }
    float pis = 1.; if (uNav.w > 0. && r < 90.) {                  // rodadas detrás de los vehículos y pisadas alrededor del módulo
      vec2 e = p - uNav.xy, m = vec2(uNavG.x*e.x + uNavG.y*e.y, uNavG.y*e.x - uNavG.x*e.y); float cer = smoothstep(.05, .012, fp);
      if (uHue.x > 0. && m.x < .8) { float k = smoothstep(uHue.y*1.12, uHue.y*.86, abs(abs(m.y + .25*sin(m.x*.21)*smoothstep(-2., -9., m.x)) - uHue.x))*smoothstep(-uHue.w, -uHue.w*.55, m.x); pis -= .17*k; g += uNavG*cos(m.x*52.)*.34*k*cer; }
      if (uHue.z > 0.) { float hu = smoothstep(uHue.z*1.5, uHue.z*.5, length(e)); pis -= .13*hu*smoothstep(-.35, .3, gn(p*.8 + 3.)); vec2 q = p/.62; ivec2 c = ivec2(floor(q)); if (h1(c + 57) < .8*hu) { vec2 w = (fract(q) - .5 - (h2(c + 91) - .5)*.35)*.62; float a = h1(c + 17)*TAU; w = mat2(cos(a), -sin(a), sin(a), cos(a))*w; float b = smoothstep(1.12, .92, length(vec2(w.x/.165, w.y/mix(.058, .072, smoothstep(-.1, .1, w.x))))); pis -= .15*b*smoothstep(.09, .03, fp); g += vec2(cos(a), -sin(a))*cos(w.x*175.)*.30*b*smoothstep(.02, .006, fp); } }
    }
    vec3 n = normalize(vec3(-(hr*di + ha*vec2(-di.y, di.x)) - g, 1.)), V = -d; float z = h.r - r*r/(2.*uR);
    /* color: el del mapa en ese punto, con manchas y rocas */
    vec3 col = uCol; if (uConMapa > 0.) { vec2 uv = uSitio.xy + vec2(p.y*uSitio.z, -p.x*uSitio.w); vec3 c = max(textureLod(uMapa, uv, uLod).rgb*uAlb, 0.); const vec3 K = vec3(.2126,.7152,.0722); float lu = dot(c, K), l0 = dot(uCol, K); c = mix(vec3(lu), c, uSat)*clamp(lu, l0*.45, l0*2.2)/max(lu, 1e-4); col = mix(uCol, max(c, 0.), smoothstep(1500., 9000., r)*uConMapa); }
    col *= pis; col = mix(col, uVeA, sat1(h.g)*(1. - smoothstep(2500., 9000., r)*uConMapa)); col = mix(col, uVeB, sat1(-h.g)*(1. - smoothstep(2500., 9000., r)*uConMapa));
    col *= clamp(1. + uTono*(h.b*.55 + gr*.35*sat1(1. - fp*8.)), .35, 1.7); if (uNie.x < 1e8) col = mix(col, vec3(.78,.80,.83), smoothstep(0., uNie.y, h.r + uNie.x + uNie.y*.6*h.b)*smoothstep(.45, .75, n.z));
    /* luz */
    float mu0 = dot(n, uL), mu = max(dot(n, V), .03), fase = acos(clamp(dot(uL, V), -1., 1.)), kl = uLL*exp(-fase), br = mu0 > 0. ? mix(mu0, 2.*mu0/(mu0 + mu + 1e-3), kl)*(1. + uLL*.30*exp(-fase/.07)) : 0., st = uSolV > 0. && uL.z > -.02 ? sombra(p, z + .0035*r*.3 + .006, r)*sombraRoca(vec3(p, z), .012 + .0025*r, -1.) : 0., ao = mix(1., h.a, .85)*(.72 + .28*n.z);
    vec3 dir = uLuz*vSolC*uSolV*st, res;
    if (uBru.w > 0.) { vec3 am = bruma(vec3(0.,0.,1.)); res = col*nublado(n, am, ao)*1.5; float k = exp(-r/uBru.w); res = mix(bruma(vec3(d.xy, max(d.z, 0.))), res, k); }
    else {
      res = col*(dir*br + uAmb*ao); res += col*(.055 + .20*col)*uLuz*vSolC*uSolV*max(uL.z, 0.)*ao*(1. - sat1(br*st/max(uL.z, .05))); res += col*uBriC*uBriI*(max(dot(n, uBriD), 0.)*.8 + .2*max(uBriD.z, 0.))*ao; res += col*uLuz*vec3(.95,.22,.05)*uRojoI*max(mu0, 0.);
      #ifdef AIRE
        res += col*vCielo*uLuz*(.12 + .88*uSolV)*ao*(.55 + .45*n.z); vec3 tr, sc = dispersar(vec3(0., 0., uAt0.x + .004), d, r/ch*.001, uL, 8, 1., tr); res = res*tr + sc*uLuz*(.08 + .92*uSolV);
        #ifdef TIERRA
          res *= vec3(.955, 1., 1.085);
        #endif
      #endif
    }
    gl_FragDepth = hondo(r/ch*dot(d, uF)); if (uBru.w > 0.) { gl_FragColor = vec4(mix(fondo, max(res, 0.), al), 1.)*uFade; return; }
    gl_FragColor = vec4(max(res, 0.), 1.)*al*uFade;
  }`;

  /* ---- piedras: cada una es un sólido de caras planas y aristas gastadas, distinto de los demás ---- */
  const forma = /* glsl */`
  uniform vec2 uCorte;                                 // dureza de las aristas, número de caras
  vec4 cara(int k, float s){ vec3 h = azar3(vec3(float(k)*7.+1., s, 3.)); float z = 1. - 1.45*(float(k) + .2 + .6*h.x)/uCorte.y, f = float(k)*2.39996 + h.y*1.3 + s*.37, q = sqrt(max(0., 1. - z*z)); return vec4(q*cos(f), q*sin(f), z, .60 + .40*h.z); }
  float solido(vec3 u, float s){ float t = 0.; for (int k = 0; k < int(uCorte.y); k++){ vec4 c = cara(k, s); t += pow(max(dot(u, c.xyz)/c.w, 0.), uCorte.x); } return pow(max(t, 1e-6), -1./uCorte.x); }
  `;
  const rocaV = /* glsl */`
  attribute vec4 aI, aJ; varying vec3 vX, vW; flat varying vec4 vI, vJ; varying float vSu; uniform sampler2D tH; uniform vec2 uTam; uniform vec3 uF, uDx, uDy, uL, uS1, uS2; uniform vec2 uTan;
  flat varying vec3 vCielo, vSolC;
  void main(){
    float R = aI.z; vec3 u = normalize(position); float k = min(solido(u, aI.w), 1.5); vX = u*k; vI = aI; vJ = aJ; vec2 u0 = vec2(atan(aI.y, aI.x)/TAU, clamp(vDe(length(aI.xy)), .5/uTam.y, 1.-.5/uTam.y)); float z0 = textureLod(tH, u0, 0.).r - dot(aI.xy, aI.xy)/(2.*uR);
    vec3 X = vX*vec3(R, R*aJ.z, R*aJ.w); X.z += R*aJ.w*.16; vSu = X.z; vW = vec3(aI.xy + vec2(aJ.x*X.x - aJ.y*X.y, aJ.y*X.x + aJ.x*X.y), z0 + X.z); vCielo = vec3(0.); vSolC = vec3(1.);
    #ifdef SOMBRA
      gl_Position = vec4(planoS(vec2(dot(vW, uS1), dot(vW, uS2))), -dot(vW, uL)/1200., 1.);
    #else
      vec3 v = vW - vec3(0., 0., uMR.x); float w = dot(v, uF); gl_Position = vec4(dot(v, uDx)/uTan.x, dot(v, uDy)/uTan.y, (log2(max(w, .1)*10.)/log2(uMR.z*40.)*2. - 1.)*w, w);
      #ifdef AIRE
        vec3 A = vec3(0., 0., uAt0.x + .004), tr; vSolC = solEnAire(A.z, max(uL.z, -.05)); vec3 c = dispersar(A, vec3(0.,0.,1.), haciaTope(A.z, 1.), uL, 6, 1.6, tr); vec2 s = normalize(uL.xy + 1e-5); for (int i = 0; i < 2; i++){ vec2 l = vec2(-s.y, s.x); vec3 d = normalize(vec3(i == 0 ? s*.34 + l*.94 : -s*.77 - l*.64, .62)); c += dispersar(A, d, haciaTope(A.z, d.z), uL, 6, 1.6, tr); } vCielo = c/2.7;
      #endif
    #endif
  }`;
  const rocaF = /* glsl */`
  varying vec3 vX, vW; flat varying vec4 vI, vJ; varying float vSu; flat varying vec3 vCielo, vSolC;
  #ifdef SOMBRA
    uniform vec3 uL; void main(){ gl_FragColor = vec4(dot(vW, uL), vI.w + fract(vI.x*7.13 + vI.y*3.77)*.5, 0., 1.); }
  #else
  uniform vec3 uPolvo; uniform vec4 uMata;
  SUELO
  void main(){
    vec3 X = vX, g = vec3(0.); float s = vI.w; for (int k = 0; k < int(uCorte.y); k++){ vec4 c = cara(k, s); g += pow(max(dot(X, c.xyz)/c.w, 0.), uCorte.x - 1.)*c.xyz/c.w; } vec3 n = normalize(g);
    bool mata = fract(s*.618) < uMata.w; vec3 dv = vW - vec3(0., 0., uMR.x); float di = length(dv), px = di*uPix/vI.z; vec3 q = X*2.1 + s*3.1; float to = 0., am = mata ? .75 : .20; for (int i = 0; i < 5*uU; i++){ float w = smoothstep(.55, .15, px*2.1*pow(2.3, float(i))); if (w <= 0.) break; vec4 r = ruidoG(q); n -= (r.xyz - n*dot(r.xyz, n))*am*w*mix(.55, 1., step(6., uCorte.x)); to += r.w*w*am; q = GIRO*q*2.3 + 1.7; am *= .74; }
    n = normalize(vec3(n.x, n.y/vJ.z, n.z/vJ.w)); n = normalize(vec3(vJ.x*n.x - vJ.y*n.y, vJ.y*n.x + vJ.x*n.y, n.z)); vec3 V = -dv/di, d = -V; float nv = dot(n, V); if (nv < .04) n = normalize(n + V*(.04 - nv));
    float az = fract(s*.137); vec3 col = uCol*uRocC*(.80 + .42*az)*(1. + 1.1*to); col = mix(col, uCol*uPolvo, smoothstep(.50, .96, n.z + to*.5)*.72); if (mata) col = uMata.rgb*(.65 + .7*az)*(1. + .8*to); float su = sat1(vSu/(vI.z*vJ.w*.9)), ao = mix(.35, 1., smoothstep(0., .42, su))*(.62 + .38*n.z);
    float mu0 = dot(n, uL), mu = max(dot(n, V), .03), fase = acos(clamp(dot(uL, V), -1., 1.)), kl = uLL*exp(-fase), br = mu0 > 0. ? mix(mu0, 2.*mu0/(mu0 + mu + 1e-3), kl*.7)*(1. + uLL*.30*exp(-fase/.07)) : 0., r = length(vW.xy), st = uSolV > 0. && mu0 > 0. && uL.z > -.02 ? sombra(vW.xy, vW.z + .03 + .1*vI.z, r)*sombraRoca(vW, .02*vI.z + .01, vI.w + fract(vI.x*7.13 + vI.y*3.77)*.5) : 0.; st *= smoothstep(0., .10, mu0);
    vec3 dir = uLuz*vSolC*uSolV*st, res;
    if (uBru.w > 0.) { vec3 am2 = bruma(vec3(0.,0.,1.)); res = col*nublado(n, am2, ao)*1.7; res = mix(bruma(vec3(d.xy, max(d.z, 0.))), res, exp(-di/uBru.w)); }
    else {
      res = col*(dir*br + uAmb*ao); res += col*uCol*(.95 + .6*max(-dot(n.xy, normalize(uL.xy + 1e-5)), 0.))*uLuz*vSolC*uSolV*max(uL.z, 0.)*(.6 - .4*n.z)*ao; res += col*uBriC*uBriI*(max(dot(n, uBriD), 0.)*.8 + .2*max(uBriD.z, 0.))*ao; res += col*uLuz*vec3(.95,.22,.05)*uRojoI*max(mu0, 0.);
      #ifdef AIRE
        res += col*vCielo*uLuz*(.12 + .88*uSolV)*ao*(.55 + .45*n.z); vec3 tr, sc = dispersar(vec3(0., 0., uAt0.x + .004), d, di*.001, uL, 3, 1., tr); res = res*tr + sc*uLuz*(.08 + .92*uSolV);
        #ifdef TIERRA
          res *= vec3(.955, 1., 1.085);
        #endif
      #endif
    }
    gl_FragColor = vec4(max(res, 0.), 1.)*uFade;
  }
  #endif`;
  /* ---- naves posadas: metal, láminas térmicas y paneles, con la luz de ese mundo ---- */
  const naveV = /* glsl */`
  attribute vec3 aC; attribute vec4 aM; attribute vec2 aU; varying vec3 vC, vN, vP, vW; varying vec4 vA; varying vec2 vU; flat varying vec3 vCielo, vSolC; uniform vec4 uNav; uniform vec2 uNavG, uTan; uniform vec3 uF, uDx, uDy, uL, uS1, uS2;
  vec3 gira(vec3 v){ return vec3(uNavG.x*v.x + uNavG.y*v.y, uNavG.y*v.x - uNavG.x*v.y, v.z); }
  void main(){
    vC = aC; vA = aM; vU = aU; vP = position; vN = gira(normal); vW = gira(position) + vec3(uNav.xy, 0.); vCielo = vec3(0.); vSolC = vec3(1.);
    #ifdef SOMBRA
      gl_Position = vec4(planoS(vec2(dot(vW, uS1), dot(vW, uS2))), -dot(vW, uL)/1200., 1.);
    #else
      vec3 v = vW - vec3(0., 0., uMR.x); float w = dot(v, uF); gl_Position = vec4(dot(v, uDx)/uTan.x, dot(v, uDy)/uTan.y, (log2(max(w, .1)*10.)/log2(uMR.z*40.)*2. - 1.)*w, w);
      #ifdef AIRE
        vec3 A = vec3(0., 0., uAt0.x + .004), tr; vSolC = solEnAire(A.z, max(uL.z, -.05)); vec2 s = normalize(uL.xy + 1e-5); vec3 c = dispersar(A, vec3(0.,0.,1.), haciaTope(A.z, 1.), uL, 8, 1.6, tr); for (int i = 0; i < 2; i++){ vec2 l = vec2(-s.y, s.x); vec3 d = normalize(vec3(i == 0 ? s*.34 + l*.94 : -s*.77 - l*.64, .62)); c += dispersar(A, d, haciaTope(A.z, d.z), uL, 8, 1.6, tr); } vCielo = c/2.7;
      #endif
    #endif
  }`;
  const naveF = /* glsl */`
  varying vec3 vC, vN, vP, vW; varying vec4 vA; varying vec2 vU; flat varying vec3 vCielo, vSolC;
  #ifdef SOMBRA
    uniform vec3 uL; void main(){ if (int(vA.z + .5) == 3 && fract((vP.x + vP.y + vP.z)*9.) < .5) discard; gl_FragColor = vec4(dot(vW, uL), 2000., 0., 1.); }
  #else
  uniform vec3 uPolvo; uniform float uPolN;
  SUELO
  vec3 h33(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx)*p.zyx); }
  vec3 faceta(vec3 p){ vec3 c = floor(p), f = p - c, r = vec3(.5); float m = 9.; for (int k = 0; k < 27*uU; k++){ vec3 g = vec3(float(k%3) - 1., float(k/3%3) - 1., float(k/9) - 1.), q = h33(c + g), d = g + q - f; float s = dot(d, d); if (s < m) { m = s; r = h33(c + g + 17.3); } } return r - .5; }
  vec3 giraN(vec3 v){ return vec3(uNavG.x*v.x + uNavG.y*v.y, uNavG.y*v.x - uNavG.x*v.y, v.z); }
  vec3 brillo(vec3 N, vec3 W, vec3 L, vec3 dif, vec3 F0, float a){ float nl = max(dot(N, L), 0.); if (nl <= 0.) return vec3(0.); vec3 H = normalize(L + W); float nh = max(dot(N, H), 0.), nv = max(dot(N, W), .03), vh = max(dot(W, H), 0.), a2 = a*a, d = nh*nh*(a2 - 1.) + 1., k = a*.5; vec3 F = F0 + (1. - F0)*pow(1. - vh, 5.); return (dif*(1. - F) + F*min(a2/(d*d), 10.)/((nl*(1. - k) + k)*(nv*(1. - k) + k)*4.))*nl; }
  void main(){
    vec3 dv = vW - vec3(0., 0., uMR.x), W = normalize(-dv), Ng = normalize(vN); if (dot(Ng, W) < 0.) Ng = -Ng; vec3 N = Ng, c = vC, No = giraN(Ng); float met = vA.x, rug = vA.y; int tipo = int(vA.z + .5);
    c *= mix(1., .70, smoothstep(.40, .64, dot(c, vec3(.2126,.7152,.0722)))*(1. - met)); vec2 q = abs(No.z) > .72 ? vP.xy : abs(No.x) > abs(No.y) ? vP.yz : vP.xz; float fq = max(fwidth(q.x), fwidth(q.y));
    if (tipo == 0) { vec2 g = q/.36 + .21, k = .5 - abs(fract(g) - .5); float j = smoothstep(.0035 + fq*.8, .0015, min(k.x, k.y)*.36)*clamp(.007/max(fq, 1e-4), 0., 1.), man = gn(q*2.7)*.6 + gn(q*8.3 + 4.)*.4*smoothstep(.12, .03, fq); c *= (1. - .34*j)*(.93 + .13*h33(vec3(floor(g), floor(No.z*2.9 + 5.))).x + .13*man); rug = clamp(rug + .12*man, .05, 1.); }
    else if (tipo == 1 || tipo == 5) { float e = vA.w*(tipo == 1 ? 1.5 : 1.), w = length(fwidth(vP))*e; vec3 r = faceta(vP*e)*.62*smoothstep(1.6, .35, w) + faceta(vP*e*2.7 + 3.)*.34*smoothstep(.75, .15, w); N = normalize(Ng + giraN(r)*(tipo == 5 ? .34 : 1.)); if (dot(N, W) < .02) N = normalize(N + W*(.03 - dot(N, W))); c *= .84 + .32*(r.x + .5); rug = mix(rug, min(1., rug + .28), smoothstep(.2, 1.2, w)); }
    else if (tipo == 2) { vec2 g = vU/vA.w, w = fwidth(g), l = abs(fract(g) - .5), k = smoothstep(vec2(.5) - max(w*1.2, vec2(.035)), vec2(.5), l)*clamp(.06/max(w, vec2(.06)), 0., 1.); c = mix(c*(.86 + .28*h33(vec3(floor(g), 3.)).x*smoothstep(1., .2, max(w.x, w.y))), vec3(.30,.32,.36), max(k.x, k.y)*.5); }
    else if (tipo == 3) { vec3 g = vP/vA.w, w = fwidth(g), l = abs(fract(g) - .5)*2.; if (max(max(l.x, l.y), l.z) < .55 && max(w.x, max(w.y, w.z)) < .5) discard; }
    float polv = min(max(uPolN*clamp(.22 + .78*smoothstep(.15, .95, No.z) + .55*gn(q*1.9 + 7.), 0., 1.), (1. - smoothstep(.0, .55, vP.z))*.50*step(met, .95)), .8); c = mix(c, uCol*uPolvo*1.15, polv); met *= 1. - .8*polv; rug = mix(rug, .92, polv); vec3 dif = c*(1. - met), F0 = mix(vec3(.045), c, met)*(tipo == 2 ? .3 : 1.); float a = max(rug*rug, .006), r = length(vW.xy), nv = max(dot(N, W), 0.), ao = .50 + .50*smoothstep(0., 1.1, vP.z + .5*max(Ng.z, 0.));
    vec3 R = reflect(-W, N), F = F0 + (max(vec3(1. - rug), F0) - F0)*pow(1. - nv, 5.), col;
    if (uBru.w > 0.) { vec3 am = bruma(vec3(0.,0.,1.)); vec3 sue = uCol*am*1.5; col = dif*nublado(N, am, ao)*1.6 + F*mix(sue, bruma(vec3(R.xy, max(R.z, 0.))), smoothstep(-.12, .12, R.z)); }
    else {
      float tela = tipo == 6 ? .5*max(-dot(Ng, uL), 0.) : 0., st = uSolV > 0. && (tela > 0. || dot(Ng, uL) > 0.) && uL.z > -.02 ? sombra(vW.xy, vW.z + .04, r)*sombraRoca(vW + Ng*.03, .045, -1.) : 0.; vec3 sol = uLuz*vSolC*uSolV, cie = vCielo*uLuz*(.12 + .88*uSolV) + uAmb, sue = uCol*(sol*max(uL.z, 0.) + cie);
      col = sol*st*(brillo(N, W, uL, dif, F0, a) + dif*tela) + (dif*(cie*(.5 + .5*N.z) + sue*(.5 - .5*N.z)*1.2) + F*mix(sue, cie, smoothstep(-.12, .12, R.z)))*ao; col += (dif*(max(dot(N, uBriD), 0.)*.8 + .1) + F0*smoothstep(.6, .98, dot(R, uBriD))*2.)*uBriC*uBriI*ao;
      #ifdef TIERRA
        col *= vec3(.955, 1., 1.085);
      #endif
    }
    gl_FragColor = vec4(min(max(col, 0.), 40.), 1.)*uFade;
  }
  #endif`;
  /* el mismo azar que en la tarjeta gráfica, para que cada piedra caiga justo sobre su sombra de contacto */
  const hh = (x, y) => { let n = Math.imul(Math.imul(x, 1597334673) ^ Math.imul(y, 3812015801 | 0), 1597334673); n ^= n >>> 15; n = Math.imul(n, 2246822519 | 0); return (n ^ (n >>> 13)) >>> 0; }, h2 = (x, y) => { const n = hh(x, y); return [(n & 65535) / 65536, (n >>> 16) / 65536]; };
  const gn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, s = t => t * t * t * (t * (t * 6 - 15) + 10), u = s(f), v = s(g), d = (a, b) => { const h = h2(i + a, j + b); return (h[0] * 2 - 1) * (f - a) + (h[1] * 2 - 1) * (g - b); }, m = (a, b, t) => a + (b - a) * t; return 1.45 * m(m(d(0, 0), d(1, 0), u), m(d(0, 1), d(1, 1), u), v); };
  /* esferas de triángulos, con los vértices compartidos: fina, media y basta */
  const bolas = [7, 4, 1].map(k => { const p = new THREE.IcosahedronGeometry(1, k).attributes.position.array, m = new Map(), v = [], ix = []; for (let i = 0; i < p.length; i += 3) { const c = [0, 1, 2].map(j => Math.round(p[i + j] * 1e4)).join(); let n = m.get(c); if (n === undefined) { m.set(c, n = v.length / 3); v.push(p[i], p[i + 1], p[i + 2]); } ix.push(n); } return { v: new THREE.Float32BufferAttribute(v, 3), ix }; });

  const nulo = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); nulo.needsUpdate = true;

  class Paisaje {
    constructor(ren) {
      this.ren = ren; this.clave = ''; this.estado = 0; this.fade = 0; this.escena = new THREE.Scene(); this.camara = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.mats = new Map(); this.horizonte = null;
      const g = this.g = { uMR: v4(), uE1: { value: .02 }, uR: { value: 1e6 }, uTam: v2(1, 1), uU: { value: 1 }, uNav: v4(), uS0: v4(0, 0, 30, 0) };
      this.uH = Object.assign({ uSem: v2(), uMon: v4(), uMonR: v4(), uCra: v4(), uDun: v4(), uHie: v4(), uRoc: v4(), uOnd: v4(), uVen: v4(), uSitio: v4(), uAltK: v4(), uVet: v4(), uRug: { value: 0 }, uReal: { value: 0 }, uH0: { value: 0 }, uNr: v2(62, 7), uPlano: { value: 10 }, uAlt: { value: nulo } }, g);
      this.uM = Object.assign({ t: { value: null }, uPaso: { value: 0 }, uFil: { value: 1 } }, g);
      this.uV = Object.assign({ tH: { value: null }, tM: { value: null }, uMapa: { value: nulo }, uF: v3(), uDx: v3(), uDy: v3(), uTan: v2(), uL: v3(), uLuz: v3(), uRocC: v3(), uBriD: v3(), uBriC: v3(), uCol: v3(), uSitio: this.uH.uSitio, uBru: v4(), uPix: { value: .001 }, uFade: { value: 0 }, uLL: { value: .5 }, uAmb: { value: 0 }, uSolV: { value: 1 }, uAlb: { value: 1 }, uSat: { value: 1 }, uTono: { value: .2 }, uMicro: { value: .02 }, uBriI: { value: 0 }, uSolAn: { value: .0047 }, uConMapa: { value: 0 }, uRojoI: { value: 0 }, tS: { value: nulo }, uS1: v3(1), uS2: v3(0, 1), uHaySom: { value: 0 }, uCorte: v2(16, 11), uPolvo: v3(1, 1, 1), uVeA: v3(), uVeB: v3(), uNie: v2(1e9, 1), uLod: { value: 0 }, uMata: v4(), uHue: v4(), uNavG: v2(1, 0), uPolN: { value: 0 } }, g);
      this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.malla.frustumCulled = false; this.escena.add(this.malla); this.franja = 0; this.solS = new THREE.Vector3();
      this.escenaR = new THREE.Scene(); this.rocas = bolas.map(b => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', b.v); g.setIndex(b.ix); const m = new THREE.Mesh(g); m.frustumCulled = false; this.escenaR.add(m); return m; }); this.escenaN = new THREE.Scene(); this.nave = null; this.piezas = [];
    }
    /* programas: uno para hornear, uno para el horizonte y uno de dibujo por tipo de aire */
    programas(calidad) {
      const k = calidad > 1 ? 4 : 2; if (this.mH && this.sub === k) return; this.sub = k; const op = { depthTest: false, depthWrite: false, vertexShader: SS.GL.vertPantalla };
      this.mH = new THREE.ShaderMaterial(Object.assign({ defines: { SUB: k }, uniforms: this.uH, fragmentShader: comun + horno }, op)); this.mM = this.mM || new THREE.ShaderMaterial(Object.assign({ uniforms: this.uM, fragmentShader: comun + maximo }, op));
    }
    material(o, calidad) {
      const aire = o.aire && !o.def.nubosa, id = (aire ? o.def.id : '') + (calidad > 1 ? 34 : 22); if (this.mats.has(id)) return this.mats.get(id); const D = { PASOS: calidad > 1 ? 34 : 22 }, uni = Object.assign({}, this.uV, aire ? o.aire.U : {}, aire ? { uSolAng: this.uV.uSolAn } : {}), mez = { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }; if (aire) D.AIRE = 1; if (o.def.id === 'tierra') D.TIERRA = 1; const cab = comun.replace('#define PI 3.14159265359\n', '').replace('#define TAU 6.28318530718\n', '').replace(/#define sat1.*\n/, ''), pre = SS.GL.base + (aire ? SS.GL.atmosfera + SS.GL.atmosferaUso : '');
      const suelo = new THREE.ShaderMaterial(Object.assign({ defines: D, uniforms: uni, vertexShader: pre + verV, fragmentShader: pre + cab + verF, depthFunc: THREE.AlwaysDepth }, mez)), roca = new THREE.ShaderMaterial(Object.assign({ side: THREE.BackSide, defines: D, uniforms: uni,   /* norte, este y cénit forman una terna zurda: por eso la cara de fuera es la «trasera» */
        vertexShader: pre + cab + forma + rocaV, fragmentShader: pre + cab + forma + rocaF.replace('SUELO', verF.slice(0, verF.indexOf('void main(){')).replace('varying vec2 vP; flat varying vec3 vCielo, vSolC;', '')) }, mez));
      this.mS = this.mS || new THREE.ShaderMaterial({ defines: { SOMBRA: 1 }, uniforms: this.uV, vertexShader: SS.GL.base + cab + forma + rocaV, fragmentShader: SS.GL.base + rocaF, side: THREE.DoubleSide }); this.mN = this.mN || new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: SS.GL.vertPantalla, fragmentShader: 'void main(){ gl_FragColor = vec4(-1e5); }' });
      const nave = new THREE.ShaderMaterial(Object.assign({ side: THREE.DoubleSide, defines: D, uniforms: uni, vertexShader: pre + cab + naveV, fragmentShader: pre + cab + naveF.replace('SUELO', verF.slice(0, verF.indexOf('void main(){')).replace('varying vec2 vP; flat varying vec3 vCielo, vSolC;', '')) }, mez)); this.mNS = this.mNS || new THREE.ShaderMaterial({ defines: { SOMBRA: 1 }, uniforms: this.uV, vertexShader: SS.GL.base + cab + naveV, fragmentShader: SS.GL.base + naveF, side: THREE.DoubleSide });
      const m = { suelo, roca, nave, listo: false }; this.mats.set(id, m); return m;
    }
    /* compila por adelantado los programas comunes */
    preparar(calidad) { if (this.prep) return this.prep; this.programas(calidad); const M = SS.motor, q = new THREE.PlaneGeometry(2, 2), t = performance.now(); return this.prep = Promise.all([this.mH, this.mM].map(m => M.compilar(new THREE.Mesh(q, m), this.escena))).then(() => { this.tComp = performance.now() - t; }); }

    /* pide el material de un suelo y lo compila sin parar el dibujo; con «nave», también las piezas de metal */
    pedir(o, cal, nave) {
      const m = this.material(o, cal), n = nave ? 2 : 1; if (m.pedido >= n) return m; m.pedido = n; m.listo = false; const r = this.rocas[2].geometry, L = [[this.malla.geometry, m.suelo], [r, m.roca], [r, this.mS]];
      if (nave) { if (!this.geoN) { const t = new SS.Taller(); t.caja([0, 0, 0], [1, 1, 1], SS.matNave.gris); this.geoN = t.geometria(); } L.push([this.geoN, m.nave], [this.geoN, this.mNS]); }
      m.fin = Promise.all(L.map(([g, x]) => SS.motor.compilar(new THREE.Mesh(g, x), this.escena))).then(() => { if (m.pedido === n) m.listo = true; }); return m;
    }
    /* deja preparados los suelos más visitados mientras se mira otra cosa */
    async adelantar(cal, ids) { await this.preparar(cal); for (const id of ids) { const o = SS.motor.dib.get(id); if (o) await this.pedir(o, cal, true).fin; } }

    /* lista de piedras alrededor del observador, repartidas en tres niveles de detalle */
    piedras(q, cal) {
      const L = [[], [], []], x0 = this.uH.uSem.value.x, y0 = this.uH.uSem.value.y, N = cal > 1 ? [62, 7] : cal ? [44, 6] : [30, 4], nv = this.g.uNav.value, nd = Math.hypot(nv.x, nv.y) || 1, ex = nv.x / nd, ey = nv.y / nd, paso = (x, y) => { const a = x * ex + y * ey; return a > 0 && a < nd + nv.z && Math.abs(x * ey - y * ex) < nv.z * 1.25 * a / nd + .9; }; this.uH.uNr.value.set(...N); let s = q.roc[1] * 3.6, d = q.roc[0];
      for (let i = 0; i < 5; i++) {
        const of = i * 53.7, n = N[0] - N[1] * i, cx = Math.floor((x0 + of) / s), cy = Math.floor((y0 + of) / s), lim = n * s;
        for (let a = -n - 1; a <= n + 1; a++) for (let b = -n - 1; b <= n + 1; b++) {
          const x = cx + a, y = cy + b, j = h2(x + 917, y + 4111); if (j[0] > Math.min(d * 1.45, .92)) continue; const h = h2(x, y), px = (x + .5 + (h[0] - .5) * .44) * s - of - x0, py = (y + .5 + (h[1] - .5) * .44) * s - of - y0, r = Math.hypot(px, py); if (r > lim || r < s * .3 || nv.w && (Math.hypot(px - nv.x, py - nv.y) < nv.z * 1.12 || s > 1 && paso(px, py))) continue;
          if (j[0] > Math.min(d * (.55 + .9 * SS.suave(-.4, .5, gn((px + x0) / (s * 6) + i * 3.7, (py + y0) / (s * 6) + i * 3.7))), .92)) continue; const R = .285 * (.3 + .7 * j[1] * j[1]) * s * SS.suave(s * .3, s * .62, r) * SS.suave(lim, lim * .72, r), an = R / r; if (an < .0011) continue; const g = h[0] * 2 * Math.PI;
          L[an > .045 ? 0 : an > .010 ? 1 : 2].push(px, py, R, hh(x, y) % 977, Math.cos(g), Math.sin(g), 1 / (1 + .55 * h[1]), q.roc[3] * (.8 + .45 * j[1]));
        }
        s *= .46; d *= 1.34;
      }
      this.rocas.forEach((m, k) => { const l = L[k], n = l.length / 8, b = new THREE.InstancedInterleavedBuffer(new Float32Array(n ? l : 8), 8), g = m.geometry; g.dispose(); g.setAttribute('aI', new THREE.InterleavedBufferAttribute(b, 4, 0)); g.setAttribute('aJ', new THREE.InterleavedBufferAttribute(b, 4, 4)); g.instanceCount = n; m.visible = n > 0; }); this.nRocas = L.map(l => l.length / 8);
    }
    /* profundidad de las piedras vistas desde el Sol */
    sombras(cal) {
      const l = this.uV.uL.value, ren = this.ren; this.uV.uHaySom.value = l.z > -.01 && cal > 0 ? 1 : 0; if (!this.uV.uHaySom.value || this.solS.distanceToSquared(l) < 1e-7) return; this.solS.copy(l); const T = cal > 1 ? 2048 : 1024; if (!this.rtS || this.rtS.width !== T) { if (this.rtS) this.rtS.dispose(); this.rtS = new THREE.WebGLRenderTarget(T, T, { format: THREE.RGFormat, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false }); }
      const a = Math.abs(l.z) > .999 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(l.y, -l.x, 0).normalize(); this.uV.uS1.value.copy(a); this.uV.uS2.value.crossVectors(a, l); { const n = this.nave && this.nave.malla ? this.g.uNav.value : null, p = n && new THREE.Vector3(n.x * .85, n.y * .85, 1), s = this.g.uS0.value; if (n) s.set(p.dot(this.uV.uS1.value), p.dot(this.uV.uS2.value), 9, Math.min(9.5, this.nave.R * 1.1 + .6)); else s.set(0, 0, 30, 0); } this.uV.tS.value = this.rtS.texture; SS.pase(ren, this.mN, this.rtS); ren.clearDepth(); this.escenaR.overrideMaterial = this.mS; ren.render(this.escenaR, this.camara); this.escenaR.overrideMaterial = null; if (this.nave && this.nave.malla) { this.escenaN.overrideMaterial = this.mNS; ren.render(this.escenaN, this.camara); this.escenaN.overrideMaterial = null; } ren.setRenderTarget(null);
    }

    /* elige las reglas y la tabla para un lugar */
    abrir(ob, o, c, calidad) {
      const R = c.radio * 1000, k = Math.min(1, R / 1.6e6), q = this.reglas(o, c, ob), g = this.g, H = this.uH, U = this.uV, esc = Math.max(k, .06), cols = calidad > 1 ? 4096 : calidad ? 3072 : 2048, fil = calidad > 1 ? 1536 : calidad ? 1024 : 768;
      if (ob.nave && ob.nave.pocas) q.roc = [q.roc[0] * ob.nave.pocas, ...q.roc.slice(1)];
      const ojo = ob.ojo || q.ojo, r1 = ojo * 26, rmax = Math.min(95000, R * .42), vn = .62; g.uMR.value.set(ojo, r1, Math.max(rmax, r1 * 8), vn); g.uE1.value = Math.atan(ojo / r1); g.uR.value = R; g.uTam.value.set(cols, fil); const n = Math.abs(Math.sin(ob.lat * 12.9898 + ob.lon * 78.233) * 43758.5453) % 1;
      H.uSem.value.set(n * 5200 - 2600, ((n * 977) % 1) * 5200 - 2600); const s = REGLAS[c.id] ? Math.max(k, .5) : esc; H.uMon.value.set(q.mon[0] * s, q.mon[1] * s, q.mon[2] * s, q.mon[3] * s); H.uMonR.value.set(1500 * s, 15000 * s, Math.max(s, .15), 0); H.uCra.value.set(...q.cra, 0); H.uDun.value.set(...q.dun); H.uHie.value.set(...q.hie); H.uRoc.value.set(...q.roc); H.uOnd.value.set(q.ond[0], q.ond[1], 0, 0); H.uRug.value = q.rug;
      const la = ob.lat * G, lo = ob.lon * G; H.uSitio.value.set(ob.lon / 360 + .5, .5 - ob.lat / 180, 1 / (2 * Math.PI * R * Math.max(Math.cos(la), .02)), 1 / (Math.PI * R)); void lo;
      const alt = o.alt && o.u.uAltK && !o.u.uAltK.value.w && o.alt.nivel >= 0; H.uReal.value = alt ? (ob.nave ? 1 : q.real) : 0; if (alt) { H.uAlt.value = o.u.uAlt.value; H.uAltK.value.copy(o.u.uAltK.value); H.uH0.value = SS.vistas.altura(c.id, ob.lat, ob.lon) * 1000; }
      /* ventana despejada hacia lo que se ha venido a mirar */
      const w = this.haciaVista(ob); H.uVen.value.set(w[0], w[1], w[2], ob.nave || ob.ysi ? 1.2 : q.real >= 1 ? .6 : .15); H.uVet.value.set(...q.vet); U.uVeA.value.set(...q.vA); U.uVeB.value.set(...q.vB); U.uMata.value.set(...q.mata); U.uNie.value.set(q.nie > 1e8 ? 1e9 : (c.id === 'tierra' ? H.uH0.value : 0) - q.nie, c.id === 'tierra' ? 500 : 350); U.uLod.value = Math.max(0, Math.log2((o.u.uAncho && o.u.uAncho.value || 8192) / 1500)); U.uRocC.value.set(...q.rc); U.uTono.value = q.ton; U.uMicro.value = q.rug * .62; U.uBru.value.set(...(c.nubosa && q.bru || [0, 0, 0, 0]));
      const cl = this.cla = q.cla || 1, col = (q.col || this.colorDe(o, c, ob)).map((x, i) => x * cl * (q.tin ? q.tin[i] : 1)); U.uCol.value.set(...col); this.lumG = col[0] * .2126 + col[1] * .7152 + col[2] * .0722; U.uCorte.value.set(...(q.roc[2] > .5 ? [3.1, 12] : [15, 11])); U.uPolvo.value.set(...(q.pol || [1, 1, 1])); this.ponerNave(ob); this.piedras(q, calidad); this.solS.set(9, 9, 9); U.uConMapa.value = o.mapa || c.id === 'tierra' ? 1 : 0; this.crearTablas(cols, fil); this.estado = 1; this.franja = 0; this.fade = 0; this.id = c.id;
    }
    /* coloca la nave de este lugar, si la hay, y la monta con las piezas que tenía en la fecha del reloj */
    ponerNave(ob) {
      const n = ob.nave, v = this.g.uNav.value; this.quitarNave(); if (!n) { v.set(0, 0, 0, 0); this.uV.uHue.value.set(0, 0, 0, 0); return; } const a = n.az * G, g = n.giro * G; v.set(n.dist * Math.cos(a) - (n.lado || 0) * Math.sin(a), n.dist * Math.sin(a) + (n.lado || 0) * Math.cos(a), n.r, 1); this.uV.uNavG.value.set(Math.cos(g), Math.sin(g)); this.uV.uHue.value.set(...(n.huella || [0, 0]).slice(0, 2), 0, (n.huella || [])[2] || 60); this.uV.uPolN.value = { marte: .42, luna: .10, venus: .05, titan: .08 }[ob.lugar] || .1; this.nave = { def: n, que: null, malla: null }; this.montarNave(); this.uH.uPlano.value = Math.max(n.r, this.nave.R || 0) + 1;
    }
    montarNave() {
      const N = this.nave, q = N.def.que ? N.def.que(SS.tiempo.d) : 'x'; if (q === N.que) return; N.que = q; this.uV.uHue.value.z = /nada|llegada/.test(q) ? 0 : N.def.pis || 0; if (N.malla) { this.escenaN.remove(N.malla); N.malla.geometry.dispose(); N.malla = null; } this.solS.set(9, 9, 9); this.piezas = N.def.partes ? N.def.partes(q) : []; if (q === 'nada') return;
      const t = new SS.Taller(); N.def.haz(t, q); N.R = t.R; N.malla = new THREE.Mesh(t.geometria()); N.malla.frustumCulled = false; this.escenaN.add(N.malla);
    }
    quitarNave() { if (this.nave && this.nave.malla) { this.escenaN.remove(this.nave.malla); this.nave.malla.geometry.dispose(); } this.nave = null; this.piezas = []; }
    /* posición en el espacio (km) de un punto de la nave */
    dondePieza(p) { const g = this.uV.uNavG.value, n = this.g.uNav.value, B = this.B, x = g.x * p[0] + g.y * p[1] + n.x, y = g.y * p[0] - g.x * p[1] + n.y, z = p[2] - this.g.uMR.value.x; return V.sum(SS.Cam.cam.pos, [0, 1, 2].map(k => (B.x[k] * x + B.y[k] * y + B.z[k] * z) * .001)); }
    /* reglas del mundo; en la Tierra dependen del lugar: hielo, desierto o campo con matorral */
    reglas(o, c, ob) {
      const q = Object.assign({}, BASE, REGLAS[c.id] || {}); if (c.id !== 'tierra') return q; const k = this.colorDe(o, c, ob), l = k[0] * .2126 + k[1] * .7152 + k[2] * .0722, s = k[0] / Math.max(k[1], .001), a = Math.abs(ob.lat);
      q.nie = a < 25 ? 5000 : SS.mez(5000, 300, SS.lim((a - 25) / 42, 0, 1)); if (l > .34 && s < 1.12) return Object.assign(q, { roc: [0, 1, 0, 1], mon: [60, 0, 0, 20000], dun: [.5, 26, .07, 1.5], rug: .03, ton: .06, vet: [0, 0, 0, 0], nie: 1e9 });
      const v = SS.suave(1.36, .92, s); q.mata = [.050, .066, .024, .85 * v]; q.vet = [0, 0, 0, .25 + .65 * v]; q.roc = [.12 + .16 * v, .62, .3, .62 + .25 * v]; return q;
    }
    /* la cámara abre o cierra el diafragma según la luz del suelo que se pisa */
    ajuste(h, e, sigue) { const x = this.nave && this.nave.def.luz || 1; if (!this.activo || h <= -.02 || this.uV.uBru.value.w > 0) return SS.mez(1, x, this.fade); const hay = this.lumG * e * (.16 + .84 * h), q = (this.id === 'marte' ? .185 : .20) * (.38 + .62 * SS.suave(0, .5, h)); return SS.mez(1, SS.lim(q / Math.max(hay, 1e-4), .7, sigue && sigue !== 'sol' ? 1.6 : 2.8), SS.suave(-.02, .10, h) * this.fade) * SS.mez(1, x, this.fade); }
    /* cambia el aire limpio de Marte por el de un día corriente mientras se está de pie en él */
    polvo(o) {
      if (o && !(o.aire && SS.AIRE[o.def.atm + '_suelo'])) o = null; if (this.conPolvo === o) return; const K = ['uTrans', 'uMulti', 'uBM', 'uBA', 'uAt1'], a = this.conPolvo; if (a) for (const k of K) a.aire.U[k].value = this.limpio[k]; this.conPolvo = o; if (!o) return;
      const U = o.aire.U, t = SS.Atm.tablas(this.ren, o.def.atm + '_suelo', U.uAt0.value.x).U; this.limpio = {}; for (const k of K) { this.limpio[k] = U[k].value; U[k].value = t[k].value; }
    }
    haciaVista(ob) {
      const B = ob.base(); if (!ob.sigue || ob.ysi) return [(ob.az || 0), .75, Math.tan((ob.nave || ob.ysi ? 50 : 3.2) * G)]; const p = V.uni(V.res(SS.posDe(ob.sigue), ob.pos())), h = Math.asin(V.dot(p, B.z)), az = Math.atan2(V.dot(p, B.y), V.dot(p, B.x)), R = SS.radioDe(ob.sigue) / V.mod(V.res(SS.posDe(ob.sigue), ob.pos()));
      return [az, Math.max(.42, R * 1.5), Math.tan(Math.max(.4 * G, Math.min(4 * G, (h - R) * (ob.sigue === 'sol' ? .18 : .55))))];
    }
    /* color medio del lugar, leído del mapa */
    colorDe(o, c, ob) {
      const u = o.u, t = c.id === 'tierra' ? u.uMesA.value : u.uMapa && u.uMapa.value, al = u.uAlb.value; if (!t) return (u.uC1 ? u.uC1.value.toArray() : [.4, .4, .4]).map(x => x * (u.uC1 ? 1 : al)); const ren = this.ren;
      this.rtC = this.rtC || new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.mC = this.mC || new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, p: v2(), l: { value: 0 } }, vertexShader: SS.GL.vertPantalla, fragmentShader: 'uniform sampler2D t; uniform vec2 p; uniform float l; void main(){ gl_FragColor = vec4(sqrt(textureLod(t, p, l).rgb), 1.); }' });
      this.mC.uniforms.t.value = t; this.mC.uniforms.p.value.set(((ob.lon / 360 + .5) % 1 + 1) % 1, .5 - ob.lat / 180); this.mC.uniforms.l.value = Math.max(0, Math.log2(((t.image && t.image.width) || 4096) / 720)); const b = new Uint8Array(4); SS.pase(ren, this.mC, this.rtC); ren.readRenderTargetPixels(this.rtC, 0, 0, 1, 1, b); ren.setRenderTarget(null);
      let q = [0, 1, 2].map(k => (b[k] / 255) ** 2 * al); const l = q[0] * .2126 + q[1] * .7152 + q[2] * .0722, s = u.uSat.value; q = q.map(x => Math.max(.004, l + (x - l) * s)); if (c.id === 'tierra') { const m = Math.max(...q), k = m > .3 ? 1 : Math.max(1, .10 / Math.max(l, .02)); q = q.map(x => x * k); } return q;
    }
    crearTablas(w, h) {
      if (this.tH && this.tH.width === w && this.tH.height === h) return; this.soltar(); const op = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, generateMipmaps: false };
      this.tH = new THREE.WebGLRenderTarget(w, h, Object.assign({ format: THREE.RGBAFormat }, op)); this.tM = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, Object.assign({ format: THREE.RedFormat }, op)));
    }
    soltar() { if (this.tH) { this.tH.dispose(); this.tM.forEach(t => t.dispose()); this.tH = this.tM = null; } this.estado = 0; this.clave = ''; }

    /* hornea por franjas, para no parar el dibujo; empieza por donde se está mirando */
    hornear(ctx) {
      const ren = this.ren, t = this.tH, n = ctx.calidad > 1 ? 12 : 24, w = t.width / n; if (this.franja === 0) { const B = SS.Cam.cam.obs.base(), f = ctx.frente; this.ini = Math.round(((Math.atan2(V.dot(f, B.y), V.dot(f, B.x)) / (2 * Math.PI) + 1) % 1) * n); }
      const j = this.franja, i = ((this.ini + (j % 2 ? (j + 1) / 2 : -j / 2)) % n + n) % n; t.scissorTest = true; t.scissor.set(Math.floor(i * w), 0, Math.ceil(w) + 1, t.height); SS.pase(ren, this.mH, t); t.scissorTest = false; if (++this.franja < n) return;
      const U = this.uM; U.uFil.value = t.height; let a = this.tM[0], b = this.tM[1]; U.t.value = t.texture; U.uPaso.value = 0; SS.pase(ren, this.mM, a); for (let p = 1; p < t.height; p *= 2) { U.t.value = a.texture; U.uPaso.value = p; SS.pase(ren, this.mM, b); [a, b] = [b, a]; } this.max = a; this.leerHorizonte(); this.estado = 2;
    }
    /* perfil del horizonte, para saber qué astros tapa */
    leerHorizonte() {
      const N = 1024, ren = this.ren; this.rtL = this.rtL || new THREE.WebGLRenderTarget(N, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.mL = this.mL || new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, y: { value: 1 } }, vertexShader: SS.GL.vertPantalla, fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform float y; void main(){ float v = clamp((textureLod(t, vec2(vUv.x, y), 0.).r + .25)/1., 0., .9999)*255.; gl_FragColor = vec4(floor(v)/255., fract(v), 0., 1.); }' });
      this.mL.uniforms.t.value = this.max.texture; this.mL.uniforms.y.value = 1 - .5 / this.tH.height; const b = new Uint8Array(N * 4); SS.pase(ren, this.mL, this.rtL); ren.readRenderTargetPixels(this.rtL, 0, 0, N, 1, b); ren.setRenderTarget(null); this.horizonte = new Float32Array(N); for (let i = 0; i < N; i++) this.horizonte[i] = (b[i * 4] + b[i * 4 + 1] / 255) / 255 - .25;
    }
    /* pendiente del horizonte (tangente) en un acimut */
    perfil(az) { const h = this.horizonte; if (!h) return 0; let x = az / (2 * Math.PI); x = (x - Math.floor(x)) * h.length - .5; const i = Math.floor(x), f = x - i, n = h.length; return h[(i + n) % n] * (1 - f) + h[(i + 1) % n] * f; }
    get activo() { return this.estado === 2 && this.fade > 0; }
    /* altura (rad) de una dirección sobre el horizonte del terreno */
    sobre(u) { const B = this.B; if (!B) return 1; const x = V.dot(u, B.x), y = V.dot(u, B.y), z = V.dot(u, B.z); return Math.asin(SS.lim(z, -1, 1)) - Math.atan(this.perfil(Math.atan2(y, x))); }

    actualizar(ctx) {
      const C = SS.Cam.cam, ob = C.obs, M = SS.motor, c = ob && ob.suelo && SS.opc.paisaje !== false ? SS.cuerpos.get(ob.lugar) : null, o = c && M.dib.get(c.id), hay = !!c && !c.gas && !c.forma && !c.lobulos; this.falta = hay;   // «falta»: debería verse un suelo que aún no está listo
      if (!o || !hay || !o.listo) { this.fade = 0; this.clave = ''; this.estado = 0; this.polvo(null); if (this.nave) this.quitarNave(); return; } this.preparar(ctx.calidad); this.polvo(o);
      const cl = [c.id, ob.lat.toFixed(4), ob.lon.toFixed(4), ob.sigue || (ob.az || 0).toFixed(2), ob.nave ? ob.nave.k : '', ctx.calidad].join('|'); const m = this.pedir(o, ctx.calidad, ob.nave);
      if (!this.hecho) { if (!this.esperando) { this.esperando = true; this.prep.then(() => { this.hecho = true; }); } return; }
      const mapas = (!o.alt || o.alt.nivel >= 0) && (!o.mapa || o.mapa.nivel >= 0); if (this.clave !== cl) { if (!mapas) return; this.clave = cl; this.programas(ctx.calidad); this.abrir(ob, o, c, ctx.calidad); }
      const B = this.B = ob.base(), U = this.uV; if (this.estado === 1) { this.hornear(ctx); return; } if (!m.listo) return; this.malla.material = m.suelo; for (const r of this.rocas) r.material = m.roca; if (this.nave) { this.montarNave(); if (this.nave.malla) this.nave.malla.material = m.nave; } this.falta = false; this.fade = M.espera ? 1 : Math.min(1, this.fade + ctx.dt * 2.6);
      const loc = (v, t) => t.value.set(V.dot(v, B.x), V.dot(v, B.y), V.dot(v, B.z)), po = SS.posDe(c.id), L = V.uni(V.esc(C.pos, -1)); loc(ctx.frente, U.uF); loc(ctx.derecha, U.uDx); loc(ctx.arriba, U.uDy); loc(L, U.uL); U.uTan.value.set(ctx.tan * ctx.cw / ctx.ch, ctx.tan); U.uPix.value = ctx.pix; U.tH.value = this.tH.texture; U.tM.value = this.max.texture;
      const u = o.u; U.uLuz.value.copy(u.uLuz.value); U.uAmb.value = u.uAmb.value * 1.6; U.uLL.value = o.aire ? u.uLL.value * .4 : u.uLL.value; U.uAlb.value = u.uAlb.value * this.cla; U.uSat.value = u.uSat.value; U.uMapa.value = c.id === 'tierra' ? u.uMesA.value || nulo : (u.uMapa && u.uMapa.value) || nulo; U.uSolAn.value = 695700 / V.mod(po); U.uRojoI.value = 0;
      let sv = SS.solVisibleDesde(C.pos, c.id); { const e = this.sobre(L), a = U.uSolAn.value; this.solTapado = SS.suave(-a, a, e); } U.uSolV.value = sv; U.uBriI.value = 0; const pl = c.padre && c.padre !== 'sol' ? c.padre : null, yl = c.id === 'tierra' && SS.YSi && SS.YSi.luz && SS.YSi.luz(ctx.solAlt); if (yl) { loc(yl.u, U.uBriD); U.uBriI.value = yl.i * u.uLuz.value.x; U.uBriC.value.set(1, .94, .85); } if (pl) { const p = SS.cuerpos.get(pl), rr = V.res(SS.posDe(pl), po), d = V.mod(rr), un = V.esc(rr, 1 / d), fz = (1 - V.dot(un, V.uni(V.esc(SS.posDe(pl), -1)))) / 2; loc(un, U.uBriD); U.uBriI.value = p.alb * .67 * (p.r[0] / d) ** 2 * fz * fz * 1.2 * u.uLuz.value.x; U.uBriC.value.set(...(c.padre === 'tierra' ? [.75, .88, 1] : [1, .93, .82])); }
      if (c.id === 'luna' && sv < 1) U.uRojoI.value = .016 * (1 - sv); U.uFade.value = this.fade * this.fade * (3 - 2 * this.fade); this.sombras(ctx.calidad);
    }
    dibujar() { if (!this.activo) return; this.ren.clearDepth(); this.ren.render(this.escena, this.camara); this.ren.render(this.escenaR, this.camara); if (this.nave && this.nave.malla) this.ren.render(this.escenaN, this.camara); }
  }
  SS.Paisaje = Paisaje; SS.Paisaje.REGLAS = REGLAS;
})(SS);
