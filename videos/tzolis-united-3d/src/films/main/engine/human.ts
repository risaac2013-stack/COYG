// Realistic footballers: the MakeHuman / mpfb2 CC0 body baked per player (tools/humans/bake.mjs), skinned to the
// mpfb2 game_engine rig, with a football kit built as cloth shells over the body (shirt, sleeves, shorts, socks,
// boots, keeper gloves), fitted eyes, brows, lashes and hair. Posed by motion capture in anim.ts.
import * as THREE from 'three';
import { staticFile } from 'remotion';

export type Kit = { shirt: string; sleeve: string; shorts: string; socks: string; band: string; boot: string };
type Layout = [string, string, number][];
const CT: Record<string, { new (b: ArrayBuffer, o: number, n: number): ArrayLike<number> & { buffer: ArrayBuffer }; BYTES_PER_ELEMENT: number }> =
  { Float32Array, Uint32Array, Uint8Array } as never;
function unpack(buf: ArrayBuffer, layout: Layout, pad4: boolean) {
  const out: Record<string, ArrayLike<number>> = {}; let off = 0;
  for (const [k, t, n] of layout) { const C = CT[t]; out[k] = new C(buf, off, n); off += n * C.BYTES_PER_ELEMENT; if (pad4) off = (off + 3) & ~3; }
  return out;
}
type Common = { renderCount: number; bones: { name: string; parent: string }[]; proxies: Record<string, { count: number; normal: boolean }>; layout: Layout };
type PlayerFile = { look: { skin: string; tint: string; hair: string; eyebrows: string; eyelashes: string; eyes: string; hc: string }; heads: number[]; ground: number; stature: number; layout: Layout };

let COMMON: { info: Common; a: Record<string, ArrayLike<number>> } | null = null;
const FILES: Record<string, { info: PlayerFile; a: Record<string, ArrayLike<number>> }> = {};
const TEX: Record<string, THREE.Texture> = {};

export async function loadHumans(ids: string[]) {
  const get = (f: string) => fetch(staticFile('humans/' + f));
  if (!COMMON) {
    const [info, buf] = await Promise.all([get('common.json').then(r => r.json()), get('common.bin').then(r => r.arrayBuffer())]);
    COMMON = { info, a: unpack(buf, info.layout, true) };
  }
  await Promise.all(ids.map(async id => {
    if (FILES[id]) return;
    const [info, buf] = await Promise.all([get(id + '.json').then(r => r.json()), get(id + '.bin').then(r => r.arrayBuffer())]);
    FILES[id] = { info, a: unpack(buf, info.layout, false) };
  }));
  const names = new Set<string>();
  for (const id of ids) { const l = FILES[id].info.look; names.add(l.skin + '.jpg'); names.add(`eye_${l.eyes}.png`); for (const k of [l.hair, l.eyebrows, l.eyelashes]) names.add(k + '.webp'); }
  const loader = new THREE.TextureLoader();
  await Promise.all([...names].filter(n => !TEX[n]).map(async n => {
    const t = await loader.loadAsync(staticFile('humans/tex/' + n));
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; TEX[n] = t;
  }));
}

