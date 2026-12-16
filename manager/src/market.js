// Négociations : club vendeur puis joueur/agent. Prolongations. Prêts.
import { AGENTS, ROLES } from './data.js';
import { ovrForRep, START_YEAR } from './gen.js';
import { value, ovr, rawAt, demandFor, preferredYears, expectedRole, fullName, longName, marketWage } from './player.js';
import { squadOf, userClub, wageBill, isWindow, windowName, transferPlayer, push, simClubs, windows, dirty, moment } from './game.js';
import { rnd, chance, clamp, money, rint } from './util.js';

// Arrondi lisible : 100 k€ au-dessus du million, 10 k€ en dessous
export const roundFee = (v) => (v >= 1e6 ? Math.round(v / 1e5) * 1e5 : Math.round(v / 1e4) * 1e4);

export function askingPrice(g, p) {
  if (!p.club) return 0;
  const sq = squadOf(g, p.club);
  const rank = sq.map((x) => rawAt(x, x.pos)).sort((a, b) => b - a).indexOf(rawAt(p, p.pos));
  const imp = rank < 3 ? 1.4 : rank < 8 ? 1.22 : rank < 14 ? 1.08 : 0.9;
  let ask = value(p, g.season) * imp;
  const seller = g.clubs[p.club];
  const uc = userClub(g);
  if (seller.lg === uc.lg && seller.rep >= uc.rep) ask *= 1.12;
  if (sq.length > 25) ask *= 0.9;
  return Math.round(ask / 1e4) * 1e4;
}

export function canRecruit(g) {
  if (!isWindow(g)) return { ok: false, why: 'Le mercato est fermé.' };
  if (g.ffp.ban && windowName(g) === 'été') return { ok: false, why: 'Sanction du fair-play financier : pas de recrue cet été.' };
  return { ok: true };
}

export function openTalk(g, pid, kind) {
  const p = g.players[pid];
  const old = g.talks[pid];
  if (old && old.status === 'failed' && old.season === g.season && old.md >= g.md - 1) return old;
  const t = {
    pid, kind, status: kind === 'buy' || kind === 'loan' ? 'club' : 'player', season: g.season, md: g.md,
    log: [], jitter: rnd(0.92, 1.12), rival: false,
    mood: 100, pMood: 100, best: 0,
  };
  if (kind === 'buy') {
    t.ask = roundFee(askingPrice(g, p) * t.jitter);
    // prix plancher caché : ce que le club accepterait au bout du compte
    let fl = rnd(0.82, 0.93);
    if (p.listed || p.wantsLeave) fl -= 0.08;
    if (squadOf(g, p.club).length > 25) fl -= 0.04;
    t.floor = roundFee(t.ask * fl);
    const e = rnd(-0.05, 0.05);
    t.hint = [roundFee(t.floor * (0.95 + e)), roundFee(t.floor * (1.05 + e))];
    t.log.push({ who: 'club', text: `${g.clubs[p.club].name} veut bien écouter. Ils parlent de ${money(t.ask)}.` });
  }
  if (kind === 'loan') t.log.push({ who: 'club', text: `${g.clubs[p.club].name} regardera une offre de prêt.` });
  if (kind === 'free') t.log.push({ who: 'agent', text: `L'agent de ${longName(p)} décroche. ${AGENTS[p.agent].label === 'Requin' ? 'Il a la réputation d\'être gourmand.' : AGENTS[p.agent].label === 'Dur en affaires' ? 'Il ne lâche rien facilement.' : 'Plutôt arrangeant, paraît-il.'}` });
  if (kind === 'renew') t.log.push({ who: 'agent', text: `L'agent de ${longName(p)} est d'accord pour en parler.` });
  if (kind !== 'buy' && kind !== 'loan') initContract(g, t);
  g.talks[pid] = t;
  return t;
}

