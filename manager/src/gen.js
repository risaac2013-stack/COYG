import { MANAGER_NAMES, STYLES } from './data.js';
import { LEAGUES, CLUBS } from './clubs.js';
import { genPlayer, marketWage, value, rawAt, wageAt, ageValueMult, contractMult, POS_VALUE } from './player.js';
import REAL from './real.json' with { type: 'json' };
import { rnd, rint, pick, shuffle, clamp, uid, gauss } from './util.js';

export const START_YEAR = 2026;
export const ovrForRep = (rep) => 41 + rep * 0.43;
const country = (c) => LEAGUES[c.lg].cc;

const SQUAD_TEMPLATE = ['GB', 'GB', 'DC', 'DC', 'DC', 'DC', 'DD', 'DD', 'DG', 'DG', 'MDC', 'MDC', 'MC', 'MC', 'MC', 'MOC', 'AG', 'AG', 'AD', 'AD', 'BU', 'BU'];
const USER_EXTRA = ['GB', 'MC', 'BU'];

export function genSquad(club, season, size = 22) {
  const base = ovrForRep(club.rep);
  const tpl = size > 22 ? [...SQUAD_TEMPLATE, ...USER_EXTRA] : SQUAD_TEMPLATE;
  const out = [];
  const seen = {};
  tpl.forEach((pos) => {
    seen[pos] = (seen[pos] || 0) + 1;
    const starter = seen[pos] <= ({ GB: 1, DC: 2, BU: 1, MC: 2 }[pos] || 1);
    let target = starter ? base + gauss(1.5, 3) : base - rnd(2, 8);
    let age;
    if (!starter && Math.random() < 0.35) { age = rint(18, 21); target -= rnd(0, 4); }
    const p = genPlayer({ pos, target, age, club: club.id, country: country(club) });
    p.at = club.id;
    p.until = season + rint(0, 3);
    p.wage = Math.round(marketWage(p) * rnd(0.85, 1.12) / 50) * 50;
    p.joined = season - rint(0, 4);
    p.book = 0; p.amort = 0;
    out.push(p);
  });
  return out;
}

// ---------- Effectifs réels (transfermarkt-datasets, saison 2025/26) ----------
const T0 = 20260713; // début de la première saison
const ageAt = (dob) => Math.floor((T0 - dob) / 10000);
// Marge de progression attendue selon l'âge
const GAP = [15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 13, 11, 9, 7, 5, 4, 3, 2, 1];
// Note déduite de la valeur : on inverse la formule de value() pour retomber sur la valeur réelle
export function ratingFromValue(v, age, pos, yrs) {
  let gap = age < GAP.length ? GAP[age] : 0;
  if (age <= 21 && v >= 4e7) gap *= 0.75;
  const base = v / (POS_VALUE[pos] || 1) / contractMult(yrs);
  let o = 45 + 5.6 * Math.log(base / (1e5 * ageValueMult(age, gap)));
  o = clamp(o + gauss(0, 0.8), 44, 91);
  const pot = gap ? clamp(Math.round(o + gap + gauss(0, 2)), Math.round(o), 95) : Math.round(o);
  return { o, pot };
}
export function realPlayer([fn, ln, dob, pos, nat, val, endY, foot], club, season = 1) {
  const age = ageAt(dob);
  const until = endY > 2026 ? Math.min(5, endY - 2026) : rint(1, 2);
  const { o, pot } = ratingFromValue(val, age, pos, until - season + 1);
  const p = genPlayer({ pos, target: o, age, pot, club: club.id });
  Object.assign(p, { fn, ln, nat, foot, real: 1, at: club.id, until, joined: season - rint(0, 3), book: 0, amort: 0 });
  p.wage = Math.round(marketWage(p) * rnd(0.85, 1.15) / 50) * 50;
  return p;
}
export function realSquad(club, season = 1) {
  const rows = REAL[`${club.lg}:${club.short}`];
  if (!rows) return null;
  const out = rows.map((r) => realPlayer(r, club, season));
  // compléter un effectif trop court (gardiens d'abord)
  const need = [['GB', 2], ['DC', 3], ['DD', 1], ['DG', 1], ['MC', 2], ['MDC', 1], ['BU', 2], ['AG', 1], ['AD', 1]];
  const lvl = teamLevel(out);
  for (const [pos, n] of need) {
    while (out.filter((p) => p.pos === pos).length < n || (out.length < 21 && pos === 'MC')) {
      const p = genPlayer({ pos, target: lvl - rnd(4, 9), club: club.id, country: country(club) });
      Object.assign(p, { at: club.id, until: season + rint(0, 2), joined: season, book: 0, amort: 0 });
      out.push(p);
      if (out.length >= 25) break;
    }
  }
  return out;
}

