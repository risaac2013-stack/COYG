// A stylised, game-like 3D footballer: rounded limbs, lathe-turned shirt and shorts, kit colours, hair styles,
// a light face. Rigged as a joint hierarchy and posed every frame by hand-authored gait, kick, header, thigh,
// celebration and dive curves (no motion-capture files needed).
import * as THREE from 'three';
import { clamp, lerp, smooth, sstep } from './track';

export type Kit = { shirt: string; sleeve: string; shorts: string; socks: string; band: string; boot: string };
export type PlayerDef = { id: string; team: string; kit?: string; skin: string; hair: string; hc: string; beard?: boolean; tall?: number; label?: string };

const D = Math.PI / 180;
const G: Record<string, THREE.BufferGeometry> = {};
function geo(name: string, make: () => THREE.BufferGeometry) { return G[name] || (G[name] = make()); }
const cap = (r: number, l: number) => { const g = new THREE.CapsuleGeometry(r, l, 6, 14); g.translate(0, -l / 2 - r * 0.2, 0); return g; };

function lathe(profile: [number, number][], depth: number, seg = 28) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  g.scale(1, 1, depth); g.computeVertexNormals(); return g;
}

const matCache: Record<string, THREE.Material> = {};
function cloth(color: string) {
  const k = 'c' + color; if (matCache[k]) return matCache[k];
  return (matCache[k] = new THREE.MeshPhysicalMaterial({ color, roughness: 0.68, metalness: 0, sheen: 0.7, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffffff').lerp(new THREE.Color(color), 0.4) }));
}
function skinMat(color: string) {
  const k = 's' + color; if (matCache[k]) return matCache[k];
  return (matCache[k] = new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, metalness: 0, sheen: 0.25, sheenColor: new THREE.Color('#ffd9c0'), clearcoat: 0.08 }));
}
function plain(color: string, rough = 0.6) {
  const k = 'p' + color + rough; if (matCache[k]) return matCache[k];
  return (matCache[k] = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }));
}

export type Rig = {
  root: THREE.Group; body: THREE.Group; hips: THREE.Group; spine: THREE.Group; neck: THREE.Group; head: THREE.Group;
  sh: [THREE.Group, THREE.Group]; el: [THREE.Group, THREE.Group]; hip: [THREE.Group, THREE.Group]; kn: [THREE.Group, THREE.Group]; an: [THREE.Group, THREE.Group];
  scale: number; gk: boolean; meshes: THREE.Mesh[];
};

