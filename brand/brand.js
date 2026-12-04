// The Gunners Fuse — the spark before the shot.
// Shared brand drawing for every video and asset (canvas 2D). Host page must load Quicksand.
// The cannon is our own drawing (line-art field cannon); never use a club crest.
const GF = {
  colors: { ink: '#0C1411', chalk: '#F4F1E8', red: '#EF4135', gold: '#F2B33D', yellow: '#FFD400', grey: '#8A949E', ember: '#FF7A3D' },
  name: 'The Gunners Fuse',
  words: ['The Gunners', 'Fuse'],
  tagline: 'The spark before the shot.',
};

// deterministic flicker: same t -> same frame
GF.flick = (t, seed = 0) => 0.5 + 0.25 * Math.sin(t * 23 + seed) + 0.25 * Math.sin(t * 37.3 + seed * 2.1);

// The spark: red core, gold and ember rays that flicker with t.
GF.spark = (g, x, y, r, t = 0, a = 1) => {
  const C = GF.colors;
  g.save(); g.globalAlpha *= a; g.translate(x, y);
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, r * 2.2);
  glow.addColorStop(0, 'rgba(242,179,61,0.45)'); glow.addColorStop(1, 'rgba(242,179,61,0)');
  g.fillStyle = glow; g.beginPath(); g.arc(0, 0, r * 2.2, 0, Math.PI * 2); g.fill();
  g.lineCap = 'round';
  for (let i = 0; i < 10; i++) {
    const long = i % 2 === 0, an = i * Math.PI / 5 + (long ? 0 : 0.1);
    const len = r * (long ? 1.0 + 0.25 * GF.flick(t, i) : 0.6 + 0.2 * GF.flick(t, i + 9));
    g.strokeStyle = long ? C.gold : C.ember; g.lineWidth = r * (long ? 0.14 : 0.1);
    g.beginPath(); g.moveTo(Math.cos(an) * r * 0.42, Math.sin(an) * r * 0.42); g.lineTo(Math.cos(an) * len, Math.sin(an) * len); g.stroke();
  }
  g.fillStyle = C.red; g.beginPath(); g.arc(0, 0, r * 0.36, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#FFE2B0'; g.beginPath(); g.arc(-r * 0.08, -r * 0.08, r * 0.13, 0, Math.PI * 2); g.fill();
  g.restore();
};

// The mark: a line-art field cannon, barrel up and to the right, with a braided fuse
// curling out of the breech and lit at the tip. Box = size × size, origin top-left.
// `burn` (0..1) shortens the fuse from the tip, for animated intros.
GF.mark = (g, x, y, size, t = 0, { a = 1, line = GF.colors.chalk, fill = GF.colors.ink, burn = 0 } = {}) => {
  const s = size / 100;
  g.save(); g.globalAlpha *= a; g.translate(x, y); g.scale(s, s);
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = line; g.fillStyle = fill; g.lineWidth = 3.2;
  // ground + carriage trail
  g.beginPath(); g.moveTo(6, 93); g.lineTo(74, 93); g.stroke();
  g.beginPath(); g.moveTo(44, 64); g.lineTo(14, 86); g.lineTo(8, 92); g.lineTo(22, 92); g.lineTo(50, 74); g.closePath(); g.fill(); g.stroke();
  // barrel (tapered tube) rotated about the trunnion
  g.save(); g.translate(46, 62); g.rotate(-0.52);
  g.beginPath();
  g.moveTo(-20, -11); g.lineTo(40, -7.5); g.lineTo(40, 7.5); g.lineTo(-20, 11);
  g.quadraticCurveTo(-29, 0, -20, -11); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.roundRect(38, -10.5, 9, 21, 3); g.fill(); g.stroke();          // muzzle ring
  g.beginPath(); g.ellipse(47, 0, 2.6, 7, 0, 0, Math.PI * 2); g.stroke();          // bore
  g.beginPath(); g.moveTo(-6, -10); g.lineTo(-6, 10); g.stroke();                   // reinforce band
  g.beginPath(); g.moveTo(16, -9); g.lineTo(16, 9); g.stroke();
  g.beginPath(); g.arc(-29, 0, 3.6, 0, Math.PI * 2); g.fill(); g.stroke();          // cascabel knob
  g.restore();
  // wheel
  g.beginPath(); g.arc(40, 74, 17, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.arc(40, 74, 12.5, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; g.beginPath(); g.moveTo(40 + Math.cos(an) * 3.5, 74 + Math.sin(an) * 3.5); g.lineTo(40 + Math.cos(an) * 12.5, 74 + Math.sin(an) * 12.5); g.stroke(); }
  g.beginPath(); g.arc(40, 74, 3.5, 0, Math.PI * 2); g.fill(); g.stroke();
  // braided fuse from the touch-hole at the breech, curling up
  const fuse = [[25, 60], [16, 52], [26, 40], [17, 30], [12, 24], [14, 14]];
  const pts = [];
  for (let i = 0; i < fuse.length - 1; i++) for (let k = 0; k < 10; k++) {
    const a0 = fuse[i], a1 = fuse[i + 1], u = k / 10;
    pts.push([a0[0] + (a1[0] - a0[0]) * u, a0[1] + (a1[1] - a0[1]) * u]);
  }
  pts.push(fuse[fuse.length - 1]);
  // smooth with a Chaikin pass
  let sm = pts; for (let r = 0; r < 3; r++) { const o = [sm[0]]; for (let i = 0; i < sm.length - 1; i++) { const p = sm[i], q = sm[i + 1]; o.push([p[0] * .75 + q[0] * .25, p[1] * .75 + q[1] * .25], [p[0] * .25 + q[0] * .75, p[1] * .25 + q[1] * .75]); } o.push(sm[sm.length - 1]); sm = o; }
  const n = Math.max(2, Math.round(sm.length * (1 - burn)));
  const vis = sm.slice(0, n);
  g.lineWidth = 3.4; g.beginPath(); vis.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke();
  g.strokeStyle = fill; g.lineWidth = 1.4; g.setLineDash([2.2, 3.2]);
  g.beginPath(); vis.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); g.setLineDash([]);
  g.restore();
  const tip = vis[vis.length - 1];
  GF.spark(g, x + tip[0] * s, y + tip[1] * s, 9 * s, t, a);
};