export function genYouth(club, season, count, level) {
  const out = [];
  const base = 38 + level * 3.2 + (club.rep - 50) * 0.12;
  const posPool = ['GB', 'DC', 'DC', 'DD', 'DG', 'MDC', 'MC', 'MC', 'MOC', 'AG', 'AD', 'BU', 'BU'];
  for (let i = 0; i < count; i++) {
    const age = rint(15, 17);
    const target = base + gauss(0, 4);
    const potBoost = 10 + level * 3 + gauss(0, 7) + (Math.random() < 0.07 + level * 0.015 ? rnd(8, 16) : 0);
    const p = genPlayer({ pos: pick(posPool), target, age, club: club.id, country: country(club), youth: true, pot: target + Math.max(4, potBoost) + (17 - age) * 2.5 });
    p.at = club.id;
    p.wage = 300 + level * 150;
    p.until = season + 2;
    p.role = 'espoir';
    p.joined = season;
    out.push(p);
  }
  return out;
}

export function roundRobin(ids) {
  const n = ids.length;
  const arr = [...ids];
  const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i], b = arr[n - 1 - i];
      pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    arr.splice(1, 0, arr.pop());
  }
  const second = rounds.map((rd) => rd.map(([a, b]) => [b, a]));
  return [...rounds, ...second];
}

export function newWorld({ demo = false } = {}) {
  const clubs = {};
  const players = {};
  const leagues = {};
  for (const lg in LEAGUES) {
    leagues[lg] = { clubs: [] };
    for (const row of CLUBS[lg]) {
      const c = makeClub(row, lg);
      clubs[c.id] = c;
      leagues[lg].clubs.push(c.id);
    }
  }
  const season = 1;
  for (const cid in clubs) {
    const c = clubs[cid];
    const real = realSquad(c, season);
    if (real) {
      for (const p of real) players[p.id] = p;
      // la réputation suit à moitié la force réelle de l'effectif
      c.rep = clamp(Math.round((c.rep + (teamLevel(real) - 41) / 0.43) / 2), 40, 95);
      c.fac = { train: facLevel(c.rep), youth: clamp(facLevel(c.rep) + rint(-1, 1), 1, 5) };
      c.balance = Math.round(refBill(c.rep) * 52 * rnd(0.35, 0.6) / 1e5) * 1e5;
      continue;
    }
    if (!LEAGUES[c.lg].sim) continue;
    for (const p of genSquad(c, season, 22)) players[p.id] = p;
  }
  for (let i = 0; i < 90; i++) {
    const p = genPlayer({ pos: pick(['GB', 'DC', 'DD', 'DG', 'MDC', 'MC', 'MOC', 'AG', 'AD', 'BU']), target: rnd(56, 74) });
    p.club = null; p.at = null; p.until = 0;
    players[p.id] = p;
  }
  return { clubs, players, leagues, season, demo };
}

// Masse salariale de référence pour un niveau de club (€/semaine)
export const refBill = (rep) => 22 * wageAt(ovrForRep(rep) - 0.5);
export const facLevel = (rep) => clamp(Math.round((rep - 38) / 11), 1, 5);

export function makeClub([name, short, c1, c2, rep, cap], lg) {
  const L = LEAGUES[lg];
  const id = 'c' + short + lg.slice(0, 2).toLowerCase() + Math.floor(Math.random() * 1296).toString(36);
  const fac = facLevel(rep);
  return {
    id, name, short, colors: [c1, c2], rep, lg, cap,
    fac: { train: fac, youth: clamp(fac + rint(-1, 1), 1, 5) },
    balance: Math.round(refBill(rep) * 52 * rnd(0.35, 0.6) / 1e5) * 1e5,
    tBudget: 0, wCap: 0, mgr: pick(MANAGER_NAMES), style: pick(Object.keys(STYLES)),
    formation: pick(['4-4-2', '4-3-3', '4-2-3-1', '4-4-2', '4-3-3', '3-5-2', '4-1-4-1']), fam: 75, coh: 65,
    ticket: Math.round(L.ticket * (0.75 + (rep - 50) / 110)),
  };
}

export function squadValue(players) { return players.reduce((s, p) => s + value(p), 0); }
export function teamLevel(players) {
  const top = players.filter((p) => !p.youth).map((p) => rawAt(p, p.pos)).sort((a, b) => b - a).slice(0, 14);
  return top.length ? top.reduce((a, b) => a + b, 0) / top.length : 0;
}
