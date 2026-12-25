// The stadium, drawn in The Gunners Fuse palette: a deep night pitch with mowing stripes, chalk lines,
// goals with nets that bulge, dark stands with a speckled crowd, floodlight glows and our own boards.
import * as THREE from 'three';

export const C = { ink: '#0C1411', chalk: '#F4F1E8', y: '#FFD400', cy: '#3FD8FF', red: '#FF3B30', brand: '#EF4135' };
// pitch coords (x along length, y across, h up) -> world (X right, Y up, Z towards the near side)
export const W = (x: number, y: number, h = 0) => new THREE.Vector3(x - 52.5, h, 34 - y);

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, aniso = 8) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.anisotropy = aniso; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}

export type WorldRefs = { scene: THREE.Scene; key: THREE.DirectionalLight; fill: THREE.DirectionalLight; hemi: THREE.HemisphereLight; nets: { mesh: THREE.Mesh; base: Float32Array; goalX: number }[]; ball: THREE.Group; ballSpin: THREE.Mesh; ballGlow: THREE.Mesh };

export function buildWorld(): WorldRefs {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0A110E');
  scene.fog = new THREE.Fog('#0A110E', 170, 420);

  // ---- grass + lines in one big texture (125 x 88 m around the 105 x 68 pitch)
  const PW = 125, PH = 88, S = 32; // px per metre
  const tex = canvasTex(PW * S, PH * S, g => {
    const ox = 10 * S, oy = 10 * S;
    for (let i = 0; i < 25; i++) { g.fillStyle = i % 2 ? '#2B5E39' : '#275634'; g.fillRect(i * 5 * S, 0, 5 * S + 1, PH * S); }
    // fine grain
    const rnd = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < 90000; i++) { g.fillStyle = `rgba(${rnd(i) > 0.5 ? '255,255,255' : '0,0,0'},${0.025 + rnd(i + 7) * 0.03})`; g.fillRect(rnd(i + 1) * PW * S, rnd(i + 2) * PH * S, 2 + rnd(i + 3) * 3, 2 + rnd(i + 4) * 3); }
    const vg = g.createRadialGradient(PW * S / 2, PH * S / 2, PH * S * 0.25, PW * S / 2, PH * S / 2, PW * S * 0.62);
    vg.addColorStop(0, 'rgba(255,255,230,0.05)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = vg; g.fillRect(0, 0, PW * S, PH * S);
    g.strokeStyle = 'rgba(244,241,232,0.92)'; g.lineWidth = 0.12 * S; g.lineCap = 'round';
    const P = (x: number, y: number) => [ox + x * S, oy + (68 - y) * S] as const;
    const line = (pts: [number, number][]) => { g.beginPath(); pts.forEach(([x, y], i) => { const [a, b] = P(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.stroke(); };
    line([[0, 0], [105, 0], [105, 68], [0, 68], [0, 0]]); line([[52.5, 0], [52.5, 68]]);
    const arc = (cx: number, cy: number, r: number, a0 = 0, a1 = Math.PI * 2) => { const [a, b] = P(cx, cy); g.beginPath(); g.arc(a, b, r * S, a0, a1); g.stroke(); };
    arc(52.5, 34, 9.15);
    for (const [gx, d] of [[0, 1], [105, -1]] as [number, number][]) {
      line([[gx, 13.84], [gx + d * 16.5, 13.84], [gx + d * 16.5, 54.16], [gx, 54.16]]);
      line([[gx, 24.84], [gx + d * 5.5, 24.84], [gx + d * 5.5, 43.16], [gx, 43.16]]);
      const [px, py] = P(gx + d * 11, 34); g.fillStyle = 'rgba(244,241,232,0.92)'; g.beginPath(); g.arc(px, py, 0.2 * S, 0, 7); g.fill();
      const a = Math.acos(5.5 / 9.15); if (d === 1) arc(gx + 11, 34, 9.15, -a, a); else arc(gx - 11, 34, 9.15, Math.PI - a, Math.PI + a);
    }
    { const [px, py] = P(52.5, 34); g.fillStyle = 'rgba(244,241,232,0.92)'; g.beginPath(); g.arc(px, py, 0.22 * S, 0, 7); g.fill(); }
    for (const [cx, cy, a0] of [[0, 0, -Math.PI / 2], [105, 0, Math.PI], [0, 68, 0], [105, 68, Math.PI / 2]] as [number, number, number][]) arc(cx, cy, 1, a0, a0 + Math.PI / 2);
  }, 16);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 }));
  grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  // dark apron to the stands
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(420, 360), new THREE.MeshStandardMaterial({ color: '#0E1714', roughness: 1 }));
  apron.rotation.x = -Math.PI / 2; apron.position.y = -0.02; apron.receiveShadow = true; scene.add(apron);

  // ---- boards with our name
  const boardTex = canvasTex(4096, 128, g => {
    g.fillStyle = '#0C1411'; g.fillRect(0, 0, 4096, 128);
    g.font = '700 70px Quicksand'; g.textBaseline = 'middle';
    for (let x = 30, i = 0; x < 4096; i++) { const s = i % 2 ? 'The spark before the shot.' : 'The Gunners Fuse'; g.fillStyle = i % 2 ? 'rgba(244,241,232,0.8)' : '#FFD400'; g.fillText(s, x, 66); x += g.measureText(s).width + 120; }
  });
  boardTex.wrapS = THREE.RepeatWrapping;
  const boardMat = new THREE.MeshBasicMaterial({ map: boardTex, toneMapped: false, color: '#c9c9c9' });
  const addBoard = (len: number, pos: THREE.Vector3, ry: number) => { const t = boardTex.clone(); t.repeat.set(len / 40, 1); t.needsUpdate = true; const m = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.9), boardMat.clone()); (m.material as THREE.MeshBasicMaterial).map = t; m.position.copy(pos); m.rotation.y = ry; scene.add(m); };
  addBoard(105, W(52.5, -4.5, 0.45), 0); addBoard(105, W(52.5, 72.5, 0.45), Math.PI);
  addBoard(68, W(-4.5, 34, 0.45), Math.PI / 2); addBoard(68, W(109.5, 34, 0.45), -Math.PI / 2);

  // ---- stands: tiered dark blocks with a speckled crowd
  const crowdTex = canvasTex(1024, 512, g => {
    g.fillStyle = '#0D1512'; g.fillRect(0, 0, 1024, 512);
    const rnd = (n: number) => { const x = Math.sin(n * 78.233) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < 16000; i++) { const r = rnd(i); g.fillStyle = r < 0.5 ? 'rgba(190,20,26,0.42)' : r < 0.72 ? 'rgba(244,241,232,0.22)' : 'rgba(10,14,12,0.6)'; g.fillRect(rnd(i + 1) * 1024, rnd(i + 2) * 512, 3, 4); }
    for (let y = 0; y < 512; y += 16) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, y, 1024, 3); }
  });
  crowdTex.wrapS = crowdTex.wrapT = THREE.RepeatWrapping;
  const standMat = new THREE.MeshStandardMaterial({ map: crowdTex, roughness: 1, emissive: new THREE.Color('#ffffff'), emissiveMap: crowdTex, emissiveIntensity: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: '#101915', roughness: 1 });
  const strip = new THREE.MeshBasicMaterial({ color: '#FFF4DC', toneMapped: false });
  // one side of the bowl, built along local +x, facing local +z (towards the pitch), then placed
  const side = (len: number, at: THREE.Vector3, ry: number) => {
    const g = new THREE.Group();
    const tiers: [number, number, number, number][] = [[2, 1.2, 14, 0.52], [16, 9.5, 14, 0.6], [30, 19, 12, 0.66]]; // back distance, base height, depth, rake
    tiers.forEach(([d, h, dep, rk], i) => {
      const t = crowdTex.clone(); t.repeat.set(len / 14, dep / 7); t.needsUpdate = true;
      const m = standMat.clone(); m.map = t; m.emissiveMap = t;
      const slope = new THREE.Mesh(new THREE.PlaneGeometry(len - i * 4, dep / Math.cos(rk)), m);
      slope.rotation.x = -(Math.PI / 2 - rk); slope.position.set(0, h + Math.tan(rk) * dep / 2, -d - dep / 2); g.add(slope);
      const lip = new THREE.Mesh(new THREE.BoxGeometry(len - i * 4, 1.0, 0.6), dark); lip.position.set(0, h + 0.2, -d + 0.2); g.add(lip);
    });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(len + 10, 40), dark); back.position.set(0, 20, -44); g.add(back);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(len + 10, 0.8, 30), dark); roof.position.set(0, 36, -24); roof.rotation.x = -0.1; g.add(roof);
    const light = new THREE.Mesh(new THREE.BoxGeometry(len - 6, 0.35, 0.35), strip); light.position.set(0, 34.2, -9.6); g.add(light);
    g.position.copy(at); g.rotation.y = ry; scene.add(g);
  };
  side(150, W(52.5, -8, 0), Math.PI); side(150, W(52.5, 76, 0), 0); side(112, W(-9, 34, 0), Math.PI / 2); side(112, W(114, 34, 0), -Math.PI / 2);
  // roof lip glow (floodlights)
  const glowTex = canvasTex(256, 256, g => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,248,230,1)'); r.addColorStop(0.25, 'rgba(255,240,210,0.45)'); r.addColorStop(1, 'rgba(255,240,210,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
  for (const [x, y] of [[-14, -16], [119, -16], [-14, 84], [119, 84], [52.5, -24], [52.5, 92]] as [number, number][]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.85 }));
    sp.position.copy(W(x, y, 30)); sp.scale.setScalar(26); scene.add(sp);
  }

  // ---- goals
  const post = new THREE.MeshStandardMaterial({ color: '#F4F4F2', roughness: 0.35 });
  const netTex = canvasTex(128, 128, g => { g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(240,240,236,0.5)'; g.lineWidth = 2; for (let i = 0; i <= 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }, 4);
  netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping;
  const nets: WorldRefs['nets'] = [];
  for (const [gx, d] of [[0, -1], [105, 1]] as [number, number][]) {
    const grp = new THREE.Group();
    const cyl = (len: number) => new THREE.CylinderGeometry(0.06, 0.06, len, 12);
    const p1 = new THREE.Mesh(cyl(2.44), post); p1.position.copy(W(gx, 34 - 3.66, 1.22)); grp.add(p1);
    const p2 = new THREE.Mesh(cyl(2.44), post); p2.position.copy(W(gx, 34 + 3.66, 1.22)); grp.add(p2);
    const bar = new THREE.Mesh(cyl(7.44), post); bar.rotation.x = Math.PI / 2; bar.position.copy(W(gx, 34, 2.44)); grp.add(bar);
    [p1, p2, bar].forEach(m => (m.castShadow = true));
    const nm = (w: number, h: number, rep: [number, number]) => { const t = netTex.clone(); t.repeat.set(...rep); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.8, alphaTest: 0.05 }); };
    // back net (deformable)
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.44, 24, 10), nm(7.32, 2.44, [16, 5]));
    back.position.copy(W(gx + d * 2.0, 34, 1.22)); back.rotation.y = Math.PI / 2; grp.add(back);
    nets.push({ mesh: back, base: Float32Array.from((back.geometry.attributes.position.array as Float32Array)), goalX: gx });
    const top = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 7.32), nm(2, 7.32, [4, 16])); top.rotation.x = -Math.PI / 2; top.position.copy(W(gx + d * 1.0, 34, 2.44)); grp.add(top);
    for (const sy of [34 - 3.66, 34 + 3.66]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.44), nm(2, 2.44, [4, 5])); sd.position.copy(W(gx + d * 1.0, sy, 1.22)); grp.add(sd); }
    scene.add(grp);
  }

  // ---- ball
  const ballTex = canvasTex(512, 256, g => {
    g.fillStyle = '#F7F6F2'; g.fillRect(0, 0, 512, 256);
    const rnd = (n: number) => { const x = Math.sin(n * 39.77) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < 14; i++) { const x = (i % 7) * 74 + (i > 6 ? 37 : 0), y = i > 6 ? 175 : 70; g.fillStyle = i % 3 ? '#1A1C20' : '#FFD400'; g.beginPath(); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + rnd(i); g.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 26); } g.closePath(); g.fill(); }
  });
  const ball = new THREE.Group();
  const ballSpin = new THREE.Mesh(new THREE.SphereGeometry(0.11, 28, 20), new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.35 }));
  ballSpin.castShadow = true; ball.add(ballSpin); scene.add(ball);
  const ballGlow = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 40), new THREE.MeshBasicMaterial({ color: C.y, transparent: true, opacity: 0.0, depthWrite: false, toneMapped: false }));
  ballGlow.rotation.x = -Math.PI / 2; scene.add(ballGlow);

  // ---- light: night floodlights, cool sky, a key that casts the shadows
  const hemi = new THREE.HemisphereLight('#D6E6FF', '#1B2C20', 0.85); scene.add(hemi);
  const key = new THREE.DirectionalLight('#FFF3DE', 2.6);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025;
  const sc = key.shadow.camera as THREE.OrthographicCamera; sc.left = -22; sc.right = 22; sc.top = 22; sc.bottom = -22; sc.near = 1; sc.far = 160;
  scene.add(key); scene.add(key.target);
  const fill = new THREE.DirectionalLight('#9EC3FF', 0.7); scene.add(fill); scene.add(fill.target);
  return { scene, key, fill, hemi, nets, ball, ballSpin, ballGlow };
}

export function bulgeNet(w: WorldRefs, k: number, at: { y: number; z: number }) {
  const n = w.nets[1]; const pos = n.mesh.geometry.attributes.position as THREE.BufferAttribute;
  const arr = pos.array as Float32Array;
  // plane local coords: x across (width 7.32), y up (2.44); local z pushes out of the goal after rotation.y = PI/2
  const cx = at.y - 34, cy = at.z - 1.22;
  for (let i = 0; i < arr.length; i += 3) {
    const x = n.base[i], y = n.base[i + 1], d = Math.hypot(x - cx, (y - cy) * 1.3);
    arr[i + 2] = n.base[i + 2] + k * 0.9 * Math.exp(-d * d / 2.2);
  }
  pos.needsUpdate = true;
}
