import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { POLES, AGENTS } from './data'
import { emit } from './feed'

// ---------- Plan ----------
export const ROOM = 9
const GAP = 2.4
const HALF = ROOM / 2
const AISLE_Z = 0.1
const KIT_RED = '#D0101E'
export const STADIUM_Z = -27

export function roomCenter(index) {
  const col = index % 4
  const row = Math.floor(index / 4)
  return [(col - 1.5) * (ROOM + GAP), (row - 0.5) * (ROOM + GAP)]
}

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

// Matériau standard doux
const Mat = ({ color, rough = 0.55, ...rest }) => <meshStandardMaterial color={color} roughness={rough} {...rest} />

// ---------- Sol et nature ----------
function Ground() {
  return (
    <group>
      <RoundedBox args={[58, 1.2, 66]} radius={0.5} smoothness={4} position={[0, -0.6, -13]} receiveShadow>
        <Mat color="#86C15F" rough={0.9} />
      </RoundedBox>
      <RoundedBox args={[58, 1, 66]} radius={0.5} smoothness={4} position={[0, -1.5, -13]}>
        <Mat color="#9C7A5B" rough={0.9} />
      </RoundedBox>
      {/* parvis du QG */}
      <RoundedBox args={[4 * ROOM + 3 * GAP + 2, 0.06, 2 * ROOM + GAP + 2]} radius={0.03} position={[0, 0.02, 0]} receiveShadow>
        <Mat color="#E3DFD6" rough={0.8} />
      </RoundedBox>
      {/* chemin vers le stade */}
      <mesh position={[0, 0.03, (-11.2 + STADIUM_Z + 11) / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[3, Math.abs(STADIUM_Z + 11 + 11.2)]} />
        <Mat color="#E3DFD6" rough={0.8} />
      </mesh>
    </group>
  )
}

function Tree({ position, seed, s = 1 }) {
  const ref = useRef()
  useFrame(({ clock }) => {
    ref.current.rotation.z = Math.sin(clock.elapsedTime * 1.1 + seed) * 0.05
    ref.current.rotation.x = Math.cos(clock.elapsedTime * 0.8 + seed) * 0.04
  })
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.18, 1.2, 12]} />
        <Mat color="#8A5A3B" />
      </mesh>
      <group ref={ref} position={[0, 1.1, 0]}>
        <mesh position={[0, 0.7, 0]} castShadow>
          <sphereGeometry args={[0.85, 24, 16]} />
          <Mat color="#4FA64A" />
        </mesh>
        <mesh position={[0.45, 0.35, 0.2]} castShadow>
          <sphereGeometry args={[0.55, 20, 14]} />
          <Mat color="#5BB555" />
        </mesh>
        <mesh position={[-0.4, 0.4, -0.25]} castShadow>
          <sphereGeometry args={[0.5, 20, 14]} />
          <Mat color="#469C42" />
        </mesh>
      </group>
    </group>
  )
}

function Trees() {
  const spots = useMemo(() => {
    const s = []
    for (let x = -26; x <= 26; x += 4.2) s.push([x + rand(-0.8, 0.8), 0, 14 + rand(-0.6, 0.6)])
    for (let z = -42; z <= 12; z += 4.2) {
      s.push([-26.5 + rand(-0.5, 0.5), 0, z + rand(-0.6, 0.6)])
      s.push([26.5 + rand(-0.5, 0.5), 0, z + rand(-0.6, 0.6)])
    }
    for (let x = -24; x <= 24; x += 5) if (Math.abs(x) > 17) s.push([x + rand(-0.5, 0.5), 0, -18 + rand(-1, 1)])
    return s.filter(() => Math.random() > 0.2).map((p) => ({ p, s: rand(0.8, 1.25) }))
  }, [])
  return spots.map((t, i) => <Tree key={i} position={t.p} s={t.s} seed={i * 1.7} />)
}

