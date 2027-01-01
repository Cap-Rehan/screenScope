import { csvParseRows } from 'd3-dsv'
import inventory from '../../research_notes/screens.csv?raw'

export const regionMap = {
  NCR: 'Delhi NCR',
  Tricity: 'Chandigarh Tricity',
  MMR: 'Mumbai MMR',
  Bengaluru: 'Bengaluru',
  Hyderabad: 'Hyderabad',
  Chennai: 'Chennai',
} as const
export const regions = [
  regionMap.NCR,
  regionMap.Tricity,
  regionMap.MMR,
  regionMap.Bengaluru,
  regionMap.Hyderabad,
  regionMap.Chennai,
] as const
export const frames = {
  imax: 'IMAX expanded · 1.90',
  scope: 'Widescreen · 2.39',
  flat: 'Flat · 1.85',
  all: 'All large screens',
  effects: 'Special formats',
}
export type Frame = keyof typeof frames

export type FilmGroup = 'IMAX 1.43:1 native → 1.90 local' | 'IMAX 1.90:1' | 'Widescreen · 2.39:1' | 'Flat · 1.85:1'
export interface Film {
  title: string
  year: number
  frame: Extract<Frame, 'imax' | 'scope' | 'flat'>
  nativeRatio: string
  group: FilmGroup
  note: string
  url: string
}

export const filmList: Film[] = [
  {
    title: 'Dune: Part Three', year: 2026, frame: 'imax', nativeRatio: '1.43:1',
    group: 'IMAX 1.43:1 native → 1.90 local',
    note: 'Over 71 minutes expand to 1.43:1 on full-height IMAX; local screens cap at 1.90:1.',
    url: 'https://en.wikipedia.org/wiki/Dune:_Part_Three',
  },
  {
    title: 'The Odyssey', year: 2026, frame: 'imax', nativeRatio: '1.43:1',
    group: 'IMAX 1.43:1 native → 1.90 local',
    note: 'Shot for 1.43:1 IMAX; local digital IMAX screens cap at 1.90:1.',
    url: 'https://www.odysseymovie.com/explore-formats/',
  },
  {
    title: 'Sinners', year: 2025, frame: 'imax', nativeRatio: '1.43:1',
    group: 'IMAX 1.43:1 native → 1.90 local',
    note: 'Mixes Ultra Panavision 70 and 15/65mm IMAX; expands to 1.90:1 locally.',
    url: 'https://en.wikipedia.org/wiki/Sinners_(2025_film)',
  },
  {
    title: 'Dune: Part Two', year: 2024, frame: 'imax', nativeRatio: '1.43:1',
    group: 'IMAX 1.43:1 native → 1.90 local',
    note: 'Full 1.43:1 sequences play up to 1.90:1 on Delhi NCR IMAX screens.',
    url: 'https://www.imax.com/news/dune-part-two-now-playing-in-imax',
  },
  {
    title: 'Oppenheimer', year: 2023, frame: 'imax', nativeRatio: '1.43:1',
    group: 'IMAX 1.43:1 native → 1.90 local',
    note: '15/70mm 1.43:1 native; local digital IMAX screens play up to 1.90:1.',
    url: 'https://en.wikipedia.org/wiki/Oppenheimer_(film)',
  },
  {
    title: 'Spider-Man: Brand New Day', year: 2026, frame: 'imax', nativeRatio: '1.90:1',
    group: 'IMAX 1.90:1',
    note: 'Open-matte 1.90:1 in IMAX; 2.39:1 on standard Scope screens.',
    url: 'https://fulminofan.com/spider-man-brand-new-day-format-guide-india',
  },
  {
    title: 'Avatar: Fire and Ash', year: 2025, frame: 'imax', nativeRatio: '1.90:1',
    group: 'IMAX 1.90:1',
    note: 'Released in 1.90:1 IMAX, 1.85:1 Flat, and 2.39:1 Scope depending on show.',
    url: 'https://en.wikipedia.org/wiki/Avatar:_Fire_and_Ash',
  },
  {
    title: 'F1', year: 2025, frame: 'imax', nativeRatio: '1.90:1',
    group: 'IMAX 1.90:1',
    note: 'Presented entirely in 1.90:1 across IMAX screens.',
    url: 'https://en.wikipedia.org/wiki/F1_(film)',
  },
  {
    title: 'Superman', year: 2025, frame: 'imax', nativeRatio: '1.90:1',
    group: 'IMAX 1.90:1',
    note: 'Presented entirely in 1.90:1 across IMAX screens.',
    url: 'https://en.wikipedia.org/wiki/Superman_(2025_film)',
  },
  {
    title: 'Mission: Impossible – The Final Reckoning', year: 2025, frame: 'imax', nativeRatio: '1.90:1',
    group: 'IMAX 1.90:1',
    note: 'Over 45 minutes open from 2.39:1 to 1.90:1 in IMAX.',
    url: 'https://en.wikipedia.org/wiki/Mission:_Impossible_%E2%80%93_The_Final_Reckoning',
  },
  {
    title: 'John Wick: Chapter 4', year: 2023, frame: 'scope', nativeRatio: '2.39:1',
    group: 'Widescreen · 2.39:1',
    note: 'Scope framing throughout; wide Scope screens fit with minimal bars.',
    url: 'https://www.rottentomatoes.com/m/john_wick_chapter_4',
  },
  {
    title: 'Mad Max: Fury Road', year: 2015, frame: 'scope', nativeRatio: '2.39:1',
    group: 'Widescreen · 2.39:1',
    note: 'Mastered at 2.39:1 widescreen with no taller IMAX frame.',
    url: 'https://en.wikipedia.org/wiki/Mad_Max:_Fury_Road',
  },
  {
    title: 'Pacific Rim', year: 2013, frame: 'flat', nativeRatio: '1.85:1',
    group: 'Flat · 1.85:1',
    note: 'Tall 1.85:1 Flat framing designed for vertical scale.',
    url: 'https://en.wikipedia.org/wiki/Pacific_Rim_(film)',
  },
  {
    title: 'Schindler’s List', year: 1993, frame: 'flat', nativeRatio: '1.85:1',
    group: 'Flat · 1.85:1',
    note: 'Classic 1.85:1 Flat theatrical aspect ratio.',
    url: 'https://www.rottentomatoes.com/m/schindlers_list',
  },
]

