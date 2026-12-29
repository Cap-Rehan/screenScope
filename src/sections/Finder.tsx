import { useState } from 'react'
import { frames, places, regions, screens, shortlist, type Frame, type Screen } from '../lib/finder'
import './finder.css'

const films: Record<string, { frame: Frame; url: string }> = {
  'Dune: Part Two': { frame: 'imax', url: 'https://www.imax.com/news/dune-part-two-now-playing-in-imax' },
  'The Odyssey': { frame: 'imax', url: 'https://www.odysseymovie.com/explore-formats/' },
  'John Wick: Chapter 4': { frame: 'scope', url: 'https://www.rottentomatoes.com/m/john_wick_chapter_4' },
  'Schindler’s List': { frame: 'flat', url: 'https://www.rottentomatoes.com/m/schindlers_list' },
}

function size(s: Screen) {
  if (!s.width) return 'Size unverified'
  return (s.measured ? '' : '≈ ') + Math.round(s.width) +
    (s.height ? ' × ' + Math.round(s.height) + ' ft' : ' ft wide')
}

function why(frame: Frame, matches: Screen[]) {
  if (!matches.length) return 'A local large screen to check. Confirm the presentation with the cinema.'
  if (frame === 'imax') {
    const laser = matches.filter(item => /laser/i.test(item.display))
    const reason = laser.length > 1 && laser.every(item => item.width)
      ? 'The widest listed laser IMAX in this area.'
      : laser.length ? 'Our local pick for IMAX with Laser.' : 'A local IMAX option.'
    return reason + ' Expanded scenes reach 1.90:1 here, short of the full 1.43:1 frame.'
  }
  if (frame === 'flat') return 'A taller screen for Flat releases. Check that this show uses the Flat version.'
  if (frame === 'scope') return 'The reported Scope screen suits a wide 2.39:1 picture with minimal black bars.'
  return ''
}

function Links({ screen: s }: { screen: Screen }) {
  const map = 'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent([s.venue, s.area, s.city, 'India'].join(', '))
  return <div className="screen-links">
    {s.venue === 'PVR Priya' && <a href="#priya">Preview seats ↑</a>}
    <a href={map} target="_blank" rel="noreferrer">Map ↗</a>
    <a href={s.source} target="_blank" rel="noreferrer">{s.format === 'IMAX' ? 'IMAX listing' : 'Source'} ↗</a>
    {s.specs && s.specs !== s.source && <a href={s.specs} target="_blank" rel="noreferrer">Specs ↗</a>}
  </div>
}

function Specs({ screen: s }: { screen: Screen }) {
  const tech = [s.display, s.audio].filter(Boolean).join(' · ')
  return <>
    <p>{size(s)}{s.shape && ' · ' + s.shape + ' reported'}</p>
    {tech && <p className="small">{tech} <span>({s.evidence.includes('venue level') ? 'venue claim' : s.evidence.includes('audience') ? 'visitor report' : 'reported'})</span></p>}
    <Links screen={s} />
  </>
}

function List({ items, title, limit = 3 }: { items: Screen[]; title: string; limit?: number }) {
  const [expanded, setExpanded] = useState(false)
  if (!items.length) return null
  return <div className="screen-list">
    <h3 className="kicker">{title} · {items.length}</h3>
    {items.slice(0, expanded ? items.length : limit).map(s => <details key={s.id}>
      <summary>
        <span>{s.venue}<small>{s.area} · {s.city}</small></span>
        <b>{s.format}</b>
      </summary>
      <Specs screen={s} />
    </details>)}
    {items.length > limit && <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? 'Show fewer' : 'Show ' + (items.length - limit) + ' more'}
    </button>}
  </div>
}

export default function Finder({ onReplay }: { onReplay: () => void }) {
  const [place, setPlace] = useState<string>(regions[0])
  const [choice, setChoice] = useState('Dune: Part Two')
  const film = films[choice]
  const frame = film?.frame ?? (choice as Frame)
  const { matches, alternatives } = shortlist(place, frame)
  const browse = frame === 'all' || frame === 'effects'
  const pick = browse ? undefined : matches[0] ?? (alternatives.length === 1 ? alternatives[0] : undefined)
  const remaining = (matches.length ? matches : alternatives).slice(pick ? 1 : 0)
  const other = matches.length ? alternatives : []
  const region = screens.find(s => s.city === place)?.region ?? place
  const id = place + choice
  return <section id="screens" aria-labelledby="screens-title">
    <span className="sr-only">External links open in a new tab.</span>
    <div className="finder">
      <p className="kicker">03 / Screen finder</p>
      <h2 id="screens-title" className="display">Where to <em>watch.</em></h2>
      <div className="finder-inputs">
        <label>Location
          <select value={place} onChange={e => setPlace(e.target.value)}>
            {places.map(p => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label>Film or format
          <select value={choice} onChange={e => setChoice(e.target.value)}>
            <optgroup label="Example films">{Object.keys(films).map(name => <option key={name}>{name}</option>)}</optgroup>
            <optgroup label="By format">{Object.entries(frames).map(([key, label]) =>
              <option value={key} key={key}>{label}</option>)}</optgroup>
          </select>
        </label>
      </div>
      <p className="finder-note small">Check the film, date, language and format before booking. No live showtimes.</p>
      <p role="status" className="sr-only">{matches.length} matches in {place}. {pick?.venue} {pick?.format}</p>
      <div className="finder-results" key={id}>
        {!matches.length && <div className="no-match">
          <p>{frame === 'imax' ? 'No IMAX listed' : 'No confirmed match'} in {place}.</p>
          {place !== region && <button onClick={() => setPlace(region)}>Search {region} →</button>}
          {!alternatives.length && <button onClick={() => setChoice(frame === 'effects' ? 'all' : 'effects')}>
            {frame === 'effects' ? 'See large screens' : 'See special formats'} →</button>}
        </div>}
        {pick && <article className="featured-screen">
          <div className="kicker">{matches.length ? 'Suggested screen' : 'Local alternative'} · {pick.format}</div>
          <h3 className="display">{pick.venue}</h3>
          <p className="small">{pick.area} · {pick.city}</p>
          <p className="fit-reason">{why(frame, matches)}</p>
          <Specs screen={pick} />
        </article>}
        <div className="shortlist">
          <List items={remaining} limit={browse ? 6 : 3} title={browse ? frames[frame] : matches.length ? 'Other matches' : 'Other local screens'} />
          {!!other.length && <details className="other-screens">
            <summary>Other large screens · {other.length}</summary>
            <List items={other} title="Other presentations" />
          </details>}
        </div>
      </div>
      <div className="finder-end">
        <details>
          <summary>How we choose</summary>
          {film && <p><a href={film.url} target="_blank" rel="noreferrer">{choice} ↗</a> · {frames[frame]}</p>}
          <p>We match the selected area and frame first. For IMAX we prefer laser. Within each group we compare reported widths only if all are known. Otherwise we list cinemas alphabetically by city and name.</p>
          <p>Screen sizes are rounded. Sound and seat comfort don’t affect the order. Special formats include motion, side lighting, panoramic projection and LED. Listings checked 29 December 2026.</p>
        </details>
        <button onClick={onReplay}>↻ See it again</button>
      </div>
    </div>
  </section>
}