function Cloud({ start, z, y, speed, scale }) {
  const ref = useRef()
  useFrame((_, dt) => {
    ref.current.position.x += speed * dt
    if (ref.current.position.x > 50) ref.current.position.x = -50
  })
  return (
    <group ref={ref} position={[start, y, z]} scale={scale}>
      {[[0, 0, 0, 1.2], [1.1, 0.2, 0, 0.9], [-1.1, -0.1, 0.1, 0.8], [0.3, 0.6, 0, 0.8]].map(([x, yy, zz, r], i) => (
        <mesh key={i} position={[x, yy, zz]}>
          <sphereGeometry args={[r, 20, 14]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.9} roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

// ---------- Mobilier ----------
function Desk({ d, color, busyRef }) {
  const screen = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    screen.current.emissiveIntensity = busyRef.current ? 0.7 + Math.sin(t * 6 + d.x * 3) * 0.15 : 0.1
  })
  const f = d.facing
  return (
    <group position={[d.x, 0, d.z]}>
      <RoundedBox args={[1.7, 0.08, 0.85]} radius={0.035} position={[0, 0.75, 0]} castShadow receiveShadow>
        <Mat color="#D9B48A" rough={0.6} />
      </RoundedBox>
      {[-0.72, 0.72].map((x) => (
        <RoundedBox key={x} args={[0.06, 0.72, 0.7]} radius={0.025} position={[x, 0.37, 0]}>
          <Mat color="#F2F2F2" />
        </RoundedBox>
      ))}
      <group position={[0, 0.79, f * 0.18]}>
        <RoundedBox args={[0.82, 0.5, 0.05]} radius={0.02} position={[0, 0.36, 0]} castShadow>
          <Mat color="#20232B" rough={0.3} />
        </RoundedBox>
        <mesh position={[0, 0.36, -f * 0.03]} rotation={[0, f > 0 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[0.74, 0.42]} />
          <meshStandardMaterial ref={screen} color="#ffffff" emissive={color} emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[0.03, 0.08, 0.12, 12]} />
          <Mat color="#20232B" />
        </mesh>
      </group>
      <RoundedBox args={[0.5, 0.02, 0.16]} radius={0.008} position={[0, 0.8, -f * 0.12]}>
        <Mat color="#E8E8EC" />
      </RoundedBox>
      <mesh position={[0.45, 0.83, -f * 0.1]}>
        <cylinderGeometry args={[0.045, 0.04, 0.09, 14]} />
        <Mat color="#FFFFFF" />
      </mesh>
      {/* chaise */}
      <group position={[0, 0, -f * 0.95]}>
        <RoundedBox args={[0.56, 0.09, 0.54]} radius={0.04} position={[0, 0.46, 0]} castShadow>
          <Mat color="#2B2F3A" />
        </RoundedBox>
        <RoundedBox args={[0.54, 0.55, 0.08]} radius={0.04} position={[0, 0.78, -f * 0.25]} castShadow>
          <Mat color="#2B2F3A" />
        </RoundedBox>
        <mesh position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.44, 10]} />
          <Mat color="#9AA0AA" rough={0.3} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.24, 0.24, 0.04, 20]} />
          <Mat color="#9AA0AA" rough={0.3} />
        </mesh>
      </group>
    </group>
  )
}

function CoffeeMachine() {
  const steam = useRef()
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % 2
    steam.current.position.y = 1.4 + t * 0.4
    steam.current.scale.setScalar(0.6 + t * 0.5)
    steam.current.material.opacity = 0.55 * (1 - t / 2)
  })
  return (
    <group position={[3.6, 0, -3.9]}>
      <RoundedBox args={[1.3, 0.9, 0.7]} radius={0.06} position={[0, 0.45, 0]} castShadow>
        <Mat color="#F2EEE8" />
      </RoundedBox>
      <RoundedBox args={[0.5, 0.5, 0.45]} radius={0.08} position={[0, 1.15, 0]} castShadow>
        <Mat color="#2B2F3A" rough={0.3} />
      </RoundedBox>
      <mesh ref={steam} position={[0, 1.45, 0.1]}>
        <sphereGeometry args={[0.1, 14, 10]} />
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
      <RoundedBox args={[0.6, 0.7, 0.8]} radius={0.05} position={[0, 0.35, 0]} castShadow>
        <Mat color="#B9BEC8" />
      </RoundedBox>
      <RoundedBox args={[0.7, 0.3, 0.9]} radius={0.06} position={[0, 0.85, 0]} castShadow>
        <Mat color="#F4F5F8" />
      </RoundedBox>
      <mesh ref={paper} position={[0.4, 0.8, 0]}>
        <boxGeometry args={[0.3, 0.01, 0.4]} />
        <Mat color="#fff" />
      </mesh>
    </group>
  )
}

