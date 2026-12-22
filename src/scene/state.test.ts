import { describe, expect, it } from 'vitest'
import { PerspectiveCamera, Vector3 } from 'three'
import { seatingLayout, buildBackGeometry } from './Seating'
import { FOV, SCREEN_BOTTOM, SCREEN_W, screenHeight, shotFor, stage, type Shot } from './state'

function projector(shot: Shot, aspect: number) {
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