export function buildPlayer(def: PlayerDef, kit: Kit, gk = false): Rig {
  const s = def.tall ?? 1;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const meshes: THREE.Mesh[] = [];
  const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, pos?: [number, number, number], rot?: [number, number, number], sc?: [number, number, number]) => {
    const me = new THREE.Mesh(g, m); if (pos) me.position.set(...pos); if (rot) me.rotation.set(...rot); if (sc) me.scale.set(...sc);
    me.castShadow = true; parent.add(me); meshes.push(me); return me;
  };
  const skin = skinMat(def.skin), shirt = cloth(kit.shirt), sleeve = cloth(kit.sleeve), shorts = cloth(kit.shorts), socks = cloth(kit.socks), band = cloth(kit.band), boot = plain(kit.boot, 0.32), hair = plain(def.hc, 0.75);

  const hips = new THREE.Group(); hips.position.y = 0.94; body.add(hips);
  // shorts
  add(hips, geo('shorts', () => lathe([[0.02, 0.08], [0.152, 0.08], [0.162, 0.02], [0.168, -0.05], [0.165, -0.1], [0.0, -0.1]], 0.7)), shorts);
  const spine = new THREE.Group(); spine.position.y = 0.06; hips.add(spine);
  // shirt torso
  add(spine, geo('torso', () => lathe([[0.0, -0.02], [0.152, -0.02], [0.16, 0.06], [0.172, 0.18], [0.19, 0.31], [0.2, 0.4], [0.188, 0.46], [0.13, 0.505], [0.065, 0.52], [0.0, 0.52]], 0.64)), shirt);
  add(spine, geo('collar', () => new THREE.TorusGeometry(0.058, 0.014, 8, 20)), sleeve, [0, 0.515, 0.004], [Math.PI / 2, 0, 0], [1, 0.8, 1]);
  const neck = new THREE.Group(); neck.position.y = 0.5; spine.add(neck);
  add(neck, geo('neck', () => { const g = new THREE.CylinderGeometry(0.047, 0.052, 0.12, 14); g.translate(0, 0.05, 0); return g; }), skin);
  const head = new THREE.Group(); head.position.y = 0.12; neck.add(head);
  add(head, geo('head', () => { const g = new THREE.SphereGeometry(0.104, 24, 18); g.scale(0.9, 1.08, 1.0); g.translate(0, 0.06, 0.005); return g; }), skin);
  add(head, geo('jaw', () => { const g = new THREE.SphereGeometry(0.075, 16, 12); g.scale(1, 0.75, 1); g.translate(0, 0.0, 0.03); return g; }), skin);
  add(head, geo('nose', () => { const g = new THREE.ConeGeometry(0.016, 0.04, 8); g.rotateX(Math.PI / 2); g.translate(0, 0.05, 0.108); return g; }), skin);
  for (const sx of [-1, 1]) {
    add(head, geo('ear', () => { const g = new THREE.SphereGeometry(0.022, 10, 8); g.scale(0.6, 1, 0.9); return g; }), skin, [sx * 0.093, 0.06, -0.005]);
    add(head, geo('eye', () => new THREE.SphereGeometry(0.0115, 8, 6)), plain('#141110', 0.3), [sx * 0.034, 0.075, 0.094]);
    add(head, geo('brow', () => new THREE.BoxGeometry(0.035, 0.008, 0.012)), hair, [sx * 0.035, 0.1, 0.097], [0, 0, sx * -0.12]);
  }
  // hair
  const hs = def.hair;
  if (hs !== 'bald') {
    const cg = hs === 'curly'
      ? geo('hairCurly', () => { const g = new THREE.SphereGeometry(0.118, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5); g.scale(0.95, 1.15, 1.04); g.rotateX(-0.25); g.translate(0, 0.075, -0.008); return g; })
      : hs === 'side'
        ? geo('hairSide', () => { const g = new THREE.SphereGeometry(0.113, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.47); g.scale(0.94, 1.18, 1.05); g.rotateX(-0.32); g.translate(0, 0.07, -0.004); return g; })
        : geo('hairShort', () => { const g = new THREE.SphereGeometry(0.109, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.43); g.scale(0.93, 1.1, 1.03); g.rotateX(-0.38); g.translate(0, 0.068, -0.006); return g; });
    add(head, cg, hair);
  }
  if (def.beard) add(head, geo('beard', () => { const g = new THREE.SphereGeometry(0.081, 16, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.4); g.scale(1, 0.85, 1.05); g.translate(0, 0.025, 0.028); return g; }), hair);

  const sh: Rig['sh'] = [new THREE.Group(), new THREE.Group()], el: Rig['el'] = [new THREE.Group(), new THREE.Group()];
  const hip: Rig['hip'] = [new THREE.Group(), new THREE.Group()], kn: Rig['kn'] = [new THREE.Group(), new THREE.Group()], an: Rig['an'] = [new THREE.Group(), new THREE.Group()];
  for (let i = 0; i < 2; i++) {
    const sx = i === 0 ? -1 : 1; // 0 = right side (-x local), 1 = left side
    // arm
    sh[i].position.set(sx * 0.195, 0.44, -0.005); spine.add(sh[i]);
    add(sh[i], geo('shoulder', () => new THREE.SphereGeometry(0.06, 14, 10)), sleeve, [0, -0.01, 0]);
    add(sh[i], geo('sleeve', () => { const g = new THREE.CylinderGeometry(0.058, 0.052, 0.15, 14); g.translate(0, -0.075, 0); return g; }), sleeve);
    add(sh[i], geo('uarm', () => cap(0.046, 0.2)), skin);
    el[i].position.y = -0.285; sh[i].add(el[i]);
    add(el[i], geo('farm', () => cap(0.04, 0.19)), skin);
    add(el[i], geo('hand', () => { const g = new THREE.SphereGeometry(0.041, 12, 10); g.scale(0.8, 1.1, 0.9); return g; }), gk ? plain('#e9eef2', 0.6) : skin, [0, -0.27, 0.005]);
    // leg
    hip[i].position.set(sx * 0.093, -0.03, 0); hips.add(hip[i]);
    add(hip[i], geo('thigh', () => cap(0.082, 0.33)), skin);
    add(hip[i], geo('shortLeg', () => { const g = new THREE.CylinderGeometry(0.105, 0.112, 0.24, 16, 1, true); g.translate(0, -0.1, 0); return g; }), shorts);
    kn[i].position.y = -0.445; hip[i].add(kn[i]);
    add(kn[i], geo('knee', () => new THREE.SphereGeometry(0.068, 12, 10)), skin);
    add(kn[i], geo('shin', () => cap(0.064, 0.32)), socks, [0, -0.02, 0]);
    add(kn[i], geo('bandG', () => { const g = new THREE.CylinderGeometry(0.069, 0.069, 0.04, 14, 1, true); return g; }), band, [0, -0.08, 0]);
    an[i].position.y = -0.43; kn[i].add(an[i]);
    add(an[i], geo('boot', () => { const g = new THREE.CapsuleGeometry(0.044, 0.15, 5, 12); g.rotateX(Math.PI / 2); g.scale(1, 0.72, 1); g.translate(0, -0.035, 0.055); return g; }), boot);
  }
  body.scale.setScalar(s);
  return { root, body, hips, spine, neck, head, sh, el, hip, kn, an, scale: s, gk, meshes };
}