// ---------------------------------------------------------------- materials
const M: Record<string, THREE.Material> = {};
const once = <T extends THREE.Material>(k: string, make: () => T) => (M[k] ||= make()) as T;
// cloth with a fabric sheen; aKit = (field, sleeve weight, trim distance): cut where field < 0, sleeve colour where
// the arm weight passes 0.5, trim colour near the collar and cuffs
function kitMat(main: string, sleeve: string, trim: string, rough: number) {
  return once('kit' + main + sleeve + trim + rough, () => {
    const m = new THREE.MeshPhysicalMaterial({ color: main, roughness: rough, metalness: 0, sheen: 0.6, sheenRoughness: 0.5,
      sheenColor: new THREE.Color('#ffffff').lerp(new THREE.Color(main), 0.35), side: THREE.DoubleSide });
    const uA = { value: new THREE.Color(main) }, uB = { value: new THREE.Color(sleeve) }, uT = { value: new THREE.Color(trim) };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { uKitA: uA, uKitB: uB, uKitT: uT });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aKit;\nvarying vec3 vKit;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvKit = aKit;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vKit;\nuniform vec3 uKitA, uKitB, uKitT;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vKit.x < 0.0) discard;
          float aa = fwidth(vKit.y) * 0.75 + 1e-4, ab = fwidth(vKit.z) * 0.75 + 1e-4;
          vec3 kc = mix(uKitA, uKitB, smoothstep(0.5 - aa, 0.5 + aa, vKit.y));
          kc = mix(uKitT, kc, smoothstep(-ab, ab, vKit.z));
          diffuseColor.rgb = kc;`);
    };
    m.customProgramCacheKey = () => 'kit';
    return m;
  });
}
const bootMat = (color: string) => once('boot' + color, () => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.3, side: THREE.DoubleSide }));
function skinMat(tex: string, tint: string) {
  return once('skin' + tex + tint, () => new THREE.MeshPhysicalMaterial({
    map: TEX[tex], color: tint, roughness: 0.52, metalness: 0, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffcfb0'),
  }));
}
function cardMat(tex: string, color: string, rough = 0.8) {
  return once('card' + tex + color, () => new THREE.MeshStandardMaterial({ map: TEX[tex], color, roughness: rough, alphaTest: 0.35, side: THREE.DoubleSide, alphaToCoverage: true }));
}

// ---------------------------------------------------------------- build
export type Human = {
  root: THREE.Group; skel: THREE.Skeleton; bones: THREE.Bone[]; byName: Record<string, THREE.Bone>;
  rest: THREE.Vector3[]; restDir: THREE.Vector3[]; parent: number[]; fingers: [number, THREE.Quaternion][]; ground: number; stature: number; gk: boolean;
};
const lerpN = (a: number, b: number, t: number) => a + (b - a) * t;
const ARM = /^(upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)_/, LEG = /^(thigh|calf|foot|ball)_/, HEAD = /^(neck_01|head)$/, HAND = /^(hand|thumb|index|middle|ring|pinky)_/;

export function buildHuman(id: string, kit: Kit, gk = false): Human {
  const C = COMMON!, F = FILES[id], n = C.info.renderCount;
  const BN = C.info.bones.map(b => b.name), bix = (s: string) => BN.indexOf(s);
  const H = (s: string) => new THREE.Vector3().fromArray(F.info.heads, bix(s) * 3);
  const pos = F.a.body as Float32Array, uv = C.a.uv as Float32Array, index = C.a.index as Uint32Array;
  const si = C.a.skinIndex as Uint8Array, sw = C.a.skinWeight as Uint8Array;

  // welded vertex ids (render vertices split at UV seams share a position)
  const weld = new Int32Array(n), key = new Map<string, number>();
  for (let i = 0; i < n; i++) { const k = `${pos[i * 3].toFixed(5)},${pos[i * 3 + 1].toFixed(5)},${pos[i * 3 + 2].toFixed(5)}`; let w = key.get(k); if (w === undefined) { w = key.size; key.set(k, w); } weld[i] = w; }
  const nw = key.size;
  // smooth normals on welded vertices
  const wn = new Float32Array(nw * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < index.length; t += 3) {
    const i0 = index[t], i1 = index[t + 1], i2 = index[t + 2];
    a.fromArray(pos, i0 * 3); b.fromArray(pos, i1 * 3).sub(a); c.fromArray(pos, i2 * 3).sub(a); b.cross(c);
    for (const i of [i0, i1, i2]) { wn[weld[i] * 3] += b.x; wn[weld[i] * 3 + 1] += b.y; wn[weld[i] * 3 + 2] += b.z; }
  }
  const nrm = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a.fromArray(wn, weld[i] * 3).normalize(); nrm[i * 3] = a.x; nrm[i * 3 + 1] = a.y; nrm[i * 3 + 2] = a.z; }

  // ---- kit fields. Each cloth layer has a continuous field e (> 0 under the cloth): its outline is cut in the
  // fragment shader where e crosses 0, so hems, collars and cuffs are clean curves, not triangle stairs.
  const ankleY = H('foot_l').y, kneeY = H('calf_l').y, hipY = H('thigh_l').y, pelvisY = H('pelvis').y;
  const shirtBottom = hipY - 0.03, waist = pelvisY + 0.11, shortBottom = kneeY + (hipY - kneeY) * 0.42;
  const sockTop = kneeY - 0.05, bootTop = ankleY + 0.03, nk = H('neck_01');
  const side = (s: 'l' | 'r') => ({ sh: H('upperarm_' + s), el: H('lowerarm_' + s), wr: H('hand_' + s) });
  const L = side('l'), R = side('r');
  const v = new THREE.Vector3();
  const sh01 = (x: number) => Math.min(1, Math.max(0, x));
  const TOP = 0, SHORTS = 1, SOCK = 2, BOOT = 3, GLOVE = 4, NL = 5;
  const E = Array.from({ length: NL }, () => new Float32Array(n).fill(-1)); // field per layer
  const sleeveW = new Float32Array(n), trim = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) {
    let wA = 0, wL = 0, wH = 0, wHand = 0;
    for (let k = 0; k < 4; k++) {
      const nm = BN[si[i * 4 + k]], w = sw[i * 4 + k] / 255;
      if (ARM.test(nm)) wA += w; if (LEG.test(nm)) wL += w; if (HEAD.test(nm)) wH += w; if (HAND.test(nm)) wHand += w;
    }
    v.fromArray(pos, i * 3); const y = v.y;
    const S = v.x > 0 ? L : R, d = S.el.clone().sub(S.sh), tArm = wA > 0.04 ? v.clone().sub(S.sh).dot(d) / d.lengthSq() : -1;
    const dw = S.wr.clone().sub(S.sh), tW = wA > 0.04 ? v.clone().sub(S.sh).dot(dw) / dw.lengthSq() : -1;
    // round crew collar: a cylinder round the neck above a base that dips at the front; nothing above the neck
    const radial = Math.hypot(v.x - nk.x, (v.z - nk.z - 0.008) / 0.88) - 0.074;
    const base = nk.y - 0.022 - 0.03 * sh01((v.z - nk.z) / 0.06);
    const cd = Math.min(Math.max(radial, base - y), nk.y + 0.03 - y, (0.4 - wH) * 0.3);
    const cut = gk ? 0.97 - tW : 0.58 - tArm;
    if (wL < 0.5 && wHand < 0.3) {
      E[TOP][i] = Math.min(y - shirtBottom, cd, wA > 0.04 ? cut * 0.3 : 1);
      sleeveW[i] = wA; trim[i] = Math.min(cd - 0.012, wA > 0.04 && !gk ? (cut * 0.3 - 0.011) : 1);
    }
    if (wA < 0.3 && wH < 0.1) E[SHORTS][i] = Math.min(waist - y, wL >= 0.2 ? y - shortBottom : 1, y - (shirtBottom - 0.2));
    if (wL >= 0.5) {
      E[SOCK][i] = Math.min(sockTop - y, y - (bootTop - 0.025));
      E[BOOT][i] = bootTop - y;
    }
    if (gk) E[GLOVE][i] = wHand - 0.45 + Math.max(0, tW - 0.95);
  }
  // ---- adjacency on welded ids (for smoothing)
  const nb: number[][] = Array.from({ length: nw }, () => []);
  for (let t = 0; t < index.length; t += 3) for (let e = 0; e < 3; e++) {
    const p = weld[index[t + e]], q = weld[index[t + (e + 1) % 3]];
    if (!nb[p].includes(q)) nb[p].push(q); if (!nb[q].includes(p)) nb[q].push(p);
  }
  const wpos = new Float32Array(nw * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) wpos[weld[i] * 3 + k] = pos[i * 3 + k];
  const smoothed = (field: Float32Array, iters: number) => {
    let P = Float32Array.from(wpos);
    const inMask = new Uint8Array(nw); for (let i = 0; i < n; i++) if (field[i] > -0.06) inMask[weld[i]] = 1;
    for (let it = 0; it < iters; it++) {
      const Q = Float32Array.from(P);
      for (let w = 0; w < nw; w++) if (inMask[w] && nb[w].length) {
        let sx = 0, sy = 0, sz = 0; for (const o of nb[w]) { sx += P[o * 3]; sy += P[o * 3 + 1]; sz += P[o * 3 + 2]; }
        const m = nb[w].length; Q[w * 3] = P[w * 3] * 0.5 + sx / m * 0.5; Q[w * 3 + 1] = P[w * 3 + 1] * 0.5 + sy / m * 0.5; Q[w * 3 + 2] = P[w * 3 + 2] * 0.5 + sz / m * 0.5;
      }
      P = Q;
    }
    return P;
  };

  // ---- skeleton (identity rest rotations; bone positions from joint heads)
  const bones = BN.map(nm => { const bo = new THREE.Bone(); bo.name = nm; return bo; });
  const parent = C.info.bones.map(bb => (bb.parent ? bix(bb.parent) : -1));
  const rest = BN.map((_, i) => new THREE.Vector3().fromArray(F.info.heads, i * 3));
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  body.position.y = F.info.ground;
  bones.forEach((bo, i) => {
    const p = parent[i];
    bo.position.copy(rest[i]).sub(p >= 0 ? rest[p] : new THREE.Vector3());
    (p >= 0 ? bones[p] : body).add(bo);
  });
  // rest direction of every bone: towards its main child, else continue its parent's direction
  const mainChild: Record<string, string> = { pelvis: 'spine_01', spine_01: 'spine_02', spine_02: 'spine_03', spine_03: 'neck_01', neck_01: 'head' };
  for (const s of ['l', 'r']) Object.assign(mainChild, { ['clavicle_' + s]: 'upperarm_' + s, ['upperarm_' + s]: 'lowerarm_' + s, ['lowerarm_' + s]: 'hand_' + s, ['hand_' + s]: 'middle_01_' + s, ['thigh_' + s]: 'calf_' + s, ['calf_' + s]: 'foot_' + s, ['foot_' + s]: 'ball_' + s });
  const restDir = BN.map((nm, i) => {
    const ch = mainChild[nm] ?? BN.find((_, j) => parent[j] === i);
    if (ch) return rest[bix(ch)].clone().sub(rest[i]).normalize();
    if (nm === 'head') return new THREE.Vector3(0, 1, 0);
    if (nm.startsWith('ball_')) return new THREE.Vector3(0, 0, 1);
    return parent[i] >= 0 ? rest[i].clone().sub(rest[parent[i]]).normalize() : new THREE.Vector3(0, 1, 0);
  });
  root.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones);

  const skinAttrs = (g: THREE.BufferGeometry, sIdx: ArrayLike<number>, sWt: ArrayLike<number>) => {
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(Uint16Array.from(sIdx as ArrayLike<number>), 4));
    const wts = new Float32Array(sWt.length); for (let i = 0; i < sWt.length; i += 4) { let s = 0; for (let k = 0; k < 4; k++) s += sWt[i + k]; for (let k = 0; k < 4; k++) wts[i + k] = s ? sWt[i + k] / s : (k === 0 ? 1 : 0); }
    g.setAttribute('skinWeight', new THREE.BufferAttribute(wts, 4));
  };
  const addSkinned = (g: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], shadow = true) => {
    const m = new THREE.SkinnedMesh(g, mat); m.castShadow = shadow; m.receiveShadow = false; m.frustumCulled = false;
    body.add(m); m.bind(skel, body.matrixWorld.clone()); return m;
  };

  // ---- body: faces well inside any cloth layer are dropped
  const bodyIdx: number[] = [];
  for (let t = 0; t < index.length; t += 3) {
    const i0 = index[t], i1 = index[t + 1], i2 = index[t + 2];
    let hidden = false;
    for (let l = 0; l < NL && !hidden; l++) if (Math.min(E[l][i0], E[l][i1], E[l][i2]) > 0.012) hidden = true;
    if (!hidden) bodyIdx.push(i0, i1, i2);
  }
  {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(bodyIdx); skinAttrs(g, si, sw);
    addSkinned(g, skinMat(F.info.look.skin + '.jpg', F.info.look.tint));
  }

  // ---- cloth shells over the body: smoothed, pushed out along the normal, cut by their field
  const sh = (x: number) => Math.min(1, Math.max(0, x));
  type Layer = { l: number; mat: THREE.Material; off: (i: number, p: THREE.Vector3) => number; smooth: number; post?: (p: THREE.Vector3) => void };
  const groundY = -F.info.ground;
  const layers: Layer[] = [
    { l: TOP, mat: kitMat(kit.shirt, kit.sleeve, kit.band, 0.74), smooth: 5,
      off: (i, p) => 0.011 + 0.016 * sh((shirtBottom + 0.16 - p.y) / 0.16) - 0.005 * sh(sleeveW[i] * 2 - 1) },
    { l: SHORTS, mat: kitMat(kit.shorts, kit.shorts, kit.shorts, 0.66), smooth: 4,
      off: (_, p) => 0.006 + 0.04 * sh((hipY + 0.02 - p.y) / (hipY + 0.02 - shortBottom)) ** 1.2 },
    { l: SOCK, mat: kitMat(kit.socks, kit.socks, kit.band, 0.82), smooth: 2, off: i => 0.0035 + 0.005 * Math.max(0, nrm[i * 3 + 2]) },
    { l: GLOVE, mat: kitMat(kit.band, kit.band, kit.band, 0.6), smooth: 3, off: () => 0.01 },
  ];
  for (const ly of layers) {
    const e = E[ly.l], tris: number[] = [];
    for (let t = 0; t < index.length; t += 3) {
      const i0 = index[t], i1 = index[t + 1], i2 = index[t + 2];
      if (Math.max(e[i0], e[i1], e[i2]) > 0 && Math.min(e[i0], e[i1], e[i2]) > -0.08) tris.push(i0, i1, i2);
    }
    if (!tris.length) continue;
    const P = smoothed(e, ly.smooth);
    const map = new Map<number, number>(), P2: number[] = [], U2: number[] = [], K2: number[] = [], SI: number[] = [], SW: number[] = [];
    const idx: number[] = [];
    for (const i of tris) {
      let j = map.get(i);
      if (j === undefined) {
        j = map.size; map.set(i, j);
        v.fromArray(P, weld[i] * 3); const nn = new THREE.Vector3().fromArray(nrm, i * 3);
        const p = v.clone().addScaledVector(nn, ly.off(i, v)); ly.post?.(p);
        P2.push(p.x, p.y, p.z); U2.push(uv[i * 2], uv[i * 2 + 1]);
        K2.push(e[i], ly.l === TOP ? sleeveW[i] : 0, ly.l === TOP ? trim[i] : (ly.l === SOCK ? (sockTop - pos[i * 3 + 1]) - 0.03 : 1));
        for (let k2 = 0; k2 < 4; k2++) { SI.push(si[i * 4 + k2]); SW.push(sw[i * 4 + k2]); }
      }
      idx.push(j);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U2, 2));
    g.setAttribute('aKit', new THREE.Float32BufferAttribute(K2, 3));
    g.setIndex(idx); skinAttrs(g, SI, SW); g.computeVertexNormals();
    addSkinned(g, ly.mat);
  }

  // ---- boots: a lofted superellipse shell, rear on the foot bone, toe cap on the ball bone (studs hidden)
  for (const sd of ['l', 'r'] as const) {
    const A = H('foot_' + sd), B = H('ball_' + sd), fwd = new THREE.Vector3(B.x - A.x, 0, B.z - A.z), lb = fwd.length(); fwd.normalize();
    const lat = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), fwd).normalize();
    const uh = -0.085, ut = lb + 0.085;
    const W = (u: number) => u < lb ? lerpN(0.04, 0.052, sh((u - uh) / (lb - uh))) : 0.052 * Math.sqrt(Math.max(0.02, 1 - ((u - lb) / (ut - lb)) ** 2 * 0.92));
    const Hh = (u: number) => u < lb ? lerpN(0.105, 0.055, sh((u - uh) / (lb - uh)) ** 0.8) : lerpN(0.055, 0.03, (u - lb) / (ut - lb)) * Math.sqrt(Math.max(0.1, 1 - ((u - lb) / (ut - lb)) ** 3));
    const part = (u0: number, u1: number, bone: string) => {
      const NU = 10, NA = 20, P3: number[] = [], ix: number[] = [], bo = bones[bix(bone)], origin = rest[bix(bone)];
      for (let a2 = 0; a2 <= NU; a2++) {
        const u = lerpN(u0, u1, a2 / NU), w = W(u), hh = Hh(u);
        for (let k = 0; k < NA; k++) {
          const th = k / NA * Math.PI * 2, cs = Math.cos(th), sn = Math.sin(th);
          const x = w * Math.sign(cs) * Math.abs(cs) ** 0.75, yy = Math.max(0.004, hh / 2 + hh / 2 * Math.sign(sn) * Math.abs(sn) ** 0.75);
          const p = new THREE.Vector3(A.x, groundY + yy, A.z).addScaledVector(fwd, u).addScaledVector(lat, x).sub(origin);
          P3.push(p.x, p.y, p.z);
        }
      }
      for (let a2 = 0; a2 < NU; a2++) for (let k = 0; k < NA; k++) {
        const i0 = a2 * NA + k, i1 = a2 * NA + (k + 1) % NA, i2 = i0 + NA, i3 = i1 + NA; ix.push(i0, i2, i1, i1, i2, i3);
      }
      // end caps
      for (const [ring, flip] of [[0, true], [NU, false]] as const) {
        const c = P3.length / 3, base = ring * NA; let cx = 0, cy = 0, cz = 0;
        for (let k = 0; k < NA; k++) { cx += P3[(base + k) * 3]; cy += P3[(base + k) * 3 + 1]; cz += P3[(base + k) * 3 + 2]; }
        P3.push(cx / NA, cy / NA, cz / NA);
        for (let k = 0; k < NA; k++) { const i0 = base + k, i1 = base + (k + 1) % NA; if (flip) ix.push(c, i1, i0); else ix.push(c, i0, i1); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3)); g.setIndex(ix); g.computeVertexNormals();
      const m = new THREE.Mesh(g, bootMat(kit.boot)); m.castShadow = true; bo.add(m);
    };
    part(uh, lb + 0.012, 'foot_' + sd); part(lb - 0.012, ut, 'ball_' + sd);
  }

  // ---- eyes, brows, lashes, hair
  const look = F.info.look;
  const hairTint = new THREE.Color(look.hc).multiplyScalar(2.4);
  const proxy = (keyP: string, mat: THREE.Material, shadow: boolean) => {
    const pc = C.info.proxies[keyP]; if (!pc) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(F.a[keyP] as Float32Array), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(C.a[keyP + ':uv'] as Float32Array, 2));
    g.setIndex(Array.from(C.a[keyP + ':index'] as Uint32Array)); g.computeVertexNormals();
    skinAttrs(g, C.a[keyP + ':skinIndex'], C.a[keyP + ':skinWeight']);
    addSkinned(g, mat, shadow);
  };
  proxy('eyes', once('eye' + look.eyes, () => new THREE.MeshStandardMaterial({ map: TEX[`eye_${look.eyes}.png`], roughness: 0.25, color: '#e4e0da', alphaTest: 0.5 })), false);
  proxy('eyebrows/' + look.eyebrows, cardMat(look.eyebrows + '.webp', '#2a1d14'), false);
  proxy('eyelashes/' + look.eyelashes, cardMat(look.eyelashes + '.webp', '#140e0a'), false);
  proxy('hair/' + look.hair, cardMat(look.hair + '.webp', '#' + hairTint.getHexString(), 0.62), true);

  // relaxed athletic hands: fingers curled towards the palm, the thumb a little
  const fingers: [number, THREE.Quaternion][] = [];
  for (const sd of ['l', 'r']) {
    const sgn = sd === 'l' ? 1 : -1, hd = rest[bix('hand_' + sd)];
    const across = rest[bix('index_01_' + sd)].clone().sub(rest[bix('pinky_01_' + sd)]), along = rest[bix('middle_01_' + sd)].clone().sub(hd);
    const palm = new THREE.Vector3().crossVectors(across, along).normalize();
    if (palm.dot(new THREE.Vector3(-sgn, -1, 0)) < 0) palm.negate();
    for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (let k = 1; k <= 3; k++) {
      const b = bix(`${f}_0${k}_${sd}`), nx = k < 3 ? bix(`${f}_0${k + 1}_${sd}`) : -1;
      const dir = (nx >= 0 ? rest[nx].clone().sub(rest[b]) : rest[b].clone().sub(rest[parent[b]])).normalize();
      const axis = new THREE.Vector3().crossVectors(dir, palm).normalize();
      const ang = f === 'thumb' ? 0.25 : [0.55, 0.75, 0.5][k - 1] * (f === 'index' ? 0.8 : f === 'pinky' ? 1.15 : 1);
      fingers.push([b, new THREE.Quaternion().setFromAxisAngle(axis, ang)]);
    }
  }
  const byName: Record<string, THREE.Bone> = {}; bones.forEach(bo => (byName[bo.name] = bo));
  return { root, skel, bones, byName, rest, restDir, parent, fingers, ground: F.info.ground, stature: F.info.stature, gk };
}
