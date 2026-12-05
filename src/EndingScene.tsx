import type { CSSProperties } from 'react'

export default function EndingScene({
  outcome,
  onDone,
  onResults,
}: {
  outcome: 'escaped' | 'failed'
  onDone: () => void
  onResults: () => void
}) {
  const won = outcome === 'escaped'
  return (
    <main className={`experience ending ${won ? 'ending-won' : 'ending-lost'}`}>
      <div className="end-bg end-bg-dark" style={{ backgroundImage: 'url("/start-rooftop.png")' }} />
      {won && <div className="end-bg end-bg-dawn" style={{ backgroundImage: 'url("/ending-dawn.png")' }} />}
      {won && <div className="end-light" />}
      {!won && (
        <>
          <div className="end-red" />
          <div className="end-smoke" />
          <i className="end-fire end-fire-a" />
          <i className="end-fire end-fire-b" />
          <i className="end-fire end-fire-c" />
          <i className="end-fire end-fire-d" />
        </>
      )}
      {won &&
        [0, 1, 2, 3].map((n) => (
          <svg
            key={n}
            className="end-bird"
            viewBox="0 0 24 10"
            aria-hidden="true"
            style={{ '--y': `${12 + n * 7}%`, '--d': `${4 + n * 2.5}s` } as CSSProperties}
          >
            <path d="M1 8c4-7 8-7 11-1 3-6 7-6 11 1" />
          </svg>
        ))}

      <header className="hud">
        <div className="start-brand">
          <span className="start-brand-mark"><i /></span>
          <div className="start-brand-copy">
            <span className="broadcast"><i />EMERGENCY BROADCAST</span>
            <span className="start-eyebrow">AI ESCAPE ROOM</span>
            <strong><span>AI ESCAPE</span> <em>ROOM</em></strong>
            <small>SURVIVAL ARCHIVE / 2041</small>
          </div>
        </div>
        <div className="signal">
          <span className="signal-bars"><i /><i /><i /></span>
          <span>CONNECTION SECURE</span>
        </div>
      </header>

      <div className="end-stage">
        <div className="end-heli" aria-hidden="true">
          <svg viewBox="0 0 520 210" role="presentation">
            <defs>
              <linearGradient id="end-fuse" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#4f5d40" />
                <stop offset=".22" stopColor="#0d130e" />
                <stop offset="1" stopColor="#151912" />
              </linearGradient>
              <linearGradient id="end-glass" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#9dab82" stopOpacity=".4" />
                <stop offset=".42" stopColor="#4f5d40" stopOpacity=".62" />
                <stop offset="1" stopColor="#0d130e" />
              </linearGradient>
            </defs>
            <g stroke="#9dab82" strokeWidth="1">
              <path d="M185 82 86 66 21 73 90 88l99 25Z" fill="#0d130e" />
              <path d="m83 67-21-25-18-2 17 31Zm22 8L89 42l-14-2 10 36Z" fill="#151912" />
              <path d="M171 82c24-36 72-55 132-48 49 6 87 28 105 66l50 12-4 18-53 2c-21 30-62 48-121 48-85 0-135-33-135-71 0-10 9-19 26-27Z" fill="url(#end-fuse)" />
              <path d="M214 59c23-15 54-21 88-17 39 4 69 20 86 46l-83-2-100-4Z" fill="url(#end-glass)" />
              <path d="m305 43 1 43-8 1-6-47Zm-99 42 99 1-7 48-135-13c-5-14 7-28 43-36Z" fill="#151912" opacity=".7" />
              <path d="M312 94h90c7 12 7 27 0 38h-95Z" fill="#0d130e" />
              <path d="M269 85h10v89h-10z" fill="#151912" />
              <path d="M172 150h244m-215 0-18 24m203-24 18 24m-235 0h49m168 0h43" fill="none" stroke="#151912" strokeWidth="8" strokeLinecap="round" />
              <circle cx="457" cy="120" r="34" fill="none" stroke="#4f5d40" strokeWidth="5" />
              <g className="end-tail">
                <path d="M457 84v72M421 120h72" stroke="#9dab82" strokeWidth="4" strokeLinecap="round" />
              </g>
              <path d="M306 39v-18h-47v18" fill="#151912" />
              <circle cx="176" cy="112" r="3" fill="#ff4a3a" stroke="none" />
            </g>
          </svg>
          <div className="end-rotor" />
          {!won && <div className="end-trail" />}
        </div>
      </div>

      {!won && (
        <>
          <span className="end-tracer end-tracer-a" />
          <span className="end-tracer end-tracer-b" />
          <span className="end-tracer end-tracer-c" />
          <div className="end-flash" />
        </>
      )}

      <section className="end-final">
        <span>{won ? 'EXPEDITION COMPLETE' : 'EXPEDITION LOST'}</span>
        <h1>{won ? <>CURE <em>DELIVERED</em></> : <>THE CURE <em>WAS LOST</em></>}</h1>
        <p>{won ? 'The helicopter lifts into a clear sky. The world begins to heal.' : 'The helicopter went down with the cure. The system remembers.'}</p>
        <div className="end-actions">
          <div className="end-buttons">
            <button className="action-button action-primary" onClick={onDone}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m3.5 6.5 5-2.5 7 3 5-2.5v13l-5 2.5-7-3-5 2.5v-13Z" />
                <path d="M8.5 4v13m7-10v13" />
              </svg>
              <span><small>MISSION ARCHIVE</small>BACK TO ARCHIVE</span>
              <b>01</b>
            </button>
            <button className="action-button action-secondary" onClick={onResults}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5" />
              </svg>
              <span><small>FINAL REPORT</small>VIEW RESULTS</span>
              <b>02</b>
            </button>
          </div>
          <p className="end-line">
            {won ? "You made it out. I'll remember how you did it." : 'I saw every choice you made. Try again.'}
          </p>
        </div>
      </section>

      <button className="end-skip" onClick={onDone}>Skip</button>

      <div className="radio-transcript" aria-live="off">
        {won ? (
          <>
            <span>HELICOPTER AIRBORNE. CURE ON BOARD</span>
            <span>SKIES CLEAR. HEADING FOR THE CITY</span>
            <span>ALL UNITS: THE WORLD IS WAITING</span>
          </>
        ) : (
          <>
            <span>MAYDAY. ROTOR HIT. WE ARE GOING DOWN</span>
            <span>CURE LOST IN THE EAST DISTRICT</span>
            <span>REPEAT, CURE LOST. NO SURVIVORS</span>
          </>
        )}
      </div>

      <div className="coordinates">
        <span>37°14&apos;N</span><i /><span>SECTOR 09</span><i /><span>{won ? '06:12' : '19:42'} LOCAL</span>
      </div>
    </main>
  )
}