function initContract(g, t) {
  const p = g.players[t.pid];
  const uc = userClub(g);
  const fromRep = p.club ? g.clubs[p.club].rep : uc.rep - 5;
  t.demand = Math.round(demandFor(p, uc.rep, t.kind === 'renew' ? uc.rep : fromRep) * rnd(0.95, 1.08) / 50) * 50;
  if (t.kind === 'free') t.demand = Math.round(t.demand * 1.08 / 50) * 50;
  const sq = squadOf(g, g.user).filter((x) => x.id !== p.id);
  t.expRole = expectedRole(p, [...sq, p]);
  t.years = preferredYears(p);
  t.pFloor = rnd(0.88, 0.96) - (p.pers === 'ambitieux' || p.agent === 'requin' ? 0 : 0.03);
  t.pMood = t.pMood ?? 100;
  t.status = 'player';
  // refus de principe
  if (t.kind === 'renew') {
    if (p.wantsLeave || p.happy < 30) { t.status = 'failed'; t.log.push({ who: 'agent', text: `Inutile d'insister : ${fullName(p)} veut partir.` }); return; }
    if (p.pers === 'ambitieux' && ovr(p) > ovrForRep(uc.rep) + 6 && chance(0.5)) { t.status = 'failed'; t.log.push({ who: 'agent', text: `${fullName(p)} pense valoir mieux que votre club. Il attend un plus gros appel.` }); return; }
  } else {
    const fromRep2 = p.club ? g.clubs[p.club].rep : 0;
    if (fromRep2 - uc.rep > 14 && p.age >= 22 && p.age <= 30 && chance(0.55)) { t.status = 'failed'; t.log.push({ who: 'agent', text: `Sans vouloir vous vexer, ${fullName(p)} vise plus haut que votre club.` }); return; }
  }
  t.log.push({ who: 'agent', text: `On part sur ${money(t.demand)}/sem, ${t.years[0]} à ${t.years[1]} ans, et il veut être ${ROLES[t.expRole].label.toLowerCase()}.` });
}

// Offre au club vendeur
const liveTime = (g) => g.phase === 'pre' || g.phase === 'season';
const today = (g) => g.day || 0;
// Envoi : on vérifie ce qui dépend de nous, puis l'autre camp prend le temps de répondre
export function offerClub(g, pid, { fee = 0, swap = null, loanPct = 0.5 }) {
  const t = g.talks[pid];
  const p = g.players[pid];
  const uc = userClub(g);
  if (t.pending) return t;
  if (t.kind === 'loan') {
    t.log.push({ who: 'you', text: `Prêt d'une saison, on prend ${Math.round(loanPct * 100)} % du salaire.` });
  } else {
    if (fee > uc.tBudget) { t.log.push({ who: 'you', text: `${money(fee)}, c'est au-dessus de votre budget (${money(uc.tBudget)}).` }); return t; }
    const swapP = swap ? g.players[swap] : null;
    t.log.push({ who: 'you', text: `${money(fee)}${swapP ? ` et ${fullName(swapP)}` : ''}.` });
  }
  t.pending = { kind: 'club', fee, swap, loanPct, due: today(g) + (t.kind === 'loan' ? rint(1, 2) : rint(1, 3)) };
  if (!liveTime(g)) resolveTalk(g, t);
  return t;
}

