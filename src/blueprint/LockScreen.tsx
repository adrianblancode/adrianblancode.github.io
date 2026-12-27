import { useEffect, useState } from 'react'
import './lock-screen.scss'

const timeZone = 'Europe/Copenhagen'
const clock = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' })
const calendar = new Intl.DateTimeFormat('en-GB', {
  timeZone, weekday: 'short', day: 'numeric', month: 'long',
})

export function LockScreen() {
  // The static build and the first browser render share an empty clock.
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    let timer: number
    function sync() {
      clearTimeout(timer)
      if (document.hidden) return
      setNow(new Date())
      timer = window.setTimeout(sync, 60000 - Date.now() % 60000)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [])

  const [hours, minutes] = now ? clock.format(now).split(':') : []
  return (
    <div className="panel">
      <div className="status" aria-hidden="true">
        <svg viewBox="0 0 56 14">
          <path d="M1 4Q8 -1.5 15 4L8 13ZM19 12 30 1v11Z" fill="currentColor" stroke="none" />
          <rect x="36" y="2" width="17" height="10" rx="4" />
          <rect x="38" y="4" width="11" height="6" rx="2" fill="currentColor" stroke="none" />
          <path d="M55 5v4" />
        </svg>
      </div>
      <svg className="padlock" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 11V8a5 5 0 0 1 10 0v3" />
        <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" />
      </svg>
      <time dateTime={now?.toISOString()} aria-hidden="true">
        {now && calendar.format(now).replace(',', '')}
        <span>{hours}<b>:</b>{minutes}</span>
      </time>
      <button className="unlock" type="button" aria-label="Unlock phone and show introduction" hidden />
    </div>
  )
}
