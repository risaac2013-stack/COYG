// The Gunners Fuse — "Tzolis v United": a 3D tactical reconstruction, 9:16.
// One engine (three.js, built once) is posed for every frame from play.json; the HTML layer above it carries the
// words: captions timed to the voice, name pills and numbers projected from 3D, the score bug and the end card.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AbsoluteFill, Img, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import * as THREE from 'three';
import voice from './data/voice.json';
import { frame as drawFrame, engine, tracks, win, ball, PLAYERS } from './engine/engine';
import { loadHumans } from './engine/human';
import { loadClips } from './engine/anim';
import { cameraAt, applyCamera, playAt } from './engine/scene';
import { W, C } from './engine/world';
import { sstep, smoother } from './engine/track';

export const FPS = 30;
export const T = { open: 0, goal: 38.55, replay: 39.52, lockup: 48.2, end: 52.5 } as const;
export const JOINS: ({ at: number; len: number } | number)[] = [
  { at: 90, len: 60 }, { at: 360, len: 60 }, { at: 480, len: 48 }, { at: 645, len: 48 }, { at: 765, len: 33 }, { at: 846, len: 42 },
  { at: 942, len: 30 }, { at: 1026, len: 36 }, { at: 1095, len: 18 }, { at: 1185, len: 6 }, { at: 1266, len: 54 }, { at: 1434, len: 60 },
];
const FONT = 'Quicksand';

// ---------- fonts (must be ready before the engine paints its boards)
let fontsReady: Promise<void> | null = null;
const loadFonts = () => fontsReady ||= (async () => {
  for (const wgt of [500, 600, 700]) {
    const ff = new FontFace(FONT, `url(${staticFile(`fonts/quicksand-latin-${wgt}-normal.woff2`)}) format('woff2')`, { weight: String(wgt) });
    await ff.load(); (document.fonts as unknown as { add: (f: FontFace) => void }).add(ff);
  }
})();

// ---------- the 3D stage
const Stage: React.FC<{ S: number; w: number; h: number }> = ({ S, w, h }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('fonts + engine'));
  useEffect(() => { Promise.all([loadFonts(), loadHumans(PLAYERS.map(d => d.id)), loadClips()]).then(() => { engine(); setReady(true); continueRender(handle); }); }, [handle]);
  useLayoutEffect(() => {
    if (!ready || !ref.current) return;
    const { r } = engine();
    drawFrame(S, w, h);
    const c = ref.current; if (c.width !== w) c.width = w; if (c.height !== h) c.height = h;
    const g = c.getContext('2d')!; g.drawImage(r.domElement, 0, 0, w, h);
  }, [S, ready, w, h]);
  return <canvas ref={ref} style={{ position: 'absolute', inset: 0, width: w, height: h }} />;
};

// ---------- projection for the HTML layer (same camera, computed without GL)
const projCam = new THREE.PerspectiveCamera(42, 1080 / 1920, 0.1, 600);
function useProjector(S: number, w: number, h: number) {
  return useMemo(() => {
    const p = playAt(S);
    const shot = cameraAt({ S, p, ball: t => ball(t), player: (id, t) => tracks[id](t) });
    projCam.aspect = w / h; applyCamera(projCam, shot, S);
    const toScreen = (v: THREE.Vector3) => { const q = v.clone().project(projCam); return { x: (q.x + 1) / 2 * w, y: (1 - q.y) / 2 * h, on: q.z < 1 }; };
    return { p, toScreen, at: (id: string, hgt = 2.35) => { const s = tracks[id](p); return toScreen(W(s.x, s.y, hgt)); } };
  }, [S, w, h]);
}

// ---------- captions: the voice's words, 1-4 at a time, built word by word
type Word = { text: string; s: number; e: number };
const WORDS: Word[] = voice.beats.flatMap(b => b.words.map(([t, s, e]) => ({ text: t as string, s: b.start + (s as number), e: b.start + (e as number) })));
const KEY = /^(Tzolis|Gabriel|Five|five|Nobody|spare|Diagonal|Mainoo|Top|corner|centre-backs?|spark|shot|home|wrong|Rice|first|high\?)/;
const groups: Word[][] = [];
{
  let cur: Word[] = [];
  WORDS.forEach((wd, i) => {
    cur.push(wd);
    const next = WORDS[i + 1], gap = next ? next.s - wd.e : 9, punct = /[.,?…]$/.test(wd.text);
    if (punct || gap > 0.28 || cur.length >= 3 || cur.map(x => x.text).join(' ').length > 15) { groups.push(cur); cur = []; }
  });
  if (cur.length) groups.push(cur);
}
const Captions: React.FC<{ S: number; y: number }> = ({ S, y }) => {
  const gi = groups.findIndex((g, i) => S >= g[0].s - 0.06 && S < (groups[i + 1] ? Math.min(groups[i + 1][0].s - 0.06, g[g.length - 1].e + 0.9) : g[g.length - 1].e + 0.9));
  if (gi < 0) return null;
  const g = groups[gi];
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top: y, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '0 22px', fontFamily: FONT, fontWeight: 700, fontSize: 92, lineHeight: 1.05, letterSpacing: '-0.01em' }}>
      {g.map((wd, i) => {
        const k = smoother((S - wd.s + 0.05) / 0.16), key = KEY.test(wd.text);
        return (
          <span key={i} style={{ display: 'inline-block', opacity: k > 0.01 ? 1 : 0, transform: `translateY(${(1 - k) * 34}px) scale(${0.86 + 0.14 * k})`, color: key ? C.y : C.chalk,
            textShadow: '0 4px 0 rgba(12,20,17,0.85), 0 0 26px rgba(12,20,17,0.75), 0 0 3px rgba(12,20,17,1)' }}>{wd.text.replace(/…$/, '')}</span>
        );
      })}
    </div>
  );
};