function clubReply(g, t) {
  const { fee, swap, loanPct } = t.pending;
  delete t.pending;
  const pid = t.pid;
  const p = g.players[pid];
  if (!p || !p.club) { t.status = 'failed'; t.log.push({ who: 'club', text: 'Le joueur n\'est plus disponible.' }); return; }
  const seller = g.clubs[p.club];
  const uc = userClub(g);
  if (!canRecruit(g).ok) { t.status = 'failed'; t.log.push({ who: 'club', text: 'Le mercato a fermé entre-temps. On en reparlera.' }); return; }
  if (t.kind === 'loan') {
    const sq = squadOf(g, p.club);
    const rank = sq.map((x) => rawAt(x, x.pos)).sort((a, b) => b - a).indexOf(rawAt(p, p.pos));
    if (rank < 12) { t.status = 'failed'; t.log.push({ who: 'club', text: `Non. ${fullName(p)} joue chez nous, il ne part pas en prêt.` }); return t; }
    if (loanPct < 0.5 && chance(0.7)) { t.mood = clamp(t.mood - 30, 0, 100); t.log.push({ who: 'club', text: 'Prenez au moins la moitié du salaire, sinon rien.' }); if (t.mood <= 0) t.status = 'failed'; return t; }
    t.loanPct = loanPct; t.fee = 0;
    t.log.push({ who: 'club', text: `D'accord pour un prêt d'une saison, vous payez ${Math.round(loanPct * 100)} % du salaire.` });
    t.status = 'player';
    initContract(g, t);
    t.demand = p.wage; // un prêt ne change pas le salaire
    t.loan = true;
    return t;
  }
  const swapP = swap ? g.players[swap] : null;
  const swapVal = swapP ? value(swapP, g.season) * rnd(0.55, 0.95) : 0;
  const total = fee + swapVal;
  t.offer = { fee, swap };
  if (p.clause && fee >= p.clause) {
    t.log.push({ who: 'club', text: `Vous payez la clause (${money(p.clause)}). On ne peut pas s'y opposer.` });
    t.fee = fee; t.status = 'player'; initContract(g, t); return t;
  }
  if (!t.floor) { t.floor = roundFee(t.ask * 0.9); t.hint = [roundFee(t.ask * 0.85), roundFee(t.ask * 0.95)]; }
  if (t.mood == null) t.mood = 100;
  const prevBest = t.best || 0;
  t.best = Math.max(prevBest, total);
  if (total >= t.ask * 0.995) {
    if (!t.rival && t.ask > 8e5 && chance(0.12)) {
      t.rival = true;
      const rv = roundFee(t.ask * rnd(1.04, 1.1));
      t.ask = rv; t.floor = Math.max(t.floor, roundFee(total * 1.01)); t.hint = [t.floor, roundFee(rv * 0.98)];
      const rc = simClubs(g).filter((c) => c.id !== g.user && c.id !== p.club && c.rep >= uc.rep - 5);
      const rname = rc.length ? rc[rint(0, rc.length - 1)].name : 'un autre club';
      t.log.push({ who: 'club', text: `${rname} vient de mettre ${money(rv)}. Vous suivez ?` });
      return t;
    }
    return clubAccepts(g, t, fee, swap);
  }
  // coût d'humeur de cet échange
  const r = total / t.floor;
  let cost = r >= 1 ? 6 : r >= 0.9 ? 14 : r >= 0.75 ? 24 : 40;
  if (total > prevBest * 1.02 && prevBest) cost -= 5; // vous avancez
  if (total < prevBest * 0.99) cost += 12; // vous reculez
  t.mood = clamp(t.mood - Math.max(3, cost), 0, 100);
  const step = t.ask >= 1e7 ? 5e5 : t.ask >= 1e6 ? 1e5 : 1e4;
  if (r >= 1) {
    // au-dessus du plancher : on coupe la poire en deux, jamais sous votre offre
    const mid = roundFee(total + (t.ask - total) * (t.mood >= 50 ? 0.4 : 0.55));
    if (mid - total <= Math.max(step, t.ask * 0.02)) return clubAccepts(g, t, fee, swap, `Allez, va pour ${money(total)}.`);
    t.ask = Math.max(mid, total + step);
    t.log.push({ who: 'club', text: `${money(t.ask)}${swapP ? `, ${fullName(swapP)} compris` : ''}, et on signe.${t.mood < 40 ? ' Mais ne traînez pas.' : ''}` });
  } else {
    const down = roundFee(t.ask - (t.ask - t.floor) * (r >= 0.9 ? 0.3 : 0.12));
    t.ask = Math.max(down, roundFee(t.floor * 1.02), total + step);
    t.log.push({ who: 'club', text: r < 0.75 ? `Vous êtes sérieux ? On reste à ${money(t.ask)}.` : r < 0.9 ? `On est loin du compte. ${money(t.ask)}.` : `On peut faire un effort : ${money(t.ask)}.` });
  }
  if (t.mood <= 0) { t.status = 'failed'; t.log.push({ who: 'club', text: `${seller.name} raccroche. Trop de temps perdu.` }); }
  else if (t.mood < 30) t.log.push({ who: 'club', text: 'Dernière chance. La prochaine offre doit être la bonne.' });
  return t;
}