export const films: Record<string, Film> = Object.fromEntries(filmList.map(film => [film.title, film]))
export const filmGroups = [...new Set(filmList.map(film => film.group))]

// Parse by column name so adding research fields cannot shift the finder data.
const [headers, ...records] = csvParseRows(inventory)
export const screens = records.flatMap(row => {
  const field = (key: string) => {
    const index = headers.indexOf(key)
    return index >= 0 ? row[index] ?? '' : ''
  }
  if (field('status') !== 'listed') return []
  const venue = field('venue')
  const format = field('format')
  const city = field('city')
  return [{
    id: [city, venue, format].join('/'), city, venue, format,
    region: regionMap[field('region') as keyof typeof regionMap] ?? field('region'),
    area: field('locality'), large: field('category') === 'large',
    shape: field('screen_shape'), shapeEvidence: field('shape_evidence'),
    maxExpandedRatio: field('max_expanded_ratio'),
    display: field('display'),
    width: Number(field('width_ft')) || null, height: Number(field('height_ft')) || null,
    measured: field('size_evidence') === 'operator',
    sizeEvidence: field('size_evidence'),
    audio: field('reported_audio'), evidence: field('tech_evidence'),
    notes: field('notes'), checkedOn: field('checked_on'),
    source: field('source'), additionalSource: field('additional_source'),
    sizeSource: field('size_source'), displaySource: field('display_source'),
    audioSource: field('audio_source'),
    specs: field('size_source') || field('display_source') || field('audio_source'),
  }]
})
export type Screen = typeof screens[number]
export const places = regions.flatMap(region => {
  const cities = [...new Set(screens.filter(s => s.region === region).map(s => s.city).sort())]
  return [region, ...cities.filter(city => city !== region)]
})

const screenById = new Map(screens.map(s => [s.id, s]))

export interface EvidenceTag {
  label: string
  tone: 'operator' | 'reported' | 'caution' | 'missing'
}

