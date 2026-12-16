// Logique de carrière : saison, semaines, finances, FFP, board, IA, fin de saison.
import { SEASON_WEEKS, FORMATIONS, MANAGER_NAMES, STYLES, POS_LINE } from './data.js';
import { LEAGUES, SIM_LEAGUES } from './clubs.js';
import { genPlayer, ovr, rawAt, value, marketWage, progressWeek, breakthrough, progressSeasonBatch, expectedRole, fullName, longName, rollInjuryWeeks, injuryName, ageRate } from './player.js';
import { genSquad, genYouth, roundRobin, START_YEAR, ovrForRep, teamLevel, refBill, facLevel } from './gen.js';
import { makeSide, autoPick, runQuick, runLite } from './engine.js';
import { rnd, rint, pick, chance, clamp, uid, money, avg, gauss, weighted, shuffle } from './util.js';
import { PRE, MID, SAT, dow, weekOf, dayOfDate, buildComps, todayMatch, userMatchOn, playCompsToday, uclQualifiers, userCupRuns, rescaleSchedule, fmtDate } from './comps.js';
import { resolveTalks } from './market.js';

// ---------- Sélecteurs ----------
export const club = (g, id) => g.clubs[id];
export const userClub = (g) => g.clubs[g.user];
// Index club → joueurs, recalculé quand un joueur change de club (dirty) ; les départs sont filtrés à la lecture
const IDX = new WeakMap();
export const dirty = (g) => IDX.delete(g);
export function squadOf(g, cid) {
  let idx = IDX.get(g);
  if (!idx) {
    idx = {};
    for (const id in g.players) { const p = g.players[id]; if (p.at && !p.youth) (idx[p.at] || (idx[p.at] = [])).push(id); }
    IDX.set(g, idx);
  }
  const out = [];
  for (const id of idx[cid] || []) { const p = g.players[id]; if (p && p.at === cid && !p.youth) out.push(p); }
  return out;
}
export const academyOf = (g, cid) => Object.values(g.players).filter((p) => p.club === cid && p.youth);
export const loanedOut = (g, cid) => Object.values(g.players).filter((p) => p.club === cid && p.loan && p.at !== cid);
export const yearLabel = (g) => `${START_YEAR + g.season - 1}/${String(START_YEAR + g.season).slice(2)}`;
export const leagueOf = (g, cid) => LEAGUES[g.clubs[cid].lg];
export const isSim = (c) => LEAGUES[c.lg].sim;
export const simClubs = (g) => Object.values(g.clubs).filter(isSim);
export const roundsOf = (g, lg) => (g.leagues[lg].clubs.length - 1) * 2;
// Fenêtres de mercato, en jours : l'été jusqu'au 1er septembre, l'hiver du 1er janvier au 2 février
export function windows(g) {
  return { summer: dayOfDate(g, 8, 1), winter: [dayOfDate(g, 0, 1, true), dayOfDate(g, 1, 2, true)] };
}
export function isWindow(g) {
  if (g.phase === 'pre') return true;
  if (g.phase !== 'season') return false;
  const w = windows(g), d = g.day || 0;
  return d <= w.summer || (d >= w.winter[0] && d <= w.winter[1]);
}
export const windowName = (g) => (g.phase === 'pre' || (g.day || 0) <= windows(g).summer ? 'été' : 'hiver');
// Libellé court : "jusqu'au 1er sept." / "rouvre le 1er janv."
export function windowLabel(g) {
  const w = windows(g), d = g.day || 0;
  const f = (x) => fmtDate(g, x, { day: 'numeric', month: 'short' }).replace(/^1 /, '1er ');
  if (isWindow(g)) return `jusqu'au ${f(windowName(g) === 'été' ? w.summer : w.winter[1])}`;
  if (g.phase === 'season' && d < w.winter[0]) return `rouvre le ${f(w.winter[0])}`;
  return 'rouvre cet été';
}

export function wageBill(g, cid) {
  let s = 0;
  for (const p of Object.values(g.players)) {
    if (p.club === cid && !p.loan) s += p.wage;
    else if (p.club === cid && p.loan) s += p.wage * (1 - p.loan.pct);
    else if (p.loan && p.at === cid) s += p.wage * p.loan.pct;
  }
  return Math.round(s);
}

// ---------- Création de carrière ----------
export function defaultTactic() {
  return { formation: '4-3-3', style: 'equilibre', ment: 'bal', press: 'mid', line: 'mid', xi: [], bench: [], roles: {}, fam: 80, coh: 65 };
}

// Alchimie par schéma : chaque système a ses automatismes
export function famOf(t, f) {
  if (f === t.formation && t.fam != null) return t.fam;
  const by = t.famBy || { [t.formation]: t.fam ?? 70 };
  if (by[f] != null) return by[f];
  const backs = (x) => x.split('-')[0];
  const known = Object.entries(by).filter(([k]) => backs(k) === backs(f)).map(([, v]) => v);
  return known.length ? Math.round(Math.max(...known) * 0.55) : 30;
}
export function setFam(t, f, v) {
  if (!t.famBy) t.famBy = { [t.formation]: t.fam ?? 70 };
  t.famBy[f] = clamp(v, 0, 100);
  if (f === t.formation) t.fam = t.famBy[f];
}
export function switchFormation(t, f) {
  if (!t.famBy) t.famBy = {};
  t.famBy[t.formation] = t.fam;
  const v = famOf(t, f);
  t.formation = f; t.famBy[f] = v; t.fam = v;
}

export function startCareer(world, { userClubId, managerName, custom }) {
  const g = world;
  g.v = 5;
  g.user = userClubId;
  const uc = g.clubs[userClubId];
  if (custom) {
    // Le club créé prend la place du club choisi, qui file dans la division inférieure non jouée
    const replaced = { ...uc, id: uc.id + 'x' };
    let lg = uc.lg;
    while (LEAGUES[lg].down && LEAGUES[LEAGUES[lg].down].sim) lg = LEAGUES[lg].down;
    const pool = LEAGUES[lg].down || lg;
    replaced.lg = pool;
    g.clubs[replaced.id] = replaced;
    g.leagues[pool].clubs.push(replaced.id);
    Object.assign(uc, { name: custom.name, short: custom.short, colors: custom.colors, custom: true, replaced: replaced.name });
    if (custom.rep != null) {
      uc.rep = custom.rep;
      uc.cap = custom.cap || Math.round((8000 + (custom.rep - 40) * 900) / 500) * 500;
      uc.fac = { train: facLevel(custom.rep), youth: facLevel(custom.rep) };
      for (const p of squadOf(g, uc.id)) delete g.players[p.id];
      for (const p of genSquad(uc, g.season, 22)) g.players[p.id] = p;
    }
  }
  // l'utilisateur a un effectif de 25 + académie
  dirty(g);
  const have = squadOf(g, uc.id).length;
  if (have < 23) for (const p of genSquad(uc, g.season, 25).slice(22)) g.players[p.id] = p;
  for (const p of genYouth(uc, g.season, 5, uc.fac.youth)) g.players[p.id] = p;
  dirty(g);
  g.manager = { name: managerName || 'Vous', rep: 40 + uc.rep * 0.2, seasons: 0, trophies: [], clubs: [uc.name], sacked: 0 };
  g.tactic = defaultTactic();
  g.training = { focus: 'collectif', intensity: 'mid' };
  g.ticketLevel = 'normal';
  g.inbox = []; g.offers = []; g.talks = {}; g.news = []; g.history = []; g.lastMatch = null; g.summary = null;
  g.ffp = { strikes: 0, ban: false, deduction: 0, forced: 0, warned: false };
  g.board = { conf: 62 };
  g.fin = { cur: emptyLedger(), hist: [] };
  g.md = 0; g.phase = 'pre';
  for (const c of simClubs(g)) setBudgets(g, c, true);
  for (const p of squadOf(g, uc.id)) { p.role = expectedRole(p, squadOf(g, uc.id)); p.happy = rint(60, 80); }
  startSeason(g, true);
  moment(g, { kind: 'welcome', cid: uc.id });
  return g;
}

export function emptyLedger() {
  return { inc: { tv: 0, tickets: 0, sponsor: 0, prize: 0, sales: 0, other: 0 }, exp: { wages: 0, amort: 0, fees: 0, other: 0, fac: 0 }, spent: 0, received: 0 };
}

// Droits TV : une part fixe et une part liée au poids du club
export const tvShare = (c) => LEAGUES[c.lg].tv * (0.55 + 0.9 * Math.pow(clamp((c.rep - 55) / 40, 0, 1), 2));
// Économie d'un club : droits TV, billetterie estimée, sponsoring calé sur une masse salariale saine
export function econ(g, c) {
  const L = LEAGUES[c.lg];
  const homes = (g.leagues[c.lg].clubs.length - 1);
  const gate = c.cap * clamp(0.6 + c.rep / 300, 0.5, 0.97) * c.ticket * homes;
  const ref = refBill(c.rep);
  const tv = tvShare(c) + L.tvBonus * 0.5;
  const sponsor = Math.max(1.2e6 * Math.exp((c.rep - 50) / 10), ref * SEASON_WEEKS / 0.7 - tv - gate);
  return { tv, gate, ref, sponsor };
}

export function setBudgets(g, c, initial = false) {
  const e = econ(g, c);
  const bill = wageBill(g, c.id);
  let cap = e.ref * 1.04;
  if (initial || c.id !== g.user) cap = Math.max(cap, bill * (c.id === g.user ? rnd(1.06, 1.12) : 1.05));
  else if ((LEAGUES[c.lg].tier) <= (c.prevTier ?? LEAGUES[c.lg].tier)) cap = Math.max(cap, bill * 1.02);
  else cap = Math.max(cap, bill * 0.88); // relégation : il faudra dégraisser
  c.prevTier = LEAGUES[c.lg].tier;
  c.wCap = Math.round(cap / 1000) * 1000;
  c.sponsor = Math.round(e.sponsor * rnd(0.95, 1.05) / 1e4) * 1e4;
  const share = c.id === g.user ? 0.45 : 0.5;
  c.tBudget = Math.max(0, Math.round((c.balance * share) / 1e4) * 1e4);
}

// ---------- Saison ----------
export function startSeason(g, first = false) {
  for (const lg of SIM_LEAGUES) {
    const L = g.leagues[lg];
    L.fixtures = roundRobin(shuffle(L.clubs));
    L.results = [];
    L.played = 0;
  }
  g.weeks = roundsOf(g, userClub(g).lg);
  g.md = 0;
  g.day = 0;
  g.phase = 'pre';
  buildComps(g);
  setObjective(g);
  const uc = userClub(g);
  for (const p of Object.values(g.players)) { p.starts = 0; p.seen = 0; }
  push(g, 'board', `Objectif : ${g.board.objLabel.toLowerCase()}`, `La direction attend ceci de vous cette saison : ${g.board.objLabel.toLowerCase()}. Vous avez ${money(uc.tBudget)} pour recruter et ${money(uc.wCap)} par semaine de masse salariale.${g.ffp.deduction ? ` Rappel : ${g.ffp.deduction} points retirés au classement, sanction du fair-play financier.` : ''}${g.ffp.ban ? ' Interdiction de recruter cet été.' : ''}`);
  if (first) push(g, 'info', `${uc.name}, c'est parti`, `${leagueOf(g, uc.id).name}, ${g.weeks} journées. Deux semaines de préparation avant la reprise, le ${fmtDate(g, PRE + SAT, { weekday: 'long', day: 'numeric', month: 'long' })}. Le mercato est ouvert.`);
}

