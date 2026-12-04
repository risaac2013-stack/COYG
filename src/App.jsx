import { useEffect, useMemo, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, OrthographicCamera } from '@react-three/drei'
import Scene from './Scene'
import { POLES, AGENTS, ACCOUNT, buildPrompt } from './data'
import { subscribe } from './feed'

function useZoom() {
  const calc = () => Math.max(7, Math.min(window.innerWidth / 58, window.innerHeight / 40))
  const [z, setZ] = useState(calc)
  useEffect(() => {
    const on = () => setZ(calc())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return z
}

function Feed() {
  const [items, setItems] = useState([])
  useEffect(
    () =>
      subscribe((item) =>
        setItems((prev) => [item, ...prev].slice(0, 6))
      ),
    []
  )
  return (
    <section className="feed" aria-live="polite">
      <h2>En direct</h2>
      {items.length === 0 && <p className="muted">Le QG se met au travail…</p>}
      <ul>
        {items.map((it) => (
          <li key={it.id}>
            <span className="dot" style={{ background: it.color }} />
            {it.text}
          </li>
        ))}
      </ul>
    </section>
  )
}

function MissionModal({ agent, onClose }) {
  const [mission, setMission] = useState('')
  const [copied, setCopied] = useState(false)
  const prompt = buildPrompt(agent, mission)

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt)
    } catch {
      const ta = document.getElementById('prompt-out')
      ta.select()
      document.execCommand('copy')
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="mission-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 id="mission-title">Mission pour {agent.name}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Fermer">×</button>
        </div>
        <label htmlFor="mission-in">Que doit faire {agent.name} ?</label>
        <textarea
          id="mission-in"
          rows={3}
          autoFocus
          placeholder="Ex. : prépare le script TikTok d'après-match contre [adversaire], victoire 2-1"
          value={mission}
          onChange={(e) => setMission(e.target.value)}
        />
        <label htmlFor="prompt-out">Prompt prêt à coller dans Claude</label>
        <textarea id="prompt-out" className="prompt" rows={12} readOnly value={prompt} />
        <div className="modal-actions">
          <button className="btn primary" onClick={copy}>{copied ? 'Copié !' : 'Copier le prompt'}</button>
          <a className="btn" href="https://claude.ai/new" target="_blank" rel="noreferrer">Ouvrir Claude</a>
        </div>
      </div>
    </div>
  )
}

function AgentCard({ agent, onClose, onMission, onSelect }) {
  const pole = POLES.find((p) => p.id === agent.pole)
  const team = AGENTS.filter((a) => a.pole === agent.pole)
  return (
    <aside className="card" aria-label={`Fiche de ${agent.name}`}>
      <button className="icon-btn close" onClick={onClose} aria-label="Fermer la fiche">×</button>
      <div className="card-head">
        <div className="avatar" style={{ background: pole.floor, borderColor: pole.wall }}>
          <div className="avatar-head" style={{ background: agent.skin, boxShadow: `inset 0 6px 0 ${agent.hair}` }} />
          <div className="avatar-body" style={{ background: '#D0101E', boxShadow: `inset 7px 0 0 ${pole.sleeve}, inset -7px 0 0 ${pole.sleeve}` }} />
        </div>
        <div>
          <span className="chip" style={{ background: pole.floor, color: pole.wall }}>{pole.name}</span>
          <h2>{agent.name}</h2>
          <p className="muted">{agent.role}{agent.lead ? ' · responsable du pôle' : ''}</p>
        </div>
      </div>
      <div className="now"><strong>Au poste :</strong> {agent.tasks[0]}</div>
      <p>{agent.about}</p>
      <h3>Compétences</h3>
      <div className="tags">{agent.skills.map((s) => <span key={s}>{s}</span>)}</div>
      <h3>Tâches habituelles</h3>
      <ul className="tasks">{agent.tasks.map((t) => <li key={t}>{t}</li>)}</ul>
      <h3>Son équipe</h3>
      <div className="team">
        {team.map((m) => (
          <button key={m.id} className={m.id === agent.id ? 'on' : ''} onClick={() => onSelect(m.id)}>{m.name}</button>
        ))}
      </div>
      <button className="btn primary wide" onClick={onMission}>Lui confier une mission</button>
    </aside>
  )
}

export default function App() {
  const [selectedId, setSelectedId] = useState(null)
  const [missionFor, setMissionFor] = useState(null)
  const zoom = useZoom()
  const agent = useMemo(() => AGENTS.find((a) => a.id === selectedId), [selectedId])

  return (
    <div className="app">
      <Canvas shadows="soft" dpr={[1, 2]} onPointerMissed={() => setSelectedId(null)}>
        <OrthographicCamera makeDefault position={[30, 30, 17]} zoom={zoom} near={-100} far={200} />
        <OrbitControls
          target={[0, 0, -13]}
          enableDamping
          minZoom={6}
          maxZoom={70}
          minPolarAngle={0.6}
          maxPolarAngle={1.1}
          screenSpacePanning
        />
        <Scene selectedId={selectedId} onSelect={setSelectedId} />
      </Canvas>

      <header className="top">
        <div className="brand">
          <img className="logo" src="./logo.webp" alt="" />
          <div>
            <h1>Le QG · The Gunners <span className="red">Fuse</span></h1>
            <p>{POLES.length} pôles · {AGENTS.length} agents · Le Gaffer est au poste</p>
          </div>
        </div>
        <nav className="poles" aria-label="Pôles">
          {POLES.map((p) => {
            const lead = AGENTS.find((a) => a.pole === p.id && a.lead) || AGENTS.find((a) => a.pole === p.id)
            return (
              <button key={p.id} onClick={() => setSelectedId(lead.id)}>
                <span className="dot" style={{ background: p.wall }} />
                {p.name}
              </button>
            )
          })}
        </nav>
      </header>

      <Feed />
      <p className="hint">Clique sur un agent · glisse pour tourner · molette pour zoomer</p>

      {agent && (
        <AgentCard
          agent={agent}
          onClose={() => setSelectedId(null)}
          onMission={() => setMissionFor(agent)}
          onSelect={setSelectedId}
        />
      )}
      {missionFor && <MissionModal agent={missionFor} onClose={() => setMissionFor(null)} />}
    </div>
  )
}
