// Moteur de simulation minute par minute.
// Le même moteur sert au mode rapide (boucle immédiate) et au mode interactif (pas à pas).
import { FORMATIONS, POS_LINE } from './data.js';
import { ovrAt, fullName, rollInjuryWeeks, injuryName } from './player.js';
import { rnd, rint, chance, clamp, gauss, weightedBy, pick } from './util.js';

const LW = {
  att: { A: 1, M: 0.45, D: 0.12, G: 0 },
  mid: { A: 0.3, M: 1, D: 0.3, G: 0 },
  def: { A: 0.05, M: 0.4, D: 1, G: 0 },
};
const REF_SHAPE = (() => {
  const s = FORMATIONS['4-4-2'];
  const o = {};
  for (const k in LW) o[k] = s.reduce((t, pos) => t + LW[k][POS_LINE[pos]], 0);
  return o;
})();

// Sélection automatique du meilleur onze (glouton global)
export function cond(p) {
  return (0.82 + 0.18 * p.fit / 100) * (0.94 + 0.12 * p.mor / 100) * (0.95 + 0.1 * p.form / 100);
}
export function autoPick(players, formation, opts = {}) {
  const slots = FORMATIONS[formation];
  const avail = players.filter((p) => p.inj <= 0 && p.susp <= 0 && (opts.allowTired || p.fit > 55 || players.length < 16));
  const pool = avail.length >= 11 ? avail : players.filter((p) => p.inj <= 0 && p.susp <= 0);
  const pairs = [];
  for (const p of pool) slots.forEach((pos, i) => pairs.push([ovrAt(p, pos) * cond(p), p.id, i]));
  pairs.sort((a, b) => b[0] - a[0]);
  const xi = new Array(11).fill(null); const used = new Set();
  for (const [, pid, i] of pairs) {
    if (xi[i] || used.has(pid)) continue;
    xi[i] = pid; used.add(pid);
    if (used.size === 11) break;
  }
  const rest = pool.filter((p) => !used.has(p.id)).sort((a, b) => ovrAt(b, b.pos) * cond(b) - ovrAt(a, a.pos) * cond(a));
  // Banc : un gardien si possible, puis les meilleurs
  const bench = [];
  const gk = rest.find((p) => p.pos === 'GB');
  if (gk) bench.push(gk.id);
  for (const p of rest) { if (bench.length >= 9) break; if (!bench.includes(p.id)) bench.push(p.id); }
  return { xi, bench };
}

function liveCopy(p) {
  return { id: p.id, name: fullName(p), pos: p.pos, a: p.a, fit: p.fit, mor: p.mor, form: p.form, pers: p.pers, ovrPos: {}, rating: 6.3, mins: 0, g: 0, as: 0, yel: 0, red: false, inj: 0, on: false, saves: 0, shots: 0, startMin: 0, endMin: null };
}

export function makeSide({ club, players, formation, xi, bench, tactic, fam = 70, coh = 60, home, roles = {} }) {
  const live = {};
  for (const p of players) live[p.id] = liveCopy(p);
  const slots = [...FORMATIONS[formation]];
  const side = {
    cid: club.id, name: club.name, short: club.short, colors: club.colors, rep: club.rep, home,
    formation, slots, xi: [...xi], bench: bench.filter((id) => live[id]), used: new Set(),
    tactic: { ...tactic }, fam, coh, roles, live, goals: 0, subs: 0, maxSubs: 5,
    st: { shots: 0, sot: 0, xg: 0, poss: 0, fouls: 0, corners: 0 }, mom: 0, str: null,
    day: Math.exp(gauss(0, 0.06)), // forme du jour : part d'imprévu
  };
  side.xi.forEach((id) => { if (id && live[id]) live[id].on = true; });
  return side;
}

function shapeFactor(side) {
  const o = {};
  for (const k in LW) {
    const s = side.slots.reduce((t, pos) => t + LW[k][POS_LINE[pos]], 0);
    o[k] = Math.pow(s / REF_SHAPE[k], k === 'mid' ? 0.35 : 0.5);
  }
  return o;
}

