import { useLayoutEffect, useRef, useState } from 'react'
import BlueprintHero from './blueprint/BlueprintHero'
import Showcase, { bontouchCase, framnaCase, playBeyondPlay, showcases, sjFeature } from './Showcase'
import ok from './images/ok_logo.png'
import paypal from './images/paypal-logo.png'
import coop from './images/coop.svg'
import postnord from './images/postnord.svg'
import sj from './images/sj.svg'
import goahead from './images/goahead.svg'
import whitelines from './images/whitelines.svg'
import tekniska from './images/tekniska-logo.jpg'
import lisbon from './images/work/droidcon-lisbon.jpg'
import './App.scss'

const files = import.meta.env.BASE_URL + 'files/'
const talk = 'https://www.youtube.com/watch?v=_Nt0maXX3zk'

interface Project {
  company: string
  logo: string
  id: string
  gallery: keyof typeof showcases
  paragraphs: string[]
  links?: [title: string, url: string][]
}

const projects: Project[] = [
  {
    company: 'OK', id: 'ok', logo: ok, gallery: 'ok',
    paragraphs: [
      'OK is one of Denmark’s most widely used apps and Framna’s largest project in the Nordics. Over 1.5 million people use it for EV charging, fuel, parking and car washes.',
      'As Android platform lead, I’m responsible for the technical direction of a team of up to eight engineers. I’ve led a multi-year overhaul of the app’s architecture, including a full rewrite of its core product and payment flows.',
      'I migrated a million lines of code from Java threads to Kotlin coroutines overnight by rewriting three files in our threading library. I presented this work at droidcon Lisbon.',
      'I built a workflow our Android and iOS teams use to guide AI coding agents and check their changes against our engineering standards. I also developed an end-to-end testing system used across engineering and QA.',
    ],
    links: [
      ['Case study', framnaCase],
      ['Google Play', 'https://play.google.com/store/apps/details?id=dk.ok.android.findtank&hl=da'],
      ['droidcon talk', talk],
    ],
  },
  {
    company: 'PayPal', id: 'paypal', logo: paypal, gallery: 'zettle',
    paragraphs: [
      'I worked on PayPal’s Zettle Terminal, a handheld payment terminal running an operating system based on the Android Open Source Project (AOSP).',
      'This involved the entire stack, from Android and backend development down to the operating system and hardware level.',
      'I also developed new features for the Zettle Payments SDK, which powers millions of transactions every week. I built in-app tipping with support for multiple international markets, implemented Venmo payments for the US market and created a dedicated accessible payment flow for customers with vision or hearing impairments.',
    ],
    links: [['Watch the film', 'https://www.youtube.com/watch?v=00LU2zrlL5U']],
  },
  {
    company: 'Coop', id: 'coop', logo: coop, gallery: 'coop',
    paragraphs: [
      'As Android platform lead, I led the development of Coop’s grocery app from the ground up. It grew into one of the largest e-commerce apps in the Nordics, serving hundreds of thousands of users.',
      'I was responsible for the Android architecture, code reviews and engineering practices within the team.',
    ],
    links: [
      ['Case study', bontouchCase],
      ['Google Play', 'https://play.google.com/store/apps/details?id=se.nansen.coop'],
    ],
  },
  {
    company: 'Swedish Railways (SJ)', id: 'sj', logo: sj, gallery: 'sj',
    paragraphs: [
      'I built a suite of Android apps for Swedish Railways (SJ), Sweden’s largest train operator.',
      'Staff use the apps every day to manage and maintain trains across Sweden and check passengers’ tickets.',
      'The BBC featured our work, showing how a conductor used the app to check a ticket stored on a microchip in a passenger’s hand.',
    ],
    links: [[sjFeature.label, sjFeature.href]],
  },
  {
    company: 'PostNord', id: 'postnord', logo: postnord, gallery: 'postnord',
    paragraphs: [
      'I built an Android app that lets PostNord customers scan and print parcel labels at service points.',
      'I also developed hardware integrations over USB and Bluetooth.',
    ],
  },
  {
    company: 'Go-Ahead', id: 'go-ahead', logo: goahead, gallery: 'goahead',
    paragraphs: [
      'We built a new app for Go-Ahead, one of the UK’s largest bus operators. It lets passengers plan journeys and buy tickets.',
      'In the months leading up to launch, I moved to our London office to lead the Android experience.',
    ],
  },
  {
    company: 'Whitelines', id: 'whitelines', logo: whitelines, gallery: 'whitelines',
    paragraphs: [
      'Whitelines Link lets you scan and organize handwritten notes. I updated the design and added new scanning options on Android.',
    ],
    links: [['Google Play', 'https://play.google.com/store/apps/details?id=se.whitelines.link']],
  },
  {
    company: 'Tekniska Museet', id: 'tekniska', logo: tekniska, gallery: 'tekniska',
    paragraphs: [
      'I co-founded Susumi, where we built interactive mixed reality experiences using Kinect and Unity.',
      'Tekniska Museet (National Museum of Science and Technology) featured our work in Play Beyond Play, an exhibition exploring the history of video games.',
    ],
    links: [['Play Beyond Play', playBeyondPlay]],
  },
]

