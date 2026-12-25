import { useEffect, useState } from 'react'
import './lock-screen.scss'

const timeZone = 'Europe/Copenhagen'
const clock = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit' })
const calendar = new Intl.DateTimeFormat('en-GB', {
  timeZone, weekday: 'short', day: 'numeric', month: 'long',
})

export function LockScreen() {
  const [now, setNow] = useState(() => new Date())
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

  const [hours, minutes] = clock.format(now).split(':')
  return (
    <div className="panel">
      <div className="status" aria-hidden="true">
        <span>CPH</span>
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
      <time dateTime={now.toISOString()} aria-hidden="true">
        {calendar.format(now).replace(',', '')}
        <span>{hours}<b>:</b>{minutes}</span>
      </time>
      <button className="unlock" type="button" aria-label="Unlock phone and show introduction" hidden />
      <div className="shortcuts" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M6 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3.5a1 1 0 0 0-.8-1l-4-.9q-.6-.1-1 .4l-1.6 1.7a18 18 0 0 1-6.3-6.3L9 8.8q.5-.4.4-1l-.9-4Q8.4 3 7 3Z" />
        </svg>
        <svg viewBox="0 0 24 24">
          <path fillRule="evenodd" d="M2 8q0-2 2-2h3l2-2h6l2 2h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2ZM12 8.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 1 0 0-9M12 10a3 3 0 1 0 0 6 3 3 0 1 0 0-6" />
        </svg>
      </div>
    </div>
  )
}
