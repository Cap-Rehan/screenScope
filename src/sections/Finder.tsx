import { useState } from 'react'

type Area = 'Delhi' | 'Noida' | 'Gurugram'

type Venue = {
  name: string
  area: Area
  locality: string
  projection: string
  size?: string
  reason: string
  url: string
}

const AREAS: readonly Area[] = ['Delhi', 'Noida', 'Gurugram']

const VENUES: readonly Venue[] = [
  {
    name: 'PVR Priya',
    area: 'Delhi',
    locality: 'Vasant Vihar',
    projection: 'IMAX with Laser (XT)',
    size: '21 × 11 m',
    reason: 'Our pick for scale. Preview your seat in the auditorium above.',
    url: 'https://www.imax.com/theatre/pvr-priya-imax',
  },
  {
    name: 'PVR Select City Walk',
    area: 'Delhi',
    locality: 'Saket',
    projection: 'IMAX with Laser',
    reason: 'A laser option closer to Saket and Malviya Nagar.',
    url: 'https://www.imax.com/theatre/pvr-select-city-walk-gold-imax',
  },
  {
    name: 'PVR Superplex, Mall of India',
    area: 'Noida',
    locality: 'Sector 18',
    projection: 'IMAX with Laser',
    reason: 'A laser option for Noida and East Delhi.',
    url: 'https://www.imax.com/theatre/pvr-superplex-mall-india-imax',
  },
  {
    name: 'PVR Ambience',
    area: 'Gurugram',
    locality: 'NH-8',
    projection: 'IMAX',
    reason: 'At Ambience Mall on NH-8. Check the show listing for projection details.',
    url: 'https://www.imax.com/theatre/pvr-ambience-gold-imax',
  },
]

export default function Finder({ onReplay }: { onReplay: () => void }) {
  const [area, setArea] = useState<Area>('Delhi')
  const visible = VENUES.filter((v) => v.area === area)

  return (
    <section id="screens" className="bg-void text-screen px-4 py-14 sm:px-8 md:px-12 md:py-20" aria-labelledby="screens-title">
      <div className="mx-auto w-full max-w-4xl">
        <p className="kicker">03 / Delhi NCR · IMAX</p>
        <h2 id="screens-title" className="display mt-2 text-[clamp(2.4rem,6vw,4.5rem)] text-screen">
          Find your screen.
        </h2>
        <p className="small mt-3 max-w-[56ch] text-screen/80">
          Choose your area, then check the cinema’s listing for your film.
        </p>

        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter venues by area">
          {AREAS.map((a) => (
            <button
              key={a}
              type="button"
              className="chip"
              aria-pressed={area === a}
              onClick={() => setArea(a)}
            >
              {a}
            </button>
          ))}
        </div>

        <ul className="venue-list" aria-live="polite">
          {visible.map(v => (
            <li key={v.url}>
              <a href={v.url} target="_blank" rel="noreferrer" aria-label={`Open ${v.name} on IMAX`}>
                <div className="row-ends">
                  <h3 className="display">{v.name}</h3>
                  <span className="text-lamp text-2xl" aria-hidden="true">↗</span>
                </div>
                <p className="text-lamp">{v.locality} · {v.projection}{v.size && ` · ${v.size}`}</p>
                <p className="small">{v.reason}</p>
              </a>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onReplay} className="action">↻ See it again</button>
      </div>
    </section>
  )
}
