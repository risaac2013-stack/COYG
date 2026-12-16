// Calendrier jour par jour, coupes nationales et Ligue des champions.
// Une semaine = une journée du championnat de l'utilisateur.
// Lundi = jour 0 de la semaine. Championnat le samedi, coupes et Europe le mercredi.
import { LEAGUES, SIM_LEAGUES } from './clubs.js';
import { START_YEAR, roundRobin } from './gen.js';
import { runQuick, runLite } from './engine.js';
import { shuffle, chance, clamp, money } from './util.js';
import {
  userClub, aiSide, userSide, applyMatch, summarizeMatch, push, newsLine, attendance, yearLabel, moment,
} from './game.js';

export const PRE = 14; // deux semaines de préparation
export const MID = 2; // mercredi
export const SAT = 5; // samedi
export const dow = (day) => ((day % 7) + 7) % 7;
export const weekOf = (day) => Math.floor((day - PRE) / 7);
export const dayOf = (week, wd) => PRE + week * 7 + wd;

export const CUPS = {
  ENG: { name: 'FA Cup', short: 'FA Cup', leagues: ['ENG1', 'ENG2'] },
  FRA: { name: 'Coupe de France', short: 'CdF', leagues: ['FRA1', 'FRA2'] },
  ESP: { name: 'Copa del Rey', short: 'Copa', leagues: ['ESP1'] },
  ITA: { name: 'Coppa Italia', short: 'Coppa', leagues: ['ITA1'] },
  GER: { name: 'DFB-Pokal', short: 'Pokal', leagues: ['GER1'] },
};
export const UCL_SLOTS = { ENG1: 4, ESP1: 4, ITA1: 4, GER1: 3, FRA1: 3 };
const KO_NAMES = ['Finale', 'Demi-finales', 'Quarts de finale', 'Huitièmes de finale', 'Seizièmes de finale', 'Tour préliminaire'];
const CUP_PRIZE = [5e6, 2.5e6, 1.2e6, 6e5, 3e5, 1.5e5]; // par tour gagné, de la finale au premier tour
const UCL = { start: 18e6, win: 2.1e6, draw: 7e5, qf: 1e7, sf: 1.25e7, f: 1.55e7, title: 4e6 };

