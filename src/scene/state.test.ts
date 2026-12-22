import { describe, expect, it } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { ROWS, seatFov } from './rows'
import { seatingLayout, buildBackGeometry } from './Seating'
import { FOV, SCREEN_BOTTOM, SCREEN_W, screenHeight, boothView, shotFor, stage, type Shot } from './state'

function projector(shot: Pick<Shot, 'pos' | 'look'>, aspect: number) {
  const camera = new PerspectiveCamera(FOV, aspect, 0.1, 200)
  camera.position.set(...shot.pos)
  camera.lookAt(...shot.look)
  camera.updateMatrixWorld()
  return (x: number, y: number, z = 0) => {
    const point = new Vector3(x, y, z).project(camera)
    return { x: (1 + point.x) / 2, y: (1 - point.y) / 2, depth: point.z }
  }
}

describe('auditorium framing', () => {
  it('fits both tall and wide frames in the measured slot on a stacked tablet', () => {
    const aspect = 768 / 900
    const slot = { x: 0.04, y: 0.03, width: 0.92, height: 0.37 }
    for (const screenRatio of [1.43, 1.9, 2.39]) {
      const shot = shotFor('frame', { ...stage, screenRatio }, { aspect, stacked: true, slot })
      const project = projector(shot, aspect)
      const top = project(-SCREEN_W / 2, SCREEN_BOTTOM + screenHeight(screenRatio))
      const bottom = project(SCREEN_W / 2, SCREEN_BOTTOM)
      expect(top.x).toBeGreaterThanOrEqual(slot.x - 1e-6)
      expect(top.y).toBeGreaterThanOrEqual(slot.y - 1e-6)
      expect(bottom.x).toBeLessThanOrEqual(slot.x + slot.width + 1e-6)
      expect(bottom.y).toBeLessThanOrEqual(slot.y + slot.height + 1e-6)
    }
  })

  it('keeps the scale reference clear of the controls at both venue size extremes', () => {
    for (const aspect of [390 / 844, 1440 / 900]) {
      const stacked = aspect < 1
      for (const [metres, ratio] of [[12.4, 1.9], [26, 1.3], [38.8, 38.8 / 21]]) {
        const shot = shotFor('scale', { ...stage, screenRatio: ratio }, { aspect, stacked })
        const project = projector(shot, aspect)
        for (const height of [0, 1.8 * SCREEN_W / metres]) {
          const person = project(6, height, 0.08)
          expect(person.depth).toBeLessThan(1)
          expect(person.x).toBeGreaterThan(stacked ? 0 : 0.46)
          expect(person.x).toBeLessThan(1)
          expect(person.y).toBeGreaterThan(0)
          expect(person.y).toBeLessThan(stacked ? 0.4 : 1)
        }
      }
    }
  })

  it('keeps the lit opening inside the viewport and clear of the headline', () => {
    for (const [w, h] of [[320, 568], [390, 844], [740, 390], [768, 900], [1024, 768], [1440, 900], [2560, 1080]]) {
      const aspect = w / h
      const stacked = w < 800
      const project = projector(shotFor('hook', stage, { aspect, stacked }), aspect)
      for (const x of [-SCREEN_W / 2, SCREEN_W / 2]) {
        for (const y of [SCREEN_BOTTOM, SCREEN_BOTTOM + screenHeight(stage.screenRatio)]) {
          const corner = project(x, y)
          expect(corner.x).toBeGreaterThan(stacked ? 0 : 0.45)
          expect(corner.x).toBeLessThan(1)
          expect(corner.y).toBeGreaterThan(0)
          expect(corner.y).toBeLessThan(stacked ? 0.41 : 1)
        }
      }
    }
  })

  it('clears the curved seat backs on the opening and Pixels sightlines', () => {
    const back = buildBackGeometry()
    back.computeBoundingBox()
    const crown = back.boundingBox!.max.y
    back.dispose()
    const { seats } = seatingLayout()
    for (const aspect of [390 / 844, 1.6]) {
      for (const name of ['hook', 'pixels']) {
        const { pos: [, y, z] } = shotFor(name, stage, { aspect, stacked: aspect < 1 })
        const clearances = seats.filter(seat => seat.z < z).map(seat => {
          const rayHeight = SCREEN_BOTTOM + (y - SCREEN_BOTTOM) * seat.z / z
          return rayHeight - (seat.y + crown)
        })
        expect(Math.min(...clearances)).toBeGreaterThan(0)
      }
    }
  })
})

describe('chapter camera moves', () => {
  it('keeps both lenses and the sound cutaway clear of the controls', () => {
    for (const aspect of [390 / 844, 768 / 900, 1440 / 900, 2560 / 1080]) {
      const view = { aspect, stacked: aspect < 1 }
      const booth = projector(boothView(view), aspect)
      const sound = projector(shotFor('sound', stage, view), aspect)
      for (const side of [-1, 1]) {
        for (const point of [booth(side * 1.7, 14, 37), sound(side * 12.1, 9.6, 0.75), sound(side * 12.1, 9.6, 36)]) {
          expect(point.x).toBeGreaterThan(view.stacked ? 0 : 0.45)
          expect(point.x).toBeLessThan(1)
          expect(point.y).toBeGreaterThan(0)
          expect(point.y).toBeLessThan(view.stacked ? 0.4 : 1)
          expect(point.depth).toBeLessThan(1)
        }
      }
    }
  })

  it('descends in the aisle before climbing to the pixel target', () => {
    const view = { aspect: 1.6, stacked: false }
    const at = (dive: number) => shotFor('pixels', { ...stage, dive }, view)
    expect(Math.abs(at(0.2).pos[0] - 5.5)).toBeLessThan(0.75)
    expect(at(0.2).pos[1]).toBeLessThan(at(0).pos[1])
    expect(at(1).pos[1]).toBeGreaterThan(at(0).pos[1])
    expect(at(1).pos.slice(0, 2)).toEqual(at(1).look.slice(0, 2))
  })
})

it('places the viewer in a real seat with a clear view of the screen across all rows', () => {
  const { seats } = seatingLayout()
  for (const aspect of [390 / 844, 1440 / 900, 740 / 390]) {
    const camera = new PerspectiveCamera(seatFov(aspect), aspect, 0.1, 200)
    camera.setViewOffset(aspect, 1, 0, 0.2, aspect, 1)
    let lastWidth = Infinity
    for (let row = 0; row < ROWS; row++) {
      const { pos, look } = shotFor('seat', { ...stage, row }, { aspect, stacked: aspect < 1 })
      expect(seats.some(seat => seat.x === pos[0] && seat.z === pos[2] && seat.y + 1.25 === pos[1])).toBe(true)
      camera.position.set(...pos)
      camera.lookAt(...look)
      camera.updateMatrixWorld()
      const corners = [-10, 10].flatMap(x => [2, 2 + screenHeight(1.9)].map(y => new Vector3(x, y, 0).project(camera)))
      for (const point of corners) {
        expect(Math.abs(point.x)).toBeLessThan(1)
        expect(point.y).toBeGreaterThan(-0.4)
        expect(point.y).toBeLessThan(1)
      }
      const width = corners[2].x - corners[0].x
      expect(width).toBeLessThan(lastWidth)
      lastWidth = width
    }
  }
})
