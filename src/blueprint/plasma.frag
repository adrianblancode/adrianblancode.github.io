varying vec2 vUv;
uniform float time;
uniform float unlock;
uniform vec2 anchor;
uniform float artwork;

float hash(vec2 p) {
  vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noiseAt(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
             mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y) - .5;
}

// Rotate each octave to avoid a visible grid as the cloud expands.
float mist(vec2 p, float t) {
  float density = 0.;
  float weight = .62;
  for (int i = 0; i < 5; i++) {
    density += weight * noiseAt(p + vec2(t,-.6*t));
    p = mat2(1.6,1.2,-1.2,1.6)*p + 13.1;
    t *= -.82;
    weight *= .49;
  }
  return density;
}

float glow(float x) { return exp(-x*x); }

void main() {
  vec2 p = (vUv-.5)*vec2(1.,1.8);
  // Leave space under the clock, then ease back to the OLED focal point.
  p -= mix(vec2(0.,.14), anchor*artwork, unlock);
  float t = time*.15;
  vec2 drift = vec2(.31*sin(t),.27*cos(1.3*t));
  vec2 q = vec2(p.x-.42*p.y, p.y+.56*p.x);
  vec2 flow = vec2(mist(q*1.7+drift,t), mist(1.8*q-drift+5.,-t));
  float haze = mist(3.*q+1.4*flow,t);
  float cloud = mist(5.*q+2.*flow+.6*haze,-t);
  // Keep the boundary of the two temperatures near the emitter field.
  float radius = length(p);
  float d = q.y + (.32*flow.y+.17*haze+.072*cloud)*smoothstep(0.,.32,radius);
  float depth = .82 + .67*haze + .36*cloud;
  float cold = glow((d+.12)/.245)*glow((q.x+.15-.13*sin(t))/.54);
  float heat = glow((d-.08)/.19)*glow((q.x-.13-.09*cos(t))/.32);
  vec3 sky = vec3(.095,.205,.48)*glow((d+.14)/.51);
  sky += vec3(.06,.4,.45)*cold;
  sky += vec3(.42,.52,.65)*cold*cold*(.62+flow.x);
  vec3 fire = vec3(.78,.205,.12)*heat + vec3(.34,.27,.15)*heat*heat;
  fire += vec3(.19,.035,.075)*glow((d-.16)/.36);

  // The left and upper emitters are cool, the lower right runs hot.
  float core = glow(radius/.12);
  float edge = mix(d, p.x+.56*p.y, core);
  float width = mix(.16,.032,core);
  vec3 mistLight = mix(sky,fire,smoothstep(-width,width,edge));
  mistLight += vec3(.4,.32,.41)*glow(edge/width)*glow(q.x/.39);
  float fade = 1.-smoothstep(.40,.89,abs(p.y));
  gl_FragColor = vec4(depth*mistLight*fade,1.);
}
