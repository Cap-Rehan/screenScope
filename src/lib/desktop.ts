import { useEffect, useState } from 'react'

// Leave compact layouts, touch-first devices and reduced motion on direct controls.
const query = '(min-width: 961px) and (min-height: 541px) and (min-aspect-ratio: 4/5) and (hover: hover) and (prefers-reduced-motion: no-preference)'

export function useDesktopMotion() {
  const [enabled, setEnabled] = useState(() => matchMedia(query).matches)
  useEffect(() => {
    const media = matchMedia(query)
    const update = () => setEnabled(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  return enabled
}

export const clamp = (t: number) => Math.max(0, Math.min(1, t))
export const ease = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))

// 0 is the opening, 1 is the entire frame comparison, 2 is the chosen seat.
export function progress(top: number, end: number, height: number) {
  return {
    travel: ease(1 - top / height) + ease(-end / height),
    frame: clamp(-top / Math.max(1, end - top)),
  }
}
