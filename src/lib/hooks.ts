import { useEffect, useState } from 'react'

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

export function hasWebGL() {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

const BASE = import.meta.env.BASE_URL
const LOCAL_STILL = `${BASE}stills/master.jpg`
// Phones get the smaller copy of the Dune artwork.
const DEFAULT_WIDTH = window.innerWidth < 800 ? 1200 : 2400
const DEFAULT_STILL = `${BASE}media/dune-${DEFAULT_WIDTH}.webp`

/** Uses a still you dropped into public/stills/ if there is one, otherwise the Dune artwork. */
export function useMasterImage() {
  const [still, setStill] = useState({ src: DEFAULT_STILL, local: false, width: DEFAULT_WIDTH })
  useEffect(() => {
    const img = new Image()
    img.onload = () => setStill({ src: LOCAL_STILL, local: true, width: img.naturalWidth })
    img.src = LOCAL_STILL
  }, [])
  return still
}