// ---------- Dates ----------
function seasonStart(g) {
  const y = START_YEAR + g.season - 1;
  const d = new Date(Date.UTC(y, 6, 13));
  const off = (8 - d.getUTCDay()) % 7; // premier lundi à partir du 13 juillet
  d.setUTCDate(d.getUTCDate() + off);
  return d;
}
export function dateOf(g, day = g.day) {
  const d = seasonStart(g);
  d.setUTCDate(d.getUTCDate() + day);
  return d;
}
// Jour de la saison correspondant à une date (mois 0-11) ; next = année civile suivante
export function dayOfDate(g, month, date, next = false) {
  const y = START_YEAR + g.season - 1 + (next ? 1 : 0);
  return Math.round((Date.UTC(y, month, date) - seasonStart(g).getTime()) / 864e5);
}
export const fmtDate = (g, day, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  dateOf(g, day).toLocaleDateString('fr-FR', { ...opts, timeZone: 'UTC' }).replace(/\./g, '');

// ---------- Programmation ----------
// Places les tours en semaine, dans l'ordre, sans doublon. Retourne les semaines par tour.
export function buildSchedule(W) {
  const wants = [
    ['ucl', 0, 0.09], ['cup', 5, 0.13], ['ucl', 1, 0.17], ['cup', 4, 0.22], ['ucl', 2, 0.27], ['ucl', 3, 0.32],
    ['cup', 3, 0.37], ['ucl', 4, 0.42], ['ucl', 5, 0.47], ['cup', 2, 0.56], ['ucl', 6, 0.64], ['cup', 1, 0.71],
    ['ucl', 7, 0.78], ['cup', 0, 0.86], ['ucl', 8, 0.92],
  ];
  const out = { cup: [], ucl: [] };
  let prev = 0;
  for (const [k, i, f] of wants) {
    const w = clamp(Math.max(Math.round(W * f), prev + 1), 1, W - 2);
    out[k][i] = w; prev = w;
  }
  return out;
}

// ---------- Mise en place en début de saison ----------
export function buildComps(g) {
  g.sched = buildSchedule(g.weeks);
  g.comps = {};
  for (const [cc, C] of Object.entries(CUPS)) {
    const clubs = C.leagues.flatMap((lg) => g.leagues[lg].clubs);
    const n = clubs.length;
    let P = 1; while (P * 2 <= n) P *= 2;
    const pre = n - P;
    const R = Math.log2(P) + (pre ? 1 : 0);
    const rounds = [];
    for (let i = 0; i < R; i++) { const k = R - 1 - i; rounds.push({ name: KO_NAMES[k], k, week: g.sched.cup[k], ties: [], played: false }); }
    const ranked = [...clubs].sort((a, b) => LEAGUES[g.clubs[a].lg].tier - LEAGUES[g.clubs[b].lg].tier || g.clubs[b].rep - g.clubs[a].rep);
    const comp = { id: 'cup_' + cc, kind: 'cup', cc, name: C.name, short: C.short, rounds, clubs, byes: pre ? ranked.slice(0, n - pre * 2) : [], winner: null, out: {} };
    drawCupRound(g, comp, 0, pre ? ranked.slice(n - pre * 2) : clubs);
    g.comps[comp.id] = comp;
  }
  // Ligue des champions : qualifiés de la saison passée, sinon les plus gros clubs
  let field = (g.uclNext || []).filter((cid) => g.clubs[cid] && LEAGUES[g.clubs[cid].lg].sim);
  if (field.length < 8) {
    field = Object.entries(UCL_SLOTS).flatMap(([lg, nb]) => [...g.leagues[lg].clubs].sort((a, b) => g.clubs[b].rep - g.clubs[a].rep).slice(0, nb));
  }
  if (field.length % 2) field = field.slice(0, -1);
  const rr = roundRobin(shuffle(field)).slice(0, 6);
  const rounds = rr.map((pairs, i) => ({ name: `Journée ${i + 1}`, week: g.sched.ucl[i], league: true, ties: pairs.map(([h, a]) => ({ h, a })), played: false }));
  rounds.push({ name: 'Quarts de finale', k: 2, week: g.sched.ucl[6], ties: [], played: false });
  rounds.push({ name: 'Demi-finales', k: 1, week: g.sched.ucl[7], ties: [], played: false });
  rounds.push({ name: 'Finale', k: 0, week: g.sched.ucl[8], ties: [], played: false });
  g.comps.ucl = { id: 'ucl', kind: 'ucl', name: 'Ligue des champions', short: 'LdC', clubs: field, rounds, winner: null, out: {} };
  g.uclNext = null;
  const uc = userClub(g);
  if (field.includes(g.user)) push(g, 'info', 'Ligue des champions', `${uc.name} joue la Ligue des champions : six matchs de poule, les huit premiers en quarts. ${money(UCL.start)} de prime de participation.`);
}

function drawCupRound(g, comp, i, clubs) {
  const ids = shuffle([...clubs]);
  const ties = [];
  for (let j = 0; j + 1 < ids.length; j += 2) {
    let [h, a] = [ids[j], ids[j + 1]];
    // le petit reçoit le gros, comme dans les vraies coupes
    if (LEAGUES[g.clubs[a].lg].tier > LEAGUES[g.clubs[h].lg].tier) [h, a] = [a, h];
    ties.push({ h, a });
  }
  comp.rounds[i].ties = ties;
}

// ---------- Tableau de la phase de poule ----------
export function uclTable(g) {
  const c = g.comps?.ucl;
  if (!c) return [];
  const rows = {};
  for (const cid of c.clubs) rows[cid] = { cid, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  for (const rd of c.rounds.filter((r) => r.league)) for (const t of rd.ties) {
    if (t.hg == null) continue;
    const H = rows[t.h], A = rows[t.a];
    H.p++; A.p++; H.gf += t.hg; H.ga += t.ag; A.gf += t.ag; A.ga += t.hg;
    if (t.hg > t.ag) { H.w++; A.l++; H.pts += 3; } else if (t.hg < t.ag) { A.w++; H.l++; A.pts += 3; } else { H.d++; A.d++; H.pts++; A.pts++; }
  }
  return Object.values(rows).map((r) => ({ ...r, gd: r.gf - r.ga }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || g.clubs[b.cid].rep - g.clubs[a.cid].rep);
}

// ---------- Rencontres ----------
const compLabel = (comp, rd) => `${comp.short} · ${rd.name}`;

// Le match de l'utilisateur prévu tel jour (joué ou non)
export function userMatchOn(g, day) {
  if (g.phase !== 'season' && g.phase !== 'pre') return null;
  const w = weekOf(day), wd = dow(day);
  if (w < 0 || w >= g.weeks) return null;
  if (wd === SAT) {
    const L = g.leagues[userClub(g).lg];
    const rd = L.fixtures?.[w];
    const pair = rd?.find(([h, a]) => h === g.user || a === g.user);
    if (!pair) return null;
    const res = L.results?.[w]?.find((r) => r.h === pair[0] && r.a === pair[1]);
    return { day, comp: 'league', label: `${LEAGUES[userClub(g).lg].short} · J${w + 1}`, name: LEAGUES[userClub(g).lg].name, home: pair[0], away: pair[1], home_: pair[0] === g.user, played: w < g.md, res };
  }
  if (wd === MID) {
    for (const comp of Object.values(g.comps || {})) {
      const rd = comp.rounds.find((r) => r.week === w);
      const t = rd?.ties.find((x) => x.h === g.user || x.a === g.user);
      if (t) return { day, comp: comp.id, label: compLabel(comp, rd), name: comp.name, home: t.h, away: t.a, home_: t.h === g.user, played: rd.played, res: t.hg != null ? t : null, ko: !rd.league };
    }
  }
  return null;
}
export function todayMatch(g) {
  if (g.phase !== 'season') return null;
  const m = userMatchOn(g, g.day);
  return m && !m.played ? m : null;
}
// Tous les matchs de l'utilisateur connus pour la saison, dans l'ordre
export function userFixtures(g) {
  const out = [];
  for (let w = 0; w < g.weeks; w++) {
    for (const wd of [MID, SAT]) { const m = userMatchOn({ ...g, phase: 'season' }, dayOf(w, wd)); if (m) out.push(m); }
  }
  return out;
}
export function nextUserMatch(g) {
  return userFixtures(g).find((m) => !m.played && m.day >= g.day) || null;
}

// ---------- Jouer les coupes du mercredi ----------
export function playCompsToday(g, userMatch) {
  const w = weekOf(g.day);
  for (const comp of Object.values(g.comps || {})) {
    const i = comp.rounds.findIndex((r) => r.week <= w && !r.played); // rattrape un tour décalé
    if (i < 0) continue;
    const rd = comp.rounds[i];
    for (const t of rd.ties) {
      if (t.hg != null) continue;
      const mine = t.h === g.user || t.a === g.user;
      let m;
      if (mine && userMatch) m = userMatch;
      else if (mine) m = runQuick(t.h === g.user ? userSide(g, true) : aiSide(g, t.h, true), t.a === g.user ? userSide(g, false) : aiSide(g, t.a, false));
      else m = runLite(aiSide(g, t.h, true), aiSide(g, t.a, false));
      applyMatch(g, m, null);
      t.hg = m.home.goals; t.ag = m.away.goals;
      if (!rd.league) {
        if (t.hg === t.ag) { t.pens = true; t.w = chance(0.5) ? t.h : t.a; } else t.w = t.hg > t.ag ? t.h : t.a;
      }
      if (mine) {
        g.lastMatch = summarizeMatch(g, m, compLabel(comp, rd));
        if (t.pens) g.lastMatch.pens = t.w === g.user ? 'gagnés' : 'perdus';
        if (t.h === g.user) {
          const a = attendance(g, t.a);
          g.fin.cur.inc.tickets += a.rev * 1.2; userClub(g).balance += a.rev * 1.2; g.lastMatch.att = a.att;
        }
      }
      prizeForTie(g, comp, rd, t);
    }
    rd.played = true;
    afterRound(g, comp, i);
  }
}

function pay(g, cid, amt) {
  if (!amt) return;
  const c = g.clubs[cid];
  c.balance += amt;
  if (cid === g.user) g.fin.cur.inc.prize += amt;
}
function prizeForTie(g, comp, rd, t) {
  if (comp.kind === 'ucl') {
    if (rd.league) {
      if (t.hg > t.ag) pay(g, t.h, UCL.win); else if (t.ag > t.hg) pay(g, t.a, UCL.win); else { pay(g, t.h, UCL.draw); pay(g, t.a, UCL.draw); }
    }
    return;
  }
  if (t.w) pay(g, t.w, CUP_PRIZE[rd.k] || 1e5);
}

function afterRound(g, comp, i) {
  const rd = comp.rounds[i];
  const uc = userClub(g);
  if (comp.kind === 'ucl' && rd.league) {
    if (i === 0) for (const cid of comp.clubs) pay(g, cid, UCL.start);
    if (comp.rounds[i + 1]?.league) return;
    const t = uclTable(g);
    const q = t.slice(0, 8).map((r) => r.cid);
    for (const r of t.slice(8)) comp.out[r.cid] = 'Phase de ligue';
    for (const cid of q) pay(g, cid, UCL.qf);
    const qf = comp.rounds[i + 1];
    qf.ties = [[0, 7], [3, 4], [1, 6], [2, 5]].map(([a, b]) => ({ h: q[a], a: q[b] }));
    const pos = t.findIndex((r) => r.cid === g.user);
    if (pos >= 0) {
      if (pos < 8) { const tie = qf.ties.find((x) => x.h === g.user || x.a === g.user); const opp = tie.h === g.user ? tie.a : tie.h; push(g, 'info', `LdC : ${pos + 1}e de la poule, qualifiés`, `Quart de finale contre ${g.clubs[opp].name}${tie.h === g.user ? ', à la maison' : ', à l\'extérieur'}. ${money(UCL.qf)} de prime.`, { good: true, stop: true }); }
      else push(g, 'info', `LdC : ${pos + 1}e, c'est fini`, 'Il fallait finir dans les huit premiers. L\'Europe s\'arrête là cette saison.', { bad: true, stop: true });
    }
    return;
  }
  // tour à élimination directe
  const winners = rd.ties.map((t) => t.w);
  for (const t of rd.ties) comp.out[t.w === t.h ? t.a : t.h] = rd.name;
  const meTie = rd.ties.find((t) => t.h === g.user || t.a === g.user);
  const next = comp.rounds[i + 1];
  if (!next) {
    comp.winner = winners[0];
    const wc = g.clubs[comp.winner];
    newsLine(g, `${wc.name} remporte la ${comp.name}.`);
    if (comp.winner === g.user) {
      g.manager.trophies.push(`${comp.name} ${yearLabel(g)}`);
      moment(g, { kind: 'trophy', name: comp.name, ucl: comp.kind === 'ucl' });
      g.board.conf = clamp(g.board.conf + (comp.kind === 'ucl' ? 25 : 12), 0, 100);
      if (comp.kind === 'ucl') pay(g, g.user, UCL.title);
      push(g, 'board', `${comp.name} : c'est à vous`, `${uc.name} gagne la ${comp.name}. La direction est aux anges.`, { good: true, stop: true });
    } else if (comp.kind === 'ucl') pay(g, comp.winner, UCL.title);
    return;
  }
  const entrants = comp.kind === 'cup' && i === 0 && comp.byes.length ? [...winners, ...comp.byes] : winners;
  if (comp.kind === 'ucl') {
    next.ties = [];
    for (let j = 0; j + 1 < winners.length; j += 2) next.ties.push({ h: winners[j], a: winners[j + 1] });
    for (const cid of winners) pay(g, cid, next.k === 0 ? UCL.f : UCL.sf);
  } else drawCupRound(g, comp, i + 1, entrants);
  if (meTie) {
    if (meTie.w === g.user) {
      const t = next.ties.find((x) => x.h === g.user || x.a === g.user);
      const opp = t && (t.h === g.user ? t.a : t.h);
      push(g, 'info', `${comp.short} : qualifiés`, `${next.name} contre ${opp ? g.clubs[opp].name : '?'}${t?.h === g.user ? ', à la maison' : ', à l\'extérieur'}.`, { good: true });
    } else {
      push(g, 'info', `${comp.short} : éliminés`, `Fin de parcours en ${rd.name.toLowerCase()}.`, { bad: true });
    }
  } else if (i === 0 && comp.kind === 'cup' && comp.byes.includes(g.user)) {
    const t = next.ties.find((x) => x.h === g.user || x.a === g.user);
    if (t) push(g, 'info', `${comp.short} : le tirage`, `${next.name} contre ${g.clubs[t.h === g.user ? t.a : t.h].name}${t.h === g.user ? ', à la maison' : ', à l\'extérieur'}.`);
  }
}

// Qualifiés pour la prochaine LdC, d'après les classements finaux
export function uclQualifiers(g, tables) {
  return Object.entries(UCL_SLOTS).flatMap(([lg, n]) => tables[lg].slice(0, n).map((r) => r.cid));
}

// Parcours de l'utilisateur dans les coupes, pour le bilan
export function userCupRuns(g) {
  return Object.values(g.comps || {}).filter((c) => c.clubs.includes(g.user)).map((c) => ({
    name: c.name, short: c.short, result: c.winner === g.user ? 'Vainqueur' : c.out[g.user] ? (c.out[g.user] === 'Finale' ? 'Finaliste' : c.out[g.user]) : 'En cours',
  }));
}

// Recale la programmation après un changement de club en cours de saison
export function rescaleSchedule(g, newW) {
  if (!g.comps) return;
  const s = buildSchedule(newW);
  g.sched = s;
  for (const comp of Object.values(g.comps)) comp.rounds.forEach((rd, i) => {
    if (rd.played) return;
    rd.week = comp.kind === 'ucl' ? s.ucl[i] : s.cup[rd.k];
  });
}