export function computeStrength(side, opp) {
  const sh = shapeFactor(side);
  const res = { att: 0, mid: 0, def: 0, gk: 30, pace: 50, defPace: 50 };
  const den = { att: 0, mid: 0, def: 0 };
  let pace = [], dpace = [];
  side.slots.forEach((pos, i) => {
    const line = POS_LINE[pos];
    for (const k in LW) den[k] += LW[k][line];
    const id = side.xi[i];
    if (!id) return;
    const p = side.live[id];
    if (!p || p.red || p.inj) return;
    const base = ovrAt(p, pos);
    const e = base * cond(p);
    p.eff = e;
    if (line === 'G') { res.gk = e; return; }
    for (const k in LW) res[k] += e * LW[k][line];
    if (line === 'A') pace.push(p.a.vit);
    if (line === 'D') dpace.push(p.a.vit);
  });
  for (const k in LW) res[k] = (res[k] / den[k]) * sh[k];
  res.pace = pace.length ? pace.reduce((a, b) => a + b, 0) / pace.length : 40;
  res.defPace = dpace.length ? dpace.reduce((a, b) => a + b, 0) / dpace.length : 50;
  const t = side.tactic;
  const famF = 0.93 + 0.07 * side.fam / 100;
  const cohF = 0.955 + 0.045 * side.coh / 100;
  const day = side.day || 1;
  let att = res.att * famF * cohF * day, mid = res.mid * famF * cohF * day, def = res.def * famF * cohF * day;
  if (t.ment === 'def') { att *= 0.92; def *= 1.06; }
  if (t.ment === 'att') { att *= 1.07; def *= 0.94; }
  if (t.style === 'possession') { mid *= 1.05; att *= 0.985; }
  if (t.style === 'direct') { att *= 1.04; mid *= 0.96; }
  if (t.style === 'contre') { mid *= 0.95; def *= 1.03; }
  if (t.press === 'low') def *= 1.03;
  if (t.line === 'high') mid *= 1.03;
  if (t.line === 'low') { def *= 1.04; att *= 0.97; }
  if (side.home) { att *= 1.04; mid *= 1.03; }
  // séances de la semaine (attaque, défense, coups de pied arrêtés)
  if (side.prep) { att *= 1 + 0.012 * (side.prep.att || 0) + 0.006 * (side.prep.cpa || 0); def *= 1 + 0.012 * (side.prep.def || 0); }
  if (opp && !side.home && opp.rep - side.rep > 15) { att *= 0.98; mid *= 0.98; }
  // Meneur de jeu désigné
  const pm = side.roles.playmaker && side.live[side.roles.playmaker];
  if (pm && pm.on && !pm.red && pm.a.pas > 68) mid *= 1 + (pm.a.pas - 68) / 900;
  return { att, mid, def, gk: res.gk, pace: res.pace, defPace: res.defPace };
}

function applyOpp(sa, sb, A, B) {
  // Effets croisés : pressing adverse, ligne haute vs vitesse
  const a = { ...sa };
  if (B.tactic.press === 'high') a.mid *= 0.955;
  if (B.tactic.press === 'low') a.mid *= 1.03;
  if (B.tactic.line === 'low') a.mid *= 1.02;
  if (B.tactic.line === 'high') {
    const edge = clamp((sa.pace - sb.defPace) / 100, -0.03, 0.09);
    a.att *= 1 + edge;
  }
  if (A.tactic.style === 'contre' && (B.tactic.ment === 'att' || B.tactic.line === 'high')) a.att *= 1.06;
  return a;
}

export function createMatch(home, away, { interactive = false } = {}) {
  const m = { home, away, min: 0, half: 1, added1: rint(0, 3), added2: rint(2, 6), events: [], done: false, ht: false, interactive, pendingTalk: false, possH: 0, ticks: 0 };
  refresh(m);
  log(m, 0, null, 'info', `Coup d'envoi ! ${home.name} reçoit ${away.name}.`);
  return m;
}

export function refresh(m) {
  const sh = computeStrength(m.home, m.away), sa = computeStrength(m.away, m.home);
  m.home.str = applyOpp(sh, sa, m.home, m.away);
  m.away.str = applyOpp(sa, sh, m.away, m.home);
}

function log(m, min, side, type, text, extra = {}) {
  if (typeof min === 'number' && type !== 'ht') min = m.half === 1 && min > 45 ? `45+${min - 45}` : min > 90 ? `90+${min - 90}` : min;
  m.events.push({ min, side, type, text, ...extra });
}

const onPitch = (side) => side.xi.map((id, i) => [id, i]).filter(([id]) => id && side.live[id] && !side.live[id].red && !side.live[id].inj);

