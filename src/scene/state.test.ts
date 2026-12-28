import { expect, it } from 'vitest'
import { bendScreen, EDGE_ADVANCE, screenDepth, SEGMENTS } from './screenCurve'
import { Mesh, PlaneGeometry, PerspectiveCamera, Vector3 } from 'three'
import { ROWS, seatFov, centreSeat, rowY, rowZ, seatEye, seatsByRow } from './rows'
import { seatingLayout } from './Seating'
import { SCREEN_BOTTOM, SCREEN_W, screenCentre, cameraSeat, defaultSeat, stage } from './state'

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

it('clears heads ahead and lets the front row extend past the lens', () => {
  const { seats } = seatingLayout()
  for (const aspect of [390 / 844, 1440 / 900, 740 / 390]) {
    const camera = new PerspectiveCamera(seatFov(aspect), aspect, 0.1, 200)
    let lastWidth = Infinity
    for (let row = 0; row < ROWS; row++) {
      const pos = cameraSeat({ ...stage, opening: false, row, seat: centreSeat(row) })
      expect(seats.some(s => s.x === pos[0] && s.z === pos[2] && s.y + 1.2 === pos[1])).toBe(true)
      for (let r = 0; r < row; r++) {
        const ray = SCREEN_BOTTOM + (pos[1] - SCREEN_BOTTOM) * rowZ(r) / pos[2]
        expect(ray).toBeGreaterThan(rowY(r) + 1.32)
      }
      camera.position.set(...pos)
      camera.lookAt(0, screenCentre, 0)
      camera.updateMatrixWorld()
      const edge = new Vector3(SCREEN_W / 2, SCREEN_BOTTOM, EDGE_ADVANCE).project(camera)
      if (row === 0) expect(edge.x).toBeGreaterThan(1)
      if (row >= 7) expect(edge.x).toBeLessThan(1)
      expect(edge.x).toBeLessThan(lastWidth)
      lastWidth = edge.x
    }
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
