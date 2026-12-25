varying vec2 screenUV;
uniform vec2 anchor;
uniform float time;
uniform float zoom;
uniform float assemble;
uniform float reveal;
uniform sampler2D plasmaMap;
uniform sampler2D pulseMap;
uniform vec4 pulseBounds;
uniform float artwork;
uniform float pixelRatio;
uniform sampler2D braceMap;

const vec2 viewingAngle = vec2(.216, -.096);
const vec3 ink = vec3(8.,11.,18.) / 255.;
const float pitch = 1. / float(GLYPH_UNITS);

float glow(float x) { return exp(-x*x); }

// Moving highlights for the exposed OLED emitters inside the braces.
vec3 braceLight(vec2 uv) {
  float t = time*.52;
  vec2 aim = viewingAngle*zoom;
  vec2 center = vec2(.64+.12*sin(t), .34+.09*cos(t*.81));
  vec2 p = uv - center;
  p.x += (.42+.09*cos(t))*uv.y*uv.y;
  float radius = length(p);
  vec2 n = p / max(.001,radius);
  float d = radius-length(center)-.012*sin(t*1.35);
  float arc = n.x-n.y+.39;
  float flute = 96.*(uv.x+.12*uv.y-.28*uv.y*uv.y+.034*sin(4.*uv.y+t));
  float slope = sin(flute);
  float ridge = .5+.5*cos(flute);
  float bend = (.032+.024*smoothstep(-.05,.12,d))*slope*smoothstep(.008,.13,abs(d));
  float u = d + bend;
  float glint = glow((ridge-.94)/.062);
  float drift = .26*sin(t*.89) + .09*aim.x;
  float spec = glow((arc-drift+.35*slope)/.8);

  vec3 cobalt = vec3(.10,.28,.84);
  vec3 pearl = vec3(.76,.92,1.);
  vec3 ember = vec3(1.,.15,.048);
  vec3 sky = vec3(.05,.11,.34)*glow((uv.y+.06)/.43);
  vec3 glass = cobalt * (.32+.63*spec) * glow((u-.128)/.092);
  glass += pearl * (.24+.78*spec) * glow((u-.048)/.048);
  glass += vec3(.38,.14,.95)*glow((u-.22)/.15)*(.07+.22*ridge);
  glass += pearl * .39*glint*glow((d-.11)/.11)*spec;
  glass *= .6 + .4*ridge;
  glass *= smoothstep(-.032,.04,d);

  float hot = glow((arc+drift)/.77);
  vec3 core = ember*(.04+.96*hot)*glow((u+.068)/.075);
  core += vec3(1.,.52,.23)*hot*glow((u+.026)/.036);
  core += vec3(.24,.016,.044)*glow((u+.11)/.14)*ridge;
  core += vec3(1.,.52,.34)*glint*glow((d+.09)/.14)*(.16+.27*hot);
  core *= 1.-smoothstep(-.05,.05,d);
  vec3 edge = mix(ember,pearl,smoothstep(-.03,.024,d));
  edge *= (.23+.48*spec)*glow(d/.024)+.45*glow(d/.0035);
  float reflection = glow((d-.034-.014*slope)/.005);
  vec3 c = sky + glass + core + edge + pearl*.26*reflection*spec;
  return c * smoothstep(-.52,-.20,uv.y)*(1.-smoothstep(.39,.92,uv.y));
}

// The red channel stores signed square-root distance in the original glyph.
float brace(vec2 p) {
  vec2 uv = vec2(.206 - p.x, p.y) / (.601 * vec2(.858, 1.25)) + .5;
  float d = (textureLod(braceMap, uv, 0.).r * 255. - 128.) / 127.;
  return (d * abs(d) * (63./480.) - .015) * .601;
}

float coverage(vec2 cell) {
  cell.x = abs(cell.x);
  return 1. - smoothstep(-.5*pitch, .5*pitch, brace(cell * pitch));
}

// A softly rounded square viewed on its diagonal.
float diamond(vec2 p) {
  vec2 q = abs(p) - .68;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) + .68;
}

vec3 emitter(float radius, float aa, vec3 tint, vec3 core, float bloom) {
  float body = 1. - smoothstep(.96 - aa, .96 + aa, radius);
  float shine = .65*glow(radius*1.42) + .21*glow((radius-.8)/.13);
  float light = .24*glow(.86*radius) + .055*glow(.49*radius);
  return mix(tint, core, shine)*body + tint*light*mix(body,1.,bloom);
}

