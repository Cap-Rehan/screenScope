import { Component, lazy, Suspense, useEffect, useCallback, useLayoutEffect, useState, type ReactNode } from 'react'
import { EnvContext } from './components/ui'
import { hasWebGL, useMasterImage, useReducedMotion } from './lib/hooks'
import { createPortal } from 'react-dom'
import { stage, defaultSeat } from './scene/state'
import { labels } from './scene/rows'
import { ease, progress, useDesktopMotion } from './lib/desktop'
import Hook from './sections/Hook'
import Frame from './sections/Frame'
import Seats from './sections/Seats'
import Finder from './sections/Finder'

// three.js loads in its own chunk so the page's text arrives first.
const Stage = lazy(() => import('./scene/Stage'))

class StageErrorBoundary extends Component<{ onError: () => void; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch() {
    this.props.onError()
  }

  render() {
    return this.state.hasError ? null : this.props.children
  }
}

// Desktop tracks the scroll continuously. Compact layouts move the same
// WebGL canvas between two slots while it is out of sight.
function Auditorium({ src, onError, desktop }: { src: string; onError: () => void; desktop: boolean }) {
  const [host] = useState(() => document.createElement('div'))
  useLayoutEffect(() => {
    stage.desktop = desktop
    host.addEventListener('webglcontextlost', onError, true)
    if (desktop) {
      const frame = document.getElementById('frame')!
      const panel = frame.firstElementChild as HTMLElement
      const picture = panel.querySelector<HTMLElement>('.comparison')!
      const main = document.querySelector('main')!
      host.className = 'canvas-host cinema'
      document.body.prepend(host)
      // Ease the camera and the HTML dissolve on one clock. Wheel jumps
      // should not skip the transition, and idle pages need no render loop.
      let request = 0
      let previous = 0
      let target = 0
      let offset = 0
      const draw = (now: number) => {
        const dt = previous ? Math.min(now - previous, 48) : 16
        previous = now
        const remaining = target - stage.travel
        const travel = Math.abs(remaining) < .0005 ? target
          : stage.travel + remaining * (1 - Math.exp(-dt / 85))
        stage.travel = travel
        stage.opening = travel < 1
        const approach = 1 - Math.abs(travel - 1)
        const reveal = ease((approach - .52) / .44)
        panel.style.transform = `translateY(${-offset * ease(approach / .36)}px)`
        panel.style.pointerEvents = reveal < .5 ? 'none' : ''
        host.style.setProperty('--pan', String(ease(travel)))
        host.style.setProperty('--wall-fade', String(ease((approach - .25) / .42)))
        main.style.setProperty('--comparison', String(reveal))
        host.style.opacity = String(1 - ease((approach - .72) / .26))
        request = travel === target ? 0 : requestAnimationFrame(draw)
      }
      const update = () => {
        const rect = frame.getBoundingClientRect()
        const end = rect.bottom - panel.offsetHeight
        target = progress(rect.top, end, innerHeight).travel
        offset = Math.max(0, rect.top) + Math.min(0, end)
        if (!request) {
          previous = 0
          request = requestAnimationFrame(draw)
        }
      }
      const measure = () => {
        stage.frameWidth = picture.offsetWidth / innerWidth
        stage.frameCentre = (picture.offsetLeft + picture.offsetWidth / 2) / innerWidth
        stage.frameY = (picture.offsetTop + picture.offsetHeight / 2) / innerHeight
        update()
      }
      const observer = new ResizeObserver(measure)
      observer.observe(picture)
      observer.observe(frame)
      observer.observe(panel)
      window.addEventListener('scroll', update, { passive: true })
      window.addEventListener('resize', measure)
      measure()
      stage.travel = target
      stage.opening = target < 1
      return () => {
        cancelAnimationFrame(request)
        main.style.removeProperty('--comparison')
        observer.disconnect()
        window.removeEventListener('scroll', update)
        window.removeEventListener('resize', measure)
        host.removeEventListener('webglcontextlost', onError, true)
        panel.style.transform = ''
        panel.style.pointerEvents = ''
        host.removeAttribute('style')
        host.remove()
      }
    }
    const opening = document.getElementById('opening-stage')!
    const seats = document.getElementById('seat-stage')!
    host.className = 'canvas-host'
    const attach = (target: Element) => {
      stage.opening = target === opening
      if (host.parentElement !== target) target.appendChild(host)
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) attach(entry.target)
    })
    attach(seats.getBoundingClientRect().top < window.innerHeight && window.scrollY > 0 ? seats : opening)
    observer.observe(opening)
    observer.observe(seats)
    return () => {
      host.removeEventListener('webglcontextlost', onError, true)
      observer.disconnect()
      host.remove()
    }
  }, [host, onError, desktop])
  return createPortal(<Suspense fallback={null}><Stage src={src} /></Suspense>, host)
}

