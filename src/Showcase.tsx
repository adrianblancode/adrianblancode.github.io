import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import home from './images/work/ok-home-hd.webp'
import station from './images/work/ok-station.webp'
import parking from './images/work/ok-parking.webp'
import wash from './images/work/ok-wash.webp'
import terminal from './images/work/zettle.webp'
import dock from './images/work/zettle-dock.jpg'
import tap from './images/work/zettle-tap.jpg'
import grocery from './images/work/coop.jpg'
import shop from './images/work/coop-android.webp'
import offers from './images/work/coop-offers.webp'
import faults from './images/sj-showcase.png'
import ticketCheck from './images/work/sj-ticket-check.jpg'
import servicePoint from './images/work/postnord-service-point.webp'
import tickets from './images/goahead-showcase.png'
import seat from './images/work/go-ahead-seat.webp'
import notes from './images/work/whitelines-desk-full.webp'
import notebook from './images/work/whitelines-desk.webp'
import exhibition from './images/work/play-beyond-play.webp'

export const framnaCase = 'https://framna.com/cases/ok'
export const bontouchCase = 'https://products.bontouch.com/case/coop'
export const sjFeature = { label: 'BBC feature', href: 'https://www.bbc.com/news/av/technology-41178142' }
export const playBeyondPlay = 'https://www.tekniskamuseet.se/en/exhibitions/playbeyondplay/'
const paypalPhotos = 'https://newsroom.paypal-corp.com/image'
const framna = { label: 'Case study', href: framnaCase }
const bontouch = { label: 'Case study', href: bontouchCase }
const coop = { label: 'Coop', href: 'https://www.coop.se/medlem/tjanster--verktyg/app-for-iphone-och-android/' }
const paypal = (href: string) => ({ label: 'PayPal', href })

interface Gallery {
  name: string
  backdrop?: string
  shots: {
    src: string
    preview?: string
    alt: string
    source?: { label: string, href: string }
    portrait?: boolean
  }[]
}

export const showcases = {
  ok: {
    name: 'OK',
    shots: [
      { src: home, alt: 'Nearby chargers, car washes and fuel pumps in the OK app' },
      { src: parking, alt: 'Three OK app screens showing how to find and pay for parking', source: framna },
      { src: station, alt: 'Driver at an OK charging station', source: framna },
      { src: wash, alt: 'OK’s car wash flow from selecting a wash to getting the receipt', source: framna },
    ],
  },
  zettle: {
    name: 'Zettle Terminal',
    shots: [
      { src: tap, alt: 'A contactless card held over the Zettle payment screen', source: paypal(paypalPhotos + '/ZettleTerminal_02_3x2.jpg') },
      { src: dock, alt: 'Zettle Terminal showing the product library above its dock', source: paypal(paypalPhotos + '/ZettleTerminal_01_3x2.jpg') },
      { src: terminal, alt: 'A black payment terminal on its dock on a shop counter', source: paypal('https://www.paypal.com/uk/business/pos-system/hardware') },
    ],
  },
  coop: {
    name: 'Coop',
    shots: [
      { src: grocery, alt: 'A shopper looking through weekly offers in the Coop app', source: coop },
      { src: shop, alt: 'Saved baskets and weekly specials in Coop for Android', portrait: true, source: bontouch },
      { src: offers, alt: 'Store offers and member discounts in Coop', source: bontouch },
    ],
  },
  sj: {
    name: 'Swedish Railways',
    shots: [
      { src: ticketCheck, alt: 'An SJ crew member checking a passenger’s ticket on an Android phone', source: sjFeature },
      { src: faults, alt: 'SJ’s Komfortfel app showing reported faults by carriage and a button to report damage', portrait: true },
    ],
  },
  postnord: {
    name: 'PostNord',
    shots: [{
      src: servicePoint, alt: 'A parcel being scanned at a PostNord service point',
      source: { label: 'PostNord', href: 'https://www.postnord.com/contentassets/9c936312012d495fb96137193a1c8a69/service-point.jpg?format=webp&height=793&mode=crop&quality=80&width=1410' },
    }],
  },
  goahead: {
    name: 'Go-Ahead',
    backdrop: seat,
    shots: [{ src: tickets, alt: 'A phone showing the Go-Ahead fare zone map on a blue bus seat' }],
  },
  whitelines: {
    name: 'Whitelines',
    shots: [{ src: notes, preview: notebook, alt: 'An open Whitelines notebook beside the Android app showing a scanned page' }],
  },
  tekniska: {
    name: 'Tekniska Museet',
    shots: [{
      src: exhibition, alt: 'Two visitors at the Play Beyond Play exhibition',
      source: { label: 'Tekniska Museet', href: playBeyondPlay },
    }],
  },
} satisfies Record<string, Gallery>

