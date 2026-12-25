// Motion: CMU motion capture retargeted to the game_engine rig (tools/humans/mocap.mjs), blended by speed
// (idle, walk, jog, run, sprint at the track's gait phase), with timed actions (kicks, volley, header jump,
// thigh control, celebration, keeper dive), lean into acceleration and turns, and the head tracking the ball.
import * as THREE from 'three';
import { staticFile } from 'remotion';
import type { Human } from './human';
import { clamp, lerp, smooth, sstep } from './track';

type Clip = { n: number; q: number[]; root: number[]; feet: number[]; type: string; stride?: number; dur?: number; speed?: number; contact?: number };
let LIB: { bones: string[]; clips: Record<string, Clip> } | null = null;
export async function loadClips() { if (!LIB) LIB = await (await fetch(staticFile('mocap/clips.json'))).json(); }
export const clipInfo = (n: string) => LIB!.clips[n];

export { strideAt } from './track';

export type Action = { type: string; t: number; power?: number; side?: number; clip?: string; foot?: 'left' | 'right' };
export type AnimIn = {
  t: number; speed: number; phase: number; lean: number; turn: number; actions: Action[];
  lookYaw: number; lookPitch: number; idle: 'idle' | 'ready'; seed: number;
};

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _e = new THREE.Euler();
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

// pose buffers: one local quaternion per driven bone + a root offset
type Pose = { q: THREE.Quaternion[]; root: THREE.Vector3 };
const newPose = (): Pose => ({ q: LIB!.bones.map(() => new THREE.Quaternion()), root: new THREE.Vector3() });
function sample(c: Clip, f: number, out: Pose, loop: boolean) {
  const n = c.n, nb = LIB!.bones.length;
  let fi: number;
  if (loop) { const span = c.type === 'cycle' ? n - 1 : n; fi = ((f % span) + span) % span; } else fi = clamp(f, 0, n - 1);
  const i0 = Math.floor(fi), i1 = loop ? (i0 + 1) % (c.type === 'cycle' ? n - 1 : n) : Math.min(n - 1, i0 + 1), u = fi - i0;
  for (let b = 0; b < nb; b++) {
    const o0 = (i0 * nb + b) * 4, o1 = (i1 * nb + b) * 4;
    out.q[b].set(c.q[o0], c.q[o0 + 1], c.q[o0 + 2], c.q[o0 + 3]);
    _q.set(c.q[o1], c.q[o1 + 1], c.q[o1 + 2], c.q[o1 + 3]);
    out.q[b].slerp(_q, u);
  }
  out.root.set(lerp(c.root[i0 * 3], c.root[i1 * 3], u), lerp(c.root[i0 * 3 + 1], c.root[i1 * 3 + 1], u), lerp(c.root[i0 * 3 + 2], c.root[i1 * 3 + 2], u));
}
function blendInto(acc: Pose, p: Pose, w: number, first: boolean) {
  for (let b = 0; b < acc.q.length; b++) {
    if (first) { acc.q[b].copy(p.q[b]); continue; }
    acc.q[b].slerp(p.q[b], w);
  }
  if (first) acc.root.copy(p.root); else acc.root.lerp(p.root, w);
}

const A = { idle: null as Pose | null, a: null as Pose | null, b: null as Pose | null, act: null as Pose | null, out: null as Pose | null };
const LOCO: [string, number][] = [['walk', 1.4], ['jog', 2.9], ['run', 3.7], ['sprint', 4.6]];
const restHip = (h: Human) => h.rest[h.byName.pelvis ? h.bones.indexOf(h.byName.pelvis) : 1].y + h.ground;

// world-space direction override for one bone (in the body frame), blended by w
function aimBone(h: Human, W: THREE.Quaternion[], name: string, dir: THREE.Vector3, w: number) {
  if (w <= 0) return;
  const i = h.bones.indexOf(h.byName[name]), p = h.parent[i];
  const cur = _v.copy(h.restDir[i]).applyQuaternion(W[i]).normalize();
  _q.setFromUnitVectors(cur, dir.clone().normalize());
  _q2.identity().slerp(_q, w);
  W[i].premultiply(_q2);
  h.bones[i].quaternion.copy(p >= 0 ? W[p].clone().invert().multiply(W[i]) : W[i]);
}
// add a rotation (axis in the body frame) to a bone, keeping children following
function turnBone(h: Human, W: THREE.Quaternion[], name: string, axis: THREE.Vector3, ang: number) {
  if (!ang) return;
  const i = h.bones.indexOf(h.byName[name]), p = h.parent[i];
  W[i].premultiply(_q.setFromAxisAngle(axis, ang));
  h.bones[i].quaternion.copy(p >= 0 ? W[p].clone().invert().multiply(W[i]) : W[i]);
}