// Objectif fixé par la direction selon le rang attendu dans le championnat
export function objectiveFor(g, cid, r) {
  const c = g.clubs[cid];
  const L = LEAGUES[c.lg];
  const n = g.leagues[c.lg].clubs.length;
  const safe = n - (L.rel || 3);
  if (L.tier === 1) {
    if (r === 1) return { k: 'titre', label: 'Gagner le championnat', target: 1 };
    if (r <= 4) return { k: 'c1', label: 'Finir dans le top 4', target: 4 };
    if (r <= 7) return { k: 'europe', label: 'Accrocher une place européenne', target: 7 };
    if (r <= Math.ceil(n / 2)) return { k: 'moitie', label: 'Finir dans la première moitié', target: Math.ceil(n / 2) };
    if (r <= safe - 2) return { k: 'tranquille', label: 'Se maintenir sans trembler', target: safe - 2 };
    return { k: 'maintien', label: 'Se maintenir', target: safe };
  }
  const auto = L.auto || 2;
  const po = L.playoff ? L.playoff[1] : auto + 3;
  if (r <= auto) return { k: 'montee', label: `Monter directement (top ${auto})`, target: auto };
  if (r <= po) return { k: 'barrages', label: `Jouer les barrages (top ${po})`, target: po };
  if (r <= Math.ceil(n / 2)) return { k: 'moitie', label: 'Finir dans la première moitié', target: Math.ceil(n / 2) };
  return { k: 'maintien', label: 'Se maintenir', target: safe };
}

export function repRank(g, cid) {
  const L = g.leagues[g.clubs[cid].lg];
  const st = {};
  for (const c of L.clubs) st[c] = strengthOf(g, c);
  const sorted = [...L.clubs].sort((a, b) => st[b] - st[a]);
  return sorted.indexOf(cid) + 1;
}
export function strengthOf(g, cid) {
  return teamLevel(squadOf(g, cid)) + g.clubs[cid].rep * 0.05;
}

function setObjective(g) {
  const uc = userClub(g);
  const r = repRank(g, uc.id);
  const o = objectiveFor(g, uc.id, r);
  g.board.obj = o.k; g.board.objLabel = o.label; g.board.objTarget = o.target;
  g.board.expRank = r;
}

export function push(g, type, title, body, extra = {}) {
  g.inbox.unshift({ id: uid('m'), type, title, body, season: g.season, md: g.md, day: g.day || 0, read: false, ...extra });
  if (g.inbox.length > 80) g.inbox.length = 80;
}
// Moments à fêter à l'écran (signature, résultat, trophée...). File courte, vidée par l'interface.
export function moment(g, m, at) {
  const list = g.pops || (g.pops = []);
  const item = { id: uid('p'), day: g.day || 0, ...m };
  if (at == null || at >= list.length) list.push(item); else list.splice(at, 0, item);
  if (list.length > 6) list.splice(0, list.length - 6);
}
export function newsLine(g, text) { news(g, text); }
function news(g, text) {
  g.news.unshift({ id: uid('n'), text, season: g.season, md: g.md, day: g.day || 0 });
  if (g.news.length > 40) g.news.length = 40;
}

export function launchSeason(g) {
  if (g.phase !== 'pre') return;
  for (let i = 0; i < 2; i++) aiTransferRound(g, 0.45);
  g.phase = 'season';
  if ((g.day || 0) < PRE) g.day = PRE;
  push(g, 'info', 'Coup d\'envoi de la saison', `On démarre contre ${opponentName(g)}. Le mercato reste ouvert ${windowLabel(g)}.`);
}

export function nextFixture(g) {
  const L = g.leagues[userClub(g).lg];
  const rd = L.fixtures && L.fixtures[L.played];
  if (!rd) return null;
  const pair = rd.find(([h, a]) => h === g.user || a === g.user);
  return pair ? { home: pair[0], away: pair[1], home_: pair[0] === g.user } : null;
}
function opponentName(g) {
  const f = nextFixture(g);
  if (!f) return '';
  return g.clubs[f.home_ ? f.away : f.home].name;
}

// ---------- Classement ----------
export function table(g, lg) {
  const d = g.leagues[lg];
  const rows = {};
  for (const cid of d.clubs) rows[cid] = { cid, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] };
  (d.results || []).forEach((rd) => rd.forEach((r) => {
    const H = rows[r.h], A = rows[r.a];
    if (!H || !A) return;
    H.p++; A.p++; H.gf += r.hg; H.ga += r.ag; A.gf += r.ag; A.ga += r.hg;
    if (r.hg > r.ag) { H.w++; A.l++; H.pts += 3; H.form.push('V'); A.form.push('D'); }
    else if (r.hg < r.ag) { A.w++; H.l++; A.pts += 3; H.form.push('D'); A.form.push('V'); }
    else { H.d++; A.d++; H.pts++; A.pts++; H.form.push('N'); A.form.push('N'); }
  }));
  if (rows[g.user] && g.ffp.deduction) rows[g.user].pts -= g.ffp.deduction;
  return Object.values(rows).map((r) => ({ ...r, gd: r.gf - r.ga, form: r.form.slice(-5) }))
    .sort((a, b) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf || g.clubs[a.cid].name.localeCompare(g.clubs[b.cid].name));
}
export function userPos(g) {
  const t = table(g, userClub(g).lg);
  return t.findIndex((r) => r.cid === g.user) + 1;
}

// ---------- Équipes pour le moteur ----------
function aiTactic(c) {
  const s = c.style;
  return {
    style: s, ment: 'bal',
    press: s === 'possession' ? 'high' : s === 'contre' ? 'low' : pick(['mid', 'mid', 'high', 'low']),
    line: s === 'contre' ? 'low' : s === 'possession' ? 'high' : 'mid',
  };
}
function aiRoles(players) {
  const byTir = [...players].sort((a, b) => b.a.tir - a.a.tir);
  const leader = players.find((p) => p.pers === 'leader') || [...players].sort((a, b) => b.age - a.age)[0];
  return { captain: leader?.id, pens: byTir[0]?.id };
}
export function aiSide(g, cid, home) {
  const c = g.clubs[cid];
  const players = squadOf(g, cid);
  const { xi, bench } = autoPick(players, c.formation);
  const side = makeSide({ club: c, players, formation: c.formation, xi, bench, tactic: aiTactic(c), fam: c.fam, coh: c.coh, home, roles: aiRoles(players) });
  side.baseMent = 'bal';
  return side;
}

export function validateLineup(g) {
  const t = g.tactic;
  const players = squadOf(g, g.user);
  const ok = new Set(players.filter((p) => p.inj <= 0 && p.susp <= 0).map((p) => p.id));
  const slots = FORMATIONS[t.formation];
  if (!t.xi || t.xi.length !== 11) t.xi = new Array(11).fill(null);
  const problems = [];
  t.xi = t.xi.map((id) => {
    if (id && !ok.has(id)) { const p = g.players[id]; if (p) problems.push(`${fullName(p)} indisponible`); return null; }
    return id;
  });
  const seen = new Set();
  t.xi = t.xi.map((id) => { if (!id || seen.has(id)) return null; seen.add(id); return id; });
  if (t.xi.some((x) => !x)) {
    const used = new Set(t.xi.filter(Boolean));
    const remaining = players.filter((p) => ok.has(p.id) && !used.has(p.id));
    t.xi.forEach((id, i) => {
      if (id) return;
      const best = remaining.sort((a, b) => scoreFor(b, slots[i]) - scoreFor(a, slots[i]))[0];
      if (best) { t.xi[i] = best.id; remaining.splice(remaining.indexOf(best), 1); }
    });
  }
  const inXi = new Set(t.xi);
  t.bench = (t.bench || []).filter((id) => ok.has(id) && !inXi.has(id)).slice(0, 9);
  if (t.bench.length < 7) {
    const rest = players.filter((p) => ok.has(p.id) && !inXi.has(p.id) && !t.bench.includes(p.id)).sort((a, b) => ovr(b) - ovr(a));
    for (const p of rest) { if (t.bench.length >= 9) break; t.bench.push(p.id); }
  }
  for (const k of ['captain', 'pens', 'playmaker', 'keyAtt']) if (t.roles[k] && !inXi.has(t.roles[k])) delete t.roles[k];
  return problems;
}
const scoreFor = (p, pos) => {
  const w = rawAt(p, pos);
  return w * (p.pos === pos ? 1 : 0.85);
};

export function autoLineup(g) {
  const { xi, bench } = autoPick(squadOf(g, g.user), g.tactic.formation);
  g.tactic.xi = xi; g.tactic.bench = bench;
  const players = xi.map((id) => g.players[id]).filter(Boolean);
  const r = aiRoles(players);
  g.tactic.roles = { ...g.tactic.roles, captain: g.tactic.roles.captain && xi.includes(g.tactic.roles.captain) ? g.tactic.roles.captain : r.captain, pens: g.tactic.roles.pens && xi.includes(g.tactic.roles.pens) ? g.tactic.roles.pens : r.pens };
}

export function userSide(g, home) {
  validateLineup(g);
  const c = userClub(g);
  const players = squadOf(g, g.user);
  const t = g.tactic;
  const side = makeSide({ club: c, players, formation: t.formation, xi: t.xi, bench: t.bench, tactic: { style: t.style, ment: t.ment, press: t.press, line: t.line }, fam: t.fam, coh: t.coh, home, roles: t.roles });
  side.user = true;
  side.prep = { ...(g.prep || {}) };
  side.baseMent = t.ment;
  return side;
}

export function prepareUserMatch(g) {
  const f = todayMatch(g);
  if (!f) return null;
  const home = f.home_ ? userSide(g, true) : aiSide(g, f.home, true);
  const away = f.home_ ? aiSide(g, f.away, false) : userSide(g, false);
  return { home, away };
}