function clubAccepts(g, t, fee, swap, text = 'Marché conclu entre clubs. Reste à convaincre le joueur.') {
  t.fee = fee; t.swap = swap;
  t.log.push({ who: 'club', text });
  t.status = 'player';
  initContract(g, t);
  return t;
}

// Ce que le club ferait d'une offre, d'après ce que vos recruteurs devinent
export function clubForecast(t, total) {
  if (!t.ask) return null;
  if (total >= t.ask * 0.995) return ['Accepté', 'good'];
  const [lo, hi] = t.hint || [t.ask * 0.85, t.ask * 0.9];
  if (total >= hi) return ['Ils feront un pas', 'good'];
  if (total >= lo) return ['Proche de leur limite', 'mid'];
  if (total >= lo * 0.88) return ['Ils vont grincer', 'mid'];
  return ['Ça va les agacer', 'bad'];
}

export function evaluateContract(g, t, c) {
  const p = g.players[t.pid];
  const roleSteps = ROLES[c.role].rank - ROLES[t.expRole].rank; // positif = rôle moins important que souhaité
  let need = t.demand;
  if (roleSteps > 0) need *= 1 + 0.13 * roleSteps;
  if (roleSteps < 0) need *= 1 + 0.03 * roleSteps; // promesse flatteuse = petit rabais
  const [lo, hi] = t.years;
  const yearsOff = c.years < lo ? lo - c.years : c.years > hi ? c.years - hi : 0;
  let eff = c.wage + (c.bonus / (c.years * 52)) * 0.85;
  const val = value(p, g.season);
  if (!c.clause) eff *= p.pers === 'ambitieux' ? 0.94 : 1;
  else if (c.clause < val * 1.6) eff *= p.pers === 'ambitieux' ? 1.08 : 1.04;
  eff *= 1 - yearsOff * 0.05;
  return { ratio: eff / need, roleSteps, yearsOff };
}

export function offerContract(g, pid, c) {
  const t = g.talks[pid];
  if (t.pending) return { t };
  const chk = contractCheck(g, t, c);
  if (chk.blocked) return { t, blocked: true };
  if (t.loan) t.log.push({ who: 'you', text: 'On boucle le prêt ?' });
  else t.log.push({ who: 'you', text: `${money(c.wage)}/sem sur ${c.years} an${c.years > 1 ? 's' : ''}, ${money(c.bonus)} de prime, ${c.clause ? `clause à ${money(c.clause)}` : 'sans clause'}, ${ROLES[c.role].label.toLowerCase()}.` });
  t.pending = { kind: 'contract', c, due: today(g) + (t.kind === 'renew' ? 1 : rint(1, 2)) };
  if (!liveTime(g)) { resolveTalk(g, t); return { t, done: t.status === 'done' }; }
  return { t, sent: true };
}

// Ce qui bloque avant même d'envoyer : plafond salarial, trésorerie
function contractCheck(g, t, c) {
  const p = g.players[t.pid];
  const uc = userClub(g);
  const curWage = p.club === g.user ? p.wage : 0;
  const loanPart = t.loan ? p.wage * (t.loanPct || 0.5) : null;
  const newBill = wageBill(g, g.user) - curWage + (t.loan ? loanPart : c.wage) - (t.swap ? g.players[t.swap].wage : 0);
  if (newBill > uc.wCap) {
    t.log.push({ who: 'you', text: `Impossible : la masse salariale monterait à ${money(newBill)}/sem, au-dessus du plafond (${money(uc.wCap)}/sem).` });
    return { blocked: true };
  }
  if (t.loan) return {};
  const agentFee = Math.round((t.fee ? t.fee * AGENTS[p.agent].fee : c.wage * 8 * (1 + AGENTS[p.agent].fee * 5)) / 1e3) * 1e3;
  const cash = (t.fee || 0) + c.bonus + agentFee;
  if (t.kind !== 'renew' && cash > uc.balance + 1) {
    t.log.push({ who: 'you', text: `Pas assez en caisse pour l'indemnité, la prime et la commission (${money(cash)}).` });
    return { blocked: true };
  }
  if (c.bonus > uc.tBudget && t.kind === 'renew') {
    t.log.push({ who: 'you', text: 'La prime dépasse votre budget transferts.' });
    return { blocked: true };
  }
  return { agentFee };
}