// periodic Catmull-Rom over [[p, value]] (p in 0..1)
function cyc(keys: [number, number][], p: number) {
  p = ((p % 1) + 1) % 1;
  const n = keys.length - 1; let i = 0; while (i < n - 1 && p > keys[i + 1][0]) i++;
  const k0 = keys[(i - 1 + n) % n], k1 = keys[i], k2 = keys[i + 1], k3 = keys[(i + 2) % n === 0 ? 1 : (i + 2) % n];
  const u = (p - k1[0]) / (k2[0] - k1[0]), u2 = u * u, u3 = u2 * u;
  return 0.5 * ((2 * k1[1]) + (-k0[1] + k2[1]) * u + (2 * k0[1] - 5 * k1[1] + 4 * k2[1] - k3[1]) * u2 + (-k0[1] + 3 * k1[1] - 3 * k2[1] + k3[1]) * u3);
}
const RUN = {
  hip: [[0, 22], [0.12, 14], [0.28, -6], [0.4, -24], [0.52, -14], [0.66, 28], [0.82, 42], [1, 22]] as [number, number][],
  knee: [[0, 18], [0.12, 38], [0.28, 22], [0.4, 24], [0.54, 85], [0.66, 110], [0.8, 64], [0.92, 22], [1, 18]] as [number, number][],
  ankle: [[0, -5], [0.15, -12], [0.4, 22], [0.56, 12], [0.8, -4], [1, -5]] as [number, number][],
};
const WALK = {
  hip: [[0, 18], [0.25, 4], [0.5, -14], [0.62, -8], [0.8, 14], [1, 18]] as [number, number][],
  knee: [[0, 4], [0.12, 14], [0.4, 6], [0.6, 38], [0.72, 58], [0.9, 10], [1, 4]] as [number, number][],
  ankle: [[0, -4], [0.1, 4], [0.5, 16], [0.65, -6], [1, -4]] as [number, number][],
};

export type Action = { type: string; t: number; power?: number; side?: number };
export type PoseIn = { speed: number; ph: number; lean: number; turn: number; t: number; actions: Action[]; lookYaw: number; lookPitch: number };

// piecewise smooth keys over u in 0..1: [[u, v]...]
function seg(keys: [number, number][], u: number) {
  if (u <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (u <= keys[i][0]) { const f = smooth((u - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])); return lerp(keys[i - 1][1], keys[i][1], f); }
  return keys[keys.length - 1][1];
}

