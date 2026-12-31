import { useEffect, useRef, useState } from 'react'
import mark from '../images/logo.svg'
import { LockScreen } from './LockScreen'
import { mountAnimation } from './animation'
import './blueprint.scss'

const links = [
  ['GitHub', 'https://github.com/adrianblancode'],
  ['LinkedIn', 'https://linkedin.com/in/adrianblancode'],
  ['CV', `${import.meta.env.BASE_URL}files/Adrian_Blanco_CV.pdf`],
  ['Email', 'mailto:adrianblancode@gmail.com'],
]

function Arrow() {
  return <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 13 13 3M3 3h10v10" /></svg>
}

function BlueprintHero({ interactive }: { interactive: boolean }) {
  const root = useRef<HTMLElement>(null)
  const [ready, setReady] = useState<boolean>()

  useEffect(() => {
    if (interactive) return mountAnimation(root.current!, setReady)
  }, [interactive])

  const mode = !interactive || ready === false ? 'static' : ready ? 'ready' : 'loading'

  return (
    <section ref={root} id="intro" aria-label="Introduction" tabIndex={-1}
      className={`blueprint is-${mode}`}>
      <div className="blueprint-stage">
        <header>
          <a className="home" href="#intro" aria-label="Adrian Blanco, back to introduction">
            <img src={mark} alt="" />
          </a>
          <nav aria-label="Links">
            {links.map(([name, href]) => (
              <a key={name} href={href} target={name === 'CV' ? '_blank' : undefined} rel="noreferrer">
                {name}<Arrow />
              </a>
            ))}
          </nav>
        </header>

        <div className="greeting">
          <h1>Adrian <br />Blanco<span>.</span></h1>
          <p>Software Engineer</p>
          <p className="location">
            <svg viewBox="0 0 16 18" aria-hidden="true">
              <path d="M8 17C5 13 2 10 2 7a6 6 0 0 1 12 0c0 3-3 6-6 10Z" />
              <circle cx="8" cy="7" r="2" />
            </svg>
            Copenhagen, Denmark
          </p>
        </div>

        <div className="ground" aria-hidden="true" />
        {interactive && (
          <>
            <canvas className="device" aria-label="A three-dimensional phone assembling as you scroll" />
            <LockScreen />
            <svg className="power-click" aria-hidden="true" viewBox="-24 -12 24 24">
              <path d="M-6 0h-8 M-5.2 -3l-6.9 -4 M-5.2 3l-6.9 4" />
            </svg>
            <div className="boot" aria-hidden="true">
              <div>Powered by <span>adrian</span></div>
            </div>
          </>
        )}
        <div className="bio">
          <h2 lang="sv">Hej<span>!</span></h2>
          <p>I’m Adrian Blanco, a Swedish software engineer living in Copenhagen.</p>
          <p>Over the past decade, I’ve worked on everything from Android apps and backend to hardware and operating systems.</p>
        </div>

        <footer>
          <a className="explore" href="#work">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v19m-8-8 8 8 8-8" /></svg>
            <span className="assembly-label">{ready ? 'Scroll to assemble' : 'View my work'}</span>
            {ready && <span className="work-label">Selected work</span>}
          </a>
        </footer>
      </div>
    </section>
  )
}

export default BlueprintHero
