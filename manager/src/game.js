// Logique de carrière : saison, semaines, finances, FFP, board, IA, fin de saison.
import { DIVISIONS, TEAMS_PER_DIV, PROMO, ROUNDS, SUMMER_OPEN_UNTIL, WINTER, SEASON_WEEKS, FORMATIONS, MANAGER_NAMES, STYLES, POS_LINE } from './data.js';
import { genPlayer, ovr, rawAt, value, marketWage, progressWeek, breakthrough, progressSeasonBatch, expectedRole, fullName, longName, rollInjuryWeeks, injuryName, ageRate } from './player.js';
import { genSquad, genYouth, roundRobin, START_YEAR, ovrForRep, teamLevel } from './gen.js';
import { makeSide, autoPick, runQuick } from './engine.js';
import { rnd, rint, pick, chance, clamp, uid, money, avg, gauss, weighted, shuffle } from './util.js';

// ---------- Sélecteurs ----------
export const club = (g, id) => g.clubs[id];
export const userClub = (g) => g.clubs[g.user];
export const squadOf = (g, cid) => Object.values(g.players).filter((p) => p.at === cid && !p.youth);
export const academyOf = (g, cid) => Object.values(g.players).filter((p) => p.club === cid && p.youth);
export const loanedOut = (g, cid) => Object.values(g.players).filter((p) => p.club === cid && p.loan && p.at !== cid);
export const yearLabel = (g) => `${START_YEAR + g.season - 1}/${String(START_YEAR + g.season).slice(2)}`;
export const divOf = (g, cid) => g.clubs[cid].div;
export const isWindow = (g) => g.phase === 'pre' || (g.phase === 'season' && (g.md < SUMMER_OPEN_UNTIL || (g.md >= WINTER[0] && g.md < WINTER[1])));
export const windowName = (g) => (g.phase === 'pre' || g.md < SUMMER_OPEN_UNTIL ? 'été' : 'hiver');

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

export function startCareer(world, { userClubId, managerName, custom }) {
  const g = world;
  g.v = 2;
  g.user = userClubId;
  const uc = g.clubs[userClubId];
  if (custom) {
    // Remplace l'identité du club choisi par le club créé
    Object.assign(uc, { name: custom.name, short: custom.short, colors: custom.colors, city: custom.city || custom.name });
    if (custom.rep != null && custom.rep !== uc.rep) {
      uc.rep = custom.rep;
      for (const p of squadOf(g, uc.id)) delete g.players[p.id];
      for (const p of genSquad(uc, g.season, 22)) g.players[p.id] = p;
    }
  }
  // l'utilisateur a un effectif de 25 + académie
  const extra = genSquad(uc, g.season, 25).slice(22);
  for (const p of extra) g.players[p.id] = p;
  for (const p of genYouth(uc, g.season, 5, uc.fac.youth)) g.players[p.id] = p;
  g.manager = { name: managerName || 'Vous', rep: 40 + uc.rep * 0.2, seasons: 0, trophies: [], clubs: [uc.name], sacked: 0 };
  g.tactic = defaultTactic();
  g.training = { focus: 'collectif', intensity: 'mid' };
  g.ticketLevel = 'normal';
  g.inbox = []; g.offers = []; g.talks = {}; g.news = []; g.history = []; g.lastMatch = null; g.summary = null;
  g.ffp = { strikes: 0, ban: false, deduction: 0, forced: 0, warned: false };
  g.board = { conf: 62 };
  g.fin = { cur: emptyLedger(), hist: [] };
  g.md = 0; g.phase = 'pre';
  for (const cid in g.clubs) setBudgets(g, g.clubs[cid], true);
  for (const p of squadOf(g, uc.id)) { p.role = expectedRole(p, squadOf(g, uc.id)); p.happy = rint(60, 80); }
  startSeason(g, true);
  return g;
}

export function emptyLedger() {
  return { inc: { tv: 0, tickets: 0, sponsor: 0, prize: 0, sales: 0, other: 0 }, exp: { wages: 0, amort: 0, fees: 0, other: 0, fac: 0 }, spent: 0, received: 0 };
}

export function setBudgets(g, c, initial = false) {
  const d = DIVISIONS[c.div];
  const t = clamp((c.rep - d.rep[0]) / (d.rep[1] - d.rep[0]), 0, 1);
  const bill = wageBill(g, c.id);
  let cap = d.wageCap[0] + t * (d.wageCap[1] - d.wageCap[0]);
  if (initial || c.id !== g.user) cap = Math.max(cap, bill * (c.id === g.user ? rnd(1.08, 1.14) : 1.05));
  else if (c.div <= (c.prevDiv ?? c.div)) cap = Math.max(cap, bill * 1.03);
  else cap = Math.max(cap, bill * 0.9); // relégation : effort salarial nécessaire
  c.prevDiv = c.div;
  c.wCap = Math.round(cap / 1000) * 1000;
  c.sponsor = Math.round((d.sponsor[0] + t * (d.sponsor[1] - d.sponsor[0])) * rnd(0.92, 1.08) / 1e4) * 1e4;
  const share = c.id === g.user ? 0.45 : 0.5;
  c.tBudget = Math.max(0, Math.round((c.balance * share) / 1e4) * 1e4);
}

// ---------- Saison ----------
export function startSeason(g, first = false) {
  g.divs.forEach((d) => {
    d.fixtures = roundRobin(shuffle(d.clubs));
    d.results = [];
  });
  g.md = 0;
  g.phase = 'pre';
  setObjective(g);
  const uc = userClub(g);
  for (const p of Object.values(g.players)) { p.starts = 0; p.seen = 0; }
  push(g, 'board', `Objectif ${yearLabel(g)} : ${OBJ[g.board.obj].label}`, `Le conseil d'administration vous fixe l'objectif suivant : ${OBJ[g.board.obj].label.toLowerCase()}. Budget transferts : ${money(uc.tBudget)}. Plafond salarial : ${money(uc.wCap)}/sem.${g.ffp.deduction ? ` Sanction FFP : ${g.ffp.deduction} points de pénalité cette saison.` : ''}${g.ffp.ban ? ' Le club est sous interdiction de recrutement.' : ''}`);
  if (first) push(g, 'info', `Bienvenue à ${uc.name}`, `Vous prenez les commandes de ${uc.name} (${DIVISIONS[uc.div].name}). Préparez votre effectif, votre tactique, puis lancez la saison depuis l'onglet Match. Le mercato d'été est ouvert.`);
}

