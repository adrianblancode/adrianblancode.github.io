import brace from './assets/brace.webp'
import display from './assets/display.webp'
import power from './assets/power.webp'
import teardown from './assets/teardown.webp'
import midframe from './assets/midframe.webp'

async function loadImage(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

const clamp = (n: number) => Math.min(1, Math.max(0, n))
const ramp = (n: number, a: number, b: number) => clamp((n - a) / (b - a))
function smooth(t: number) { return t * t * (3 - 2 * t) }
// The hardware track continues its slow approach into the unlock.
// Keep its interaction cues in sync with the assembly and rotation.
const hardwareDuration = .68
const spinStart = .4 * hardwareDuration
const lockStart = .735 * hardwareDuration
const unlockStart = .55
// Keep the original 320svh timing through the zoom. End the sticky stage
// at 280svh (blueprint.scss), about 12svh after the bio finishes appearing.
const insideStart = .838
const timelineEnd = 280 / 320
const clampTime = (time: number) => Math.max(0, Math.min(time, timelineEnd))

// The scene exponentiates zoom, so a linear middle section gives the same
// percentage growth per frame. Match its slope at both ends of the glide.
function phoneZoom(progress: number) {
  const start = .665 * hardwareDuration
  const glide = unlockStart + .06
  const brake = insideStart - .105
  const end = insideStart - .017
  const lead = (glide - start) / 3
  const tail = (end - brake) / 2
  const distance = lead + (brake - glide) + tail
  if (progress < glide) return lead * ramp(progress, start, glide) ** 3 / distance
  if (progress < brake) return (lead + progress - glide) / distance
  return 1 - tail * (1 - ramp(progress, brake, end)) ** 2 / distance
}

// Timeline units per millisecond. Leave enough frames for the key press,
// the turn and the OLED zoom even on a fast flick.
function speedLimit(p: number) {
  const turn = smooth(ramp(p / hardwareDuration, .42, .515))
  const unlock = smooth(ramp(p, lockStart - .04, unlockStart))
  return .00062 - .00020 * turn - .00019 * unlock
}

export function mountAnimation(root: HTMLElement, setReady: (ready: boolean) => void) {
  const stage = root.querySelector<HTMLElement>('.blueprint-stage')!
  const canvas = stage.querySelector<HTMLCanvasElement>('.device')!
  const click = stage.querySelector<SVGElement>('.power-click')!
  const bio = stage.querySelector<HTMLElement>('.bio')!
  const header = stage.querySelector('header')!
  const sensor = stage.querySelector<HTMLButtonElement>('.unlock')!
  const cue = stage.querySelector<HTMLAnchorElement>('.explore')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const coarsePointer = matchMedia('(pointer: coarse)')
  const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
  const colors = getComputedStyle(root)
  const paper = colors.getPropertyValue('--paper').trim()
  const night = colors.getPropertyValue('--night').trim()
  const listeners = new AbortController()
  const { signal } = listeners
  let scene: ReturnType<typeof import('./scene').createScene> | undefined
  let w = 0, h = 0, length = 1, start = 0, end = 0
  let frame = 0, idle = 0, lightFrame = 0, last = 0, progress = 0, target = 0
  let scrollSpeed = 0
  let slowFrames = 0
  let scrollingHero = false
  let swipe: { x: number, y: number, time: number, velocity: number, vertical: boolean } | null = null
  let dy = 0, tiltY = 0
  let spin = 0, speed = 0, landing = 0
  let pose: ReturnType<NonNullable<typeof scene>['draw']> | undefined
  let drag: {
    id: number, x: number, y: number, at: number, turn: boolean,
    angle: number, lastX: number, lastTime: number,
  } | null = null
  let visible = false, playing = false, painted = false
  let mouseTravel = 0
  let touch: { id: number, x: number, y: number, tracing: boolean } | null = null

  function setTheme(dark: boolean) {
    const color = dark ? night : paper
    if (theme && theme.content !== color) theme.content = color
  }

  function endInspection() {
    mouseTravel = 0
    touch = null
    scene?.lift()
  }

  function playback(value: boolean) {
    if (value === playing) return
    playing = value
    if (value) {
      // Start on the visible frame even if a wheel gesture is settling.
      seek(progress)
      last = 0
    }
    schedule()
  }

  function measure() {
    start = root.getBoundingClientRect().top + scrollY
    end = start + root.offsetHeight - stage.offsetHeight
    length = Math.max(1, (end - start) / timelineEnd)
    w = stage.clientWidth
    h = stage.clientHeight
    if (scene && w && h) {
      scene.resize(w, h)
      pose = undefined
    }
    readScroll()
  }

  // Consume the gesture before the browser scrolls the stage off screen.
  // When the speed limit drops, let the animation catch up without ever
  // pulling the page backwards during a forward swipe.
  function scrub(pixels: number) {
    const lead = speedLimit(progress) * 250
    const requested = target + pixels / length
    const next = pixels > 0
      ? Math.min(requested, Math.max(target, progress + lead))
      : Math.max(requested, Math.min(target, progress - lead))
    if (clampTime(next) !== target) seek(next)
  }

  function readScroll() {
    endInspection()
    // Deep links and the static layout can bypass the WebGL scene entirely.
    if (!scene || !visible) setTheme(scrollY >= (end > start ? end : start + h * .5))
    else if (scrollY >= end) setTheme(true)
    // Programmatic scroll positions may be rounded to whole CSS pixels.
    // Keep playback on its clock so slow devices and short screens finish.
    if (playing) return
    target = clampTime((scrollY - start) / length)
    if (pose && progress === timelineEnd && target === timelineEnd && idle) return
    schedule()
  }

  function seek(p: number) {
    target = clampTime(p)
    window.scrollTo({ top: start + target * length, behavior: 'instant' })
    schedule()
  }

  function stopShimmer() {
    clearTimeout(idle)
    cancelAnimationFrame(lightFrame)
    idle = lightFrame = 0
  }

  function schedule() {
    stopShimmer()
    if (!frame && scene && visible && !document.hidden) frame = requestAnimationFrame(update)
  }

  // Refresh only the OLED at rest, leaving the layout and hardware alone.
  function shimmer() {
    if (frame || !scene || !visible || document.hidden || !pose?.lit) return
    idle = window.setTimeout(() => {
      lightFrame = requestAnimationFrame(now => {
        scene?.render(now)
        shimmer()
      })
    }, scene.moving ? 0 : 1000 / (progress >= insideStart ? 12 : 24))
  }

  function update(now: number) {
    frame = 0
    if (!scene || !visible) return
    if (!w || !h) return
    const dt = last ? Math.min(80, now - last) : 16
    last = now
    if (playing) {
      // End on the landing so following the work link cannot fight autoplay.
      seek(Math.min(.85, target + dt / 9000))
      if (target >= .85) playback(false)
    }
    if (playing || (progress >= insideStart && target >= insideStart) || Math.abs(progress - target) < .00004) {
      progress = target
      scrollSpeed = 0
    } else {
      // Damp wheel impulses so a new scroll doesn't instantly send a part
      // flying. Bound the speed through the assembly and the button press.
      const k = .019, error = progress - target
      const stepTime = Math.min(dt, 1000 / 30)
      const q = scrollSpeed + k * error
      const decay = Math.exp(-k * stepTime)
      const step = (error + q * stepTime) * decay - error
      const limit = speedLimit(progress)
      scrollSpeed = Math.max(-limit, Math.min((scrollSpeed - k * q * stepTime) * decay, limit))
      progress = clampTime(progress + Math.max(-limit * stepTime, Math.min(step, limit * stepTime)))
    }
    // Keep the original hardware beats together. The final part of the
    // scroll belongs to the lock, the camera move and the live page.
    const p = clamp(progress / hardwareDuration)
    const reveal = ramp(progress, unlockStart, insideStart)
    const unlock = smooth(ramp(reveal, 0, .16))
    const zoom = phoneZoom(progress)
    setTheme(zoom >= .54 || scrollY >= end)
    const ease = 1 - Math.exp(-dt / (drag ? 52 : 165))
    tiltY += (dy - tiltY) * ease
    if (Math.abs(tiltY - dy) < .02) tiltY = dy
    if (!drag?.turn && (spin || speed)) {
      // Critically damped rotation. Integrate analytically so a flick feels
      // the same on high-refresh screens and on slower phones.
      const k = .009, error = spin - landing, q = speed + k * error
      const decay = Math.exp(-k * dt)
      spin = landing + (error + q * dt) * decay
      speed = (speed - k * q * dt) * decay
      if (Math.abs(spin - landing) < .04 && Math.abs(speed) < .001) spin = speed = landing = 0
    }
    const angle = spin - Math.round(spin / 360) * 360
    const animating = progress !== target || playing || tiltY !== dy ||
      (!drag?.turn && (spin !== 0 || speed !== 0))
    // Ignore isolated stalls. On sustained slow frames, trade resolution
    // for motion until the next pause. Always land at full panel detail.
    if (!animating) slowFrames = 0
    else if (coarsePointer.matches && slowFrames < 8) {
      slowFrames = Math.max(0, slowFrames + (dt > 28 ? 1 : -1))
    }
    pose = scene.draw(p, tiltY * (1 - unlock), angle * (1 - unlock), zoom, reveal, now, slowFrames >= 8 && zoom < 1)
    const { centerX, centerY, height, key, yaw, pitch, framing, wake } = pose
    const alignment = Math.cos(spin * Math.PI / 180)

    // Just a glimpse on the oblique glass, gone before the phone squares up.
    const boot = smooth(ramp(p, .623, .638)) * (1 - smooth(ramp(p, .65, .666)))
    const intro = smooth(ramp(reveal, .845, 1))
    const greeting = 1 - smooth(ramp(p, .008, .149))
    stage.style.setProperty('--intro', String(greeting))
    cue.inert = greeting + intro === 0
    stage.style.setProperty('--framing', String(framing))
    stage.style.setProperty('--lit', String(smooth(ramp(wake, .1, .95))))
    stage.style.setProperty('--boot', String(boot))
    stage.style.setProperty('--unlock', String(unlock))
    stage.style.setProperty('--zoom', String(zoom))
    stage.style.setProperty('--outro', String(intro))
    // Clear the navigation as the lock screen turns into view.
    const navigation = 1 - smooth(ramp(progress, lockStart - .015, lockStart + .01))
    stage.style.setProperty('--chrome', String(navigation + intro))
    header.inert = navigation + intro === 0
    stage.style.setProperty('--size', height + 'px')
    stage.style.setProperty('--cx', centerX + 'px')
    stage.style.setProperty('--cy', centerY + 'px')
    stage.style.setProperty('--pitch', -pitch + 'deg')
    stage.style.setProperty('--yaw', yaw - 180 + 'deg')
    stage.classList.toggle('level', Math.abs(yaw) === 180 && pitch === 0)
    sensor.hidden = progress < lockStart || unlock === 1 || alignment < .97
    sensor.disabled = progress >= unlockStart
    bio.inert = progress < insideStart
    stage.classList.toggle('inside', zoom > .66)
    stage.classList.toggle('entering', progress >= unlockStart)
    const pulse = ramp(p, .52, .532) * (1 - ramp(p, .541, .561))
    click.style.opacity = String(pulse * ramp(alignment, .84, 1))
    if (pulse) {
      const release = ramp(p, .532, .556)
      const size = (.84 + .24 * release) * Math.min(1, height / 440)
      click.style.transform = `translate(${key.x - 3 - 4 * release}px, ${key.y}px) scale(${size}) translate(-24px, -12px)`
    }
    if (!painted) {
      painted = true
      setReady(true)
    }
    if (animating) schedule()
    else {
      last = 0
      shimmer()
    }
  }

  function stop() {
    scrollingHero = false
    swipe = null
    playback(false)
  }
  stage.querySelectorAll('a').forEach(link => link.addEventListener('click', stop, { signal }))
  // An explicit return to the top should land on the opening frame, even
  // when the capped scroll timeline was paused offscreen.
  document.querySelectorAll<HTMLAnchorElement>('a[href="#intro"]').forEach(link => {
    link.addEventListener('click', e => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      e.preventDefault()
      stop()
      progress = target = scrollSpeed = spin = speed = tiltY = dy = landing = last = 0
      if (location.hash !== '#intro') history.pushState(null, '', '#intro')
      root.focus({ preventScroll: true })
      root.scrollIntoView({ behavior: 'instant' })
      schedule()
    }, { signal })
  })
  // Continue from the visible frame so a tap during the approach doesn't
  // jump ahead to a larger phone. Dragging still spins it.
  let spun = false
  sensor.addEventListener('click', e => {
    if (!spun || e.detail === 0) playback(true)
  }, { signal })
  cue.addEventListener('click', e => {
    if (!scene || reduced.matches || progress >= unlockStart) return stop()
    e.preventDefault()
    playback(true)
  }, { signal })

  function tracePanel(e: PointerEvent) {
    if (!scene) return
    const bounds = stage.getBoundingClientRect()
    const moving = scene.moving
    scene.aim(e.clientX - bounds.left, e.clientY - bounds.top)
    // Wake immediately instead of waiting for the next idle refresh.
    if (!moving && scene.moving) {
      stopShimmer()
      shimmer()
    }
  }

  function inspectPanel(e: PointerEvent) {
    // Scrolling can place the stage under a stationary cursor. Only count
    // mouse travel after the reveal and its scroll easing have finished.
    if (playing || progress !== target) return
    if (touch?.id === e.pointerId) {
      if (!touch.tracing) {
        const dx = Math.abs(e.clientX - touch.x), dy = Math.abs(e.clientY - touch.y)
        if (Math.max(dx, dy) < 8) return
        if (dy >= dx) return endInspection()
        touch.tracing = true
      }
      return tracePanel(e)
    }
    if (e.pointerType !== 'mouse' || e.buttons ||
        (!e.movementX && !e.movementY)) return
    mouseTravel += Math.hypot(e.movementX, e.movementY)
    if (mouseTravel < 4) return
    tracePanel(e)
  }

  stage.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch' && scene && progress >= insideStart && progress === target) {
      if (!e.isPrimary) return endInspection()
      if (!(e.target as Element).closest('a,button,.bio')) {
        touch = { id: e.pointerId, x: e.clientX, y: e.clientY, tracing: false }
      }
      return
    }
    if (!scene || progress >= unlockStart || e.button || !e.isPrimary ||
        (e.target !== sensor && (e.target as Element).closest('a,button,input'))) return
    spun = false
    stop()
    if (!pose) return
    const { centerX, centerY, height } = pose
    const onPhone = Math.abs(e.clientX - centerX) < height * .32 &&
      Math.abs(e.clientY - stage.getBoundingClientRect().top - centerY) < height * .5
    const turn = progress > spinStart || onPhone
    if (turn) speed = 0
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: progress, turn,
      angle: spin, lastX: e.clientX, lastTime: e.timeStamp }
    if (e.target === sensor) sensor.setPointerCapture(e.pointerId)
    else stage.setPointerCapture(e.pointerId)
  }, { signal })
  stage.addEventListener('pointerup', e => {
    if (touch?.id !== e.pointerId) return
    if (!touch.tracing && Math.hypot(e.clientX - touch.x, e.clientY - touch.y) < 8) tracePanel(e)
    endInspection()
  }, { signal })
  stage.addEventListener('pointercancel', endInspection, { signal })
  stage.addEventListener('pointermove', e => {
    if (swipe && e.pointerType === 'touch' &&
        (swipe.vertical || Math.abs(e.clientY - swipe.y) >= Math.abs(e.clientX - swipe.x))) return
    if (scene && e.isPrimary && progress >= insideStart) {
      inspectPanel(e)
      return
    }
    if (drag && drag.id === e.pointerId) {
      if (!spun && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) spun = true
      if (drag.turn) {
        const sensitivity = 360 / Math.min(w * .86, Math.max(h * .6, 340))
        spin = drag.angle + (e.clientX - drag.x) * sensitivity
        const nextSpeed = (e.clientX - drag.lastX) * sensitivity / Math.max(8, e.timeStamp - drag.lastTime)
        speed = speed * .55 + Math.max(-2, Math.min(2, nextSpeed)) * .45
        drag.lastX = e.clientX
        drag.lastTime = e.timeStamp
      } else {
        seek(drag.at + (e.clientX - drag.x) / Math.max(430, w * .78))
      }
      if (drag.turn) dy = Math.max(-9, Math.min(9, (e.clientY - drag.y) * .08))
    } else return
    schedule()
  }, { signal })
  stage.addEventListener('pointerleave', endInspection, { signal })
  window.addEventListener('blur', endInspection, { signal })
  stage.addEventListener('lostpointercapture', e => {
    if (drag?.id === e.pointerId) {
      if (drag.turn) {
        speed *= Math.exp(-Math.max(0, e.timeStamp - drag.lastTime - 25) / 55)
        landing = Math.round((spin + speed * 155) / 360) * 360
      }
      drag = null
      dy = 0
      schedule()
    }
  }, { signal })
  function beginScroll() {
    stop()
    scrollingHero = !!scene && !reduced.matches && progress < insideStart && scrollY <= end
  }

  // Only take over vertical swipes that begin during the animation.
  stage.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return stop()
    beginScroll()
    if (!scrollingHero) return
    const { clientX: x, clientY: y } = e.touches[0]
    swipe = { x, y, time: e.timeStamp, velocity: 0, vertical: false }
  }, { signal, passive: true })
  stage.addEventListener('touchmove', e => {
    if (!swipe || !e.cancelable || e.touches.length !== 1) return
    const { clientX, clientY } = e.touches[0]
    const delta = swipe.y - clientY
    if (!swipe.vertical) {
      if (Math.abs(clientX - swipe.x) > Math.abs(delta)) return stop()
      swipe.vertical = true
      drag = null
    }
    e.preventDefault()
    swipe.velocity = delta / Math.max(8, e.timeStamp - swipe.time)
    swipe.time = e.timeStamp
    swipe.y = clientY
    // The browser can't resume a canceled pan halfway through. Once the bio
    // is visible, follow the finger across the boundary in either direction.
    if (progress >= insideStart || scrollY > end) {
      window.scrollBy({ top: delta, behavior: 'instant' })
    } else {
      scrub(delta)
    }
  }, { signal, passive: false })
  stage.addEventListener('touchend', e => {
    // Let the existing damped timeline carry a short flick to rest. No
    // native momentum is left to fight at the end of the sticky stage.
    if (swipe?.vertical && scrollY < end && e.timeStamp - swipe.time < 80) {
      const limit = speedLimit(progress) * 350
      const coast = swipe.velocity * 150 / length
      if (target > 0 && target < timelineEnd) seek(target + Math.max(-limit, Math.min(limit, coast)))
    }
    swipe = null
  }, { signal, passive: true })
  stage.addEventListener('touchcancel', () => { swipe = null }, { signal, passive: true })
  // Wheel input has no touchend. Compare pixel deltas with a decaying peak
  // so a fading tail stops on the bio, but steady scrolling passes through.
  let wheelTime = -Infinity, peakDelta = 0, wheelSamples = 0
  window.addEventListener('wheel', e => {
    if (e.ctrlKey) return
    const continuing = scrollingHero && e.deltaMode === WheelEvent.DOM_DELTA_PIXEL &&
      e.timeStamp - wheelTime < 150 && peakDelta > 0 && e.deltaY > 0
    // The first few samples of a fling can be level before it slows down.
    wheelSamples = continuing ? wheelSamples + 1 : 1
    const coasting = continuing && e.deltaY < peakDelta
    if (!continuing || (progress >= insideStart && wheelSamples > 3 && !coasting)) beginScroll()
    // Let a new stroke break out of a long tail, even after a huge flick.
    peakDelta = coasting ? Math.max(e.deltaY, Math.min(peakDelta * .96, e.deltaY * 1.6 + 6)) : e.deltaY
    wheelTime = e.timeStamp
  }, { signal, passive: true, capture: true })
  stage.addEventListener('wheel', e => {
    if (!scrollingHero || !e.cancelable || e.ctrlKey) return
    e.preventDefault()
    const horizontal = progress < unlockStart && Math.abs(e.deltaX) > 1.2 * Math.abs(e.deltaY)
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1
    scrub((horizontal ? e.deltaX * 1.4 : e.deltaY) * unit)
  }, { signal, passive: false })

  const observer = new ResizeObserver(measure)
  observer.observe(stage)
  observer.observe(root)
  const intersection = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) {
      if (scene) readScroll()
      else activate()
    } else {
      stopShimmer()
      stop()
    }
  }, { rootMargin: '-1px 0px' })
  intersection.observe(root)
  window.addEventListener('scroll', readScroll, { signal, passive: true })
  window.addEventListener('popstate', stop, { signal })
  window.addEventListener('keydown', e => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ', 'Tab'].includes(e.key)) stop()
  }, { signal })
  document.addEventListener('visibilitychange', schedule, { signal })
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    deactivate()
  }, { signal })
  canvas.addEventListener('webglcontextrestored', activate, { signal })

  function deactivate() {
    stop()
    stopShimmer()
    cancelAnimationFrame(frame)
    frame = 0
    scene?.dispose()
    scene = undefined
    pose = undefined
    painted = false
    sensor.hidden = true
    header.inert = cue.inert = false
    setReady(false)
    drag = null
    scrollSpeed = spin = speed = landing = dy = tiltY = 0
    stage.removeAttribute('style')
    stage.classList.remove('level', 'inside', 'entering')
    bio.inert = false
    setTheme(scrollY >= start + h * .5)
  }

  let loading = false
  function activate() {
    if (reduced.matches) return deactivate()
    if (loading || scene || !visible) return
    loading = true
    startScene().catch(error => {
      if (!signal.aborted) {
        console.warn('Using static phone preview', error)
        deactivate()
      }
    }).finally(() => { loading = false })
  }

  async function startScene() {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
    if (!context) return deactivate()
    // Decode the phone maps while the renderer downloads and compiles.
    const [{ createScene }, images] = await Promise.all([
      import('./scene'),
      Promise.all([brace, teardown, midframe, power, display].map(loadImage)),
    ])
    if (signal.aborted || reduced.matches || scene || context.isContextLost()) return
    scene = createScene(canvas, context, images)
    measure()
    progress = target
  }
  reduced.addEventListener('change', activate, { signal })
  // Direct links into the portfolio can skip Three.js and all phone maps.
  if (reduced.matches) deactivate()
  return () => {
    listeners.abort()
    observer.disconnect()
    intersection.disconnect()
    stopShimmer()
    cancelAnimationFrame(frame)
    scene?.dispose()
  }
}
