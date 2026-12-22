import { Fragment, useEffect, useRef, useState } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useWhileActive } from '../lib/hooks'
import { resetProjection, stage, SCREEN_W, DIVE_U, DIVE_V } from '../scene/state'
import { ROWS, seatEye } from '../scene/rows'
import { Ev } from '../components/Ev'
import { cutoffFrequency, impliedK, KODAK_MTF, MTF_FREQS, pixelsPerDegree, viewAngleDeg, type Layer } from '../lib/geometry'
import { Seg, pct, useEnv } from '../components/ui'

const W = 200 // screen width in SVG units
const MAX_PPD = 130

function SeatDiagram({ d }: { d: number }) {
  const sy = 24 + d * W
  const half = viewAngleDeg(d) / 2
  return (
    <svg viewBox="0 0 400 440" className="w-full max-w-[26rem]" aria-hidden="true">
      <line x1={100} y1={20} x2={300} y2={20} stroke="var(--color-lamp)" strokeWidth={5} strokeLinecap="round" />
      <text x={200} y={12} textAnchor="middle" fill="var(--color-ash)" fontSize={12}>
        screen
      </text>
      <path d={`M100 20 L200 ${sy} L300 20`} fill="rgb(255 165 49 / 0.08)" stroke="var(--color-screen)" strokeOpacity={0.5} />
      <circle cx={200} cy={sy} r={8} fill="var(--color-screen)" />
      <text x={214} y={sy + 4} fill="var(--color-screen)" fontSize={13}>
        you
      </text>
      <text x={200} y={sy - 26} textAnchor="middle" fill="var(--color-screen)" fontSize={14} className="figure">
        {Math.round(half * 2)}°
      </text>
    </svg>
  )
}

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div className="grid grid-cols-[2.5rem_1fr_3.5rem] items-center gap-3">
      <span className="small">{label}</span>
      <div className="relative h-3 rounded-full bg-velvet">
        <div className="absolute inset-y-0 left-0 rounded-full bg-lamp" style={{ width: `${(Math.min(value, MAX_PPD) / MAX_PPD) * 100}%` }} />
        {[60, 94].map((m) => (
          <div key={m} className="absolute -inset-y-1.5 w-px bg-screen" style={{ left: `${(m / MAX_PPD) * 100}%` }} />
        ))}
      </div>
      <span className="figure text-right font-bold">{Math.round(value)}</span>
    </div>
  )
}

const FRAME_MM = 69.6
const CUTOFFS = [0.8, 0.5, 0.4, 0.3, 0.2] as const
const LAYERS: { key: Layer; name: string; stroke: string; dash?: string }[] = [
  { key: 'red', name: 'Red layer', stroke: 'var(--color-lamp)' },
  { key: 'green', name: 'Green layer', stroke: 'var(--color-screen)' },
  { key: 'blue', name: 'Blue layer', stroke: 'var(--color-ash)', dash: '5 4' },
]
const F_LO = 2.5
const F_HI = 160
const CHART_END = MTF_FREQS[MTF_FREQS.length - 1]