export function sizeEvidenceTag(s: Screen): EvidenceTag {
  if (s.sizeEvidence === 'disputed') return { label: 'Disputed', tone: 'caution' }
  if (!s.width) return { label: 'Unverified', tone: 'missing' }
  if (s.measured) return { label: 'Operator', tone: 'operator' }
  return { label: 'Reported', tone: 'reported' }
}

export function isAudioDisputed(s: Screen) {
  const clauses = s.evidence.toLowerCase().split(';')
  return clauses.some(c =>
    (c.includes('audio') && c.includes('disputed')) ||
    c.includes('audio label differs'),
  )
}

export function techEvidenceTag(s: Screen): EvidenceTag {
  const e = s.evidence.toLowerCase()
  if (isAudioDisputed(s)) return { label: 'Audio disputed', tone: 'caution' }
  if (e.includes('venue level')) return { label: 'Venue claim', tone: 'caution' }
  if (e.includes('audience')) return { label: 'Visitor report', tone: 'caution' }
  if (e.includes('operator') || e.includes('nse venue filing')) return { label: 'Operator', tone: 'operator' }
  if (e.includes('launch review') || e.includes('venue review')) return { label: 'Review', tone: 'reported' }
  if (e.includes('mall announcement') || e.includes('launch coverage') || e.includes('upgrade press')) return { label: 'Announcement', tone: 'reported' }
  if (s.display || s.audio) return { label: 'Reported', tone: 'reported' }
  return { label: 'Unverified', tone: 'missing' }
}

export interface SeatGuide {
  balanced: { label: string; row: string; seat: number }
  immersive: { label: string; row: string; seat: number }
  note: string
}

// Only Priya has a verified booking chart and firsthand comparison notes.
export function seatGuide(s: Screen): SeatGuide | null {
  if (s.venue !== 'PVR Priya' || s.format !== 'IMAX') return null
  return {
    balanced: { label: 'H10–H14', row: 'H', seat: 11 },
    immersive: { label: 'F10–F14', row: 'F', seat: 11 },
    note: 'Centre axis estimated near seat 11 in rows F–J.',
  }
}

export function formatSize(s: Screen) {
  if (!s.width) return 'Size unverified'
  return (s.measured ? '' : '≈ ') + Math.round(s.width) +
    (s.height ? ' × ' + Math.round(s.height) + ' ft' : ' ft wide')
}

export interface ScreenBox {
  kind: 'rect' | 'width-only' | 'unknown'
  widthFrac: number
  heightFrac: number | null
  label: string
}

// Scale silhouettes against a shared reference width without fabricating missing heights.
export function screenGeometryBox(s: Screen, maxWidth: number, maxHeight: number): ScreenBox {
  if (!s.width || maxWidth <= 0) {
    return { kind: 'unknown', widthFrac: 0, heightFrac: null, label: 'Size unverified' }
  }
  const widthFrac = Math.min(1, s.width / maxWidth)
  if (!s.height || maxHeight <= 0) {
    return {
      kind: 'width-only',
      widthFrac,
      heightFrac: null,
      label: `${Math.round(s.width)} ft wide · height unknown`,
    }
  }
  return {
    kind: 'rect',
    widthFrac,
    heightFrac: Math.min(1, s.height / maxHeight),
    label: formatSize(s),
  }
}