function pickShooter(side) {
  const arr = onPitch(side).filter(([, i]) => POS_LINE[side.slots[i]] !== 'G');
  if (!arr.length) return null;
  const key = side.roles.keyAtt;
  const [id] = weightedBy(arr, ([id, i]) => {
    const p = side.live[id];
    const line = POS_LINE[side.slots[i]];
    const lw = line === 'A' ? 3.2 : line === 'M' ? 1.25 : 0.32;
    return lw * Math.pow(p.a.tir / 50, 2.2) * (id === key ? 1.7 : 1);
  });
  return id;
}
function pickAssister(side, exclude) {
  const arr = onPitch(side).filter(([id, i]) => id !== exclude && POS_LINE[side.slots[i]] !== 'G');
  if (!arr.length) return null;
  const [id] = weightedBy(arr, ([id, i]) => {
    const p = side.live[id];
    const line = POS_LINE[side.slots[i]];
    const lw = line === 'A' ? 1.6 : line === 'M' ? 1.8 : 0.6;
    return lw * Math.pow((p.a.pas + p.a.tec) / 100, 2.4);
  });
  return id;
}
function gkOf(side) {
  const e = onPitch(side).find(([, i]) => side.slots[i] === 'GB');
  return e ? side.live[e[0]] : null;
}

const MISS = ['frappe à côté', 'tire au-dessus', 'manque le cadre', 'croise trop sa frappe', 'voit sa tentative contrée'];
const BUILD = ['Belle combinaison', 'Contre rapide', 'Centre dangereux', 'Récupération haute', 'Une-deux dans la surface', 'Coup franc bien placé', 'Corner'];

export function stepMinute(m) {
  if (m.done || m.pendingTalk) return;
  m.min++;
  const H = m.home, A = m.away;
  const limit = m.half === 1 ? 45 + m.added1 : 90 + m.added2;
  // fatigue
  for (const side of [H, A]) {
    const pf = side.tactic.press === 'high' ? 1.35 : side.tactic.press === 'low' ? 0.85 : 1;
    for (const [id] of onPitch(side)) {
      const p = side.live[id];
      p.fit = clamp(p.fit - 0.135 * pf * (1.35 - p.a.phy / 140) * rnd(0.75, 1.25), 0, 100);
      p.mins++;
    }
    side.mom *= 0.85;
  }
  if (m.min % 5 === 0) refresh(m);
  const sh = H.str, sa = A.str;
  const pH = Math.pow(sh.mid, 2) / (Math.pow(sh.mid, 2) + Math.pow(sa.mid, 2));
  m.possH += pH;
  m.ticks++;
  const atkHome = Math.random() < pH;
  const atk = atkHome ? H : A, def = atkHome ? A : H;
  const as = atkHome ? sh : sa, ds = atkHome ? sa : sh;
  const styleF = atk.tactic.style === 'direct' ? 1.12 : atk.tactic.style === 'possession' ? 0.93 : 1;
  // ajustement possession (moins de ballon = actions plus rares mais compensées)
  const possAdj = atkHome ? pH : 1 - pH;
  let cp = (0.15 * Math.pow(as.att / Math.max(20, ds.def), 1.1) * styleF * (1 + atk.mom)) / (0.5 + possAdj);
  cp = clamp(cp, 0.02, 0.4);
  if (Math.random() < cp) chanceEvent(m, atk, def);
  // cartons
  for (const side of [H, A]) {
    const pf = side.tactic.press === 'high' ? 1.45 : side.tactic.press === 'low' ? 0.8 : 1;
    if (Math.random() < 0.019 * pf) cardEvent(m, side, false);
    else if (Math.random() < 0.0007 * pf) cardEvent(m, side, true);
    // blessures
    for (const [id] of onPitch(side)) {
      const p = side.live[id];
      if (Math.random() < 0.00016 * (1 + (100 - p.fit) / 35)) injuryEvent(m, side, id);
    }
  }
  // IA (et équipe du joueur en mode rapide)
  for (const side of [H, A]) if (!(m.interactive && side.user)) aiManage(m, side);
  if (m.min >= limit) {
    if (m.half === 1) {
      m.half = 2; m.min = 45; m.ht = true;
      log(m, 45, null, 'ht', `Mi-temps : ${H.short} ${H.goals} – ${A.goals} ${A.short}.`);
      for (const side of [H, A]) for (const id in side.live) side.live[id].fit = Math.min(100, side.live[id].fit + 3);
      if (m.interactive) m.pendingTalk = true;
      refresh(m);
    } else {
      m.done = true;
      log(m, m.min, null, 'ft', `Coup de sifflet final : ${H.short} ${H.goals} – ${A.goals} ${A.short}.`);
      finalize(m);
    }
  }
}

