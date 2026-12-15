import { DIVISIONS, TEAMS_PER_DIV, clubNames, MANAGER_NAMES, STYLES } from './data.js';
import { genPlayer, marketWage, value, rawAt } from './player.js';
import { rnd, rint, pick, shuffle, clamp, uid, gauss } from './util.js';

export const START_YEAR = 2027;
export const ovrForRep = (rep) => 30 + rep * 0.55;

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
    const p = genPlayer({ pos, target, age, club: club.id });
    p.at = club.id;
    p.until = season + rint(0, 3);
    p.wage = Math.round(marketWage(p) * rnd(0.85, 1.12) / 50) * 50;
    p.joined = season - rint(0, 4);
    p.book = 0; p.amort = 0;
    out.push(p);
  });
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
    const p = genPlayer({ pos: pick(posPool), target, age, club: club.id, youth: true, pot: target + Math.max(4, potBoost) + (17 - age) * 2.5 });
    p.at = club.id;
    p.wage = 150 + level * 50;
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

export function newWorld({ managerName = 'Vous', pickClubId = null, custom = null, demo = false } = {}) {
  const names = shuffle(clubNames());
  const clubs = {};
  const players = {};
  const divs = [];
  let k = 0;
  DIVISIONS.forEach((d, di) => {
    const ids = [];
    for (let i = 0; i < TEAMS_PER_DIV; i++) {
      const n = names[k++];
      const rep = Math.round(d.rep[1] - (i / (TEAMS_PER_DIV - 1)) * (d.rep[1] - d.rep[0]) + rnd(-2, 2));
      const c = makeClub(n, rep, di);
      clubs[c.id] = c;
      ids.push(c.id);
    }
    divs.push({ clubs: ids });
  });
  const season = 1;
  for (const cid in clubs) {
    const c = clubs[cid];
    for (const p of genSquad(c, season, 22)) players[p.id] = p;
  }
  // agents libres
  for (let i = 0; i < 40; i++) {
    const p = genPlayer({ pos: pick(['GB', 'DC', 'DD', 'DG', 'MDC', 'MC', 'MOC', 'AG', 'AD', 'BU']), target: rnd(46, 70) });
    p.club = null; p.at = null; p.until = 0;
    players[p.id] = p;
  }
  return { clubs, players, divs, season, demo };
}

export function makeClub(n, rep, div) {
  const d = DIVISIONS[div];
  const capT = clamp((rep - d.rep[0]) / (d.rep[1] - d.rep[0]), 0, 1);
  const cap = Math.round((d.cap[0] + capT * (d.cap[1] - d.cap[0])) / 500) * 500;
  return {
    id: uid('c'), name: n.name, short: n.short, city: n.city, colors: n.colors, rep, div,
    cap, fac: { train: clamp(Math.round(1 + capT * 2 + (2 - div)), 1, 5), youth: clamp(Math.round(1 + capT * 2 + (2 - div) * 0.7), 1, 5) },
    balance: Math.round(((d.sponsor[0] + d.sponsor[1]) * (1.2 + capT * 2.2)) / 1e5) * 1e5,
    tBudget: 0, wCap: 0, mgr: pick(MANAGER_NAMES), style: pick(Object.keys(STYLES)),
    formation: pick(['4-4-2', '4-3-3', '4-2-3-1', '4-4-2', '4-3-3', '3-5-2', '4-1-4-1']), fam: 75, coh: 65,
    ticket: d.ticket,
  };
}

export function squadValue(players) { return players.reduce((s, p) => s + value(p), 0); }
export function teamLevel(players) {
  const top = players.filter((p) => !p.youth).map((p) => rawAt(p, p.pos)).sort((a, b) => b - a).slice(0, 14);
  return top.length ? top.reduce((a, b) => a + b, 0) / top.length : 0;
}