// Approximate city-centre coordinates for client-side opt-in location matching.
export const cityCoords: Record<string, { lat: number; lon: number }> = {
  Delhi: { lat: 28.6139, lon: 77.2090 },
  Noida: { lat: 28.5355, lon: 77.3910 },
  'Greater Noida West': { lat: 28.6061, lon: 77.4418 },
  Gurugram: { lat: 28.4595, lon: 77.0266 },
  Faridabad: { lat: 28.4089, lon: 77.3178 },
  Chandigarh: { lat: 30.7333, lon: 76.7794 },
  Mohali: { lat: 30.7046, lon: 76.7179 },
  Mumbai: { lat: 19.0760, lon: 72.8777 },
  Thane: { lat: 19.2183, lon: 72.9781 },
  'Navi Mumbai': { lat: 19.0330, lon: 73.0297 },
  Bengaluru: { lat: 12.9716, lon: 77.5946 },
  Hyderabad: { lat: 17.3850, lon: 78.4867 },
  Chennai: { lat: 13.0827, lon: 80.2707 },
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = Math.PI / 180
  const dLat = (lat2 - lat1) * rad
  const dLon = (lon2 - lon1) * rad
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function nearestPlace(lat: number, lon: number, maxKm = 150) {
  let best: { place: string; distanceKm: number } | null = null
  for (const [place, coord] of Object.entries(cityCoords)) {
    const distanceKm = haversineKm(lat, lon, coord.lat, coord.lon)
    if (!best || distanceKm < best.distanceKm) best = { place, distanceKm }
  }
  if (!best || best.distanceKm > maxKm) {
    return { place: null, nearest: best?.place ?? null, distanceKm: best ? Math.round(best.distanceKm) : null }
  }
  return { place: best.place, nearest: best.place, distanceKm: Math.round(best.distanceKm) }
}

export interface FinderQueryState {
  place: string
  choice: string
  compareA: string | null
  compareB: string | null
  compareOpen: boolean
}

export const defaultPlace: string = regions[0]
export const defaultChoice = 'Dune: Part Two'

export function isValidChoice(value: string) {
  return Object.hasOwn(films, value) || Object.hasOwn(frames, value)
}

export function readFinderState(search: string): FinderQueryState {
  const params = new URLSearchParams(search)
  const rawPlace = params.get('place') ?? ''
  const rawChoice = params.get('pick') ?? ''
  const rawA = params.get('a') ?? ''
  const rawB = params.get('b') ?? ''
  const compareA = screenById.has(rawA) ? rawA : null
  const compareB = screenById.has(rawB) ? rawB : null
  return {
    place: places.includes(rawPlace) ? rawPlace : defaultPlace,
    choice: isValidChoice(rawChoice) ? rawChoice : defaultChoice,
    compareA,
    compareB,
    compareOpen: Boolean(compareA && compareB),
  }
}

export function buildFinderQuery(state: FinderQueryState) {
  const params = new URLSearchParams()
  if (state.place !== defaultPlace) params.set('place', state.place)
  if (state.choice !== defaultChoice) params.set('pick', state.choice)
  if (state.compareOpen && state.compareA && state.compareB) {
    params.set('a', state.compareA)
    params.set('b', state.compareB)
  }
  const qs = params.toString()
  return qs ? '?' + qs : ''
}

export function defaultComparePair(list: Screen[], fallbackPool: Screen[] = screens): [string, string] | null {
  const ordered: Screen[] = []
  for (const s of [...list, ...fallbackPool]) {
    if (!ordered.some(item => item.id === s.id)) ordered.push(s)
    if (ordered.length === 2) return [ordered[0].id, ordered[1].id]
  }
  return null
}

// Screen fit only. Physical width is a proxy for scale, never a projected area.
// Use comparable widths only when every candidate in a group has one.
export function shortlist(place: string, frame: Frame) {
  const local = screens.filter(s => (s.city === place || s.region === place) && s.large === (frame !== 'effects'))
  function tier(s: Screen) {
    if (frame === 'imax') {
      if (s.format !== 'IMAX') return 2
      return /laser/i.test(s.display) ? 0 : 1
    }
    if (frame === 'scope' || frame === 'flat') return s.shape.toLowerCase() === frame ? 0 : 2
    return 0
  }
  const groups = [0, 1, 2].map(level => {
    const group = local.filter(s => tier(s) === level)
    const compareWidth = level < 2 && (frame === 'imax' || frame === 'scope' || frame === 'flat') && group.every(s => s.width)
    return group.sort((a, b) => (compareWidth ? b.width! - a.width! : 0) || a.id.localeCompare(b.id))
  })
  const matches = groups[0].concat(groups[1])
  return { matches, alternatives: groups[2] }
}

export function groupMaxWidth(items: Screen[]) {
  if (!items.length || !items.every(s => s.width)) return null
  return Math.max(...items.map(s => s.width!))
}
