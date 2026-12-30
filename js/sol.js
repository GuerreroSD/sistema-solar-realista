/* =====================================================================
   SOL Y ESTRELLAS CERCANAS — superficie animada, corona y resplandor
   ---------------------------------------------------------------------
   El número de manchas sigue el ciclo solar de unos 11 años (máximos
   observados: 2001,9 · 2014,3 · 2024,8). Los filtros imitan cómo ven el
   Sol los telescopios; en luz visible su color real es blanco.
   ===================================================================== */
(function (SS) {
  'use strict';
  const V = SS.V3;
  /* color de un cuerpo negro: ley de Planck × funciones de color CIE 1931 (ajuste de Wyman et al.) */
  const memo = new Map();
  SS.colorTemp = T => {
    T = Math.max(1000, Math.min(40000, Math.round(T / 50) * 50)); if (memo.has(T)) return memo.get(T);
    const g = (x, m, a, b) => { const t = (x - m) / (x < m ? a : b); return Math.exp(-.5 * t * t); }; let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 780; l += 5) { const B = 1 / (l ** 5 * (Math.exp(1.4388e7 / (l * T)) - 1)); X += B * (1.056 * g(l, 599.8, 37.9, 31) + .362 * g(l, 442, 16, 26.7) - .065 * g(l, 501.1, 20.4, 26.2)); Y += B * (.821 * g(l, 568.8, 46.9, 40.5) + .286 * g(l, 530.9, 16.3, 31.1)); Z += B * (1.217 * g(l, 437, 11.8, 36) + .681 * g(l, 459, 26, 13.8)); }
    let c = [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .2040 * Y + 1.0570 * Z].map(x => Math.max(0, x)); const m = Math.max(...c); c = c.map(x => x / m); memo.set(T, c); return c;
  };
  /* actividad solar 0..1 según la fecha (años decimales) */
  SS.actividadSolar = a => { const mx = [1957.9, 1968.9, 1979.9, 1989.9, 2001.9, 2014.3, 2024.8, 2035.8]; let i = 0; while (i < mx.length - 1 && a > mx[i + 1]) i++; const p0 = mx[i], p1 = mx[i + 1] || p0 + 11; const f = (((a - p0) / (p1 - p0)) % 1 + 1) % 1; return .5 + .5 * Math.cos(f * Math.PI * 2); };

  const frag = SS.GL.base + /* glsl */`
  #include <logdepthbuf_pars_fragment>
  varying vec3 vRel; uniform vec3 uRad, uCam, uColor; uniform float uPix, uSeg, uBrillo, uAct, uGran, uVida;
  #ifdef CORTE
  ${SS.GL.interior}
  #endif
  float celdas(vec3 p, out float id){ p -= .5; vec3 i = floor(p), f = p - i; float a = 9., b = 9.; id = 0.; for (int k = 0; k < 8; k++) { vec3 g = vec3(k&1, (k>>1)&1, (k>>2)&1), h = azar3(i+g), r = g + (h-.5)*.74 - f; float d = dot(r,r); if (d < a) { b = a; a = d; id = h.x; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }
  /* regiones activas: parejas de manchas que nacen y mueren en semanas, en dos franjas de latitud.
     x penumbra · y umbra · z fáculas · w polaridad (contraria en cada hemisferio: ley de Hale) */
  vec4 regiones(vec3 q, out float fil){
    vec4 o = vec4(0.); fil = .5; vec3 i = floor(q*4. - .5); float nf = ruido(q*62.+4.), ng = ruido(q*13.+9.), np = ruido(q*105.+2.);
    for (int k = 0; k < 8; k++) {
      vec3 g = i + vec3(k&1, (k>>1)&1, (k>>2)&1); float f = uVida + azar3(g+71.3).z*9., e = floor(f), ph = f - e, v = smoothstep(0.,.22,ph)*smoothstep(1.,.5,ph);
      vec3 h = azar3(g + e*1.37 + 17.1), c = (g + .5 + (h-.5)*.8)/4.; float rc = length(c); if (abs(rc-1.) > .125) continue; c /= rc;
      float la = abs(degrees(asin(clamp(c.z,-1.,1.)))), w = smoothstep(4.,9.,la)*smoothstep(34.,22.,la); vec3 h2 = azar3(g*1.9 + e*2.3 + 3.7); if (h2.x > w*mix(.012,.34,uAct)) continue;
      float s = sign(c.z), tam = mix(.25,1.,h2.y*h2.y*h2.y)*v; vec3 E = normalize(vec3(-c.y,c.x,0.)), d = q - c; float x = dot(d,E), y = dot(d,cross(c,E)) + s*.17*x;   // inclinadas: ley de Joy
      float L = .020+.060*tam, a = (.0085+.029*tam)*step(.03,v), b = a*(.42+.35*h2.z); vec2 d1 = vec2(x-L,y), d2 = vec2(x+L,y)*vec2(.78,1.15); float r1 = length(d1)*(1.+.20*nf), r2 = length(d2)*(1.+.40*nf);
      float pe = max(smoothstep(a*1.05,a*.92,r1), smoothstep(b*1.08,b*.88,r2)), um = max(smoothstep(a*.50,a*.37,r1*(1.+.16*np)), smoothstep(b*.52,b*.33,r2*(1.+.26*np))), el = exp(-(x*x/(L*L*2.4)+y*y/(L*L*.40)));
      um = max(um, smoothstep(.30,.42,(np*.65+nf*.45)*el)*step(.2,tam)); float fa = smoothstep(.20,.80, exp(-(x*x/(L*L*6.)+y*y/(L*L*2.6)))*(1.+.60*ng+.40*nf))*smoothstep(0.,.3,v);
      if (pe > o.x) { vec2 m = r1/a < r2/b ? d1 : d2; fil = .5+.5*sin(atan(m.y,m.x)*34.+nf*5.); } if (fa > o.z) { o.z = fa; o.w = s*clamp(x/(L*.35),-1.,1.); } o.x = max(o.x,pe); o.y = max(o.y,um);
    } return o; }
  #if FILTRO == 1 || FILTRO == 2 || FILTRO == 3
  /* filamentos: nubes alargadas de gas más frío, sostenidas sobre la superficie ; a contraluz del disco se ven oscuras */
  float filamentos(vec3 q){
    float o = 0., nb = ruido(q*74.); vec3 i = floor(q*2.3 - .5);
    for (int k = 0; k < 8; k++) {
      vec3 g = i + vec3(k&1, (k>>1)&1, (k>>2)&1); float f = uVida*.7 + azar3(g+31.3).x*5., e = floor(f), v = smoothstep(0.,.15,f-e)*smoothstep(1.,.85,f-e); vec3 h = azar3(g*3.1 + e*1.7 + 211.3); if (h.z > .30+.45*uAct) continue; vec3 c = (g + .5 + (h-.5)*.7)/2.3; float rc = length(c); if (abs(rc-1.) > .22) continue; c /= rc; if (abs(c.z) > .92) continue;
      vec3 h2 = azar3(g*2.3 + e*2.9 + 97.7), E = normalize(vec3(-c.y,c.x,1e-4)), d = q - c; float a = (h2.x-.5)*1.5 - sign(c.z)*.45, x0 = dot(d,E), y0 = dot(d,cross(c,E)), x = x0*cos(a) + y0*sin(a), y = y0*cos(a) - x0*sin(a), L = mix(.05,.23,h2.y*h2.y); if (abs(x) > L || abs(y) > L) continue;
      y += L*(.26*sin(x/L*1.6 + h2.z*6.) + .07*sin(x/L*5.1 + h2.x*9.)); float w = .0068*(1. + .7*ruido(vec3(x/L*3.5, h2.y*20., 1.)) + .55*nb); o = max(o, smoothstep(w*1.6, w*.55, abs(y))*smoothstep(L, L*.82, abs(x))*v*(.8+.2*nb));
    } return o; }
  #endif
  #if FILTRO == 2 || FILTRO == 3
  /* arcos de gas sobre las regiones activas: siguen las líneas del campo magnético, que salen de una mancha y entran en su pareja.
     x hebras · y resplandor */
  vec2 arcos(vec3 q){
    vec2 o = vec2(0.); vec3 i = floor(q*4. - .5);
    for (int k = 0; k < 8; k++) {
      vec3 g = i + vec3(k&1, (k>>1)&1, (k>>2)&1); float f = uVida + azar3(g+71.3).z*9., e = floor(f), ph = f - e, v = smoothstep(0.,.22,ph)*smoothstep(1.,.5,ph);
      vec3 h = azar3(g + e*1.37 + 17.1), c = (g + .5 + (h-.5)*.8)/4.; float rc = length(c); if (abs(rc-1.) > .125) continue; c /= rc;
      float la = abs(degrees(asin(clamp(c.z,-1.,1.)))), w = smoothstep(4.,9.,la)*smoothstep(42.,24.,la); vec3 h2 = azar3(g*1.9 + e*2.3 + 3.7); if (h2.x > w*mix(.05,.62,uAct)) continue;
      float s = sign(c.z), tam = mix(.35,1.,h2.y*h2.y)*v; vec3 E = normalize(vec3(-c.y,c.x,0.)), d = q - c; float x = dot(d,E), y = dot(d,cross(c,E)) + s*.17*x, L = .030+.050*tam, R2 = (x*x+y*y)/(L*L); if (R2 > 26. || v < .03) continue;
      x += L*.22*ruido(q*13.+h2*9.); y += L*.22*ruido(q*13.+h2.zxy*9.); float si = atan(2.*L*y, x*x+y*y-L*L), ta = .5*log(((x+L)*(x+L)+y*y+1e-7)/((x-L)*(x-L)+y*y+1e-7)), a = abs(si);
      float n1 = ruido(vec3(si*6.+h2.x*61., ta*.30, uSeg*.012)), n2 = ruido(vec3(si*17.+h2.y*47., ta*.45, uSeg*.02)), n3 = ruido(vec3(si*41.+h2.z*31., ta*.6, uSeg*.03)), tr = smoothstep(-.25,.45, ruido(vec3(si*3.7+h2.y*13., ta*.9, h2.z*50.+uSeg*.01))), b = (pow(1.-abs(n1),5.)*.45 + pow(1.-abs(n2),4.)*.50 + pow(1.-abs(n3),3.)*.22)*tr*(.5+.5*smoothstep(3.,.2,abs(ta)));
      float ex = exp(-R2*.20)*smoothstep(.10,.70,a), nuc = exp(-R2*.55); o.x += b*ex*(.35+.65*tam); o.y += (nuc*(.75+.5*n2) + exp(-R2*.14)*.34)*(.35+.65*tam);
    } return o; }
  #endif
  void main(){
    #include <logdepthbuf_fragment>
    float dist = length(vRel); vec3 V = vRel/dist, N = normalize(uCam + vRel); float mu = max(dot(N,-V), 0.), pr = dist*uPix/uRad.x, t = uSeg; vec3 q = N;
    #ifdef CORTE
      vec3 K = uCorte*N; if (uAbre > 0. && min(K.x, min(K.y, K.z)) > 0.) discard;
    #endif
    /* gránulos: solo se calculan a la escala que cabe en pantalla */
    float gr = 0., pes = 0., id; vec3 w = q + .012*vec3(ruido(q*9.+t*.02), ruido(q*9.+7.-t*.02), ruido(q*9.+13.));
    float f0 = 46.*uGran; for (int k = 0; k < 3; k++) { float px = 1./(f0*pr), a = smoothstep(2.5,9.,px)*(1.-.5*smoothstep(120.,400.,px)); if (a > 0.) { float c = celdas(w*f0 + vec3(0.,0.,t*(.05+.05*float(k))), id); 
      #if FILTRO == 0
        float pk = k == 0 ? .10 : (k == 1 ? .36 : 1.);
      #else
        float pk = 1.;
      #endif
       gr += (smoothstep(.0,.42,c) - .74 + .55*(id-.5))*a*pk; pes += a*pk; } f0 *= 3.4; }
    gr /= max(pes, 1.); float gran = ruido(q*12.*uGran+t*.01)*.35 + ruido(q*44.*uGran-t*.015)*.35 + ruido(q*160.*uGran+t*.02)*.45*smoothstep(.012,.003,pr);
    /* regiones activas y manchas (umbra oscura, penumbra con filamentos) */
    float fil; vec4 re = regiones(q, fil); float pen = re.x, umb = re.y, fac = re.z*(1.-pen); vec3 c; float lim = 1. - mu;
    #if FILTRO == 0
      vec3 osc = vec3(1.) - vec3(.34,.50,.72)*lim - vec3(.18,.22,.20)*lim*lim; c = uColor*vec3(1.,.985,.95)*osc*(1. + .52*gr + .13*gran); c *= mix(1., .66+.16*fil, pen); c *= mix(vec3(1.), vec3(.30,.23,.19), umb); c += uColor*fac*(.05 + .32*lim*lim)*(.6+.4*gran);
    #elif FILTRO == 1
                                                       // H-alfa (656 nm): cromosfera
      float r = fbm(w*24.+t*.02, 5), h = 1.-abs(ruido(w*7.+vec3(0.,0.,t*.01))), fl = max(filamentos(q), .28*smoothstep(.90,.99,h)*smoothstep(.10,.34,ruido(q*4.3+5.))); c = vec3(1.,.17,.035)*(.62 + .55*r + .15*gr)*(1.-.42*lim); c = mix(c, vec3(.16,.012,.003), fl*.88); c += vec3(1.,.42,.16)*fac*(.75+.6*r); c *= mix(1., .35, umb);
    #elif FILTRO == 2
                                                       // ultravioleta extremo (171 Å): corona a un millón de grados
      vec2 ar = arcos(q); float r = fbm(w*7.+t*.006, 5), r2 = fbm(w*26.-t*.01, 4), ho = smoothstep(.55,.92,abs(q.z)+.16*r)*.8 + .55*smoothstep(.22,.42,ruido(q*1.6+2.)), pu = smoothstep(.10,.55,fbm(w*31.+t*.01, 3))*.42, fi = filamentos(q);
      float e = (.20 + .30*max(r+.22,0.) + .20*max(r2,0.) + .30*pu)*(1.-.80*clamp(ho,0.,1.))*(1.-.68*fi) + ar.x*.22 + ar.y*.34 ; e = max(e, .015)*(1. + .34*clamp(fbm(w*88.-t*.012, 3), -1., 1.)*smoothstep(.0045,.0016,pr)); e *= 1. + 1.1*pow(lim,2.4); c = vec3(pow(e,.85)*1.04, pow(e,1.30)*.80, pow(e,2.15)*.40);
    #elif FILTRO == 3
                                                       // 304 Å: helio ionizado
      vec2 ar = arcos(q); float r = fbm(w*20.+t*.012, 5), r2 = fbm(w*58.-t*.02, 3), red = pow(1.-abs(ruido(w*19.+.6*r)), 4.), fi = filamentos(q);
      float e = (.26 + .34*max(r+.25,0.) + .16*r2 + .16*red)*(1.-.45*fi)*(1.-.35*smoothstep(.75,.95,abs(q.z))) + ar.x*.18 + ar.y*.85; e = max(e,0.)*(1. + .8*pow(lim,2.)); c = vec3(pow(e,.72)*1.02, pow(e,1.65)*.46, pow(e,2.6)*.20);
    #else
                                                                            // magnetograma: polaridad magnética
      float m = (fac*.75+pen*.9)*re.w*(.62+.38*ruido(q*40.)), n1 = .62*ruido(q*64.+t*.006) + .62*ruido(q*139.+5.)*smoothstep(.006,.0025,pr), red = smoothstep(.30,.02,abs(ruido(q*21.+2.)));   // granos blancos y negros: el campo de la red
      m += sign(n1)*smoothstep(.20,.52,abs(n1))*(.16 + .62*red)*(1.-fac)*(.35+.65*mu); c = vec3(.42 + .55*m);
    #endif
    gl_FragColor = vec4(max(c,0.)*uBrillo, 1.);
  }`;
  const coronaF = SS.GL.base + /* glsl */`
  #include <logdepthbuf_pars_fragment>
  varying vec2 vP; uniform float uSeg, uCor, uProm, uAct; uniform vec3 uColor; uniform vec2 uEje; uniform int uFiltro;
  void main(){
    #include <logdepthbuf_fragment>
    float r = length(vP); if (r < .985 || r > 9.) discard; vec2 d = vP/r; float x = dot(d, uEje), y = dot(d, vec2(-uEje.y,uEje.x)); vec3 c3 = vec3(d*1.6, uSeg*.004);
    float ch = mix(.30, .85, uAct), ec = mix(pow(abs(y), 1.4), 1., ch*.75), n = fbm(vec3(d*2.3, r*.12+uSeg*.003), 4), ry = pow(.5+.5*ruido(vec3(d*9., r*.22 - uSeg*.004)), 1.6), rz = pow(.5+.5*ruido(vec3(d*24., r*.4 - uSeg*.006)), 2.);
    float k = pow(r, -3.6)*.9 + pow(r, -7.5)*1.5; k *= (.50 + .75*n + .55*ry + .22*rz)*ec; k *= smoothstep(9., 4., r);
    vec3 col = mix(uColor, vec3(1.), .6)*k*uCor;
    if (uFiltro == 2) col = vec3(.80,.47,.13)*k*.40; if (uFiltro == 3) col = vec3(.90,.22,.05)*k*.34; if (uFiltro == 1) col = vec3(1.,.2,.05)*k*.05; if (uFiltro == 4) col = vec3(0.);
    /* protuberancias: arcos de gas en el borde */
    float a = atan(d.y,d.x), p = smoothstep(.012,.002,r-1.)*(.35+.65*pow(1.-abs(ruido(vec3(vP*30., uSeg*.02))),3.));
    if (r < 1.24) for (int k = 0; k < 9; k++) {
      vec3 h = azar3(vec3(float(k)*3.17+1., 2.3, 7.7)), h3 = azar3(vec3(4.1, float(k)*2.71+3., 1.9)); if (h3.x > .30+.65*uAct) continue; float da = a - (h.x*2.-1.)*3.14159; da = atan(sin(da), cos(da)); float L = .014+.050*h.y*h.y, y = max(r-1.,0.)+.003, x = da + y*(h3.y-.5)*.8; if (abs(x) > L*4.5) continue;
      vec3 qn = vec3(x*46., y*46.-uSeg*.03, float(k)*5.); float nn = fbm(qn, 4); x += L*.16*nn; y += L*.14*ruido(qn*1.7+3.); float si = atan(2.*L*y, x*x+y*y-L*L), s0 = mix(.75,1.7,h.z), gr = .13+.16*h3.z, hb = .5+.5*ruido(vec3(si*9., x*20./L*.05, float(k)+uSeg*.03));
      p += (exp(-pow((si-s0+.25*nn)/gr,2.))*(.25+1.0*hb*hb) + .30*exp(-pow((si-s0*1.45+.2*nn)/gr,2.))*hb + .16*smoothstep(s0,s0+.6,si)*max(nn+.15,0.))*smoothstep(-.003,.004,r-1.)*(.7+.6*h3.y);
    } col += (uFiltro == 2 ? vec3(1.,.70,.25)*.3 : uFiltro == 3 ? vec3(1.,.34,.10) : uFiltro == 4 ? vec3(0.) : vec3(1.,.16,.12))*p*uProm;
    gl_FragColor = vec4(col*smoothstep(.985,1.004,r), 0.);
  }`;

  /* ---------- arcos de gas en tres dimensiones ----------
     Miles de hilos que siguen el campo magnético entre las dos manchas de cada región activa. Aquí se repite, número a número,
     el azar del sombreado (azar3), para que nazcan justo encima de las regiones que se ven en la superficie. */
  const F = Math.fround, azar3 = (x, y, z) => { let a = Math.imul(Math.trunc(x) + 1048576, 1664525) + 1013904223 | 0, b = Math.imul(Math.trunc(y) + 1048576, 1664525) + 1013904223 | 0, c = Math.imul(Math.trunc(z) + 1048576, 1664525) + 1013904223 | 0; for (let i = 0; i < 2; i++) { a = a + Math.imul(b, c) | 0; b = b + Math.imul(c, a) | 0; c = c + Math.imul(a, b) | 0; if (!i) { a ^= a >>> 16; b ^= b >>> 16; c ^= c >>> 16; } } return [(a >>> 0) / 4294967296, (b >>> 0) / 4294967296, (c >>> 0) / 4294967296]; };
  function regionesActivas(vida, act) {
    const r = [], S = SS.suave;
    for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) for (let k = -5; k < 5; k++) {
      const g = [i, j, k], f = F(F(vida) + F(azar3(i + 71.3, j + 71.3, k + 71.3)[2] * 9)), e = Math.floor(f), ph = f - e, v = S(0, .22, ph) * (1 - S(.5, 1, ph)); if (v < .03) continue; const h = azar3(...g.map(x => F(F(x + F(e * F(1.37))) + F(17.1)))), c = g.map((x, n) => (x + .5 + (h[n] - .5) * .8) / 4), rc = V.mod(c); if (Math.abs(rc - 1) > .125) continue;
      const n = V.esc(c, 1 / rc), la = Math.abs(Math.asin(n[2])) * 57.29578, w = S(4, 9, la) * (1 - S(24, 42, la)), h2 = azar3(...g.map(x => F(F(F(x * F(1.9)) + F(e * F(2.3))) + F(3.7)))); if (h2[0] > w * SS.mez(.05, .62, act)) continue;
      const tam = SS.mez(.35, 1, h2[1] ** 2) * v, E = V.uni([-n[1], n[0], 0]); r.push({ c: n, e: V.uni(V.sum(E, V.esc(V.cruz(n, E), -.17 * Math.sign(n[2])))), L: .030 + .050 * tam, tam, semilla: (i + 5) * 100 + (j + 5) * 10 + k + 5 + e * 1000 });
    } return r;
  }
  /* Ocho regiones tipo. En cada una se suma el campo de varias manchas enterradas y se siguen sus líneas, desde que salen de la superficie hasta que vuelven a entrar.
     Unidades: media distancia entre las dos manchas grandes ; x hacia la segunda, z hacia arriba */
  const NP = 30, NL = 260, NT = 8;
  function lineasDeCampo() {
    const D = new Float32Array(NP * NL * NT * 4); let fila = 0;
    for (let t = 0; t < NT; t++) {
      const z = SS.azar(400 + t), g = () => Math.sqrt(-2 * Math.log(1 - z() * .999)) * Math.cos(6.2832 * z()), Q = [[-1, 0, -.30, 1], [1.05, .1 * g(), -.42, -.95]]; for (let i = 0; i < 4; i++) Q.push([g() * .95, g() * .6, -.20 - .2 * z(), (i % 2 ? 1 : -1) * (.10 + .22 * z())]);
      const B = (x, y, h) => { let a = 0, b = 0, c = 0; for (const q of Q) { const dx = x - q[0], dy = y - q[1], dz = h - q[2], r = dx * dx + dy * dy + dz * dz, k = q[3] / (r * Math.sqrt(r)); a += dx * k; b += dy * k; c += dz * k; } return [a, b, c]; }, haz = [...Array(9)].map(() => [z() * 6.2832, .15 + .75 * z(), .12 + .22 * z(), .5 + .9 * z()]);
      for (let l = 0; l < NL; l++, fila++) {
        const s = z() < .62 ? 1 : -1, an = z() * 6.2832, ra = 1.05 * Math.pow(z(), .62); let p = [-s + ra * Math.cos(an), ra * Math.sin(an) * .85, 0]; const L = [p];
        if (B(...p)[2] * s > 0) for (let i = 0; i < 260; i++) { const k = .035 + .05 * Math.min(2, p[2]), u = V.uni(B(...p)), m = V.uni(B(p[0] + u[0] * s * k / 2, p[1] + u[1] * s * k / 2, p[2] + u[2] * s * k / 2)); p = V.sum(p, V.esc(m, s * k)); if (p[2] < 0) break; L.push(p); if (p[2] > 5.5 || Math.abs(p[0]) > 7) break; }
        const W = [0]; for (let i = 1; i < L.length; i++) W.push(W[i - 1] + V.mod(V.res(L[i], L[i - 1]))); const T = W[W.length - 1], sale = p[2] > 5 || Math.abs(p[0]) > 6.5; let br = .06 + .34 * z() ** 3;
        for (const [a, r, d, f] of haz) { const q = Math.hypot(ra * Math.cos(an) - r * Math.cos(a), ra * Math.sin(an) - r * Math.sin(a)) / d; br += f * Math.exp(-q * q * 2.2) * (.25 + .75 * z()); } const alto = Math.max(...L.map(q => q[2])); br *= sale ? .55 : 2 / (1 + (alto / 1.15) ** 3); if (L.length < 6) br = 0;   // los hilos vecinos brillan juntos, en haces
        for (let i = 0, k = 0; i < NP; i++) { const w = T * i / (NP - 1); while (k < W.length - 2 && W[k + 1] < w) k++; const f = L.length > 1 ? (w - W[k]) / (W[k + 1] - W[k] || 1) : 0, e = L.length > 1 ? V.mez(L[k], L[k + 1], Math.min(1, f)) : p; D.set([...e, br * (sale ? Math.exp(-e[2] / .8) : 1)], (fila * NP + i) * 4); }
      }
    }
    const x = new THREE.DataTexture(D, NP, NL * NT, THREE.RGBAFormat, THREE.FloatType); x.needsUpdate = true; return x;
  }
  class Arcos {
    constructor(u) {
      this.u = u; u.uLin = { value: lineasDeCampo() }; this.vida = -9; this.t = -9; const t = [], ix = []; for (let i = 0; i < NP; i++) { t.push(i, -1, 0, i, 1, 0); if (i < NP - 1) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(t), 3)); g.setIndex(ix); g.instanceCount = 0;
      this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec4 aC, aE, aD; uniform highp sampler2D uLin; uniform vec3 uRad, uCam; uniform mat3 uRot; uniform float uPix, uPpx; varying vec4 vT;
        vec4 sitio(int i){ vec4 l = texelFetch(uLin, ivec2(clamp(i, 0, ${NP - 1}), int(aD.x)), 0); return vec4(normalize(aC.xyz + aC.w*(l.x*aE.xyz + l.y*cross(aC.xyz, aE.xyz)))*(1. + aC.w*l.z), l.w); }
        void main(){ int i = int(position.x); vec4 p = sitio(i); vec3 T = sitio(i+1).xyz - sitio(i-1).xyz, r = p.xyz*uRad.x - uCam; float d = length(r), t = position.x/${NP - 1}., w = aD.y*uRad.x*(1.+.6*sin(t*PI)), q = max(w, .95*uPix*uPpx*d); vec3 s = normalize(cross(T, r)); vec4 mv = vec4(mat3(viewMatrix)*(uRot*(r + s*q*position.y)), 1.);
          float pie = exp(-t*6.) + exp(-(1.-t)*6.); vT = vec4(position.y, p.w*aE.w*min(1., w/q)*mix(1., .35 + pie*1.1, aD.z), t*3. + aD.w*17., aD.w); gl_Position = projectionMatrix*mv;
          #include <logdepthbuf_vertex>
        }`, fragmentShader: SS.GL.base + `
        #include <logdepthbuf_pars_fragment>
        varying vec4 vT; uniform int uFiltro; uniform float uSeg, uBrillo;
        void main(){
          #include <logdepthbuf_fragment>
          float I = exp(-vT.x*vT.x*3.)*vT.y*(.75 + .25*sin(vT.z*2.1 - uSeg*.22)*sin(vT.z*.9 + uSeg*.13)); gl_FragColor = vec4((uFiltro == 2 ? vec3(1.,.70,.29)*1.25 : vec3(1.,.34,.10)*.7)*I*uBrillo, 0.); }` })); this.malla.frustumCulled = false; this.malla.renderOrder = 6;
    }
    /* reparte los hilos ; con el tiempo acelerado, dos veces por segundo como mucho */
    poner(vida, act, seg) {
      if (Math.abs(vida - this.vida) < .02 || Math.abs(seg - this.t) < .5) return; this.vida = vida; this.t = seg; const a = [];
      for (const r of regionesActivas(vida, act)) { const z = SS.azar(r.semilla + 1), t = Math.floor(z() * NT) * NL, m = Math.round(NL * (.45 + .55 * r.tam)); for (let i = 0; i < m; i++) a.push(...r.c, r.L, ...r.e, (.35 + .65 * z()) * (.5 + .5 * r.tam), t + i, .0003 + .0008 * z() ** 2, z(), z()); }
      const b = new THREE.InstancedInterleavedBuffer(new Float32Array(a), 12), g = this.g; ['aC', 'aE', 'aD'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = a.length / 12; g.dispose();
    }
  }

  class Estrella {
    constructor(def) {
      this.def = def; const T = def.temp || 5772, gr = def.radio > 7e6 ? Math.max(.06, Math.pow(695700 / def.radio, .45)) : 1; this.color = SS.colorTemp(T);
      const vec = () => ({ value: new THREE.Vector3() }); this.u = {
        uRad: { value: new THREE.Vector3(...def.r) }, uCam: vec(), uEc: vec(), uE1: vec(), uE2: vec(), uRot: { value: new THREE.Matrix3() }, uD: { value: 10 }, uTmax: { value: 1.6 }, uJunta: { value: 0 },
        uColor: { value: new THREE.Vector3(...this.color.map(x => Math.pow(x, 1.12))) }, uPix: { value: .001 }, uSeg: { value: 0 }, uVida: { value: 0 }, uBrillo: { value: 1 }, uAct: { value: .6 }, uGran: { value: gr }, uFiltro: { value: 0 }, uCor: { value: 0 }, uProm: { value: 0 }, uPpx: { value: 1 }, uEje: { value: new THREE.Vector2(0, 1) }, uTam: { value: 1 },
      };
      const D = {}; if (def.id === 'sol' && SS.interiores) { D.CORTE = 1; Object.assign(this.u, SS.uniformesCorte('sol')); }
      this.D = D; this.mats = {}; this.mat = this.material(0); this.fi = 0; this.malla = new THREE.Mesh(SS.rejilla(224, 80), this.mat); this.malla.frustumCulled = false;
      this.corona = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide,
        vertexShader: `#include <common>
          #include <logdepthbuf_pars_vertex>
          uniform vec3 uRad, uCam; uniform mat3 uRot; uniform float uTam, uD; varying vec2 vP; void main(){ vec3 c = mat3(viewMatrix)*(uRot*(-uCam)); float k = uRad.x*9.; vec3 z = normalize(c), x = normalize(cross(vec3(0.,1.,0.), z)), y = cross(z, x); vec4 mv = vec4(c + (-x*position.x + y*position.y)*k*-1.*vec3(1.), 1.); vP = -position.xy*9.*sqrt(max(0., 1.-1./(uD*uD))); gl_Position = projectionMatrix*mv;
          #include <logdepthbuf_vertex>
          }`, fragmentShader: coronaF }));
      this.corona.frustumCulled = false; this.corona.renderOrder = 5;
    }
    /* cada filtro es un programa distinto y solo se compila la primera vez que se usa */
    material(f) { return this.mats[f] = this.mats[f] || new THREE.ShaderMaterial({ defines: Object.assign({ FILTRO: f }, this.D), uniforms: this.u, vertexShader: SS.GL.planetaV, fragmentShader: frag }); }
    ponerFiltro(f) { this.fi = f; const m = this.material(f), M = SS.motor, t = new THREE.Mesh(this.malla.geometry, m); t.frustumCulled = false; M.ren.compileAsync(t, M.camara, M.escena).finally(() => { if (this.fi === f) { this.malla.material = m; this.mat = m; this.u.uFiltro.value = f; SS.avisa('filtro'); } }); if (f === 2 || f === 3) this.ponerArcos(); }
    ponerArcos() { if (this.arcos) return; const M = SS.motor, a = this.arcos = new Arcos(this.u); a.malla.visible = false; return M.compilar(a.malla, M.escena).then(() => { this.corona.add(a.malla); }); }
    /* mientras se mira el Sol se preparan las otras luces, para que al pedirlas cambien al momento */
    async adelantar() { this.adel = true; const M = SS.motor, pausa = t => new Promise(r => setTimeout(r, t)); await pausa(600); await this.ponerArcos(); for (const f of [2, 3, 1, 4]) { if (this.mats[f]) continue; const t = new THREE.Mesh(this.malla.geometry, this.material(f)); t.frustumCulled = false; await M.compilar(t, M.escena); await pausa(200); } }
    actualizar(ctx, est) {
      const u = this.u, r = this.def.r, e = est.ejes, rel = V.res(ctx.cam, est.pos), b = [V.dot(rel, e.x), V.dot(rel, e.y), V.dot(rel, e.z)]; u.uCam.value.set(...b); const c = [b[0] / r[0], b[1] / r[1], b[2] / r[2]], D = Math.max(1.00001, V.mod(c)), ec = V.uni(c);
      const t = Math.abs(ec[2]) < .9 ? V.uni(V.cruz([0, 0, 1], ec)) : V.uni(V.cruz([1, 0, 0], ec)); u.uD.value = D; u.uEc.value.set(...ec); u.uE1.value.set(...t); u.uE2.value.set(...V.cruz(ec, t)); u.uTmax.value = Math.acos(1 / D) + .01;
      u.uRot.value.set(e.x[0], e.y[0], e.z[0], e.x[1], e.y[1], e.z[1], e.x[2], e.y[2], e.z[2]); u.uPix.value = ctx.pix; u.uSeg.value = ctx.seg % 20000; u.uVida.value = ((ctx.dias / 70) % 2048 + 2048) % 2048;
      const cerca = SS.suave(14, 90, est.rpx), pide = this.def.id === 'sol' ? (ctx.filtroSol || 0) : 0; if (pide !== this.fi) this.ponerFiltro(pide); if (!this.adel && ctx.foco === 'sol' && this.def.id === 'sol' && ctx.calidad && est.rpx > 60 && !SS.Cam.cam.vuelo && !(SS.Cine && SS.Cine.activo)) this.adelantar(); const fi = u.uFiltro.value; u.uPpx.value = ctx.ppx; if (this.arcos) { const v = this.arcos.malla.visible = (fi === 2 || fi === 3) && est.rpx > 30; if (v) this.arcos.poner(u.uVida.value, est.act ?? .4, ctx.seg); } u.uBrillo.value = fi ? 1.15 : SS.mez(26, SS.mez(1.15, .74, SS.suave(3.2, 1.7, D)), cerca) * (est.atenua ?? 1); u.uAct.value = est.act ?? .4;
      const tap = 1 - (est.visible ?? 1); u.uCor.value = fi ? 1 : SS.mez(.05 * cerca + .012, 1.9, SS.suave(.97, 1, tap)); u.uProm.value = fi === 1 ? 1.1 : fi ? .8 : SS.mez(.55 * cerca, .9, SS.suave(.97, 1, tap));
      const z = e.z, vx = V.dot(z, ctx.derecha), vy = V.dot(z, ctx.arriba), m = Math.hypot(vx, vy) || 1; u.uEje.value.set(vx / m, vy / m); this.malla.visible = est.rpx > .4; this.corona.visible = est.rpx > 1.2;
    }
  }
  SS.Estrella = Estrella;
})(SS);