function agentReply(g, t) {
  const { c } = t.pending;
  delete t.pending;
  const p = g.players[t.pid];
  if (!p) { t.status = 'failed'; return; }
  if (t.kind !== 'renew' && !canRecruit(g).ok) { t.status = 'failed'; t.log.push({ who: 'agent', text: 'Le mercato a fermé entre-temps. Dommage.' }); return; }
  const chk = contractCheck(g, t, c);
  if (chk.blocked) { t.log.push({ who: 'agent', text: 'Entre-temps, vos comptes ont bougé. Revenez avec une offre tenable.' }); return; }
  if (t.loan) { finalizeLoanIn(g, t); return; }
  const agentFee = chk.agentFee;
  const { ratio, roleSteps } = evaluateContract(g, t, c);
  if (roleSteps >= 2 && (p.pers === 'ambitieux' || t.expRole === 'star')) {
    t.pMood = clamp((t.pMood ?? 100) - 30, 0, 100);
    t.log.push({ who: 'agent', text: `Non. ${fullName(p)} vient pour être ${ROLES[t.expRole].label.toLowerCase()}, pas moins.` });
  } else if (ratio >= 0.995) {
    t.log.push({ who: 'agent', text: 'Ça nous va. On signe.' });
    finalizeContract(g, t, c, agentFee);
    return;
  } else {
    const irr = p.agent === 'requin' ? 1.3 : p.agent === 'dur' ? 1.1 : 0.9;
    const fl = t.pFloor || 0.92;
    const better = t.lastRatio != null && ratio > t.lastRatio + 0.02;
    let cost = (ratio >= fl ? 6 : ratio >= fl - 0.08 ? 15 : ratio >= 0.7 ? 26 : 42) * irr;
    if (better) cost -= 5;
    if (t.lastRatio != null && ratio < t.lastRatio - 0.01) cost += 12;
    t.pMood = clamp((t.pMood ?? 100) - Math.max(3, cost), 0, 100);
    if (c.wage >= t.demand) {
      t.log.push({ who: 'agent', text: 'Le salaire nous va. C\'est le reste qui coince : son rôle, la durée ou la clause.' });
    } else if (ratio >= fl) {
      // on se rapproche : la demande baisse vers l'offre, sans jamais passer dessous
      const nd = Math.round((t.demand - (t.demand - c.wage) * ((t.pMood ?? 100) >= 50 ? 0.5 : 0.35)) / 50) * 50;
      t.demand = Math.max(nd, Math.round(c.wage * 1.01 / 50) * 50);
      const ev2 = evaluateContract(g, t, c);
      if (ev2.ratio >= 0.985) { t.log.push({ who: 'agent', text: 'Bon. Pour cette fois, ça ira. On signe.' }); finalizeContract(g, t, c, agentFee); return; }
      t.log.push({ who: 'agent', text: `On se rapproche. Avec ça, il descendrait à ${money(t.demand)}/sem.` });
    } else {
      t.log.push({ who: 'agent', text: ratio < 0.7 ? 'Vous plaisantez, j\'espère.' : 'Encore trop loin.' });
    }
  }
  t.lastRatio = ratio;
  if ((t.pMood ?? 100) <= 0) { t.status = 'failed'; t.log.push({ who: 'agent', text: 'On arrête là.' }); if (t.kind === 'renew') { p.happy = clamp(p.happy - 10, 0, 100); } }
  else if (t.pMood < 30) t.log.push({ who: 'agent', text: 'Je vous préviens, mon joueur commence à regarder ailleurs.' });
}

