/* =====================================================================
   SHADERS COMUNES — trozos de GLSL que comparten todos los cuerpos
   ===================================================================== */
(function (SS) {
  'use strict';
  const GL = SS.GL = {};

  /* constantes, azar entero (igual en todas las tarjetas) y ruido con gradiente analítico */
  GL.base = /* glsl */`
  #define PI 3.14159265359
  #define TAU 6.28318530718
  #define sat1(x) clamp(x, 0., 1.)
  uvec3 pcg3(uvec3 v){ v = v*1664525u + 1013904223u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; v ^= v >> 16u; v.x += v.y*v.z; v.y += v.z*v.x; v.z += v.x*v.y; return v; }
  vec3 azar3(vec3 c){ return vec3(pcg3(uvec3(ivec3(c) + 1048576))) * (1./4294967296.); }
  float azar1(vec2 c){ return float(pcg3(uvec3(ivec3(ivec2(c), 7) + 1048576)).x) * (1./4294967296.); }
  /* ruido de valor: xyz = gradiente, w = valor en -1..1 */
  vec4 ruidoG(vec3 p){
    vec3 i = floor(p), f = p - i, u = f*f*f*(f*(f*6.-15.)+10.), du = 30.*f*f*(f*(f-2.)+1.);
    float a = azar3(i).x, b = azar3(i+vec3(1,0,0)).x, c = azar3(i+vec3(0,1,0)).x, d = azar3(i+vec3(1,1,0)).x;
    float e = azar3(i+vec3(0,0,1)).x, g = azar3(i+vec3(1,0,1)).x, h = azar3(i+vec3(0,1,1)).x, k = azar3(i+vec3(1,1,1)).x;
    float k1 = b-a, k2 = c-a, k3 = e-a, k4 = a-b-c+d, k5 = a-c-e+h, k6 = a-b-e+g, k7 = -a+b+c-d+e-g-h+k;
    return vec4(2.*du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z, k2+k5*u.z+k4*u.x+k7*u.z*u.x, k3+k6*u.x+k5*u.y+k7*u.x*u.y),
      -1.+2.*(a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z));
  }
  float ruido(vec3 p){ return ruidoG(p).w; }
  const mat3 GIRO = mat3(0.,.8,.6, -.8,.36,-.48, -.6,-.48,.64);
  float fbm(vec3 p, int n){ float a = .5, s = 0.; for (int i = 0; i < n; i++){ s += a*ruido(p); p = GIRO*p*2.03 + 1.7; a *= .5; } return s; }
  /* cráteres de una octava: xyz = gradiente de la altura, w = altura (en unidades de celda) */
  vec4 crateres(vec3 p, float cantidad){
    vec3 i0 = floor(p - .5); vec4 s = vec4(0.);
    for (int k = 0; k < 8; k++){
      vec3 c = i0 + vec3(k & 1, (k >> 1) & 1, (k >> 2) & 1), h = azar3(c); if (h.z > cantidad) continue;
      vec3 q = p - (c + .5 + (h - .5)*vec3(.55,.55,.55/max(cantidad,.3))); float r = .13 + .30*h.x*h.x, d = length(q), x = d/r; if (x > 2.2) continue;
      float prof = r*.34, hh, dh;
      if (x < 1.) { hh = prof*(x*x*1.25 - 1.); dh = prof*2.5*x; float pl = smoothstep(.0,.45,x); hh = mix(-prof*.92, hh, pl); dh *= pl; }
      else { float e = exp(-(x-1.)*3.6); hh = prof*.25*e; dh = -prof*.25*3.6*e; }
      s += vec4(q/max(d,1e-4)*dh/r, hh);
    }
    return s;
  }
  vec3 aLineal(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
  float luma(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
  `;

  /* fracción visible del Sol desde P cuando lo tapa una esfera (umbra, penumbra y eclipse anular) */
  GL.eclipse = /* glsl */`
  float solVisible(vec3 P, vec3 c, float r, vec3 L, float as){
    vec3 d = c - P; float D = length(d); d /= D; float cs = dot(d, L); if (cs <= 0. || D <= r*1.0001) return 1.;
    float ao = asin(min(r/D, 1.)), sep = asin(min(length(cross(d, L)), 1.));
    if (sep >= ao + as) return 1.;
    if (sep <= abs(ao - as)) return ao >= as ? 0. : 1. - (ao*ao)/(as*as);
    float a2 = as*as, b2 = ao*ao, x = (sep*sep + a2 - b2)/(2.*sep), y = sqrt(max(a2 - x*x, 0.));
    float ar = a2*acos(clamp(x/as,-1.,1.)) + b2*acos(clamp((sep-x)/ao,-1.,1.)) - sep*y;
    return sat1(1. - ar/(PI*a2));
  }
  `;

  /* mapeo esfera <-> mapa cilíndrico, con derivadas sin costura y detalle conservado en los polos */
  GL.mapa = /* glsl */`
  vec2 uvDe(vec3 q, vec3 N){ return vec2(atan(q.y, q.x)/TAU + .5, .5 - asin(clamp(N.z,-1.,1.))/PI); }
  void derivadas(vec2 uv, out vec2 dx, out vec2 dy){
    dx = dFdx(uv); dy = dFdy(uv); dx.x -= floor(dx.x+.5); dy.x -= floor(dy.x+.5);
    float v = max(length(vec2(dx.y,dy.y)), 1e-7)*8., u = length(vec2(dx.x,dy.x)); if (u > v) { dx.x *= v/u; dy.x *= v/u; }
  }
  float dec1(float v){ float t = v*2. - 1.; return sign(t)*pow(abs(t), 1.6666667)*.8; }
  vec2 pendientes(sampler2D t, vec2 uv, vec2 dx, vec2 dy){
    float y = clamp(uv.y, .0015, .9985)*.5; vec2 ex = vec2(1.,.5);
    return vec2(dec1(textureGrad(t, vec2(uv.x, y), dx*ex, dy*ex).r), dec1(textureGrad(t, vec2(uv.x, y+.5), dx*ex, dy*ex).r));
  }
  `;

  /* atmósfera: dispersión de Rayleigh y Mie con absorción, tablas de transmitancia y de dispersión múltiple.
     Todo ocurre en un espacio donde el planeta es una esfera de radio uAt0.x (se corrige el achatamiento). */
  GL.atmosfera = /* glsl */`
  uniform vec4 uAt0;            // radio del suelo, radio superior, escala Rayleigh, escala Mie (km)
  uniform vec4 uAt1;            // g de Mie, centro y semiancho de la capa absorbente, diferencia de g entre rojo y azul
  uniform vec3 uBR, uBM, uBA, uBO; // Rayleigh, Mie dispersión, Mie absorción, capa absorbente (1/km)
  void medio(float h, out vec3 r, out vec3 m, out vec3 e){
    h = max(h, 0.); r = uBR*exp(-h/uAt0.z); float dm = exp(-h/uAt0.w); m = uBM*dm; e = r + m + uBA*dm + uBO*max(0., 1. - abs(h - uAt1.y)/uAt1.z);
  }
  float haciaTope(float r, float mu){ return max(0., -r*mu + sqrt(max(0., r*r*(mu*mu-1.) + uAt0.y*uAt0.y))); }
  vec2 uvTrans(float r, float mu){
    float H = sqrt(uAt0.y*uAt0.y - uAt0.x*uAt0.x), rho = sqrt(max(0., r*r - uAt0.x*uAt0.x)), d = haciaTope(r, mu), a = uAt0.y - r, b = rho + H;
    return vec2(sat1((d-a)/max(b-a,1e-4)), sat1(rho/H));
  }`;
  GL.atmosferaUso = /* glsl */`
  uniform sampler2D uTrans, uMulti; uniform float uSolAng;
  vec3 solEnAire(float r, float mu){       // luz solar que llega a una altura, con ocaso suave
    float mh = -sqrt(max(0., 1. - (uAt0.x*uAt0.x)/(r*r))), v = smoothstep(-max(uSolAng,.0045), max(uSolAng,.0045), mu - mh);
    return v <= 0. ? vec3(0.) : texture(uTrans, uvTrans(r, max(mu, mh))).rgb*v;
  }
  /* integra desde A (dirección V, longitud total len). Devuelve luz dispersada; tr = transmitancia */
  vec3 dispersar(vec3 A, vec3 V, float len, vec3 L, int n, float foco, out vec3 tr){
    float cs = dot(V, L), pr = 3./(16.*PI)*(1.+cs*cs); vec3 g = uAt1.x + uAt1.w*vec3(-1.,0.,1.), pm = 3./(8.*PI)*((1.-g*g)*(1.+cs*cs))/((2.+g*g)*pow(max(1.+g*g-2.*g*cs,vec3(1e-4)),vec3(1.5)));
    vec3 s = vec3(0.); tr = vec3(1.); float tp = 0.; float ca = clamp(-dot(A,V)/max(len,1e-4), 0., 1.);
    for (int i = 0; i < n; i++){
      float u = (float(i)+1.)/float(n), w;                     // más muestras cerca del punto más bajo del rayo
      float x = (u - ca); w = ca + (x > 0. ? pow(x/max(1.-ca,1e-3), foco)*(1.-ca) : -pow(-x/max(ca,1e-3), foco)*ca);
      float t1 = w*len, dt = t1 - tp, t = .5*(t1+tp); tp = t1; if (dt <= 0.) continue;
      vec3 X = A + V*t; float r = length(X), mu = dot(X, L)/r; vec3 dr, dm, de; medio(r - uAt0.x, dr, dm, de);
      vec3 S = (dr*pr + dm*pm)*solEnAire(r, mu) + (dr + dm)*texture(uMulti, vec2(mu*.5+.5, sat1((r-uAt0.x)/(uAt0.y-uAt0.x)))).rgb;
      vec3 k = exp(-de*dt); s += tr*S*(1.-k)/max(de, vec3(1e-9)); tr *= k;
    }
    return s*PI;                                   // misma unidad que el suelo: radiancia·π/irradiancia
  }
  `;

  /* anillos: opacidad (normal al plano) y color según la distancia al centro */
  GL.anillos = /* glsl */`
  uniform sampler2D uAnillo; uniform vec4 uAni;      // radio interior, exterior, opacidad máx., activo
  vec4 anilloEn(float r, float dr){ float x = (r-uAni.x)/(uAni.y-uAni.x); if (x < 0. || x > 1.) return vec4(0.); float d = max(dr,0.)/(uAni.y-uAni.x); return textureGrad(uAnillo, vec2(x,.5), vec2(d,0.), vec2(0.)); }
  float tauDe(float a){ return a*a*uAni.z; }
  `;
  /* auroras: óvalos alrededor de los polos magnéticos, desplazados hacia el lado nocturno */
  GL.aurora = /* glsl */`
  vec3 aurora(vec3 d, vec3 L, float seg){
    vec3 s = vec3(0.); float no = smoothstep(.04, -.30, dot(d, L)); if (no <= 0. || abs(d.z) < .72) return s; vec3 pm = normalize(uMag*sign(d.z) - L*.07);
    float cl = degrees(acos(clamp(dot(d, pm), -1., 1.))); if (cl > 34.) return s; vec3 e1 = normalize(cross(pm, vec3(.1,1.,.2))), e2 = cross(pm, e1); float az = atan(dot(d,e2), dot(d,e1)); vec3 c = vec3(cos(az), sin(az), seg*.012);
    float os = 21.5 + 2.2*ruido(c*2.2) + 1.1*ruido(c*vec3(6.,6.,2.)+3.), x = (cl - os), b = exp(-x*x/.55)*(.6+.8*ruido(c*vec3(3.,3.,5.)+9.)) + .28*exp(-x*x/9.); float ry = .62 + .38*ruido(vec3(c.xy*46., seg*.10));
    float w = max(0., b*ry)*no; return vec3(.10,.95,.38)*w + vec3(.75,.12,.30)*w*smoothstep(.0,-1.6,x)*.35;
  }`;
  GL.auroraUso = `vec3 dA = normalize((P - V*(115./max(dot(N,-V), .12)))/uRad); res += aurora(dA, L, uSeg)*.085/max(dot(N,-V), .22);`;
  GL.auroraLimbo = `for (int k = 0; k < 2; k++) for (int j = 0; j < 3; j++) { float rA = uAt0.x + (j == 0 ? 105. : (j == 1 ? 150. : 230.)); if (b2 < rA*rA) { float t = sqrt(rA*rA - b2); if ((k == 0 ? -t : t) <= tc) continue; vec3 X = (Q + W*(k == 0 ? -t : t))/rA; vec3 au = aurora(X, uSol, uSeg); c += (j == 0 ? au*.055 : (j == 1 ? au*.026 : vec3(.8,.12,.22)*luma(au)*.022))*min(rA/max(t,1.), 6.); } }`;
  GL.vertPantalla = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
})(SS);