/** Kodak's measured curves: the same negative gives a different "K" depending on where you cut it. */
function FilmK() {
  const [c, setC] = useState<(typeof CUTOFFS)[number]>(0.5)
  const X = (f: number) => 40 + (Math.log(f / F_LO) / Math.log(F_HI / F_LO)) * 340
  const Y = (v: number) => 200 - (v / 1.2) * 180
  const curve = (key: Layer) =>
    MTF_FREQS.map((f, i) => `${i ? 'L' : 'M'}${X(f).toFixed(1)} ${Y(KODAK_MTF[key][i]).toFixed(1)}`).join(' ')
  const maxK = impliedK(CHART_END, FRAME_MM).toFixed(1)

  return (
    <aside className="panel grid gap-8 lg:col-span-2 lg:grid-cols-[1fr_1.1fr] lg:items-center" aria-labelledby="film-title">
      <div>
        <h3 id="film-title" className="display h-sub">
          And film?
        </h3>
        <p className="body mt-3">
          Film has no pixels. Detail fades gradually as it gets finer, and Kodak publishes that fade as a curve for
          each colour layer of its stock (MTF)
          <Ev k="claim" s="kodak" />. Pick how much contrast still counts as &ldquo;detail&rdquo; and the same negative
          gives a different &ldquo;K&rdquo;. For this stock, Kodak&rsquo;s chart stops at 80 cycles per millimetre, about{' '}
          {maxK}K across a 15/70 frame. IMAX&rsquo;s &ldquo;14K to 16K per color&rdquo; describes detail finer than
          that published curve shows
          <Ev k="claim" s="ymcinema16k" />.
        </p>
        <div className="mt-5">
          <Seg label="Count detail down to this much contrast" options={CUTOFFS} value={c} onChange={setC} format={pct} />
        </div>
        <dl className="readout mt-5" aria-live="polite">
          {LAYERS.map(({ key, name }) => {
            const f = cutoffFrequency(key, c)
            return (
              <Fragment key={key}>
                <dt>
                  {name}, across a 69.6 mm frame
                  <Ev k="estimate" />
                </dt>
                <dd className="figure">{f ? `${impliedK(f, FRAME_MM).toFixed(1)}K` : `>${maxK}K`}</dd>
              </Fragment>
            )
          })}
        </dl>
        <p className="small mt-4">
          &ldquo;&gt;{maxK}K&rdquo; means the layer is still above that contrast where Kodak&rsquo;s chart ends; how
          far beyond isn&rsquo;t published. Curves are VISION3 500T 5219, read off Kodak&rsquo;s chart, for the camera
          negative only. Lenses, prints and projection all lose more.
        </p>
      </div>
      <svg viewBox="0 0 400 240" className="w-full" aria-hidden="true">
        <rect x={X(CHART_END)} y={20} width={380 - X(CHART_END)} height={180} fill="rgb(142 134 123 / 0.12)" />
        <text x={(X(CHART_END) + 380) / 2} y={36} textAnchor="middle" fill="var(--color-ash)" fontSize={10}>
          not charted
        </text>
        <line x1={40} y1={200} x2={380} y2={200} stroke="var(--color-ash)" strokeOpacity={0.5} />
        <line x1={40} y1={20} x2={40} y2={200} stroke="var(--color-ash)" strokeOpacity={0.5} />
        {[5, 10, 20, 40, 80].map((f) => (
          <text key={f} x={X(f)} y={216} textAnchor="middle" fill="var(--color-ash)" fontSize={11} className="figure">
            {f}
          </text>
        ))}
        <text x={380} y={234} textAnchor="end" fill="var(--color-ash)" fontSize={11}>
          cycles per mm (finer detail →)
        </text>
        {[0, 0.5, 1].map((v) => (
          <text key={v} x={34} y={Y(v) + 4} textAnchor="end" fill="var(--color-ash)" fontSize={11}>
            {v * 100}%
          </text>
        ))}
        <line x1={40} y1={Y(c)} x2={380} y2={Y(c)} stroke="var(--color-lamp)" strokeOpacity={0.6} strokeDasharray="4 4" />
        {LAYERS.map(({ key, stroke, dash }) => {
          const f = cutoffFrequency(key, c)
          return (
            <g key={key}>
              <path d={curve(key)} fill="none" stroke={stroke} strokeWidth={2} strokeDasharray={dash} />
              {f && <circle cx={X(f)} cy={Y(c)} r={4.5} fill={stroke} />}
            </g>
          )
        })}
      </svg>
    </aside>
  )
}

