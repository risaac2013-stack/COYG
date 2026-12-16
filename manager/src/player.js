import { COUNTRY_REGIONS } from './clubs.js';
import { NAME_POOLS, REGION_WEIGHTS, WEIGHTS, NEAR, POS_LINE, ATTRS, PERS_WEIGHTS, AGENTS, ROLES } from './data.js';
import { rnd, rint, pick, clamp, gauss, weighted, uid, chance } from './util.js';

export const fullName = (p) => (p.fn ? `${p.fn[0]}. ${p.ln}` : p.ln);
export const longName = (p) => (p.fn ? `${p.fn} ${p.ln}` : p.ln);

export function rawAt(p, pos) {
  const w = WEIGHTS[pos];
  let s = 0;
  for (const k in w) s += p.a[k] * w[k];
  return s;
}
export function familiarity(p, pos) {
  if (p.pos === pos) return 1;
  if (pos === 'GB' || p.pos === 'GB') return 0.35;
  if (NEAR[p.pos].includes(pos)) return 0.92;
  if (POS_LINE[p.pos] === POS_LINE[pos]) return 0.84;
  return 0.7;
}
export const ovrAt = (p, pos) => rawAt(p, pos) * familiarity(p, pos);
export const ovr = (p) => Math.round(rawAt(p, p.pos));

// Valeur marchande
export function ageValueMult(age, gap) {
  if (age <= 21) return 1 + gap * 0.055;
  if (age <= 24) return 1 + gap * 0.03;
  if (age <= 27) return 1;
  if (age <= 29) return 0.82;
  if (age <= 31) return 0.58;
  if (age <= 33) return 0.34;
  return 0.18;
}
export const contractMult = (yrs) => (yrs == null ? 1 : yrs <= 1 ? 0.8 : yrs === 2 ? 0.93 : 1);
export const POS_VALUE = { GB: 0.6, DC: 0.95, DD: 0.9, DG: 0.9 };
export function value(p, season) {
  const o = rawAt(p, p.pos);
  let v = 100000 * Math.exp((o - 45) / 5.6);
  v *= ageValueMult(p.age, Math.max(0, p.pot - o));
  v *= POS_VALUE[p.pos] || 1;
  if (season != null && p.until != null) v *= contractMult(p.until - season + 1);
  if (p.inj > 6) v *= 0.85;
  const r = v >= 1e6 ? 1e5 : v >= 1e5 ? 1e4 : 1e3;
  return Math.max(10000, Math.round(v / r) * r);
}

// Salaire hebdomadaire "de marché"
export function marketWage(p) {
  const o = rawAt(p, p.pos);
  let w = wageAt(o);
  if (p.age <= 20) w *= 0.7;
  if (p.age >= 32) w *= 0.85;
  return Math.round(w / 50) * 50 + 300;
}
export const wageAt = (o) => 650 * Math.exp((o - 45) / 6.2);

export function potentialRange(p, own) {
  const err = own ? 3 : 7;
  const seed = (p.id.charCodeAt(1) + p.id.length * 13) % (err * 2 + 1) - err;
  const mid = p.pot + seed * 0.6;
  const o = ovr(p);
  return [Math.max(o, Math.round(mid - err)), Math.max(o, Math.min(99, Math.round(mid + err)))];
}
export function potStars(p, own) {
  const [lo, hi] = potentialRange(p, own);
  return clamp(((lo + hi) / 2 - 45) / 9, 0.5, 5);
}

function genName(region) {
  const r = NAME_POOLS[region];
  return { fn: pick(r.fn), ln: pick(r.ln), nat: pick(r.nat) };
}

export function genAge() {
  return weighted([[17, 3], [18, 5], [19, 7], [20, 8], [21, 9], [22, 10], [23, 10], [24, 10], [25, 10], [26, 9], [27, 9], [28, 8], [29, 7], [30, 6], [31, 5], [32, 4], [33, 3], [34, 2], [35, 1]]);
}

