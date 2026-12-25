// The engine: built once, then `frame(S)` poses the whole world for film second S and renders it.
import * as THREE from 'three';
import play from '../data/play.json';
import type { PlayerDef } from './character';
import { buildHuman, Human, Kit } from './human';
import { animate, Action } from './anim';
import { ballTrack, playerTrack, Track, clamp, sstep, smooth, lerp } from './track';
import { buildWorld, bulgeNet, W, C, WorldRefs } from './world';
import { Ring, Ribbon, Cone, Fuse } from './fx';
import { playAt, cameraAt, applyCamera } from './scene';

type P = PlayerDef & { keys: number[][]; actions?: Action[]; watch?: boolean; home?: number[] };
export const ball = ballTrack(play.ball as number[][]);
export const PLAYERS = play.players as P[];
export const tracks: Record<string, Track> = {};
for (const d of PLAYERS) tracks[d.id] = playerTrack(d.keys, ball, { watch: d.watch, still: d.id === 'raya' });
export const playerAt = (id: string, t: number) => tracks[id](t);
const PIDX: Record<string, number> = Object.fromEntries(PLAYERS.map((d, i) => [d.id, i * 1.37]));

// window helper: 0 -> 1 -> 0 with eased edges
export const win = (S: number, a: number, b: number, inn = 0.35, out = 0.35) => sstep(a, a + inn, S) * (1 - sstep(b - out, b, S));

type Eng = {
  r: THREE.WebGLRenderer; w: WorldRefs; cam: THREE.PerspectiveCamera; rigs: Record<string, Human>;
  rings: Record<string, Ring>; bubble: Ring; homeRing: Ring;
  ribbons: Record<string, Ribbon>; cone: Cone; fuse: Fuse; grassMat: THREE.MeshStandardMaterial; trail: Ribbon;
};
let E: Eng | null = null;

function build(): Eng {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const w = buildWorld();
  const cam = new THREE.PerspectiveCamera(42, 1080 / 1920, 0.1, 600);
  const rigs: Record<string, Human> = {};
  for (const d of PLAYERS) {
    const kit = (play.teams as Record<string, Kit>)[d.kit ?? d.team];
    const rig = buildHuman(d.id, kit, !!d.kit); rigs[d.id] = rig; w.scene.add(rig.root);
  }
  const rings: Record<string, Ring> = {};
  for (const id of ['tzolis', 'gabriel', 'cb2', 'white', 'rice', 'st', 'rw']) rings[id] = new Ring(w.scene, C.y, 0.95);
  for (const id of ['mainoo', 'mazraoui', 'maguire', 'u_cb', 'u_lwb']) rings[id] = new Ring(w.scene, C.cy, 0.95);
  const bubble = new Ring(w.scene, C.y, 2.8);
  const homeRing = new Ring(w.scene, C.chalk, 1.1);
  const ribbons: Record<string, Ribbon> = {
    gabUp: new Ribbon(w.scene, C.y, 0.5, true), cbUp: new Ribbon(w.scene, C.y, 0.5, true),
    diag: new Ribbon(w.scene, C.y, 0.38, false), run: new Ribbon(w.scene, C.y, 0.55, true), head: new Ribbon(w.scene, C.y, 0.4, false),
    home: new Ribbon(w.scene, C.chalk, 0.55, true),
    p1: new Ribbon(w.scene, C.y, 0.42, false), p2: new Ribbon(w.scene, C.y, 0.42, false), p3: new Ribbon(w.scene, C.y, 0.42, false),
  };
  for (let i = 0; i < 5; i++) ribbons['pair' + i] = new Ribbon(w.scene, C.red, 0.34, false, false);
  for (let i = 1; i <= 3; i++) ribbons['pull' + i] = new Ribbon(w.scene, C.cy, 0.5, false);
  const trail = new Ribbon(w.scene, C.y, 0.16, false, false);
  const cone = new Cone(w.scene, C.cy);
  // the fuse follows the ball from the free kick to the net
  const pts: THREE.Vector3[] = [];
  for (let t = 0; t <= play.goalAt + 0.001; t += 0.02) {
    const b = ball(t), v = W(b.x, b.y, 0.18 + b.z * 0.55);
    if (!pts.length || pts[pts.length - 1].distanceTo(v) > 0.45) pts.push(v);
  }
  const fuse = new Fuse(w.scene, pts);
  const grassMat = (w.scene.children.find(o => (o as THREE.Mesh).isMesh) as THREE.Mesh).material as THREE.MeshStandardMaterial;
  return { r, w, cam, rigs, rings, bubble, homeRing, ribbons, cone, fuse, grassMat, trail };
}

export const engine = () => (E ||= build());

const BACK5_ARS = ['rw', 'cb2', 'st', 'gabriel', 'tzolis'];
const BACK5_MUN = ['u_lwb', 'u_cb', 'maguire', 'mazraoui', 'mainoo'];

const path = (pts: [number, number][], h = 0.06) => pts.map(([x, y]) => W(x, y, h));
const curve = (a: [number, number], b: [number, number], bend: number, n = 24, h = 0.06) => {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
  const cx = mx - dy * bend, cy = my + dx * bend; const out: THREE.Vector3[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; out.push(W(u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1], h)); }
  return out;
};

