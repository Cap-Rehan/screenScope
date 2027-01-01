import { useEffect, useState } from 'react'
import {
  buildFinderQuery,
  defaultComparePair,
  filmGroups,
  filmList,
  films,
  formatSize,
  frames,
  groupMaxWidth,
  isAudioDisputed,
  nearestPlace,
  readFinderState,
  regions,
  screens,
  seatGuide,
  shortlist,
  sizeEvidenceTag,
  techEvidenceTag,
  type EvidenceTag,
  type Film,
  type Frame,
  type Screen,
} from '../lib/finder'
import ComparePanel from './ComparePanel'
import './finder.css'

function Badge({ tag }: { tag: EvidenceTag }) {
  return <span className={`evidence-tag tone-${tag.tone}`}>{tag.label}</span>
}

function why(frame: Frame, matches: Screen[], film?: Film) {
  if (!matches.length) return 'A local large screen to check. Confirm the presentation with the cinema.'
  if (frame === 'imax') {
    const laser = matches.filter(item => /laser/i.test(item.display))
    const reason = laser.length > 1 && laser.every(item => item.width)
      ? 'The widest listed laser IMAX in this area.'
      : laser.length ? 'Our local pick for IMAX with Laser.' : 'A local IMAX option.'
    const ratioNote = film?.nativeRatio === '1.43:1'
      ? ` ${film.title} has 1.43:1 scenes, but every local IMAX caps at 1.90:1.`
      : film?.nativeRatio === '1.90:1'
        ? ` Matches ${film.title}’s 1.90:1 expanded frame.`
        : ' Expanded scenes reach 1.90:1 here, short of the full 1.43:1 frame.'
    return reason + ratioNote
  }
  if (frame === 'flat') return 'A taller screen for Flat releases. Check that this show uses the Flat version.'
  if (frame === 'scope') return 'The reported Scope screen suits a wide 2.39:1 picture with minimal black bars.'
  return ''
}

function WidthBar({ width, maxWidth, label }: { width: number; maxWidth: number; label: string }) {
  const pct = Math.max(8, Math.round((width / maxWidth) * 100))
  return (
    <div className="width-bar" aria-label={label} title={label}>
      <span className="width-bar-fill" style={{ width: `${pct}%` }} />
    </div>
  )
}

function Links({
  screen: s,
  onCompare,
  onPreviewSeat,
}: {
  screen: Screen
  onCompare: (screen: Screen) => void
  onPreviewSeat: (row: string, seat: number) => void
}) {
  const map = 'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent([s.venue, s.area, s.city, 'India'].join(', '))
  const guide = seatGuide(s)
  return (
    <div className="screen-links">
      {guide && (
        <button type="button" className="text-action" onClick={() => onPreviewSeat(guide.balanced.row, guide.balanced.seat)}>
          Preview {guide.balanced.row}{guide.balanced.seat} ↑
        </button>
      )}
      <button type="button" className="text-action" onClick={() => onCompare(s)}>Compare</button>
      <a href={map} target="_blank" rel="noreferrer">Map ↗</a>
      <a href={s.source} target="_blank" rel="noreferrer">{s.format === 'IMAX' ? 'IMAX listing' : 'Listing'} ↗</a>
      {s.specs && s.specs !== s.source && <a href={s.specs} target="_blank" rel="noreferrer">Specs ↗</a>}
    </div>
  )
}

