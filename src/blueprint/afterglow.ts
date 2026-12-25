import { DataTexture, MathUtils, RedFormat, Vector4 } from 'three'

// One byte per aperture. Even rows are alternating red/blue emitters,
// odd rows are the greens offset half a cell in both directions.
export function createAfterglow(units: number) {
  const radius = 5.1 // panel cells
  const padding = Math.ceil(radius)
  const width = 2 * Math.ceil(units * .55 + padding + 1)
  const height = 4 * Math.ceil(units * .44 + padding + 1)
  const levels = new Uint8Array(width * height)
  const texture = new DataTexture(levels, width, height, RedFormat)
  texture.needsUpdate = true
  const bounds = new Vector4(1, 1, -1, -1)
  const active = new Map<number, {
    start: number, release: number, initial: number, peak: number, decay: number
  }>()
  // Neighbours share most of their response. Keep the small differences
  // fixed to the panel so retracing a path doesn't generate new noise.
  const sensitivity = Float32Array.from(levels, () => Math.random())
  let lastX = 0, lastY = 0, lastTime = -Infinity

  function trace(x: number, y: number, now: number) {
    x *= units
    y *= units
    const dx = x - lastX, dy = y - lastY
    const lengthSq = dx * dx + dy * dy
    const join = now - lastTime < 100 && lengthSq < 32 * 32
    if (join && lengthSq < .5) return
    const ax = join ? lastX : x, ay = join ? lastY : y
    lastX = x
    lastY = y
    lastTime = now

    // Visit only the strip crossed since the last event.
    const left = Math.floor(Math.min(ax, x)) - padding, right = Math.ceil(Math.max(ax, x)) + padding
    const top = Math.floor(2 * (Math.min(ay, y) - radius))
    const bottom = Math.ceil(2 * (Math.max(ay, y) + radius))
    for (let row = top; row <= bottom; row++) {
      for (let col = left; col <= right; col++) {
        const i = (row + height / 2) * width + col + width / 2
        const px = col + (row & 1) * .5 - ax, py = row * .5 - ay
        const t = join ? MathUtils.clamp((px * dx + py * dy) / lengthSq, 0, 1) : 0
        const distanceSq = ((px - dx * t) ** 2 + (py - dy * t) ** 2) / (radius * radius)
        if (distanceSq > 1) continue
        // Two columns and four half-rows form one 2 x 2 pixel group.
        const group = sensitivity[i - (row & 3) * width - (col & 1)]
        const response = .75 * group + .25 * sensitivity[i]
        const reach = .43 + .57 * response
        if (distanceSq > reach * reach) continue
        const peak = (220 + 35 * response) * (1 - .78 * MathUtils.smoothstep(distanceSq, 0, 1))
        // Keep the tip full width. Only the fade shortens towards the edges.
        const taper = 1 - .25 * MathUtils.smoothstep(distanceSq, .04, .56)
        const decay = (260 + 130 * group + 95 * sensitivity[i]) * taper
        const pulse = active.get(i)
        if (pulse && now < pulse.release) {
          pulse.peak = Math.max(peak, pulse.peak)
          pulse.decay = Math.max(decay, pulse.decay)
          continue
        }
        // A receding cursor shouldn't keep a whole swath at peak brightness.
        // A second pass can raise a fading cell from its current level.
        if (peak <= levels[i]) continue
        const start = now + 9 * group + 7 * sensitivity[i]
        active.set(i, {
          start, initial: levels[i], peak, release: start + 18, decay,
        })
      }
    }
  }

  function update(now: number) {
    if (!active.size) return
    // Keep the expensive shader path local to the trail. Include a cell
    // of padding for light spilling over the edges of the apertures.
    bounds.set(1, 1, -1, -1)
    for (const [i, pulse] of active) {
      const attack = MathUtils.smoothstep(now, pulse.start, pulse.release)
      // Start dimming as soon as the emitter peaks, then ease into black.
      const remaining = MathUtils.clamp(1 - (now - pulse.release) / pulse.decay, 0, 1)
      const fade = remaining * (.65 + .35 * remaining)
      levels[i] = MathUtils.lerp(pulse.initial, pulse.peak, attack) * fade
      if (fade === 0) active.delete(i)
      if (!levels[i]) continue
      const x = i % width - width / 2
      const y = (Math.floor(i / width) - height / 2) * .5
      bounds.x = Math.min(bounds.x, (x - 1) / units)
      bounds.y = Math.min(bounds.y, (y - 1) / units)
      bounds.z = Math.max(bounds.z, (x + 1.5) / units)
      bounds.w = Math.max(bounds.w, (y + 1) / units)
    }
    texture.needsUpdate = true
  }

  return {
    texture, bounds, trace, update,
    clear() {
      lastTime = -Infinity
      if (!active.size) return
      active.clear()
      bounds.set(1, 1, -1, -1)
      levels.fill(0)
      texture.needsUpdate = true
    },
    lift() { lastTime = -Infinity },
    get moving() { return active.size > 0 },
  }
}
