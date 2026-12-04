import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import { POLES, AGENTS } from './data'
import { emit } from './feed'

// ---------- Plan du QG ----------
export const ROOM = 9
const GAP = 2.4
const HALF = ROOM / 2
const AISLE_Z = 0.1

export function roomCenter(index) {
  const col = index % 4
  const row = Math.floor(index / 4)
  return [(col - 1.5) * (ROOM + GAP), (row - 0.5) * (ROOM + GAP)]
}

// Bureaux : rangée du fond (agent assis côté +z, regarde -z), rangée de devant (agent côté -z, regarde +z)
const DESKS = [
  { x: -2.2, z: -1.6, facing: -1 },
  { x: 1.6, z: -1.6, facing: -1 },
  { x: -2.2, z: 1.8, facing: 1 },
  { x: 1.6, z: 1.8, facing: 1 },
]
const seatOf = (d) => ({ x: d.x, z: d.z - d.facing * 0.85 })

const SPOTS = {
  coffee: { via: 3.3, x: 3.3, z: -3.0, face: Math.PI, bubble: '☕', verb: 'va prendre un café' },
  printer: { via: -3.5, x: -3.5, z: 3.3, face: -Math.PI / 2, bubble: '🖨️', verb: 'va chercher une impression' },
  board: { via: -0.3, x: -0.3, z: -3.4, face: Math.PI, bubble: '💡', verb: 'note une idée au tableau' },
  window: { via: 3.4, x: 3.4, z: 3.2, face: Math.PI / 4, bubble: '🌿', verb: 's’étire près de la plante' },
}

const rand = (a, b) => a + Math.random() * (b - a)
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)]

// ---------- Décor ----------
function Ground() {
  return (
    <group>
      <mesh position={[0, -0.6, 0]} receiveShadow>
        <boxGeometry args={[52, 1.2, 30]} />
        <meshStandardMaterial color="#6DBE45" />
      </mesh>
      <mesh position={[0, -1.6, 0]}>
        <boxGeometry args={[52, 0.8, 30]} />
        <meshStandardMaterial color="#8A5A34" />
      </mesh>
      {/* allées */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[4 * ROOM + 3 * GAP + 2, 2 * ROOM + GAP + 2]} />
        <meshStandardMaterial color="#D9D2C3" />
      </mesh>
    </group>
  )
}

function Tree({ position, seed }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.2 + seed) * 0.04
    ref.current.rotation.x = Math.cos(clock.elapsedTime * 0.9 + seed) * 0.03
  })
  return (
    <group position={position}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <boxGeometry args={[0.35, 1, 0.35]} />
        <meshStandardMaterial color="#7A4B2A" />
      </mesh>
      <group ref={ref} position={[0, 1, 0]}>
        <mesh position={[0, 0.8, 0]} castShadow>
          <boxGeometry args={[1.5, 1.2, 1.5]} />
          <meshStandardMaterial color="#3E9B3A" />
        </mesh>
        <mesh position={[0, 1.7, 0]} castShadow>
          <boxGeometry args={[0.9, 0.8, 0.9]} />
          <meshStandardMaterial color="#4DB547" />
        </mesh>
      </group>
    </group>
  )
}

function Trees() {
  const spots = useMemo(() => {
    const s = []
    for (let x = -24; x <= 24; x += 4.5) {
      s.push([x + rand(-0.6, 0.6), 0, -13.2 + rand(-0.3, 0.3)])
      s.push([x + rand(-0.6, 0.6), 0, 13.2 + rand(-0.3, 0.3)])
    }
    for (let z = -9; z <= 9; z += 4.5) {
      s.push([-24.5, 0, z + rand(-0.5, 0.5)])
      s.push([24.5, 0, z + rand(-0.5, 0.5)])
    }
    return s.filter(() => Math.random() > 0.25)
  }, [])
  return spots.map((p, i) => <Tree key={i} position={p} seed={i * 1.7} />)
}

