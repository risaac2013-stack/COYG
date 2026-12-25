// Bake realistic footballers from the MakeHuman / mpfb2 CC0 base mesh and targets.
// Usage: node tools/humans/bake.mjs <HumanGenWeb data dir> <out dir> <play.json>
// Writes <out>/common.bin+json (topology, UVs, skin weights, kit regions, proxy topology) and
// <out>/<player>.bin+json (morphed body, fitted eyes / brows / lashes / hair, joint heads), and copies the
// textures each player needs into <out>/tex.
import fs from 'node:fs';
import path from 'node:path';

const [SRC, OUT, PLAY] = process.argv.slice(2);
if (!SRC || !OUT || !PLAY) { console.error('usage: bake.mjs <data> <out> <play.json>'); process.exit(1); }
fs.mkdirSync(path.join(OUT, 'tex'), { recursive: true });
const J = f => JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8'));
const SCALE = 0.1;

// ---------------------------------------------------------------- base mesh
const meshInfo = J('mesh.json');
const meshBuf = fs.readFileSync(path.join(SRC, 'mesh.bin'));
const ab = meshBuf.buffer.slice(meshBuf.byteOffset, meshBuf.byteOffset + meshBuf.byteLength);
let off = 0;
const take = (T, n) => { const a = new T(ab, off, n); off += n * T.BYTES_PER_ELEMENT; return a; };
const basePos = take(Float32Array, meshInfo.vertexCount * 3);
const rvMap = take(Uint32Array, meshInfo.renderCount);
const rvUV = take(Float32Array, meshInfo.renderCount * 2);
const quads = take(Uint32Array, meshInfo.quadCornerCount);
const meta = J('targets.json');

const tcache = new Map();
function target(name) {
  if (!tcache.has(name)) {
    const b = fs.readFileSync(path.join(SRC, 'targets', name + '.bin'));
    const a = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    const n = new Uint32Array(a, 0, 1)[0];
    tcache.set(name, { idx: new Uint16Array(a, 4, n), d: new Int16Array(a, 4 + 2 * n, n * 3) });
  }
  return tcache.get(name);
}

// port of mpfb2 TargetService macro blending (as in HumanGenWeb)
const MACROS = ['gender', 'age', 'muscle', 'weight', 'height', 'proportions', 'cupsize', 'firmness'];
const RACES = ['african', 'asian', 'caucasian'];
function interp(name, v) {
  const out = [];
  for (const p of meta.macro[name].parts) if (v > p.lowest && v < p.highest) {
    const k = (v - p.lowest) / (p.highest - p.lowest);
    if (p.low) out.push([p.low, 1 - k]); if (p.high) out.push([p.high, k]);
  }
  return out;
}
function macroStack(m) {
  const c = {}; for (const k of MACROS) c[k] = interp(k, m[k]);
  const s = RACES.reduce((a, r) => a + m[r], 0) || 1, races = RACES.map(r => [r, m[r] / s]);
  const out = [], push = (n, w) => { if (w > 0.01) out.push([n, w]); };
  for (const [r, rw] of races) for (const [a, aw] of c.age) for (const [g, gw] of c.gender) push(`macrodetails/${r}-${g}-${a}`, rw * gw * aw);
  for (const [g, gw] of c.gender) for (const [a, aw] of c.age) for (const [mu, muw] of c.muscle) for (const [w, ww] of c.weight) {
    const base = `${g}-${a}-${mu}-${w}`, bw = gw * aw * muw * ww;
    push(`macrodetails/universal-${base}`, bw);
    for (const [h, hw] of c.height) push(`macrodetails/height/${base}-${h}`, bw * hw);
    if (a !== 'baby') for (const [p, pw] of c.proportions) push(`macrodetails/proportions/${base}-${p}`, bw * pw);
  }
  return { out, races };
}
const detailByName = new Map();
for (const items of Object.values(meta.sections)) for (const it of items) detailByName.set(it.name, it);

