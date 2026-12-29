import { expect, test } from 'vitest'
import { frames, places, screens, shortlist, type Frame } from './finder'

test('NCR suggestions follow the presentation, with laser before wider xenon', () => {
  const imax = shortlist('Delhi NCR', 'imax').matches
  expect(imax).toHaveLength(8)
  expect(imax[0].venue).toBe('PVR Priya')
  expect(shortlist('Noida', 'imax').matches.map(s => s.area)).toEqual(['Sector 18', 'Sector 32'])
  expect(shortlist('Delhi NCR', 'scope').matches[0].format).toBe('Maximum')
  expect(shortlist('Delhi NCR', 'flat').matches[0].venue).toContain('Cinemagic')
})

test('no false IMAX match or made-up dimensions in Tricity', () => {
  const result = shortlist('Chandigarh Tricity', 'imax')
  expect(result.matches).toEqual([])
  expect(result.alternatives).toMatchObject([{ format: 'P[XL]', width: null, height: null }])
  expect(shortlist('Chandigarh Tricity', 'effects').matches.map(s => s.format)).toEqual(['4DX', '4DX'])
  expect(shortlist('Chandigarh', 'all').matches).toEqual([])
})

test('filters partition every listed screen without leaking planned or specialty rooms', () => {
  expect(screens).toHaveLength(29)
  expect(new Set(screens.map(s => s.id)).size).toBe(screens.length)
  for (const place of places) for (const frame of Object.keys(frames) as Frame[]) {
    const { matches, alternatives } = shortlist(place, frame)
    const result = [...matches, ...alternatives]
    expect(result.every(s => (s.city === place || s.region === place) && s.large !== (frame === 'effects'))).toBe(true)
    expect(result.map(s => s.id).sort()).toEqual(shortlist(place, frame === 'effects' ? frame : 'all').matches.map(s => s.id).sort())
  }
})