function Cloud({ start, z, y, speed, scale }) {
  const ref = useRef()
  useFrame((_, dt) => {
    ref.current.position.x += speed * dt
    if (ref.current.position.x > 40) ref.current.position.x = -40
  })
  return (
    <group ref={ref} position={[start, y, z]} scale={scale}>
      <mesh><boxGeometry args={[3, 0.8, 1.6]} /><meshStandardMaterial color="#fff" transparent opacity={0.92} /></mesh>
      <mesh position={[0.8, 0.5, 0]}><boxGeometry args={[1.6, 0.8, 1.2]} /><meshStandardMaterial color="#fff" transparent opacity={0.92} /></mesh>
      <mesh position={[-0.9, 0.3, 0.2]}><boxGeometry args={[1.2, 0.6, 1]} /><meshStandardMaterial color="#fff" transparent opacity={0.92} /></mesh>
    </group>
  )
}

// ---------- Mobilier ----------
function Desk({ d, color, busyRef }) {
  const screen = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const on = busyRef.current
    screen.current.emissiveIntensity = on ? 0.55 + Math.sin(t * 7 + d.x * 3) * 0.12 + (Math.random() > 0.97 ? 0.3 : 0) : 0.08
  })
  const f = d.facing
  return (
    <group position={[d.x, 0, d.z]}>
      <mesh position={[0, 0.75, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.7, 0.08, 0.85]} />
        <meshStandardMaterial color="#F4F1EA" />
      </mesh>
      {[[-0.75, -0.35], [0.75, -0.35], [-0.75, 0.35], [0.75, 0.35]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.37, z]}>
          <boxGeometry args={[0.06, 0.74, 0.06]} />
          <meshStandardMaterial color="#555" />
        </mesh>
      ))}
      {/* écran tourné vers l'agent */}
      <group position={[0, 0.79, f * 0.18]}>
        <mesh position={[0, 0.33, 0]} castShadow>
          <boxGeometry args={[0.8, 0.5, 0.05]} />
          <meshStandardMaterial color="#1E1E2A" />
        </mesh>
        <mesh position={[0, 0.33, -f * 0.03]} rotation={[0, f > 0 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[0.72, 0.42]} />
          <meshStandardMaterial ref={screen} color="#ffffff" emissive={color} emissiveIntensity={0.5} />
        </mesh>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[0.1, 0.1, 0.1]} />
          <meshStandardMaterial color="#1E1E2A" />
        </mesh>
      </group>
      {/* clavier */}
      <mesh position={[0, 0.8, -f * 0.12]}>
        <boxGeometry args={[0.5, 0.02, 0.16]} />
        <meshStandardMaterial color="#DDD" />
      </mesh>
      {/* chaise */}
      <group position={[0, 0, -f * 0.95]}>
        <mesh position={[0, 0.45, 0]} castShadow>
          <boxGeometry args={[0.55, 0.08, 0.55]} />
          <meshStandardMaterial color="#2C2C3A" />
        </mesh>
        <mesh position={[0, 0.75, -f * 0.26]} castShadow>
          <boxGeometry args={[0.55, 0.55, 0.07]} />
          <meshStandardMaterial color="#2C2C3A" />
        </mesh>
        <mesh position={[0, 0.22, 0]}>
          <boxGeometry args={[0.08, 0.44, 0.08]} />
          <meshStandardMaterial color="#555" />
        </mesh>
      </group>
    </group>
  )
}

function CoffeeMachine() {
  const steam = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 2
    steam.current.position.y = 1.35 + t * 0.4
    steam.current.material.opacity = 0.6 * (1 - t / 2)
  })
  return (
    <group position={[3.6, 0, -3.9]}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[1.2, 0.9, 0.7]} />
        <meshStandardMaterial color="#A9744F" />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <boxGeometry args={[0.5, 0.5, 0.45]} />
        <meshStandardMaterial color="#2B2B33" />
      </mesh>
      <mesh ref={steam} position={[0, 1.4, 0.1]}>
        <boxGeometry args={[0.12, 0.12, 0.12]} />
        <meshStandardMaterial color="#fff" transparent opacity={0.5} />
      </mesh>
    </group>
  )
}