// ---------- Application d'un match ----------
export function applyMatch(g, m, lg, ri) {
  const H = m.home, A = m.away;
  if (lg) {
    const res = g.leagues[lg].results;
    res[ri] = res[ri] || [];
    res[ri].push({ h: H.cid, a: A.cid, hg: H.goals, ag: A.goals });
  }
  for (const [side, other] of [[H, A], [A, H]]) {
    const res = side.goals > other.goals ? 1 : side.goals < other.goals ? -1 : 0;
    const isUser = side.cid === g.user;
    for (const id in side.live) {
      const lp = side.live[id];
      const p = g.players[id];
      if (!p) continue;
      p.seen = (p.seen || 0) + 1;
      if (lp.mins > 0) {
        p.st.apps++; p.st.mins += lp.mins; p.st.g += lp.g; p.st.as += lp.as; p.st.rt += lp.rating;
        p.fit = Math.round(clamp(lp.fit - 11 * lp.mins / 90 * (1.2 - p.a.phy / 250), 0, 100)); // courbatures du lendemain
        p.form = clamp(p.form * 0.62 + ((lp.rating - 6.6) * 30 + 50) * 0.38, 0, 100);
        if (isUser) { p.hist = [...(p.hist || []), lp.rating].slice(-5); }
        if (lp.startMin === 0 && side.xi.includes(id) || (lp.startMin === 0 && lp.endMin != null)) p.starts = (p.starts || 0) + 1;
        if (lp.yel && !lp.red) { p.yel++; if (p.yel % 5 === 0) { p.susp = 1; p.suspNew = true; if (isUser) push(g, 'squad', `${fullName(p)} suspendu`, `Cinquième carton jaune : ${longName(p)} manquera le prochain match.`); } }
        if (lp.red) { p.susp = rint(1, 3); p.suspNew = true; if (isUser) push(g, 'squad', `${fullName(p)} suspendu ${p.susp} match${p.susp > 1 ? 's' : ''}`, `Après son expulsion, ${longName(p)} est suspendu.`); }
        if (lp.inj) { p.inj = lp.inj; p.injName = lp.injName; if (isUser) push(g, 'squad', `Blessure : ${fullName(p)}`, `${longName(p)} souffre d'une ${lp.injName.toLowerCase()}. Indisponible environ ${lp.inj} semaine${lp.inj > 1 ? 's' : ''}.`); }
      }
      // moral
      let d = res * 5 + (lp.mins > 0 ? (lp.rating - 6.6) * 3 : 0);
      if (lp.mins === 0 && isUser) d -= 1;
      p.mor = clamp(p.mor + d * (p.pers === 'volcan' ? 1.5 : 1), 5, 100);
    }
    // joueurs hors feuille de match (utilisateur) : moral selon résultat
    if (isUser) {
      for (const p of squadOf(g, g.user)) if (!side.live[p.id]) { p.seen = (p.seen || 0) + 1; p.mor = clamp(p.mor + res * 2 - 1, 5, 100); }
    }
  }
}

export function playRound(g, userMatch) {
  if (g.phase !== 'season') return;
  const ulg = userClub(g).lg;
  for (const lg of SIM_LEAGUES) {
    const L = g.leagues[lg];
    const R = L.fixtures.length;
    const target = Math.min(R, Math.floor((g.md + 1) * R / g.weeks));
    while (L.played < target) {
      const ri = L.played;
      for (const [h, a] of L.fixtures[ri]) {
        let m;
        const mine = h === g.user || a === g.user;
        if (mine && userMatch) m = userMatch;
        else if (mine) m = runQuick(h === g.user ? userSide(g, true) : aiSide(g, h, true), a === g.user ? userSide(g, false) : aiSide(g, a, false));
        else if (lg === ulg) m = runQuick(aiSide(g, h, true), aiSide(g, a, false));
        else m = runLite(aiSide(g, h, true), aiSide(g, a, false));
        applyMatch(g, m, lg, ri);
        if (mine) g.lastMatch = summarizeMatch(g, m, `${LEAGUES[lg].short} · J${ri + 1}`);
      }
      L.played++;
    }
  }
  for (const p of Object.values(g.players)) {
    if (p.susp > 0 && !p.suspNew) p.susp--;
    p.suspNew = false;
  }
  weekly(g);
  const lm = g.lastMatch;
  if (lm && lm.md === g.md && lm.season === g.season && lm.league) boardAfterMatch(g, lm);
  g.md++;
  if (g.md >= g.weeks && g.phase === 'season') endSeason(g);
}

export function summarizeMatch(g, m, label = '') {
  const H = m.home, A = m.away;
  const pl = (side) => Object.values(side.live).filter((p) => p.mins > 0).map((p) => ({ id: p.id, name: p.name, pos: p.pos, r: p.rating, g: p.g, as: p.as, mins: p.mins, inj: p.inj, red: p.red, yel: p.yel }));
  return {
    season: g.season, md: g.md, day: g.day, label, league: label.includes(' · J'), home: H.cid, away: A.cid, hg: H.goals, ag: A.goals,
    events: m.events.filter((e) => e.type !== 'info' || e.min === 0),
    stats: { poss: m.possession, h: H.st, a: A.st }, motm: m.motm,
    players: { h: pl(H), a: pl(A) },
  };
}

function boardAfterMatch(g, lm) {
  const home = lm.home === g.user;
  const my = home ? lm.hg : lm.ag, op = home ? lm.ag : lm.hg;
  const pts = my > op ? 3 : my === op ? 1 : 0;
  const oppId = home ? lm.away : lm.home;
  const exp = clamp(1.4 + (repRank(g, oppId) - g.board.expRank) * 0.07 + (home ? 0.2 : -0.2), 0.5, 2.3);
  let d = (pts - exp) * 1.5;
  const pos = userPos(g);
  const target = g.board.objTarget;
  if (g.md >= 8 && pos > target + 4) d -= 1.5;
  if (g.md >= 8 && pos <= target) d += 0.5;
  if (userClub(g).balance < 0) d -= 1;
  g.board.conf = clamp(g.board.conf + d, 0, 100);
  if (g.board.conf < 6 && g.md >= 8 && !g.demoKeepJob) {
    sack(g, 'Le conseil d\'administration a perdu confiance après une série de résultats décevants.');
  } else if (g.board.conf < 22 && !g.board.warned) {
    g.board.warned = true;
    push(g, 'board', 'La direction s\'impatiente', 'Les résultats ne suivent pas. Si ça ne change pas vite, votre place est en jeu.');
  } else if (g.board.conf > 35) g.board.warned = false;
}

// ---------- Semaine ----------
function weekly(g) {
  const uc = userClub(g);
  const tr = g.training;
  const matchesPlayed = g.md + 1;
  const scale = 22 / (g.weeks || 22);
  const squad = squadOf(g, g.user);
  // thème de progression : la séance la plus répétée cette semaine, sinon le thème
  const tally = Object.entries(tr.tally || {}).filter(([k]) => k !== 'auto' && k !== 'repos').sort((a, b) => b[1] - a[1]);
  const weekFocus = tally.length && tally[0][1] >= 2 ? tally[0][0] : tr.focus;
  // récupération & progression
  for (const p of Object.values(g.players)) {
    if (p.inj > 0) { p.inj--; if (p.inj === 0) { p.injName = ''; if (p.at === g.user && !p.youth) push(g, 'squad', `${fullName(p)} est rétabli`, `${longName(p)} est de nouveau disponible.`); } }
    const userP = p.at === g.user || p.club === g.user;
    // retour progressif à la normale (évite les spirales)
    p.mor += (64 - p.mor) * (userP ? 0.08 : 0.15);
    p.form += (50 - p.form) * 0.08;
    if (!userP) continue;
    if (p.youth) {
      progressWeek(p, { focus: tr.focus === 'jeunes' ? 'jeunes' : 'technique', intensity: 'mid', facility: uc.fac.youth, playShare: 0.4, youthBoost: tr.focus === 'jeunes' ? 1.35 : 1, scale });
      continue;
    }
    if (p.club === g.user && p.loan && p.at !== g.user) {
      const lc = g.clubs[p.at];
      const share = clamp(0.35 + (ovr(p) - ovrForRep(lc.rep)) / 15, 0.05, 1) * rnd(0.6, 1.2);
      progressWeek(p, { focus: 'collectif', intensity: 'mid', facility: lc.fac.train, playShare: share, scale });
      if (chance(share * 0.7 * Math.min(1, 1 / scale / 1.6))) { p.st.apps++; p.st.mins += 80; if (chance(p.a.tir / 400)) p.st.g++; }
      continue;
    }
    if (p.at !== g.user) continue;
    const share = (p.starts || 0) / Math.max(1, Math.min(matchesPlayed, p.seen || matchesPlayed));
    progressWeek(p, { focus: weekFocus, intensity: tr.intensity, facility: uc.fac.train, playShare: share, scale });
    // explosion d'un jeune
    if (p.age <= 21 && p.pot - rawAt(p, p.pos) > 7 && share > 0.3 && chance(0.012 * scale)) {
      const before = ovr(p);
      breakthrough(p);
      push(g, 'squad', `${fullName(p)} passe un cap`, `Le staff le voit tous les jours à l'entraînement : ${longName(p)} est passé de ${before} à ${ovr(p)}.`, { good: true });
    }
    happiness(g, p, share, squad);
  }
  // cohésion & assimilation tactique
  const t = g.tactic;
  setFam(t, t.formation, t.fam + (tr.focus === 'collectif' ? 3.5 : 1) * (tr.intensity === 'high' ? 1.2 : 1));
  // les schémas qu'on ne travaille plus s'oublient doucement
  for (const f in t.famBy) if (f !== t.formation && f !== tr.drill) t.famBy[f] = Math.max(30, t.famBy[f] - 0.6);
  tr.tally = {};
  const prevXi = g.prevXi || [];
  const stable = t.xi.filter((id) => prevXi.includes(id)).length;
  t.coh = clamp(t.coh + (stable >= 8 ? 1.6 : stable >= 6 ? 0.8 : -0.5) + (tr.focus === 'collectif' ? 0.8 : 0), 0, 100);
  g.prevXi = [...t.xi];
  for (const c of simClubs(g)) { c.fam = clamp(c.fam + 1.5, 0, 100); c.coh = clamp(c.coh + 1, 0, 100); }
  financesWeek(g);
  if (isWindow(g)) {
    aiTransferRound(g, 0.22);
    aiBidsForUser(g);
  }
  aiEmergency(g);
  expireOffers(g);
  randomEvents(g);
  if (g.md === Math.round(g.weeks * 0.55)) {
    const exp = squad.filter((p) => p.until <= g.season && !p.loan);
    if (exp.length) push(g, 'contract', `${exp.length} contrat${exp.length > 1 ? 's' : ''} en fin de course`, `${exp.map(fullName).join(', ')}. Sans prolongation, ${exp.length > 1 ? 'ils partiront' : 'il partira'} libre${exp.length > 1 ? 's' : ''} cet été.`);
  }
  // pression masse salariale
  const bill = wageBill(g, g.user);
  if (bill > uc.wCap) {
    g.ffp.overCap = (g.ffp.overCap || 0) + 1;
    if (g.ffp.overCap === 1 || g.ffp.overCap % 4 === 0) push(g, 'ffp', 'Masse salariale au-dessus du plafond', `${money(bill)}/sem pour un plafond à ${money(uc.wCap)}/sem. Plus aucune signature possible. Vendez ou libérez quelqu'un avant la fin du mercato, sinon la direction vendra à votre place.`, { bad: true });
  } else g.ffp.overCap = 0;
}

// Fin de mercato : si la masse salariale dépasse le plafond, le board vend d'office
function enforceCap(g) {
  const uc = userClub(g);
  let guard = 0;
  while (wageBill(g, g.user) > uc.wCap && guard++ < 3) {
    const cands = squadOf(g, g.user).filter((p) => !p.loan).sort((a, b) => b.wage - a.wage);
    const p = cands[rint(0, Math.min(2, cands.length - 1))];
    if (!p) break;
    const buyers = simClubs(g).filter((c) => c.id !== g.user).sort((a, b) => b.balance - a.balance);
    const buyer = buyers[rint(0, Math.min(5, buyers.length - 1))];
    const fee = Math.round(value(p, g.season) * 0.75 / 1e4) * 1e4;
    transferPlayer(g, p, buyer.id, fee);
    push(g, 'ffp', `${fullName(p)} vendu d'office`, `Le mercato a fermé avec une masse salariale trop haute. La direction a vendu ${longName(p)} à ${buyer.name} pour ${money(fee)}.`, { bad: true });
  }
}

