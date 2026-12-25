// Motion tracks: rough keyframes in, fluid motion out (all pure functions of time, so any frame renders alone).
export type Key = [number, number, number, number?];
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const smooth = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k); };
export const smoother = (x: number) => { const k = clamp(x); return k * k * k * (k * (k * 6 - 15) + 10); };
export const sstep = (a: number, b: number, x: number) => smooth((x - a) / (b - a));
const wrapPI = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// piecewise-linear over [[t, ...values]]
export function pw(keys: number[][], t: number, col = 1): number {
  if (t <= keys[0][0]) return keys[0][col];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
    const f = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0] || 1);
    return lerp(keys[i - 1][col], keys[i][col], f);
  }
  return keys[keys.length - 1][col];
}

export type BallFn = (t: number) => { x: number; y: number; z: number; spin: number };

// Ball: keys [t, x, y, peak, z]; flights keep horizontal speed, rolls slow down, z = linear + parabola.
export function ballTrack(keys: number[][]): BallFn {
  const cum = [0];
  for (let i = 1; i < keys.length; i++) cum.push(cum[i - 1] + Math.hypot(keys[i][1] - keys[i - 1][1], keys[i][2] - keys[i - 1][2]));
  return (t: number) => {
    if (t <= keys[0][0]) return { x: keys[0][1], y: keys[0][2], z: keys[0][4] ?? 0.11, spin: 0 };
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
      const a = keys[i - 1], b = keys[i], f = (t - a[0]) / (b[0] - a[0] || 1);
      const air = (b[3] || 0) > 0 || (a[4] ?? 0.11) > 0.3 || (b[4] ?? 0.11) > 0.3;
      const g = air ? f : f * (1.45 - 0.45 * f);
      return { x: lerp(a[1], b[1], g), y: lerp(a[2], b[2], g), z: lerp(a[4] ?? 0.11, b[4] ?? 0.11, f) + (b[3] || 0) * 4 * f * (1 - f), spin: lerp(cum[i - 1], cum[i], g) / 0.11 };
    }
    const k = keys[keys.length - 1];
    return { x: k[1], y: k[2], z: k[4] ?? 0.11, spin: cum[cum.length - 1] / 0.11 };
  };
}

export type Sample = { x: number; y: number; speed: number; ph: number; yaw: number; lean: number; turn: number };
export type Track = (t: number) => Sample;
// stride length (one full gait cycle) by speed, from the motion-capture cycles, opened up for sprints
export function strideAt(v: number) {
  const pts: [number, number][] = [[0, 1.2], [1.54, 1.69], [2.9, 2.22], [3.67, 2.81], [4.39, 2.9], [8.5, 4.4]];
  for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, sa] = pts[i - 1], [b, sb] = pts[i]; return sa + (sb - sa) * (v - a) / (b - a); }
  return 4.4;
}

// Player track: Gaussian smoothing in time (acceleration, rounded corners), idle wander, step phase from a
// speed-based cadence, yaw from the run direction or towards the ball when slow, lean from acceleration.
export function playerTrack(keys: number[][], ball: BallFn, o: { seed?: number; still?: boolean; watch?: boolean } = {}): Track {
  const dt = 1 / 60, t0 = keys[0][0] - 2, t1 = keys[keys.length - 1][0] + 2, N = Math.ceil((t1 - t0) / dt) + 1;
  const sd = o.seed ?? ((keys[0][1] * 7.31 + keys[0][2] * 3.17) % 6.283);
  const rx = new Float64Array(N), ry = new Float64Array(N);
  for (let i = 0; i < N; i++) { const t = t0 + i * dt; rx[i] = pw(keys, t, 1); ry[i] = pw(keys, t, 2); }
  const sig = 0.2 / dt, R = Math.ceil(sig * 3), ker: number[] = []; let ks = 0;
  for (let j = -R; j <= R; j++) { const w = Math.exp(-j * j / (2 * sig * sig)); ker.push(w); ks += w; }
  const sx = new Float64Array(N), sy = new Float64Array(N);
  for (let i = 0; i < N; i++) { let ax = 0, ay = 0; for (let j = -R; j <= R; j++) { const k = Math.min(N - 1, Math.max(0, i + j)), w = ker[j + R]; ax += rx[k] * w; ay += ry[k] * w; } sx[i] = ax / ks; sy[i] = ay / ks; }
  const X = new Float64Array(N), Y = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 3), b = Math.min(N - 1, i + 3), v = Math.hypot(sx[b] - sx[a], sy[b] - sy[a]) / ((b - a) * dt);
    const idle = o.still ? 0 : (1 - clamp(v / 2.2)) ** 2, t = t0 + i * dt;
    X[i] = sx[i] + idle * 0.3 * (Math.sin(t * 0.95 + sd) + 0.5 * Math.sin(t * 2.1 + sd * 1.9));
    Y[i] = sy[i] + idle * 0.38 * (Math.sin(t * 0.77 + sd * 2.7) + 0.45 * Math.sin(t * 1.83 + sd * 0.6));
  }
  const S = new Float64Array(N), PH = new Float64Array(N), YAW = new Float64Array(N), LEAN = new Float64Array(N), TURN = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = Math.max(0, i - 2), b = Math.min(N - 1, i + 2); S[i] = Math.hypot(X[b] - X[a], Y[b] - Y[a]) / ((b - a) * dt); }
  // desired yaw (pitch coords: heading angle measured in the x/y plane)
  const want = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, i - 3), b = Math.min(N - 1, i + 3), vx = X[b] - X[a], vy = Y[b] - Y[a];
    const bl = ball(t0 + i * dt), toBall = Math.atan2(bl.y - Y[i], bl.x - X[i]);
    const run = Math.atan2(vy, vx), w = o.watch ? 0.15 : clamp((S[i] - 0.8) / 2.2);
    want[i] = S[i] < 0.25 ? toBall : wrapPI(toBall + wrapPI(run - toBall) * w);
  }
  // unwrap + smooth the yaw so turns take time
  const un = new Float64Array(N); un[0] = want[0];
  for (let i = 1; i < N; i++) un[i] = un[i - 1] + wrapPI(want[i] - want[i - 1]);
  const sg2 = 0.16 / dt, R2 = Math.ceil(sg2 * 3), k2: number[] = []; let s2 = 0;
  for (let j = -R2; j <= R2; j++) { const w = Math.exp(-j * j / (2 * sg2 * sg2)); k2.push(w); s2 += w; }
  for (let i = 0; i < N; i++) { let a = 0; for (let j = -R2; j <= R2; j++) a += un[Math.min(N - 1, Math.max(0, i + j))] * k2[j + R2]; YAW[i] = a / s2; }
  for (let i = 0; i < N; i++) {
    if (i) PH[i] = PH[i - 1] + dt * S[i] / strideAt(S[i]); // gait cycles (one cycle = two steps)
    const b = Math.min(N - 1, i + 4), a = Math.max(0, i - 4);
    LEAN[i] = clamp((S[b] - S[a]) / ((b - a) * dt) * 0.02, -0.12, 0.14);
    TURN[i] = clamp((YAW[b] - YAW[a]) / ((b - a) * dt) * 0.08, -0.3, 0.3);
  }
  const at = (A: Float64Array, t: number) => { const f = clamp((t - t0) / dt, 0, N - 1), i = Math.floor(f), j = Math.min(N - 1, i + 1); return lerp(A[i], A[j], f - i); };
  return (t: number) => ({ x: at(X, t), y: at(Y, t), speed: at(S, t), ph: at(PH, t), yaw: at(YAW, t), lean: at(LEAN, t), turn: at(TURN, t) });
}
