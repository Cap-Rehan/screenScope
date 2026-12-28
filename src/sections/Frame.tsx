import { useState } from 'react'
import { useEnv } from '../components/ui'
import { extraArea, masterShown } from '../lib/geometry'

const frames = [
  { ratio: 2.39, name: 'Widescreen', detail: 'Try a taller frame to see more of the sun and dunes.' },
  { ratio: 1.90, name: 'IMAX', detail: 'Priya can show this taller frame when a film includes expanded IMAX scenes.' },
  { ratio: 1.43, name: 'Full-height IMAX', detail: 'Only select IMAX venues can show this full frame. Priya goes up to 1.90.' },
]

export default function Frame() {
  const { still } = useEnv()
  const [selected, setSelected] = useState(0)
  const { ratio, name, detail } = frames[selected]
  const crop = (1 - masterShown(ratio)) * 50
  return (
    <section className="chapter frames" id="frame" aria-labelledby="frame-title">
      <div className="comparison">
        <img src={still.src} alt={still.local ? 'Your comparison image' : 'Paul and Chani in front of the sun on Arrakis'}
          style={{ clipPath: `inset(${crop}% 0)` }} />
        <div className="frame-lines" style={{ insetBlock: `${crop}%` }} />
      </div>
      <div className="console">
        <p className="kicker">01 / The frame</p>
        <h2 className="display" id="frame-title">One shot. <br />Three frames.</h2>
        <div className="presets" role="group" aria-label="Aspect ratio">
          {frames.map((f, i) => (
            <button key={f.ratio} className="chip" aria-pressed={selected === i}
              onClick={() => setSelected(i)}>{f.ratio.toFixed(2)}:1</button>
          ))}
        </div>
        <div className="explanation" aria-live="polite">
          <strong>{name}</strong>
          {selected > 0 && <span> · +{Math.round(extraArea(2.39, ratio) * 100)}% area</span>}
          <p>{still.local && selected === 0 ? 'Choose a taller frame to see more above and below.' : detail}</p>
        </div>
        <p className="small">Same width, different crops. How much you see depends on the film and the cinema.</p>
        <a className="next" href="#priya">Try a seat at Priya ↓</a>
      </div>
    </section>
  )
}
