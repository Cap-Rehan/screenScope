import { csvParseRows } from 'd3-dsv'
import inventory from '../../research_notes/screens.csv?raw'

export const regions = ['Delhi NCR', 'Chandigarh Tricity'] as const
export const frames = {
  imax: 'IMAX expanded · 1.90',
  scope: 'Widescreen · 2.39',
  flat: 'Flat · 1.85',
  all: 'All large screens',
  effects: 'Special formats',
}
export type Frame = keyof typeof frames

// Parse by column name so adding research fields cannot shift the finder data.
const [headers, ...records] = csvParseRows(inventory)
export const screens = records.flatMap(row => {
  const field = (key: string) => row[headers.indexOf(key)]
  if (field('status') !== 'listed') return []
  const venue = field('venue')
  const format = field('format')
  const city = field('city')
  return [{
    id: [city, venue, format].join('/'), city, venue, format,
    region: field('region') === 'NCR' ? regions[0] : regions[1],
    area: field('locality'), large: field('category') === 'large',
    shape: field('screen_shape'), display: field('display'),
    width: Number(field('width_ft')) || null, height: Number(field('height_ft')) || null,
    measured: field('size_evidence') === 'operator',
    audio: field('reported_audio'), evidence: field('tech_evidence'),
    source: field('source'), specs: field('size_source') || field('display_source') || field('audio_source'),
  }]
})
export type Screen = typeof screens[number]
export const places = regions.flatMap(region => [
  region, ...new Set(screens.filter(s => s.region === region).map(s => s.city).sort()),
])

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