function Plant() {
  return (
    <group position={[3.9, 0, 3.9]}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <cylinderGeometry args={[0.28, 0.22, 0.5, 18]} />
        <Mat color="#EDE6DA" />
      </mesh>
      <mesh position={[0, 0.85, 0]} castShadow>
        <sphereGeometry args={[0.45, 20, 14]} />
        <Mat color="#4FA64A" />
      </mesh>
      <mesh position={[0.15, 1.2, 0.05]} castShadow>
        <sphereGeometry args={[0.3, 16, 12]} />
        <Mat color="#5BB555" />
      </mesh>
    </group>
  )
}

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
    <group position={[-0.3, 1.6, -HALF + 0.22]}>
      <RoundedBox args={[2.7, 1.4, 0.07]} radius={0.03}>
        <Mat color={kind === 'matchday' ? '#1B1E26' : '#FFFFFF'} />
      </RoundedBox>
      {kind === 'data' &&
        [0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} ref={(el) => (bars.current[i] = el)} position={[-0.9 + i * 0.45, -0.2, 0.05]}>
            <boxGeometry args={[0.28, 1, 0.03]} />
            <Mat color={i % 2 ? color : KIT_RED} />
          </mesh>
        ))}
      {kind === 'matchday' && (
        <group position={[0, 0, 0.045]}>
          <mesh>
            <planeGeometry args={[2.5, 1.2]} />
            <meshStandardMaterial color="#2F9445" emissive="#2F9445" emissiveIntensity={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.005]}>
            <planeGeometry args={[0.03, 1.2]} />
            <meshBasicMaterial color="#fff" />
          </mesh>
          <mesh ref={ball} position={[0, 0, 0.02]}>
            <sphereGeometry args={[0.06, 12, 8]} />
            <meshBasicMaterial color="#fff" />
          </mesh>
        </group>
      )}
      {kind !== 'data' && kind !== 'matchday' &&
        [[-0.8, 0.25, '#FFE066'], [-0.3, 0.3, '#FFB3C4'], [0.3, 0.2, '#A8D6FF'], [0.8, 0.3, '#FFE066'], [-0.5, -0.25, '#BDEFA8'], [0.5, -0.2, color]].map(([x, y, c], i) => (
          <RoundedBox key={i} args={[0.34, 0.34, 0.02]} radius={0.01} position={[x, y, 0.05]}>
            <Mat color={c} />
          </RoundedBox>
        ))}
    </group>
  )
}

// ---------- Joueur / agent ----------
function useNumberTexture(num, color) {
  return useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 128
    c.height = 128
    const g = c.getContext('2d')
    g.fillStyle = color
    g.font = '700 96px "Saira Condensed", Arial Narrow, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(String(num), 64, 70)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [num, color])
}

function Limb({ r, len, color, y }) {
  return (
    <mesh position={[0, y, 0]} castShadow>
      <capsuleGeometry args={[r, len, 6, 14]} />
      <Mat color={color} />
    </mesh>
  )
}