export default function Showcase({ gallery, interactive }: { gallery: Gallery, interactive: boolean }) {
  const { name, shots, backdrop } = gallery
  const multiple = shots.length > 1
  const viewer = useRef<HTMLDialogElement>(null)
  const start = useRef<number | null>(null)
  const inlineImage = useRef<HTMLImageElement>(null)
  const expandedImage = useRef<HTMLImageElement>(null)
  const [active, setActive] = useState(0)
  const [requested, setRequested] = useState(0)
  const [preload, setPreload] = useState(false)
  const [failed, setFailed] = useState(false)
  const [open, setOpen] = useState(false)
  const { alt, source } = shots[active]
  const previewClass = source === sjFeature ? 'preview bbc-frame' : 'preview'
  const move = (step: number) => {
    setFailed(false)
    setRequested(i => (i + step + shots.length) % shots.length)
  }

  // Keep the visible image, its crop and its credit together until the
  // incoming DOM images can paint. A newer swipe supersedes a pending one.
  useEffect(() => {
    if (requested === active) return
    let cancelled = false
    Promise.all([inlineImage.current?.decode(), expandedImage.current?.decode()]).then(
      () => { if (!cancelled) setActive(requested) },
      () => { if (!cancelled) setFailed(true) },
    )
    return () => { cancelled = true }
  }, [requested, active, open])

  const images = (expanded: boolean) => shots.map(({ src, preview, alt, portrait }, i) => (
    <img key={src} src={expanded ? src : preview ?? src} alt={alt} draggable={false}
      ref={i === requested ? (expanded ? expandedImage : inlineImage) : undefined}
      hidden={i !== active} className={portrait ? 'phone-screenshot' : undefined}
      style={expanded && preview ? { background: `url("${preview}") center / contain no-repeat` } : undefined}
      loading={expanded || preload || (i === requested && requested !== active) ? 'eager' : 'lazy'}
      fetchPriority={i === requested ? 'auto' : 'low'} />
  ))
  const swiped = useRef(false)
  const swipe = {
    onPointerDown(e: PointerEvent) {
      if (!multiple || !e.isPrimary || e.button) return
      swiped.current = false
      e.currentTarget.setPointerCapture(e.pointerId)
      start.current = e.clientX
    },
    onPointerCancel() { start.current = null },
    onPointerUp(e: PointerEvent) {
      if (!e.isPrimary || start.current === null) return
      const dx = e.clientX - start.current
      start.current = null
      if (Math.abs(dx) > 40) {
        swiped.current = true
        move(dx < 0 ? 1 : -1)
      }
    },
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') move(-1)
    if (e.key === 'ArrowRight') move(1)
  }
  const preview = (
    <>
      {backdrop && (
        <img className="backdrop" src={backdrop} alt="" loading="lazy" decoding="async" draggable={false} />
      )}
      <span className={previewClass}>{images(false)}</span>
    </>
  )

  if (!interactive) {
    return (
      <figure className="gallery" aria-label={name + ' images'}>
        <a className="showcase" href={shots[0].src}>{preview}</a>
      </figure>
    )
  }

  const controls = multiple && (
    <div className="slide-controls">
      <button type="button" aria-label="Previous image" onClick={() => move(-1)}>←</button>
      <span aria-live="polite" aria-atomic="true" aria-busy={!failed && requested !== active}>
        {failed ? 'Image unavailable' : `${active + 1} / ${shots.length}`}
      </span>
      <button type="button" aria-label="Next image" onClick={() => move(1)}>→</button>
    </div>
  )

  return (
    <>
      <figure className="gallery" aria-label={name + ' images'} onKeyDown={onKeyDown}
        onPointerEnter={() => setPreload(true)} onFocus={() => setPreload(true)}>
        <button className="showcase" type="button" aria-haspopup="dialog"
          aria-label={`Enlarge ${name} image: ${alt}`} {...swipe}
          onClick={e => {
            if (e.detail && swiped.current) return
            setOpen(true)
            viewer.current?.showModal()
          }}>
          {preview}
          <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 4h6v6m0-6-6 6M10 20H4v-6m0 6 6-6" /></svg>
        </button>
        {controls}
      </figure>
      <dialog className="viewer" ref={viewer} aria-label={name + ' gallery'}
        onClose={() => setOpen(false)}
        onClick={e => { if (e.target === e.currentTarget) viewer.current?.close() }}
        onKeyDown={onKeyDown}>
        <button type="button" className="dismiss" aria-label="Close gallery" onClick={() => viewer.current?.close()}>
          <svg viewBox="0 0 24 24"><path d="m5 5 14 14m0-14L5 19" /></svg>
        </button>
        {open && (
          <figure>
            <div className="photos" {...swipe}>
              <span className={previewClass}>{images(true)}</span>
            </div>
            {(source || multiple) && <figcaption>
              {source && <a href={source.href} target="_blank" rel="noreferrer">{source.label} ↗</a>}
              {controls}
            </figcaption>}
          </figure>
        )}
      </dialog>
    </>
  )
}
