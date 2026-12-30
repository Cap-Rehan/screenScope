import { expect, it } from 'vitest'
import { bendScreen, EDGE_ADVANCE, screenDepth, SEGMENTS } from './screenCurve'
import { Mesh, PlaneGeometry, PerspectiveCamera, Vector3 } from 'three'
import { seatLens } from './framing'
import { ROWS, centreSeat, rowY, rowZ, seatEye, seatsByRow } from './rows'
import { seatingLayout } from './Seating'
import { CEILING_Y, SCREEN_BOTTOM, SCREEN_W, cameraSeat, defaultSeat, stage } from './state'

it('matches the Priya chart and calibrated seats', () => {
  expect(seatsByRow.map(xs => xs.length)).toEqual([13, 20, 25, 25, 25, 23, 23, 23, 23, 25, 25, 25, 25, 14])
  expect(seatingLayout().seats).toHaveLength(314) // two accessible spaces stay open
  expect(defaultSeat).toMatchObject({ row: 7, seat: 11 })
  expect(seatsByRow.map((_, r) => centreSeat(r))).toEqual([6, 10, 13, 13, 13, 11, 11, 11, 11, 13, 13, 13, 13, 8])
  expect(seatEye(7, 11)[0]).toBeCloseTo(0)
  expect(seatEye(7, 12)[0]).toBeCloseTo(-0.62)
  expect(seatEye(8, 16)[0]).toBeCloseTo(-3.1)
  expect(rowZ(8) - rowZ(7)).toBeCloseTo(1.85)
  expect(rowY(8) - rowY(7)).toBeCloseTo(0.52)
  expect(rowZ(13)).toBeCloseTo(21.45)
})

it('increases seat numbers to the viewer’s left across every block and rear recliner', () => {
  const { arms } = seatingLayout()
  seatsByRow.forEach((xs, r) => {
    const rowArms = arms.filter(a => a.z === rowZ(r))
    for (let n = 1; n < xs.length; n++) expect(xs[n]).toBeLessThan(xs[n - 1])
    expect(Math.min(...rowArms.map(a => a.x))).toBeLessThan(xs[xs.length - 1])
    expect(Math.max(...rowArms.map(a => a.x))).toBeGreaterThan(xs[0])
  })
})

it('keeps the screen clear of the row ahead', () => {
  const { seats } = seatingLayout()
  for (let row = 0; row < ROWS; row++) {
    const pos = cameraSeat({ ...stage, opening: false, row, seat: centreSeat(row) })
    expect(seats.some(s => s.x === pos[0] && s.z === pos[2] && s.y + 1.2 === pos[1])).toBe(true)
    for (let r = 0; r < row; r++) {
      const ray = SCREEN_BOTTOM + (pos[1] - SCREEN_BOTTOM) * rowZ(r) / pos[2]
      expect(ray).toBeGreaterThan(rowY(r) + 1.32)
    }
  }
})

it('keeps the lens fixed and lets distance and upward tilt determine screen size', () => {
  for (const [width, height] of [[390, 844], [1440, 900], [844, 390], [1000, 950]]) {
    const camera = new PerspectiveCamera()
    const views = Array.from({ length: ROWS }, (_, row) => {
      camera.position.set(...seatEye(row))
      const lens = seatLens(camera, width / height)
      camera.fov = lens.fov
      camera.setViewOffset(width, height, 0, height * lens.shiftY, width, height)
      camera.updateMatrixWorld()
      const edge = (y: number) => new Vector3(SCREEN_W / 2, y, EDGE_ADVANCE + .02).project(camera).x
      const top = new Vector3(0, CEILING_Y, .02).project(camera)
      expect(top.y).toBeCloseTo(.81, 2)
      return { fov: lens.fov, lower: edge(SCREEN_BOTTOM), upper: edge(CEILING_Y) }
    })
    for (let row = 1; row < ROWS; row++) {
      expect(views[row].fov).toBe(views[0].fov)
      expect(views[row].lower).toBeLessThan(views[row - 1].lower)
    }
    expect(views[0].lower).toBeGreaterThan(1)
    expect(views[0].upper / views[0].lower).toBeLessThan(.65)
    expect(views[7].lower).toBeGreaterThan(views[13].lower * 1.4)
    expect(views[13].lower).toBeLessThan(.65)
  }
})

it('curves the screen toward both sides and resets flat without accumulating displacement', () => {
  const screen = new Mesh(new PlaneGeometry(1, 1, SEGMENTS))
  const points = screen.geometry.attributes.position
  screen.scale.x = SCREEN_W
  bendScreen(screen, 1)
  expect(points.getZ(0)).toBeCloseTo(EDGE_ADVANCE)
  expect(points.getZ(SEGMENTS / 2)).toBeCloseTo(0)
  expect(points.getZ(SEGMENTS)).toBeCloseTo(EDGE_ADVANCE)
  screen.scale.x = SCREEN_W / 2
  screen.position.x = SCREEN_W / 4
  bendScreen(screen, 1)
  expect(points.getZ(0)).toBeCloseTo(0)
  expect(points.getZ(SEGMENTS / 2)).toBeCloseTo(screenDepth(SCREEN_W / 4))
  expect(points.getZ(SEGMENTS)).toBeCloseTo(EDGE_ADVANCE)
  bendScreen(screen, 0)
  expect(points.getZ(SEGMENTS)).toBe(0)
})
