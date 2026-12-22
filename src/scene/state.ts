import { seatEye } from './rows'
import type { Mode, Point } from '../lib/sound'

/**
 * HTML chapters update these inputs without re-rendering the React scene.
 */
const settings = {
  screenRatio: 1.9,
  frameRatio: 1.9,
  beams: 1,
  /** Show 1.90 and 2.39 frame lines over the 1.43 picture (frame section). */
  guides: false,
  ignite: 0,
  aperture: 1,
  booth: false,
  /** Screen brightness set by the light demo, 0..1 */
  brightness: 1,
  /** Colour section: dim the cinema screen while the side-by-side photo is in view, so they don't double up. */
  dimScreen: false,
  /** Pixels section fly-in, 0 = seats, 1 = nose against the screen */
  dive: 0,
  row: 6,
  /** Real-world width of the screen in the scale section, in metres; the scene's screen is always SCREEN_W units. */
  screenMetres: 20,
  orb: { x: 0.5, y: 0.45 } as Point,
  soundMode: 'objects' as Mode,
  speakerCount: 32,
  /** Live audio level from the sound demo, 0..1; 1 when silent so the speakers stay lit. */
  level: 1,
  reduced: false,
}

// A single canvas consumes the chapter controls, including GSAP and audio updates.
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

/** Chapters without a format selector always start with the same projection. */
export function resetProjection() {
  stage.screenRatio = stage.frameRatio = 1.9
  stage.beams = 1
}

export type Stage = typeof settings

export const SCREEN_W = 20
export const SCREEN_BOTTOM = 2
export const screenHeight = (ratio: number) => SCREEN_W / ratio
export const screenCentreY = (ratio: number) => SCREEN_BOTTOM + screenHeight(ratio) / 2

export type Shot = {
  pos: [number, number, number]
  look: [number, number, number]
  /** Screen brightness 0..1 */
  light: number
  /** 0 = blank projector light, 1 = picture */
  image: number
  seats: number
  speakers: number
  /** 0..1: the screen shows the colour section's photo instead of the picture */
  chart?: number
  seated?: number
}

export const FOV = 40
const tanHalf = Math.tan(((FOV / 2) * Math.PI) / 180)

export type Slot = { x: number; y: number; width: number; height: number }
export type View = { aspect: number; stacked: boolean; slot?: Slot; closing?: number }

