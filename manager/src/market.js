// Négociations : club vendeur puis joueur/agent. Prolongations. Prêts.
import { AGENTS, ROLES, DIVISIONS } from './data.js';
import { value, ovr, rawAt, demandFor, preferredYears, expectedRole, fullName, longName, marketWage } from './player.js';
import { squadOf, userClub, wageBill, isWindow, transferPlayer, push } from './game.js';
import { rnd, chance, clamp, money, rint } from './util.js';

export function askingPrice(g, p) {
  if (!p.club) return 0;
  const sq = squadOf(g, p.club);
  const rank = sq.map((x) => rawAt(x, x.pos)).sort((a, b) => b - a).indexOf(rawAt(p, p.pos));
  const imp = rank < 3 ? 1.55 : rank < 8 ? 1.3 : rank < 14 ? 1.1 : 0.9;
  let ask = value(p, g.season) * imp;
  const seller = g.clubs[p.club];
  const uc = userClub(g);
  if (seller.div === uc.div && seller.rep >= uc.rep) ask *= 1.12;
  if (sq.length > 25) ask *= 0.9;
  return Math.round(ask / 1e4) * 1e4;
}

export function canRecruit(g) {
  if (!isWindow(g)) return { ok: false, why: 'Le mercato est fermé.' };
  if (g.ffp.ban && (g.phase === 'pre' || g.md < 2)) return { ok: false, why: 'Interdiction de recrutement (sanction FFP) pendant ce mercato.' };
  return { ok: true };
}

export function openTalk(g, pid, kind) {
  const p = g.players[pid];
  const old = g.talks[pid];
  if (old && old.status === 'failed' && old.season === g.season && old.md >= g.md - 1) return old;
  const t = {
    pid, kind, status: kind === 'buy' || kind === 'loan' ? 'club' : 'player', season: g.season, md: g.md,
    log: [], jitter: rnd(0.92, 1.12), cPatience: rint(3, 4), pPatience: AGENTS[p.agent].patience, rival: false,
  };
  if (kind === 'buy') { t.ask = Math.round(askingPrice(g, p) * t.jitter / 1e4) * 1e4; t.log.push({ who: 'club', text: `${g.clubs[p.club].name} est ouvert à la discussion.` }); }
  if (kind === 'loan') t.log.push({ who: 'club', text: `${g.clubs[p.club].name} étudiera une offre de prêt.` });
  if (kind === 'free') t.log.push({ who: 'agent', text: `L'agent de ${longName(p)} (${AGENTS[p.agent].label.toLowerCase()}) écoute votre proposition.` });
  if (kind === 'renew') t.log.push({ who: 'agent', text: `L'agent de ${longName(p)} accepte d'ouvrir les discussions.` });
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
  t.status = 'player';
  // refus de principe
  if (t.kind === 'renew') {
    if (p.wantsLeave || p.happy < 30) { t.status = 'failed'; t.log.push({ who: 'agent', text: `${fullName(p)} ne souhaite pas prolonger. Il veut partir.` }); return; }
    if (p.pers === 'ambitieux' && ovr(p) > 30 + uc.rep * 0.55 + 6 && chance(0.5)) { t.status = 'failed'; t.log.push({ who: 'agent', text: `${fullName(p)} estime avoir le niveau d'un club plus ambitieux.` }); return; }
  } else {
    const fromRep2 = p.club ? g.clubs[p.club].rep : 0;
    if (fromRep2 - uc.rep > 14 && p.age >= 22 && p.age <= 30 && chance(0.55)) { t.status = 'failed'; t.log.push({ who: 'agent', text: `${fullName(p)} ne veut pas rejoindre un club de ce standing.` }); return; }
  }
  t.log.push({ who: 'agent', text: `Demande : ${money(t.demand)}/sem, contrat de ${t.years[0]} à ${t.years[1]} ans, rôle souhaité : ${ROLES[t.expRole].label.toLowerCase()}.` });
}