function Player({ agent, sleeve, refs, hover }) {
  const { legL, legR, armL, armR } = refs
  const numTex = useNumberTexture(agent.number, sleeve === '#FFFFFF' ? '#FFFFFF' : '#FFFFFF')
  const shirt = hover ? '#E8303D' : KIT_RED
  const leg = (ref, x) => (
    <group ref={ref} position={[x, 0.74, 0]}>
      {/* short */}
      <mesh position={[0, -0.1, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.095, 0.22, 16]} />
        <Mat color="#FFFFFF" />
      </mesh>
      <Limb r={0.062} len={0.12} color={agent.skin} y={-0.27} />
      {/* chaussette rouge à bande blanche */}
      <mesh position={[0, -0.37, 0]}>
        <cylinderGeometry args={[0.068, 0.068, 0.06, 16]} />
        <Mat color="#FFFFFF" />
      </mesh>
      <mesh position={[0, -0.52, 0]} castShadow>
        <cylinderGeometry args={[0.066, 0.06, 0.24, 16]} />
        <Mat color={KIT_RED} />
      </mesh>
      <mesh position={[0, -0.67, 0]}>
        <cylinderGeometry args={[0.058, 0.058, 0.06, 14]} />
        <Mat color="#FFFFFF" />
      </mesh>
      {/* crampon */}
      <RoundedBox args={[0.13, 0.08, 0.25]} radius={0.035} position={[0, -0.71, 0.04]} castShadow>
        <Mat color="#15161A" rough={0.35} />
      </RoundedBox>
    </group>
  )
  const arm = (ref, x, captain) => (
    <group ref={ref} position={[x, 1.14, 0]}>
      <Limb r={0.068} len={0.08} color={sleeve} y={-0.06} />
      <Limb r={0.05} len={0.24} color={agent.skin} y={-0.27} />
      <mesh position={[0, -0.46, 0]} castShadow>
        <sphereGeometry args={[0.055, 14, 10]} />
        <Mat color={agent.skin} />
      </mesh>
      {captain && (
        <mesh position={[0, -0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.068, 0.02, 8, 18]} />
          <Mat color="#FFC928" />
        </mesh>
      )}
    </group>
  )
  return (
    <group>
      {leg(legL, -0.1)}
      {leg(legR, 0.1)}
      {/* bassin */}
      <RoundedBox args={[0.34, 0.14, 0.2]} radius={0.06} position={[0, 0.76, 0]} castShadow>
        <Mat color="#FFFFFF" />
      </RoundedBox>
      {/* maillot */}
      <mesh position={[0, 0.98, 0]} scale={[1.2, 1, 0.78]} castShadow>
        <capsuleGeometry args={[0.15, 0.22, 8, 18]} />
        <Mat color={shirt} />
      </mesh>
      <mesh position={[0, 0.988, -0.12]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.2, 0.2]} />
        <meshBasicMaterial map={numTex} transparent />
      </mesh>
      {/* col */}
      <mesh position={[0, 1.2, 0]}>
        <cylinderGeometry args={[0.07, 0.09, 0.04, 16]} />
        <Mat color={sleeve} />
      </mesh>
      <mesh position={[0, 1.24, 0]}>
        <cylinderGeometry args={[0.05, 0.055, 0.08, 12]} />
        <Mat color={agent.skin} />
      </mesh>
      {arm(armL, -0.25, agent.lead)}
      {arm(armR, 0.25, false)}
      {/* tête */}
      <mesh position={[0, 1.4, 0]} castShadow>
        <sphereGeometry args={[0.15, 24, 18]} />
        <Mat color={agent.skin} />
      </mesh>
      <mesh position={[0, 1.45, -0.02]} scale={[1, 0.72, 1]} castShadow>
        <sphereGeometry args={[0.156, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Mat color={agent.hair} rough={0.8} />
      </mesh>
      <mesh position={[-0.052, 1.41, 0.135]}>
        <sphereGeometry args={[0.018, 10, 8]} />
        <meshBasicMaterial color="#1A1310" />
      </mesh>
      <mesh position={[0.052, 1.41, 0.135]}>
        <sphereGeometry args={[0.018, 10, 8]} />
        <meshBasicMaterial color="#1A1310" />
      </mesh>
      <mesh position={[0, 1.35, 0.14]} rotation={[0, 0, Math.PI]}>
        <torusGeometry args={[0.03, 0.008, 6, 12, Math.PI]} />
        <meshBasicMaterial color="#5A2A20" />
      </mesh>
    </group>
  )
}

function Agent({ agent, pole, desk, colleagues, selected, onSelect, busyRef }) {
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

  const st = useRef({ mode: 'work', timer: rand(3, 14), path: [], x: seat.x, z: seat.z, face: seatFace })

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
    emit(`${agent.name} ${verb}`, pole.wall)
    return {
      go: [{ x: seat.x, z: AISLE_Z }, { x: via, z: AISLE_Z }, target],
      back: [{ x: via, z: AISLE_Z }, { x: seat.x, z: AISLE_Z }, { x: seat.x, z: seat.z }],
      bubbleText,
      face,
    }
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
        s.trip = planTrip()
        s.path = s.trip.go.slice()
        s.mode = 'walk-go'
        busyRef.current = false
      }
    } else if (s.mode === 'walk-go' || s.mode === 'walk-back') {
      walking = true
      const p = s.path[0]
      const dx = p.x - s.x
      const dz = p.z - s.z
      const dist = Math.hypot(dx, dz)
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
        const step = Math.min(dist, 1.5 * dt)
        s.x += (dx / dist) * step
        s.z += (dz / dist) * step
        s.face = Math.atan2(dx, dz)
      }
    } else if (s.mode === 'pause' && s.timer <= 0) {
      setBubble(null)
      s.path = s.trip.back.slice()
      s.mode = 'walk-back'
    }

    const g = root.current
    g.position.x = s.x
    g.position.z = s.z
    let diff = s.face - g.rotation.y
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    g.rotation.y += diff * Math.min(1, dt * 10)

    if (walking) {
      const w = Math.sin(t * 10)
      legL.current.rotation.x = w * 0.55
      legR.current.rotation.x = -w * 0.55
      armL.current.rotation.x = -w * 0.5
      armR.current.rotation.x = w * 0.5
      armL.current.rotation.z = 0
      armR.current.rotation.z = 0
      body.current.position.y = Math.abs(Math.cos(t * 10)) * 0.05
      body.current.rotation.z = Math.sin(t * 10) * 0.03
    } else if (s.mode === 'work') {
      legL.current.rotation.x = -Math.PI / 2
      legR.current.rotation.x = -Math.PI / 2
      armL.current.rotation.x = -1.15 + Math.sin(t * 14) * 0.1
      armR.current.rotation.x = -1.15 + Math.cos(t * 13) * 0.1
      body.current.position.y = -0.33 + Math.sin(t * 2 + desk.x) * 0.008
      body.current.rotation.z = 0
    } else {
      legL.current.rotation.x = 0
      legR.current.rotation.x = 0
      armL.current.rotation.x = Math.sin(t * 2) * 0.08
      armR.current.rotation.x = bubble === '☕' ? -1.4 : bubble === '💬' ? -0.6 + Math.sin(t * 5) * 0.3 : -Math.sin(t * 2) * 0.08
      armL.current.rotation.z = -0.08
      armR.current.rotation.z = 0.08
      body.current.position.y = Math.sin(t * 3) * 0.01
      body.current.rotation.z = Math.sin(t * 1.5) * 0.02
    }
    if (ring.current) ring.current.scale.setScalar(1 + Math.sin(t * 4) * 0.08)
  })

  return (
    <group ref={root} position={[seat.x, 0.14, seat.z]} scale={1.2}>
      {/* pastille couleur du pôle au sol */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
        <circleGeometry args={[0.32, 28]} />
        <meshBasicMaterial color={pole.wall} transparent opacity={0.35} />
      </mesh>
      {selected && (
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.42, 0.55, 40]} />
          <meshBasicMaterial color="#FFC928" />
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
        <Player agent={agent} sleeve={pole.sleeve} hover={hover} refs={{ legL, legR, armL, armR }} />
      </group>
      {(bubble || hover || selected) && (
        <Html position={[0, 1.95, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="bubble">
            {bubble && <span className="bubble-emoji">{bubble}</span>}
            {(hover || selected) && <span>{agent.name}</span>}
          </div>
        </Html>
      )}
    </group>
  )
}

// ---------- Pièce ----------
function Room({ pole, index, agents, selectedId, onSelect }) {
  const [cx, cz] = roomCenter(index)
  const busy = useMemo(() => DESKS.map(() => ({ current: true })), [])
  const placed = agents.map((a, i) => ({ agent: a, desk: DESKS[i % DESKS.length], busy: busy[i % DESKS.length] }))
  const wallH = 1.6

  return (
    <group position={[cx, 0, cz]}>
      <RoundedBox args={[ROOM, 0.14, ROOM]} radius={0.06} position={[0, 0.07, 0]} receiveShadow>
        <Mat color={pole.floor} rough={0.7} />
      </RoundedBox>
      {/* tapis central */}
      <RoundedBox args={[ROOM - 2.2, 0.02, 1.2]} radius={0.01} position={[0.3, 0.15, AISLE_Z]} receiveShadow>
        <Mat color={pole.wall} rough={0.9} transparent opacity={0.18} />
      </RoundedBox>
      <RoundedBox args={[ROOM + 0.3, wallH, 0.3]} radius={0.1} position={[0, wallH / 2, -HALF]} castShadow receiveShadow>
        <Mat color={pole.wall} />
      </RoundedBox>
      <RoundedBox args={[0.3, wallH, ROOM + 0.3]} radius={0.1} position={[-HALF, wallH / 2, 0]} castShadow receiveShadow>
        <Mat color={pole.wall} />
      </RoundedBox>
      {/* vitres basses devant et à droite */}
      <RoundedBox args={[ROOM - 3 + 0.3, 0.5, 0.12]} radius={0.05} position={[-1.5, 0.3, HALF]}>
        <meshStandardMaterial color="#CFE8F5" transparent opacity={0.55} roughness={0.1} />
      </RoundedBox>
      <RoundedBox args={[0.12, 0.5, ROOM + 0.3]} radius={0.05} position={[HALF, 0.3, 0]}>
        <meshStandardMaterial color="#CFE8F5" transparent opacity={0.55} roughness={0.1} />
      </RoundedBox>
      <RoundedBox args={[0.04, 0.7, 2.4]} radius={0.02} position={[-HALF + 0.17, 1.0, -1.2]}>
        <meshStandardMaterial color="#BFE3FF" emissive="#BFE3FF" emissiveIntensity={0.35} />
      </RoundedBox>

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

      <Html position={[-HALF + 0.3, wallH + 0.8, -HALF]} center zIndexRange={[10, 0]}>
        <div className="room-tag">
          <span className="room-dot" style={{ background: pole.wall }} />
          {pole.name}
        </div>
      </Html>
    </group>
  )
}

// ---------- Stade ----------
function pitchTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 660
  const g = c.getContext('2d')
  for (let i = 0; i < 12; i++) {
    g.fillStyle = i % 2 ? '#3E9E46' : '#47AB4F'
    g.fillRect((i * c.width) / 12, 0, c.width / 12 + 1, c.height)
  }
  g.strokeStyle = 'rgba(255,255,255,.9)'
  g.lineWidth = 6
  const m = 30
  g.strokeRect(m, m, c.width - 2 * m, c.height - 2 * m)
  g.beginPath()
  g.moveTo(c.width / 2, m)
  g.lineTo(c.width / 2, c.height - m)
  g.stroke()
  g.beginPath()
  g.arc(c.width / 2, c.height / 2, 80, 0, Math.PI * 2)
  g.stroke()
  g.strokeRect(m, c.height / 2 - 160, 150, 320)
  g.strokeRect(c.width - m - 150, c.height / 2 - 160, 150, 320)
  g.strokeRect(m, c.height / 2 - 70, 55, 140)
  g.strokeRect(c.width - m - 55, c.height / 2 - 70, 55, 140)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function Stadium() {
  const tex = useMemo(pitchTexture, [])
  const ball = useRef()
  const glow = useRef()
  const RX = 13
  const RZ = 10
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    ball.current.position.x = Math.sin(t * 0.6) * 5.5
    ball.current.position.z = Math.sin(t * 1.1) * 2.6
    ball.current.position.y = 0.38 + Math.abs(Math.sin(t * 2.4)) * 0.35
    ball.current.rotation.x += 0.08
    glow.current.material.emissiveIntensity = 0.6 + Math.sin(t * 1.5) * 0.15
  })
  return (
    <group position={[0, 0, STADIUM_Z]}>
      {/* parvis */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} scale={[RX + 2.5, RZ + 2.5, 1]} receiveShadow>
        <circleGeometry args={[1, 64]} />
        <Mat color="#E3DFD6" rough={0.8} />
      </mesh>
      {/* façade : socle blanc, bandeau rouge, vitrage */}
      <mesh position={[0, 0.9, 0]} scale={[RX, 1, RZ]} castShadow receiveShadow>
        <cylinderGeometry args={[1, 1.02, 1.8, 72, 1, true]} />
        <Mat color="#F2F2F0" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 2.5, 0]} scale={[RX, 1, RZ]} castShadow>
        <cylinderGeometry args={[1.01, 1, 1.4, 72, 1, true]} />
        <meshStandardMaterial color="#9FC6DA" roughness={0.1} metalness={0.3} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 3.55, 0]} scale={[RX, 1, RZ]} castShadow>
        <cylinderGeometry args={[1.02, 1.01, 0.7, 72, 1, true]} />
        <Mat color={KIT_RED} side={THREE.DoubleSide} />
      </mesh>
      {/* gradins en pente */}
      <mesh position={[0, 2.0, 0]} scale={[RX, 1, RZ]}>
        <cylinderGeometry args={[0.98, 0.62, 3.8, 72, 1, true]} />
        <Mat color="#B5121B" side={THREE.DoubleSide} rough={0.8} />
      </mesh>
      {/* bandes de gradins blancs */}
      {[1.0, 2.2, 3.2].map((y, i) => (
        <mesh key={i} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[RX * (0.66 + y * 0.085), RZ * (0.66 + y * 0.085), 1]}>
          <ringGeometry args={[0.985, 1, 72]} />
          <meshBasicMaterial color="#F5F5F5" side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* toit blanc */}
      <mesh position={[0, 4.0, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[RX * 1.03, RZ * 1.03, 1]} castShadow>
        <ringGeometry args={[0.74, 1, 72]} />
        <meshStandardMaterial color="#FFFFFF" side={THREE.DoubleSide} transparent opacity={0.92} roughness={0.4} />
      </mesh>
      {/* anneau lumineux sous le toit */}
      <mesh ref={glow} position={[0, 3.95, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[RX * 0.77, RZ * 0.77, 1]}>
        <ringGeometry args={[0.97, 1, 72]} />
        <meshStandardMaterial color="#FFF6D8" emissive="#FFF1C0" emissiveIntensity={0.6} side={THREE.DoubleSide} />
      </mesh>
      {/* pelouse */}
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[RX * 1.15, RZ * 1.0]} />
        <meshStandardMaterial map={tex} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[RX * 0.64, RZ * 0.64, 1]}>
        <circleGeometry args={[1, 64]} />
        <Mat color="#3A9442" />
      </mesh>
      {/* buts */}
      {[-1, 1].map((sgn) => (
        <group key={sgn} position={[sgn * RX * 0.555, 0.12, 0]}>
          {[-0.55, 0.55].map((z) => (
            <mesh key={z} position={[0, 0.3, z]}>
              <cylinderGeometry args={[0.03, 0.03, 0.6, 8]} />
              <Mat color="#fff" />
            </mesh>
          ))}
          <mesh position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 1.1, 8]} />
            <Mat color="#fff" />
          </mesh>
        </group>
      ))}
      <mesh ref={ball} castShadow>
        <sphereGeometry args={[0.16, 20, 14]} />
        <Mat color="#FFFFFF" rough={0.4} />
      </mesh>
      {/* canon devant l'entrée, clin d'œil au logo */}
      <group position={[4, 0, RZ + 1.4]} rotation={[0, -Math.PI / 2, 0]}>
        {[-0.35, 0.35].map((z) => (
          <mesh key={z} position={[0, 0.42, z]} rotation={[0, 0, 0]}>
            <torusGeometry args={[0.36, 0.07, 10, 24]} />
            <Mat color="#EDE3CC" />
          </mesh>
        ))}
        <mesh position={[0.2, 0.75, 0]} rotation={[0, 0, -1.2]} castShadow>
          <cylinderGeometry args={[0.2, 0.28, 1.6, 20]} />
          <Mat color="#EDE3CC" rough={0.4} />
        </mesh>
      </group>
      <Html position={[0, 5.4, 0]} center zIndexRange={[10, 0]}>
        <div className="room-tag stadium-tag">Le Stade</div>
      </Html>
    </group>
  )
}

export default function Scene({ selectedId, onSelect }) {
  const clouds = useMemo(
    () => Array.from({ length: 7 }, (_, i) => ({ start: rand(-50, 50), z: rand(-50, -40), y: rand(12, 16), speed: rand(0.4, 0.9), scale: rand(0.9, 1.5), key: i })),
    []
  )
  return (
    <group>
      <ambientLight intensity={0.55} />
      <hemisphereLight args={['#FFFFFF', '#C9C2B4', 0.8]} />
      <directionalLight
        position={[22, 34, 6]}
        intensity={1.9}
        castShadow
        shadow-mapSize={[4096, 4096]}
        shadow-camera-left={-45}
        shadow-camera-right={45}
        shadow-camera-top={45}
        shadow-camera-bottom={-45}
        shadow-radius={4}
        shadow-bias={-0.0004}
      />
      <Ground />
      <Trees />
      {POLES.map((pole, i) => (
        <Room key={pole.id} pole={pole} index={i} agents={AGENTS.filter((a) => a.pole === pole.id)} selectedId={selectedId} onSelect={onSelect} />
      ))}
      <Stadium />
      {clouds.map(({ key, ...c }) => (
        <Cloud key={key} {...c} />
      ))}
    </group>
  )
}