// All bounds are viewport fractions. For Scale include the floor under the screen.
function fit(s: Stage, aspect: number, box: Slot, floor = false): Pick<Shot, 'pos' | 'look'> {
  const h = screenHeight(s.screenRatio) + (floor ? SCREEN_BOTTOM : 0)
  const visibleH = Math.max(h / box.height, SCREEN_W / (aspect * box.width))
  const x = (0.5 - box.x - box.width / 2) * visibleH * aspect
  const y = (floor ? 0 : SCREEN_BOTTOM) + h / 2 + (box.y + box.height / 2 - 0.5) * visibleH
  return { pos: [x, y, visibleH / (2 * tanHalf)], look: [x, y, 0] }
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k

// Where the dive lands, as a fraction of the 1.43 master photo: the edge of the rocket's orange core stage against the night sky.
export const DIVE_U = 0.607
export const DIVE_V = 0.19
// Distance from the screen at the end of the dive; phones see a narrower slice, so they stop further back.
const diveEnd = (aspect: number) => (aspect < 0.8 ? 2.2 : 1)

/** World x, y of the dive target on the screen, given the current crop of the master photo. */
function divePoint(s: Stage): [number, number] {
  const crop = Math.min(1, 1.43 / s.frameRatio)
  const v = (DIVE_V - (1 - crop) / 2) / crop
  return [(DIVE_U - 0.5) * SCREEN_W, screenCentreY(s.screenRatio) + (0.5 - v) * screenHeight(s.screenRatio)]
}

const SEATS_VIEW: Shot = { pos: [5.5, 8.1, 31], look: [0, 6.25, 0], light: 0.82, image: 1, seats: 1, speakers: 0 }

/** From the seats to the screen surface; distance shrinks exponentially so the last metre isn't rushed. */
function dive(s: Stage, aspect: number): Shot {
  const k = s.dive * s.dive * (3 - 2 * s.dive)
  if (!k) return SEATS_VIEW
  const [x, y] = divePoint(s)
  const z = SEATS_VIEW.pos[2] * (diveEnd(aspect) / SEATS_VIEW.pos[2]) ** s.dive
  // Follow the right aisle down the rake, then rise toward the rocket.
  const rise = Math.min(1, Math.max(0, (16 - z) / 14))
  const turn = rise * rise * (3 - 2 * rise)
  const aisleY = Math.max(4.5, 8.1 - (31 - z) * 0.22)
  return {
    pos: [lerp(SEATS_VIEW.pos[0], x, turn), lerp(aisleY, y, turn), z],
    look: [lerp(SEATS_VIEW.look[0], x, k), lerp(SEATS_VIEW.look[1], y, k), 0],
    light: lerp(SEATS_VIEW.light, 0.85, k),
    image: 1,
    seats: 1 - turn,
    speakers: 0,
  }
}

const topSlot = { x: 0.05, y: 0.045, width: 0.9, height: 0.33 }
const sideSlot = { x: 0.48, y: 0.13, width: 0.48, height: 0.67 }

// Move back and up together so taller viewports can see over the last row.
// The screen stays above stacked copy, or to the right of the desktop headline.
function backRow(aspect: number, stacked: boolean): Pick<Shot, 'pos' | 'look'> {
  const height = Math.max(27.5, SCREEN_W / (aspect * (stacked ? 0.89 : 0.49)), stacked ? 35 : 0)
  const distance = height / (2 * tanHalf)
  const eye = 2 + distance * (stacked ? 0.27 : 0.205)
  const aim = stacked ? 7.25 - height * 0.33 : 5.75
  const pan = stacked ? 0 : height * aspect * 0.21
  return { pos: [stacked ? 0 : -3.5, eye, distance], look: [-pan, aim, 0] }
}

// From the audience, +z faces the booth. Offset the eye to keep both
// lenses inside the same opening in the copy as the projected picture.
export function boothView({ aspect, stacked, slot }: View): Pick<Shot, 'pos' | 'look'> {
  const box = slot ?? (stacked ? topSlot : sideSlot)
  const h = Math.max(4, 2.8 / box.height, 4.6 / (aspect * box.width))
  const x = (box.x + box.width / 2 - 0.5) * h * aspect
  const y = 14 + (box.y + box.height / 2 - 0.5) * h
  return { pos: [x, y, 37 - h / (2 * tanHalf)], look: [x, y, 37] }
}

export function shotFor(name: string | undefined, s: Stage, { aspect, stacked, slot, closing = 0 }: View): Shot {
  const box = stacked ? topSlot : sideSlot
  const straight = { light: 1, image: 1, seats: 0, speakers: 0 }
  switch (name) {
    case 'hook': {
      const end = backRow(aspect, stacked)
      const k = s.reduced ? 1 : s.aperture
      return {
        ...straight, seats: 1, image: 0,
        pos: [end.pos[0] * k, lerp(14, end.pos[1], k), lerp(36, end.pos[2], k)],
        look: [end.look[0] * k, lerp(7.25, end.look[1], k), 0],
      }
    }
    case 'takeaway':
      return { ...straight, ...backRow(aspect, stacked), seats: 1, light: 1 - closing, image: 0 }
    case 'frame':
    case 'imax':
      return { ...straight, ...fit(s, aspect, slot ?? box) }
    case 'seat':
      return {
        ...straight, pos: seatEye(s.row), look: [0, screenCentreY(s.screenRatio), 0],
        light: 0.9, seats: 1, seated: 1,
      }
    case 'pixels':
      return dive(s, aspect)
    case 'light':
      return { ...straight, ...fit(s, aspect, slot ?? box), light: 0.15 + 0.85 * s.brightness }
    case 'colour':
      return { ...straight, ...fit(s, aspect, box), light: s.dimScreen ? 0.12 : 0.9, chart: s.dimScreen ? 0 : 1 }
    case 'scale':
      return { ...straight, ...fit(s, aspect, slot ?? box, true) }
    case 'sound': {
      // Frame the speaker plane above the rake, beside the controls.
      const h = stacked ? 112 : Math.max(49, 33 / (aspect * 0.42))
      const x = stacked ? 0 : -0.275 * aspect * h
      const z = stacked ? 19 + h * 0.30 : 19
      return { pos: [x, 9.6 + h / (2 * tanHalf), z], look: [x, 0, z - 0.01], light: 0.4, image: 1, seats: 1, speakers: 1 }
    }
    case 'formats':
      return { ...straight, ...fit(s, aspect, box), light: 0.35 }
    default:
      return {
        ...backRow(aspect, stacked), seats: 1, speakers: 0,
        light: name === 'films' ? 0.3 : name === 'sources' ? 0 : 1,
        image: name === 'films' ? 1 : 0,
      }
  }
}