function External({ href, children, label }: { href: string, children: string, label?: string }) {
  return (
    <a className="external" href={href} target="_blank" rel="noreferrer" aria-label={label}>
      {children}
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13 13 3M3 3h10v10" /></svg>
    </a>
  )
}

const featured = projects.filter(project => showcases[project.gallery].shots.length > 1)
const compact = projects.filter(project => showcases[project.gallery].shots.length === 1)

function Work({ interactive }: { interactive: boolean }) {
  const [expanded, setExpanded] = useState(false)
  const more = useRef<HTMLDivElement>(null)
  const collapsed = interactive && !expanded

  // Keep the full list in the static page and open it for project permalinks.
  useLayoutEffect(() => {
    if (!interactive) return
    const revealTarget = () => {
      const target = document.getElementById(location.hash.slice(1))
      if (target && more.current?.contains(target)) {
        setExpanded(true)
        requestAnimationFrame(() => target.scrollIntoView({ behavior: 'instant' }))
      }
    }
    revealTarget()
    window.addEventListener('hashchange', revealTarget)
    return () => window.removeEventListener('hashchange', revealTarget)
  }, [interactive])

  function toggle() {
    setExpanded(!expanded)
    requestAnimationFrame(() => {
      if (expanded) more.current?.scrollIntoView({ block: 'center', behavior: 'instant' })
      else more.current?.focus({ preventScroll: true })
    })
  }

  function project({ company, id, logo, gallery, paragraphs, links }: Project) {
    return (
      <article id={id} key={id} className={showcases[gallery].shots.length > 1 ? 'featured' : 'compact'}>
        <div className="project-copy">
          <h3 className="brand">
            <span>{company}</span>
            <img src={logo} alt="" loading="lazy" />
          </h3>
          <div className="story">
            {paragraphs.map(text => <p key={text}>{text}</p>)}
          </div>
          {links && (
            <div className="project-links">
              {links.map(([title, url]) => (
                <External key={url} href={url} label={company + ' · ' + title}>{title}</External>
              ))}
            </div>
          )}
        </div>
        <Showcase gallery={showcases[gallery]} interactive={interactive} />
      </article>
    )
  }

  return (
    <section id="work" aria-labelledby="work-title">
      <header>
        <h2 id="work-title">Selected work<span>.</span></h2>
        <External href={files + 'Adrian_Blanco_CV.pdf'}>Full CV</External>
      </header>
      <div className="projects">
        {featured.map(project)}
        <div className="more-work">
          <div id="more-projects" ref={more} tabIndex={-1} inert={collapsed}>
            {compact.map(project)}
          </div>
          {interactive && (
            <button type="button" className="toggle-work" aria-controls="more-projects"
              aria-expanded={expanded} onClick={toggle}>
              {expanded ? 'Show less' : 'Show more projects'}
              <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m2 5 6 6 6-6" /></svg>
            </button>
          )}
        </div>
      </div>
    </section>
  )
}