function morph(look) {
  const { out: stack, races } = macroStack(look.macro);
  for (const [name, v] of Object.entries(look.details || {})) {
    const it = detailByName.get(name); if (!it) { console.warn('no detail', name); continue; }
    for (const n of (v > 0 ? it.pos : it.neg)) stack.push([n, Math.abs(v)]);
  }
  const m = Float32Array.from(basePos);
  for (const [n, w0] of stack) {
    const { idx, d } = target(n), w = w0 * 0.001;
    for (let k = 0; k < idx.length; k++) { const o = idx[k] * 3; m[o] += d[k * 3] * w; m[o + 1] += d[k * 3 + 1] * w; m[o + 2] += d[k * 3 + 2] * w; }
  }
  return m;
}

// ---------------------------------------------------------------- rig + weights
const rigInfo = J('rigs/game_engine.json');
const rbin = fs.readFileSync(path.join(SRC, 'rigs/game_engine.bin'));
const nW = rbin.length / 8, wIdx = new Uint8Array(nW * 4), wVal = new Uint8Array(nW * 4);
for (let i = 0; i < nW; i++) for (let k = 0; k < 4; k++) { wIdx[i * 4 + k] = rbin[i * 8 + k]; wVal[i * 4 + k] = rbin[i * 8 + 4 + k]; }
const boneIx = Object.fromEntries(rigInfo.bones.map((b, i) => [b.name, i]));
function heads(m) {
  const H = new Map(), out = [];
  for (const b of rigInfo.bones) {
    let h = b.parent ? [...H.get(b.parent)] : [0, 0, 0];
    if (b.head.length) { h = [0, 0, 0]; for (const v of b.head) for (let k = 0; k < 3; k++) h[k] += m[v * 3 + k] * SCALE / b.head.length; }
    H.set(b.name, h); out.push(...h);
  }
  return out;
}

// ---------------------------------------------------------------- proxies
const P = (kind, name) => J(`proxies/${kind}/${name}.json`);
function fitProxy(data, m) {
  const s = [1, 1, 1];
  for (const [axis, [a, b, ref]] of Object.entries(data.scale)) { const k = 'xyz'.indexOf(axis); s[k] = Math.abs(m[a * 3 + k] - m[b * 3 + k]) / ref; }
  const fitted = new Float32Array(data.fit.length * 3);
  data.fit.forEach(([v1, v2, v3, w1, w2, w3, dx, dy, dz], i) => {
    const d = [dx * s[0], dy * s[1], dz * s[2]];
    for (let k = 0; k < 3; k++) fitted[i * 3 + k] = w1 * m[v1 * 3 + k] + w2 * m[v2 * 3 + k] + w3 * m[v3 * 3 + k] + d[k];
  });
  const pos = new Float32Array(data.map.length * 3);
  data.map.forEach((src, i) => { for (let k = 0; k < 3; k++) pos[i * 3 + k] = fitted[src * 3 + k] * SCALE; });
  return pos;
}
function proxySkin(data) {
  const n = data.map.length, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4);
  const perFit = data.fit.map(([v1, v2, v3, w1, w2, w3]) => {
    const acc = new Map();
    for (const [bv, wv] of [[v1, w1], [v2, w2], [v3, w3]]) for (let k = 0; k < 4; k++) {
      const b = wIdx[bv * 4 + k], w = wVal[bv * 4 + k] / 255; if (w) acc.set(b, (acc.get(b) || 0) + w * wv);
    }
    const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4), tot = top.reduce((s, [, w]) => s + w, 0) || 1;
    while (top.length < 4) top.push([0, 0]);
    return top.map(([b, w]) => [b, w / tot]);
  });
  data.map.forEach((src, i) => perFit[src].forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = Math.round(w * 255); }));
  return { si, sw };
}
const tri = q => { const t = []; for (let i = 0; i < q.length; i += 4) t.push(q[i], q[i + 1], q[i + 2], q[i], q[i + 2], q[i + 3]); return t; };

