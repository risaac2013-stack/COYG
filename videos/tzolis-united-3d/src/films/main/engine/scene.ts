// Scene time S (seconds of film) -> play time p (seconds of the move), plus the camera, both pure functions of S.
// The play clock freezes, slows down and rewinds; the camera is a chain of shots blended parameter by parameter
// (never a cut), each shot free to follow the ball or a player.
import * as THREE from 'three';
import { clamp, lerp, pw, smoother, sstep } from './track';
import { W } from './world';

// [S, p] keys; between keys p runs linearly, then the whole curve is Gaussian-smoothed so speed changes ease.
const CLOCK: number[][] = [
  [0, 8.62], [1.35, 9.5], [1.75, 9.56], [3.05, 9.6], // cold open: the strike in slow motion, then freeze
  [5.0, -1.4], [9.2, 0],                                // rewind to the free kick, a slow pre-roll
  [11.0, 1.0], [15.8, 1.3], [21.1, 1.32],              // tap short; slow-down while we watch the centre-backs; freeze to count
  [23.5, 3.45], [25.25, 4.15], [27.5, 6.4],            // short passes; Rice's time; the diagonal
  [28.95, 7.2], [31.0, 7.58], [33.9, 7.62],            // lay-off; the run; freeze for the blind side
  [36.4, 8.6], [37.15, 8.72], [37.75, 9.15], [38.55, 9.75], [39.45, 10.2], // header; the thigh, the half-volley, the net
  [39.6, 8.8], [42.0, 9.9],                            // replay from behind the goal
  [60, 10.1],
];
const DT = 1 / 120, S_END = 60, N = Math.round(S_END / DT) + 1;
const raw = new Float64Array(N), P = new Float64Array(N);
for (let i = 0; i < N; i++) raw[i] = pw(CLOCK, i * DT);
{
  const sig = 0.09 / DT, R = Math.ceil(sig * 3); const k: number[] = []; let s = 0;
  for (let j = -R; j <= R; j++) { const w = Math.exp(-j * j / (2 * sig * sig)); k.push(w); s += w; }
  for (let i = 0; i < N; i++) {
    // keep the replay jump (S 39.45 -> 39.6) a cut in play time: do not smooth across it
    const cut = Math.round(39.52 / DT);
    let a = 0, ws = 0;
    for (let j = -R; j <= R; j++) { const q = Math.min(N - 1, Math.max(0, i + j)); if ((i < cut) !== (q < cut)) continue; a += raw[q] * k[j + R]; ws += k[j + R]; }
    P[i] = a / ws;
  }
}
export const playAt = (S: number) => { const f = clamp(S / DT, 0, N - 1), i = Math.floor(f), j = Math.min(N - 1, i + 1); return lerp(P[i], P[j], f - i); };
export const playRate = (S: number) => (playAt(S + 0.02) - playAt(S - 0.02)) / 0.04;

export type Shot = { pos: THREE.Vector3; tgt: THREE.Vector3; fov: number; up?: THREE.Vector3 };
export type Ctx = { S: number; p: number; ball: (t: number) => { x: number; y: number; z: number }; player: (id: string, t: number) => { x: number; y: number } };

const V = (x: number, y: number, h: number) => W(x, y, h);
const orbit = (cx: number, cy: number, ch: number, r: number, ang: number, h: number) => V(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, h);

