export const ROWS = 14
export const ROW_SPACING = 2
const ROW_Z0 = 9
export const ROW_RISE = 0.55

/** Concave arc wrapping gently toward the screen at z = 0. */
const CURVE_K = -0.012
export const rowZ = (row: number, x: number) => ROW_Z0 + row * ROW_SPACING + CURVE_K * x * x
export const rowY = (row: number) => row * ROW_RISE
export const rowYaw = (x: number) => Math.atan(-2 * CURVE_K * x)

export const SEAT_PITCH = 0.78

// One of the two central seats, at seated eye height above the tier.
export function seatEye(row: number): [number, number, number] {
  const x = SEAT_PITCH / 2
  return [x, rowY(row) + 1.25, rowZ(row, x)]
}

// Allow for the near corners of the screen when looking up from row one.
export const seatFov = (aspect: number) => 2 * Math.atan(Math.max(0.8, 1.4 / aspect)) * 180 / Math.PI