// Use one exposure for all channels until the final highlights develop.
vec3 exposedLight(vec3 sampleLight, float bloom) {
  float peak = max(sampleLight.r,max(sampleLight.g,sampleLight.b));
  float cool = sampleLight.b / (.33+peak);
  vec3 highlights = vec3(1.23,1.29,1.39) + cool*vec3(.03,.37,.31);
  return sampleLight * mix(vec3(1.38),highlights,bloom) / (.33+peak);
}

// Each aperture, including its optical spill, shares a single pulse.
float pulse(vec2 centre) {
  ivec2 address = ivec2(floor(centre * vec2(1.,2.) + vec2(.25,.5)));
  return texelFetch(pulseMap, address + textureSize(pulseMap, 0)/2, 0).r;
}

// Red and blue alternate on a diagonal lattice. Smaller green emitters
// sit between them. The encoded light is shared by a 2 x 2 group.
vec3 subpixels(vec2 cell, vec3 power, float dim, float footprint, float d, float bloom, vec3 wake) {
  const mat2 diagonal = mat2(1.,1.,1.,-1.);
  vec2 grid = .5 * (diagonal * cell);
  vec2 r = fract(grid + .5) - .5;
  vec2 b = fract(grid) - .5;
  vec2 g = fract(cell) - .5;
  float red = diamond(r * (1.4142 / .306));
  float blue = diamond(b * (1.4142 / .344));
  float green = length((diagonal * g) * .7071 / vec2(.184, .237));
  // Sample the outline at the individual apertures within each group.
  vec3 mask = vec3(0.);
  if (d < .024) {
    mask = vec3(coverage(cell-diagonal*r),coverage(cell-g),coverage(cell-diagonal*b));
  }
  vec3 drive = power * (1.-dim*(1.-mask));
  if (any(greaterThan(wake,vec3(0.)))) {
    vec3 pulses = vec3(pulse(cell-diagonal*r), pulse(cell-g), pulse(cell-diagonal*b));
    // Brighten the existing colour on the braces. Elsewhere the trail
    // uses the last visible frame of the wallpaper.
    drive += pulses * mix(wake, .23*drive, mask);
  }
  float aa = max(.08, footprint*1.7);
  vec3 color = drive.r * emitter(red, aa, vec3(1., .18, .074), vec3(1., .526, .36), bloom)
       + drive.g * emitter(green, aa*1.45, vec3(.15, .925, .45), vec3(.58, 1., .76), bloom)
       + drive.b * emitter(blue, aa, vec3(.18, .41, 1.), vec3(.57, .83, 1.), bloom);

  float radius = min(green,min(red,blue));
  vec2 local = radius == green ? g : diagonal * (red < blue ? r : b);
  float edge = glow((radius-1.10)/(.14 + aa*.48));
  float facing = clamp(.43 - dot(local,vec2(.82,1.52)), 0., 1.);
  // Only powered apertures contribute to the fixed internal reflection.
  vec2 shift = .29*viewingAngle - .22*cell*pitch;
  vec2 reflected = grid - .5*(diagonal*shift);
  vec2 rr = fract(reflected+.5)-.5;
  vec2 gg = fract(cell-shift)-.5;
  vec2 bb = fract(reflected)-.5;
  vec3 scatter = exp(-vec3(19.*dot(rr,rr), 14.*dot(gg,gg), 16.*dot(bb,bb)));
  color += .105*bloom*drive*drive*scatter;
  return color + drive * edge * facing * .052 * bloom;
}

// At intermediate sizes the individual apertures alias. Keep only the
// lattice frequencies that fit below the display's Nyquist limit.
vec3 filteredArray(vec2 c, vec3 lightLevel, float footprint) {
  float diagonal = c.x*c.y;
  float second = 1.-smoothstep(.19,.39,footprint);
  float axes = dot(c,c)-1.;
  float rb = 1.+.84*second*axes;
  float split = (.95+.84*second)*diagonal;
  vec3 weight = vec3(rb+split, 1.-second*axes, rb-split);
  vec3 drive = lightLevel * weight;
  return drive.r*vec3(.16,.046,.026) + drive.g*vec3(.049,.188,.107)
       + drive.b*vec3(.055,.105,.21);
}