function Background() {
  return (
    <div className="background">
      <section id="speaking" aria-labelledby="speaking-title">
        <div>
          <h2 id="speaking-title">Speaking<span>.</span></h2>
          <h3>droidcon Lisbon 2026</h3>
          <h4>Bridging Threads and Coroutines: <span>Behavior-Compatible</span> Interop at Million-Line Scale</h4>
          <p>I presented how I moved a million lines of code in OK’s Android app from Java threads to Kotlin coroutines overnight, by rewriting three files in our threading library and preserving existing behavior without changing call sites.</p>
          <External href="https://proandroiddev.com/switching-a-million-lines-of-code-from-java-threads-to-kotlin-coroutines-by-rewriting-three-files-6ba428bf8566">Article</External>
        </div>
        <a className="talk" href={talk} target="_blank" rel="noreferrer" aria-label="Session recording of my droidcon Lisbon talk on YouTube">
          <img src={lisbon} width="1280" height="720" loading="lazy" decoding="async" alt="Threads and Coroutines Interop" />
          <span className="external">
            Session recording
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13 13 3M3 3h10v10" /></svg>
          </span>
        </a>
      </section>
      <section aria-labelledby="education-title">
        <h2 id="education-title">Education<span>.</span></h2>
        <div>
          <h3>KTH Royal Institute of Technology</h3>
          <h4>Master of Science, Computer Science</h4>
          <small>Stockholm, Sweden · 2011–2016</small>
          <p>I specialized in Computer Graphics and graduated with a 4.6/5.0 average. I studied abroad at KAIST in South Korea.</p>
          <p>For my master’s thesis, I built FastBrush, an OpenGL painting system for mobile devices. It simulated brush physics several times faster than comparable state-of-the-art methods.</p>
          <External href={files + 'Simulating_High_Detail_Brush_Painting_on_Mobile_Devices.pdf'}>Read my thesis</External>
        </div>
      </section>
      <section aria-labelledby="project-title">
        <h2 id="project-title">Side projects<span>.</span></h2>
        <div className="side-projects">
          <article>
            <h3>rgbc</h3>
            <p>A Game Boy Color emulator in Rust, based on the Sharp SM83 CPU.</p>
            <External href="https://github.com/adrianblancode/rgbc" label="rgbc source on GitHub">Source on GitHub</External>
          </article>
          <article>
            <h3>Cheddar</h3>
            <p>A Hacker News reader for Android.</p>
            <figure>
              <blockquote cite="https://github.com/adrianblancode/Cheddar#media">
                “Well-designed social news readers of this caliber do not come very often”
              </blockquote>
              <figcaption>XDA Developers</figcaption>
            </figure>
            <div className="project-links">
              <External href="https://github.com/adrianblancode/Cheddar" label="Cheddar source on GitHub">Source on GitHub</External>
              <External href="https://play.google.com/store/apps/details?id=co.adrianblan.cheddar">Google Play</External>
            </div>
          </article>
        </div>
      </section>
    </div>
  )
}

export default function App() {
  // The initial render is also the standalone HTML published to GitHub Pages.
  const [interactive, setInteractive] = useState(false)
  useLayoutEffect(() => setInteractive(true), [])

  // On a direct visit the browser can resolve the fragment before React
  // has rendered the projects. Preserve restored positions on back/forward.
  useLayoutEffect(() => {
    if (interactive && location.hash && !window.scrollY) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
    }
  }, [interactive])

  return (
    <main id="app">
      <BlueprintHero interactive={interactive} />
      <div className="portfolio">
        <Work interactive={interactive} />
        <Background />
        <footer>
          <a href="mailto:adrianblancode@gmail.com">adrianblancode@gmail.com</a>
          <nav aria-label="Footer">
            <External href="https://github.com/adrianblancode">GitHub</External>
            <External href="https://linkedin.com/in/adrianblancode">LinkedIn</External>
            <a href="#intro">Back to top ↑</a>
          </nav>
        </footer>
      </div>
    </main>
  )
}
