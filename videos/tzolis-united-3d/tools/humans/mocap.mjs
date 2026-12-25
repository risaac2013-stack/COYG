// Retarget CMU motion capture (BVH, 2010 MotionBuilder-friendly release) onto the mpfb2 game_engine rig.
// Usage: node tools/humans/mocap.mjs <bvh dir> <humans dir> <out clips.json>
// Each target bone takes the mocap joint's rotation since its T-pose, applied after a swing that lines the
// target's rest direction up with the mocap T-pose direction (A-pose vs T-pose). Clips are resampled to 30 fps,
// turned so the actor faces +z, and locomotion clips are cut to one gait cycle that starts on a left contact.
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';

const [BVH, HUM, OUT] = process.argv.slice(2);
const common = JSON.parse(fs.readFileSync(path.join(HUM, 'common.json'), 'utf8'));
const ref = JSON.parse(fs.readFileSync(path.join(HUM, 'tzolis.json'), 'utf8'));
const BN = common.bones.map(b => b.name), bi = n => BN.indexOf(n);
const head = n => new THREE.Vector3().fromArray(ref.heads, bi(n) * 3);

// target bone <- [mocap joint, mocap child for its direction], target direction from head to head
const MAP = {
  pelvis: ['Hips', 'LowerBack', 'spine_01'], spine_01: ['LowerBack', 'Spine', 'spine_02'], spine_02: ['Spine', 'Spine1', 'spine_03'],
  spine_03: ['Spine1', 'Neck', 'neck_01'], neck_01: ['Neck', 'Head', 'head'], head: ['Head', '@end', '@up'],
};
for (const [s, S] of [['l', 'Left'], ['r', 'Right']]) Object.assign(MAP, {
  [`clavicle_${s}`]: [`${S}Shoulder`, `${S}Arm`, `upperarm_${s}`], [`upperarm_${s}`]: [`${S}Arm`, `${S}ForeArm`, `lowerarm_${s}`],
  [`lowerarm_${s}`]: [`${S}ForeArm`, `${S}Hand`, `hand_${s}`], [`hand_${s}`]: [`${S}Hand`, `${S}FingerBase`, `middle_01_${s}`],
  [`thigh_${s}`]: [`${S}UpLeg`, `${S}Leg`, `calf_${s}`], [`calf_${s}`]: [`${S}Leg`, `${S}Foot`, `foot_${s}`],
  [`foot_${s}`]: [`${S}Foot`, `${S}ToeBase`, `ball_${s}`], [`ball_${s}`]: [`${S}ToeBase`, '@end', '@fwd'],
});
const DRIVEN = Object.keys(MAP).sort((a, b) => bi(a) - bi(b));
const parentOf = n => common.bones[bi(n)].parent;

// ---------------------------------------------------------------- BVH
function parseBvh(text) {
  const tok = text.split(/\s+/).filter(Boolean), joints = [], stack = [];
  let i = 0, ch = 0, last = null;
  while (tok[i] !== 'MOTION') {
    const t = tok[i];
    if (t === 'ROOT' || t === 'JOINT') { last = { name: tok[i + 1], parent: stack.length ? stack[stack.length - 1] : -1, offset: null, ch: [], co: 0, end: null }; joints.push(last); i += 2; continue; }
    if (t === 'End') { last = { endOf: stack[stack.length - 1] }; i += 2; continue; }
    if (t === '{') { if (last && !last.endOf) stack.push(joints.indexOf(last)); else stack.push(-2); i++; continue; }
    if (t === '}') { stack.pop(); i++; continue; }
    if (t === 'OFFSET') {
      const v = new THREE.Vector3(+tok[i + 1], +tok[i + 2], +tok[i + 3]);
      if (last.endOf !== undefined) joints[last.endOf].end = v; else last.offset = v;
      i += 4; continue;
    }
    if (t === 'CHANNELS') { const n = +tok[i + 1]; last.ch = tok.slice(i + 2, i + 2 + n); last.co = ch; ch += n; i += 2 + n; continue; }
    i++;
  }
  // stack entries for End Site braces are -2, real joints push their index: fix parents that pointed at -2
  const nf = +tok[tok.indexOf('Frames:', i) + 1], ti = tok.indexOf('Time:', i), ft = +tok[ti + 1];
  const data = new Float32Array(nf * ch); for (let k = 0; k < nf * ch; k++) data[k] = +tok[ti + 2 + k];
  return { joints, nf, ft, ch, data };
}
const AX = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1) };
function fk(b, f) { // world rotations and positions of every joint at frame f
  const R = [], Pn = [], q = new THREE.Quaternion();
  b.joints.forEach((j, k) => {
    const lq = new THREE.Quaternion(); let pos = j.offset.clone();
    for (let c = 0; c < j.ch.length; c++) {
      const name = j.ch[c], v = b.data[f * b.ch + j.co + c];
      if (name.endsWith('rotation')) lq.multiply(q.setFromAxisAngle(AX[name[0]], v * Math.PI / 180));
      else if (name === 'Xposition') pos.x = v; else if (name === 'Yposition') pos.y = v; else if (name === 'Zposition') pos.z = v;
    }
    if (j.parent < 0) { R.push(lq); Pn.push(pos); }
    else { R.push(R[j.parent].clone().multiply(lq)); Pn.push(Pn[j.parent].clone().add(pos.applyQuaternion(R[j.parent]))); }
  });
  return { R, P: Pn };
}

