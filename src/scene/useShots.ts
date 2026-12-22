import { useLayoutEffect, useRef } from 'react'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useThree } from '@react-three/fiber'
import type { Slot } from './state'

type Chapter = { name: string; top: number; slot?: Slot; slotTop?: number }

// Measure layout only when it changes. Scrolling just compares cached document
// positions, even if the camera is still easing from the last scroll event.
export function useShots() {
  const invalidate = useThree((state) => state.invalidate)
  const timeline = useRef({ chapters: [] as Chapter[], t: 0, closing: 0, stacked: false })

  useLayoutEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('[data-shot]'))
    const current = timeline.current
    const scroll = () => {
      const bottom = window.scrollY + window.innerHeight
      let t = 0
      for (let i = 1; i < current.chapters.length; i++) {
        const distance = bottom - current.chapters[i].top
        if (distance <= 0) break
        t += Math.min(1, distance / window.innerHeight)
      }
      // Follow the opening between the introduction and the controls, then
      // hold the projection above the controls as they come into view.
      let changed = false
      for (const { slot, slotTop } of current.chapters) {
        if (!slot || slotTop === undefined) continue
        const y = Math.max(0.045, Math.min(1, (slotTop - window.scrollY) / window.innerHeight))
        if (slot.y !== y) {
          slot.y = y
          changed = true
        }
      }
      // Fade over the last half viewport before the sources enter.
      const credits = current.chapters.find(ch => ch.name === 'sources')
      const closing = credits ? Math.max(0, Math.min(1, 1 - 2 * (credits.top - bottom) / window.innerHeight)) : 0
      if (changed || current.t !== t || current.closing !== closing) {
        current.closing = closing
        current.t = t
        invalidate()
      }
    }
    const measure = () => {
      const width = document.documentElement.clientWidth
      const height = window.innerHeight
      current.stacked = getComputedStyle(document.documentElement).getPropertyValue('--stacked').trim() === '1'
      const previous = current.chapters
      current.chapters = sections.map((el) => {
        const sticky = el.querySelector('.sticky')
        const area = sticky ? sticky.querySelector('.screen-slot') : el.querySelector('.projection-slot')
        const rect = area?.getBoundingClientRect()
        const slot = rect?.width && rect.height ? {
          x: rect.left / width,
          y: sticky ? (rect.top - sticky.getBoundingClientRect().top) / height : 0,
          width: rect.width / width,
          height: rect.height / height,
        } : undefined
        const slotTop = !sticky && rect?.height ? rect.top + window.scrollY : undefined
        return { name: el.dataset.shot!, top: el.getBoundingClientRect().top + window.scrollY, slot, slotTop }
      })
      // An expanding chart or a longer venue caption also moves the triggers
      // that select the active chapter and update its controls.
      if (previous.length && current.chapters.some((ch, i) => ch.top !== previous[i].top)) {
        ScrollTrigger.refresh()
      }
      scroll()
      invalidate()
    }
    const observer = new ResizeObserver(measure)
    sections.forEach((el) => observer.observe(el))
    document.querySelectorAll('.screen-slot').forEach((el) => observer.observe(el))
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', scroll, { passive: true })
    measure()
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', scroll)
    }
  }, [invalidate])
  return timeline
}