function happiness(g, p, share, squad) {
  const expShare = { star: 0.75, titulaire: 0.6, rotation: 0.3, remplacant: 0.1, espoir: 0 }[p.role] ?? 0.3;
  if ((p.seen || 0) >= 3) {
    let d = (share - expShare) * 5;
    if (p.pers === 'pro') d *= 0.6;
    if (p.pers === 'loyal') d = Math.max(d, -1);
    if (p.pers === 'volcan') d *= 1.4;
    p.happy = clamp(p.happy + d + 0.3, 0, 100);
  }
  p.mor = clamp(p.mor + (p.happy - 55) / 40, 5, 100);
  if (!p.wantsLeave && p.happy < 28 && (p.role === 'star' || p.role === 'titulaire' || p.pers === 'ambitieux') && chance(0.25)) {
    p.wantsLeave = true;
    push(g, 'request', `${fullName(p)} veut partir`, `${longName(p)} pensait jouer ${p.role === 'star' ? 'tous les matchs' : 'en titulaire'}. Ce n'est pas le cas, et il demande son transfert.`, { pid: p.id, actions: ['promise', 'list', 'refuse'], bad: true });
  }
}

export function handleRequest(g, msgId, action) {
  const m = g.inbox.find((x) => x.id === msgId);
  if (!m || m.done) return '';
  const p = g.players[m.pid];
  m.done = true;
  if (!p) return '';
  if (action === 'promise') { p.happy = clamp(p.happy + 22, 0, 100); p.wantsLeave = false; p.mor = clamp(p.mor + 8, 0, 100); return `Promesse faite à ${fullName(p)}. Il va falloir le faire jouer.`; }
  if (action === 'list') { p.listed = true; p.ask = value(p, g.season); p.mor = clamp(p.mor + 5, 0, 100); return `${fullName(p)} est sur la liste des transferts.`; }
  p.mor = clamp(p.mor - 15, 0, 100); p.happy = clamp(p.happy - 10, 0, 100);
  if (p.pers === 'leader' || p.role === 'star') for (const q of squadOf(g, g.user)) q.mor = clamp(q.mor - 3, 0, 100);
  return `Refus. ${fullName(p)} le prend mal${p.pers === 'leader' || p.role === 'star' ? ', et une partie du vestiaire avec lui' : ''}.`;
}

// ---------- Finances ----------
export function attendance(g, oppId) {
  const uc = userClub(g);
  const pos = g.md > 2 ? userPos(g) : 7;
  const lvl = { bas: { p: 0.8, f: 0.08 }, normal: { p: 1, f: 0 }, eleve: { p: 1.25, f: -0.11 } }[g.ticketLevel || 'normal'];
  const fill = clamp(0.5 + uc.rep / 260 + (7 - pos) * 0.01 + (g.clubs[oppId]?.rep || 50) / 600 + lvl.f + rnd(-0.05, 0.05), 0.25, 1);
  const att = Math.round(uc.cap * fill);
  return { att, fill, rev: att * uc.ticket * lvl.p };
}

function financesWeek(g) {
  const uc = userClub(g);
  const L = g.fin.cur;
  const d = leagueOf(g, g.user);
  const W = g.weeks;
  const wages = wageBill(g, g.user) * SEASON_WEEKS / W;
  L.exp.wages += wages; uc.balance -= wages;
  const tv = tvShare(uc) / W; L.inc.tv += tv; uc.balance += tv;
  const sp = uc.sponsor / W; L.inc.sponsor += sp; uc.balance += sp;
  const lm = g.lastMatch;
  if (lm && lm.home === g.user) {
    const a = attendance(g, lm.away);
    L.inc.tickets += a.rev; uc.balance += a.rev;
    lm.att = a.att;
  }
  // amortissement des transferts (comptable, hors trésorerie)
  for (const p of Object.values(g.players)) {
    if (p.club === g.user && p.amort > 0 && p.book > 0) {
      const a = Math.min(p.book, p.amort / W);
      p.book -= a; L.exp.amort += a;
    }
  }
}

export function ffpResult(L) {
  const inc = Object.values(L.inc).reduce((a, b) => a + b, 0);
  const exp = L.exp.wages + L.exp.amort + L.exp.fees + L.exp.other; // infrastructures exclues
  return inc - exp;
}
export function ffpProjection(g) {
  const L = g.fin.cur;
  const uc = userClub(g);
  const d = leagueOf(g, g.user);
  const W = g.weeks;
  const left = W - (g.phase === 'pre' ? 0 : g.md);
  const wages = wageBill(g, g.user) * SEASON_WEEKS / W * left;
  const tv = tvShare(uc) / W * left + d.tvBonus * 0.5 * (g.md >= W ? 0 : 1);
  const sp = uc.sponsor / W * left;
  const tk = attendance(g, null).rev * left / 2;
  let amort = 0;
  for (const p of Object.values(g.players)) if (p.club === g.user && p.amort > 0) amort += Math.min(p.book, p.amort / W * left);
  return ffpResult(L) + tv + sp + tk - wages - amort;
}
export const ffpLimit = (g) => leagueOf(g, g.user).ffpLoss;

// ---------- Transferts : exécution ----------
export function transferPlayer(g, p, toId, fee, opts = {}) {
  const fromId = p.club;
  const from = fromId ? g.clubs[fromId] : null;
  const to = g.clubs[toId];
  if (from) { from.balance += fee; from.tBudget += fee * 0.8; }
  to.balance -= fee; to.tBudget = Math.max(0, to.tBudget - fee);
  if (fromId === g.user) {
    const profit = fee - (p.book || 0);
    g.fin.cur.inc.sales += profit; g.fin.cur.received += fee;
    userClub(g).tBudget += 0; // déjà ajouté ci-dessus
    for (const k of ['captain', 'pens', 'playmaker', 'keyAtt']) if (g.tactic.roles[k] === p.id) delete g.tactic.roles[k];
    g.tactic.xi = g.tactic.xi.map((x) => (x === p.id ? null : x));
    g.tactic.bench = g.tactic.bench.filter((x) => x !== p.id);
  }
  if (toId === g.user) g.fin.cur.spent += fee;
  p.club = toId; p.at = toId; p.loan = null; p.listed = false; p.loanListed = false; p.wantsLeave = false;
  dirty(g);
  p.joined = g.season; p.starts = 0; p.seen = 0;
  p.book = fee; p.amort = fee / Math.max(1, opts.years || 3);
  if (opts.wage) p.wage = opts.wage;
  p.until = g.season + (opts.years || rint(2, 4)) - 1;
  p.clause = 'clause' in opts ? opts.clause : (chance(0.25) ? Math.round(value(p) * rnd(1.8, 3) / 1e5) * 1e5 : null);
  p.role = opts.role || p.role;
  p.happy = 72; p.mor = clamp(p.mor + 10, 0, 100);
  if (toId !== g.user) { p.wage = Math.max(p.wage, Math.round(marketWage(p) * rnd(0.95, 1.15) / 50) * 50); p.book = 0; p.amort = 0; }
}

export function sellToAI(g, pid, toId, fee) {
  const p = g.players[pid];
  transferPlayer(g, p, toId, fee);
  push(g, 'transfer', `${fullName(p)} vendu`, `${longName(p)} rejoint ${g.clubs[toId].name} pour ${money(fee)}.`, { good: true });
  news(g, `${longName(p)} quitte ${userClub(g).name} pour ${g.clubs[toId].name} (${money(fee)}).`);
}

export function releasePlayer(g, pid) {
  const p = g.players[pid];
  const yrs = Math.max(0, p.until - g.season + (g.phase === 'pre' ? 1 : 0.5));
  const comp = Math.round(p.wage * 52 * yrs * 0.5);
  const uc = userClub(g);
  uc.balance -= comp;
  g.fin.cur.exp.other += comp;
  if (p.book > 0) { g.fin.cur.exp.amort += p.book; p.book = 0; }
  p.club = null; p.at = null; p.listed = false; p.youth = false; p.loan = null; p.amort = 0;
  g.tactic.xi = g.tactic.xi.map((x) => (x === pid ? null : x));
  g.tactic.bench = g.tactic.bench.filter((x) => x !== pid);
  return comp;
}
export function releaseCost(g, p) {
  if (p.youth) return 0;
  const yrs = Math.max(0, p.until - g.season + (g.phase === 'pre' ? 1 : 0.5));
  return Math.round(p.wage * 52 * yrs * 0.5);
}

// ---------- IA : mercato ----------
function needPos(g, cid) {
  const sq = squadOf(g, cid);
  const groups = { GB: [], D: [], M: [], A: [] };
  for (const p of sq) groups[p.pos === 'GB' ? 'GB' : POS_LINE[p.pos]].push(rawAt(p, p.pos));
  const need = { GB: 2, D: 7, M: 6, A: 4 };
  let worst = null, ws = 1e9;
  for (const k in groups) {
    const arr = groups[k].sort((a, b) => b - a);
    const short = arr.length < need[k];
    const s = (short ? -30 : 0) + (arr[Math.min(arr.length - 1, k === 'GB' ? 0 : 2)] ?? 0);
    if (s < ws) { ws = s; worst = k; }
  }
  return worst;
}
const POS_OF = { GB: ['GB'], D: ['DC', 'DD', 'DG'], M: ['MDC', 'MC', 'MOC'], A: ['AG', 'AD', 'BU'] };

export function aiTransferRound(g, prob) {
  const all = Object.values(g.players);
  const ulg = userClub(g).lg;
  for (const c of simClubs(g)) {
    const cid = c.id;
    if (cid === g.user || !chance(prob)) continue;
    const sq = squadOf(g, cid);
    if (sq.length >= 26) continue;
    const line = needPos(g, cid);
    const lvl = teamLevel(sq);
    const cands = all.filter((p) => !p.youth && !p.loan && p.club !== cid && p.club !== g.user && POS_OF[line].includes(p.pos)
      && rawAt(p, p.pos) > lvl - 3 && rawAt(p, p.pos) < lvl + 8 && p.age < 32
      && (!p.club || g.clubs[p.club].rep <= c.rep + 4));
    if (!cands.length) continue;
    const p = pick(cands.slice(0, 60));
    const fee = p.club ? Math.round(value(p, g.season) * rnd(1.0, 1.35) / 1e4) * 1e4 : 0;
    if (fee > c.tBudget || fee > c.balance * 0.7) continue;
    if (p.club) {
      const sellerSq = squadOf(g, p.club);
      if (sellerSq.length <= 18) continue;
      if (!lineOk(sellerSq, p)) continue;
      const rank = sellerSq.map((x) => rawAt(x, x.pos)).sort((a, b) => b - a).indexOf(rawAt(p, p.pos));
      if (rank < 5 && !chance(0.3)) continue;
    }
    const fromName = p.club ? g.clubs[p.club].name : 'libre';
    const fromLg = p.club ? g.clubs[p.club].lg : null;
    transferPlayer(g, p, cid, fee, { years: rint(2, 4) });
    if (fee >= 25e6 || c.lg === ulg || fromLg === ulg) news(g, `${longName(p)} (${ovr(p)}) : ${fromName} → ${c.name}${fee ? `, ${money(fee)}` : ', libre'}.`);
    // dégraissage
    if (sq.length > 24) {
      const worst = sq.filter((x) => lineOk(sq, x)).sort((a, b) => rawAt(a, a.pos) - rawAt(b, b.pos))[0];
      if (worst) { worst.club = null; worst.at = null; worst.until = 0; }
    }
  }
}