export function frame(S: number, width: number, height: number) {
  const e = engine(), { w, cam, rigs } = e;
  const p = playAt(S);
  const frozen = 1 - clamp(Math.abs((playAt(S + 0.03) - playAt(S - 0.03)) / 0.06) / 0.25);
  // world: players
  for (const d of PLAYERS) {
    const s = tracks[d.id](p), rig = rigs[d.id], pos = W(s.x, s.y, 0);
    rig.root.position.copy(pos);
    rig.root.rotation.set(0, s.yaw + Math.PI / 2, 0);
    const b = ball(p), dx = b.x - s.x, dy = b.y - s.y, dist = Math.hypot(dx, dy);
    let look = Math.atan2(dy, dx) - s.yaw; while (look > Math.PI) look -= 2 * Math.PI; while (look < -Math.PI) look += 2 * Math.PI;
    animate(rig, { t: p, speed: s.speed, phase: s.ph, lean: s.lean, turn: s.turn, actions: d.actions ?? [], lookYaw: dist < 45 ? look : 0,
      lookPitch: clamp(-(b.z - 1.5) / Math.max(2, dist), -0.4, 0.3), idle: d.kit ? 'ready' : 'idle', seed: PIDX[d.id] });
  }
  // ball
  const b = ball(p); w.ball.position.copy(W(b.x, b.y, b.z)); w.ballSpin.rotation.set(b.spin, b.spin * 0.3, 0);
  // net
  const gk = clamp((p - play.goalAt) / 0.12) * Math.exp(-Math.max(0, p - play.goalAt - 0.12) * 2.2);
  bulgeNet(w, gk * (1 + 0.15 * Math.sin((p - play.goalAt) * 18)), { y: 30.9, z: 2.0 });
  // camera
  const shot = cameraAt({ S, p, ball: t => ball(t), player: (id, t) => tracks[id](t) });
  cam.aspect = width / height; applyCamera(cam, shot, S);
  // light follows the action: shadows sized to what the camera sees
  const tgt = shot.tgt, span = clamp(cam.position.distanceTo(tgt) * 0.75, 16, 70);
  w.key.position.copy(tgt).add(new THREE.Vector3(-26, 48, 30)); w.key.target.position.copy(tgt);
  const sc = w.key.shadow.camera as THREE.OrthographicCamera; sc.left = -span; sc.right = span; sc.top = span; sc.bottom = -span; sc.updateProjectionMatrix();
  w.fill.position.copy(tgt).add(new THREE.Vector3(30, 20, -30)); w.fill.target.position.copy(tgt);
  // explanation freezes: the pitch drops back so the marks lead
  const explain = Math.max(win(S, 15.9, 21.2, 0.5, 0.5), win(S, 31.3, 34.0, 0.35, 0.35), win(S, 42.0, 52, 0.6, 0.1));
  e.grassMat.color.setRGB(lerp(1, 0.6, explain), lerp(1, 0.64, explain), lerp(1, 0.62, explain));

  // ---- telestration
  const R = e.rings, rb = e.ribbons, pl = (id: string) => tracks[id](p);
  for (const id in R) R[id].set(-99, -99, 0);
  const ringOn = (id: string, k: number, op = 1) => { const s = pl(id); R[id].set(s.x, s.y, k, op, S); };
  // B2: White, then the centre-backs (and where they would normally be)
  ringOn('white', sstep(8.6, 9.1, S), win(S, 8.6, 11.2));
  const cbOn = win(S, 11.3, 16.0, 0.4, 0.5);
  ringOn('gabriel', sstep(11.4, 11.9, S), Math.max(cbOn, win(S, 28.6, 30.6), win(S, 35.0, 36.6), win(S, 42.4, 50.5, 0.4, 0.8)));
  ringOn('cb2', sstep(11.6, 12.1, S), cbOn);
  const home = (id: string) => (PLAYERS.find(d => d.id === id)!.home as [number, number]);
  {
    const g = pl('gabriel'), c2 = pl('cb2');
    rb.gabUp.set(curve(home('gabriel'), [g.x - 1.4, g.y - 0.3], -0.06), sstep(13.0, 14.6, S), win(S, 13.0, 16.0, 0.2, 0.5));
    rb.cbUp.set(curve(home('cb2'), [c2.x - 1.4, c2.y], 0.06), sstep(12.2, 13.8, S), win(S, 12.2, 16.0, 0.2, 0.5));
    e.homeRing.set(home('gabriel')[0], home('gabriel')[1], sstep(12.8, 13.2, S), win(S, 12.8, 16.0, 0.2, 0.5) * 0.8);
  }
  // B3: count them, 5 v 5
  for (let i = 0; i < 5; i++) {
    const a = BACK5_ARS[i], u = BACK5_MUN[i];
    ringOn(a, sstep(16.85 + i * 0.12, 17.25 + i * 0.12, S), win(S, 16.85, 21.3, 0.2, 0.45));
    ringOn(u, sstep(19.05 + i * 0.07, 19.45 + i * 0.07, S), win(S, 19.05, 21.3, 0.2, 0.45));
    const A = pl(a), U = pl(u);
    rb['pair' + i].set(path([[A.x, A.y], [U.x, U.y]], 0.07), sstep(19.9, 20.3, S), win(S, 19.9, 21.3, 0.15, 0.45) * (0.7 + 0.3 * Math.sin(S * 9)));
  }
  // B4: short passes, Rice's space, the diagonal
  {
    const passes: [number, number, Ribbon, number][] = [[0.0, 0.8, rb.p1, 21.0], [1.4, 2.1, rb.p2, 21.8], [2.7, 3.3, rb.p3, 22.6]];
    for (const [t0, t1, r, s0] of passes) {
      const a = ball(t0), c = ball(t1);
      r.set(path([[a.x, a.y], [c.x, c.y]], 0.07), clamp((p - t0) / (t1 - t0)), win(S, s0, 24.0, 0.2, 0.5) * 0.9);
    }
    for (let i = 1; i <= 3; i++) {
      const id = 'u_m' + i, a = tracks[id](1.3), c = tracks[id](3.5);
      rb['pull' + i].set(path([[a.x, a.y], [c.x + 0.8, c.y]], 0.07), sstep(21.9 + i * 0.12, 23.0 + i * 0.12, S), win(S, 21.9, 24.6, 0.2, 0.5));
    }
    const rc = pl('rice');
    e.bubble.set(rc.x, rc.y, sstep(23.4, 24.1, S), win(S, 23.4, 25.7, 0.3, 0.4) * 0.85, S);
    const pts: THREE.Vector3[] = [];
    for (let t = 4.4; t <= 6.4; t += 0.05) { const q = ball(t); pts.push(W(q.x, q.y, q.z)); }
    rb.diag.set(pts, clamp((p - 4.4) / 2.0 + 0.04), win(S, 25.3, 28.6, 0.1, 0.6));
  }
  // B5: the blind side
  {
    const m = pl('mainoo'), bl = ball(p), dir = Math.atan2(bl.y - m.y, bl.x - m.x);
    e.cone.set(m.x, m.y, dir, sstep(31.35, 31.9, S) * win(S, 31.35, 34.2, 0.05, 0.45), 0.48, 11);
    ringOn('mainoo', sstep(31.35, 31.7, S), win(S, 31.35, 34.2, 0.1, 0.45));
    ringOn('tzolis', sstep(31.5, 31.9, S), Math.max(win(S, 31.5, 34.2, 0.1, 0.45), win(S, 26.6, 28.4)));
    const run: [number, number][] = []; for (let t = 7.62; t <= 8.7; t += 0.06) { const q = tracks.tzolis(t); run.push([q.x, q.y]); }
    rb.run.set(path(run, 0.08), sstep(32.4, 33.5, S), win(S, 32.4, 36.0, 0.1, 0.6));
    const hp: THREE.Vector3[] = []; for (let t = 7.9; t <= 8.7; t += 0.04) { const q = ball(t); hp.push(W(q.x, q.y, q.z)); }
    rb.head.set(hp, clamp((p - 7.9) / 0.8 + 0.03), win(S, 34.6, 36.9, 0.1, 0.4));
  }
  // B6: a short trail behind the ball in flight
  {
    const tp: THREE.Vector3[] = []; for (let t = Math.max(9.15, p - 0.22); t <= p; t += 0.01) { const q = ball(t); tp.push(W(q.x, q.y, q.z)); }
    e.trail.set(tp, 1, (p > 9.17 && p < play.goalAt + 0.05 ? 1 : 0) * Math.max(win(S, 37.6, 38.9, 0.05, 0.3), win(S, 40.0, 41.6, 0.05, 0.3)) * 0.9);
  }
  // B7: Gabriel's home and the fuse
  {
    const g = tracks.gabriel(7.9);
    rb.home.set(curve(home('gabriel'), [g.x - 1.5, g.y], -0.08, 30, 0.08), sstep(43.0, 44.6, S), win(S, 43.0, 47.4, 0.2, 0.6));
    e.homeRing.set(home('gabriel')[0], home('gabriel')[1], Math.max(sstep(12.8, 13.2, S) * win(S, 12.8, 16.0, 0.2, 0.5), sstep(42.9, 43.3, S) * win(S, 42.9, 47.4, 0.2, 0.6)), 0.85, S);
    e.fuse.set(sstep(42.1, 42.9, S) * (1 - sstep(51.5, 52.3, S)), smooth(clamp((S - 42.9) / 3.7)) * 0.985 + 0.015 * sstep(46.4, 46.8, S), S);
  }
  // ball marker under the ball when it matters
  (w.ballGlow.material as THREE.MeshBasicMaterial).opacity = 0.9 * Math.max(win(S, 8.5, 11.0), win(S, 21.0, 25.4), frozen * win(S, 31.3, 34.0));
  w.ballGlow.position.copy(W(b.x, b.y, 0.03));

  e.r.setSize(width, height, false);
  e.r.render(w.scene, cam);
  return { cam, p };
}
