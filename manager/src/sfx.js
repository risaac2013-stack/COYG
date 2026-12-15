// Sons du jeu : décodés une fois via Web Audio, coupables depuis les réglages.
// Bruitages générés avec ElevenLabs (effets sonores), compressés en mono.
import whistle from '../assets/sfx/whistle.mp3';
import whistleEnd from '../assets/sfx/whistle_end.mp3';
import cheer from '../assets/sfx/cheer.mp3';
import groan from '../assets/sfx/groan.mp3';
import flash from '../assets/sfx/flash.mp3';
import chant from '../assets/sfx/chant.mp3';

const SRC = { whistle, whistleEnd, cheer, groan, flash, chant };
const VOL = { whistle: 0.45, whistleEnd: 0.5, cheer: 0.85, groan: 0.8, flash: 0.9, chant: 0.85 };
const KEY = 'vestiaire-son';

let ctx = null;
let master = null;
const bufs = {};
const decoding = {};
let enabled = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
const listeners = new Set();

export const soundOn = () => enabled;
export function setSound(v) {
  enabled = v;
  try { localStorage.setItem(KEY, v ? 'on' : 'off'); } catch {}
  if (!v) stopAll();
  listeners.forEach((f) => f(v));
}
export function onSoundChange(f) { listeners.add(f); return () => listeners.delete(f); }

function bytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

// À appeler sur un geste de l'utilisateur : le navigateur n'autorise le son qu'après
export function unlock() {
  if (!enabled) return;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      for (const k of Object.keys(SRC)) load(k);
    }
    if (ctx.state === 'suspended') ctx.resume();
  } catch {}
}

function load(k) {
  if (bufs[k] || decoding[k]) return decoding[k];
  decoding[k] = new Promise((res) => {
    ctx.decodeAudioData(bytes(SRC[k]), (b) => { bufs[k] = b; res(b); }, () => res(null));
  });
  return decoding[k];
}

const playing = new Set();
function stopAll() { for (const s of playing) { try { s.stop(); } catch {} } playing.clear(); }

export async function play(name, { delay = 0, vol = 1, max } = {}) {
  if (!enabled || !SRC[name]) return;
  unlock();
  if (!ctx) return;
  const b = bufs[name] || (await load(name));
  if (!b || !enabled) return;
  const src = ctx.createBufferSource();
  src.buffer = b;
  const g = ctx.createGain();
  const t0 = ctx.currentTime + delay;
  g.gain.value = VOL[name] * vol;
  src.connect(g).connect(master);
  src.start(t0);
  if (max && max < b.duration) {
    g.gain.setValueAtTime(VOL[name] * vol, t0 + max - 0.4);
    g.gain.linearRampToValueAtTime(0.0001, t0 + max);
    src.stop(t0 + max + 0.05);
  }
  playing.add(src);
  src.onended = () => playing.delete(src);
}
