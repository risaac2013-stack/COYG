// Telestrator marks that live on the pitch: rings, ribbons (arrows), the ball's flight, a vision cone,
// zones, ghosts and the burning fuse. All built in pitch coordinates and drawn through the same camera.
import * as THREE from 'three';
import { W, C } from './world';
import { clamp, smooth } from './track';

const basic = (color: string, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });

export class Ring {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; under: THREE.Mesh;
  constructor(scene: THREE.Scene, color: string, public r = 0.85) {
    this.mat = basic(color, 0.95); this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.rotation.x = -Math.PI / 2; this.mesh.renderOrder = 3;
    this.under = new THREE.Mesh(new THREE.CircleGeometry(r * 0.95, 48), basic(color, r > 2 ? 0.07 : 0.16)); this.under.rotation.x = -Math.PI / 2; this.under.renderOrder = 2;
    scene.add(this.mesh); scene.add(this.under);
  }
  set(x: number, y: number, k: number, opacity = 1, t = 0) {
    const vis = k > 0.001 && opacity > 0.001; this.mesh.visible = this.under.visible = vis; if (!vis) return;
    const kk = smooth(k), pulse = 1 + 0.04 * Math.sin(t * 5);
    this.mesh.geometry.dispose(); this.mesh.geometry = new THREE.RingGeometry(this.r * 0.8 * pulse, this.r * pulse, 64, 1, Math.PI / 2, Math.PI * 2 * kk);
    const p = W(x, y, 0.03); this.mesh.position.copy(p); this.under.position.copy(W(x, y, 0.025));
    this.mat.opacity = 0.95 * opacity; (this.under.material as THREE.MeshBasicMaterial).opacity = (this.r > 2 ? 0.07 : 0.16) * opacity * kk;
  }
}

// a flat ribbon along a path on the ground (or in the air), drawn on with k, optional dashes and arrowhead
export class Ribbon {
  mesh: THREE.Mesh; shadow: THREE.Mesh; mat: THREE.MeshBasicMaterial;
  constructor(scene: THREE.Scene, color: string, public width = 0.42, public dashed = false, public head = true) {
    this.mat = basic(color, 0.96); this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.renderOrder = 4;
    this.shadow = new THREE.Mesh(new THREE.BufferGeometry(), basic('#000000', 0.35)); this.shadow.renderOrder = 3;
    scene.add(this.shadow); scene.add(this.mesh);
  }
  set(pts: THREE.Vector3[], k: number, opacity = 1) {
    const vis = k > 0.001 && pts.length > 1 && opacity > 0.001; this.mesh.visible = this.shadow.visible = vis; if (!vis) return;
    this.mesh.geometry.dispose(); this.shadow.geometry.dispose();
    this.mesh.geometry = strip(pts, k, this.width, this.dashed, this.head); this.shadow.geometry = strip(pts.map(p => new THREE.Vector3(p.x, Math.max(0.012, p.y - 0.004), p.z)), k, this.width * 1.6, false, this.head);
    this.mat.opacity = 0.96 * opacity; (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.32 * opacity;
  }
}
function strip(pts: THREE.Vector3[], k: number, w: number, dashed: boolean, head: boolean) {
  // resample by length
  const L: number[] = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = L[L.length - 1], end = total * clamp(k), hl = head ? Math.min(1.6, total * 0.25) : 0;
  const at = (d: number) => { let i = 1; while (i < L.length - 1 && L[i] < d) i++; const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return pts[i - 1].clone().lerp(pts[i], clamp(f)); };
  const pos: number[] = []; const step = 0.25, bodyEnd = Math.max(0, end - hl * 0.8);
  const side = (a: THREE.Vector3, b: THREE.Vector3) => { const d = b.clone().sub(a); d.y = 0; d.normalize(); return new THREE.Vector3(-d.z, 0, d.x); };
  const quad = (a: THREE.Vector3, b: THREE.Vector3, wa: number, wb: number) => {
    const s = side(a, b), a1 = a.clone().addScaledVector(s, wa / 2), a2 = a.clone().addScaledVector(s, -wa / 2), b1 = b.clone().addScaledVector(s, wb / 2), b2 = b.clone().addScaledVector(s, -wb / 2);
    pos.push(a1.x, a1.y, a1.z, a2.x, a2.y, a2.z, b1.x, b1.y, b1.z, a2.x, a2.y, a2.z, b2.x, b2.y, b2.z, b1.x, b1.y, b1.z);
  };
  for (let d = 0; d < bodyEnd - 1e-6; d += step) {
    if (dashed && Math.floor(d / 1.1) % 2 === 1) continue;
    quad(at(d), at(Math.min(bodyEnd, d + step)), w, w);
  }
  if (head && end > hl * 0.5) {
    const a = at(Math.max(0, end - hl)), b = at(end), s = side(a, b);
    const l = a.clone().addScaledVector(s, w * 1.5), r = a.clone().addScaledVector(s, -w * 1.5);
    pos.push(l.x, l.y, l.z, r.x, r.y, r.z, b.x, b.y, b.z);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}

// a fan on the ground: what a player can see
export class Cone {
  mesh: THREE.Mesh; edge: THREE.Mesh; mat: THREE.MeshBasicMaterial;
  constructor(scene: THREE.Scene, color = C.y) {
    this.mat = basic(color, 0.28); this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.renderOrder = 2; scene.add(this.mesh);
    this.edge = new THREE.Mesh(new THREE.BufferGeometry(), basic(color, 0.9)); this.edge.renderOrder = 3; scene.add(this.edge);
  }
  set(x: number, y: number, dir: number, k: number, half = 0.42, R = 13) {
    const vis = k > 0.001; this.mesh.visible = this.edge.visible = vis; if (!vis) return;
    const r = R * smooth(k), n = 32, pos: number[] = [], ep: number[] = [];
    const o = W(x, y, 0.04);
    for (let i = 0; i < n; i++) {
      const a0 = dir - half + (2 * half) * i / n, a1 = dir - half + (2 * half) * (i + 1) / n;
      const p0 = W(x + Math.cos(a0) * r, y + Math.sin(a0) * r, 0.04), p1 = W(x + Math.cos(a1) * r, y + Math.sin(a1) * r, 0.04);
      pos.push(o.x, o.y, o.z, p0.x, p0.y, p0.z, p1.x, p1.y, p1.z);
    }
    for (const a of [dir - half, dir + half]) {
      const p = W(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.05), s = new THREE.Vector3(-(p.z - o.z), 0, p.x - o.x).normalize().multiplyScalar(0.09);
      ep.push(o.x + s.x, 0.05, o.z + s.z, o.x - s.x, 0.05, o.z - s.z, p.x + s.x, 0.05, p.z + s.z, o.x - s.x, 0.05, o.z - s.z, p.x - s.x, 0.05, p.z - s.z, p.x + s.x, 0.05, p.z + s.z);
    }
    this.mesh.geometry.dispose(); this.edge.geometry.dispose();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); this.mesh.geometry = g;
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); this.edge.geometry = e;
  }
}