function positions(h: Human, W: THREE.Quaternion[]) {
  const P: THREE.Vector3[] = [];
  h.bones.forEach((bo, i) => { const p = h.parent[i]; P.push(p < 0 ? bo.position.clone() : P[p].clone().add(bo.position.clone().applyQuaternion(W[p]))); });
  return P;
}
// football arms: two-bone IK keeps the hands out by the hips and swinging front to back, with the mocap's timing
function armIK(h: Human, W: THREE.Quaternion[], refresh: () => void, w: number) {
  if (w <= 0) return;
  for (const sd of ['l', 'r'] as const) {
    const sgn = sd === 'l' ? 1 : -1, iU = h.bones.indexOf(h.byName['upperarm_' + sd]), iF = h.bones.indexOf(h.byName['lowerarm_' + sd]), iH = h.bones.indexOf(h.byName['hand_' + sd]);
    const P = positions(h, W), S = P[iU], Hm = P[iH], pel = P[h.bones.indexOf(h.byName.pelvis)];
    const l1 = h.rest[iF].distanceTo(h.rest[iU]), l2 = h.rest[iH].distanceTo(h.rest[iF]);
    const T = Hm.clone();
    T.x = pel.x + sgn * Math.max(sgn * (Hm.x - pel.x), 0.22);
    T.y = clamp(T.y, pel.y + 0.02, pel.y + 0.26);
    T.z = pel.z + clamp(Hm.z - pel.z, -0.3, 0.34);
    const d = T.clone().sub(S); const dist = clamp(d.length(), 0.05, (l1 + l2) * 0.985); d.normalize(); T.copy(S).addScaledVector(d, dist);
    const a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const pole = new THREE.Vector3(sgn * 0.35, -0.2, -1).normalize(); pole.addScaledVector(d, -pole.dot(d)).normalize();
    const E = S.clone().addScaledVector(d, a).addScaledVector(pole, hh);
    aimBone(h, W, 'upperarm_' + sd, E.clone().sub(S), w); refresh();
    const P2 = positions(h, W);
    aimBone(h, W, 'lowerarm_' + sd, T.clone().sub(P2[iF]), w); refresh();
    const fd = new THREE.Vector3().copy(h.restDir[iF]).applyQuaternion(W[iF]);
    aimBone(h, W, 'hand_' + sd, fd.add(new THREE.Vector3(-sgn * 0.15, -0.1, 0)), w * 0.85); refresh();
  }
}