// ---------- pills and tokens
const Pill: React.FC<{ x: number; y: number; k: number; text: string; team: 'ars' | 'mun'; size?: number; sub?: string }> = ({ x, y, k, text, team, size = 44, sub }) => {
  if (k <= 0.001) return null;
  const a = smoother(k), bg = team === 'ars' ? C.y : C.cy;
  return (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -100%) translateY(${(1 - a) * 18 - 22}px) scale(${0.7 + 0.3 * a})`, transformOrigin: '50% 100%', opacity: Math.min(1, k * 3), display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div style={{ background: bg, color: C.ink, fontFamily: FONT, fontWeight: 700, fontSize: size, padding: `${size * 0.18}px ${size * 0.5}px`, borderRadius: size, whiteSpace: 'nowrap', boxShadow: '0 10px 30px rgba(0,0,0,0.45)' }}>{text}</div>
      {sub ? <div style={{ marginTop: 8, color: C.chalk, fontFamily: FONT, fontWeight: 600, fontSize: size * 0.62, textShadow: '0 2px 10px rgba(0,0,0,0.9)', whiteSpace: 'nowrap' }}>{sub}</div> : null}
      <div style={{ width: 4, height: 26, background: bg, borderRadius: 2, marginTop: sub ? 6 : 0 }} />
    </div>
  );
};
const Token: React.FC<{ x: number; y: number; k: number; n: number; team: 'ars' | 'mun' }> = ({ x, y, k, n, team }) => {
  if (k <= 0.001) return null; const a = smoother(k);
  return <div style={{ position: 'absolute', left: x, top: y, width: 76, height: 76, marginLeft: -38, marginTop: -38, borderRadius: 38, background: team === 'ars' ? C.y : C.cy, color: C.ink, fontFamily: FONT, fontWeight: 700, fontSize: 44, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${a})`, boxShadow: '0 8px 22px rgba(0,0,0,0.5)' }}>{n}</div>;
};

// ---------- score bug
const ScoreBug: React.FC<{ S: number }> = ({ S }) => {
  const scored = S >= T.goal && S < T.replay ? 1 : S >= T.replay + 2.6 ? 1 : 0;
  const pulse = win(S, T.goal, T.goal + 1.0, 0.05, 0.6);
  const show = 1 - sstep(47.6, 48.2, S);
  const rewind = win(S, 3.0, 5.1, 0.2, 0.3), replay = win(S, T.replay, 42.1, 0.05, 0.3);
  return (
    <div style={{ position: 'absolute', left: 64, top: 236, opacity: show, transform: `translateY(${(1 - smoother(S / 0.6)) * -20}px)` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, background: 'rgba(12,20,17,0.88)', borderRadius: 22, padding: '14px 24px', fontFamily: FONT, fontWeight: 700, fontSize: 38, color: C.chalk, boxShadow: `0 0 0 ${3 * pulse}px ${C.y}` }}>
        <Img src={staticFile('brand/gunners-fuse-emblem.png')} style={{ height: 46 }} />
        <span>ARS</span>
        <span style={{ color: C.y, minWidth: 74, textAlign: 'center', transform: `scale(${1 + 0.25 * pulse})` }}>{scored} – 0</span>
        <span>MUN</span>
        <span style={{ color: 'rgba(244,241,232,0.6)', fontWeight: 600 }}>7'</span>
      </div>
      <div style={{ marginTop: 12, fontFamily: FONT, fontWeight: 600, fontSize: 28, color: 'rgba(244,241,232,0.72)', textShadow: '0 2px 8px rgba(0,0,0,0.8)' }}>
        {replay > 0.01 ? <span style={{ color: C.y, opacity: replay }}>Replay</span> : rewind > 0.01 ? <span style={{ color: C.y, opacity: rewind }}>◀◀ Rewind to the free kick</span> : 'Reconstruction · positions approximate'}
      </div>
    </div>
  );
};

