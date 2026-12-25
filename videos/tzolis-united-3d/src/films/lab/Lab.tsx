// Lab: one or a few footballers on grass under the match light, to judge bodies, kits and motion close up.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame, useVideoConfig, getInputProps } from 'remotion';
import * as THREE from 'three';
import play from '../main/data/play.json';
import { loadHumans, buildHuman, Human, Kit } from '../main/engine/human';
import { loadClips, animate, strideAt, Action } from '../main/engine/anim';

type Shot = { who: string[]; mode: string; dur: number; speed?: number; act?: Action[]; cam?: [number, number, number]; tgt?: number };
const SHOTS: Shot[] = [
  { who: ['tzolis', 'mainoo', 'lammens'], mode: 'rest', dur: 1, cam: [0, 1.2, 5.5], tgt: 1.0 },
  { who: ['tzolis'], mode: 'restface', dur: 1, cam: [0.3, 1.7, 1.3], tgt: 1.65 },
  { who: ['tzolis', 'mainoo', 'gabriel'], mode: 'idle', dur: 2.5, cam: [0.4, 1.5, 4.2], tgt: 1.2 },
  { who: ['tzolis'], mode: 'face', dur: 1.5, cam: [0.25, 1.75, 1.1], tgt: 1.68 },
  { who: ['tzolis'], mode: 'run', speed: 3.2, dur: 2, cam: [3.6, 1.2, 1.5], tgt: 1.0 },
  { who: ['tzolis'], mode: 'run', speed: 6.5, dur: 2, cam: [3.6, 1.2, 1.5], tgt: 1.0 },
  { who: ['rice'], mode: 'kick', dur: 2.2, act: [{ type: 'kick', t: 1.2, clip: 'kick3' }], cam: [3.2, 1.3, 2.0], tgt: 1.0 },
  { who: ['gabriel'], mode: 'kick', dur: 2.2, act: [{ type: 'header', t: 1.2 }], cam: [3.2, 1.5, 2.2], tgt: 1.3 },
  { who: ['tzolis'], mode: 'kick', dur: 2.2, act: [{ type: 'thigh', t: 0.7 }, { type: 'volley', t: 1.3, clip: 'kick6' }], cam: [3.0, 1.3, 2.2], tgt: 1.0 },
  { who: ['lammens'], mode: 'kick', dur: 2.2, act: [{ type: 'dive', t: 1.0, side: 1 }], cam: [0.5, 1.6, 6.5], tgt: 1.0 },
];
export const labDuration = Math.round(SHOTS.reduce((s, x) => s + x.dur, 0) * 30);
const IDS = [...new Set(SHOTS.flatMap(s => s.who))];

let R: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; humans: Record<string, Human> } | null = null;
function build() {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0; r.outputColorSpace = THREE.SRGBColorSpace;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d1a12'); scene.fog = new THREE.Fog('#0d1a12', 20, 60);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: '#2f6b33', roughness: 0.95 }));
  g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g);
  scene.add(new THREE.HemisphereLight('#cfe0ff', '#2b3a22', 0.9));
  const key = new THREE.DirectionalLight('#fff4e6', 2.6); key.position.set(-6, 10, 7); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rim = new THREE.DirectionalLight('#bcd4ff', 1.4); rim.position.set(5, 6, -8); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.05, 200);
  const humans: Record<string, Human> = {};
  const teams = play.teams as Record<string, Kit>;
  for (const id of IDS) {
    const d = play.players.find(p => p.id === id)!;
    const h = buildHuman(id, teams[(d as { kit?: string }).kit ?? d.team], !!(d as { kit?: string }).kit); humans[id] = h; scene.add(h.root);
    if (0) { const sk = new THREE.SkeletonHelper(h.root); (sk.material as THREE.LineBasicMaterial).depthTest = false; (sk.material as THREE.LineBasicMaterial).linewidth = 3; scene.add(sk); }
  }
  return { r, scene, cam, humans };
}

export const Lab: React.FC = () => {
  const frame = useCurrentFrame(); const { width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('lab'));
  useEffect(() => { Promise.all([loadHumans(IDS), loadClips()]).then(() => { R ||= build(); setReady(true); continueRender(handle); }); }, [handle]);
  useLayoutEffect(() => {
    if (!ready || !R || !ref.current) return;
    let t = frame / 30, k = 0; while (k < SHOTS.length - 1 && t >= SHOTS[k].dur) { t -= SHOTS[k].dur; k++; }
    const sh = SHOTS[k];
    for (const [id, h] of Object.entries(R.humans)) {
      const i = sh.who.indexOf(id); h.root.visible = i >= 0; if (i < 0) continue;
      const sp = sh.speed ?? 0, x = (i - (sh.who.length - 1) / 2) * 1.3;
      // runners circle past the camera on the spot (treadmill): we judge the cycle, not travel
      const phase = t * sp / strideAt(sp);
      h.root.position.set(x, 0, 0); h.root.rotation.set(0, sh.mode === 'run' ? Math.PI / 2 : (sh.mode === 'face' ? 0.25 : 0), 0);
      if (sh.mode.startsWith('rest')) { h.bones.forEach(b => b.quaternion.identity()); continue; }
      animate(h, { t, speed: sp, phase, lean: 0, turn: 0, actions: sh.act ?? [], lookYaw: 0, lookPitch: 0, idle: id === 'mainoo' ? 'ready' : 'idle', seed: i * 1.7 });
    }
    const [cx, cy, cz] = sh.cam ?? [0, 1.5, 4];
    const orbit = sh.mode === 'face' ? t * 0.25 : t * 0.08;
    R.cam.position.set(cx * Math.cos(orbit) + cz * Math.sin(orbit), cy, cz * Math.cos(orbit) - cx * Math.sin(orbit));
    R.cam.aspect = width / height; R.cam.fov = sh.mode === 'face' ? 24 : 32; R.cam.updateProjectionMatrix();
    R.cam.lookAt(0, sh.tgt ?? 1, 0);
    R.r.setSize(width, height, false); R.r.render(R.scene, R.cam);
    const c = ref.current; c.width = width; c.height = height; c.getContext('2d')!.drawImage(R.r.domElement, 0, 0);
  }, [frame, ready, width, height]);
  return <AbsoluteFill><canvas ref={ref} style={{ width, height }} /></AbsoluteFill>;
};
