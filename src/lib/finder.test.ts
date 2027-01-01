import { expect, test } from 'vitest'
import {
  buildFinderQuery,
  defaultChoice,
  defaultComparePair,
  defaultPlace,
  filmList,
  films,
  frames,
  groupMaxWidth,
  nearestPlace,
  places,
  readFinderState,
  screenGeometryBox,
  screens,
  seatGuide,
  shortlist,
  sizeEvidenceTag,
  techEvidenceTag,
  type Frame,
} from './finder'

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
  expect(screens).toHaveLength(94)
  expect(new Set(screens.map(s => s.id)).size).toBe(screens.length)
  expect(new Set(places).size).toBe(places.length)
  for (const place of places) for (const frame of Object.keys(frames) as Frame[]) {
    const { matches, alternatives } = shortlist(place, frame)
    const result = [...matches, ...alternatives]
    expect(result.every(s => (s.city === place || s.region === place) && s.large !== (frame === 'effects'))).toBe(true)
    expect(result.map(s => s.id).sort()).toEqual(shortlist(place, frame === 'effects' ? frame : 'all').matches.map(s => s.id).sort())
  }
})

test('expanded Indian metros rank accurately without claiming unverified 1.43 or active IMAX', () => {
  const mmrImax = shortlist('Mumbai MMR', 'imax').matches
  expect(mmrImax).toHaveLength(9)
  expect(mmrImax.slice(0, 5).every(s => /laser/i.test(s.display))).toBe(true)
  expect(mmrImax.slice(5).every(s => /xenon/i.test(s.display))).toBe(true)

  const blrImax = shortlist('Bengaluru', 'imax').matches
  expect(blrImax).toHaveLength(6)
  expect(blrImax[0].venue).toBe('PVR Nexus Koramangala')
  expect(shortlist('Bengaluru', 'scope').matches[0].format).toBe('Dolby Cinema')

  const hydImax = shortlist('Hyderabad', 'imax')
  expect(hydImax.matches).toEqual([])
  expect(hydImax.alternatives.some(s => s.format === 'PCX' && s.width === 98.6)).toBe(true)
  expect(shortlist('Hyderabad', 'flat').matches[0].venue).toBe('Allu Cinemas')
  expect(shortlist('Hyderabad', 'scope').matches[0].venue).toBe('AAA Cinemas')

  const cheImax = shortlist('Chennai', 'imax').matches
  expect(cheImax).toHaveLength(2)
  expect(cheImax[0].venue).toContain('Palazzo')
})

