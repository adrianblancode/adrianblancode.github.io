import {
  DataTexture, EquirectangularReflectionMapping, FloatType,
  LinearFilter, RGBAFormat,
} from 'three'

// A small procedural studio map. The alternating dark and bright strips are
// reflected along the machined edges as the device turns.
export function studio() {
  const width = 512, height = width / 2
  const pixels = new Float32Array(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = x / width, v = y / height
      let light = .028 + .08 * v
      if (v > 0.76) light = 1.55
      if (v < 0.23) light = .32
      if (u > 0.48 && u < 0.53) light = 4
      if (u > 0.06 && u < 0.22 && v > 0.3) light = 1.8
      if (u > 0.65 && u < 0.82 && v > 0.5) light = .45
      if (u > 0.86 && u < 0.93 && v > 0.2 && v < 0.7) light = 3.2
      if (v > 0.32 && v < 0.36) light = 1.65
      if (v > 0.59 && v < 0.625) light *= 0.12
      // Raking strip lights break up the reflection on long straight rails.
      const diagonal = u + .36 * v
      if (diagonal > 1.03 && diagonal < 1.105) light = .08
      if (diagonal > .37 && diagonal < .415) light = 1.83
      if (diagonal > .94 && diagonal < .956) light = 4
      light *= .82 + .52 * Math.cos(11 * v - 23 * u)
      const i = (width * y + x) * 4
      pixels[i] = light * 0.97
      pixels[i + 1] = light
      pixels[i + 2] = light * 1.05
      pixels[i + 3] = 1
    }
  }
  const map = new DataTexture(pixels, width, height, RGBAFormat, FloatType)
  map.mapping = EquirectangularReflectionMapping
  map.magFilter = map.minFilter = LinearFilter
  map.needsUpdate = true
  return map
}