// Génère un joueur pour un poste et un niveau cible
export function genPlayer({ pos, target, age, pot, club = null, youth = false, country = null }) {
  age = age ?? genAge();
  const region = weighted(COUNTRY_REGIONS[country] || REGION_WEIGHTS);
  const nm = genName(region);
  const w = WEIGHTS[pos];
  const a = {};
  for (const k of ATTRS) {
    if (k === 'gar') a[k] = pos === 'GB' ? target + gauss(0, 3) : rnd(5, 18);
    else if (w[k]) a[k] = target + gauss(0, 6);
    else a[k] = target - rnd(6, 22);
  }
  if (pos === 'GB') { a.tir = rnd(10, 30); a.def = rnd(25, 45); }
  if (pos === 'BU' || pos === 'AG' || pos === 'AD' || pos === 'MOC') a.def = Math.min(a.def, target - rnd(8, 25));
  if (pos === 'DC') a.tir = Math.min(a.tir, target - rnd(10, 25));
  const p = { a };
  p.pos = pos;
  const diff = target - rawAt(p, pos);
  for (const k in w) a[k] += diff;
  for (const k of ATTRS) a[k] = Math.round(clamp(a[k], 5, 97) * 10) / 10;
  const o = rawAt(p, pos);
  if (pot == null) {
    const extra = age <= 18 ? rnd(4, 22) : age <= 21 ? rnd(2, 15) : age <= 24 ? rnd(0, 8) : age <= 27 ? rnd(0, 3) : 0;
    pot = o + extra;
  }
  pot = Math.round(clamp(Math.max(pot, o), 30, 95));
  const player = {
    id: uid('p'), ...nm, age, pos, a, pot,
    pers: weighted(PERS_WEIGHTS), agent: weighted([['raisonnable', 45], ['dur', 38], ['requin', 17]]),
    club, wage: 0, until: 0, clause: null, role: 'rotation',
    fit: rint(88, 100), mor: rint(62, 80), form: rint(52, 68), inj: 0, injName: '', susp: 0, yel: 0,
    st: { apps: 0, g: 0, as: 0, rt: 0, mins: 0 }, car: { apps: 0, g: 0, as: 0 }, hist: [],
    youth, loan: null, listed: false, ask: 0, loanListed: false,
    happy: 70, wantsLeave: false, joined: 0, book: 0, amort: 0, starts: 0, benched: 0, mood: 0,
  };
  player.wage = marketWage(player);
  return player;
}

export function expectedRole(p, squad) {
  // Rang du joueur dans son secteur (GB / D / M / A)
  const line = POS_LINE[p.pos];
  const mates = squad.filter((x) => POS_LINE[x.pos] === line && x.id !== p.id && !x.youth && !x.loan).map((x) => ovr(x));
  const o = ovr(p);
  const better = mates.filter((m) => m > o).length;
  const slots = { G: 1, D: 4, M: 4, A: 2 }[line];
  if (better === 0 && o >= (mates[0] ?? 0) + 3 && mates.length >= 2) return 'star';
  if (better < slots) return 'titulaire';
  if (better < slots + 2) return 'rotation';
  if (p.age <= 20) return 'espoir';
  return 'remplacant';
}

// Évolution hebdomadaire (joueurs du club de l'utilisateur, jeunes, prêtés)
export function ageRate(age) {
  if (age <= 18) return 1.0;
  if (age <= 20) return 0.85;
  if (age <= 22) return 0.6;
  if (age <= 24) return 0.38;
  if (age <= 26) return 0.16;
  if (age <= 28) return 0.03;
  if (age <= 30) return -0.18;
  if (age <= 32) return -0.42;
  if (age <= 34) return -0.75;
  return -1.1;
}

const FOCUS_ATTRS = {
  collectif: ['pas', 'def', 'tec'],
  physique: ['phy', 'vit'],
  technique: ['tec', 'pas', 'tir'],
  jeunes: ['tec', 'pas', 'tir', 'def', 'phy', 'vit'],
  attaque: ['tir', 'tec', 'vit'],
  defense: ['def', 'phy'],
  cpa: ['tec', 'pas', 'tir'],
  tactique: ['pas', 'def', 'tec'],
  repos: [],
};