const LINE_MIN = { GB: 2, D: 6, M: 5, A: 3 };
const lineKey = (p) => (p.pos === 'GB' ? 'GB' : POS_LINE[p.pos]);
function lineOk(sq, p) {
  const k = lineKey(p);
  return sq.filter((x) => lineKey(x) === k).length > LINE_MIN[k];
}
// Dépannage : un club IA sans gardien disponible recrute un agent libre
function aiEmergency(g) {
  for (const c0 of simClubs(g)) {
    const cid = c0.id;
    if (cid === g.user) continue;
    const sq = squadOf(g, cid);
    for (const k of ['GB', 'D', 'M', 'A']) {
      const avail = sq.filter((x) => lineKey(x) === k && x.inj <= 0 && x.susp <= 0).length;
      const need = k === 'GB' ? 1 : { D: 4, M: 3, A: 2 }[k];
      if (avail >= need) continue;
      const c = g.clubs[cid];
      const target = ovrForRep(c.rep) - 5;
      let p = Object.values(g.players).filter((x) => !x.club && lineKey(x) === k).sort((a, b) => Math.abs(rawAt(a, a.pos) - target) - Math.abs(rawAt(b, b.pos) - target))[0];
      if (!p) { p = genPlayer({ pos: pick(POS_OF[k]), target, country: LEAGUES[c.lg].cc }); g.players[p.id] = p; }
      p.club = cid; p.at = cid; p.until = g.season + 1; p.wage = Math.round(marketWage(p) / 50) * 50; p.joined = g.season;
      dirty(g);
    }
  }
}

function aiBidsForUser(g) {
  const uc = userClub(g);
  const sq = squadOf(g, g.user).filter((p) => !p.loan || p.club === g.user);
  if (g.offers.filter((o) => o.status === 'open').length >= 3) return;
  const listed = sq.filter((p) => p.listed);
  const pool = [...listed, ...listed, ...sq.filter((p) => ovr(p) >= ovrForRep(uc.rep) + 2 || (p.age <= 22 && p.pot > ovr(p) + 8))];
  if (!pool.length || !chance(listed.length ? 0.55 : 0.28)) return;
  const p = pick(pool);
  if (g.offers.some((o) => o.pid === p.id && o.status === 'open')) return;
  const buyers = simClubs(g).filter((c) => c.id !== g.user && c.tBudget > value(p, g.season) * 0.8 && teamLevel(squadOf(g, c.id)) < rawAt(p, p.pos) + 4);
  if (!buyers.length) return;
  const b = buyers.sort((x, y) => y.rep - x.rep)[rint(0, Math.min(3, buyers.length - 1))];
  const base = p.listed && p.ask ? p.ask : value(p, g.season);
  let fee = Math.round(base * rnd(0.72, 1.18) / 1e4) * 1e4;
  if (p.clause && fee >= p.clause) fee = p.clause;
  const max = Math.round(base * rnd(1.05, 1.4) / 1e4) * 1e4;
  const o = { id: uid('o'), pid: p.id, from: b.id, fee, max: Math.max(max, fee), status: 'open', exp: g.md + 2, round: 0 };
  g.offers.unshift(o);
  const clauseTxt = p.clause && fee >= p.clause ? ' C\'est le montant de sa clause : s\'il dit oui, vous ne pouvez rien faire.' : '';
  push(g, 'offer', `${b.name} veut ${fullName(p)}`, `${money(fee)} sur la table pour ${longName(p)}.${clauseTxt}`, { offerId: o.id });
  if (p.pers === 'ambitieux' && b.rep > uc.rep + 5) { p.happy = clamp(p.happy - 6, 0, 100); }
}

export function respondOffer(g, offerId, action, counter) {
  const o = g.offers.find((x) => x.id === offerId);
  if (!o || o.status !== 'open') return { msg: 'Offre expirée.' };
  const p = g.players[o.pid];
  if (!p || p.club !== g.user) { o.status = 'closed'; return { msg: 'Il n\'est plus chez vous.' }; }
  const b = g.clubs[o.from];
  if (action === 'accept') {
    o.status = 'accepted';
    sellToAI(g, p.id, b.id, o.fee);
    moment(g, { kind: 'sale', pid: p.id, to: b.id, fee: o.fee });
    return { msg: `${fullName(p)} part à ${b.name} pour ${money(o.fee)}.`, ok: true };
  }
  if (action === 'reject') {
    if (p.clause && o.fee >= p.clause) {
      o.status = 'accepted';
      sellToAI(g, p.id, b.id, o.fee);
      return { msg: `Clause payée : ${fullName(p)} part quand même à ${b.name}.`, ok: true };
    }
    o.status = 'rejected';
    if (p.pers === 'ambitieux' && b.rep > userClub(g).rep) { p.mor = clamp(p.mor - 12, 0, 100); p.happy = clamp(p.happy - 12, 0, 100); return { msg: `Refusé. ${fullName(p)} rêvait de ${b.name}, il fait la tête.` }; }
    return { msg: 'Offre refusée.' };
  }
  if (action === 'counter') {
    if (g.phase === 'season' || g.phase === 'pre') {
      o.pending = { counter, due: (g.day || 0) + 1 };
      return { msg: `Contre-offre à ${money(counter)} envoyée. ${b.name} répond demain.` };
    }
    return counterReply(g, o, counter);
  }
  return { msg: '' };
}

function counterReply(g, o, counter) {
  const p = g.players[o.pid];
  const b = g.clubs[o.from];
  delete o.pending;
  if (!p || p.club !== g.user || o.status !== 'open') { o.status = 'closed'; return { msg: '' }; }
  {
    o.round++;
    if (counter <= o.max) { o.fee = counter; o.status = 'accepted'; sellToAI(g, p.id, b.id, counter); moment(g, { kind: 'sale', pid: p.id, to: b.id, fee: counter }); return { msg: `${b.name} paie ${money(counter)}. ${fullName(p)} fait ses valises.`, ok: true }; }
    if (o.round >= 2 || counter > o.max * 1.35) { o.status = 'withdrawn'; return { msg: `${b.name} se retire.` }; }
    o.fee = Math.round(((o.fee + o.max) / 2) / 1e4) * 1e4;
    return { msg: `${b.name} remonte à ${money(o.fee)}.` };
  }
  return { msg: '' };
}

function expireOffers(g) {
  for (const o of g.offers) if (o.status === 'open' && !o.pending && (g.md > o.exp || !isWindow(g))) o.status = 'expired';
  g.offers = g.offers.filter((o, i) => o.status === 'open' || i < 15);
}

// ---------- Jours ----------
// Séance prévue pour l'effectif de l'utilisateur tel jour
export function sessionOf(g, day) {
  const on = (d) => g.phase === 'season' || (g.phase === 'pre' && d >= PRE) ? userMatchOn({ ...g, phase: 'season' }, d) : null;
  if (on(day)) return 'match';
  if (on(day - 1)) return 'recup';
  if (on(day + 1)) return 'veille';
  const plan = g.training.plan || {};
  if (plan[dow(day)] === 'repos' || (g.training.focus === 'repos' && !plan[dow(day)])) return 'repos';
  return 'train';
}
export const SESSION = {
  match: { label: 'Match', rec: 0 },
  recup: { label: 'Récup', rec: 2.1 },
  veille: { label: 'Mise en place', rec: 1.3 },
  repos: { label: 'Repos', rec: 2.4 },
  train: { label: 'Entraînement', rec: 1 },
};

function daily(g) {
  const tr = g.training;
  const sess = sessionOf(g, g.day);
  const drillToday = sess === 'train' ? ((tr.plan || {})[dow(g.day)] || 'auto') : null;
  const mult = (sess === 'train' ? (tr.intensity === 'high' ? 0.55 : tr.intensity === 'low' ? 1.25 : 0.9) : SESSION[sess].rec) * (drillToday === 'physique' ? 0.8 : 1);
  for (const p of Object.values(g.players)) {
    const base = (16 + p.a.phy / 10) / 7;
    const mine = p.at === g.user && !p.youth;
    p.fit = clamp(p.fit + base * (mine ? mult : 1.05), 0, 100);
    if (mine && sess === 'train' && p.inj <= 0 && chance((tr.intensity === 'high' ? 0.0014 : tr.intensity === 'low' ? 0.0004 : 0.0008) * (tr.focus === 'physique' || drillToday === 'physique' ? 0.7 : 1))) {
      p.inj = rint(1, 3); p.injName = injuryName(p.inj);
      push(g, 'squad', `Blessé à l'entraînement : ${fullName(p)}`, `${longName(p)} (${p.injName.toLowerCase()}), ${p.inj} semaine${p.inj > 1 ? 's' : ''} sans lui.`, { bad: true });
    }
  }
  if (sessionOf(g, g.day - 1) === 'match') g.prep = { att: 0, def: 0, cpa: 0 };
  if (sess === 'train') {
    const t = g.tactic;
    const drill = (tr.plan || {})[dow(g.day)] || 'auto';
    const k = tr.intensity === 'high' ? 1.25 : tr.intensity === 'low' ? 0.75 : 1;
    tr.tally = tr.tally || {}; tr.tally[drill] = (tr.tally[drill] || 0) + 1;
    const prep = g.prep || (g.prep = { att: 0, def: 0, cpa: 0 });
    if (drill === 'tactique') {
      const f = tr.drill && FORMATIONS[tr.drill] ? tr.drill : t.formation;
      setFam(t, f, famOf(t, f) + 3.5 * k);
      if (f !== t.formation) setFam(t, t.formation, t.fam + 0.2);
    } else {
      setFam(t, t.formation, t.fam + (drill === 'auto' && tr.focus === 'collectif' ? 0.6 : 0.15));
      if (drill === 'attaque') prep.att = Math.min(3, prep.att + 1);
      if (drill === 'defense') prep.def = Math.min(3, prep.def + 1);
      if (drill === 'cpa') prep.cpa = Math.min(3, prep.cpa + 1);
    }
  }
  // réponses en attente : négociations, contre-offres
  resolveTalks(g);
  for (const o of g.offers) if (o.pending && o.pending.due <= g.day) {
    const r = counterReply(g, o, o.pending.counter);
    const pl = g.players[o.pid];
    push(g, 'offer', `${g.clubs[o.from].name} répond`, r.msg || 'Pas de réponse.', { offerId: o.status === 'open' ? o.id : undefined, stop: true, good: r.ok, pid: pl?.id });
  }
  // fenêtres de mercato
  const win = windows(g);
  if (g.phase === 'season') {
    if (g.day === win.summer + 1 || g.day === win.winter[1] + 1) { enforceCap(g); push(g, 'info', 'Le mercato ferme', g.day > win.winter[0] ? 'Plus aucun transfert avant l\'été.' : `Prochaine ouverture le ${fmtDate(g, win.winter[0], { day: 'numeric', month: 'long' })}.`); }
    if (g.day === win.winter[0]) push(g, 'info', 'Le mercato d\'hiver ouvre', `Ouvert jusqu'au ${fmtDate(g, win.winter[1], { day: 'numeric', month: 'long' })}.`);
    if (g.day === win.summer - 2 || g.day === win.winter[1] - 2) push(g, 'info', 'Mercato : plus que trois jours', 'Les dossiers en cours doivent être bouclés avant la fermeture.');
  }
  // le mercato vit aussi pendant la préparation
  if (g.phase === 'pre' && dow(g.day) === 3) { aiTransferRound(g, 0.15); aiBidsForUser(g); }
}

