export const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
export const rint = (a, b) => Math.floor(rnd(a, b + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const gauss = (m = 0, s = 1) => {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
export function weighted(pairs) {
  const tot = pairs.reduce((s, p) => s + p[1], 0);
  let r = Math.random() * tot;
  for (const [k, w] of pairs) { r -= w; if (r <= 0) return k; }
  return pairs[pairs.length - 1][0];
}
export function weightedBy(arr, fn) {
  const ws = arr.map(fn);
  const tot = ws.reduce((s, w) => s + w, 0);
  if (tot <= 0) return arr[0];
  let r = Math.random() * tot;
  for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return arr[i]; }
  return arr[arr.length - 1];
}
export const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const sum = (a) => a.reduce((s, x) => s + x, 0);
export const avg = (a) => (a.length ? sum(a) / a.length : 0);

let _id = Date.now() % 100000;
export const uid = (p = 'x') => `${p}${(_id++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

export function money(v, opts = {}) {
  const neg = v < 0; const a = Math.abs(v);
  let s;
  if (a >= 1e6) { s = (a / 1e6).toFixed(a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2); if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, ''); s = s.replace('.', ',') + ' M€'; }
  else if (a >= 1e3) s = Math.round(a / 1e3) + ' k€';
  else s = Math.round(a) + ' €';
  return (neg ? '−' : opts.sign && v > 0 ? '+' : '') + s;
}
export const wageStr = (w) => money(w) + '/sem';
export const pct = (v) => Math.round(v) + '%';