function Specs({
  screen: s,
  maxWidth,
  onCompare,
  onPreviewSeat,
  showSeats = false,
}: {
  screen: Screen
  maxWidth: number | null
  onCompare: (screen: Screen) => void
  onPreviewSeat: (row: string, seat: number) => void
  showSeats?: boolean
}) {
  const tech = [s.display, isAudioDisputed(s) ? 'Audio disputed' : s.audio].filter(Boolean).join(' · ')
  const sizeTag = sizeEvidenceTag(s)
  const techTag = techEvidenceTag(s)
  const guide = showSeats ? seatGuide(s) : null
  return (
    <>
      <div className="spec-line">
        <span>{formatSize(s)}{s.shape && ` · ${s.shape} reported`}</span>
        <Badge tag={sizeTag} />
      </div>
      {maxWidth && s.width && (
        <WidthBar width={s.width} maxWidth={maxWidth} label={`Reported width ${Math.round(s.width)} ft of ${Math.round(maxWidth)} ft widest in group`} />
      )}
      {tech ? (
        <div className="spec-line small">
          <span>{tech}</span>
          <Badge tag={techTag} />
        </div>
      ) : (
        <div className="spec-line small">
          <span>Projection &amp; audio unverified</span>
          <Badge tag={techTag} />
        </div>
      )}
      {guide && (
        <div className="seat-guide-box">
          <div className="seat-guide-row">
            <span><strong>Balanced</strong> {guide.balanced.label}</span>
            <button type="button" className="text-action" onClick={() => onPreviewSeat(guide.balanced.row, guide.balanced.seat)}>
              Preview {guide.balanced.row}{guide.balanced.seat} ↑
            </button>
          </div>
          <div className="seat-guide-row">
            <span><strong>Closer</strong> {guide.immersive.label}</span>
            <button type="button" className="text-action" onClick={() => onPreviewSeat(guide.immersive.row, guide.immersive.seat)}>
              Preview {guide.immersive.row}{guide.immersive.seat} ↑
            </button>
          </div>
          <p className="small seat-guide-note">{guide.note}</p>
        </div>
      )}
      <Links screen={s} onCompare={onCompare} onPreviewSeat={onPreviewSeat} />
    </>
  )
}

function List({
  items,
  title,
  limit = 3,
  maxWidth,
  onCompare,
  onPreviewSeat,
}: {
  items: Screen[]
  title: string
  limit?: number
  maxWidth: number | null
  onCompare: (screen: Screen) => void
  onPreviewSeat: (row: string, seat: number) => void
}) {
  const [expanded, setExpanded] = useState(false)
  if (!items.length) return null
  return (
    <div className="screen-list">
      <h3 className="kicker">{title} · {items.length}</h3>
      {items.slice(0, expanded ? items.length : limit).map(s => (
        <details key={s.id}>
          <summary>
            <span className="summary-main">
              {s.venue}
              <small>{s.area} · {s.city}</small>
            </span>
            <span className="summary-meta">
              {maxWidth && s.width && <span className="summary-width">{Math.round(s.width)} ft</span>}
              <b>{s.format}</b>
            </span>
          </summary>
          <Specs screen={s} maxWidth={maxWidth} onCompare={onCompare} onPreviewSeat={onPreviewSeat} />
        </details>
      ))}
      {items.length > limit && (
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? 'Show fewer' : `Show ${items.length - limit} more`}
        </button>
      )}
    </div>
  )
}