function chanceEvent(m, atk, def) {
  const sid = pickShooter(atk);
  if (!sid) return;
  const shooter = atk.live[sid];
  const gk = gkOf(def);
  const gkv = gk ? ovrAt(gk, 'GB') * cond(gk) : 25;
  const pen = Math.random() < 0.045;
  let taker = shooter;
  if (pen) {
    const t = atk.roles.pens && atk.live[atk.roles.pens];
    if (t && t.on && !t.red && !t.inj) taker = t;
  }
  const r = Math.random();
  const xg = pen ? 0.76 : 0.03 + 0.45 * Math.pow(r, 2.3);
  const fin = clamp(((taker.a.tir * 0.7 + taker.a.tec * 0.3) * cond(taker)) / Math.max(25, gkv), 0.5, 1.8);
  const pg = clamp(xg * Math.pow(fin, 1.1), 0.01, 0.92);
  atk.st.shots++; atk.st.xg += xg; taker.shots++;
  const isHome = atk === m.home;
  const minLabel = m.min;
  const build = pen ? 'Penalty !' : pick(BUILD);
  if (Math.random() < pg) {
    atk.goals++;
    atk.st.sot++;
    taker.g++;
    let asId = null;
    if (!pen && Math.random() < 0.74) {
      asId = pickAssister(atk, taker.id);
      if (asId) atk.live[asId].as++;
    }
    taker.rating += POS_LINE[taker.pos] === 'A' ? 1.05 : 1.3;
    if (asId) atk.live[asId].rating += 0.65;
    if (gk) gk.rating -= 0.3;
    onPitch(def).forEach(([id, i]) => { if (POS_LINE[def.slots[i]] === 'D') def.live[id].rating -= 0.12; });
    atk.mom = 0.12; def.mom = 0.06;
    const asTxt = asId ? ` (passe de ${atk.live[asId].name})` : '';
    log(m, minLabel, isHome ? 'h' : 'a', 'goal', `${build} BUT de ${taker.name}${asTxt} ! ${m.home.short} ${m.home.goals} – ${m.away.goals} ${m.away.short}`, { pid: taker.id, as: asId, cid: atk.cid, xg });
    // moral en direct
    for (const id in atk.live) atk.live[id].mor = Math.min(100, atk.live[id].mor + 1.5);
    for (const id in def.live) def.live[id].mor = Math.max(0, def.live[id].mor - 1.2);
  } else {
    const o = Math.random();
    let txt, type = 'miss';
    if (o < 0.46 && gk) {
      atk.st.sot++; gk.saves++; gk.rating += 0.22; type = 'save';
      txt = pen ? `Penalty arrêté par ${gk.name} face à ${taker.name} !` : `${build}, ${taker.name} frappe… parade de ${gk.name} !`;
    } else if (o < 0.52) {
      txt = `${build} : ${taker.name} trouve le poteau !`; type = 'post';
    } else {
      txt = pen ? `${taker.name} manque son penalty !` : `${build}, ${taker.name} ${pick(MISS)}.`;
    }
    if (xg > 0.28 || pen || type === 'post' || Math.random() < 0.35) log(m, minLabel, isHome ? 'h' : 'a', type, txt, { pid: taker.id, xg });
    if (Math.random() < 0.4) atk.st.corners++;
  }
}

function cardEvent(m, side, straightRed) {
  const arr = onPitch(side);
  if (!arr.length) return;
  const [id] = weightedBy(arr, ([id, i]) => {
    const p = side.live[id];
    const line = POS_LINE[side.slots[i]];
    return (line === 'D' ? 1.6 : line === 'M' ? 1.3 : line === 'G' ? 0.15 : 0.8) * (p.pers === 'volcan' ? 2.3 : 1);
  });
  const p = side.live[id];
  side.st.fouls++;
  const s = side === m.home ? 'h' : 'a';
  if (straightRed || p.yel >= 1) {
    p.red = true; p.on = false; p.endMin = m.min; p.rating -= 1.4;
    log(m, m.min, s, 'red', straightRed ? `Carton rouge direct pour ${p.name} !` : `Second jaune pour ${p.name}, expulsé !`, { pid: id, cid: side.cid });
    refresh(m);
  } else {
    p.yel = 1; p.rating -= 0.3;
    log(m, m.min, s, 'yellow', `Carton jaune pour ${p.name}.`, { pid: id, cid: side.cid });
  }
}