function Printer() {
  const paper = useRef()
  useFrame(({ clock }) => {
    const t = (clock.elapsedTime * 0.5) % 1
    paper.current.position.x = 0.35 + t * 0.25
    paper.current.visible = t < 0.8
  })
  return (
    <group position={[-4.0, 0, 3.4]}>
      <mesh position={[0, 0.35, 0]} castShadow>
        <boxGeometry args={[0.6, 0.7, 0.8]} />
        <meshStandardMaterial color="#8C8C99" />
      </mesh>
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[0.7, 0.3, 0.9]} />
        <meshStandardMaterial color="#E6E6EE" />
      </mesh>
      <mesh ref={paper} position={[0.4, 0.8, 0]}>
        <boxGeometry args={[0.3, 0.02, 0.4]} />
        <meshStandardMaterial color="#fff" />
      </mesh>
    </group>
  )
}

function Plant() {
  return (
    <group position={[3.9, 0, 3.9]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[0.5, 0.5, 0.5]} />
        <meshStandardMaterial color="#C4693D" />
      </mesh>
      <mesh position={[0, 0.85, 0]} castShadow>
        <boxGeometry args={[0.7, 0.8, 0.7]} />
        <meshStandardMaterial color="#3E9B3A" />
      </mesh>
    </group>
  )
}

// Tableau mural : barres animées (Data), terrain avec ballon (Jour de match), sinon post-its
function Board({ kind, color }) {
  const bars = useRef([])
  const ball = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    bars.current.forEach((b, i) => {
      if (!b) return
      const h = 0.25 + (Math.sin(t * 1.3 + i * 1.1) + 1) * 0.3
      b.scale.y = h
      b.position.y = -0.45 + h / 2
    })
    if (ball.current) {
      ball.current.position.x = Math.sin(t * 0.9) * 0.9
      ball.current.position.y = Math.sin(t * 1.7) * 0.4
    }
  })
  return (
    <group position={[-0.3, 1.55, -HALF + 0.2]}>
      <mesh>
        <boxGeometry args={[2.6, 1.3, 0.06]} />
        <meshStandardMaterial color={kind === 'matchday' ? '#1E1E2A' : '#FFFFFF'} />
      </mesh>
      {kind === 'data' &&
        [0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} ref={(el) => (bars.current[i] = el)} position={[-0.9 + i * 0.45, -0.2, 0.05]}>
            <boxGeometry args={[0.28, 1, 0.03]} />
            <meshStandardMaterial color={i % 2 ? color : '#D7192D'} />
          </mesh>
        ))}
      {kind === 'matchday' && (
        <group position={[0, 0, 0.04]}>
          <mesh>
            <planeGeometry args={[2.4, 1.1]} />
            <meshStandardMaterial color="#2E8B3D" emissive="#2E8B3D" emissiveIntensity={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.005]}>
            <planeGeometry args={[0.03, 1.1]} />
            <meshBasicMaterial color="#fff" />
          </mesh>
          <mesh ref={ball} position={[0, 0, 0.01]}>
            <boxGeometry args={[0.1, 0.1, 0.02]} />
            <meshBasicMaterial color="#fff" />
          </mesh>
        </group>
      )}
      {kind !== 'data' && kind !== 'matchday' &&
        [[-0.8, 0.25, '#FFE066'], [-0.3, 0.3, '#FF9DB5'], [0.3, 0.2, '#9AD0FF'], [0.8, 0.3, '#FFE066'], [-0.5, -0.25, '#B5F2A0'], [0.5, -0.2, color]].map(([x, y, c], i) => (
          <mesh key={i} position={[x, y, 0.04]}>
            <boxGeometry args={[0.32, 0.32, 0.02]} />
            <meshStandardMaterial color={c} />
          </mesh>
        ))}
    </group>
  )
}

