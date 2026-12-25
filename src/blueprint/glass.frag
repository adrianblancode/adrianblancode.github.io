varying vec2 vUv;
uniform float time;
uniform float turn;
uniform float assemble;
uniform float unlock;
uniform vec2 pointer;

mat2 rotate(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}

float strip(float x, float width) {
  float d = x / width;
  return 1. / (1. + d*d);
}

vec3 splitLight(float x, float width) {
  vec3 d = x / width + vec3(.56,0.,-.56);
  return 1. / (1. + d*d);
}

const vec3 ink = vec3(8.,11.,18.) / 255.;
const vec3 steel = vec3(.44,.64,.92);
const vec3 ice = vec3(.87,.96,1.);
const vec3 fire = vec3(1.,.104,.026);

// Orthographic projection through a twisted stack of cover glass.
// Each plane has the proportions and corner radius of the actual display.
// Work from the far face to the eye so every edge shows through the next.
vec3 stack(vec2 p, vec3 color, float pixel) {
  float t = time * .52;
  float release = sin(unlock * 3.141593);
  vec2 aim = pointer * unlock;
  float phase = .29 * sin(t) + .36 * turn + .54 * aim.x;
  float tilt = .43 + .085 * sin(.63*t) + .16 * release - .15 * aim.y;
  float depth = sqrt(1. - tilt*tilt);
  float spacing = .51 + .1 * release + .28 * (1.-assemble);
  float twist = 1.39 + .56 * cos(.74*t) + .62 * unlock - .56 * aim.x;
  vec2 q = rotate(-.54 - .095*sin(.6*t) + .12*unlock + .18 * aim.y) * p;
  float sweep = .14*sin(t*1.67) + .16 * turn + .086 * aim.x;

  const int count = 15;
  mat2 stepAngle = rotate(twist / float(count-1));
  mat2 r = rotate(phase - .1 - twist * .5);
  for (int i = 0; i < count; ++i) {
    float z = float(i) / float(count-1) - .5;
    if (i > 0) r *= stepAngle;
    vec2 uv = r * vec2(q.x, (q.y + z * spacing * depth) / tilt);
    vec2 d = abs(uv) - vec2(.318,.127);
    vec2 corner = max(d,0.);
    float edge = length(corner) + min(0.,max(d.x,d.y)) - .042;
    if (edge > .09) continue;
    vec2 n = (step(0.,uv)*2.-1.) * normalize(max(d,vec2(.0001)));
    vec2 normal = n * r;
    float slope = length(normal * vec2(1., 1./tilt));
    float dist = edge / slope;
    float cover = 1. - smoothstep(-pixel, pixel, dist);

    // A long cold softbox and a short red light travel in opposite
    // directions. The curved bevel bends both around the radiused ends.
    float x = uv.x + uv.y*.48 + z*.17;
    float band = x + .185 - sweep;
    float red = x - .226 + sweep*.61;
    float white = strip(band,.071) + .93*strip(band+.125,.022);
    float warm = strip(red,.092);
    float bevel = strip(dist+.004, .004);
    vec3 face = normalize(vec3(0.,-depth,tilt) + bevel * vec3(normal,0.));
    vec3 ray = refract(vec3(0.,0.,-1.),face,.67);
    float bend = .16 * ray.x + .042 * ray.y;
    vec3 surface = vec3(.026,.043,.07);
    surface += steel * .56 * strip(band+bend,.089);
    surface += splitLight(band + bend + .105, .009) * ice * .47;
    surface += fire * .77 * strip(red - bend,.055);
    surface += vec3(.87,.38,.16) * strip(red - bend - .05,.012);
    surface += ice * .53 * strip(x + .68 - unlock*1.36, .12) * release;

    float glint = strip(normal.x-.48,.16) + strip(normal.x+.81,.14);
    vec3 rim = steel * .26 + ice * white + fire * warm * 1.59;
    rim *= .82 + 1.2*glint;
    float w = max(.00135, pixel*.61);
    vec3 line = splitLight(dist,w) + .5*splitLight(dist + .009,w*.83);
    color = mix(color, color*.53 + surface*.52, cover);
    color *= 1. - .84 * strip(dist+.005,.0028);
    float halo = strip(dist,.016)*(1.-smoothstep(.032,.09,edge));
    color += rim * (line + .15*bevel + .085*halo);
  }
  return color;
}

void main() {
  // Leave room above and below the panes for the reflected light to fall off.
  vec2 p = (vUv-.5)*vec2(1.,1.36);
  float pixel = fwidth(p.x);
  float haze = dot(p,p);
  vec3 color = ink + vec3(.067,.097,.148)*exp(-5.3*haze);
  color += vec3(.14,.021,.012)*exp(-16.*dot(p-.21,p-.21));
  color = stack(p,color,pixel);
  vec3 excess = max(color-.71,0.);
  color = min(color,.71)+excess/(1.+2.95*excess);
  float fade = smoothstep(.43,.67,abs(p.y));
  gl_FragColor = vec4(mix(max(color-ink,0.),vec3(0.),fade),1.);
}