// ---------------------------------------------------------------- players
const play = JSON.parse(fs.readFileSync(PLAY, 'utf8'));
const lum = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const FACE = ['nose-scale-horiz-decr-incr', 'nose-hump-decr-incr', 'nose-scale-vert-decr-incr', 'chin-prominent-decr-incr', 'chin-width-decr-incr',
  'cheek-bones-decr-incr', 'mouth-scale-horiz-decr-incr', 'mouth-lowerlip-volume-decr-incr', 'eyebrows-trans-down-up', 'head-square', 'head-oval',
  'forehead-trans-backward-forward', 'ear-scale-decr-incr', 'eye-scale-decr-incr', 'chin-jaw-drop-decr-incr'];
function lookFor(d) {
  const L = lum(d.skin);
  // skin texture + race weights by tone; the tint carries the exact tone
  const tone = L > 0.72 ? 'light' : L > 0.55 ? 'mid' : L > 0.4 ? 'tan' : 'dark';
  const race = { light: [0.02, 0.03, 0.95], mid: [0.12, 0.08, 0.8], tan: [0.45, 0.1, 0.45], dark: [0.9, 0.02, 0.08] }[tone];
  const skin = { light: 'young_caucasian_male', mid: 'young_caucasian_male2', tan: 'young_african_male', dark: 'young_african_male' }[tone];
  const tint = { light: '#ffffff', mid: '#e9c8b0', tan: '#f2d6c4', dark: '#ffffff' }[tone];
  const hair = d.hair === 'curly' ? 'afro01' : d.hair === 'side' ? (rnd() < 0.5 ? 'short02' : 'short03') : (L < 0.55 ? 'short04' : (rnd() < 0.5 ? 'short01' : 'short04'));
  const tall = d.tall ?? 1;
  const details = { 'torso-vshape-decr-incr': 0.35, 'upperleg-muscle-decr-incr': 0.7, 'lowerleg-muscle-decr-incr': 0.5, 'measure-calf-circ-decr-incr': 0.25, 'hip-scale-horiz-decr-incr': -0.25, 'measure-shoulder-dist-decr-incr': 0.15, 'stomach-tone-decr-incr': 0.4,
    'neck-scale-horiz-decr-incr': 0.15, 'measure-thigh-circ-decr-incr': 0.4 };
  for (const f of FACE) if (rnd() < 0.55) details[f] = (rnd() * 2 - 1) * 0.5;
  // awake, focused eyes: lids a little more open, the fold lifted
  Object.assign(details, { 'eye-height2-decr-incr': 0.45, 'eye-height1-decr-incr': 0.2, 'eye-eyefold-down-up': 0.35, 'eye-bag-decr-incr': -0.3 });
  return {
    macro: { gender: 1, age: 0.5 + (rnd() - 0.5) * 0.06, muscle: 0.86 + rnd() * 0.1, weight: 0.5 + rnd() * 0.06,
      height: Math.min(1, 0.5 + (tall - 1) * 3.2 + rnd() * 0.06), proportions: 0.78, cupsize: 0.5, firmness: 0.5,
      african: race[0], asian: race[1], caucasian: race[2] },
    details, skin, tint, hair, eyebrows: rnd() < 0.5 ? 'eyebrow001' : 'eyebrow006', eyelashes: 'eyelashes01',
    eyes: L < 0.6 ? 'brown' : ['brown', 'brownlight', 'bluegreen', 'grey'][Math.floor(rnd() * 4)], hc: d.hc,
  };
}