// shots: [startS, endS(of full weight), fn]; blend windows between consecutive shots
type ShotDef = { at: number; blend: number; fn: (c: Ctx) => Shot };
const SHOTS: ShotDef[] = [
  { at: 0, blend: 0, fn: c => { // low hero beside the shooter, slow orbit through the freeze
    const tz = c.player('tzolis', Math.min(c.p, 9.3)), k = sstep(1.4, 3.1, c.S);
    const a = 1.75 + 0.35 * sstep(0, 3.1, c.S) + 0.03 * c.S;
    return { pos: orbit(tz.x, tz.y, 0, 4.6 - 0.4 * k, a, 1.4 + 0.3 * k), tgt: V(lerp(tz.x + 3.2, tz.x + 1.4, k), lerp(tz.y - 5.5, tz.y - 2.5, k), 1.15), fov: 46 };
  } },
  { at: 4.2, blend: 2.2, fn: c => { // high behind the free kick, looking up the pitch
    const d = sstep(4.2, 11.5, c.S);
    return { pos: V(26 + 4 * d, 0.5 + 2 * d, 7 + 1.5 * d), tgt: V(39 + 3 * d, 14 + 3 * d, 0.6), fov: 44 };
  } },
  { at: 12.0, blend: 2.4, fn: c => { // crane up the pitch to the high line: the centre-backs are up
    const d = sstep(12, 15.8, c.S);
    return { pos: V(57 + 6 * d, 30 + 3 * d, 19 + 3 * d), tgt: V(83 + 1 * d, 43, 0), fov: 44 };
  } },
  { at: 16.2, blend: 1.6, fn: c => { // top-down on the back line, attack up the screen
    const d = sstep(16.2, 21, c.S);
    return { pos: V(86 + 0.5 * d, 21, 128 - 5 * d), tgt: V(86.5 + 0.5 * d, 28, 0), fov: 40, up: new THREE.Vector3(0, 0, -1) };
  } },
  { at: 21.2, blend: 1.4, fn: c => { // behind Rice: the midfield pulled in, then time
    const d = sstep(21.2, 25.3, c.S); const r = c.player('rice', c.p);
    return { pos: V(r.x - 15 + 3 * d, r.y - 12 + 2 * d, 13 - 2 * d), tgt: V(r.x + 13 - 6 * d, r.y + 7 - 1 * d, 0.5), fov: 42 };
  } },
  { at: 25.6, blend: 1.1, fn: c => { // ride the diagonal
    const b = c.ball(c.p), t = clamp((c.p - 4.4) / 2.0);
    const dir = new THREE.Vector2(41, 36).normalize();
    return { pos: V(b.x - dir.x * (16 - 4 * t), b.y - dir.y * (16 - 4 * t) - 3, 9 + b.z * 0.4), tgt: V(lerp(b.x, 87, 0.3 + 0.5 * t), lerp(b.y, 61, 0.3 + 0.5 * t), b.z * 0.4), fov: 42 };
  } },
  { at: 28.2, blend: 1.4, fn: c => { // in the game: behind Tzolis from the touchline
    const d = sstep(28.2, 31, c.S);
    return { pos: V(79 + 2 * d, 68 - 1 * d, 5.5 + 1.5 * d), tgt: V(90.5, 53.5, 0.8), fov: 44 };
  } },
  { at: 31.4, blend: 1.0, fn: c => { // freeze: lift over Mainoo to show what he sees
    const d = sstep(31.4, 34, c.S);
    return { pos: V(82 + 1 * d, 63 + 1 * d, 21 + 2 * d), tgt: V(90.5, 53.5, 0), fov: 42 };
  } },
  { at: 34.2, blend: 1.2, fn: c => { // resume, follow the header back into his path
    const b = c.ball(c.p), t = c.player('tzolis', c.p);
    return { pos: V(lerp(84, 89, sstep(34, 36.4, c.S)), 63.5, 6.5), tgt: V(lerp(t.x, b.x, 0.5), lerp(t.y, b.y, 0.5) - 1, 0.9), fov: 42 };
  } },
  { at: 36.5, blend: 0.6, fn: c => { // slow-motion hero: low, beside the shooter, pan with the ball into the net
    const b = c.ball(c.p), k = sstep(37.6, 38.6, c.S);
    return { pos: V(91.8 + 1.0 * sstep(36.5, 38.6, c.S), 51.8, 0.95 + 0.25 * k), tgt: V(lerp(97.5, b.x, 0.25 + 0.6 * k), lerp(45, b.y, 0.25 + 0.6 * k), lerp(1.0, b.z, 0.5 * k) + 0.2), fov: 40 - 4 * k };
  } },
  { at: 39.52, blend: 0, fn: c => { // replay from behind the net
    const d = sstep(39.5, 42, c.S);
    return { pos: V(110.8, 31.5 + 1.5 * d, 2.2), tgt: V(lerp(97, 101, d), lerp(45.5, 39, d), 1.1), fov: 44 - 6 * d };
  } },
  { at: 42.2, blend: 1.8, fn: c => { // pull back: the whole move, top-down
    const d = sstep(42.2, 47.5, c.S);
    return { pos: V(64 + 2 * d, 36, 120 - 5 * d), tgt: V(72 + 1 * d, 36, 0), fov: 42, up: new THREE.Vector3(1, 0, 0) };
  } },
  { at: 47.8, blend: 2.0, fn: c => { // dive towards the spark in the net
    const d = smoother((c.S - 47.8) / 4.5);
    return { pos: V(lerp(88, 101, d), lerp(36, 33, d), lerp(40, 4, d)), tgt: V(105, 31, 1.6), fov: 42 };
  } },
];

const tmpUp = new THREE.Vector3();
export function cameraAt(c: Ctx): Shot {
  let cur = SHOTS[0].fn(c);
  for (let i = 1; i < SHOTS.length; i++) {
    const s = SHOTS[i]; if (c.S < s.at) break;
    const nx = s.fn(c), k = s.blend > 0 ? smoother((c.S - s.at) / s.blend) : 1;
    if (k >= 1) { cur = nx; continue; }
    // blend: positions along a gentle arc (lift in the middle), targets and fov linearly
    const lift = Math.sin(Math.PI * k) * Math.min(12, cur.pos.distanceTo(nx.pos) * 0.15);
    const pos = cur.pos.clone().lerp(nx.pos, k); pos.y += lift;
    const upA = cur.up ?? new THREE.Vector3(0, 1, 0), upB = nx.up ?? new THREE.Vector3(0, 1, 0);
    cur = { pos, tgt: cur.tgt.clone().lerp(nx.tgt, k), fov: lerp(cur.fov, nx.fov, k), up: tmpUp.copy(upA).lerp(upB, k).normalize().clone() };
  }
  return cur;
}

export function applyCamera(cam: THREE.PerspectiveCamera, s: Shot, S: number) {
  // a hand-held breath on every shot, never still
  const br = new THREE.Vector3(Math.sin(S * 0.7) * 0.12, Math.sin(S * 0.9 + 1) * 0.08, Math.cos(S * 0.6) * 0.12);
  cam.position.copy(s.pos).add(br);
  const f = s.tgt.clone().sub(cam.position).normalize();
  const v = Math.abs(f.y) ** 6;
  const h = s.up && s.up.y < 0.99 ? s.up.clone().setY(0).normalize() : new THREE.Vector3(f.x, 0, f.z).normalize();
  cam.up.copy(new THREE.Vector3(0, 1, 0).multiplyScalar(1 - v).add(h.multiplyScalar(v)).normalize());
  if (s.up && s.up.y < 0.99) { const k = 1 - s.up.y; cam.up.lerp(s.up.clone().setY(0).normalize(), clamp(k * 1.2)).normalize(); }
  cam.fov = s.fov; cam.lookAt(s.tgt); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}