function resolveTalk(g, t) {
  const before = t.status;
  if (t.pending.kind === 'club') clubReply(g, t); else agentReply(g, t);
  return before;
}
// Appelé chaque jour : les réponses arrivent
export function resolveTalks(g) {
  for (const t of Object.values(g.talks)) {
    if (!t.pending || t.pending.due > today(g)) continue;
    const kind = t.pending.kind;
    resolveTalk(g, t);
    const p = g.players[t.pid];
    if (!p) continue;
    const who = kind === 'club' ? (p.club && p.club !== g.user ? g.clubs[p.club].name : 'Le club') : `L'agent de ${fullName(p)}`;
    const last = t.log[t.log.length - 1]?.text || '';
    if (t.status === 'done') { const m = g.inbox[0]; if (m && m.day === today(g)) { m.stop = true; m.pid = t.pid; } continue; } // la signature a déjà son message
    push(g, 'talk', `${who} a répondu`, last, { pid: t.pid, stop: true, bad: t.status === 'failed' });
  }
}

function finalizeContract(g, t, c, agentFee) {
  const p = g.players[t.pid];
  const uc = userClub(g);
  t.status = 'done';
  if (t.kind === 'renew') {
    p.wage = c.wage; p.until = g.phase === 'end' ? g.season + c.years : g.season + c.years - 1; p.clause = c.clause || null; p.role = c.role;
    uc.balance -= c.bonus + agentFee; uc.tBudget = Math.max(0, uc.tBudget - c.bonus);
    g.fin.cur.exp.fees += c.bonus + agentFee;
    p.happy = clamp(p.happy + 15, 0, 100); p.mor = clamp(p.mor + 8, 0, 100); p.wantsLeave = false;
    push(g, 'contract', `${fullName(p)} prolonge`, `Signé jusqu'en ${START_YEAR + p.until}, à ${money(c.wage)}/sem.`, { good: true });
    return;
  }
  const fee = t.fee || 0;
  const swapP = t.swap ? g.players[t.swap] : null;
  if (swapP) {
    const seller = p.club;
    transferPlayer(g, swapP, seller, 0, { years: Math.max(1, swapP.until - g.season + 1), wage: swapP.wage });
  }
  const fromName = p.club ? g.clubs[p.club].name : 'libre';
  transferPlayer(g, p, g.user, fee, { years: c.years, wage: c.wage, clause: c.clause || null, role: c.role });
  uc.balance -= c.bonus + agentFee; g.fin.cur.exp.fees += c.bonus + agentFee;
  g.tactic.coh = clamp(g.tactic.coh - 3, 0, 100);
  push(g, 'transfer', `${fullName(p)} signe`, `${longName(p)} (${ovr(p)}) arrive${fee ? ` de ${fromName} pour ${money(fee)}` : ' libre'}. ${c.years} an${c.years > 1 ? 's' : ''}, ${money(c.wage)}/sem.${swapP ? ` ${longName(swapP)} fait le chemin inverse.` : ''}`, { good: true });
  g.news.unshift({ id: 'n' + Date.now(), text: `${longName(p)} : ${fromName} → ${uc.name}${fee ? ` (${money(fee)})` : ' (libre)'}.`, season: g.season, md: g.md });
  moment(g, { kind: 'signing', pid: p.id, from: fromName, fee, years: c.years, wage: c.wage, swap: swapP ? swapP.id : null });
}

function finalizeLoanIn(g, t) {
  const p = g.players[t.pid];
  t.status = 'done';
  p.loan = { from: p.club, to: g.user, pct: t.loanPct || 0.5 };
  p.at = g.user; p.starts = 0; p.seen = 0; p.role = t.expRole; p.happy = 70;
  dirty(g);
  g.tactic.coh = clamp(g.tactic.coh - 2, 0, 100);
  t.log.push({ who: 'agent', text: 'Il a hâte de jouer chez vous.' });
  moment(g, { kind: 'signing', pid: p.id, from: g.clubs[p.club].name, loan: true, pct: t.loanPct || 0.5 });
  push(g, 'transfer', `${fullName(p)} arrive en prêt`, `Prêté par ${g.clubs[p.club].name} jusqu'à l'été. Vous payez ${Math.round((t.loanPct || 0.5) * 100)} % du salaire.`, { good: true });
}

export function suggestContract(g, t) {
  const p = g.players[t.pid];
  const val = value(p, g.season);
  return { wage: Math.round(t.demand * 0.92 / 50) * 50, years: t.years[0], bonus: Math.round(t.demand * 6 / 1000) * 1000, clause: Math.round(val * 2.5 / 1e5) * 1e5, role: t.expRole };
}