/** Scroll-driven walk from the seats up to the screen until the photo's own pixels show. */
function Dive() {
  const track = useRef<HTMLDivElement>(null)
  const { webgl, reduced, still } = useEnv()
  const [p, setP] = useState(0)

  useEffect(() => {
    const st = ScrollTrigger.create({
      trigger: track.current,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => setP(self.progress),
      onRefresh: (self) => setP(self.progress),
    })
    setP(st.progress)
    return () => {
      st.kill()
      stage.dive = 0
    }
  }, [])

  // In over the first 60% of the track, hold, then back out so the next part reads over the seats again.
  const raw = p < 0.6 ? p / 0.6 : p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2
  const dive = reduced ? (raw > 0.5 ? 1 : 0) : raw
  useEffect(() => {
    stage.dive = dive
  }, [dive])
  const close = dive > 0.85

  return (
    <div ref={track} style={{ height: '260svh' }}>
      <div className="flex h-svh flex-col justify-end gap-6 px-[clamp(1rem,4vw,4rem)] pb-[12svh]" style={{ position: 'sticky', top: 0 }}>
        {!webgl && (
          <div
            aria-hidden="true"
            className="mx-auto aspect-[1.9] w-[min(90vw,44rem)] bg-no-repeat"
            style={{
              backgroundImage: `url(${still.src})`,
              backgroundSize: `${100 + dive * 3900}% auto`,
              backgroundPosition: `${DIVE_U * 100}% ${DIVE_V * 100}%`,
              imageRendering: 'pixelated',
            }}
          />
        )}
        <div className="panel max-w-[40rem] self-start" aria-live="polite">
          {close ? (
            <p className="lede max-w-[40ch]">
              This photo is {still.width.toLocaleString()} pixels wide, about {Math.round(still.width / 1000)}K. Up
              close, each pixel is a hard-edged square. Back in your seat they blur together. So how far back is far
              enough?
            </p>
          ) : (
            <p className="display h-sub">Walk up to the screen.</p>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Pixels() {
  const section = useRef<HTMLElement>(null)
  // The dive lands on a 1.90 picture, the shape of most IMAX screens.
  useWhileActive(section, resetProjection, [])
  const { webgl } = useEnv()
  const [row, setRow] = useState(stage.row)
  const distance = seatEye(row)[2]
  const d = distance / SCREEN_W
  const angle = Math.round(viewAngleDeg(d))
  const chooseRow = (next: number) => {
    stage.row = next
    setRow(next)
  }
  const p2k = pixelsPerDegree(2048, d)
  const p4k = pixelsPerDegree(4096, d)
  const verdict =
    p2k >= 60
      ? 'Even 2K clears the 60 pixels per degree benchmark here.'
      : p4k >= 60
        ? '2K falls below the 60 mark here; 4K stays above it.'
        : 'This close, even 4K falls below 60 pixels per degree.'

  return (
    <section ref={section} data-shot="pixels" aria-labelledby="pixels-title">
      <Dive />
      <div className="intro scrim">
        <h2 id="pixels-title" className="display h-section max-w-[13ch]">
          Pixels only matter until your eye runs out.
        </h2>
        <p className="body mt-5">
          IMAX with Laser uses two 4K projectors
          <Ev k="claim" s="whathifi" /> and Dolby Cinema uses two 4K laser projection heads
          <Ev k="claim" s="christie" />, so pixel count alone doesn&rsquo;t separate them. What changes with your seat is
          how many pixels land in each degree of your view.
        </p>
        <p className="body">
          The 20/20 benchmark is about 60 pixels per degree, and a 2025 lab study put the eye&rsquo;s limit nearer 94
          <Ev k="independent" s="acuity" />. That study used displays, not cinemas.
        </p>
        <p className="body mt-5">
          Pick a row and compare the view. The screen stays 20 metres wide. As you move back, the same pixels
          fit into a smaller angle.
        </p>
      </div>

      <div data-shot="seat" className="seat-demo">
        <div className="seat-view">
          {webgl ? (
            <div role="img" aria-label={`View from row ${row + 1}. The screen spans ${angle} degrees.`} />
          ) : <SeatDiagram d={d} />}
          <div className="seat-console">
            <div>
              <label className="flex items-baseline justify-between gap-2" htmlFor="seat">
                <span className="display h-sub">Row {row + 1} <span className="small">of {ROWS}</span></span>
                <span className="figure text-sm">{distance.toFixed(0)} m away · {angle}° wide</span>
              </label>
              <input id="seat" type="range" min={1} max={ROWS} step={1} value={row + 1}
                aria-valuetext={`Row ${row + 1}, ${distance.toFixed(0)} metres from the screen`}
                onChange={(e) => chooseRow(+e.target.value - 1)} />
              <div className="flex justify-between">
                {([['Front', 0], ['Middle', 6], ['Back', ROWS - 1]] as const).map(([name, index]) => (
                  <button key={name} className="chip" type="button" aria-pressed={row === index}
                    onClick={() => chooseRow(index)}>{name}</button>
                ))}
              </div>
            </div>
            <div className="space-y-2" aria-live="polite">
              <p className="small">Pixels per degree <Ev k="estimate" /> · Ticks at 60 and 94</p>
              <Bar label="2K" value={p2k} />
              <Bar label="4K" value={p4k} />
              <p>{verdict}</p>
            </div>
          </div>
        </div>
      </div>
      <div className="scene grid items-center">
        <FilmK />
      </div>
    </section>
  )
}