vec3 display(vec2 p, float pixel) {
  float focus = smoothstep(.56,.84,reveal);
  // Let the apertures resolve before their light spreads beyond the glass.
  float bloom = smoothstep(.70,.97,reveal);
  vec3 color = ink + bloom * vec3(.033,.048,.075)*exp(-6.*dot(p,p));
  vec2 offset = p - vec2(.13,.21);
  color += bloom * vec3(.067,.013,.008)*exp(-18.*dot(offset,offset));

  // Include the browser's resampling of the canvas on high-DPI screens.
  float sampleWidth = pixel / pitch;
  float footprint = sampleWidth * max(1.,pixelRatio);
  float resolve = 1.-smoothstep(.39,.83,footprint);
  float detail = 1.-smoothstep(.17,.30,mix(footprint,sampleWidth,focus));
  float separation = smoothstep(.68,.88,reveal);
  bool trail = reveal == 1. && all(greaterThan(p,pulseBounds.xy)) && all(lessThan(p,pulseBounds.zw));
  bool outside = abs(p.x) > .47 || abs(p.y) > .39;
  if (reveal >= .85 && outside && !trail) return color;
  vec2 cell = p / pitch;
  vec2 block = floor((cell+.5)*.5)*2.+.5;
  // As samples resolve, evaluate the moving wallpaper at the centre of
  // each group. Below one screen pixel, use the continuous field instead.
  vec2 uv = mix(p,block*pitch,detail*separation)*artwork;
  vec2 panelUV = .5 + (uv + anchor*artwork)/vec2(1.,1.8);
  vec3 surface = vec3(0.);
  if (reveal < .85) surface = texture2D(plasmaMap,panelUV).rgb;
  if (resolve == 0. && reveal <= .55) return color + surface;

  float d = outside && reveal >= .85 ? 1. : brace(vec2(abs(p.x),p.y));
  if (reveal >= .85 && d >= .067 && !trail) return color;
  float mask = 1.-smoothstep(-.5*pitch,.5*pitch,d);
  // The brightest reflections linger for a few frames. Use the same
  // dimming for all three channels so the light keeps its local hue.
  const vec3 luma = vec3(.2126,.7152,.0722);
  float brightness = dot(surface,luma);
  float delay = .05*smoothstep(.06,.9,brightness);
  float dim = smoothstep(.55,.80,reveal-delay);
  float gain = 1.-dim*(1.-mask);
  vec3 distant = surface * gain;

  // Until the emitters separate, the grid only absorbs light. The mask
  // leaves the original wallpaper untouched inside the strokes.
  vec2 lattice = cos(3.14159265 * cell);
  float aperture = .36 - .14*lattice.x*lattice.y;
  vec3 wallpaper = distant * mix(1.,aperture,resolve);
  if (separation == 0.) return color + wallpaper;

  vec3 power = exposedLight(surface,bloom);
  // Keep the original animated lighting inside the braces.
  if (reveal > .69 && d < .067) {
    float lit = smoothstep(.69,.85,reveal) * mix(mask,1.,smoothstep(.78,.85,reveal));
    power = mix(power,exposedLight(braceLight(uv),bloom),lit);
  }
  vec3 wake = vec3(0.);
  if (trail) {
    float falloff = (1.-smoothstep(.42,.55,abs(p.x)))*(1.-smoothstep(.32,.44,abs(p.y)));
    vec3 fog = texture2D(plasmaMap,panelUV).rgb;
    wake = 1.02*falloff*exposedLight(fog,0.);
  }
  vec3 arrayLight = vec3(0.);
  if (detail < 1.) arrayLight = filteredArray(lattice,power*gain,footprint);
  if (detail > 0.) {
    arrayLight = mix(arrayLight,subpixels(cell,power,dim,sampleWidth,d,bloom,wake),detail);
  }

  // The lens also picks up spill just beyond the emissive apertures.
  float halo = .052*glow(d/.031) + .083*glow(d/.008);
  color += bloom*power*power*halo*(1.-smoothstep(.045,.067,d));
  vec3 spill = mask*bloom*.025*power;
  return color + mix(wallpaper,mix(distant,arrayLight+spill,resolve),separation);
}

void main() {
  vec2 panel = (screenUV - .5) * vec2(1.,146.5/68.5);
  vec2 p = panel / artwork - anchor;
  float pixel = max(.0001, max(length(dFdx(p)), length(dFdy(p))));

  vec3 color = display(p,pixel);
  float grain = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837)))) - .5;
  gl_FragColor = vec4((color + grain*.012)*smoothstep(0.,.49,assemble), 1.);
}
