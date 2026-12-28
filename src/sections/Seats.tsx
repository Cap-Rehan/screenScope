import { EDGE_ADVANCE } from '../scene/screenCurve'
import { useState, useEffect } from 'react'
import { stage, SCREEN_W } from '../scene/state'
import { ROWS, seatEye, centreSeat, firstNumber, labels, seatsByRow } from '../scene/rows'
import { useEnv } from '../components/ui'

const W = 200 // screen width in SVG units
function SeatDiagram({ d, offset, angle }: { d: number; offset: number; angle: number }) {
  const sy = 20 + d * W
  const edge = 20 + EDGE_ADVANCE / SCREEN_W * W
  const x = 200 + offset * W
  return (
    <svg viewBox="0 0 400 265" className="diagram" role="img" aria-label={`Seat position, screen spans ${angle} degrees`}>
      <path d={`M100 ${edge} Q200 ${40 - edge} 300 ${edge}`} fill="none" stroke="var(--color-lamp)" strokeWidth={5} strokeLinecap="round" />
      <text x={200} y={12} textAnchor="middle" fill="var(--color-ash)" fontSize={12}>
        screen
      </text>
      <path d={`M100 ${edge} L${x} ${sy} L300 ${edge}`} fill="rgb(255 165 49 / 0.08)" stroke="var(--color-screen)" strokeOpacity={0.5} />
      <circle cx={x} cy={sy} r={8} fill="var(--color-screen)" />
      <text x={x + 14} y={sy + 4} fill="var(--color-screen)" fontSize={13}>
        you
      </text>
      <text x={200} y={sy - 26} textAnchor="middle" fill="var(--color-screen)" fontSize={14} className="figure">
        {angle}°
      </text>
    </svg>
  )
}

export default function Seats({ replay }: { replay: number }) {
  const { webgl } = useEnv()
  const [row, setRow] = useState(stage.row)
  const [overview, setOverview] = useState(stage.overview)
  const showRoom = (value: boolean) => {
    stage.overview = value
    setOverview(value)
  }
  const [seat, setSeat] = useState(stage.seat)
  useEffect(() => {
    setRow(stage.row)
    setSeat(stage.seat)
    setOverview(stage.overview)
  }, [replay])
  const [x, , distance] = seatEye(row, seat)
  const edgeDistance = distance - EDGE_ADVANCE
  const angle = Math.round((Math.atan((SCREEN_W / 2 - x) / edgeDistance) +
    Math.atan((SCREEN_W / 2 + x) / edgeDistance)) * 180 / Math.PI)
  const choose = (next: number, number = centreSeat(next)) => {
    showRoom(false)
    stage.row = next
    stage.seat = number
    setRow(next)
    setSeat(number)
  }
  const id = labels[row] + String(seat).padStart(2, '0')

  return (
    <section id="priya" className="chapter seats" aria-labelledby="seat-title">
      <div className="seat-media">
        <div id="seat-stage" role="img" aria-label={overview ? 'View of auditorium from screen' : `View from ${id}, ${angle} degrees wide`}>
          {!webgl && <SeatDiagram d={distance / SCREEN_W} offset={x / SCREEN_W} angle={angle} />}
        </div>
        {webgl && <button type="button" className="chip room-toggle" aria-pressed={overview}
          onClick={() => showRoom(!overview)}>{overview ? `Return to ${id}` : 'See auditorium'}</button>}
      </div>
      <div className="console">
        <p className="kicker">02 / Priya IMAX · Delhi</p>
        <h2 id="seat-title" className="display">Pick your seat.</h2>
        <div className="presets" role="group" aria-label="Compare seats">
          {([[0, centreSeat(0)], [5, 11], [7, centreSeat(7)], [8, 16], [13, 8]] as const).map(([r, n]) => (
            <button key={r} className="chip" type="button" aria-pressed={row === r && seat === n}
              onClick={() => choose(r, n)}>{labels[r]}{String(n).padStart(2, '0')}</button>
          ))}
        </div>
        <div className="seat-select">
          <label>Row
            <select value={row} onChange={e => choose(+e.target.value)}>
              {labels.map((name, i) => <option value={i} key={name}>{name}</option>)}
            </select>
          </label>
          <label>Seat
            <select value={seat} onChange={e => choose(row, +e.target.value)}>
              {seatsByRow[row].map((_, i) => {
                const n = firstNumber(row) + i
                return <option key={n} value={n}>{String(n).padStart(2, '0')}</option>
              })}
            </select>
          </label>
        </div>
        <input id="seat" type="range" min={0} max={ROWS - 1} value={row} aria-label="Move from front to back"
          aria-valuetext={`Row ${labels[row]}`} onChange={e => choose(+e.target.value)} />
        <div className="row-ends small"><span>Front</span><span>Back</span></div>
        <p className="small" aria-live="polite">{id} · Estimated {distance.toFixed(1)} m back · {angle}° wide</p>
        <a className="next" href="#screens">Find a screen nearby ↓</a>
      </div>
    </section>
  )
}
