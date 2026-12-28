import chart from '../../research_notes/priya-seating.json'

// Booking positions are charted. Distances are estimates from research_notes/priya-profile.html.
const blocks = Object.entries(chart.regularRowBlockCounts)
export const labels = [...blocks.map(([label]) => label), chart.rearRow.label]
export const ROWS = labels.length
export const SEAT_PITCH = 0.62
export const AISLE = 1.3
// Priya's chart puts the screen axis near H11, one seat before the
// block midpoint H12. The separate rear recliners aren't in that chart.
export const BLOCK_X = -SEAT_PITCH
export const AISLE_X = 6.5 * SEAT_PITCH + AISLE / 2
const j = labels.indexOf('J')
const rear = ROWS - 1
export const rowZ = (r: number) => 7 + r + (r >= j ? 0.85 : 0) + (r === rear ? 0.6 : 0)
export const rowY = (r: number) => 0.36 * r + (r >= j ? 0.16 : 0) + (r === rear ? 0.19 : 0)
export const pitch = (r: number) => r === rear ? 0.94 : SEAT_PITCH
const run = (n: number, start: number, step: number) => Array.from({ length: n }, (_, i) => start + i * step)

function chartBlocks(r: number) {
  if (r === rear) {
    // Leave the accessible bay on the chart left free of fixed seating.
    const [first, last] = chart.rearRow.numberedReclinerRange
    return [run(last - first + 1, -5 * pitch(r), pitch(r))]
  }
  const [left, middle, right] = blocks[r][1]
  const side = 7 * SEAT_PITCH + AISLE
  return [
    run(left, -side, -SEAT_PITCH).reverse(),
    run(middle, -6 * SEAT_PITCH, SEAT_PITCH),
    run(right, side, SEAT_PITCH),
  ].filter(xs => xs.length)
}

// The chart faces the audience. From a seat looking at the screen, numbers
// increase toward negative X. Keep the arrays in booking-number order.
export function seatBlocks(r: number) {
  return chartBlocks(r).map(block => block.map(x => (r === rear ? 0 : BLOCK_X) - x))
}

export const seatsByRow = labels.map((_, r) => seatBlocks(r).flat())
export const firstNumber = (r: number) => r === rear ? chart.rearRow.numberedReclinerRange[0] : 1
export const centreSeat = (r: number) => firstNumber(r) + seatsByRow[r].findIndex(x => Math.abs(x) < 0.001)
export function seatEye(row: number, number = centreSeat(row)): [number, number, number] {
  return [seatsByRow[row][number - firstNumber(row)], rowY(row) + 1.2, rowZ(row)]
}

// Maintain a stable horizontal span as the user moves between seats.
export const seatFov = (aspect: number) => 2 * Math.atan(Math.max(0.7, 1.04 / aspect)) * 180 / Math.PI