export function animate(h: Human, s: AnimIn) {
  const L = LIB!; A.idle ||= newPose(); A.a ||= newPose(); A.b ||= newPose(); A.act ||= newPose(); A.out ||= newPose();
  const out = A.out;
  // ---- locomotion by speed
  const v = s.speed, idleW = 1 - sstep(0.35, 1.1, v);
  const idleClip = L.clips[s.idle];
  sample(idleClip, (s.t * 30 + s.seed * 47) , A.idle, true);
  // the two loco clips around v
  let ia = 0; while (ia < LOCO.length - 1 && v > LOCO[ia + 1][1]) ia++;
  const ib = Math.min(LOCO.length - 1, ia + 1), ca = L.clips[LOCO[ia][0]], cb = L.clips[LOCO[ib][0]];
  const u = ia === ib ? 0 : smooth(clamp((v - LOCO[ia][1]) / (LOCO[ib][1] - LOCO[ia][1])));
  const ph = ((s.phase % 1) + 1) % 1;
  sample(ca, ph * (ca.n - 1), A.a, true); sample(cb, ph * (cb.n - 1), A.b, true);
  blendInto(out, A.a, 0, true); blendInto(out, A.b, u, false);
  // root: forward travel removed in the bake; keep bob (relative to the clip's mean) and sway
  const bobA = out.root.y;
  blendInto(out, A.idle, idleW, false);
  let rootY = lerp(bobA, A.idle.root.y, idleW);

  // ---- actions
  let actW = 0, kickPose = false;
  for (const a of s.actions) {
    const dt = s.t - a.t;
    if (a.type === 'kick' || a.type === 'volley') {
      const name = a.clip ?? (['kick3', 'kick5', 'kick6', 'kick2', 'kick11'][Math.abs(Math.round(s.seed * 7 + a.t * 3)) % 5]);
      const c = L.clips[name]; if (!c) continue;
      const w = sstep(-0.55, -0.25, dt) * (1 - sstep(0.35, 0.75, dt));
      if (w <= 0) continue;
      sample(c, c.contact! + dt * 30, A.act, false);
      blendInto(out, A.act, w, false); rootY = lerp(rootY, A.act.root.y, w); actW = Math.max(actW, w); kickPose = true;
    } else if (a.type === 'header') {
      const c = L.clips.jump; if (!c) continue;
      // apex of the jump on the header
      let apex = 0; for (let i = 1; i < c.n; i++) if (c.root[i * 3 + 1] > c.root[apex * 3 + 1]) apex = i;
      const w = sstep(-0.6, -0.35, dt) * (1 - sstep(0.4, 0.8, dt));
      if (w <= 0) continue;
      sample(c, apex + dt * 30, A.act, false);
      blendInto(out, A.act, w, false); rootY = lerp(rootY, A.act.root.y, w); actW = Math.max(actW, w);
    }
  }

  // ---- write locals
  for (const [b, q] of h.fingers) h.bones[b].quaternion.copy(q);
  const nb = L.bones.length;
  for (let b = 0; b < nb; b++) { const bo = h.byName[L.bones[b]]; if (!bo) continue; bo.quaternion.copy(out.q[b]); if (L.bones[b].startsWith('hand_')) bo.quaternion.slerp(new THREE.Quaternion(), 0.65); }
  const pelvis = h.byName.pelvis, pi = h.bones.indexOf(pelvis);
  pelvis.position.copy(h.rest[pi]).sub(h.rest[h.parent[pi]]);
  pelvis.position.y += rootY - restHip(h);
  pelvis.position.x += out.root.x * (1 - actW * 0.5);

  // world rotations (body frame) for the procedural layers
  const W = h.bones.map(() => new THREE.Quaternion());
  h.bones.forEach((bo, i) => { const p = h.parent[i]; W[i].copy(p >= 0 ? W[p] : new THREE.Quaternion()).multiply(bo.quaternion); });

  // lean into acceleration, roll into turns
  turnBone(h, W, 'pelvis', X, s.lean * 0.8);
  turnBone(h, W, 'pelvis', Z, -s.turn * 0.6);
  // recompute children after pelvis edits
  const refresh = () => h.bones.forEach((bo, i) => { const p = h.parent[i]; if (p >= 0) W[i].copy(W[p]).multiply(bo.quaternion); });
  refresh();

  let ikW = 1 - actW;
  for (const a of s.actions) { const dt = s.t - a.t; if (a.type === 'celebrate') ikW *= 1 - sstep(-0.1, 0.3, dt); if (a.type === 'dive') ikW *= 1 - sstep(-0.6, -0.2, dt) * (1 - sstep(1.6, 2.2, dt)); }
  armIK(h, W, refresh, ikW);

  for (const a of s.actions) {
    const dt = s.t - a.t;
    if (a.type === 'thigh') { // cushion the ball on the left thigh
      const w = sstep(-0.42, -0.12, dt) * (1 - sstep(0.12, 0.42, dt));
      if (w > 0) { turnBone(h, W, 'thigh_l', X, -1.25 * w); refresh(); turnBone(h, W, 'calf_l', X, 1.35 * w); refresh(); turnBone(h, W, 'spine_02', X, 0.12 * w); refresh(); }
    } else if (a.type === 'header') { // neck snap through the ball
      const w = sstep(-0.18, 0.0, dt) * (1 - sstep(0.05, 0.35, dt)), k = Math.sin(clamp((dt + 0.18) / 0.4) * Math.PI);
      if (w > 0) { turnBone(h, W, 'spine_03', X, (-0.25 + 0.5 * k) * w); refresh(); turnBone(h, W, 'neck_01', X, (-0.35 + 0.7 * k) * w); refresh(); }
    } else if (a.type === 'volley') { // lean back and open the hips into the strike
      const w = sstep(-0.35, -0.1, dt) * (1 - sstep(0.2, 0.55, dt));
      if (w > 0) { turnBone(h, W, 'spine_01', X, -0.18 * w); turnBone(h, W, 'pelvis', Z, 0.22 * w); refresh(); }
    } else if (a.type === 'celebrate') { // arms out, chest up, away to the corner
      const w = sstep(0.0, 0.45, dt);
      if (w > 0) {
        aimBone(h, W, 'upperarm_l', new THREE.Vector3(1, 0.22, -0.28), w); refresh();
        aimBone(h, W, 'upperarm_r', new THREE.Vector3(-1, 0.22, -0.28), w); refresh();
        aimBone(h, W, 'lowerarm_l', new THREE.Vector3(1, 0.32, -0.1), w); refresh();
        aimBone(h, W, 'lowerarm_r', new THREE.Vector3(-1, 0.32, -0.1), w); refresh();
        turnBone(h, W, 'spine_03', X, -0.22 * w); turnBone(h, W, 'neck_01', X, -0.3 * w); refresh();
      }
    } else if (a.type === 'dive') {
      const sd = a.side ?? 1, e = smooth(clamp((dt + 0.12) / 0.5)), set = sstep(-0.5, -0.15, dt) * (1 - sstep(1.6, 2.2, dt));
      if (set > 0) {
        // set position: crouch, then spring sideways; whole body rolls towards the dive side
        const crouch = set * (1 - e) * 0.25;
        pelvis.position.y -= crouch; pelvis.position.x += sd * 2.3 * e; pelvis.position.y += Math.sin(Math.PI * Math.min(1, e * 1.1)) * 0.55 - e * 0.55;
        turnBone(h, W, 'pelvis', Z, -sd * 1.35 * e); refresh();
        turnBone(h, W, 'thigh_l', X, -0.5 * crouch * 4); turnBone(h, W, 'thigh_r', X, -0.5 * crouch * 4); refresh();
        turnBone(h, W, 'calf_l', X, 0.9 * crouch * 4); turnBone(h, W, 'calf_r', X, 0.9 * crouch * 4); refresh();
        const reach = new THREE.Vector3(sd * 0.85, 1.0, 0.25);
        aimBone(h, W, 'upperarm_l', reach, e * set); refresh(); aimBone(h, W, 'upperarm_r', reach, e * set); refresh();
        aimBone(h, W, 'lowerarm_l', reach, e * set); refresh(); aimBone(h, W, 'lowerarm_r', reach, e * set); refresh();
        aimBone(h, W, 'thigh_' + (sd > 0 ? 'r' : 'l'), new THREE.Vector3(-sd * 0.5, -1, -0.1), e * set * 0.7); refresh();
      }
    }
  }
  // head follows the ball
  if (!kickPose || true) {
    const yaw = clamp(s.lookYaw, -1.1, 1.1) * (1 - actW * 0.6), pitch = clamp(s.lookPitch, -0.45, 0.35);
    turnBone(h, W, 'neck_01', Y, yaw * 0.45); refresh(); turnBone(h, W, 'head', Y, yaw * 0.55); refresh();
    turnBone(h, W, 'head', X, pitch * 0.6); refresh();
  }
  // ground contact: never through the grass; standing feet planted (dive excluded, it owns the body)
  const diving = s.actions.some(a => a.type === 'dive' && s.t - a.t > -0.6 && s.t - a.t < 2.2);
  if (!diving) {
    const P = positions(h, W), gl = -h.ground;
    let pen = Infinity;
    for (const n of ['foot_l', 'foot_r', 'ball_l', 'ball_r']) {
      const i = h.bones.indexOf(h.byName[n]);
      pen = Math.min(pen, P[i].y - gl - (h.rest[i].y - gl));
    }
    let dy = pen < 0 ? -pen : 0;
    if (pen > 0) dy = -pen * (1 - sstep(0.4, 1.2, s.speed)) * (1 - actW);
    pelvis.position.y += dy;
  }
}
