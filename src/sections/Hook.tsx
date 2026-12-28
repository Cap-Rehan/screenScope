import { useEnv } from '../components/ui'

export default function Hook() {
  const { webgl, still } = useEnv()
  return (
    <section id="start" className="opening" aria-labelledby="question">
      <header>
        <a href="#start" className="brand">Screen<span>Scope</span></a>
        <a href="#screens">Find a screen ↘</a>
      </header>
      <div id="opening-stage" aria-hidden="true">
        {!webgl && <img src={still.src} alt="" />}
      </div>
      <div className="opening-copy">
        <h1 id="question" className="display" tabIndex={-1}>
          Are you seeing<br />the <em>whole</em> <br className="wide-break" />movie?
        </h1>
        <p>See what changes with the screen, then try a seat at Delhi’s Priya IMAX.</p>
        <nav>
          <a className="action" href="#frame">Compare frames ↓</a>
          <a className="next" href="#priya">Skip to seats</a>
        </nav>
      </div>
    </section>
  )
}