// ---------- end card: an iris opens from the spark in the net
const EndCard: React.FC<{ S: number; sx: number; sy: number }> = ({ S, sx, sy }) => {
  const k = smoother((S - T.lockup) / 1.1);
  if (k <= 0) return null;
  const r = k * 2300;
  const logo = smoother((S - T.lockup - 0.35) / 0.9);
  return (
    <AbsoluteFill style={{ clipPath: `circle(${r}px at ${sx}px ${sy}px)`, background: `radial-gradient(circle at 50% 46%, #15221C 0%, ${C.ink} 62%)` }}>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 640, display: 'flex', justifyContent: 'center', transform: `translateY(${(1 - logo) * 40}px) scale(${0.92 + 0.08 * logo})`, opacity: logo > 0.01 ? 1 : 0 }}>
        <Img src={staticFile('brand/gunners-fuse-logo-ai-alpha.png')} style={{ width: 900 }} />
      </div>
    </AbsoluteFill>
  );
};

// ---------- the film
export const Film: React.FC = () => {
  const f = useCurrentFrame(), { width, height } = useVideoConfig();
  const S = f / FPS;
  const pr = useProjector(S, width, height);
  const P = (id: string, hgt?: number) => pr.at(id, hgt);
  const spark = pr.toScreen(W(105, 30.9, 1.9));
  const m = P('mainoo', 0.5);

  const pills: React.ReactNode[] = [];
  const pill = (id: string, text: string, team: 'ars' | 'mun', k: number, size?: number, sub?: string) => { if (k > 0.001) { const q = P(id); if (q.on) pills.push(<Pill key={id + text} x={q.x} y={q.y} k={k} text={text} team={team} size={size} sub={sub} />); } };
  pill('tzolis', "Tzolis 7'", 'ars', win(S, 1.55, 3.1, 0.3, 0.3), 58, 'first Arsenal goal');
  pill('white', 'Ben White', 'ars', win(S, 8.55, 11.0));
  pill('gabriel', 'Gabriel', 'ars', Math.max(win(S, 12.4, 15.9), win(S, 28.7, 30.6)));
  pill('rice', 'Declan Rice', 'ars', win(S, 23.3, 25.6));
  pill('tzolis', 'Tzolis', 'ars', Math.max(win(S, 26.6, 28.4), win(S, 31.6, 34.0)));
  pill('mainoo', 'Mainoo', 'mun', win(S, 32.0, 34.2, 0.3, 0.4));
  pill('gabriel', 'Gabriel', 'ars', win(S, 42.5, 47.4, 0.4, 0.5), 46, 'centre-back');
  const tokens: React.ReactNode[] = [];
  ['rw', 'cb2', 'st', 'gabriel', 'tzolis'].forEach((id, i) => { const q = P(id, 2.4); tokens.push(<Token key={'a' + id} x={q.x - 48} y={q.y - 20} k={sstep(16.85 + i * 0.12, 17.15 + i * 0.12, S) * win(S, 16.8, 21.3, 0.1, 0.45)} n={i + 1} team="ars" />); });
  ['u_lwb', 'u_cb', 'maguire', 'mazraoui', 'mainoo'].forEach((id, i) => { const q = P(id, 2.4); tokens.push(<Token key={'u' + id} x={q.x + 48} y={q.y - 20} k={sstep(19.07 + i * 0.07, 19.35 + i * 0.07, S) * win(S, 19.0, 21.3, 0.1, 0.45)} n={i + 1} team="mun" />); });

  // a quiet darkening around Mainoo while we show his blind side
  const vig = win(S, 31.35, 34.2, 0.3, 0.45);
  const captionY = S > T.lockup + 0.6 ? 1180 : 1330;

  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Stage S={S} w={width} h={height} />
      {vig > 0.01 ? <AbsoluteFill style={{ background: `radial-gradient(circle at ${m.x}px ${m.y}px, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 420px, rgba(5,9,8,${0.55 * vig}) 900px)` }} /> : null}
      {/* soft top/bottom shade so words always read */}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(8,13,11,0.55) 0%, rgba(8,13,11,0) 18%, rgba(8,13,11,0) 60%, rgba(8,13,11,0.5) 100%)' }} />
      {tokens}
      {pills}
      <ScoreBug S={S} />
      <EndCard S={S} sx={spark.x} sy={spark.y} />
      <Captions S={S} y={captionY} />
    </AbsoluteFill>
  );
};

export const duration = Math.round(T.end * FPS);