// Calibré sur 22 semaines ; `scale` ramène à la longueur réelle de la saison
export function progressWeek(p, { focus, intensity, facility, playShare, youthBoost = 1, scale = 1 }) {
  const before = rawAt(p, p.pos);
  const ar = ageRate(p.age);
  const gap = p.pot - before;
  const persF = p.pers === 'pro' ? 1.18 : p.pers === 'volcan' ? 0.92 : 1;
  const intF = intensity === 'high' ? 1.3 : intensity === 'low' ? 0.7 : 1;
  let focusF = focus === 'repos' ? 0.15 : 1;
  if (focus === 'jeunes') focusF = p.age <= 21 ? 1.45 : 0.6;
  const facF = 0.75 + facility * 0.1; // niveau 1 à 5
  const playF = 0.6 + Math.min(1, playShare) * 0.7;
  let d;
  if (ar > 0) {
    const room = clamp(gap / 12, -0.4, 1.4);
    d = 0.2 * ar * room * persF * intF * focusF * facF * playF * youthBoost + gauss(0, 0.05);
  } else {
    d = 0.13 * ar * (p.pers === 'pro' ? 0.8 : 1) + gauss(0, 0.04);
    if (focus === 'physique') d *= 0.8;
  }
  d *= scale;
  const keys = Object.keys(WEIGHTS[p.pos]);
  const fa = FOCUS_ATTRS[focus] || [];
  for (const k of keys) {
    let m = 1;
    if (fa.includes(k)) m = 1.35;
    if (d < 0 && (k === 'vit' || k === 'phy')) m = 1.6;
    p.a[k] = clamp(p.a[k] + d * m, 5, 98);
  }
  return rawAt(p, p.pos) - before;
}

// Saut de progression soudain (l'imprévu)
export function breakthrough(p) {
  const keys = Object.keys(WEIGHTS[p.pos]);
  const amt = rnd(2.5, 6);
  for (const k of keys) p.a[k] = clamp(p.a[k] + amt * rnd(0.7, 1.3), 5, 98);
  p.pot = Math.min(97, Math.max(p.pot, Math.round(rawAt(p, p.pos)) + rint(0, 6)));
  return amt;
}

// Évolution de fin de saison pour les clubs IA (lot)
export function progressSeasonBatch(p, facility = 3, minutesShare = 0.5) {
  for (let i = 0; i < 22; i++) progressWeek(p, { focus: 'collectif', intensity: 'mid', facility, playShare: minutesShare });
}

export function demandFor(p, toClubRep, fromClubRep) {
  const ag = AGENTS[p.agent];
  let w = marketWage(p) * ag.mult;
  const repDiff = (toClubRep ?? 50) - (fromClubRep ?? 50);
  w *= clamp(1 - repDiff * 0.008, 0.82, 1.3);
  if (p.pers === 'mercenaire') w *= 1.12;
  if (p.pers === 'loyal' && toClubRep != null && p.club && fromClubRep === toClubRep) w *= 0.9;
  if (p.wage) w = Math.max(w, p.wage * (p.pers === 'loyal' ? 0.95 : 1.05));
  return Math.round(w / 50) * 50;
}

export function preferredYears(p) {
  if (p.age <= 22) return [3, 4];
  if (p.age <= 28) return [3, 5];
  if (p.age <= 31) return [2, 3];
  return [1, 2];
}

export const roleLabel = (r) => ROLES[r]?.label || r;

export function injuryName(weeks) {
  if (weeks <= 1) return pick(['Contusion', 'Gêne musculaire', 'Coup à la cheville']);
  if (weeks <= 3) return pick(['Élongation', 'Entorse légère', 'Lésion aux ischios']);
  if (weeks <= 6) return pick(['Déchirure musculaire', 'Entorse de la cheville', 'Lésion du mollet']);
  if (weeks <= 12) return pick(['Fracture du pied', 'Lésion du ménisque', 'Déchirure des adducteurs']);
  return pick(['Rupture des ligaments croisés', 'Fracture du tibia']);
}
export function rollInjuryWeeks() {
  return weighted([[1, 30], [2, 22], [3, 15], [4, 10], [6, 9], [8, 6], [12, 4], [20, 2], [30, 1]]);
}

export function isAvailable(p) { return p.inj <= 0 && p.susp <= 0 && !p.loan; }