// Wordmark: "The Gunners" in chalk, "Fuse" in red. stacked=true puts Fuse on its own line.
GF.wordmark = (g, x, y, px, { a = 1, stacked = false, c = GF.colors.chalk } = {}) => {
  g.save(); g.globalAlpha *= a; g.font = `700 ${px}px Quicksand`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = c; g.fillText(GF.words[0], x, y);
  g.fillStyle = GF.colors.red;
  if (stacked) g.fillText(GF.words[1], x, y + px * 1.02);
  else g.fillText(GF.words[1], x + g.measureText(GF.words[0] + ' ').width, y);
  const w = stacked ? g.measureText(GF.words[0]).width : g.measureText(GF.name).width;
  g.restore(); return w;
};

// Lockup: mark + wordmark (+ optional tagline). Returns width.
GF.lockup = (g, x, y, px, t = 0, { tagline = false, a = 1, stacked = false, burn = 0 } = {}) => {
  const ms = px * (stacked ? 2.6 : 1.55);
  GF.mark(g, x, y - ms * (stacked ? 0.62 : 0.8), ms, t, { a, burn });
  const tx = x + ms * 1.02;
  const w = GF.wordmark(g, tx, y - (stacked ? px * 0.35 : 0), px, { a, stacked });
  if (tagline) {
    g.save(); g.globalAlpha *= a; g.font = `600 ${px * 0.4}px Quicksand`; g.fillStyle = GF.colors.grey; g.textBaseline = 'alphabetic';
    g.fillText(GF.tagline, tx + 2, y + (stacked ? px * 1.25 : px * 0.66)); g.restore();
  }
  return ms * 1.02 + w;
};

// Signature device: a fuse burning along an edge as the video's progress bar.
GF.fuseBar = (g, x1, x2, y, k, t) => {
  const x = x1 + (x2 - x1) * Math.max(0, Math.min(1, k));
  g.save(); g.lineCap = 'round';
  g.strokeStyle = 'rgba(138,148,158,0.22)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, y); g.lineTo(x, y); g.stroke();
  g.strokeStyle = 'rgba(244,241,232,0.45)'; g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y); g.stroke();
  g.strokeStyle = GF.colors.ink; g.lineWidth = 1.6; g.setLineDash([3, 7]); g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y); g.stroke(); g.setLineDash([]);
  g.restore();
  GF.spark(g, x, y, 11, t);
};

if (typeof window !== 'undefined') window.LM = GF; // old name, kept for old pages
if (typeof module !== 'undefined') module.exports = GF;
