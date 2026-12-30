/* =====================================================================
   SHADER DE PLANETAS Y LUNAS
   ---------------------------------------------------------------------
   Trabaja en el sistema de ejes del propio cuerpo (z = polo norte,
   x = meridiano 0) y en kilómetros. La malla es una rejilla que siempre
   se concentra bajo la cámara: así el relieve tiene detalle a cualquier
   altura sin cambiar de modelo.
   ===================================================================== */
(function (SS) {
  'use strict';
  const GL = SS.GL;
  /* corte interior: aquí solo se quita un octante; las capas las dibuja otra malla (interior.js) */
  GL.interior = `uniform mat3 uCorte; uniform float uAbre;`;
  const forma = /* glsl */`
  #ifdef FORMA
    uniform vec4 uForma;                                      // amplitud, semilla, rugosidad, —
    vec4 formaG(vec3 d){                                      // silueta irregular de cuerpos pequeños
      vec3 s = vec3(uForma.y*17.3, uForma.y*5.1, uForma.y*9.7); vec4 a = ruidoG(d*1.15+s), b = ruidoG(d*2.3+s*1.7), c = ruidoG(d*4.9+s*.6);
      return uForma.x*(vec4(a.xyz*1.15, a.w) + .42*vec4(b.xyz*2.3, b.w) + .16*uForma.z*vec4(c.xyz*4.9, c.w));
    }
  #endif
  #ifdef LOBULOS
    uniform vec3 uLob[6]; uniform float uUnion;               // centro y semiejes (km) de cada parte ; suavidad de la unión
    float lobulo(vec3 d, vec3 c, vec3 s){                     // hasta dónde llega esa parte en la dirección d
      vec3 o = -c/s, u = d/s; float uu = dot(u,u), tc = -dot(o,u)/uu; vec3 h = o + u*tc; float m = dot(h,h); if (tc <= 0. && m >= 1.) return 0.;
      return max(0., m < 1. ? tc + sqrt((1.-m)/uu) : tc*exp(-(sqrt(m)-1.)/.16));
    }
    float maxS(float a, float b, float k){ float h = max(k-abs(a-b), 0.)/k; return max(a,b) + h*h*k*.25; }
    vec3 puntoL(vec3 d, float R){ vec3 X = d*maxS(maxS(lobulo(d, uLob[0], uLob[1]), lobulo(d, uLob[2], uLob[3]), uUnion), lobulo(d, uLob[4], uLob[5]), uUnion); return X*(1. + formaG(X/R*1.6).w); }
  #endif`;

  GL.planetaV = GL.base + GL.mapa.replace(/void derivadas[\s\S]*$/, '') + forma + /* glsl */`
  bool isPerspectiveMatrix(mat4 m){ return m[2][3] == -1.; }
  #include <logdepthbuf_pars_vertex>
  uniform vec3 uRad, uCam, uEc, uE1, uE2; uniform mat3 uRot; uniform float uD, uTmax, uJunta;
  varying vec3 vRel;
  #ifdef ALTURA
    uniform sampler2D uAlt; uniform vec4 uAltK; uniform float uAltLod;
  #endif
  #ifdef LOBULOS
    varying vec3 vNor;
  #endif
  #if defined(FORMA) || defined(ALT_ABS)
    const float SB = .60;                                     // en cuerpos irregulares el horizonte no es un círculo: más filas de malla para él
  #else
    const float SB = .86;
  #endif
  void main(){
    float u = position.x, s = position.y, inv = min(1./uD, 1.), ah = asin(inv), thH = acos(inv), th;
    float ang = PI*u*mix(1., u*u*.55+.45, uJunta);
    if (s <= SB) { float w = 1. - s/SB, al = ah*(1. - w*w); th = min(asin(min(uD*sin(al), 1.)) - al, thH); } else th = mix(thH, uTmax, (s-SB)/(1.-SB));
    #ifdef LOBULOS
      th = uTmax*s;
    #endif
    vec3 d = cos(th)*uEc + sin(th)*(cos(ang)*uE1 + sin(ang)*uE2), X = uRad*d;
    #ifdef LOBULOS
      X = puntoL(d, uRad.x); vec3 t1 = normalize(cross(d, abs(d.z) < .9 ? vec3(0.,0.,1.) : vec3(1.,0.,0.))), t2 = cross(d, t1); vNor = normalize(cross(puntoL(normalize(d + t1*.007), uRad.x) - X, puntoL(normalize(d + t2*.007), uRad.x) - X)); if (dot(vNor, d) < 0.) vNor = -vNor;
    #elif defined(FORMA)
      X *= 1. + formaG(d).w;
    #endif
    #ifdef ALTURA
      vec3 N = normalize(d/uRad); float h = (uAltK.x + uAltK.y*textureLod(uAlt, uvDe(d, N), uAltLod).r)*uAltK.z;
      #ifdef ALT_ABS
        X = normalize(X)*(uAltK.w + h);
      #else
        X += N*h;
      #endif
    #endif
    vRel = X - uCam; vec4 mv = vec4(mat3(viewMatrix)*(uRot*vRel), 1.); gl_Position = projectionMatrix*mv;
    #include <logdepthbuf_vertex>
  }`;

  GL.planetaF = GL.base + GL.eclipse + GL.mapa + forma + /* glsl */`
  #include <logdepthbuf_pars_fragment>
  varying vec3 vRel;
  uniform vec3 uRad, uCam, uSol; uniform vec3 uLuz; 
  #ifdef EXO
  uniform vec3 uTinte; uniform vec4 uEmis;
    #ifdef PROC
      #define uProc_s uProc.y
    #else
      #define uProc_s 0.
    #endif
  #endif
  uniform float uSat, uPix, uAlb, uAncho, uAmb, uLL, uDias;
  uniform vec4 uOcl[4]; uniform int uNOcl; uniform vec4 uRojo;     // cuerpos que pueden eclipsar el Sol; color de la sombra terrestre
  uniform vec4 uBri; uniform vec3 uBriC;                           // luz reflejada por el planeta vecino
  uniform vec4 uDet;                                               // detalle procedural: cráteres, rugosidad, color, activo
  uniform sampler2D uMapa;
  #ifdef AIRE
    ${GL.atmosfera} ${GL.atmosferaUso}
    uniform float uAire;
  #else
    uniform float uSolAng;
  #endif
  #ifdef RELIEVE
    uniform sampler2D uRel; uniform float uExag;
  #endif
  #ifdef ALTURA
    uniform sampler2D uAlt; uniform vec4 uAltK;
  #endif
  #ifdef TIERRA
    uniform sampler2D uMesA, uMesB, uNoche, uNubes, uAgua; uniform float uMezMes, uNubDesp, uVerNubes, uSeg; uniform vec3 uMag;
    ${GL.aurora}
    /* desde el espacio una ciudad es una mancha de luz; a ras de suelo, miles de puntos */
    vec3 luces(vec2 uv, vec2 dx, vec2 dy, vec3 ci, float pr){
      float ras = smoothstep(1.3e-4, 3.5e-5, pr); vec2 gx = dFdx(uv), gy = dFdy(uv); gx.x -= floor(gx.x+.5); gy.x -= floor(gy.x+.5); if (ras <= 0. || ci.r < .002) return ci; vec3 s = vec3(0.); float NR = 30000., lejos = 1.;   // celdas de 670, 220 y 70 metros
      float de = gx.x*gy.y - gx.y*gy.x; mat2 aPix = mat2(gy.y, -gx.y, -gy.x, gx.x)/(abs(de) < 1e-20 ? 1e-20 : de);                    // de coordenadas del mapa a píxeles: así los puntos salen redondos
      for (int k = 0; k < 3; k++) {
        float y = uv.y*NR, fy = floor(y), nc = floor(2.*NR*sin(PI*(fy+.5)/NR)), x = uv.x*nc, fx = floor(x); vec2 px = vec2(length(vec2(gx.x, gy.x))*nc, length(vec2(gx.y, gy.y))*NR); float fp = max(px.x, px.y); if (k == 0) lejos = smoothstep(.15, .6, fp);
        float w = smoothstep(.6, .2, fp)*smoothstep(.004, .02, fp); if (w > 0.) { vec2 c = vec2(fx, fy) + float(k)*977.; float b = azar1(c); vec2 d = aPix*((vec2(x-fx, y-fy) - .2 - .6*vec2(azar1(c+131.), azar1(c+577.)))/vec2(nc, NR)); d /= max(1., .035/min(px.x, px.y)); s += mix(vec3(1.,.60,.26), vec3(.92,.96,1.), step(.6, azar1(c+811.)))*exp(-dot(d,d)*.7)*b*b*b*b*w; }
        NR *= 3.05; }
      return mix(ci, ci*(mix(.05, .34, lejos) + 4.*s), ras);
    }
  #endif
  #ifdef ANILLOS
    ${GL.anillos}
  #endif
  #ifdef PROC
    uniform vec3 uC1, uC2; uniform vec4 uProc;
  #endif

  #ifdef LOBULOS
    varying vec3 vNor;
  #endif
  float ggx(float nh, float a){ float a2 = a*a, d = nh*nh*(a2-1.)+1.; return a2/(PI*d*d); }

  #ifdef ALTURA
  /* sombra que proyectan montañas y bordes de cráter: se avanza hacia el Sol sobre el mapa de alturas */
  float sombraTerreno(vec3 q, vec3 N, vec3 L, float s0, float pix){
    #ifdef ALT_ABS
      return 1.;
    #else
    if (s0 > .42 || s0 < -.12) return 1.; float R = uRad.x, k = uAltK.z, hm = (uAltK.x + uAltK.y)*k, cel = TAU*R/float(textureSize(uAlt,0).x), lod = max(log2(float(textureSize(uAlt,0).x))-11., log2(max(pix/cel, .01)));
    vec2 u0 = uvDe(q, N); float h0 = (uAltK.x + uAltK.y*textureLod(uAlt, u0, max(lod,0.)).r)*k + uAltK.y*k*.0035; vec3 A = q*(R + h0);
    float tm = min((hm-h0)/max(s0, .035), R*.10), v = 1.;
    for (int i = 0; i < 26; i++){ float x = (float(i)+1.)/26., t = max(cel*.8, tm*x*x); vec3 X = A + L*t; float r = length(X), al = r - R; if (al > hm) break; vec3 d = X/r;
      float h = (uAltK.x + uAltK.y*textureLod(uAlt, uvDe(d, normalize(d/uRad)), max(lod,0.)).r)*k; v = min(v, .5 + (al - h)/(t*.018 + cel*.30)); if (v <= 0.) return 0.; }
    return smoothstep(0., 1., v);
    #endif
  }
  #endif

  #ifdef GAS
    uniform vec4 uGas;                    // tipo (1 Júpiter, 2 Saturno, 3 Urano, 4 Neptuno), días, contraste, —
    float g1(float x, float c, float a){ x = (x-c)/a; return exp(-x*x); }
    float viento(float la){ float w = 0.;  // perfil zonal aproximado, en grados de longitud por día
      if (uGas.x < 1.5) w = (100.*g1(abs(la),6.5,4.2) + 70.*g1(la,0.,5.) + 150.*g1(la,23.7,1.7) - 38.*g1(la,17.,2.4) + 46.*g1(la,-26.5,2.2) - 55.*g1(la,-18.6,1.7) + 22.*sin(la*.62)*smoothstep(28.,36.,abs(la)))*.0692;
      else if (uGas.x < 2.5) w = (380.*g1(la,0.,13.) + 95.*g1(la,42.,3.5) + 90.*g1(la,-42.,3.5) + 100.*g1(la,77.,1.8) + 40.*sin(la*.45))*.0822;
      else w = (180.*smoothstep(20.,55.,abs(la))*cos(radians(la)) - 90.*g1(la,0.,18.) - (uGas.x > 3.5 ? 220.*g1(la,0.,28.) : 0.))*.19; return w;
    }
    vec3 colorGas(vec2 uv, vec2 dx, vec2 dy, vec3 q, vec3 N, float pr){
      float la = degrees(asin(N.z)), lo = uv.x*360.-180., T = uGas.x < 1.5 ? 1.6 : 1.; vec2 w = uv; float mask = 1.;
      if (uGas.x > 1.5 && uGas.x < 2.5 && la > 66.) {           // hexágono del polo norte de Saturno
        float a = mod(radians(lo) + .3, TAU/6.) - TAU/12., hx = cos(TAU/12.)/cos(a), am = smoothstep(66.,74.,la); float cl = (90.-la); float c2 = cl/mix(1., hx*1.045, am*smoothstep(2.,8.,cl)); w.y = c2/180.;
      }
      vec3 c = vec3(0.); float dG = 0.;
      if (uGas.x < 1.5) { vec2 g = vec2((lo+48.5), (la+22.)*1.5)/11.5; dG = dot(g,g); mask = smoothstep(.75, 1.9, dG); }
      float v = viento(la)*mask;
      for (int k = 0; k < 2; k++){
        float f = fract(uGas.y/T + float(k)*.5), p = (f-.5)*T, m = 1.-abs(2.*f-1.); vec2 z = w; z.x -= v*p/360.;
        if (uGas.x < 1.5 && dG < 1.4) { float gi = -p*1.05*(1.-smoothstep(.1,1.4,dG))*TAU/6.; vec2 cG = vec2(-48.5/360.+.5, .5+22./180.), r = (z-cG)*vec2(2.,1.5*1.); float cs = cos(gi), sn = sin(gi); r = vec2(cs*r.x-sn*r.y, sn*r.x+cs*r.y); z = cG + r/vec2(2.,1.5); }
        /* remolinos finos: deforman el mapa a escalas que el mapa no resuelve */
        if (uGas.z > 0.) { vec3 s = q*vec3(1.,1.,2.6); s.xy = mat2(cos(-v*p*.01745),sin(-v*p*.01745),-sin(-v*p*.01745),cos(-v*p*.01745))*s.xy; vec4 a = ruidoG(s*26. + uGas.y*.05), b = ruidoG(s*61. + 9.), e = ruidoG(s*140. - uGas.y*.09); z += (vec2(a.y,a.x)*.00055 + vec2(b.y,b.x)*.00024*smoothstep(.03,.008,pr) + vec2(e.y,e.x)*.00011*smoothstep(.012,.003,pr))*uGas.z*vec2(1.,.55); }
        c += textureGrad(uMapa, z, dx, dy).rgb*m;
      }
      if (uGas.z > 0. && pr < .006) { float d = ruido(q*vec3(1.,1.,3.)*230.+c*9.) + .6*ruido(q*vec3(1.,1.,3.)*560.+c*21.); c *= 1. + .055*uGas.z*d*smoothstep(.006,.0012,pr); }
      return c;
    }
  #endif

  #ifdef CORTE
  ${GL.interior}
  #endif

  void main(){
    #include <logdepthbuf_fragment>
    float dist = length(vRel); vec3 V = vRel/dist, P = uCam + vRel, L = uSol; float pix = dist*uPix, pr = pix/uRad.x;
    vec3 q = normalize(P/uRad), N = normalize(q/uRad), E = normalize(vec3(-q.y, q.x, 1e-5)), T = cross(N, E); E = cross(T, N);
    #ifdef LOBULOS
      q = P/uRad.x; N = normalize(vNor); T = normalize(cross(N, vec3(.21,.37,.90))); E = cross(T, N);
    #endif
    vec2 uv = uvDe(q, N), dx, dy; derivadas(uv, dx, dy);
    #ifdef CORTE
      vec3 K = uCorte*(P/uRad); if (uAbre > 0. && min(K.x, min(K.y, K.z)) > 0.) discard;
    #endif
    vec3 n = N; float mu0N = dot(N, L); vec3 col; float extra = 0.;

    /* ---- color de la superficie ---- */
    #if defined(GAS)
      col = colorGas(uv, dx, dy, q, N, pr)*uAlb;
    #elif defined(PROC)
      float m1 = fbm(q*uProc.x + uProc.y, 5), m2 = fbm(q*uProc.x*3.7 + uProc.y*2., 4); col = mix(uC1, uC2, smoothstep(-.35,.35, m1 + .35*m2))*(1. + .22*m2);
    #elif defined(TIERRA)
      col = mix(textureGrad(uMesA, uv, dx, dy).rgb, textureGrad(uMesB, uv, dx, dy).rgb, uMezMes);
      if (uAncho > 5000.) { vec3 a = textureGrad(uMapa, uv, dx, dy).rgb, b = textureLod(uMapa, uv, max(1.35, .5*log2(max(dot(dx,dx),dot(dy,dy))*uAncho*uAncho)+.0)).rgb; col *= clamp((a+.004)/(b+.004), .45, 2.2); }
      col *= uAlb;
    #else
      col = textureGrad(uMapa, uv, dx, dy).rgb; col = max(mix(vec3(luma(col)), col, uSat), 0.)*uAlb;
    #endif

    /* ---- relieve ---- */
    #if defined(FORMA) && !defined(LOBULOS)
      vec4 fg = formaG(q); fg.xyz -= q*dot(fg.xyz, q); n = normalize(N - fg.xyz/(1.+fg.w));
    #endif
    float agua = 0.;
    #ifdef TIERRA
      agua = textureGrad(uAgua, uv, dx, dy).r;
    #endif
    #ifdef RELIEVE
      vec2 pd = pendientes(uRel, uv, dx, dy)*uExag*(1.-agua); n = normalize(n - E*pd.x - T*pd.y);
    #endif
    float mv = max(dot(N, -V), .015), prd = pr*pow(mv, -.72);     // de canto, cada píxel abarca mucho más terreno
    if (uDet.w > 0. && agua < .5) {                             // detalle procedural por debajo de la resolución del mapa
      float tex = TAU/uAncho; if (prd < tex*1.3) { float f = 1./(tex*3.2), am = 1.; vec3 g = vec3(0.); float dc = 0.;
        for (int o = 0; o < 5; o++) { float px = 1./(f*prd), w = smoothstep(2.2, 7., px)*am; if (w <= .003) break; 
          #ifdef CRATERES
            g += crateres(q*f + float(o)*11.7, .62).xyz*w*uDet.x*(.22 + .95*smoothstep(-.45, .40, ruido(q*f*.19 + 5.3*float(o))));   // unas zonas con más cráteres que otras
          #endif
           vec4 r1 = ruidoG(q*f*1.6 + 4.1*float(o)); g += r1.xyz*w*uDet.y*.5; dc += r1.w*w*uDet.z; f *= 2.35; am *= .86; }
        g -= N*dot(g, N); g /= 1. + .35*dot(g, g); n = normalize(n - g); col *= 1. + clamp(dc, -.5, .6); }
      float nv = dot(n, -V); if (nv < .05) n = normalize(n - V*(.05 - nv)); }   // la ladera que nos da la espalda no se ve: la tapa la de delante

    /* ---- luz del Sol, eclipses y sombras ---- */
    float mu0 = dot(n, L), mu = max(dot(n, -V), 0.), sol = 1.; vec3 rojo = vec3(0.);
    for (int i = 0; i < 4; i++) { if (i >= uNOcl) break; float s = solVisible(P, uOcl[i].xyz, uOcl[i].w, L, uSolAng); sol *= s; if (i == 0 && uRojo.w > 0.) { vec3 d = uOcl[0].xyz - P; float D = length(d), b = length(cross(d/D, L))*D/uOcl[0].w; rojo = uRojo.rgb*uRojo.w*(1.-s)*mix(.35, 2.2, smoothstep(.0, .85, b)); } }
    #ifdef LOBULOS                                             // una parte puede dar sombra a la otra
      for (int i = 0; i < 6; i += 2) { vec3 o = (P-uLob[i])/uLob[i+1], u = L/uLob[i+1]; float tc = -dot(o,u)/dot(u,u); if (tc > 0.) sol *= smoothstep(.86, 1.02, length(o + u*tc)); }
    #endif
    #ifdef ANILLOS
      float lzA = abs(L.z) < 1e-4 ? 1e-4 : L.z, tzA = -P.z/lzA, rA = length(P.xy + L.xy*tzA), drA = min(length(vec2(dFdx(rA), dFdy(rA))), 3e4);
      if (uAni.w > 0.) { float tz = tzA; if (tz > 0. && abs(L.z) > 1e-4) { float a = anilloEn(rA, max(drA*1.15, tz*uSolAng*1.1)).a; sol *= mix(1., exp(-tauDe(a)/max(abs(L.z), .02)), smoothstep(1e-4, .01, abs(L.z))); } }
    #endif

    vec3 res;
    #if defined(GAS)
      float m0 = smoothstep(-.035, .11, mu0N)*max(mu0N, .012), kM = uGas.x > 2.5 ? .93 : 1.0; m0 = mix(m0, max(mu0N,0.), .55); res = col*uLuz*sol*pow(max(m0,0.), kM)*pow(max(mu,.05), kM-.98); res += col*uAmb;
      #ifdef ANILLOS                                             // luz que devuelven los anillos al lado nocturno
        if (uAni.w > 0.) res += col*uLuz*.018*smoothstep(-.02,.5,abs(N.z))*(sign(N.z) == sign(L.z) ? 1. : .25)*smoothstep(.6,.2,abs(N.z)+.0);
      #endif
    #else
      /* Luna y cuerpos sin aire: ley Lunar-Lambert con efecto de oposición */
      float fase = acos(clamp(dot(L, -V), -1., 1.)), kl = uLL*exp(-fase*1.0), br = mu0 > 0. ? mix(mu0, 2.*mu0/(mu0+mu+1e-3), kl)*(1. + uLL*.30*exp(-fase/.07)) : 0.;
      br *= smoothstep(-.10, .06, mu0N + .06*step(0.,mu0N)); float st = 1.;
      #ifdef ALTURA
        if (br > 0.) st = sombraTerreno(q, N, L, mu0N, pix*pow(mv, -.8));
      #endif
      vec3 dir = uLuz*sol*st;
      #ifdef AIRE
        if (uAire > 0.) dir *= mix(vec3(1.), solEnAire(uAt0.x + .001, max(mu0N, -.05)), uAire);
      #endif
      res = col*(dir*br + uLuz*rojo*max(mu0,0.) + uAmb);
      res += col*(.060 + .22*col)*uLuz*sol*max(mu0N, 0.)*(1. - sat1(br*st/max(mu0N, .05)));   // las sombras reciben la luz que devuelve el terreno de alrededor
      res += col*uBriC*max(dot(n, uBri.xyz)*.7+.3*max(dot(N,uBri.xyz),0.), 0.)*uBri.w;
    #endif

    #ifdef TIERRA
    {
      vec3 cielo = uLuz*sol*vec3(.050,.092,.165)*smoothstep(-.12,.35,mu0N); res += col*cielo;
      vec3 S = solEnAire(uAt0.x + .5, mu0N)*uLuz*sol;
      /* océano: reflejo especular del Sol sobre olas y brillo del cielo en el borde */
      if (agua > .02) { float rg = .125 + .05*ruido(q*60.); vec3 H = normalize(L - V); float nh = max(dot(N,H),0.), F = .02 + .98*pow(1.-max(dot(H,-V),0.),5.), nv = max(dot(N,-V),.02), fv = pow(1.-nv,5.);
        vec3 gl = S*ggx(nh, rg)*F*.25/max(mix(max(mu0N,0.)*nv, max(max(mu0N,0.),nv), .5), .06)*smoothstep(-.02,.1,mu0N); res = mix(res, res*(1.-fv*.5) + gl + cielo*(.22+1.5*fv), agua); }
      /* nubes con paralaje, sombra sobre el suelo y volumen sugerido por la densidad */
      float al = 0.; vec3 lz = vec3(0.);
      if (uVerNubes > 0.) {
        vec3 Q1 = normalize((P - V*(9./max(dot(N,-V),.10)))/uRad); vec2 u1 = uvDe(Q1, normalize(Q1/uRad)) + vec2(uNubDesp,0.); vec2 e = vec2(dot(L,E), -dot(L,T))*vec2(1./max(length(N.xy),.12),2.)*.00042;
        al = textureGrad(uNubes, u1, dx, dy).r; float a2 = textureGrad(uNubes, u1 + e, dx, dy).r, a3 = textureGrad(uNubes, u1 + e*3.2, dx*2., dy*2.).r;
        if (pr < .0016) { float w = smoothstep(.0016,.0003,pr), d = fbm(Q1*620., 4); al = sat1(al + d*w*.55*al*(1.3-al)); }
        al = sat1(al*1.12); vec3 Q2 = normalize((P + L*(9./max(mu0N,.16)))/uRad); float so = textureLod(uNubes, uvDe(Q2, normalize(Q2/uRad)) + vec2(uNubDesp,0.), 1.+log2(max(1., pix/ (40000./float(textureSize(uNubes,0).x))))).r;
        res *= 1. - .62*sat1(so*1.2)*smoothstep(-.02,.15,mu0N);
        float vol = clamp(1. + 1.5*(al-a2) + .7*(al-a3), .5, 1.35); lz = (S*(.16+.84*max(mu0N,0.))*vol*.80 + cielo*1.15 + uLuz*rojo*.5 + uAmb);
        res = mix(res, lz*mix(.80,.92,al), al*uVerNubes);
      }
      /* noche: ciudades (tapadas en parte por las nubes) y relámpagos */
      float no = smoothstep(.06, -.14, mu0N) + (1.-sol)*.9*smoothstep(.0,.2,mu0N); if (no > 0.) { vec3 ci = textureGrad(uNoche, uv, dx, dy).rgb; ci = luces(uv, dx, dy, ci*vec3(1.05,.88,.62), pr); res += ci*1.9*no*(1.-.82*al*uVerNubes);
        if (al > .45 && uSeg >= 0.) { vec2 g = vec2(130.,64.), c = floor(uv*g); float t = floor(uSeg*5.), a = azar1(c + t*vec2(17.,31.)), z = step(.9988, a)*smoothstep(.6,.35,abs(N.z)); if (z > 0.) { vec2 f = fract(uv*g) - .3 - .4*vec2(azar1(c+3.), azar1(c+5.)); res += vec3(.55,.62,1.)*.75*no*al*exp(-dot(f,f)*46.); } } }
      /* auroras vistas desde arriba */
      if (uSeg >= 0.) { ${GL.auroraUso || ''} }
    }
    #endif

    #ifdef AIRE                                                  // perspectiva aérea entre la cámara y el suelo
    if (uAire > 0.) {
      vec3 e = uAt0.x/uRad, A = P*e, W = normalize(V*e); float r = max(length(A), uAt0.x + .001); A *= r/length(A); float b = dot(A, W), len = b + 0.; float cc = r*r - uAt0.y*uAt0.y, D = b*b - cc; len = min(b + sqrt(max(D, 0.)), max(length(A - uCam*e), .01)); vec3 tr, sc = dispersar(A - W*len, W, len, L, 16, 1.5, tr);
      res = res*mix(vec3(1.), tr, uAire) + sc*uLuz*(sol*.92 + .08)*uAire;
    }
    #endif
    #ifdef TIERRA
      res *= vec3(.955, 1., 1.085);                              // balance de blancos: las nubes se ven blancas, como en una foto
    #endif
    #ifdef EXO
      vec3 em; if (uEmis.w > 0.) {                                                // mundo de lava: océano de magma en la cara de día y grietas en la de noche
          vec3 w = q + .22*vec3(fbm(q*3., 3), fbm(q*3.+7., 3), fbm(q*3.+13., 3)); float g = pow(1.-abs(ruido(w*6.)), 18.) + .7*pow(1.-abs(ruido(w*15.+4.)), 20.) + .45*pow(1.-abs(ruido(w*38.)), 22.)*smoothstep(.02,.004,pr), m = smoothstep(.30, .85, mu0N + .30*fbm(w*4., 5)), pl = smoothstep(-.10, .30, fbm(w*9., 5));
          em = uEmis.rgb*(g*mix(.10, .9, smoothstep(-.5,.5,mu0N))*(.4+.9*max(ruido(w*2.2)+.3,0.)) + m*(.35+.95*pl)) + vec3(.9,.55,.12)*m*pl*pl*.5; }
        else em = uEmis.rgb*(.75 + .5*ruido(vec3(q.xy*2., q.z*14.)))*(.30 + .70*sqrt(max(mu0N, 0.)));
      if (uEmis.w < 0.) { vec3 w = q*vec3(1.,1.,1.7); float a = fbm(w*2.2 + 1.3*fbm(w*3.1 + uProc_s, 4), 6), nb = smoothstep(-.02, .42, a - .30*(1.+uEmis.w) + .10*abs(q.z)); res = mix(res, uLuz*vec3(.86,.88,.90)*(max(mu0N,0.)*.92*(1. + .5*(a-.2)) + .0015), nb*.94); }   // nubes supuestas
      res = res*uTinte + em;
    #endif
    gl_FragColor = vec4(max(res, 0.), 1.);
  }`;

  /* capa de aire vista contra el espacio (el borde brillante del planeta) */
  GL.aireV = /* glsl */`
  #include <common>
  #include <logdepthbuf_pars_vertex>
  uniform vec3 uRad, uCam; uniform mat3 uRot; uniform vec4 uAt0; varying vec3 vRel;
  void main(){ vRel = normalize(position)*uRad*(uAt0.y/uAt0.x)*1.004 - uCam; vec4 mv = vec4(mat3(viewMatrix)*(uRot*vRel), 1.); gl_Position = projectionMatrix*mv;
    #include <logdepthbuf_vertex>
  }`;
  GL.aireF = GL.base + GL.eclipse + /* glsl */`
  #include <logdepthbuf_pars_fragment>
  ${GL.atmosfera} ${GL.atmosferaUso}
  uniform vec3 uRad, uCam, uSol, uLuz; uniform float uAire, uSeg; uniform vec4 uOcl[4]; uniform int uNOcl; uniform vec3 uMag; varying vec3 vRel;
  #ifdef TIERRA
    ${GL.aurora}
  #endif
  void main(){
    #include <logdepthbuf_fragment>
    vec3 e = uAt0.x/uRad, V = normalize(vRel), C = uCam*e, W = normalize(V*e); float tc = dot(C, W); vec3 Q = C - W*tc; float b2 = dot(Q,Q), h = uAt0.y*uAt0.y - b2; if (h <= 0.) discard; h = sqrt(h); if (tc >= h) discard;
    bool den = tc > -h; vec3 A = den ? C : Q - W*h, tr; float len = den ? h - tc : 2.*h; vec3 s = dispersar(A, W, len, uSol, 30, 1.9, tr); float sol = 1.;   // den: la cámara está dentro del aire
    if (den && uNOcl > 0) { sol = 0.; for (int k = 0; k < 4; k++) { float u = (float(k)+.5)/4., v = 1.; vec3 X = (C + W*len*u*u)/e; for (int i = 0; i < 4; i++) { if (i >= uNOcl) break; v *= solVisible(X, uOcl[i].xyz, uOcl[i].w, uSol, uSolAng); } sol += v*(k == 0 ? .52 : k == 1 ? .27 : k == 2 ? .14 : .07); } sol = sol*.975 + .025; }
    else { for (int i = 0; i < 4; i++) { if (i >= uNOcl) break; sol *= solVisible(Q/e, uOcl[i].xyz, uOcl[i].w, uSol, uSolAng); } sol = sol*.95 + .05; }
    vec3 c = s*uLuz*sol*uAire;
    #ifdef TIERRA
      c *= vec3(.955, 1., 1.085);
    #endif
    float a = (1. - dot(tr, vec3(.3333)))*uAire;
    #ifdef TIERRA
      if (uSeg >= 0.) { ${GL.auroraLimbo || ''} }
    #endif
    gl_FragColor = vec4(c, a);
  }`;
})(SS);