export class Zone {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial;
  constructor(scene: THREE.Scene, color: string, poly: [number, number][]) {
    const shape = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x - 52.5, -(34 - y))));
    const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2);
    this.mat = basic(color, 0); this.mesh = new THREE.Mesh(g, this.mat); this.mesh.position.y = 0.02; this.mesh.renderOrder = 1; scene.add(this.mesh);
  }
  set(op: number) { this.mesh.visible = op > 0.001; this.mat.opacity = op; }
}

// the fuse: a braided cord along a path, burnt behind the spark, with a glowing spark sprite
export class Fuse {
  cord: THREE.Mesh; burnt: THREE.Mesh; spark: THREE.Sprite; glow: THREE.Sprite;
  constructor(scene: THREE.Scene, public pts: THREE.Vector3[]) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 16; const g = c.getContext('2d')!;
    g.fillStyle = '#FBF1D2'; g.fillRect(0, 0, 64, 16); g.strokeStyle = '#E6D29C'; g.lineWidth = 3; for (let x = -16; x < 80; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 16, 16); g.stroke(); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
    this.cord = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, emissive: new THREE.Color('#FFE6A0'), emissiveIntensity: 0.55 }));
    this.burnt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: '#3A2418', roughness: 1, emissive: new THREE.Color('#FF6A2D'), emissiveIntensity: 0.55 }));
    scene.add(this.cord); scene.add(this.burnt);
    const sc = document.createElement('canvas'); sc.width = sc.height = 128; const s = sc.getContext('2d')!;
    const rg = s.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(255,255,240,1)'); rg.addColorStop(0.18, 'rgba(255,212,0,0.95)'); rg.addColorStop(0.45, 'rgba(255,122,61,0.35)'); rg.addColorStop(1, 'rgba(255,90,40,0)');
    s.fillStyle = rg; s.fillRect(0, 0, 128, 128);
    s.strokeStyle = 'rgba(255,230,150,0.9)'; s.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; s.beginPath(); s.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14); s.lineTo(64 + Math.cos(a) * (i % 2 ? 40 : 58), 64 + Math.sin(a) * (i % 2 ? 40 : 58)); s.stroke(); }
    const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
    this.spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.45 }));
    this.spark.renderOrder = this.glow.renderOrder = 10; scene.add(this.glow); scene.add(this.spark);
  }
  set(show: number, burn: number, t: number) {
    const vis = show > 0.001; this.cord.visible = this.burnt.visible = this.spark.visible = this.glow.visible = vis; if (!vis) return;
    const n = this.pts.length, cut = Math.max(1, Math.min(n - 1, Math.round(burn * (n - 1))));
    const curve = (a: number, b: number) => new THREE.CatmullRomCurve3(this.pts.slice(a, b + 1));
    this.cord.geometry.dispose(); this.burnt.geometry.dispose();
    const shown = Math.max(2, Math.round(show * (n - 1)));
    if (shown - cut >= 1) { const g = new THREE.TubeGeometry(curve(cut, Math.max(cut + 1, shown)), Math.max(8, (shown - cut) * 2), 0.42, 8, false); this.cord.geometry = g; (this.cord.material as THREE.MeshStandardMaterial).map!.repeat.set((shown - cut) * 0.5, 1); }
    else this.cord.geometry = new THREE.BufferGeometry();
    this.burnt.geometry = cut >= 1 && burn > 0.001 ? new THREE.TubeGeometry(curve(0, cut), Math.max(8, cut * 2), 0.3, 6, false) : new THREE.BufferGeometry();
    const p = this.pts[cut], fl = 1 + 0.18 * Math.sin(t * 31) + 0.12 * Math.sin(t * 47);
    this.spark.visible = this.glow.visible = burn > 0.001 && burn < 0.999 && vis;
    this.spark.position.copy(p).add(new THREE.Vector3(0, 0.3, 0)); this.spark.scale.setScalar(7 * fl);
    this.glow.position.copy(this.spark.position); this.glow.scale.setScalar(18 * fl);
  }
}