function injuryEvent(m, side, id) {
  const p = side.live[id];
  p.inj = rollInjuryWeeks();
  p.injName = injuryName(p.inj);
  p.endMin = m.min;
  const s = side === m.home ? 'h' : 'a';
  log(m, m.min, s, 'inj', `${p.name} se blesse (${p.injName.toLowerCase()}).`, { pid: id, cid: side.cid });
  // remplacement forcé si possible
  const i = side.xi.indexOf(id);
  if (side.subs < side.maxSubs) {
    const best = bestBench(side, side.slots[i]);
    if (best) { doSub(m, side, i, best, true); return; }
  }
  side.xi[i] = null;
  p.on = false;
  refresh(m);
}

function bestBench(side, pos) {
  const cands = side.bench.filter((id) => !side.used.has(id) && side.live[id] && !side.live[id].inj);
  if (!cands.length) return null;
  return cands.reduce((b, id) => (ovrAt(side.live[id], pos) * cond(side.live[id]) > ovrAt(side.live[b], pos) * cond(side.live[b]) ? id : b), cands[0]);
}

export function doSub(m, side, slotIdx, inId, forced = false) {
  if (side.subs >= side.maxSubs) return false;
  const outId = side.xi[slotIdx];
  const pin = side.live[inId];
  if (!pin || side.used.has(inId) || pin.inj || pin.red) return false;
  if (outId) { const po = side.live[outId]; po.on = false; po.endMin = m.min; side.used.add(outId); }
  side.xi[slotIdx] = inId;
  side.bench = side.bench.filter((x) => x !== inId);
  if (outId && !side.live[outId].inj && !side.live[outId].red) side.bench.push(outId);
  side.used.add(inId);
  pin.on = true; pin.startMin = m.min;
  side.subs++;
  const outName = outId ? side.live[outId].name : '—';
  log(m, m.min, side === m.home ? 'h' : 'a', 'sub', `${forced ? 'Changement forcé' : 'Changement'} ${side.short} : ${pin.name} remplace ${outName}.`, { pid: inId, out: outId });
  refresh(m);
  return true;
}

function aiManage(m, side) {
  const other = side === m.home ? m.away : m.home;
  const diff = side.goals - other.goals;
  if (m.min === 70 || m.min === 78) {
    if (diff < 0) side.tactic.ment = 'att';
    else if (diff > 0 && m.min >= 78) side.tactic.ment = 'def';
    else side.tactic.ment = side.baseMent || side.tactic.ment;
    refresh(m);
  }
  if (m.min >= 58 && side.subs < side.maxSubs && m.min % 4 === 0) {
    // remplacer le plus fatigué
    let worst = null;
    side.xi.forEach((id, i) => {
      if (!id) return;
      const p = side.live[id];
      if (p.red || side.slots[i] === 'GB') return;
      const tired = p.fit < 64 || (p.yel && m.min > 65 && chance(0.3));
      if (tired && (!worst || p.fit < side.live[side.xi[worst]].fit)) worst = i;
    });
    if (worst != null) {
      const b = bestBench(side, side.slots[worst]);
      if (b && ovrAt(side.live[b], side.slots[worst]) * cond(side.live[b]) > (side.live[side.xi[worst]].eff || 0) * 0.92) doSub(m, side, worst, b);
    }
  }
}

export function teamTalk(m, side, kind) {
  const other = side === m.home ? m.away : m.home;
  const diff = side.goals - other.goals;
  const cap = side.roles.captain && side.live[side.roles.captain];
  const leaderF = cap && cap.pers === 'leader' ? 1.4 : 1;
  let base = 0, txt = '';
  if (kind === 'encourager') { base = diff < 0 ? 5 : 3; txt = 'Les joueurs repartent avec confiance.'; }
  if (kind === 'calme') { base = diff > 0 ? 5 : 1; txt = 'Le message passe : rester concentrés.'; }
  if (kind === 'exiger') { base = diff <= 0 ? rnd(-2, 8) : rnd(-4, 4); txt = 'Vous exigez plus d\'engagement.'; }
  if (kind === 'colere') { base = diff < 0 ? rnd(-8, 12) : rnd(-10, 3); txt = 'Vous haussez le ton dans le vestiaire.'; }
  const out = [];
  for (const id in side.live) {
    const p = side.live[id];
    let d = base * leaderF + gauss(0, 2.5);
    if (p.pers === 'volcan' && kind === 'colere') d -= 6;
    if (p.pers === 'pro' && kind === 'exiger') d += 3;
    p.mor = clamp(p.mor + d, 0, 100);
    if (p.on) out.push(d);
  }
  const avgD = out.reduce((a, b) => a + b, 0) / Math.max(1, out.length);
  const reaction = avgD > 4 ? 'Réaction très positive.' : avgD > 0.5 ? 'Réaction positive.' : avgD > -2 ? 'Réaction mitigée.' : 'Le vestiaire le prend mal…';
  log(m, 45, side === m.home ? 'h' : 'a', 'talk', `${txt} ${reaction}`);
  m.pendingTalk = false;
  refresh(m);
  return { avgD, reaction };
}