// Avance d'un jour. Bloque si l'utilisateur a un match à jouer aujourd'hui.
export function advanceDay(g) {
  if (g.phase !== 'pre' && g.phase !== 'season') return { blocked: 'phase' };
  const tm = todayMatch(g);
  if (tm) return { blocked: 'match', match: tm };
  if (g.phase === 'season') {
    const w = weekOf(g.day), wd = dow(g.day);
    if (wd === MID) playCompsToday(g, null);
    if (wd === SAT && w === g.md && w < g.weeks) playRound(g, null);
    if (g.phase !== 'season') return { ended: true };
  }
  g.day = (g.day || 0) + 1;
  daily(g);
  if (g.phase === 'pre' && g.day >= PRE) launchSeason(g);
  return {};
}
// Joue le match du jour de l'utilisateur (et tous les autres matchs du jour)
export function playToday(g, userMatch) {
  const tm = todayMatch(g);
  if (!tm) return;
  if (tm.comp === 'league') playRound(g, userMatch);
  else playCompsToday(g, userMatch);
}

// ---------- Événements aléatoires ----------
function randomEvents(g) {
  const uc = userClub(g);
  if (chance(0.03)) {
    const amt = Math.round(uc.sponsor * rnd(0.02, 0.05) / 1e4) * 1e4;
    uc.balance += amt; g.fin.cur.inc.other += amt;
    push(g, 'board', `+${money(amt)} de prime sponsor`, `Un partenaire est content de la visibilité du club et le fait savoir avec un chèque.`, { good: true });
  }
  const t = table(g, uc.lg).find((r) => r.cid === g.user);
  if (t && t.form.length >= 4 && t.form.slice(-4).every((f) => f === 'D') && chance(0.5)) {
    push(g, 'board', 'Ça siffle en tribunes', 'Quatre défaites de suite. Les supporters le font savoir, la direction aussi.', { bad: true });
    for (const p of squadOf(g, g.user)) p.mor = clamp(p.mor - 3, 0, 100);
  }
  if (chance(0.025)) {
    const sq = squadOf(g, g.user).filter((p) => p.pers === 'mercenaire' && p.until > g.season);
    if (sq.length) {
      const p = pick(sq);
      p.happy = clamp(p.happy - 15, 0, 100);
      push(g, 'request', `${fullName(p)} veut une augmentation`, `Son agent trouve que ${money(p.wage)}/sem, c'est trop peu pour ${longName(p)}. Sans prolongation, il risque de lever le pied.`, { pid: p.id });
    }
  }
  // limogeages IA en cours de saison
  if (g.md >= 8 && chance(0.2)) {
    const tb = table(g, pick(SIM_LEAGUES));
    const victim = tb[tb.length - 1 - rint(0, 2)];
    if (victim && victim.cid !== g.user) changeManager(g, victim.cid);
  }
}
function changeManager(g, cid) {
  const c = g.clubs[cid];
  const old = c.mgr;
  c.mgr = pick(MANAGER_NAMES.filter((n) => n !== old));
  c.style = pick(Object.keys(STYLES));
  c.formation = pick(Object.keys(FORMATIONS));
  c.fam = 45; c.coh = Math.max(40, c.coh - 10);
  news(g, `${c.name} se sépare de ${old}. ${c.mgr} arrive avec un ${c.formation}.`);
}

// ---------- Limogeage ----------
function sack(g, reason) {
  g.phase = 'sacked';
  g.manager.sacked++;
  const uc = userClub(g);
  const mrep = g.manager.rep;
  const cands = shuffle(simClubs(g).filter((c) => c.id !== g.user && c.rep < Math.min(uc.rep, mrep + 25) - 2));
  const sameCountry = cands.filter((c) => LEAGUES[c.lg].cc === LEAGUES[uc.lg].cc);
  let offers = [...sameCountry.slice(0, 2), ...cands.filter((c) => !sameCountry.includes(c)).slice(0, 1)].map((c) => c.id);
  if (offers.length < 2) offers = shuffle(simClubs(g).filter((c) => c.id !== g.user)).sort((a, b) => a.rep - b.rep).slice(0, 3).map((c) => c.id);
  g.jobOffers = offers;
  g.sackReason = reason;
  push(g, 'board', 'Fin de l\'aventure', reason, { bad: true });
}

export function takeJob(g, cid) {
  const old = userClub(g);
  // les jeunes de l'ancienne académie restent à l'ancien club (promus dans son effectif)
  for (const p of academyOf(g, old.id)) { p.youth = false; p.role = 'espoir'; }
  for (const o of g.offers) if (o.status === 'open') o.status = 'closed';
  g.talks = {};
  g.user = cid;
  dirty(g);
  const uc = userClub(g);
  for (const p of genYouth(uc, g.season, 4, uc.fac.youth)) g.players[p.id] = p;
  if (g.leagues[uc.lg].fixtures) {
    const W = roundsOf(g, uc.lg);
    if (W !== g.weeks) rescaleSchedule(g, W);
    g.weeks = W; g.md = g.leagues[uc.lg].played;
    g.day = g.md === 0 ? Math.min(g.day || 0, PRE - 1) : PRE + g.md * 7;
  }
  g.tactic = defaultTactic();
  g.tactic.formation = uc.formation in FORMATIONS ? uc.formation : '4-3-3';
  g.board = { conf: 58 };
  g.ffp = { strikes: 0, ban: false, deduction: 0, forced: 0 };
  g.offers = [];
  g.manager.clubs.push(uc.name);
  g.manager.rep = Math.max(30, g.manager.rep - 8);
  g.fin = { cur: emptyLedger(), hist: g.fin.hist };
  setBudgets(g, uc, true);
  for (const p of squadOf(g, uc.id)) { p.role = expectedRole(p, squadOf(g, uc.id)); p.happy = rint(55, 75); }
  setObjective(g);
  g.phase = g.md >= g.weeks ? 'end' : g.md === 0 ? 'pre' : 'season';
  if (g.phase === 'end') endSeason(g);
  moment(g, { kind: 'welcome', cid: uc.id, job: true });
  push(g, 'info', `Nouveau banc : ${uc.name}`, `Vous rebondissez à ${uc.name}, en ${leagueOf(g, uc.id).name}. La direction veut ceci : ${g.board.objLabel.toLowerCase()}.`);
  g.jobOffers = null;
}

// ---------- Fin de saison ----------
// Barrages : 4 équipes en tableau, 3 en échelle (le moins bien classé commence)
function playoff(g, ids) {
  const play = (h, a) => {
    const m = runLite(h === g.user ? userSide(g, true) : aiSide(g, h, true), a === g.user ? userSide(g, false) : aiSide(g, a, false));
    const hg = m.home.goals, ag = m.away.goals;
    const w = hg > ag ? h : ag > hg ? a : (chance(0.5) ? h : a);
    return { h, a, hg, ag, w, tab: hg === ag };
  };
  const games = [];
  let finalists;
  if (ids.length >= 4) {
    const s1 = play(ids[0], ids[3]), s2 = play(ids[1], ids[2]);
    games.push(s1, s2); finalists = [s1.w, s2.w];
  } else if (ids.length === 3) {
    const s1 = play(ids[1], ids[2]);
    games.push(s1); finalists = [ids[0], s1.w];
  } else finalists = ids;
  if (finalists.length < 2) return { winner: finalists[0], games };
  const f = play(finalists[0], finalists[1]);
  games.push({ ...f, final: true });
  return { winner: f.w, games };
}

// Montées et descentes entre championnats liés
function computeMoves(g, tables) {
  const moves = []; // { cid, from, to, why }
  const playoffs = {};
  for (const lg of SIM_LEAGUES) {
    const L = LEAGUES[lg];
    if (!L.down) continue;
    const t = tables[lg];
    const down = t.slice(-L.rel).map((r) => r.cid);
    for (const cid of down) moves.push({ cid, from: lg, to: L.down, why: 'down' });
    const D = LEAGUES[L.down];
    let up = [];
    if (D.sim) {
      const td = tables[L.down];
      up = td.slice(0, D.auto || L.rel).map((r) => r.cid);
      if (D.playoff && up.length < L.rel) {
        const ids = td.slice(D.playoff[0] - 1, D.playoff[1]).map((r) => r.cid);
        const po = playoff(g, ids);
        playoffs[L.down] = po;
        up.push(po.winner);
      }
    } else {
      // division non simulée : les plus solides du réservoir montent
      const pool = [...g.leagues[L.down].clubs];
      while (up.length < L.rel && pool.length) {
        const c = weightedPick(pool, (cid) => Math.pow(g.clubs[cid].rep, 3));
        up.push(c); pool.splice(pool.indexOf(c), 1);
      }
    }
    for (const cid of up) moves.push({ cid, from: L.down, to: lg, why: 'up' });
  }
  return { moves, playoffs };
}
function weightedPick(arr, fn) {
  const ws = arr.map(fn); const tot = ws.reduce((a, b) => a + b, 0);
  let r = Math.random() * tot;
  for (let i = 0; i < arr.length; i++) { r -= ws[i]; if (r <= 0) return arr[i]; }
  return arr[arr.length - 1];
}

