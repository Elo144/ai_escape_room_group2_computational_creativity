import type { CSSProperties } from 'react'

export default function StartScreen({ onPlay, onViewMap }: { onPlay: () => void; onViewMap: () => void }) {
  return (
    <main className="experience">
      <div className="start-scene" style={{ backgroundImage: 'url("/start-rooftop.png")' }}>
        <div className="warning-beacon beacon-one" />
        <div className="warning-beacon beacon-two" />
        <div className="warning-beacon beacon-three" />
        <div className="warning-beacon beacon-four" />
        <div className="warning-beacon beacon-five" />
      </div>
      <div className="river-glow" />
      <div className="smoke smoke-one" />
      <div className="smoke smoke-two" />
      <div className="ash ash-near" />
      <div className="ash ash-far" />
      <div className="embers" aria-hidden="true">
        {Array.from({ length: 18 }).map((_, index) => (
          <i
            key={index}
            style={{
              '--i': index,
              '--x': `${(index * 47) % 96}%`,
              '--drift': `${((index % 3) - 1) * 45}px`,
            } as CSSProperties}
          />
        ))}
      </div>
      <div className="alarm-pulse" />
      <div className="vignette" />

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

      {/* NEWS REPORT SLOT: the news-report intro (built by a teammate) goes here */}

      <section className="arrival" aria-label="Mission start">
        <div className="helicopter" aria-hidden="true">
          <div className="rotor rotor-main" />
          <div className="rotor-mast" />
          <svg viewBox="0 0 520 210" role="presentation">
            <defs>
              <linearGradient id="fuselage" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#4f5d40" />
                <stop offset=".22" stopColor="#0d130e" />
                <stop offset="1" stopColor="#151912" />
              </linearGradient>
              <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
                <stop stopColor="#9dab82" stopOpacity=".4" />
                <stop offset=".42" stopColor="#4f5d40" stopOpacity=".62" />
                <stop offset="1" stopColor="#0d130e" />
              </linearGradient>
              <filter id="shadow">
                <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#151912" floodOpacity=".65" />
              </filter>
            </defs>
            <g filter="url(#shadow)" stroke="#9dab82" strokeWidth="1">
              <path d="M185 82 86 66 21 73 90 88l99 25Z" fill="#0d130e" />
              <path d="m83 67-21-25-18-2 17 31Zm22 8L89 42l-14-2 10 36Z" fill="#151912" />
              <path d="M171 82c24-36 72-55 132-48 49 6 87 28 105 66l50 12-4 18-53 2c-21 30-62 48-121 48-85 0-135-33-135-71 0-10 9-19 26-27Z" fill="url(#fuselage)" />
              <path d="M214 59c23-15 54-21 88-17 39 4 69 20 86 46l-83-2-100-4Z" fill="url(#glass)" />
              <path d="m305 43 1 43-8 1-6-47Zm-99 42 99 1-7 48-135-13c-5-14 7-28 43-36Z" fill="#151912" opacity=".7" />
              <path d="M312 94h90c7 12 7 27 0 38h-95Z" fill="#0d130e" />
              <path d="M269 85h10v89h-10z" fill="#151912" />
              <path d="m261 102-76-5-12 11 87 15Zm29 0 91 2 14 13-105 7Z" fill="#4f5d40" opacity=".38" />
              <path d="M172 150h244m-215 0-18 24m203-24 18 24m-235 0h49m168 0h43" fill="none" stroke="#151912" strokeWidth="8" strokeLinecap="round" />
              <circle cx="457" cy="120" r="34" fill="none" stroke="#4f5d40" strokeWidth="5" />
              <circle cx="457" cy="120" r="7" fill="#151912" />
              <g className="tail-rotor">
                <path d="M457 84v72M421 120h72" stroke="#9dab82" strokeWidth="4" strokeLinecap="round" />
                <path d="m432 95 50 50m0-50-50 50" stroke="#4f5d40" strokeWidth="3" strokeLinecap="round" />
              </g>
              <path d="M306 39v-18h-47v18" fill="#151912" />
              <circle cx="176" cy="112" r="3" fill="#ff4a3a" className="nav-light" stroke="none" />
              <circle cx="406" cy="116" r="3" fill="#c5d58b" stroke="none" />
            </g>
          </svg>
          <div className="downwash" />
        </div>

        <div className="actions">
          <div className="button-row">
            <button className="action-button action-primary" onClick={onPlay}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m9 6 9 6-9 6V6Z" />
              </svg>
              <span><small>BEGIN MISSION</small>PLAY</span>
              <b>01</b>
            </button>
            <button className="action-button action-secondary" onClick={onViewMap}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m3.5 6.5 5-2.5 7 3 5-2.5v13l-5 2.5-7-3-5 2.5v-13Z" />
                <path d="M8.5 4v13m7-10v13" />
              </svg>
              <span><small>AREA INTEL</small>VIEW MAP</span>
              <b>02</b>
            </button>
          </div>
          <p className="observer-line">I&apos;m watching how you approach this. Choose carefully.</p>
        </div>
      </section>

      <div className="radio-transcript" aria-live="off">
        <span>UNIT 4 TO BASE... NO CONTACT FROM THE EAST DISTRICT</span>
        <span>PERIMETER LOST. REPEAT, PERIMETER LOST</span>
        <span>ALL SURVIVORS TO EXTRACTION POINT</span>
      </div>

      <div className="coordinates">
        <span>37°14&apos;N</span><i /><span>SECTOR 09</span><i /><span>19:42 LOCAL</span>
      </div>
    </main>
  )
}