function finalize(m) {
  const H = m.home, A = m.away;
  m.possession = Math.round((m.possH / Math.max(1, m.ticks)) * 100);
  for (const [side, other] of [[H, A], [A, H]]) {
    const won = side.goals > other.goals, lost = side.goals < other.goals;
    const cs = other.goals === 0;
    for (const id in side.live) {
      const p = side.live[id];
      if (!p.mins) continue;
      let r = p.rating + (won ? 0.3 : lost ? -0.3 : 0);
      const line = POS_LINE[p.pos];
      if (cs && (line === 'D' || line === 'G') && p.mins > 60) r += 0.55;
      r += ((p.eff || 60) - 65) / 40;
      r += gauss(0, 0.33);
      const w = Math.min(1, p.mins / 60);
      r = 6.3 + (r - 6.3) * w;
      p.rating = Math.round(clamp(r, 4.5, 10) * 10) / 10;
    }
  }
  let best = null;
  for (const side of [H, A]) for (const id in side.live) { const p = side.live[id]; if (p.mins && (!best || p.rating > best.rating)) best = p; }
  m.motm = best ? best.id : null;
}

export function runQuick(home, away) {
  const m = createMatch(home, away, { interactive: false });
  let guard = 0;
  while (!m.done && guard++ < 200) stepMinute(m);
  return m;
}

export function sideRating(side) {
  const s = side.str || computeStrength(side);
  return Math.round((s.att + s.mid + s.def + s.gk) / 4);
}

// Version allégée pour les championnats que l'utilisateur ne suit pas :
// même calcul de force et d'occasions, sans fatigue minute par minute ni changements tactiques.
export function runLite(home, away) {
  const m = createMatch(home, away, { interactive: false });
  const H = home, A = away;
  for (let min = 1; min <= 92; min++) {
    m.min = min; m.half = min > 45 ? 2 : 1;
    if (min === 46) refresh(m);
    const sh = H.str, sa = A.str;
    const pH = (sh.mid * sh.mid) / (sh.mid * sh.mid + sa.mid * sa.mid);
    m.possH += pH; m.ticks++;
    const atkHome = Math.random() < pH;
    const atk = atkHome ? H : A, def = atkHome ? A : H;
    const as = atkHome ? sh : sa, ds = atkHome ? sa : sh;
    const styleF = atk.tactic.style === 'direct' ? 1.12 : atk.tactic.style === 'possession' ? 0.93 : 1;
    let cp = (0.15 * Math.pow(as.att / Math.max(20, ds.def), 1.1) * styleF * (1 + atk.mom)) / (0.5 + (atkHome ? pH : 1 - pH));
    if (Math.random() < clamp(cp, 0.02, 0.4)) chanceEvent(m, atk, def);
    H.mom *= 0.85; A.mom *= 0.85;
    for (const side of [H, A]) {
      if (Math.random() < 0.019) cardEvent(m, side, false);
      else if (Math.random() < 0.0007) cardEvent(m, side, true);
    }
  }
  for (const side of [H, A]) {
    if (Math.random() < 0.14) {
      const arr = onPitch(side);
      if (arr.length) { m.min = rint(5, 88); injuryEvent(m, side, pick(arr)[0]); }
    }
    for (const id in side.live) {
      const p = side.live[id];
      if (!(p.on || p.endMin != null)) continue;
      p.mins = Math.max(1, (p.endMin ?? 90) - p.startMin);
      const pf = side.tactic.press === 'high' ? 1.35 : side.tactic.press === 'low' ? 0.85 : 1;
      p.fit = clamp(p.fit - p.mins * 0.135 * pf * (1.35 - p.a.phy / 140), 0, 100);
    }
  }
  m.min = 90; m.done = true;
  finalize(m);
  return m;
}