export function pose(r: Rig, p: PoseIn) {
  const s = p.speed, wr = sstep(1.8, 3.8, s), amp = sstep(0.06, 1.1, s), sprint = clamp(s / 7.5);
  const P = p.ph / (2 * Math.PI);
  const leg = (q: number) => {
    const h = lerp(cyc(WALK.hip, q), cyc(RUN.hip, q) * (0.75 + 0.3 * sprint), wr);
    const k = lerp(cyc(WALK.knee, q), cyc(RUN.knee, q) * (0.8 + 0.25 * sprint), wr);
    const a = lerp(cyc(WALK.ankle, q), cyc(RUN.ankle, q), wr);
    return { h: lerp(r.gk ? 14 : 5, h, amp), k: lerp(r.gk ? 30 : 11, k, amp), a: lerp(-3, a, amp) };
  };
  const L = [leg(P), leg(P + 0.5)];
  let hipA = [L[0].h, L[1].h], kneeA = [L[0].k, L[1].k], ankA = [L[0].a, L[1].a];
  let abd = [r.gk ? 9 : 4, r.gk ? 9 : 4];
  let shF = [lerp(L[1].h * 0.55, L[1].h * 0.95, wr) * amp, lerp(L[0].h * 0.55, L[0].h * 0.95, wr) * amp];
  let shAbd = [r.gk ? 22 : 8 + 6 * wr, r.gk ? 22 : 8 + 6 * wr];
  let elF = [lerp(r.gk ? 55 : 18, 82, wr * amp) + 8 * Math.sin(p.ph) * wr, lerp(r.gk ? 55 : 18, 82, wr * amp) - 8 * Math.sin(p.ph) * wr];
  if (r.gk && s < 1) { shF = [28, 28]; }
  const bob = wr * amp * -0.035 * Math.cos(4 * Math.PI * (P - 0.12)) + (1 - wr) * amp * 0.02 * Math.cos(4 * Math.PI * (P - 0.25));
  const idle = 1 - amp, breathe = Math.sin(p.t * 1.9 + r.scale * 40) * 0.006 * idle;
  let lean = (r.gk ? 0.16 * idle : 0.04) + 0.12 * wr * amp * (0.6 + 0.6 * sprint) + p.lean;
  let pelvisYaw = 0.1 * Math.sin(p.ph) * wr * amp, roll = -p.turn * 0.6 * amp;
  let jump = 0, side = 0, rootRoll = 0, headNod = 0, armsUp = 0;

  for (const a of p.actions) {
    const dtc = p.t - a.t;
    if (a.type === 'kick' || a.type === 'volley') {
      const u = (dtc + 0.36) / 0.66; if (u < 0 || u > 1) continue;
      const w = sstep(0, 0.14, u) * (1 - sstep(0.82, 1, u)), pwr = a.power ?? 0.6;
      const kh = seg([[0, 0], [0.22, -22], [0.44, -34 - 10 * pwr], [0.545, 18 + 38 * pwr], [0.72, 30 + 50 * pwr], [1, 20]], u);
      const kk = seg([[0, 20], [0.22, 60], [0.44, 100], [0.545, 14], [0.72, 22], [1, 25]], u);
      hipA[0] = lerp(hipA[0], kh, w); kneeA[0] = lerp(kneeA[0], kk, w); ankA[0] = lerp(ankA[0], 22, w);
      hipA[1] = lerp(hipA[1], 12, w); kneeA[1] = lerp(kneeA[1], 24, w); ankA[1] = lerp(ankA[1], -6, w);
      lean = lerp(lean, seg([[0, 0.05], [0.44, -0.04 - 0.1 * pwr], [0.6, 0.02], [1, 0.05]], u), w);
      shAbd = [lerp(shAbd[0], 30, w), lerp(shAbd[1], 55 + 20 * pwr, w)]; shF = [lerp(shF[0], -25, w), lerp(shF[1], 35, w)];
      if (a.type === 'volley') { abd[0] = lerp(abd[0], 26, w); roll = lerp(roll, 0.28, w); lean = lerp(lean, -0.12, w); }
    } else if (a.type === 'thigh') {
      const u = (dtc + 0.25) / 0.55; if (u < 0 || u > 1) continue;
      const w = sstep(0, 0.25, u) * (1 - sstep(0.7, 1, u));
      hipA[0] = lerp(hipA[0], 68, w); kneeA[0] = lerp(kneeA[0], 88, w); kneeA[1] = lerp(kneeA[1], 18, w); hipA[1] = lerp(hipA[1], 6, w);
      lean = lerp(lean, -0.1, w); shAbd = [lerp(shAbd[0], 45, w), lerp(shAbd[1], 45, w)]; headNod = lerp(headNod, 0.35, w);
    } else if (a.type === 'header') {
      const u = (dtc + 0.45) / 0.85; if (u < 0 || u > 1) continue;
      const w = sstep(0, 0.12, u) * (1 - sstep(0.85, 1, u)), air = sstep(0.18, 0.3, u) * (1 - sstep(0.72, 0.86, u));
      jump = Math.sin(Math.PI * clamp((u - 0.18) / 0.66)) * 0.42 * (u > 0.18 && u < 0.84 ? 1 : 0);
      kneeA = [lerp(kneeA[0], 55 * air + 35 * (1 - air), w), lerp(kneeA[1], 70 * air + 35 * (1 - air), w)];
      hipA = [lerp(hipA[0], 20, w), lerp(hipA[1], 34 * air, w)];
      lean = lerp(lean, seg([[0, 0.1], [0.4, -0.22], [0.53, 0.32], [0.75, 0.12], [1, 0.05]], u), w);
      headNod = lerp(headNod, seg([[0, 0], [0.45, -0.35], [0.53, 0.45], [0.8, 0.1], [1, 0]], u), w);
      shAbd = [lerp(shAbd[0], 75, w), lerp(shAbd[1], 75, w)]; shF = [lerp(shF[0], 40, w), lerp(shF[1], 40, w)]; elF = [lerp(elF[0], 60, w), lerp(elF[1], 60, w)];
    } else if (a.type === 'celebrate') {
      if (dtc < 0) continue; const w = sstep(0, 0.4, dtc);
      armsUp = w; lean = lerp(lean, -0.02, w); headNod = lerp(headNod, -0.25, w);
    } else if (a.type === 'dive') {
      const u = (dtc + 0.15) / 1.1; if (u < 0 || u > 1.6) continue;
      const w = sstep(0, 0.12, u), fl = clamp(u / 0.55);
      side = (a.side ?? 1) * 1.7 * smooth(fl) * w; jump = Math.sin(Math.PI * clamp(fl)) * 0.55 * w + 0.12 * w * sstep(0.5, 0.7, u);
      rootRoll = (a.side ?? 1) * -1.25 * smooth(clamp(u / 0.4)) * w;
      shF = [lerp(shF[0], 160, w), lerp(shF[1], 160, w)]; elF = [lerp(elF[0], 8, w), lerp(elF[1], 8, w)];
      hipA = [lerp(hipA[0], 8, w), lerp(hipA[1], -6, w)]; kneeA = [lerp(kneeA[0], 14, w), lerp(kneeA[1], 30, w)];
    }
  }
  if (armsUp > 0) { shAbd = [lerp(shAbd[0], 105, armsUp), lerp(shAbd[1], 105, armsUp)]; shF = [lerp(shF[0], 18, armsUp), lerp(shF[1], 18, armsUp)]; elF = [lerp(elF[0], 15, armsUp), lerp(elF[1], 15, armsUp)]; }

  // apply (character faces +Z; hip/shoulder flexion = -rotation.x, knee = +x, elbow flexion = -x, plantar = +x)
  r.body.position.set(side, jump + bob * r.scale + breathe, 0); r.body.rotation.set(0, 0, rootRoll);
  r.hips.rotation.set(0, pelvisYaw, roll * 0.5);
  r.spine.rotation.set(lean, -pelvisYaw * 1.3, -roll * 0.3);
  r.neck.rotation.set(-lean * 0.45 + headNod * 0.4, clamp(p.lookYaw, -0.9, 0.9) * 0.4, 0);
  r.head.rotation.set(headNod * 0.6 + p.lookPitch, clamp(p.lookYaw, -0.9, 0.9) * 0.6, 0);
  for (let i = 0; i < 2; i++) {
    const sx = i === 0 ? -1 : 1;
    r.hip[i].rotation.set(-hipA[i] * D, 0, sx * abd[i] * D);
    r.kn[i].rotation.set(kneeA[i] * D, 0, 0);
    r.an[i].rotation.set(ankA[i] * D, 0, 0);
    r.sh[i].rotation.set(-shF[i] * D, 0, sx * shAbd[i] * D);
    r.el[i].rotation.set(-elF[i] * D, 0, 0);
  }
}
