import { Component, lazy, Suspense, useEffect, useCallback, useLayoutEffect, useState, type ReactNode } from 'react'
import { EnvContext } from './components/ui'
import { hasWebGL, useMasterImage, useReducedMotion } from './lib/hooks'
import { createPortal } from 'react-dom'
import { stage, defaultSeat } from './scene/state'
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

// Reuse one WebGL context. The full frame comparison separates the two
// viewing areas, so the canvas changes hosts while it is out of sight.
function Auditorium({ src, onError }: { src: string; onError: () => void }) {
  const [host] = useState(() => document.createElement('div'))
  useLayoutEffect(() => {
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
    host.addEventListener('webglcontextlost', onError, true)
    return () => {
      host.removeEventListener('webglcontextlost', onError, true)
      observer.disconnect()
      host.remove()
    }
  }, [host, onError])
  return createPortal(<Suspense fallback={null}><Stage src={src} /></Suspense>, host)
}

export default function App() {
  const reduced = useReducedMotion()
  const still = useMasterImage()
  const [webgl, setWebgl] = useState(hasWebGL)
  const onError = useCallback(() => setWebgl(false), [])
  const [replay, setReplay] = useState(0)
  useEffect(() => { stage.reduced = reduced }, [reduced])
  useEffect(() => {
    let cancelled = false
    document.fonts.ready.then(() => {
      if (!cancelled && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    })
    return () => { cancelled = true }
  }, [])

  function restart() {
    Object.assign(stage, defaultSeat)
    setReplay(n => n + 1)
    history.replaceState(null, '', location.pathname + location.search)
    window.scrollTo({ top: 0, behavior: 'instant' })
    document.getElementById('question')?.focus({ preventScroll: true })
  }

  return (
    <EnvContext value={{ webgl, reduced, still }}>
      <main data-webgl={webgl}>
        <Hook />
        <Frame key={`frame-${replay}`} />
        <Seats replay={replay} />
        <Finder onReplay={restart} />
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
        <Auditorium src={still.src} onError={onError} />
      </StageErrorBoundary>}
    </EnvContext>
  )
}