export function endSeason(g) {
  const uc = userClub(g);
  const tables = {};
  for (const lg of SIM_LEAGUES) tables[lg] = table(g, lg);
  const myT = tables[uc.lg];
  const n = myT.length;
  const pos = myT.findIndex((r) => r.cid === g.user) + 1;
  const myRow = myT[pos - 1];
  // primes de classement et bilan simplifié des clubs IA
  for (const lg of SIM_LEAGUES) {
    const L = LEAGUES[lg];
    tables[lg].forEach((r, i) => {
      const c = g.clubs[r.cid];
      const prize = L.tvBonus * (tables[lg].length - 1 - i) / (tables[lg].length - 1);
      if (r.cid === g.user) { g.fin.cur.inc.prize += prize; c.balance += prize; return; }
      const e = econ(g, c);
      c.balance += tvShare(c) + prize + c.sponsor + e.gate - wageBill(g, r.cid) * SEASON_WEEKS;
      if (c.balance < 0) c.balance = Math.round(e.ref * SEASON_WEEKS * rnd(0.05, 0.15) / 1e5) * 1e5; // un repreneur éponge
    });
  }
  const { moves, playoffs } = computeMoves(g, tables);
  g.pendingMoves = moves;
  g.uclNext = uclQualifiers(g, tables);
  const myMove = moves.find((m) => m.cid === g.user);
  const promoted = myMove?.why === 'up';
  const relegated = myMove?.why === 'down';
  const champion = pos === 1;
  const target = g.board.objTarget;
  const L = LEAGUES[uc.lg];
  let dConf, verdict;
  if (champion) { dConf = 30; verdict = L.tier !== 1 ? 'Champions, et la montée avec. La direction sort le champagne.' : target === 1 ? 'Champions. On vous l\'avait demandé, vous l\'avez fait.' : 'Champions. Personne ne vous voyait là, sauf vous.'; }
  else if (promoted) { dConf = 26; verdict = 'Montée validée. Le club change d\'étage.'; }
  else if (relegated) { dConf = -38; verdict = 'Relégation. La saison qu\'on voudrait oublier.'; }
  else if (pos <= target) { dConf = 14 + (target - pos) * 2.5; verdict = 'Contrat rempli. La direction vous fait confiance pour la suite.'; }
  else if (pos <= target + 2) { dConf = -8; verdict = 'Pas loin, mais pas assez. On attend mieux.'; }
  else { dConf = -24; verdict = 'Objectif raté, et pas de peu. Votre crédit fond.'; }
  // FFP
  const Lg = g.fin.cur;
  const result = ffpResult(Lg);
  const limit = L.ffpLoss;
  let ffpVerdict;
  g.ffp.deduction = 0; g.ffp.ban = false;
  if (result < -limit) {
    g.ffp.strikes++;
    dConf -= 10;
    if (g.ffp.strikes === 1) { g.ffp.ban = true; ffpVerdict = `Perte de ${money(-result)}, au-delà des ${money(limit)} tolérés. Premier avertissement : pas de recrue cet été.`; }
    else { g.ffp.ban = true; g.ffp.deduction = 6; g.ffp.forced = 1; ffpVerdict = `Récidive avec ${money(-result)} de pertes. Pas de recrue, 6 points en moins et une vente imposée.`; }
  } else {
    if (g.ffp.strikes > 0) g.ffp.strikes--;
    ffpVerdict = result >= 0 ? `Exercice bénéficiaire : ${money(result)}. Rien à signaler.` : `Perte de ${money(-result)}, sous la limite de ${money(limit)}. Ça passe.`;
  }
  g.board.conf = clamp(g.board.conf + dConf, 0, 100);
  g.manager.rep = clamp(g.manager.rep + dConf / 6 + (champion ? 5 : 0), 10, 99);
  g.manager.seasons++;
  if (champion) g.manager.trophies.push(`${L.name} ${yearLabel(g)}`);
  const all = Object.values(g.players).filter((p) => p.st.apps > 0 && p.at);
  const scorers = all.filter((p) => g.clubs[p.at]?.lg === uc.lg).sort((a, b) => b.st.g - a.st.g);
  const mine = squadOf(g, g.user).filter((p) => p.st.apps >= 5);
  const avgR = (p) => p.st.rt / p.st.apps;
  const bestMine = [...mine].sort((a, b) => avgR(b) - avgR(a))[0];
  const youngMine = [...mine].filter((p) => p.age <= 21).sort((a, b) => avgR(b) - avgR(a))[0];
  const sacked = g.board.conf < 12 && !g.demoKeepJob;
  const champs = SIM_LEAGUES.map((lg) => ({ lg, cid: tables[lg][0].cid }));
  g.summary = {
    season: g.season, label: yearLabel(g), lg: uc.lg, n, pos, pts: myRow.pts, w: myRow.w, d: myRow.d, l: myRow.l, gf: myRow.gf, ga: myRow.ga,
    obj: g.board.objLabel, target, verdict, dConf, conf: g.board.conf, promoted, relegated, champion,
    champs, moves, playoffs: Object.fromEntries(Object.entries(playoffs).map(([k, v]) => [k, v])),
    cups: Object.values(g.comps || {}).map((c) => ({ id: c.id, name: c.name, short: c.short, winner: c.winner })), runs: userCupRuns(g), ucl: g.uclNext.includes(g.user),
    ffp: { result, limit, verdict: ffpVerdict, ok: result >= -limit },
    fin: JSON.parse(JSON.stringify(Lg)), balance: uc.balance,
    topScorer: scorers[0] ? { name: longName(scorers[0]), club: g.clubs[scorers[0].at].name, g: scorers[0].st.g } : null,
    best: bestMine ? { name: longName(bestMine), r: avgR(bestMine).toFixed(2), g: bestMine.st.g } : null,
    young: youngMine ? { name: longName(youngMine), r: avgR(youngMine).toFixed(2), age: youngMine.age } : null,
    sacked,
  };
  g.history.push({ season: g.season, label: yearLabel(g), club: uc.name, lg: uc.lg, pos, n, pts: myRow.pts, result, champion, promoted, relegated });
  g.phase = 'end';
}

// Un club descend dans une division non jouée : son effectif disparaît, les meilleurs deviennent libres
function dropToPool(g, cid) {
  const sq = Object.values(g.players).filter((p) => p.club === cid || p.at === cid);
  sq.sort((a, b) => rawAt(b, b.pos) - rawAt(a, a.pos));
  sq.forEach((p, i) => {
    if (p.loan) { p.at = p.club === cid ? null : p.club; p.loan = null; }
    if (p.club !== cid) return;
    if (i < 4 && p.age < 31) { p.club = null; p.at = null; p.until = 0; p.youth = false; }
    else delete g.players[p.id];
  });
}
function riseFromPool(g, cid) {
  dirty(g);
  const c = g.clubs[cid];
  c.fac = c.fac || { train: facLevel(c.rep), youth: facLevel(c.rep) };
  for (const p of genSquad(c, g.season, 22)) g.players[p.id] = p;
}

export function nextSeason(g) {
  if (g.phase !== 'end') return;
  const s = g.summary;
  const uc0 = userClub(g);
  let sackedNow = s?.sacked;
  const tables = {};
  for (const lg of SIM_LEAGUES) tables[lg] = table(g, lg);
  // réputation selon le classement par rapport aux attentes
  for (const lg of SIM_LEAGUES) tables[lg].forEach((r, i) => {
    const c = g.clubs[r.cid];
    const exp = repRank(g, r.cid);
    c.rep = clamp(c.rep + (exp - (i + 1)) * 0.35 + rnd(-0.8, 0.8), 35, 95);
  });
  // montées / descentes
  const moves = g.pendingMoves || [];
  for (const mv of moves) {
    const c = g.clubs[mv.cid];
    g.leagues[mv.from].clubs = g.leagues[mv.from].clubs.filter((x) => x !== mv.cid);
    g.leagues[mv.to].clubs.push(mv.cid);
    c.lg = mv.to;
    c.rep = clamp(c.rep + (mv.why === 'up' ? 3 : -3), 35, 95);
    if (!LEAGUES[mv.from].sim && LEAGUES[mv.to].sim) riseFromPool(g, mv.cid);
  }
  g.pendingMoves = null;
  // l'utilisateur sort des championnats joués : la direction ne peut plus suivre
  const outOfGame = !LEAGUES[userClub(g).lg].sim;
  g.fin.hist.push({ season: g.season, label: yearLabel(g), ...JSON.parse(JSON.stringify(g.fin.cur)), result: ffpResult(g.fin.cur), club: uc0.name });
  g.fin.cur = emptyLedger();
  g.season++;
  const retired = [], leftFree = [];
  for (const p of Object.values(g.players)) {
    if (p.loan) {
      if (p.loan.to === g.user && p.at === g.user) leftFree.push({ p, why: 'retour de prêt' });
      p.at = p.club; p.loan = null;
    }
    if (p.club !== g.user && p.club) {
      const share = LEAGUES[g.clubs[p.club]?.lg]?.foreign ? rnd(0.4, 0.9) : clamp(p.st.mins / (34 * 90), 0, 1);
      progressSeasonBatch(p, g.clubs[p.club]?.fac?.train || 2, share);
    }
    p.car.apps += p.st.apps; p.car.g += p.st.g; p.car.as += p.st.as;
    p.lastSt = { ...p.st };
    p.st = { apps: 0, g: 0, as: 0, rt: 0, mins: 0 };
    p.yel = 0; p.susp = 0; p.hist = p.club === g.user ? p.hist : [];
    p.age++;
    p.fit = 100; p.form = 55;
    const o = rawAt(p, p.pos);
    if ((p.age >= 34 && chance((p.age - 33) * 0.28)) || (p.age >= 32 && o < 55 && chance(0.5)) || (!p.club && p.age >= 31 && chance(0.4))) {
      if (p.club === g.user) retired.push(p);
      delete g.players[p.id];
      continue;
    }
    if (p.club && !p.youth && p.until < g.season) {
      if (p.club === g.user) { leftFree.push({ p, why: 'fin de contrat' }); p.club = null; p.at = null; p.until = 0; continue; }
      if (chance(o > ovrForRep(g.clubs[p.club].rep) - 4 ? 0.75 : 0.35)) { p.until = g.season + rint(1, 3); p.wage = Math.round(marketWage(p) * rnd(0.9, 1.1) / 50) * 50; }
      else { p.club = null; p.at = null; p.until = 0; }
    }
    if (!p.club) { p.at = null; p.listed = false; }
  }
  dirty(g);
  // clubs descendus hors des championnats joués (après les contrats, pour garder l'effectif de l'utilisateur)
  for (const mv of moves) if (mv.why === 'down' && !LEAGUES[mv.to].sim && mv.cid !== g.user) dropToPool(g, mv.cid);
  const uc = userClub(g);
  for (const p of academyOf(g, g.user)) {
    if (p.age >= 20) { delete g.players[p.id]; push(g, 'youth', `${fullName(p)} quitte le centre`, `À 20 ans et sans place en équipe première, ${longName(p)} part libre.`); }
  }
  for (const p of genYouth(uc, g.season, rint(3, 4) + Math.floor(uc.fac.youth / 2), uc.fac.youth)) g.players[p.id] = p;
  for (const c of simClubs(g)) {
    const cid = c.id;
    if (cid === g.user) continue;
    for (const y of genYouth(c, g.season, rint(1, 2), c.fac.youth)) { y.youth = false; y.age = rint(17, 18); g.players[y.id] = y; }
    dirty(g);
    let sq = squadOf(g, cid);
    while (sq.length < 21) {
      const line = needPos(g, cid);
      const target = ovrForRep(c.rep) - rnd(0, 7);
      const free = Object.values(g.players).filter((p) => !p.club && POS_OF[line].includes(p.pos) && Math.abs(rawAt(p, p.pos) - target) < 6);
      const p = free.length ? pick(free) : genPlayer({ pos: pick(POS_OF[line]), target, club: cid, country: LEAGUES[c.lg].cc });
      if (!g.players[p.id]) g.players[p.id] = p;
      p.club = cid; p.at = cid; p.until = g.season + rint(1, 3); p.wage = Math.round(marketWage(p) / 50) * 50; p.joined = g.season;
      dirty(g);
      sq = squadOf(g, cid);
    }
    if (sq.length > 26) sq.sort((a, b) => rawAt(a, a.pos) - rawAt(b, b.pos)).slice(0, sq.length - 25).forEach((p) => { p.club = null; p.at = null; p.until = 0; });
    const rows = tables[c.lg];
    const pos = rows ? rows.findIndex((r) => r.cid === cid) + 1 : 0;
    if (pos && pos > repRank(g, cid) + 4 && chance(0.6)) changeManager(g, cid);
  }
  // clubs étrangers : effectif réel complété par des joueurs générés
  for (const c of Object.values(g.clubs)) {
    if (!LEAGUES[c.lg].foreign) continue;
    let sq = squadOf(g, c.id);
    while (sq.length < 20) {
      const line = needPos(g, c.id);
      const p = genPlayer({ pos: pick(POS_OF[line]), target: ovrForRep(c.rep) - rnd(1, 7), club: c.id, country: LEAGUES[c.lg].cc });
      Object.assign(p, { at: c.id, until: g.season + rint(1, 3), joined: g.season });
      g.players[p.id] = p;
      dirty(g);
      sq = squadOf(g, c.id);
    }
  }
  let free = Object.values(g.players).filter((p) => !p.club);
  if (free.length > 130) { free.sort((a, b) => rawAt(a, a.pos) - rawAt(b, b.pos)).slice(0, free.length - 130).forEach((p) => delete g.players[p.id]); free = free.slice(-130); }
  if (free.length < 80) for (let i = 0; i < 80 - free.length; i++) {
    const p = genPlayer({ pos: pick(['GB', 'DC', 'DD', 'DG', 'MDC', 'MC', 'MOC', 'AG', 'AD', 'BU']), target: rnd(55, 74) });
    p.club = null; p.at = null; g.players[p.id] = p;
  }
  for (let i = 0; i < 3; i++) aiTransferRound(g, 0.5);
  for (const c of simClubs(g)) setBudgets(g, c);
  g.board.conf = clamp(50 + (g.board.conf - 50) * 0.6, 20, 85);
  g.board.warned = false;
  g.offers = []; g.talks = {};
  g.lastMatch = null;
  if (retired.length) push(g, 'squad', retired.length > 1 ? 'Ils raccrochent' : `${fullName(retired[0])} raccroche`, `${retired.map(longName).join(', ')} ${retired.length > 1 ? 'arrêtent' : 'arrête'} sa carrière. Merci pour tout.`);
  const gone = leftFree.filter((x) => x.why === 'fin de contrat');
  if (gone.length) push(g, 'contract', 'Départs en fin de contrat', `${gone.map((x) => longName(x.p)).join(', ')} ${gone.length > 1 ? 'partent' : 'part'} libre${gone.length > 1 ? 's' : ''}.`);
  if (s?.promoted && !outOfGame) push(g, 'board', `Bienvenue en ${LEAGUES[uc.lg].name}`, `Plus de droits TV, un plafond salarial relevé, et des adversaires d'un autre calibre.`, { good: true });
  if (s?.relegated && !outOfGame) push(g, 'board', `Retour en ${LEAGUES[uc.lg].name}`, `Les revenus baissent et le plafond salarial aussi. Surveillez la masse salariale avant la fin du mercato.`, { bad: true });
  for (const p of squadOf(g, g.user)) { p.role = p.role || expectedRole(p, squadOf(g, g.user)); p.happy = clamp(p.happy * 0.6 + 28, 0, 100); p.starts = 0; p.seen = 0; }
  g.tactic.xi = []; g.tactic.bench = [];
  g.summary = null;
  if (g.ffp.forced && !outOfGame) {
    const top = squadOf(g, g.user).filter((p) => !p.loan).sort((a, b) => b.wage - a.wage)[0];
    if (top) {
      const buyer = simClubs(g).filter((c) => c.id !== g.user).sort((a, b) => b.balance - a.balance)[rint(0, 4)];
      const fee = Math.round(value(top, g.season) * 0.7 / 1e4) * 1e4;
      transferPlayer(g, top, buyer.id, fee);
      push(g, 'ffp', 'Vente imposée', `Sanction du fair-play financier : ${longName(top)} part à ${buyer.name} pour ${money(fee)}, 70 % de sa valeur.`, { bad: true });
    }
    g.ffp.forced = 0;
  }
  if (outOfGame) {
    // le club quitte le jeu : on garde son effectif hors championnat, l'entraîneur cherche un banc
    dropToPool(g, uc.id);
    startSeason2(g);
    sack(g, `${uc.name} descend en ${LEAGUES[uc.lg].name}, et la direction repart de zéro sans vous.`);
    return;
  }
  if (sackedNow) { startSeason(g); sack(g, 'La saison a été trop loin des attentes. La direction met fin à votre contrat.'); return; }
  startSeason(g);
  setFam(g.tactic, g.tactic.formation, Math.max(60, g.tactic.fam - 10));
}
// Calendrier sans club utilisateur jouable (avant une reprise de poste)
function startSeason2(g) {
  for (const lg of SIM_LEAGUES) {
    const L = g.leagues[lg];
    L.fixtures = roundRobin(shuffle(L.clubs)); L.results = []; L.played = 0;
  }
  g.weeks = 38; g.md = 0; g.day = 0; g.phase = 'pre';
  buildComps(g);
  for (const p of Object.values(g.players)) { p.starts = 0; p.seen = 0; }
}