export const OBJ = {
  titre: { label: 'Remporter le titre', target: 1 },
  promotion: { label: 'Obtenir la montée (top 2)', target: 2 },
  haut: { label: 'Finir dans le haut du tableau (top 4)', target: 4 },
  milieu: { label: 'Finir dans la première moitié (top 6)', target: 6 },
  ventre: { label: 'Finir dans le ventre mou (top 8)', target: 8 },
  maintien: { label: 'Assurer le maintien', target: 10 },
};

export function repRank(g, cid) {
  const div = g.divs[g.clubs[cid].div];
  const sorted = [...div.clubs].sort((a, b) => strengthOf(g, b) - strengthOf(g, a));
  return sorted.indexOf(cid) + 1;
}
export function strengthOf(g, cid) {
  return teamLevel(squadOf(g, cid)) + g.clubs[cid].rep * 0.05;
}

function setObjective(g) {
  const uc = userClub(g);
  const r = repRank(g, uc.id);
  let obj;
  if (uc.div === 0) obj = r === 1 ? 'titre' : r <= 4 ? 'haut' : r <= 7 ? 'milieu' : r <= 9 ? 'ventre' : 'maintien';
  else obj = r <= 2 ? 'promotion' : r <= 5 ? 'haut' : r <= 8 ? 'milieu' : 'maintien';
  g.board.obj = obj;
  g.board.expRank = r;
}

export function push(g, type, title, body, extra = {}) {
  g.inbox.unshift({ id: uid('m'), type, title, body, season: g.season, md: g.md, read: false, ...extra });
  if (g.inbox.length > 80) g.inbox.length = 80;
}
function news(g, text) {
  g.news.unshift({ id: uid('n'), text, season: g.season, md: g.md });
  if (g.news.length > 40) g.news.length = 40;
}

export function launchSeason(g) {
  if (g.phase !== 'pre') return;
  for (let i = 0; i < 2; i++) aiTransferRound(g, 0.45);
  g.phase = 'season';
  push(g, 'info', 'La saison est lancée', `Première journée face à ${opponentName(g)}. Le mercato d'été reste ouvert jusqu'à la J${SUMMER_OPEN_UNTIL}.`);
}

