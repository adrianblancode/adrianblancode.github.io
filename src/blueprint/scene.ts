import {
  DirectionalLight, HemisphereLight, MathUtils, Mesh, NeutralToneMapping, PCFShadowMap,
  PerspectiveCamera, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { createAfterglow } from './afterglow'
import { Layer } from './geometry'
import plasmaShader from './plasma.frag?raw'
import shader from './oled.frag?raw'
import { makePhone } from './phone'
import { studio } from './surfaces'
import { createTextures } from './textures'

const { lerp, degToRad, smootherstep } = MathUtils
// The display and the glyph use the same physical grid at every zoom.
const panelColumns = 1080
const glyphUnits = 90

export function createScene(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, images: HTMLImageElement[]) {
  const [glyph, ...maps] = createTextures(images)
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.toneMapping = NeutralToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const scene = new Scene()
  const camera = new PerspectiveCamera(24, 1, 75, 920)
  camera.position.z = 490
  const model = makePhone(maps)
  // Render the fog at a fixed resolution, independent of the zoom.
  const wallpaper = new WebGLRenderTarget(400, 720, { depthBuffer: false })
  const oled = new Layer()
  const afterglow = createAfterglow(glyphUnits)
  const landing = new Vector3()
  const uniforms = {
    time: { value: 0 }, assemble: { value: 0 }, unlock: { value: 0 },
    plasmaMap: { value: wallpaper.texture },
    zoom: { value: 0 }, reveal: { value: 0 },
    pulseMap: { value: afterglow.texture }, pulseBounds: { value: afterglow.bounds },
    artwork: { value: 0 }, anchor: { value: new Vector2() }, pixelRatio: { value: 1 },
    braceMap: { value: glyph },
  }
  const plasma = new ShaderMaterial({
    uniforms, toneMapped: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }`,
    fragmentShader: plasmaShader,
  })
  const quad = new FullScreenQuad(plasma)
  const film = new ShaderMaterial({
    uniforms, toneMapped: false,
    defines: { GLYPH_UNITS: glyphUnits },
    vertexShader: `
      varying vec2 screenUV;
      void main() {
        screenUV = vec2(uv.x, 1. - uv.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: shader,
  })
  oled.slab(film, 0, 0, -4.46, 68.5, 146.5, .004, 8.5, 0, Math.PI)
  oled.finish()
  oled.children[0].castShadow = false
  scene.add(oled)
  const { phone, display, board, battery, port, coil, lenses, cameras, audio, powerKey } = model
  // Lay out the loose parts along the normal of the midframe. Parts in
  // the same bay maintain their order all the way to their seated depth.
  const sequence = [
    { layer: display, start: .012, seat: .145, gap: -34 },
    { layer: port,    start: .072, seat: .194, gap:  24 },
    { layer: board,   start: .111, seat: .235, gap:  30 },
    { layer: battery, start: .132, seat: .285, gap:  33 },
    { layer: audio,   start: .195, seat: .316, gap:  44 },
    { layer: cameras, start: .204, seat: .348, gap:  49 },
    { layer: coil,    start: .243, seat: .389, gap:  62 },
    ...lenses.map((layer, i) => ({
      layer, start: .326 - i * .025, seat: .463 - i * .026, gap: 79,
    })),
  ]
  const env = studio()
  scene.environment = env
  scene.environmentIntensity = .68
  scene.add(phone, new HemisphereLight(0xfffcfa, 0xcbdaff, .44))
  // Keep the key near the opening angle so the loose parts cast onto
  // the next layer. Tighten the penumbra as the components seat.
  const sun = new DirectionalLight(0xfff6e8, 2.45)
  sun.position.set(-108, 88, 190)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -115, right: 115, top: 115, bottom: -115, near: 50, far: 400 })
  sun.shadow.bias = -.00025
  sun.shadow.normalBias = .12
  const fill = new DirectionalLight(0xd5e6ff, 1.15)
  fill.position.set(130, 46, -82)
  scene.add(sun, fill)

  let w = 0, h = 0, fullWidth = 0, stacked = false
  let pixelRatio = 1
  let fogReady = false
  function resolution(ratio: number) {
    renderer.setDrawingBufferSize(w, h, ratio)
    uniforms.pixelRatio.value = ratio
  }

  function resize(width: number, height: number) {
    w = width
    h = height
    stacked = (w <= 675 && h >= w) || w / h <= .7
    pixelRatio = Math.min(1.75, Math.max(1.1, window.devicePixelRatio), Math.sqrt(1800000 / (w * h)))
    resolution(pixelRatio)
    // Offset from the viewport centre and scale, in CSS pixels.
    if (stacked) landing.set(0, -.19 * h, Math.min(h * .45, w * 1.08))
    else landing.set(.23 * w, 0, Math.min(h * .83, w * .535))

    // The camera stays centred. Place the artwork on the panel itself.
    fullWidth = Math.max(
      landing.z * panelColumns / glyphUnits,
      1.05 * w,
      1.05 * h * 68.5 / 146.5,
    )
    uniforms.artwork.value = landing.z / fullWidth
    uniforms.anchor.value.set(landing.x / landing.z, landing.y / landing.z)
    fogReady = false
    afterglow.clear()
  }

  const projected = new Vector3()
  const key = new Vector3(-37.3, 11.93, 0)
  function project(v: Vector3) {
    v.project(camera)
    return { x: (1 + v.x) * w / 2, y: (1 - v.y) * h / 2 }
  }
  function draw(p: number, pitch: number, spin: number, zoom: number, reveal: number, now: number, lowRes: boolean) {
    const ratio = lowRes ? Math.min(pixelRatio, 1.25) : pixelRatio
    if (ratio !== renderer.getPixelRatio()) resolution(ratio)
    const gather = smootherstep(p, 0, .468)
    sun.shadow.radius = lerp(6, 1.8, gather)
    // Carry a little rotation through the press as the last lens seats.
    const close = MathUtils.smoothstep(p, .34, .574)
    const turn = MathUtils.smoothstep(p, .518, .734)
    const heading = -46 + 10 * gather + 35 * close + 181 * turn
    const yaw = heading + spin
    phone.rotation.set(degToRad(pitch), degToRad(yaw), 0)

    // Centre the stack, including during a manual spin. The pivot travels
    // back to the frame as the parts converge.
    const pivot = (16 + 13 * smootherstep(p, 0, .15)) * (1 - smootherstep(p, stacked ? .29 : .14, .475))
    phone.position.set(0, 0, -pivot).applyQuaternion(phone.quaternion)
    const front = p > .6 && Math.cos(degToRad(yaw)) < -.92
    for (const { layer, start, seat, gap } of sequence) {
      layer.visible = layer === display || !front
      const t = MathUtils.clamp((p - start) / (seat - start), 0, 1)
      // Accelerate under load, then brake over the last part of the travel.
      // Both ends have zero velocity, even with the timeline reversed.
      const travel = t * t * t * (4 - 3 * t)
      layer.position.z = gap * (1 - travel)
    }

    const press = smootherstep(p, .516, .532) - smootherstep(p, .537, .555)
    powerKey.position.x = .82 * press

    const room = Math.max(100, Math.min(h * .8, h - 112))
    const startSize = stacked ? Math.min(h * .48, w * 1.045) : Math.min(.69 * h, room - 20, w * .59, 710)
    const bootSize = Math.min(w * 1.68, room, 790)
    const open = smootherstep(p, .025, .32)
    // Keep room for the outermost lens until it starts its travel.
    const approach = stacked ? smootherstep(p, .25, .51) : gather
    const size = lerp(startSize, Math.min(w * 1.38, room, 770), approach)
    // Keep moving in through the press and the lock screen. The zoom
    // takes over before this approach eases out.
    const framing = 152 + 15 * (1 - MathUtils.smoothstep(p, .41, .92))
    const projection = 68.5 / framing * camera.position.z / (camera.position.z - 4.46)
    const lockWidth = bootSize * projection
    const maxZoom = fullWidth / lockWidth
    const magnification = Math.pow(maxZoom, zoom)
    const height = lerp(size, bootSize, turn) * magnification
    // Only the assembly has a lateral offset. Unlock is a straight zoom.
    const shift = stacked ? w * .035 * (1 - smootherstep(p, .37, .465)) : Math.min(w * .215, 310) * (1 - open)
    const centerX = w * .5 + shift
    const centerY = h * (.5 + (stacked ? .09 * (1 - open) : 0))
    camera.fov = MathUtils.radToDeg(2 * Math.atan(framing / height * h / (2 * camera.position.z)))
    camera.setViewOffset(w, h, w / 2 - centerX, h / 2 - centerY, w, h)
    phone.visible = zoom < 1
    renderer.shadowMap.autoUpdate = !front
    const wake = MathUtils.smoothstep(p, .651, .71)
    oled.visible = wake > 0 && Math.cos(degToRad(yaw)) < 0
    oled.quaternion.copy(phone.quaternion)
    uniforms.assemble.value = wake
    uniforms.unlock.value = MathUtils.smoothstep(reveal, 0, .55)
    uniforms.reveal.value = reveal
    uniforms.zoom.value = zoom
    render(now)

    return {
      centerX, centerY, height, yaw, pitch, framing, wake, lit: oled.visible,
      key: project(projected.copy(key).applyMatrix4(powerKey.matrixWorld)),
    }
  }

  function aim(x: number, y: number) {
    const u = (x - w / 2 - landing.x) / landing.z
    const v = (y - h / 2 - landing.y) / landing.z
    if (Math.abs(u) >= .55 || Math.abs(v) >= .44) return afterglow.lift()
    afterglow.trace(u, v, performance.now())
  }

  function render(now: number) {
    if (uniforms.reveal.value < 1) afterglow.clear()
    else afterglow.update(now)
    uniforms.time.value = now * .001
    // Reuse the last illuminated frame for dormant pixels. Seed it once
    // when loading directly inside the site or changing the panel layout.
    if (oled.visible && (uniforms.reveal.value < .85 || !fogReady)) {
      renderer.setRenderTarget(wallpaper)
      quad.render(renderer)
      renderer.setRenderTarget(null)
      fogReady = uniforms.unlock.value === 1
    }
    renderer.render(scene, camera)
  }

  function dispose() {
    scene.traverse(obj => {
      if (!(obj instanceof Mesh)) return
      obj.geometry.dispose()
      obj.material.dispose()
    })
    maps.forEach(map => map.dispose())
    glyph.dispose()
    quad.dispose()
    plasma.dispose()
    wallpaper.dispose()
    afterglow.texture.dispose()
    env.dispose()
    sun.shadow.dispose()
    // A reduced-motion change can reuse this WebGL context. Clear the
    // texture unpack flags before the next renderer initializes.
    if (!context.isContextLost()) renderer.resetState()
    renderer.dispose()
  }
  return {
    resize, draw, render, aim, lift: afterglow.lift, dispose,
    get moving() { return afterglow.moving },
  }
}