// ---------- Installations ----------
export const FAC_COST = [0, 2e6, 6e6, 15e6, 35e6];
export function upgradeFacility(g, key) {
  const uc = userClub(g);
  if (key === 'stadium') {
    const seats = Math.round(uc.cap * 0.15 / 500) * 500 || 500;
    const cost = seats * 2500;
    if (uc.balance < cost) return { ok: false, msg: 'Pas assez en caisse.' };
    uc.balance -= cost; uc.cap += seats; g.fin.cur.exp.fac += cost;
    return { ok: true, msg: `${seats.toLocaleString('fr-FR')} places en plus.` };
  }
  const lvl = uc.fac[key];
  if (lvl >= 5) return { ok: false, msg: 'Déjà au maximum.' };
  const cost = FAC_COST[lvl];
  if (uc.balance < cost) return { ok: false, msg: 'Pas assez en caisse.' };
  uc.balance -= cost; uc.fac[key]++; g.fin.cur.exp.fac += cost;
  return { ok: true, msg: `${key === 'train' ? 'Centre d\'entraînement' : 'Centre de formation'} : niveau ${uc.fac[key]}.` };
}
export function stadiumCost(g) { const uc = userClub(g); const seats = Math.round(uc.cap * 0.15 / 500) * 500 || 500; return { seats, cost: seats * 2500 }; }

// Réaffectation budget transferts ↔ salaires (1 k€/sem ≈ 52 k€ sur une saison)
export function shiftBudget(g, dir) {
  const uc = userClub(g);
  const step = Math.max(1000, Math.round(uc.wCap * 0.03 / 1000) * 1000); // €/sem
  const cost = step * 52;
  if (dir > 0) { if (uc.tBudget < cost) return false; uc.tBudget -= cost; uc.wCap += step; }
  else { if (uc.wCap - step < wageBill(g, g.user)) return false; uc.wCap -= step; uc.tBudget += cost; }
  uc.wCap = Math.round(uc.wCap); uc.tBudget = Math.round(uc.tBudget);
  return true;
}

// ---------- Jeunes ----------
export function promoteYouth(g, pid) {
  const p = g.players[pid];
  p.youth = false; p.role = 'espoir'; p.at = g.user;
  dirty(g);
  p.wage = Math.max(p.wage, Math.round(marketWage(p) / 50) * 50);
  p.until = g.season + 2;
}
export function loanOut(g, pid) {
  const p = g.players[pid];
  const o = ovr(p);
  const cands = simClubs(g).filter((c) => c.id !== g.user && Math.abs(ovrForRep(c.rep) - o) < 9 && squadOf(g, c.id).length < 26);
  if (!cands.length) return { ok: false, msg: 'Personne n\'en veut pour l\'instant.' };
  const c = cands.sort((a, b) => Math.abs(ovrForRep(a.rep) - o - 2) - Math.abs(ovrForRep(b.rep) - o - 2))[rint(0, Math.min(2, cands.length - 1))];
  const pct = clamp(0.5 + (o - ovrForRep(c.rep)) / 20, 0.3, 1);
  p.youth = false;
  p.loan = { to: c.id, from: g.user, pct: Math.round(pct * 100) / 100 };
  p.at = c.id;
  dirty(g);
  g.tactic.xi = g.tactic.xi.map((x) => (x === pid ? null : x));
  g.tactic.bench = g.tactic.bench.filter((x) => x !== pid);
  return { ok: true, msg: `${fullName(p)} part en prêt à ${c.name} (${LEAGUES[c.lg].short}), qui paie ${Math.round(pct * 100)} % du salaire.` };
}

// ---------- Démo accélérée ----------
export function autoManage(g) {
  // gère les décisions de l'utilisateur automatiquement
  let sq = squadOf(g, g.user);
  if (sq.length < 20) for (const y of academyOf(g, g.user).sort((a, b) => ovr(b) - ovr(a)).slice(0, 20 - sq.length)) promoteYouth(g, y.id);
  sq = squadOf(g, g.user);
  if (sq.length < 19 && isWindow(g) && !g.ffp.ban) {
    const uc = userClub(g);
    const free = Object.values(g.players).filter((p) => !p.club).sort((a, b) => ovr(b) - ovr(a));
    for (const p of free) {
      if (squadOf(g, g.user).length >= 21) break;
      const w = Math.round(marketWage(p) * 1.1 / 50) * 50;
      if (wageBill(g, g.user) + w > uc.wCap) continue;
      transferPlayer(g, p, g.user, 0, { years: 2, wage: w, role: 'rotation' });
    }
  }
  for (const o of g.offers) if (o.status === 'open') respondOffer(g, o.id, 'reject');
  for (const m of g.inbox) { if (m.actions && !m.done) handleRequest(g, m.id, 'promise'); m.read = true; }
  autoLineup(g);
}
// Mode démo : un jour, en jouant le match s'il y en a un
export function simDay(g) {
  if (g.phase === 'pre') { advanceDay(g); return; }
  if (g.phase === 'season') {
    if (todayMatch(g)) { autoManage(g); playToday(g, null); }
    advanceDay(g);
    return;
  }
  simWeek(g);
}
export function simWeek(g) {
  if (g.phase === 'pre') { let k = 0; while (g.phase === 'pre' && k++ < 30) advanceDay(g); return; }
  if (g.phase === 'season') { const md = g.md; let k = 0; while (g.phase === 'season' && g.md === md && k++ < 10) simDay(g); return; }
  if (g.phase === 'end') { autoRenew(g); nextSeason(g); return; }
  if (g.phase === 'sacked') { takeJob(g, g.jobOffers[0]); }
}
function autoRenew(g) {
  for (const p of squadOf(g, g.user)) {
    if (p.until <= g.season && !p.loan && ovr(p) >= ovrForRep(userClub(g).rep) - 6 && p.age < 32) {
      const w = Math.round(marketWage(p) * 1.05 / 50) * 50;
      if (wageBill(g, g.user) - p.wage + w <= userClub(g).wCap) { p.wage = w; p.until = g.season + 2; }
    }
  }
}
export function simToSeasonEnd(g) {
  let guard = 0;
  while (g.phase !== 'end' && g.phase !== 'sacked' && guard++ < 80) simWeek(g);
}