export default function Finder({
  onReplay,
  onPreviewSeat,
}: {
  onReplay: () => void
  onPreviewSeat: (row: string, seat: number) => void
}) {
  const [initial] = useState(() => readFinderState(location.search))
  const [place, setPlace] = useState<string>(initial.place)
  const [choice, setChoice] = useState<string>(initial.choice)
  const [compareOpen, setCompareOpen] = useState(initial.compareOpen)
  const [compareAId, setCompareAId] = useState<string | null>(initial.compareA)
  const [compareBId, setCompareBId] = useState<string | null>(initial.compareB)
  const [locStatus, setLocStatus] = useState<string>('')
  const [locBusy, setLocBusy] = useState(false)
  const [copyStatus, setCopyStatus] = useState<string>('')

  const film: Film | undefined = Object.hasOwn(films, choice) ? films[choice] : undefined
  const frame: Frame = film ? film.frame : (choice as Frame)
  const { matches, alternatives } = shortlist(place, frame)
  const browse = frame === 'all' || frame === 'effects'
  const pick = browse ? undefined : matches[0] ?? (alternatives.length === 1 ? alternatives[0] : undefined)
  const remaining = (matches.length ? matches : alternatives).slice(pick ? 1 : 0)
  const other = matches.length ? alternatives : []
  const region = screens.find(s => s.city === place)?.region ?? place
  const matchMaxWidth = frame === 'imax' || frame === 'scope' || frame === 'flat' ? groupMaxWidth(matches) : null

  const fallbackPair = defaultComparePair([...matches, ...alternatives]) ?? [screens[0].id, screens[1].id]
  const compareA = screens.find(s => s.id === compareAId) ?? screens.find(s => s.id === fallbackPair[0])!
  const compareB = screens.find(s => s.id === compareBId) ?? screens.find(s => s.id === fallbackPair[1])!

  // Keep the URL query shareable without pushing noisy history entries.
  useEffect(() => {
    const query = buildFinderQuery({
      place,
      choice,
      compareA: compareA.id,
      compareB: compareB.id,
      compareOpen,
    })
    const nextUrl = location.pathname + query + location.hash
    if (location.pathname + location.search + location.hash !== nextUrl) {
      history.replaceState(null, '', nextUrl)
    }
  }, [place, choice, compareA.id, compareB.id, compareOpen])

  const scrollToCompare = () => {
    requestAnimationFrame(() => {
      document.getElementById('compare')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
  }

  const openCompareWith = (target?: Screen) => {
    if (target) {
      const anchor = pick && pick.id !== target.id
        ? pick
        : [...matches, ...alternatives, ...screens].find(s => s.id !== target.id) ?? target
      setCompareAId(anchor.id)
      setCompareBId(target.id)
    } else if (!compareAId || !compareBId) {
      setCompareAId(fallbackPair[0])
      setCompareBId(fallbackPair[1])
    }
    setCompareOpen(true)
    scrollToCompare()
  }

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setLocStatus('Location unavailable in this browser.')
      return
    }
    setLocBusy(true)
    setLocStatus('Checking location…')
    navigator.geolocation.getCurrentPosition(
      pos => {
        setLocBusy(false)
        const result = nearestPlace(pos.coords.latitude, pos.coords.longitude)
        if (result.place) {
          setPlace(result.place)
          setLocStatus(`Set to ${result.place} (≈ ${result.distanceKm} km from city centre).`)
        } else {
          setLocStatus(`Outside covered Indian metros. Nearest covered city: ${result.nearest} (≈ ${result.distanceKm} km).`)
        }
      },
      err => {
        setLocBusy(false)
        setLocStatus(err.code === err.PERMISSION_DENIED
          ? 'Location permission denied. Pick a city above.'
          : 'Could not determine location. Pick a city above.')
      },
      { maximumAge: 300_000, timeout: 8000 },
    )
  }

  const handleCopyLink = async () => {
    const query = buildFinderQuery({
      place,
      choice,
      compareA: compareA.id,
      compareB: compareB.id,
      compareOpen,
    })
    const url = `${location.origin}${location.pathname}${query}#screens`
    try {
      await navigator.clipboard.writeText(url)
      setCopyStatus('Link copied.')
    } catch {
      setCopyStatus('Copy the address bar link to share.')
    }
    window.setTimeout(() => setCopyStatus(''), 2600)
  }

  const id = place + choice
  return (
    <section id="screens" aria-labelledby="screens-title">
      <span className="sr-only">External links open in a new tab.</span>
      <div className="finder">
        <p className="kicker">03 / Screen finder</p>
        <h2 id="screens-title" className="display">Where to <em>watch.</em></h2>

        <div className="finder-inputs">
          <label>Location
            <select value={place} onChange={e => { setPlace(e.target.value); setLocStatus('') }}>
              {regions.filter(region => screens.some(s => s.region === region && s.city !== region)).map(region => (
                <optgroup label={region} key={region}>
                  <option value={region}>{region}</option>
                  {[...new Set(screens.filter(s => s.region === region && s.city !== region).map(s => s.city))].sort().map(city => (
                    <option value={city} key={city}>{city}</option>
                  ))}
                </optgroup>
              ))}
              <optgroup label="Single-city metros">
                {regions.filter(region => !screens.some(s => s.region === region && s.city !== region)).map(region => (
                  <option value={region} key={region}>{region}</option>
                ))}
              </optgroup>
            </select>
          </label>
          <label>Film or format
            <select value={choice} onChange={e => setChoice(e.target.value)}>
              {filmGroups.map(group => (
                <optgroup label={group} key={group}>
                  {filmList.filter(f => f.group === group).map(f => (
                    <option value={f.title} key={f.title}>{f.title} ({f.year})</option>
                  ))}
                </optgroup>
              ))}
              <optgroup label="By format">
                {Object.entries(frames).map(([key, label]) => (
                  <option value={key} key={key}>{label}</option>
                ))}
              </optgroup>
            </select>
          </label>
        </div>

        <div className="finder-toolbar">
          <button type="button" className="finder-btn" onClick={handleUseLocation} disabled={locBusy}>
            ◎ {locBusy ? 'Locating…' : 'Use location'}
          </button>
          <button type="button" className="finder-btn" onClick={() => compareOpen ? setCompareOpen(false) : openCompareWith()}>
            {compareOpen ? 'Hide compare' : '⇄ Compare'}
          </button>
          <button type="button" className="finder-btn" onClick={handleCopyLink}>
            {copyStatus || 'Share link'}
          </button>
        </div>

        {(locStatus || film) && (
          <div className="finder-context small">
            {locStatus && <p role="status" className="loc-status">{locStatus}</p>}
            {film && (
              <p className="film-context">
                <strong>{film.title}</strong> · {film.nativeRatio} native — {film.note}{' '}
                <a href={film.url} target="_blank" rel="noreferrer">Format ref ↗</a>
              </p>
            )}
          </div>
        )}

        <p className="finder-note small">Check the film, date, language and format before booking. No live showtimes.</p>
        <p role="status" className="sr-only">{matches.length} matches in {place}. {pick?.venue} {pick?.format}</p>

        <div className="finder-results" key={id}>
          {!matches.length && (
            <div className="no-match">
              <p>{frame === 'imax' ? 'No IMAX listed' : 'No confirmed match'} in {place}.</p>
              {place !== region && <button type="button" onClick={() => setPlace(region)}>Search {region} →</button>}
              {!alternatives.length && (
                <button type="button" onClick={() => setChoice(frame === 'effects' ? 'all' : 'effects')}>
                  {frame === 'effects' ? 'See large screens' : 'See special formats'} →
                </button>
              )}
            </div>
          )}
          {pick && (
            <article className="featured-screen">
              <div className="kicker">{matches.length ? 'Suggested screen' : 'Local alternative'} · {pick.format}</div>
              <h3 className="display">{pick.venue}</h3>
              <p className="small">{pick.area} · {pick.city}</p>
              <p className="fit-reason">{why(frame, matches, film)}</p>
              <Specs
                screen={pick}
                maxWidth={matches.length ? matchMaxWidth : null}
                onCompare={openCompareWith}
                onPreviewSeat={onPreviewSeat}
                showSeats
              />
            </article>
          )}
          <div className="shortlist">
            <List
              items={remaining}
              limit={browse ? 6 : 3}
              title={browse ? frames[frame] : matches.length ? 'Other matches' : 'Other local screens'}
              maxWidth={matches.length ? matchMaxWidth : null}
              onCompare={openCompareWith}
              onPreviewSeat={onPreviewSeat}
            />
            {!!other.length && (
              <details className="other-screens">
                <summary>Other large screens · {other.length}</summary>
                <List
                  items={other}
                  title="Other presentations"
                  maxWidth={null}
                  onCompare={openCompareWith}
                  onPreviewSeat={onPreviewSeat}
                />
              </details>
            )}
          </div>
        </div>

        {compareOpen && (
          <ComparePanel
            a={compareA}
            b={compareB}
            onChangeA={setCompareAId}
            onChangeB={setCompareBId}
            onSwap={() => {
              setCompareAId(compareB.id)
              setCompareBId(compareA.id)
            }}
            onClose={() => setCompareOpen(false)}
            onPreviewSeat={onPreviewSeat}
          />
        )}

        <div className="finder-end">
          <details>
            <summary>How we choose</summary>
            {film && <p><a href={film.url} target="_blank" rel="noreferrer">{film.title} ↗</a> · {frames[frame]} ({film.nativeRatio} native)</p>}
            <p>We match the selected area and frame first. For IMAX we prefer laser. Within each group we compare reported widths only if all are known. Otherwise we list cinemas alphabetically by city and name.</p>
            <p>Screen sizes are rounded. Sound and seat comfort don’t affect the order. Disputed and unverified fields remain unpenalized and labelled. Special formats include motion, side lighting, panoramic projection and LED. Location matching runs locally in your browser. Covers Delhi NCR, Chandigarh Tricity, Mumbai MMR, Bengaluru, Hyderabad and Chennai. Inventory updated 1 January 2027.</p>
          </details>
          <button type="button" onClick={onReplay}>↻ See it again</button>
        </div>
      </div>
    </section>
  )
}