export function nextFixture(g) {
  const di = userClub(g).div;
  const rd = g.divs[di].fixtures[g.md];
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
export function table(g, di) {
  const d = g.divs[di];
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
  const t = table(g, userClub(g).div);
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
  side.baseMent = t.ment;
  return side;
}

export function prepareUserMatch(g) {
  const f = nextFixture(g);
  if (!f) return null;
  const home = f.home_ ? userSide(g, true) : aiSide(g, f.home, true);
  const away = f.home_ ? aiSide(g, f.away, false) : userSide(g, false);
  return { home, away };
}

// ---------- Application d'un match ----------
function applyMatch(g, m, di) {
  const H = m.home, A = m.away;
  g.divs[di].results[g.md] = g.divs[di].results[g.md] || [];
  g.divs[di].results[g.md].push({ h: H.cid, a: A.cid, hg: H.goals, ag: A.goals });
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
        p.fit = Math.round(lp.fit);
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
  const uDiv = userClub(g).div;
  const before = {};
  g.divs.forEach((d, di) => {
    const rd = d.fixtures[g.md];
    for (const [h, a] of rd) {
      let m;
      if ((h === g.user || a === g.user) && userMatch) m = userMatch;
      else if (h === g.user || a === g.user) {
        const home = h === g.user ? userSide(g, true) : aiSide(g, h, true);
        const away = a === g.user ? userSide(g, false) : aiSide(g, a, false);
        m = runQuick(home, away);
      } else m = runQuick(aiSide(g, h, true), aiSide(g, a, false));
      applyMatch(g, m, di);
      if (h === g.user || a === g.user) g.lastMatch = summarizeMatch(g, m);
    }
  });
  // suspensions purgées
  for (const p of Object.values(g.players)) {
    if (p.susp > 0 && !p.suspNew) p.susp--;
    p.suspNew = false;
  }
  weekly(g);
  const lm = g.lastMatch;
  if (lm) boardAfterMatch(g, lm);
  g.md++;
  if (g.md >= ROUNDS) endSeason(g);
}

function summarizeMatch(g, m) {
  const H = m.home, A = m.away;
  const pl = (side) => Object.values(side.live).filter((p) => p.mins > 0).map((p) => ({ id: p.id, name: p.name, pos: p.pos, r: p.rating, g: p.g, as: p.as, mins: p.mins, inj: p.inj, red: p.red, yel: p.yel }));
  return {
    season: g.season, md: g.md, home: H.cid, away: A.cid, hg: H.goals, ag: A.goals,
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
  const exp = clamp(1.4 + (repRank(g, oppId) - g.board.expRank) * 0.09 + (home ? 0.25 : -0.25), 0.35, 2.5);
  let d = (pts - exp) * 2.2;
  const pos = userPos(g);
  const target = OBJ[g.board.obj].target;
  if (g.md >= 8 && pos > target + 4) d -= 1.5;
  if (g.md >= 8 && pos <= target) d += 0.5;
  if (userClub(g).balance < 0) d -= 1;
  g.board.conf = clamp(g.board.conf + d, 0, 100);
  if (g.board.conf < 6 && g.md >= 8 && !g.demoKeepJob) {
    sack(g, 'Le conseil d\'administration a perdu confiance après une série de résultats décevants.');
  } else if (g.board.conf < 22 && !g.board.warned) {
    g.board.warned = true;
    push(g, 'board', 'Le board s\'inquiète', 'Les résultats ne sont pas à la hauteur. Sans réaction rapide, votre poste sera menacé.');
  } else if (g.board.conf > 35) g.board.warned = false;
}

// ---------- Semaine ----------
function weekly(g) {
  const uc = userClub(g);
  const tr = g.training;
  const matchesPlayed = g.md + 1;
  const squad = squadOf(g, g.user);
  // récupération & progression
  for (const p of Object.values(g.players)) {
    if (p.inj > 0) { p.inj--; if (p.inj === 0) { p.injName = ''; if (p.at === g.user && !p.youth) push(g, 'squad', `${fullName(p)} est rétabli`, `${longName(p)} est de nouveau disponible.`); } }
    const userP = p.at === g.user || p.club === g.user;
    let rec = 13 + p.a.phy / 12;
    if (userP && !p.youth) { if (tr.focus === 'repos') rec += 7; if (tr.intensity === 'high') rec -= 4; if (tr.intensity === 'low') rec += 3; if (tr.focus === 'physique') rec += 1; }
    p.fit = clamp(p.fit + rec, 0, 100);
    // retour progressif à la normale (évite les spirales)
    p.mor += (64 - p.mor) * (userP ? 0.08 : 0.15);
    p.form += (50 - p.form) * 0.08;
    if (!userP) continue;
    if (p.youth) {
      progressWeek(p, { focus: tr.focus === 'jeunes' ? 'jeunes' : 'technique', intensity: 'mid', facility: uc.fac.youth, playShare: 0.4, youthBoost: tr.focus === 'jeunes' ? 1.35 : 1 });
      continue;
    }
    if (p.club === g.user && p.loan && p.at !== g.user) {
      const lc = g.clubs[p.at];
      const share = clamp(0.35 + (ovr(p) - ovrForRep(lc.rep)) / 15, 0.05, 1) * rnd(0.6, 1.2);
      progressWeek(p, { focus: 'collectif', intensity: 'mid', facility: lc.fac.train, playShare: share });
      if (chance(share * 0.7)) { p.st.apps++; p.st.mins += 80; if (chance(p.a.tir / 400)) p.st.g++; }
      continue;
    }
    if (p.at !== g.user) continue;
    const share = (p.starts || 0) / Math.max(1, Math.min(matchesPlayed, p.seen || matchesPlayed));
    progressWeek(p, { focus: tr.focus, intensity: tr.intensity, facility: uc.fac.train, playShare: share });
    // blessure à l'entraînement
    if (p.inj <= 0 && chance(tr.intensity === 'high' ? 0.006 : tr.intensity === 'low' ? 0.0015 : 0.003) * (tr.focus === 'physique' ? 0.7 : 1)) {
      p.inj = rint(1, 4); p.injName = injuryName(p.inj);
      push(g, 'squad', `Blessure à l'entraînement : ${fullName(p)}`, `${longName(p)} s'est blessé à l'entraînement (${p.injName.toLowerCase()}), ${p.inj} semaine${p.inj > 1 ? 's' : ''}.`);
    }
    // explosion d'un jeune
    if (p.age <= 21 && p.pot - rawAt(p, p.pos) > 7 && share > 0.3 && chance(0.012)) {
      const before = ovr(p);
      breakthrough(p);
      push(g, 'squad', `${fullName(p)} explose !`, `${longName(p)} franchit un cap spectaculaire : ${before} → ${ovr(p)} de note globale. Le staff n'en revient pas.`, { good: true });
    }
    happiness(g, p, share, squad);
  }
  // cohésion & assimilation tactique
  const t = g.tactic;
  t.fam = clamp(t.fam + (tr.focus === 'collectif' ? 3.5 : 1) * (tr.intensity === 'high' ? 1.2 : 1), 0, 100);
  const prevXi = g.prevXi || [];
  const stable = t.xi.filter((id) => prevXi.includes(id)).length;
  t.coh = clamp(t.coh + (stable >= 8 ? 1.6 : stable >= 6 ? 0.8 : -0.5) + (tr.focus === 'collectif' ? 0.8 : 0), 0, 100);
  g.prevXi = [...t.xi];
  for (const cid in g.clubs) { const c = g.clubs[cid]; c.fam = clamp(c.fam + 1.5, 0, 100); c.coh = clamp(c.coh + 1, 0, 100); }
  financesWeek(g);
  if (isWindow(g)) {
    aiTransferRound(g, 0.22);
    aiBidsForUser(g);
  }
  aiEmergency(g);
  expireOffers(g);
  if (g.md + 1 === SUMMER_OPEN_UNTIL || g.md + 1 === WINTER[1]) enforceCap(g);
  randomEvents(g);
  if (g.md === WINTER[0] - 1) push(g, 'info', 'Mercato d\'hiver', `Le mercato d'hiver ouvre après cette journée et ferme après la J${WINTER[1]}.`);
  // contrats en fin de saison
  if (g.md === 12) {
    const exp = squad.filter((p) => p.until <= g.season && !p.loan);
    if (exp.length) push(g, 'contract', 'Contrats en fin de saison', `${exp.length} joueur${exp.length > 1 ? 's arrivent' : ' arrive'} en fin de contrat : ${exp.map(fullName).join(', ')}. Sans prolongation, ils partiront libres.`);
  }
  // pression masse salariale
  const bill = wageBill(g, g.user);
  if (bill > uc.wCap) {
    g.ffp.overCap = (g.ffp.overCap || 0) + 1;
    if (g.ffp.overCap === 1 || g.ffp.overCap % 4 === 0) push(g, 'ffp', 'Plafond salarial dépassé', `Votre masse salariale (${money(bill)}/sem) dépasse le plafond autorisé (${money(uc.wCap)}/sem). Recrutement bloqué. Vendez ou libérez des joueurs avant la fin du mercato, sinon le board procédera à une vente forcée.`, { bad: true });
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
    const buyers = Object.values(g.clubs).filter((c) => c.id !== g.user).sort((a, b) => b.balance - a.balance);
    const buyer = buyers[rint(0, Math.min(5, buyers.length - 1))];
    const fee = Math.round(value(p, g.season) * 0.75 / 1e4) * 1e4;
    transferPlayer(g, p, buyer.id, fee);
    push(g, 'ffp', 'Vente forcée par le board', `Masse salariale au-dessus du plafond à la clôture du mercato : ${longName(p)} est vendu à ${buyer.name} pour ${money(fee)}.`, { bad: true });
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
    push(g, 'request', `${fullName(p)} demande à partir`, `${longName(p)} estime ne pas avoir le temps de jeu promis (${p.role === 'star' ? 'joueur vedette' : 'titulaire'}) et réclame un transfert.`, { pid: p.id, actions: ['promise', 'list', 'refuse'], bad: true });
  }
}

export function handleRequest(g, msgId, action) {
  const m = g.inbox.find((x) => x.id === msgId);
  if (!m || m.done) return '';
  const p = g.players[m.pid];
  m.done = true;
  if (!p) return '';
  if (action === 'promise') { p.happy = clamp(p.happy + 22, 0, 100); p.wantsLeave = false; p.mor = clamp(p.mor + 8, 0, 100); return `Vous promettez du temps de jeu à ${fullName(p)}. Il faudra tenir parole.`; }
  if (action === 'list') { p.listed = true; p.ask = value(p, g.season); p.mor = clamp(p.mor + 5, 0, 100); return `${fullName(p)} est placé sur la liste des transferts.`; }
  p.mor = clamp(p.mor - 15, 0, 100); p.happy = clamp(p.happy - 10, 0, 100);
  if (p.pers === 'leader' || p.role === 'star') for (const q of squadOf(g, g.user)) q.mor = clamp(q.mor - 3, 0, 100);
  return `Vous refusez. ${fullName(p)} le vit mal${p.pers === 'leader' || p.role === 'star' ? ', et le vestiaire aussi' : ''}.`;
}

// ---------- Finances ----------
export function attendance(g, oppId) {
  const uc = userClub(g);
  const pos = g.md > 2 ? userPos(g) : 6;
  const lvl = { bas: { p: 0.8, f: 0.08 }, normal: { p: 1, f: 0 }, eleve: { p: 1.25, f: -0.11 } }[g.ticketLevel || 'normal'];
  const fill = clamp(0.52 + uc.rep / 260 + (7 - pos) * 0.012 + (g.clubs[oppId]?.rep || 50) / 600 + lvl.f + rnd(-0.05, 0.05), 0.25, 1);
  const att = Math.round(uc.cap * fill);
  return { att, fill, rev: att * uc.ticket * lvl.p };
}

function financesWeek(g) {
  const uc = userClub(g);
  const L = g.fin.cur;
  const d = DIVISIONS[uc.div];
  const wages = wageBill(g, g.user) * SEASON_WEEKS / ROUNDS;
  L.exp.wages += wages; uc.balance -= wages;
  const tv = d.tv / ROUNDS; L.inc.tv += tv; uc.balance += tv;
  const sp = uc.sponsor / ROUNDS; L.inc.sponsor += sp; uc.balance += sp;
  const lm = g.lastMatch;
  if (lm && lm.home === g.user) {
    const a = attendance(g, lm.away);
    L.inc.tickets += a.rev; uc.balance += a.rev;
    lm.att = a.att;
  }
  // amortissement des transferts (comptable, hors trésorerie)
  for (const p of Object.values(g.players)) {
    if (p.club === g.user && p.amort > 0 && p.book > 0) {
      const a = Math.min(p.book, p.amort / ROUNDS);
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
  const d = DIVISIONS[uc.div];
  const left = ROUNDS - (g.phase === 'pre' ? 0 : g.md);
  const wages = wageBill(g, g.user) * SEASON_WEEKS / ROUNDS * left;
  const tv = d.tv / ROUNDS * left + d.tvBonus * 0.5 * (g.md >= ROUNDS ? 0 : 1);
  const sp = uc.sponsor / ROUNDS * left;
  const tk = attendance(g, null).rev * left / 2;
  let amort = 0;
  for (const p of Object.values(g.players)) if (p.club === g.user && p.amort > 0) amort += Math.min(p.book, p.amort / ROUNDS * left);
  return ffpResult(L) + tv + sp + tk - wages - amort;
}
export const ffpLimit = (g) => DIVISIONS[userClub(g).div].ffpLoss;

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
  for (const cid in g.clubs) {
    if (cid === g.user || !chance(prob)) continue;
    const c = g.clubs[cid];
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
    const fromDiv = p.club ? g.clubs[p.club].div : null;
    transferPlayer(g, p, cid, fee, { years: rint(2, 4) });
    if (fee >= 1.5e6 || c.div === userClub(g).div || fromDiv === userClub(g).div) news(g, `${longName(p)} (${ovr(p)}) : ${fromName} → ${c.name}${fee ? ` pour ${money(fee)}` : ' (libre)'}.`);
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
  for (const cid in g.clubs) {
    if (cid === g.user) continue;
    const sq = squadOf(g, cid);
    for (const k of ['GB', 'D', 'M', 'A']) {
      const avail = sq.filter((x) => lineKey(x) === k && x.inj <= 0 && x.susp <= 0).length;
      const need = k === 'GB' ? 1 : { D: 4, M: 3, A: 2 }[k];
      if (avail >= need) continue;
      const c = g.clubs[cid];
      const target = ovrForRep(c.rep) - 5;
      let p = Object.values(g.players).filter((x) => !x.club && lineKey(x) === k).sort((a, b) => Math.abs(rawAt(a, a.pos) - target) - Math.abs(rawAt(b, b.pos) - target))[0];
      if (!p) { p = genPlayer({ pos: pick(POS_OF[k]), target }); g.players[p.id] = p; }
      p.club = cid; p.at = cid; p.until = g.season + 1; p.wage = Math.round(marketWage(p) / 50) * 50; p.joined = g.season;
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
  const buyers = Object.values(g.clubs).filter((c) => c.id !== g.user && c.tBudget > value(p, g.season) * 0.8 && teamLevel(squadOf(g, c.id)) < rawAt(p, p.pos) + 4);
  if (!buyers.length) return;
  const b = buyers.sort((x, y) => y.rep - x.rep)[rint(0, Math.min(3, buyers.length - 1))];
  const base = p.listed && p.ask ? p.ask : value(p, g.season);
  let fee = Math.round(base * rnd(0.72, 1.18) / 1e4) * 1e4;
  if (p.clause && fee >= p.clause) fee = p.clause;
  const max = Math.round(base * rnd(1.05, 1.4) / 1e4) * 1e4;
  const o = { id: uid('o'), pid: p.id, from: b.id, fee, max: Math.max(max, fee), status: 'open', exp: g.md + 2, round: 0 };
  g.offers.unshift(o);
  const clauseTxt = p.clause && fee >= p.clause ? ' Le montant correspond à sa clause libératoire : vous ne pouvez pas refuser si le joueur accepte.' : '';
  push(g, 'offer', `Offre pour ${fullName(p)}`, `${b.name} propose ${money(fee)} pour ${longName(p)}.${clauseTxt}`, { offerId: o.id });
  if (p.pers === 'ambitieux' && b.rep > uc.rep + 5) { p.happy = clamp(p.happy - 6, 0, 100); }
}

export function respondOffer(g, offerId, action, counter) {
  const o = g.offers.find((x) => x.id === offerId);
  if (!o || o.status !== 'open') return { msg: 'Offre expirée.' };
  const p = g.players[o.pid];
  if (!p || p.club !== g.user) { o.status = 'closed'; return { msg: 'Le joueur n\'est plus au club.' }; }
  const b = g.clubs[o.from];
  if (action === 'accept') {
    o.status = 'accepted';
    sellToAI(g, p.id, b.id, o.fee);
    return { msg: `${fullName(p)} part à ${b.name} pour ${money(o.fee)}.`, ok: true };
  }
  if (action === 'reject') {
    if (p.clause && o.fee >= p.clause) {
      o.status = 'accepted';
      sellToAI(g, p.id, b.id, o.fee);
      return { msg: `Clause libératoire activée : ${fullName(p)} part à ${b.name}.`, ok: true };
    }
    o.status = 'rejected';
    if (p.pers === 'ambitieux' && b.rep > userClub(g).rep) { p.mor = clamp(p.mor - 12, 0, 100); p.happy = clamp(p.happy - 12, 0, 100); return { msg: `Offre refusée. ${fullName(p)} est déçu de ne pas rejoindre ${b.name}.` }; }
    return { msg: 'Offre refusée.' };
  }
  if (action === 'counter') {
    o.round++;
    if (counter <= o.max) { o.fee = counter; o.status = 'accepted'; sellToAI(g, p.id, b.id, counter); return { msg: `${b.name} accepte ${money(counter)} pour ${fullName(p)} !`, ok: true }; }
    if (o.round >= 2 || counter > o.max * 1.35) { o.status = 'withdrawn'; return { msg: `${b.name} retire son offre.` }; }
    o.fee = Math.round(((o.fee + o.max) / 2) / 1e4) * 1e4;
    return { msg: `${b.name} remonte son offre à ${money(o.fee)}.` };
  }
  return { msg: '' };
}

function expireOffers(g) {
  for (const o of g.offers) if (o.status === 'open' && (g.md > o.exp || !isWindow(g))) o.status = 'expired';
  g.offers = g.offers.filter((o, i) => o.status === 'open' || i < 15);
}

// ---------- Événements aléatoires ----------
function randomEvents(g) {
  const uc = userClub(g);
  if (chance(0.03)) {
    const amt = Math.round(DIVISIONS[uc.div].sponsor[0] * rnd(0.08, 0.2) / 1e4) * 1e4;
    uc.balance += amt; g.fin.cur.inc.other += amt;
    push(g, 'board', 'Bonus sponsor', `Un partenaire local verse une prime exceptionnelle de ${money(amt)}.`, { good: true });
  }
  const t = table(g, uc.div).find((r) => r.cid === g.user);
  if (t && t.form.length >= 4 && t.form.slice(-4).every((f) => f === 'D') && chance(0.5)) {
    push(g, 'board', 'Les supporters grondent', 'Quatre défaites de suite : les tribunes sifflent et le board observe la situation de près.', { bad: true });
    for (const p of squadOf(g, g.user)) p.mor = clamp(p.mor - 3, 0, 100);
  }
  if (chance(0.025)) {
    const sq = squadOf(g, g.user).filter((p) => p.pers === 'mercenaire' && p.until > g.season);
    if (sq.length) {
      const p = pick(sq);
      p.happy = clamp(p.happy - 15, 0, 100);
      push(g, 'request', `${fullName(p)} veut être augmenté`, `L'agent de ${longName(p)} estime son salaire (${money(p.wage)}/sem) indigne de son statut. Proposez une prolongation ou il risque de se démobiliser.`, { pid: p.id });
    }
  }
  // limogeages IA en cours de saison
  if (g.md >= 8 && chance(0.12)) {
    const di = rint(0, g.divs.length - 1);
    const tb = table(g, di);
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
  news(g, `${c.name} limoge ${old}. ${c.mgr} prend le relais (${STYLES[c.style].label.toLowerCase()}, ${c.formation}).`);
}

// ---------- Limogeage ----------
function sack(g, reason) {
  g.phase = 'sacked';
  g.manager.sacked++;
  const uc = userClub(g);
  const cands = Object.values(g.clubs).filter((c) => c.id !== g.user && c.rep < uc.rep - 2).sort(() => Math.random() - 0.5);
  const lower = cands.filter((c) => c.div >= uc.div).slice(0, 3);
  let offers = (lower.length ? lower : cands.slice(0, 3)).map((c) => c.id);
  if (!offers.length) offers = g.divs[g.divs.length - 1].clubs.filter((c) => c !== g.user).slice(0, 3);
  g.jobOffers = offers;
  g.sackReason = reason;
  push(g, 'board', 'Vous êtes limogé', reason, { bad: true });
}

export function takeJob(g, cid) {
  const old = userClub(g);
  // les jeunes de l'ancienne académie restent à l'ancien club (promus dans son effectif)
  for (const p of academyOf(g, old.id)) { p.youth = false; p.role = 'espoir'; }
  for (const o of g.offers) if (o.status === 'open') o.status = 'closed';
  g.talks = {};
  g.user = cid;
  const uc = userClub(g);
  for (const p of genYouth(uc, g.season, 4, uc.fac.youth)) g.players[p.id] = p;
  g.tactic = defaultTactic();
  g.tactic.formation = uc.formation in FORMATIONS ? uc.formation : '4-3-3';
  g.board = { conf: 58 };
  g.ffp = { strikes: 0, ban: false, deduction: 0, forced: 0 };
  g.manager.clubs.push(uc.name);
  g.manager.rep = Math.max(30, g.manager.rep - 8);
  g.fin = { cur: emptyLedger(), hist: g.fin.hist };
  setBudgets(g, uc, true);
  for (const p of squadOf(g, uc.id)) { p.role = expectedRole(p, squadOf(g, uc.id)); p.happy = rint(55, 75); }
  setObjective(g);
  g.phase = g.md >= ROUNDS ? 'end' : g.md === 0 ? 'pre' : 'season';
  if (g.phase === 'end') endSeason(g);
  push(g, 'info', `Nouveau défi : ${uc.name}`, `Vous rebondissez à ${uc.name} (${DIVISIONS[uc.div].name}). Objectif : ${OBJ[g.board.obj].label.toLowerCase()}.`);
  g.jobOffers = null;
}

// ---------- Fin de saison ----------
export function endSeason(g) {
  const uc = userClub(g);
  const tables = g.divs.map((_, di) => table(g, di));
  const myT = tables[uc.div];
  const pos = myT.findIndex((r) => r.cid === g.user) + 1;
  const myRow = myT[pos - 1];
  // primes de classement
  g.divs.forEach((d, di) => {
    tables[di].forEach((r, i) => {
      const c = g.clubs[r.cid];
      const prize = DIVISIONS[di].tvBonus * (TEAMS_PER_DIV - 1 - i) / (TEAMS_PER_DIV - 1);
      if (r.cid === g.user) { g.fin.cur.inc.prize += prize; c.balance += prize; }
      else {
        // bilan simplifié des clubs IA
        const dd = DIVISIONS[di];
        const inc = dd.tv + prize + c.sponsor + c.cap * 0.75 * c.ticket * 11;
        c.balance += inc - wageBill(g, r.cid) * SEASON_WEEKS;
        if (c.balance < 0) c.balance = Math.round(rnd(0.2, 0.6) * dd.sponsor[0]); // repreneur
      }
    });
  });
  const obj = OBJ[g.board.obj];
  const promoted = uc.div > 0 && pos <= PROMO;
  const relegated = uc.div < g.divs.length - 1 && pos > TEAMS_PER_DIV - PROMO;
  const champion = pos === 1;
  let dConf, verdict;
  if (champion) { dConf = 30; verdict = 'Titre de champion ! Le board est aux anges.'; }
  else if (promoted) { dConf = 28; verdict = 'Montée validée, le club change de dimension.'; }
  else if (relegated) { dConf = -38; verdict = 'Relégation : un échec lourd pour le club.'; }
  else if (pos <= obj.target) { dConf = 16 + (obj.target - pos) * 3; verdict = 'Objectif atteint. Le board vous renouvelle sa confiance.'; }
  else if (pos <= obj.target + 2) { dConf = -8; verdict = 'Objectif manqué de peu. Le board attend mieux.'; }
  else { dConf = -24; verdict = 'Objectif clairement manqué. Votre crédit s\'effrite.'; }
  // FFP
  const L = g.fin.cur;
  const result = ffpResult(L);
  const limit = DIVISIONS[uc.div].ffpLoss;
  let ffpVerdict;
  g.ffp.deduction = 0; g.ffp.ban = false;
  if (result < -limit) {
    g.ffp.strikes++;
    dConf -= 10;
    if (g.ffp.strikes === 1) { g.ffp.ban = true; ffpVerdict = `Déficit de ${money(-result)} au-delà de la limite (${money(limit)}). Sanction : avertissement et interdiction de recrutement au prochain mercato d'été.`; }
    else { g.ffp.ban = true; g.ffp.deduction = 6; g.ffp.forced = 1; ffpVerdict = `Récidive : déficit de ${money(-result)}. Sanctions : interdiction de recrutement, 6 points de pénalité et vente forcée d'un joueur.`; }
  } else {
    if (g.ffp.strikes > 0) g.ffp.strikes--;
    ffpVerdict = result >= 0 ? `Exercice bénéficiaire (${money(result)}). Fair-play financier respecté.` : `Déficit de ${money(-result)}, sous la limite autorisée de ${money(limit)}. Conforme.`;
  }
  g.board.conf = clamp(g.board.conf + dConf, 0, 100);
  g.manager.rep = clamp(g.manager.rep + dConf / 6 + (champion ? 5 : 0), 10, 99);
  g.manager.seasons++;
  if (champion) g.manager.trophies.push(`${DIVISIONS[uc.div].name} ${yearLabel(g)}`);
  // récompenses
  const all = Object.values(g.players).filter((p) => p.st.apps > 0 && p.at);
  const scorers = all.filter((p) => g.clubs[p.at]?.div === uc.div).sort((a, b) => b.st.g - a.st.g);
  const mine = squadOf(g, g.user).filter((p) => p.st.apps >= 5);
  const bestMine = [...mine].sort((a, b) => b.st.rt / b.st.apps - a.st.rt / a.st.apps)[0];
  const youngMine = [...mine].filter((p) => p.age <= 21).sort((a, b) => b.st.rt / b.st.apps - a.st.rt / a.st.apps)[0];
  const sacked = g.board.conf < 12 && !g.demoKeepJob;
  g.summary = {
    season: g.season, label: yearLabel(g), div: uc.div, pos, pts: myRow.pts, w: myRow.w, d: myRow.d, l: myRow.l, gf: myRow.gf, ga: myRow.ga,
    obj: g.board.obj, verdict, dConf, conf: g.board.conf, promoted, relegated, champion,
    champions: tables.map((t) => t[0].cid),
    up: tables.map((t, di) => (di > 0 ? t.slice(0, PROMO).map((r) => r.cid) : [])),
    down: tables.map((t, di) => (di < g.divs.length - 1 ? t.slice(-PROMO).map((r) => r.cid) : [])),
    ffp: { result, limit, verdict: ffpVerdict, ok: result >= -limit },
    fin: JSON.parse(JSON.stringify(L)), balance: uc.balance,
    topScorer: scorers[0] ? { name: longName(scorers[0]), club: g.clubs[scorers[0].at].name, g: scorers[0].st.g } : null,
    best: bestMine ? { name: longName(bestMine), r: (bestMine.st.rt / bestMine.st.apps).toFixed(2), g: bestMine.st.g } : null,
    young: youngMine ? { name: longName(youngMine), r: (youngMine.st.rt / youngMine.st.apps).toFixed(2), age: youngMine.age } : null,
    sacked,
  };
  g.history.push({ season: g.season, label: yearLabel(g), club: uc.name, div: uc.div, pos, pts: myRow.pts, result, champion, promoted, relegated });
  g.phase = 'end';
}

export function nextSeason(g) {
  if (g.phase !== 'end') return;
  const s = g.summary;
  const uc0 = userClub(g);
  const sackedNow = s?.sacked;
  // montées / descentes
  const tables = g.divs.map((_, di) => table(g, di));
  const moves = [];
  for (let di = 0; di < g.divs.length - 1; di++) {
    const down = tables[di].slice(-PROMO).map((r) => r.cid);
    const up = tables[di + 1].slice(0, PROMO).map((r) => r.cid);
    moves.push([di, down, up]);
  }
  tables.forEach((t, di) => t.forEach((r, i) => {
    const c = g.clubs[r.cid];
    const exp = repRank(g, r.cid);
    c.rep = clamp(c.rep + (exp - (i + 1)) * 0.5 + rnd(-1, 1), 30, 95);
  }));
  for (const [di, down, up] of moves) {
    g.divs[di].clubs = g.divs[di].clubs.filter((c) => !down.includes(c)).concat(up);
    g.divs[di + 1].clubs = g.divs[di + 1].clubs.filter((c) => !up.includes(c)).concat(down);
    for (const c of up) { g.clubs[c].div = di; g.clubs[c].rep += 4; }
    for (const c of down) { g.clubs[c].div = di + 1; g.clubs[c].rep -= 4; }
  }
  // rafraîchit la ligne
  g.fin.hist.push({ season: g.season, label: yearLabel(g), ...JSON.parse(JSON.stringify(g.fin.cur)), result: ffpResult(g.fin.cur), club: uc0.name });
  g.fin.cur = emptyLedger();
  g.season++;
  // joueurs
  const retired = [], leftFree = [];
  for (const p of Object.values(g.players)) {
    // fin des prêts
    if (p.loan) {
      if (p.loan.to === g.user && p.at === g.user) leftFree.push({ p, why: 'retour de prêt' });
      p.at = p.club; p.loan = null;
    }
    // progression IA (les joueurs de l'utilisateur ont progressé chaque semaine)
    if (p.club !== g.user && p.club) {
      const share = clamp(p.st.mins / (ROUNDS * 90), 0, 1);
      progressSeasonBatch(p, p.club ? g.clubs[p.club].fac.train : 2, share);
    }
    p.car.apps += p.st.apps; p.car.g += p.st.g; p.car.as += p.st.as;
    p.lastSt = { ...p.st };
    p.st = { apps: 0, g: 0, as: 0, rt: 0, mins: 0 };
    p.yel = 0; p.susp = 0; p.hist = p.club === g.user ? p.hist : [];
    p.age++;
    p.fit = 100; p.form = 55;
    // retraite
    const o = rawAt(p, p.pos);
    if ((p.age >= 34 && chance((p.age - 33) * 0.28)) || (p.age >= 32 && o < 48 && chance(0.5)) || (!p.club && p.age >= 31 && chance(0.4))) {
      if (p.club === g.user) retired.push(p);
      delete g.players[p.id];
      continue;
    }
    // contrats
    if (p.club && !p.youth && p.until < g.season) {
      if (p.club === g.user) { leftFree.push({ p, why: 'fin de contrat' }); p.club = null; p.at = null; p.until = 0; continue; }
      if (chance(o > ovrForRep(g.clubs[p.club].rep) - 4 ? 0.75 : 0.35)) { p.until = g.season + rint(1, 3); p.wage = Math.round(marketWage(p) * rnd(0.9, 1.1) / 50) * 50; }
      else { p.club = null; p.at = null; p.until = 0; }
    }
    if (!p.club) { p.at = null; p.listed = false; }
  }
  // académie utilisateur
  const uc = userClub(g);
  for (const p of academyOf(g, g.user)) {
    if (p.age >= 20) { delete g.players[p.id]; push(g, 'youth', `${fullName(p)} quitte l'académie`, `Trop âgé pour le centre de formation et non intégré, ${longName(p)} part libre.`); }
  }
  for (const p of genYouth(uc, g.season, rint(3, 4) + Math.floor(uc.fac.youth / 2), uc.fac.youth)) g.players[p.id] = p;
  // clubs IA : effectifs et entraîneurs
  for (const cid in g.clubs) {
    if (cid === g.user) continue;
    const c = g.clubs[cid];
    let sq = squadOf(g, cid);
    // jeunes promus
    for (const y of genYouth(c, g.season, rint(1, 2), c.fac.youth)) { y.youth = false; y.age = rint(17, 18); g.players[y.id] = y; }
    sq = squadOf(g, cid);
    while (sq.length < 21) {
      const line = needPos(g, cid);
      const target = ovrForRep(c.rep) - rnd(0, 7);
      const free = Object.values(g.players).filter((p) => !p.club && POS_OF[line].includes(p.pos) && Math.abs(rawAt(p, p.pos) - target) < 6);
      let p = free.length ? pick(free) : genPlayer({ pos: pick(POS_OF[line]), target, club: cid });
      if (!g.players[p.id]) g.players[p.id] = p;
      p.club = cid; p.at = cid; p.until = g.season + rint(1, 3); p.wage = Math.round(marketWage(p) / 50) * 50; p.joined = g.season;
      sq = squadOf(g, cid);
    }
    if (sq.length > 26) {
      sq.sort((a, b) => rawAt(a, a.pos) - rawAt(b, b.pos)).slice(0, sq.length - 25).forEach((p) => { p.club = null; p.at = null; p.until = 0; });
    }
    const t = tables.flat().find((r) => r.cid === cid);
    const rows = tables.find((tt) => tt.some((r) => r.cid === cid));
    const pos = rows.findIndex((r) => r.cid === cid) + 1;
    if (pos > repRank(g, cid) + 4 && chance(0.6) && t) changeManager(g, cid);
  }
  // agents libres : renouvellement (pool plafonné)
  let free = Object.values(g.players).filter((p) => !p.club);
  if (free.length > 70) { free.sort((a, b) => rawAt(a, a.pos) - rawAt(b, b.pos)).slice(0, free.length - 70).forEach((p) => delete g.players[p.id]); free = free.slice(-70); }
  if (free.length < 45) for (let i = 0; i < 45 - free.length; i++) {
    const p = genPlayer({ pos: pick(['GB', 'DC', 'DD', 'DG', 'MDC', 'MC', 'MOC', 'AG', 'AD', 'BU']), target: rnd(45, 72) });
    p.club = null; p.at = null; g.players[p.id] = p;
  }
  // mercato IA d'été
  for (let i = 0; i < 3; i++) aiTransferRound(g, 0.5);
  // budgets
  for (const cid in g.clubs) setBudgets(g, g.clubs[cid]);
  // board, sanctions
  g.board.conf = clamp(50 + (g.board.conf - 50) * 0.6, 20, 85);
  g.board.warned = false;
  g.offers = []; g.talks = {};
  g.lastMatch = null;
  if (retired.length) push(g, 'squad', 'Retraites', `${retired.map(longName).join(', ')} ${retired.length > 1 ? 'mettent' : 'met'} un terme à leur carrière.`);
  const gone = leftFree.filter((x) => x.why === 'fin de contrat');
  if (gone.length) push(g, 'contract', 'Départs libres', `${gone.map((x) => longName(x.p)).join(', ')} ${gone.length > 1 ? 'quittent' : 'quitte'} le club en fin de contrat.`);
  if (s?.promoted) push(g, 'board', 'Promotion !', `${uc.name} évolue désormais en ${DIVISIONS[uc.div].name}. Le budget et le plafond salarial augmentent.`, { good: true });
  if (s?.relegated) push(g, 'board', 'Relégation', `${uc.name} descend en ${DIVISIONS[uc.div].name}. Le plafond salarial est revu à la baisse : surveillez votre masse salariale.`, { bad: true });
  for (const p of squadOf(g, g.user)) { p.role = p.role || expectedRole(p, squadOf(g, g.user)); p.happy = clamp(p.happy * 0.6 + 28, 0, 100); p.starts = 0; p.seen = 0; }
  g.tactic.xi = []; g.tactic.bench = [];
  g.summary = null;
  // vente forcée FFP
  if (g.ffp.forced) {
    const top = squadOf(g, g.user).filter((p) => !p.loan).sort((a, b) => b.wage - a.wage)[0];
    if (top) {
      const buyer = Object.values(g.clubs).filter((c) => c.id !== g.user).sort((a, b) => b.balance - a.balance)[rint(0, 4)];
      const fee = Math.round(value(top, g.season) * 0.7 / 1e4) * 1e4;
      transferPlayer(g, top, buyer.id, fee);
      push(g, 'ffp', 'Vente forcée', `Sanction FFP : ${longName(top)} est vendu d'office à ${buyer.name} pour ${money(fee)} (70 % de sa valeur).`, { bad: true });
    }
    g.ffp.forced = 0;
  }
  if (sackedNow) { startSeason(g); sack(g, 'Après une saison très en deçà des attentes, le conseil d\'administration met fin à votre contrat.'); return; }
  startSeason(g);
  g.tactic.fam = Math.max(60, g.tactic.fam - 10);
}

// ---------- Installations ----------
export const FAC_COST = [0, 0.8e6, 2.5e6, 6e6, 14e6];
export function upgradeFacility(g, key) {
  const uc = userClub(g);
  if (key === 'stadium') {
    const seats = Math.round(uc.cap * 0.15 / 500) * 500 || 500;
    const cost = seats * 1100;
    if (uc.balance < cost) return { ok: false, msg: 'Trésorerie insuffisante.' };
    uc.balance -= cost; uc.cap += seats; g.fin.cur.exp.fac += cost;
    return { ok: true, msg: `Stade agrandi de ${seats.toLocaleString('fr-FR')} places.` };
  }
  const lvl = uc.fac[key];
  if (lvl >= 5) return { ok: false, msg: 'Niveau maximal atteint.' };
  const cost = FAC_COST[lvl];
  if (uc.balance < cost) return { ok: false, msg: 'Trésorerie insuffisante.' };
  uc.balance -= cost; uc.fac[key]++; g.fin.cur.exp.fac += cost;
  return { ok: true, msg: `${key === 'train' ? 'Centre d\'entraînement' : 'Centre de formation'} amélioré au niveau ${uc.fac[key]}.` };
}
export function stadiumCost(g) { const uc = userClub(g); const seats = Math.round(uc.cap * 0.15 / 500) * 500 || 500; return { seats, cost: seats * 1100 }; }

// Réaffectation budget transferts ↔ salaires (1 k€/sem ≈ 52 k€ sur une saison)
export function shiftBudget(g, dir) {
  const uc = userClub(g);
  const step = DIVISIONS[uc.div].wageCap[0] * 0.05; // k€/sem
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
  p.wage = Math.max(p.wage, Math.round(marketWage(p) / 50) * 50);
  p.until = g.season + 2;
}
export function loanOut(g, pid) {
  const p = g.players[pid];
  const o = ovr(p);
  const cands = Object.values(g.clubs).filter((c) => c.id !== g.user && Math.abs(ovrForRep(c.rep) - o) < 9 && squadOf(g, c.id).length < 26);
  if (!cands.length) return { ok: false, msg: 'Aucun club intéressé pour le moment.' };
  const c = cands.sort((a, b) => Math.abs(ovrForRep(a.rep) - o - 2) - Math.abs(ovrForRep(b.rep) - o - 2))[rint(0, Math.min(2, cands.length - 1))];
  const pct = clamp(0.5 + (o - ovrForRep(c.rep)) / 20, 0.3, 1);
  p.youth = false;
  p.loan = { to: c.id, from: g.user, pct: Math.round(pct * 100) / 100 };
  p.at = c.id;
  g.tactic.xi = g.tactic.xi.map((x) => (x === pid ? null : x));
  g.tactic.bench = g.tactic.bench.filter((x) => x !== pid);
  return { ok: true, msg: `${fullName(p)} est prêté à ${c.name} (${DIVISIONS[c.div].short}), qui prend en charge ${Math.round(pct * 100)} % du salaire.` };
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
export function simWeek(g) {
  if (g.phase === 'pre') { launchSeason(g); return; }
  if (g.phase === 'season') { autoManage(g); playRound(g, null); return; }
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
  while (g.phase !== 'end' && g.phase !== 'sacked' && guard++ < 60) simWeek(g);
}
