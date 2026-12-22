import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { EnvContext } from './components/ui'
import { hasWebGL, useMasterImage, useReducedMotion } from './lib/hooks'
import { stage } from './scene/state'
import Hook from './sections/Hook'
import Frame from './sections/Frame'
import Imax from './sections/Imax'
import Films from './sections/Films'
import Pixels from './sections/Pixels'
import Light from './sections/Light'
import Colour from './sections/Colour'
import Scale from './sections/Scale'
import Sound from './sections/Sound'
import Formats from './sections/Formats'
import Takeaway from './sections/Takeaway'
import Sources from './sections/Sources'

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

export default function App() {
  const reduced = useReducedMotion()
  const still = useMasterImage()
  const hasGL = useMemo(hasWebGL, [])
  const [stageFailed, setStageFailed] = useState(false)
  const webgl = hasGL && !stageFailed
  const stageHostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!webgl) return
    const host = stageHostRef.current
    if (!host) return
    const onContextLost = (event: Event) => {
      event.preventDefault()
      setStageFailed(true)
    }
    host.addEventListener('webglcontextlost', onContextLost, true)
    return () => host.removeEventListener('webglcontextlost', onContextLost, true)
  }, [webgl])

  useEffect(() => {
    stage.reduced = reduced
  }, [reduced])

  return (
    <EnvContext value={{ webgl, reduced, still }}>
      {webgl ? (
        <div ref={stageHostRef} aria-hidden="true">
          <StageErrorBoundary onError={() => setStageFailed(true)}>
            <Suspense fallback={null}>
              <Stage src={still.src} />
            </Suspense>
          </StageErrorBoundary>
        </div>
      ) : (
        <div className="no-webgl-glow" aria-hidden="true" />
      )}
      <main data-webgl={webgl}>
        <Hook />
        <Frame />
        <Imax />
        <Films />
        <Pixels />
        <Light />
        <Colour />
        <Sound />
        <Scale />
        <Formats />
        <Takeaway />
        <Sources />
      </main>
    </EnvContext>
  )
}