// ---------------------------------------------------------------- common topology
const eyeData = J('eye.json');
const kinds = { eyebrows: ['eyebrow001', 'eyebrow006'], eyelashes: ['eyelashes01'], hair: ['afro01', 'short01', 'short02', 'short03', 'short04'] };
const common = { renderCount: meshInfo.renderCount, bones: rigInfo.bones.map(b => ({ name: b.name, parent: b.parent })), proxies: {}, layout: [] };
const parts = [];
const addPart = (key, typed) => { common.layout.push([key, typed.constructor.name, typed.length]); parts.push(Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength)); };
addPart('uv', Float32Array.from(rvUV));
addPart('index', Uint32Array.from(tri(quads)));
{
  const si = new Uint8Array(rvMap.length * 4), sw = new Uint8Array(rvMap.length * 4);
  rvMap.forEach((bv, i) => { for (let k = 0; k < 4; k++) { si[i * 4 + k] = wIdx[bv * 4 + k]; sw[i * 4 + k] = wVal[bv * 4 + k]; } });
  addPart('skinIndex', si); addPart('skinWeight', sw);
}
const proxyList = [['eyes', 'eyes', eyeData], ...Object.entries(kinds).flatMap(([k, ns]) => ns.map(n => [k, n, P(k, n)]))];
for (const [kind, name, data] of proxyList) {
  const key = kind === 'eyes' ? 'eyes' : `${kind}/${name}`;
  common.proxies[key] = { count: data.map.length, normal: !!data.normal };
  addPart(key + ':uv', Float32Array.from(data.uv));
  addPart(key + ':index', Uint32Array.from(tri(data.quads)));
  const { si, sw } = proxySkin(data); addPart(key + ':skinIndex', si); addPart(key + ':skinWeight', sw);
}
// pad each part to 4 bytes
const pad = b => b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - b.length % 4)]) : b;
fs.writeFileSync(path.join(OUT, 'common.bin'), Buffer.concat(parts.map(pad)));
fs.writeFileSync(path.join(OUT, 'common.json'), JSON.stringify(common));

// ---------------------------------------------------------------- per player
const copy = (from, to) => { const dst = path.join(OUT, 'tex', to); if (!fs.existsSync(dst)) fs.copyFileSync(path.join(SRC, from), dst); };
copy('textures/eye_brown.png', 'eye_brown.png');
for (const d of play.players) {
  const look = lookFor(d), m = morph(look);
  const body = new Float32Array(rvMap.length * 3);
  rvMap.forEach((bv, i) => { for (let k = 0; k < 3; k++) body[i * 3 + k] = m[bv * 3 + k] * SCALE; });
  const pj = { look: { skin: look.skin, tint: look.tint, hair: look.hair, eyebrows: look.eyebrows, eyelashes: look.eyelashes, eyes: look.eyes, hc: look.hc },
    heads: heads(m), layout: [] };
  let minY = 1e9; for (let i = 1; i < body.length; i += 3) minY = Math.min(minY, body[i]); pj.ground = -minY; pj.stature = Math.max(...pj.heads.filter((_, i) => i % 3 === 1)) - minY;
  const pp = [];
  const add = (key, a) => { pj.layout.push([key, a.constructor.name, a.length]); pp.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength)); };
  add('body', body);
  add('eyes', fitProxy(eyeData, m));
  for (const kind of ['eyebrows', 'eyelashes', 'hair']) add(`${kind}/${look[kind]}`, fitProxy(P(kind, look[kind]), m));
  fs.writeFileSync(path.join(OUT, d.id + '.bin'), Buffer.concat(pp));
  fs.writeFileSync(path.join(OUT, d.id + '.json'), JSON.stringify(pj));
  copy(`skins/${look.skin}.jpg`, look.skin + '.jpg');
  copy(`textures/eye_${look.eyes}.png`, `eye_${look.eyes}.png`);
  for (const kind of ['eyebrows', 'eyelashes', 'hair']) {
    copy(`proxies/${kind}/${look[kind]}.webp`, `${look[kind]}.webp`);
    if (fs.existsSync(path.join(SRC, `proxies/${kind}/${look[kind]}_normal.webp`))) copy(`proxies/${kind}/${look[kind]}_normal.webp`, `${look[kind]}_normal.webp`);
  }
  const h = pj.heads; console.log(d.id, look.skin, look.hair, 'head y', h[boneIx.head * 3 + 1].toFixed(3), 'pelvis y', h[boneIx.pelvis * 3 + 1].toFixed(3));
}