// Offre au club vendeur
export function offerClub(g, pid, { fee = 0, swap = null, loanPct = 0.5 }) {
  const t = g.talks[pid];
  const p = g.players[pid];
  const seller = g.clubs[p.club];
  const uc = userClub(g);
  if (t.kind === 'loan') {
    const sq = squadOf(g, p.club);
    const rank = sq.map((x) => rawAt(x, x.pos)).sort((a, b) => b - a).indexOf(rawAt(p, p.pos));
    if (rank < 12) { t.status = 'failed'; t.log.push({ who: 'club', text: `${seller.name} refuse : ${fullName(p)} fait partie de ses cadres.` }); return t; }
    if (loanPct < 0.5 && chance(0.7)) { t.cPatience--; t.log.push({ who: 'club', text: 'Nous voulons au moins 50 % du salaire pris en charge.' }); if (t.cPatience <= 0) t.status = 'failed'; return t; }
    t.loanPct = loanPct; t.fee = 0;
    t.log.push({ who: 'club', text: `Accord de principe pour un prêt d'une saison (${Math.round(loanPct * 100)} % du salaire à votre charge).` });
    t.status = 'player';
    initContract(g, t);
    t.demand = p.wage; // un prêt ne change pas le salaire
    t.loan = true;
    return t;
  }
  if (fee > uc.tBudget) { t.log.push({ who: 'you', text: `Offre de ${money(fee)} impossible : budget transferts insuffisant (${money(uc.tBudget)}).` }); return t; }
  const swapP = swap ? g.players[swap] : null;
  const swapVal = swapP ? value(swapP, g.season) * rnd(0.55, 0.95) : 0;
  const total = fee + swapVal;
  t.log.push({ who: 'you', text: `Offre : ${money(fee)}${swapP ? ` + ${fullName(swapP)}` : ''}.` });
  t.offer = { fee, swap };
  if (p.clause && fee >= p.clause) {
    t.log.push({ who: 'club', text: `Clause libératoire de ${money(p.clause)} levée : le club ne peut s'y opposer.` });
    t.fee = fee; t.status = 'player'; initContract(g, t); return t;
  }
  if (total >= t.ask) {
    if (!t.rival && t.ask > 8e5 && chance(0.2)) {
      t.rival = true;
      const rv = Math.round(t.ask * rnd(1.06, 1.2) / 1e4) * 1e4;
      t.ask = rv;
      const rc = Object.values(g.clubs).filter((c) => c.id !== g.user && c.id !== p.club && c.rep >= uc.rep - 5);
      const rname = rc.length ? rc[rint(0, rc.length - 1)].name : 'un autre club';
      t.log.push({ who: 'club', text: `Coup de théâtre : ${rname} vient de proposer ${money(rv)}. À vous de surenchérir.` });
      return t;
    }
    t.fee = fee; t.swap = swap;
    t.log.push({ who: 'club', text: `${seller.name} accepte votre offre. Place à la négociation avec le joueur.` });
    t.status = 'player';
    initContract(g, t);
    return t;
  }
  if (total >= t.ask * 0.8) {
    t.cPatience--;
    t.ask = Math.round(t.ask * rnd(0.96, 0.99) / 1e4) * 1e4;
    t.log.push({ who: 'club', text: `Contre-proposition : ${money(t.ask)}${swapP ? ` (en tenant compte de ${fullName(swapP)})` : ''}.` });
  } else {
    t.cPatience -= total < t.ask * 0.5 ? 2 : 1;
    t.log.push({ who: 'club', text: total < t.ask * 0.5 ? 'Offre jugée insultante.' : 'Offre rejetée, nous sommes loin du compte.' });
  }
  if (t.cPatience <= 0) { t.status = 'failed'; t.log.push({ who: 'club', text: `${seller.name} met fin aux discussions.` }); }
  return t;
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
  const p = g.players[pid];
  const uc = userClub(g);
  const curWage = p.club === g.user ? p.wage : 0;
  const loanPart = t.loan ? p.wage * (t.loanPct || 0.5) : null;
  const newBill = wageBill(g, g.user) - curWage + (t.loan ? loanPart : c.wage) - (t.swap ? g.players[t.swap].wage : 0);
  if (newBill > uc.wCap) {
    t.log.push({ who: 'you', text: `Impossible : la masse salariale passerait à ${money(newBill)}/sem pour un plafond de ${money(uc.wCap)}/sem.` });
    return { t, blocked: true };
  }
  if (t.loan) {
    finalizeLoanIn(g, t);
    return { t, done: true };
  }
  const agentFee = Math.round((t.fee ? t.fee * AGENTS[p.agent].fee : c.wage * 8 * (1 + AGENTS[p.agent].fee * 5)) / 1e3) * 1e3;
  const cash = (t.fee || 0) + c.bonus + agentFee;
  if (t.kind !== 'renew' && cash > uc.balance + 1) {
    t.log.push({ who: 'you', text: `Trésorerie insuffisante pour couvrir indemnité, prime et commission (${money(cash)}).` });
    return { t, blocked: true };
  }
  if (c.bonus > uc.tBudget && t.kind === 'renew') {
    t.log.push({ who: 'you', text: 'Prime à la signature supérieure au budget transferts disponible.' });
    return { t, blocked: true };
  }
  t.log.push({ who: 'you', text: `Proposition : ${money(c.wage)}/sem, ${c.years} an${c.years > 1 ? 's' : ''}, prime ${money(c.bonus)}, ${c.clause ? `clause ${money(c.clause)}` : 'sans clause'}, rôle ${ROLES[c.role].label.toLowerCase()}.` });
  const { ratio, roleSteps } = evaluateContract(g, t, c);
  if (roleSteps >= 2 && (p.pers === 'ambitieux' || t.expRole === 'star')) {
    t.pPatience -= 2;
    t.log.push({ who: 'agent', text: `Hors de question : ${fullName(p)} veut un rôle de ${ROLES[t.expRole].label.toLowerCase()}.` });
  } else if (ratio >= 1) {
    t.log.push({ who: 'agent', text: 'Marché conclu ! Mon client accepte.' });
    finalizeContract(g, t, c, agentFee);
    return { t, done: true };
  } else if (ratio >= 0.86) {
    t.pPatience--;
    const nd = Math.round(Math.max(c.wage * 1.02, t.demand * (0.97 + (1 - ratio) * 0.2)) / 50) * 50;
    t.demand = Math.round((t.demand * 0.6 + nd * 0.4) / 50) * 50;
    t.log.push({ who: 'agent', text: `On se rapproche. ${fullName(p)} descendrait à ${money(Math.round(t.demand / 50) * 50)}/sem avec ces conditions.` });
  } else {
    t.pPatience -= ratio < 0.7 ? 2 : 1;
    t.log.push({ who: 'agent', text: ratio < 0.7 ? 'Vous plaisantez ? Revenez avec une offre sérieuse.' : 'C\'est encore trop loin de nos attentes.' });
  }
  if (t.pPatience <= 0) { t.status = 'failed'; t.log.push({ who: 'agent', text: 'L\'agent claque la porte : fin des négociations.' }); if (t.kind === 'renew') { p.happy = clamp(p.happy - 10, 0, 100); } }
  return { t };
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
    push(g, 'contract', `${fullName(p)} prolonge`, `${longName(p)} prolonge jusqu'en ${2027 + p.until} : ${money(c.wage)}/sem.`, { good: true });
    return;
  }
  const fee = t.fee || 0;
  const swapP = t.swap ? g.players[t.swap] : null;
  if (swapP) {
    const seller = p.club;
    transferPlayer(g, swapP, seller, 0, { years: Math.max(1, swapP.until - g.season + 1), wage: swapP.wage });
  }
  const fromName = p.club ? g.clubs[p.club].name : 'agent libre';
  transferPlayer(g, p, g.user, fee, { years: c.years, wage: c.wage, clause: c.clause || null, role: c.role });
  uc.balance -= c.bonus + agentFee; g.fin.cur.exp.fees += c.bonus + agentFee;
  g.tactic.coh = clamp(g.tactic.coh - 3, 0, 100);
  push(g, 'transfer', `Arrivée : ${fullName(p)}`, `${longName(p)} (${ovr(p)}) rejoint le club${fee ? ` pour ${money(fee)}` : ' librement'} (${fromName}). Contrat de ${c.years} an${c.years > 1 ? 's' : ''}, ${money(c.wage)}/sem.${swapP ? ` ${longName(swapP)} part dans l'autre sens.` : ''}`, { good: true });
  g.news.unshift({ id: 'n' + Date.now(), text: `${longName(p)} : ${fromName} → ${uc.name}${fee ? ` (${money(fee)})` : ' (libre)'}.`, season: g.season, md: g.md });
}

function finalizeLoanIn(g, t) {
  const p = g.players[t.pid];
  t.status = 'done';
  p.loan = { from: p.club, to: g.user, pct: t.loanPct || 0.5 };
  p.at = g.user; p.starts = 0; p.seen = 0; p.role = t.expRole; p.happy = 70;
  g.tactic.coh = clamp(g.tactic.coh - 2, 0, 100);
  t.log.push({ who: 'agent', text: 'Le joueur est ravi de venir s\'aguerrir chez vous.' });
  push(g, 'transfer', `Prêt : ${fullName(p)}`, `${longName(p)} arrive en prêt de ${g.clubs[p.club].name} jusqu'à la fin de saison (${Math.round((t.loanPct || 0.5) * 100)} % du salaire à votre charge).`, { good: true });
}

export function suggestContract(g, t) {
  const p = g.players[t.pid];
  const val = value(p, g.season);
  return { wage: Math.round(t.demand * 0.92 / 50) * 50, years: t.years[0], bonus: Math.round(t.demand * 6 / 1000) * 1000, clause: Math.round(val * 2.5 / 1e5) * 1e5, role: t.expRole };
}