// ---------- Agent ----------
function Agent({ agent, pole, roomPos, desk, colleagues, selected, onSelect, busyRef }) {
  const root = useRef()
  const body = useRef()
  const legL = useRef()
  const legR = useRef()
  const armL = useRef()
  const armR = useRef()
  const ring = useRef()
  const [bubble, setBubble] = useState(null)
  const [hover, setHover] = useState(false)

  const seat = seatOf(desk)
  const seatFace = desk.facing > 0 ? 0 : Math.PI

  const st = useRef({
    mode: 'work',
    timer: rand(3, 14),
    path: [],
    x: seat.x,
    z: seat.z,
    face: seatFace,
    arrive: null,
  })

  function planTrip() {
    const options = ['coffee', 'printer', 'board', 'window']
    if (colleagues.length) options.push('colleague', 'colleague')
    const choice = pick(options)
    let target, via, bubbleText, verb, face
    if (choice === 'colleague') {
      const c = pick(colleagues)
      const cs = seatOf(c.desk)
      target = { x: cs.x + 0.95, z: cs.z }
      via = target.x
      bubbleText = '💬'
      verb = `passe voir ${c.agent.name}`
      face = -Math.PI / 2
    } else {
      const s = SPOTS[choice]
      target = { x: s.x, z: s.z }
      via = s.via
      bubbleText = s.bubble
      verb = s.verb
      face = s.face
    }
    const go = [
      { x: seat.x, z: AISLE_Z },
      { x: via, z: AISLE_Z },
      target,
    ]
    const back = [
      { x: via, z: AISLE_Z },
      { x: seat.x, z: AISLE_Z },
      { x: seat.x, z: seat.z },
    ]
    emit(`${agent.name} ${verb}`, pole.wall)
    return { go, back, bubbleText, face }
  }

  useFrame(({ clock }, dt) => {
    dt = Math.min(dt, 0.05)
    const s = st.current
    const t = clock.elapsedTime
    s.timer -= dt
    let walking = false

    if (s.mode === 'work') {
      busyRef.current = true
      if (s.timer <= 0) {
        const trip = planTrip()
        s.trip = trip
        s.path = trip.go.slice()
        s.mode = 'walk-go'
        busyRef.current = false
      }
    } else if (s.mode === 'walk-go' || s.mode === 'walk-back') {
      walking = true
      const p = s.path[0]
      const dx = p.x - s.x
      const dz = p.z - s.z
      const dist = Math.hypot(dx, dz)
      const speed = 1.6
      if (dist < 0.05) {
        s.path.shift()
        if (!s.path.length) {
          if (s.mode === 'walk-go') {
            s.mode = 'pause'
            s.timer = rand(2.5, 5)
            s.face = s.trip.face
            setBubble(s.trip.bubbleText)
          } else {
            s.mode = 'work'
            s.timer = rand(8, 20)
            s.face = seatFace
          }
        }
      } else {
        const step = Math.min(dist, speed * dt)
        s.x += (dx / dist) * step
        s.z += (dz / dist) * step
        s.face = Math.atan2(dx, dz)
      }
    } else if (s.mode === 'pause') {
      if (s.timer <= 0) {
        setBubble(null)
        s.path = s.trip.back.slice()
        s.mode = 'walk-back'
      }
    }

    const g = root.current
    g.position.x = s.x
    g.position.z = s.z
    // rotation douce
    let diff = s.face - g.rotation.y
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    g.rotation.y += diff * Math.min(1, dt * 10)

    const seated = s.mode === 'work'
    if (walking) {
      const w = Math.sin(t * 11)
      legL.current.rotation.x = w * 0.6
      legR.current.rotation.x = -w * 0.6
      armL.current.rotation.x = -w * 0.5
      armR.current.rotation.x = w * 0.5
      body.current.position.y = Math.abs(Math.cos(t * 11)) * 0.06
    } else if (seated) {
      legL.current.rotation.x = -Math.PI / 2
      legR.current.rotation.x = -Math.PI / 2
      armL.current.rotation.x = -1.1 + Math.sin(t * 14) * 0.12
      armR.current.rotation.x = -1.1 + Math.cos(t * 13) * 0.12
      body.current.position.y = -0.3 + Math.sin(t * 2 + desk.x) * 0.01
    } else {
      legL.current.rotation.x = 0
      legR.current.rotation.x = 0
      armL.current.rotation.x = Math.sin(t * 2) * 0.1
      armR.current.rotation.x = bubble === '☕' ? -1.3 : -Math.sin(t * 2) * 0.1
      body.current.position.y = Math.sin(t * 3) * 0.015
    }
    if (ring.current) {
      const k = 1 + Math.sin(t * 4) * 0.08
      ring.current.scale.set(k, k, k)
    }
  })

  const shirt = pole.shirt
  return (
    <group ref={root} position={[seat.x, 0, seat.z]}>
      {selected && (
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.45, 0.6, 32]} />
          <meshBasicMaterial color="#FFD43B" />
        </mesh>
      )}
      <group
        ref={body}
        onClick={(e) => {
          e.stopPropagation()
          onSelect(agent.id)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          setHover(true)
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          setHover(false)
          document.body.style.cursor = 'auto'
        }}
      >
        {/* jambes (pivot à la hanche) */}
        <group ref={legL} position={[-0.1, 0.5, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow>
            <boxGeometry args={[0.15, 0.48, 0.17]} />
            <meshStandardMaterial color="#2E3550" />
          </mesh>
        </group>
        <group ref={legR} position={[0.1, 0.5, 0]}>
          <mesh position={[0, -0.24, 0]} castShadow>
            <boxGeometry args={[0.15, 0.48, 0.17]} />
            <meshStandardMaterial color="#2E3550" />
          </mesh>
        </group>
        {/* torse */}
        <mesh position={[0, 0.78, 0]} castShadow>
          <boxGeometry args={[0.44, 0.56, 0.28]} />
          <meshStandardMaterial color={hover ? new THREE.Color(shirt).offsetHSL(0, 0, 0.12) : shirt} />
        </mesh>
        {/* bande blanche façon maillot */}
        <mesh position={[0, 0.98, 0.145]}>
          <boxGeometry args={[0.44, 0.08, 0.01]} />
          <meshStandardMaterial color="#fff" />
        </mesh>
        {/* bras (pivot à l'épaule) */}
        <group ref={armL} position={[-0.3, 1.0, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.13, 0.46, 0.15]} />
            <meshStandardMaterial color={shirt} />
          </mesh>
          <mesh position={[0, -0.48, 0]}>
            <boxGeometry args={[0.12, 0.1, 0.13]} />
            <meshStandardMaterial color={agent.skin} />
          </mesh>
        </group>
        <group ref={armR} position={[0.3, 1.0, 0]}>
          <mesh position={[0, -0.22, 0]} castShadow>
            <boxGeometry args={[0.13, 0.46, 0.15]} />
            <meshStandardMaterial color={shirt} />
          </mesh>
          <mesh position={[0, -0.48, 0]}>
            <boxGeometry args={[0.12, 0.1, 0.13]} />
            <meshStandardMaterial color={agent.skin} />
          </mesh>
        </group>
        {/* tête */}
        <mesh position={[0, 1.27, 0]} castShadow>
          <boxGeometry args={[0.38, 0.38, 0.36]} />
          <meshStandardMaterial color={agent.skin} />
        </mesh>
        <mesh position={[0, 1.48, -0.02]} castShadow>
          <boxGeometry args={[0.4, 0.1, 0.4]} />
          <meshStandardMaterial color={agent.hair} />
        </mesh>
        <mesh position={[0, 1.33, -0.17]}>
          <boxGeometry args={[0.4, 0.22, 0.06]} />
          <meshStandardMaterial color={agent.hair} />
        </mesh>
        {/* yeux */}
        <mesh position={[-0.08, 1.3, 0.181]}>
          <boxGeometry args={[0.05, 0.06, 0.01]} />
          <meshBasicMaterial color="#111" />
        </mesh>
        <mesh position={[0.08, 1.3, 0.181]}>
          <boxGeometry args={[0.05, 0.06, 0.01]} />
          <meshBasicMaterial color="#111" />
        </mesh>
        {agent.lead && (
          <mesh position={[0, 1.6, 0]}>
            <boxGeometry args={[0.16, 0.16, 0.16]} />
            <meshStandardMaterial color="#FFD43B" emissive="#FFB300" emissiveIntensity={0.4} />
          </mesh>
        )}
      </group>
      {(bubble || hover || selected) && (
        <Html position={[0, 2.05, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="bubble">
            {bubble && <span className="bubble-emoji">{bubble}</span>}
            {(hover || selected) && <span>{agent.name}</span>}
          </div>
        </Html>
      )}
    </group>
  )
}

// ---------- Pièce (pôle) ----------
function Room({ pole, index, agents, selectedId, onSelect }) {
  const [cx, cz] = roomCenter(index)
  const busy = useMemo(() => DESKS.map(() => ({ current: true })), [])
  const placed = agents.map((a, i) => ({ agent: a, desk: DESKS[i % DESKS.length], busy: busy[i % DESKS.length] }))
  const wallH = 1.5

  return (
    <group position={[cx, 0, cz]}>
      {/* sol */}
      <mesh position={[0, 0.06, 0]} receiveShadow>
        <boxGeometry args={[ROOM, 0.12, ROOM]} />
        <meshStandardMaterial color={pole.floor} />
      </mesh>
      {/* carrelage léger */}
      {[-2.25, 0, 2.25].map((x) => (
        <mesh key={x} position={[x, 0.125, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.03, ROOM]} />
          <meshBasicMaterial color={pole.wall} transparent opacity={0.12} />
        </mesh>
      ))}
      {/* murs du fond (-z) et de gauche (-x) */}
      <mesh position={[0, wallH / 2, -HALF]} castShadow receiveShadow>
        <boxGeometry args={[ROOM + 0.3, wallH, 0.3]} />
        <meshStandardMaterial color={pole.wall} />
      </mesh>
      <mesh position={[-HALF, wallH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.3, wallH, ROOM + 0.3]} />
        <meshStandardMaterial color={pole.wall} />
      </mesh>
      {/* murets bas devant et à droite, avec une porte */}
      <mesh position={[-1.5, 0.25, HALF]}>
        <boxGeometry args={[ROOM - 3 + 0.3, 0.5, 0.2]} />
        <meshStandardMaterial color={pole.wall} />
      </mesh>
      <mesh position={[HALF, 0.25, 0]}>
        <boxGeometry args={[0.2, 0.5, ROOM + 0.3]} />
        <meshStandardMaterial color={pole.wall} />
      </mesh>
      {/* fenêtre sur le mur de gauche */}
      <mesh position={[-HALF + 0.16, 0.95, -1]}>
        <boxGeometry args={[0.02, 0.6, 2.2]} />
        <meshStandardMaterial color="#BFE3FF" emissive="#BFE3FF" emissiveIntensity={0.3} />
      </mesh>

      {DESKS.map((d, i) => (
        <Desk key={i} d={d} color={pole.wall} busyRef={busy[i]} />
      ))}
      <CoffeeMachine />
      <Printer />
      <Plant />
      <Board kind={pole.id} color={pole.wall} />

      {placed.map(({ agent, desk, busy: b }) => (
        <Agent
          key={agent.id}
          agent={agent}
          pole={pole}
          desk={desk}
          busyRef={b}
          colleagues={placed.filter((p) => p.agent.id !== agent.id)}
          selected={selectedId === agent.id}
          onSelect={onSelect}
        />
      ))}

      <Html position={[-HALF + 0.3, wallH + 0.9, -HALF]} center zIndexRange={[10, 0]}>
        <div className="room-tag" style={{ borderColor: pole.wall }}>
          <span className="room-dot" style={{ background: pole.wall }} />
          {pole.name}
        </div>
      </Html>
    </group>
  )
}

export default function Scene({ selectedId, onSelect }) {
  const clouds = useMemo(
    () => Array.from({ length: 6 }, (_, i) => ({ start: rand(-40, 40), z: rand(-26, -16), y: rand(10, 14), speed: rand(0.4, 0.9), scale: rand(0.8, 1.4), key: i })),
    []
  )
  return (
    <group>
      <ambientLight intensity={0.75} />
      <hemisphereLight args={['#ffffff', '#b9a8e8', 0.5]} />
      <directionalLight
        position={[18, 28, 14]}
        intensity={1.5}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={22}
        shadow-camera-bottom={-22}
        shadow-bias={-0.0005}
      />
      <Ground />
      <Trees />
      {POLES.map((pole, i) => (
        <Room
          key={pole.id}
          pole={pole}
          index={i}
          agents={AGENTS.filter((a) => a.pole === pole.id)}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
      {clouds.map(({ key, ...c }) => (
        <Cloud key={key} {...c} />
      ))}
    </group>
  )
}
