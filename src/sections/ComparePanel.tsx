import {
  formatSize,
  regions,
  screenGeometryBox,
  screens,
  seatGuide,
  sizeEvidenceTag,
  techEvidenceTag,
  type EvidenceTag,
  type Screen,
} from '../lib/finder'

function Badge({ tag }: { tag: EvidenceTag }) {
  return <span className={`evidence-tag tone-${tag.tone}`}>{tag.label}</span>
}

function ScreenSelect({ label, value, onChange }: {
  label: string
  value: string
  onChange: (id: string) => void
}) {
  return (
    <label className="compare-select">
      <span>{label}</span>
      <select value={value} onChange={e => onChange(e.target.value)}>
        {regions.map(region => (
          <optgroup key={region} label={region}>
            {screens.filter(s => s.region === region).map(s => (
              <option key={s.id} value={s.id}>{s.venue} · {s.format} ({s.city})</option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}

function SilhouetteStage({ a, b }: { a: Screen; b: Screen }) {
  const knownWidths = [a.width, b.width].filter((w): w is number => Boolean(w))
  const knownHeights = [a.height, b.height].filter((h): h is number => Boolean(h))
  const maxWidth = knownWidths.length ? Math.max(...knownWidths) : 0
  const maxHeight = knownHeights.length ? Math.max(...knownHeights) : 0
  const boxA = screenGeometryBox(a, maxWidth, maxHeight)
  const boxB = screenGeometryBox(b, maxWidth, maxHeight)
  const hasAnySize = boxA.kind !== 'unknown' || boxB.kind !== 'unknown'

  const slotW = 152
  const slotH = 84
  const pxPerFt = maxWidth > 0
    ? Math.min(slotW / maxWidth, maxHeight > 0 ? slotH / maxHeight : slotW / maxWidth)
    : 0

  const renderBox = (screen: Screen, box: ReturnType<typeof screenGeometryBox>, role: 'a' | 'b') => {
    const stroke = role === 'a' ? 'var(--color-lamp)' : 'var(--color-screen)'
    const fill = role === 'a' ? 'rgb(255 165 49 / 0.14)' : 'rgb(243 238 228 / 0.1)'
    const w = screen.width && pxPerFt > 0 ? Math.max(18, screen.width * pxPerFt) : 0
    const h = screen.height && pxPerFt > 0 ? Math.max(10, screen.height * pxPerFt) : 0
    const x = (180 - w) / 2
    const baseline = 100
    return (
      <div className={`silhouette-slot slot-${role}`}>
        <svg viewBox="0 0 180 120" role="img" aria-label={`${screen.venue} ${screen.format}: ${box.label}`}>
          <line x1="10" y1={baseline} x2="170" y2={baseline} stroke="#443c35" strokeWidth="1" />
          {box.kind === 'rect' && (
            <rect
              x={x}
              y={baseline - h}
              width={w}
              height={h}
              fill={fill}
              stroke={stroke}
              strokeWidth="2"
              rx="2"
            />
          )}
          {box.kind === 'width-only' && (
            <>
              <line x1={x} y1={baseline - 22} x2={x + w} y2={baseline - 22} stroke={stroke} strokeWidth="2.5" strokeDasharray="5 4" />
              <line x1={x} y1={baseline - 30} x2={x} y2={baseline - 14} stroke={stroke} strokeWidth="1.5" />
              <line x1={x + w} y1={baseline - 30} x2={x + w} y2={baseline - 14} stroke={stroke} strokeWidth="1.5" />
              <text x="90" y={baseline - 40} textAnchor="middle" fill="var(--color-ash)" fontSize="10">height unknown</text>
            </>
          )}
          {box.kind === 'unknown' && (
            <rect
              x="34"
              y={baseline - 52}
              width="112"
              height="44"
              fill="none"
              stroke="#5c534a"
              strokeWidth="1.25"
              strokeDasharray="4 4"
              rx="2"
            />
          )}
          <text x="90" y={baseline + 15} textAnchor="middle" fill={box.kind === 'unknown' ? 'var(--color-ash)' : stroke} fontSize="10.5" fontWeight="700">
            {box.kind === 'rect' ? formatSize(screen) : box.kind === 'width-only' ? `≈ ${Math.round(screen.width!)} ft wide` : 'Unverified'}
          </text>
        </svg>
        <p className="small silhouette-caption">
          <span className={`slot-dot dot-${role}`} aria-hidden="true" />
          <span><strong>{screen.venue}</strong> · {screen.format}</span>
        </p>
      </div>
    )
  }

  return (
    <div className="silhouette-compare">
      {renderBox(a, boxA, 'a')}
      {renderBox(b, boxB, 'b')}
      {hasAnySize && (
        <p className="small silhouette-note">
          {maxHeight > 0
            ? 'Proportional to reported width and height. Dashed bars show width only — missing heights are never estimated.'
            : 'Proportional to reported width only. Missing heights are never estimated.'}
        </p>
      )}
    </div>
  )
}

function CompareLinks({ s }: { s: Screen }) {
  const map = 'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent([s.venue, s.area, s.city, 'India'].join(', '))
  const extraSpecs = s.specs && s.specs !== s.source ? s.specs : null
  const audioLink = s.audioSource && s.audioSource !== s.source && s.audioSource !== extraSpecs ? s.audioSource : null
  return (
    <div className="screen-links compact-links">
      <a href={map} target="_blank" rel="noreferrer">Map ↗</a>
      <a href={s.source} target="_blank" rel="noreferrer">{s.format === 'IMAX' ? 'IMAX listing' : 'Listing'} ↗</a>
      {extraSpecs && <a href={extraSpecs} target="_blank" rel="noreferrer">Specs ↗</a>}
      {audioLink && <a href={audioLink} target="_blank" rel="noreferrer">Audio ↗</a>}
    </div>
  )
}

export default function ComparePanel({
  a,
  b,
  onChangeA,
  onChangeB,
  onSwap,
  onClose,
  onPreviewSeat,
}: {
  a: Screen
  b: Screen
  onChangeA: (id: string) => void
  onChangeB: (id: string) => void
  onSwap: () => void
  onClose: () => void
  onPreviewSeat: (row: string, seat: number) => void
}) {
  const guideA = seatGuide(a)
  const guideB = seatGuide(b)
  const formatRatio = (s: Screen) => {
    const parts: string[] = []
    if (s.maxExpandedRatio) parts.push(`Up to ${s.maxExpandedRatio} IMAX`)
    if (s.shape) parts.push(`${s.shape}${s.shapeEvidence ? ` (${s.shapeEvidence})` : ''}`)
    return parts.length ? parts.join(' · ') : 'Unverified'
  }
  const formatAudio = (s: Screen) => {
    if (s.evidence.toLowerCase().includes('disputed')) return 'Disputed — check notes'
    return s.audio || 'Unverified'
  }
  const renderSeats = (guide: ReturnType<typeof seatGuide>) => {
    if (!guide) return <span className="small">Not surveyed yet</span>
    return (
      <div className="compare-seat-actions">
        <button type="button" className="text-action" onClick={() => onPreviewSeat(guide.balanced.row, guide.balanced.seat)}>
          {guide.balanced.label} ↑
        </button>
        <button type="button" className="text-action" onClick={() => onPreviewSeat(guide.immersive.row, guide.immersive.seat)}>
          {guide.immersive.label} ↑
        </button>
      </div>
    )
  }

  return (
    <section id="compare" className="compare-panel" aria-labelledby="compare-title">
      <div className="compare-head">
        <div>
          <p className="kicker">Side-by-side</p>
          <h3 id="compare-title" className="display">Compare two <em>screens.</em></h3>
        </div>
        <div className="compare-head-actions">
          <button type="button" className="finder-btn" onClick={onSwap}>⇄ Swap</button>
          <button type="button" className="finder-btn" onClick={onClose} aria-label="Close comparison">Close</button>
        </div>
      </div>

      <div className="compare-selectors">
        <ScreenSelect label="Screen A" value={a.id} onChange={onChangeA} />
        <ScreenSelect label="Screen B" value={b.id} onChange={onChangeB} />
      </div>

      <SilhouetteStage a={a} b={b} />

      <div className="compare-table-wrap">
        <table className="compare-table">
          <thead>
            <tr>
              <th scope="col"><span className="sr-only">Attribute</span></th>
              <th scope="col" className="col-a">{a.venue}<small>{a.area} · {a.city}</small></th>
              <th scope="col" className="col-b">{b.venue}<small>{b.area} · {b.city}</small></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Format</th>
              <td>{a.format}</td>
              <td>{b.format}</td>
            </tr>
            <tr>
              <th scope="row">Screen size</th>
              <td>{formatSize(a)} <Badge tag={sizeEvidenceTag(a)} /></td>
              <td>{formatSize(b)} <Badge tag={sizeEvidenceTag(b)} /></td>
            </tr>
            <tr>
              <th scope="row">Shape / Ratio</th>
              <td>{formatRatio(a)}</td>
              <td>{formatRatio(b)}</td>
            </tr>
            <tr>
              <th scope="row">Projection</th>
              <td>{a.display || 'Unverified'} <Badge tag={techEvidenceTag(a)} /></td>
              <td>{b.display || 'Unverified'} <Badge tag={techEvidenceTag(b)} /></td>
            </tr>
            <tr>
              <th scope="row">Reported audio</th>
              <td>{formatAudio(a)}</td>
              <td>{formatAudio(b)}</td>
            </tr>
            <tr>
              <th scope="row">Seat guide</th>
              <td>{renderSeats(guideA)}</td>
              <td>{renderSeats(guideB)}</td>
            </tr>
            <tr>
              <th scope="row">Notes</th>
              <td className="small">{a.notes || '—'}</td>
              <td className="small">{b.notes || '—'}</td>
            </tr>
            <tr>
              <th scope="row">Sources</th>
              <td><CompareLinks s={a} /></td>
              <td><CompareLinks s={b} /></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  )
}