export default function App() {
  const reduced = useReducedMotion()
  const still = useMasterImage()
  const [webgl, setWebgl] = useState(hasWebGL)
  const onError = useCallback(() => setWebgl(false), [])
  const desktop = useDesktopMotion() && webgl
  const [replay, setReplay] = useState(0)
  const [seatSync, setSeatSync] = useState(0)
  const previewSeat = useCallback((rowLabel: string, seatNumber: number) => {
    const rowIndex = labels.indexOf(rowLabel)
    if (rowIndex < 0) return
    stage.overview = false
    stage.row = rowIndex
    stage.seat = seatNumber
    setSeatSync(n => n + 1)
    document.getElementById('priya')?.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth' })
  }, [reduced])
  useEffect(() => { stage.reduced = reduced }, [reduced])
  useEffect(() => {
    let cancelled = false
    document.fonts.ready.then(() => {
      if (!cancelled && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
    })
    return () => { cancelled = true }
  }, [])

  async function restart() {
    if (desktop) {
      const fade = document.body.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 430, fill: 'forwards' })
      await fade.finished
      fade.cancel()
      stage.travel = 0
      stage.opening = true
      stage.replay++
      document.body.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650 })
    }
    Object.assign(stage, defaultSeat)
    setReplay(n => n + 1)
    history.replaceState(null, '', location.pathname + location.search)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  useLayoutEffect(() => {
    if (replay) document.getElementById('question')?.focus({ preventScroll: true })
  }, [replay])

  return (
    <EnvContext value={{ webgl, reduced, still }}>
      <main data-webgl={webgl} data-cinema={desktop}>
        <Hook key={desktop ? replay : 0} />
        <Frame desktop={desktop} replay={replay} />
        <Seats sync={replay + seatSync} />
        <Finder onReplay={restart} onPreviewSeat={previewSeat} />
        <footer>
          <details>
            <summary>Sources &amp; model notes</summary>
            <p>We used <a href="https://indianexpress.com/article/entertainment/bollywood/pvr-ajay-bijli-interview-ticket-prices-oppenheimer-rocky-rani-8887616/">Priya’s reported 21 × 11 m screen</a> and a booking chart. Row spacing, slope and screen curvature are estimates.</p>
            <p>Frame comparisons use centre crops at equal width. <a href="https://www.imax.com/theatre/pvr-priya-imax">Check Priya’s format</a> and the film’s release before booking.</p>
            {!still.local && <p><a href="https://kjproulx.medium.com/dune-part-two-review-one-of-the-best-films-i-have-seen-in-years-7cba6b6390ee">Dune: Part Two promotional artwork</a> · Warner Bros. Pictures and Legendary. The crops illustrate framing, not the film’s release versions.</p>}
          </details>
        </footer>
      </main>
      {webgl && <StageErrorBoundary onError={onError}>
        <Auditorium desktop={desktop} src={still.src} onError={onError} />
      </StageErrorBoundary>}
    </EnvContext>
  )
}