// ---------------------------------------------------------------- retarget one BVH into per-frame local quats + root
function retarget(file, opt = {}) {
  const b = parseBvh(fs.readFileSync(path.join(BVH, file), 'utf8'));
  const J = n => { const k = b.joints.findIndex(j => j.name === n); if (k < 0) throw new Error(file + ': no joint ' + n); return k; };
  const t0 = fk(b, 0);
  const dirM = (k, child) => {
    if (child === '@end') return b.joints[k].end.clone().applyQuaternion(t0.R[k]).normalize();
    return t0.P[J(child)].clone().sub(t0.P[k]).normalize();
  };
  const A = {}, inv0 = {};
  for (const n of DRIVEN) {
    const [mj, mc, tc] = MAP[n], k = J(mj);
    let dT;
    if (tc === '@up') dT = new THREE.Vector3(0, 1, 0);
    else if (tc === '@fwd') dT = new THREE.Vector3(0, 0, 1);
    else dT = head(tc).sub(head(n)).normalize();
    A[n] = new THREE.Quaternion().setFromUnitVectors(dT, dirM(k, mc));
    inv0[n] = t0.R[k].clone().invert();
  }
  // scale: leg length
  const legM = t0.P[J('LeftLeg')].distanceTo(t0.P[J('LeftUpLeg')]) + t0.P[J('LeftFoot')].distanceTo(t0.P[J('LeftLeg')]);
  const legT = head('calf_l').distanceTo(head('thigh_l')) + head('foot_l').distanceTo(head('calf_l'));
  const s = legT / legM;
  const step = 1 / 30 / b.ft, frames = [];
  const fA = opt.from ?? 1, fB = Math.min(b.nf - 1, opt.to ?? b.nf - 1);
  for (let f = fA; f <= fB + 1e-6; f += step) {
    const f0 = Math.floor(f), f1 = Math.min(fB, f0 + 1), u = f - f0;
    const a = fk(b, f0), c = fk(b, f1);
    const W = {};
    for (const n of DRIVEN) { const k = J(MAP[n][0]); W[n] = a.R[k].clone().slerp(c.R[k], u).multiply(inv0[n]).multiply(A[n]); }
    const hipsK = J('Hips'), hp = a.P[hipsK].clone().lerp(c.P[hipsK], u).multiplyScalar(s);
    // contact detection helpers (world, metres)
    const foot = side => a.P[J(side + 'ToeBase')].clone().lerp(c.P[J(side + 'ToeBase')], u).multiplyScalar(s);
    frames.push({ W, hp, lt: foot('Left'), rt: foot('Right'), hipsR: a.R[hipsK].clone().slerp(c.R[hipsK], u).multiply(inv0.pelvis) });
  }
  return { frames, s, file };
}
const yawOf = q => { const v = new THREE.Vector3(0, 0, 1).applyQuaternion(q); return Math.atan2(v.x, v.z); };
function toClip(r, { heading, origin } = {}) {
  // turn the whole clip so the actor faces +z, put the root at the origin (x/z) at frame `origin`
  const h = heading ?? yawOf(r.frames[0].hipsR), Ry = new THREE.Quaternion().setFromAxisAngle(AX.Y, -h);
  const o = r.frames[origin ?? 0].hp.clone();
  const q = [], root = [], feet = [];
  for (const fr of r.frames) {
    const W = {}; for (const n of DRIVEN) W[n] = Ry.clone().multiply(fr.W[n]);
    for (const n of DRIVEN) {
      const p = parentOf(n), L = (MAP[p] ? W[p].clone().invert() : new THREE.Quaternion()).multiply(W[n]);
      q.push(...L.toArray().map(v => +v.toFixed(4)));
    }
    const rp = fr.hp.clone().sub(o).applyQuaternion(Ry); rp.y = fr.hp.y;
    root.push(+rp.x.toFixed(4), +rp.y.toFixed(4), +rp.z.toFixed(4));
    const lt = fr.lt.clone().sub(o).applyQuaternion(Ry), rt = fr.rt.clone().sub(o).applyQuaternion(Ry);
    feet.push(+lt.y.toFixed(3), +rt.y.toFixed(3), +lt.z.toFixed(3), +rt.z.toFixed(3));
  }
  return { n: r.frames.length, q, root, feet };
}
// one gait cycle starting at a left contact (lowest left toe while it moves least), with the heading of travel
function cycle(r, opt = {}) {
  const F = r.frames, N = F.length;
  // the left foot's lead over the right along the travel direction peaks once per gait cycle (left contact)
  const dir = F[N - 1].hp.clone().sub(F[0].hp); dir.y = 0; dir.normalize();
  const sig = F.map(fr => fr.lt.clone().sub(fr.rt).dot(dir)), contacts = [];
  for (let i = 2; i < N - 2; i++) if (sig[i] >= Math.max(...sig.slice(i - 6 < 0 ? 0 : i - 6, i + 7)) && sig[i] > 0.1 && (!contacts.length || i - contacts[contacts.length - 1] > 9)) contacts.push(i);
  const k = opt.pick ?? Math.max(0, Math.min(1, contacts.length - 2));
  const a = contacts[k], c = contacts[k + 1];
  if (c === undefined) throw new Error(r.file + ': no full cycle, contacts ' + contacts);
  const d = F[c].hp.clone().sub(F[a].hp); d.y = 0;
  const heading = Math.atan2(d.x, d.z);
  const sub = { frames: F.slice(a, c + 1), file: r.file };
  const clip = toClip(sub, { heading, origin: 0 });
  clip.stride = d.length(); clip.dur = (c - a) / 30; clip.speed = clip.stride / clip.dur;
  // remove the root's forward travel (the engine moves the player) and keep bob and sway
  const n = clip.n;
  for (let i = 0; i < n; i++) { clip.root[i * 3 + 2] = +(clip.root[i * 3 + 2] - clip.stride * i / (n - 1)).toFixed(4); clip.root[i * 3] = +(clip.root[i * 3] - (clip.root[(n - 1) * 3]) * i / (n - 1)).toFixed(4); }
  return clip;
}

