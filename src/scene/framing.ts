import type { PerspectiveCamera } from 'three'
import { CEILING_Y, screenCentre } from './state'

// One lens per viewport, calibrated for the middle rows. Moving closer can
// take the screen edges outside the view. Never fit the lens to the seat.
export function seatLens(camera: PerspectiveCamera, aspect: number) {
  const eye = camera.position
  camera.lookAt(0, screenCentre, 0)
  const span = Math.max(1.02, 1.77 / aspect)
  const distance = Math.hypot(eye.x, eye.z)
  const pitch = Math.atan2(screenCentre - eye.y, distance)
  const top = Math.atan2(CEILING_Y - eye.y, distance)
  // Shift the composition vertically without changing magnification or tilt.
  const shiftY = Math.max(0, .405 - Math.tan(top - pitch) / span)
  return { fov: 360 / Math.PI * Math.atan(span / 2), shiftY }
}
