import { centreSeat, labels, seatEye } from './rows'

const row = labels.indexOf('H')
export const defaultSeat = { row, seat: centreSeat(row), overview: false }
const settings = { ...defaultSeat, opening: true, reduced: false, desktop: false, travel: 0, frameWidth: .52, frameCentre: .31, frameY: .5, replay: 0 }

// The opening and seat viewer share one canvas.
// Wake its demand loop only when an input changes.
let requestFrame: (() => void) | undefined
export function subscribeStage(invalidate: () => void) {
  requestFrame = invalidate
  return () => {
    requestFrame = undefined
  }
}

export const stage = new Proxy(settings, {
  set(target, key, value) {
    if (Reflect.get(target, key) === value) return true
    const updated = Reflect.set(target, key, value)
    if (updated) requestFrame?.()
    return updated
  },
})

export const SCREEN_W = 21
export const SCREEN_BOTTOM = 1.8
export const PRIYA_HEIGHT = 11
export const CEILING_Y = SCREEN_BOTTOM + PRIYA_HEIGHT
export const LENS_Y = CEILING_Y - 1.8

export const screenCentre = SCREEN_BOTTOM + PRIYA_HEIGHT / 2

export function cameraSeat(s: typeof settings) {
  return s.opening ? seatEye(13) : seatEye(s.row, s.seat)
}