test('curated film catalogue has valid sources and distinct framing groups', () => {
  expect(filmList.length).toBeGreaterThanOrEqual(12)
  expect(new Set(filmList.map(f => f.title)).size).toBe(filmList.length)
  for (const film of filmList) {
    expect(films[film.title]).toBe(film)
    expect(film.url).toMatch(/^https:\/\//)
    expect(['imax', 'scope', 'flat']).toContain(film.frame)
    if (film.nativeRatio === '1.43:1') {
      expect(film.note).toMatch(/1\.90:1/)
    }
  }
})

test('evidence tags surface operator, disputed, venue claim, and unverified states', () => {
  const priya = screens.find(s => s.venue === 'PVR Priya')!
  const nsp = screens.find(s => s.venue.includes('Cinemagic'))!
  const cp67 = screens.find(s => s.venue.includes('CP67'))!
  const gaur = screens.find(s => s.venue.includes('Gaur City'))!
  const airia = screens.find(s => s.venue.includes('Airia'))!
  const wadala = screens.find(s => s.venue.includes('Wadala'))!

  expect(sizeEvidenceTag(priya)).toEqual({ label: 'Operator', tone: 'operator' })
  expect(sizeEvidenceTag(wadala)).toEqual({ label: 'Disputed', tone: 'caution' })
  expect(sizeEvidenceTag(cp67)).toEqual({ label: 'Unverified', tone: 'missing' })
  expect(techEvidenceTag(nsp)).toEqual({ label: 'Audio disputed', tone: 'caution' })
  expect(techEvidenceTag(wadala).label).not.toBe('Audio disputed')
  expect(techEvidenceTag(cp67)).toEqual({ label: 'Venue claim', tone: 'caution' })
  expect(techEvidenceTag(airia)).toEqual({ label: 'Visitor report', tone: 'caution' })
  expect(techEvidenceTag(gaur)).toEqual({ label: 'Unverified', tone: 'missing' })
})

test('seat recommendations are scoped strictly to surveyed Priya IMAX', () => {
  const priya = screens.find(s => s.venue === 'PVR Priya')!
  const logix = screens.find(s => s.venue.includes('Logix') && s.format === 'IMAX')!
  expect(seatGuide(priya)).toMatchObject({
    balanced: { label: 'H10–H14', row: 'H', seat: 11 },
    immersive: { label: 'F10–F14', row: 'F', seat: 11 },
  })
  expect(seatGuide(logix)).toBeNull()
})

test('screen geometry comparison never invents missing heights', () => {
  const priya = screens.find(s => s.venue === 'PVR Priya')!
  const bigpix = screens.find(s => s.format === 'BIGPIX')!
  const cp67 = screens.find(s => s.venue.includes('CP67'))!
  expect(screenGeometryBox(priya, 86, 38.1)).toMatchObject({ kind: 'rect' })
  expect(screenGeometryBox(priya, 86, 38.1).heightFrac).toBeCloseTo(36.1 / 38.1, 3)
  expect(screenGeometryBox(bigpix, 86, 38.1)).toEqual({
    kind: 'width-only',
    widthFrac: 60 / 86,
    heightFrac: null,
    label: '60 ft wide · height unknown',
  })
  expect(screenGeometryBox(cp67, 86, 38.1)).toEqual({
    kind: 'unknown',
    widthFrac: 0,
    heightFrac: null,
    label: 'Size unverified',
  })
})

test('groupMaxWidth returns a width ceiling only when every screen in the group is known', () => {
  const imax = shortlist('Delhi NCR', 'imax').matches
  expect(groupMaxWidth(imax)).toBe(71)
  expect(groupMaxWidth(shortlist('Delhi NCR', 'all').matches)).toBeNull()
})

test('nearestPlace matches regional cities and rejects distant locations', () => {
  expect(nearestPlace(28.56, 77.16).place).toBe('Delhi')
  expect(nearestPlace(28.54, 77.38).place).toBe('Noida')
  expect(nearestPlace(30.71, 76.72).place).toBe('Mohali')
  expect(nearestPlace(30.74, 76.78).place).toBe('Chandigarh')
  expect(nearestPlace(19.076, 72.877).place).toBe('Mumbai')
  expect(nearestPlace(19.22, 72.97).place).toBe('Thane')
  expect(nearestPlace(19.03, 73.03).place).toBe('Navi Mumbai')
  expect(nearestPlace(12.97, 77.59).place).toBe('Bengaluru')
  expect(nearestPlace(17.39, 78.49).place).toBe('Hyderabad')
  expect(nearestPlace(13.08, 80.27).place).toBe('Chennai')
  expect(nearestPlace(22.5726, 88.3639)).toMatchObject({ place: null, nearest: 'Hyderabad' })
})

test('URL finder state roundtrips valid selections and ignores malformed params', () => {
  const [a, b] = defaultComparePair(shortlist('Delhi NCR', 'imax').matches)!
  const query = buildFinderQuery({
    place: 'Noida',
    choice: 'Dune: Part Three',
    compareA: a,
    compareB: b,
    compareOpen: true,
  })
  expect(readFinderState(query)).toEqual({
    place: 'Noida',
    choice: 'Dune: Part Three',
    compareA: a,
    compareB: b,
    compareOpen: true,
  })
  expect(readFinderState('?place=Mars&pick=toString&a=nope&b=also-nope')).toEqual({
    place: defaultPlace,
    choice: defaultChoice,
    compareA: null,
    compareB: null,
    compareOpen: false,
  })
  expect(buildFinderQuery({
    place: defaultPlace,
    choice: defaultChoice,
    compareA: null,
    compareB: null,
    compareOpen: false,
  })).toBe('')
})