const clips = {};
const want = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'clips.config.json'), 'utf8'));
for (const [name, c] of Object.entries(want)) {
  const r = retarget(c.file, c);
  let clip;
  if (c.type === 'cycle') clip = cycle(r, c);
  else {
    let heading = c.heading;
    if (c.faceAt !== undefined) heading = yawOf(r.frames[Math.min(r.frames.length - 1, c.faceAt)].hipsR);
    clip = toClip(r, { heading, origin: c.originAt ?? 0 });
    // contact: frame of the fastest kicking toe
    if (c.contact === 'auto') {
      const side = c.foot === 'left' ? 'lt' : 'rt'; let best = 0, bi2 = 0;
      for (let i = 1; i < r.frames.length; i++) { const v = r.frames[i][side].distanceTo(r.frames[i - 1][side]); if (v > best) { best = v; bi2 = i; } }
      clip.contact = bi2; clip.peak = +(best * 30).toFixed(2);
    } else if (c.contact !== undefined) clip.contact = c.contact;
  }
  clip.type = c.type; clips[name] = clip;
  console.log(name, c.file, 'frames', clip.n, clip.speed ? `speed ${clip.speed.toFixed(2)} m/s stride ${clip.stride.toFixed(2)} dur ${clip.dur.toFixed(2)}` : '', clip.contact !== undefined ? `contact ${clip.contact} peak ${clip.peak}` : '', 'scale', r.s.toFixed(4));
}
fs.writeFileSync(OUT, JSON.stringify({ bones: DRIVEN, clips }));
