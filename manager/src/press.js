// Le journal du lendemain : un court article tiré des faits du match (score, buteurs, stats, classement).
import { userClub, table } from './game.js';
import { fmtDate, nextUserMatch } from './comps.js';

const PAPER = 'Le Coup Franc';

function seeded(n) {
  let x = (n * 2654435761) >>> 0;
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; };
}
const scorerOf = (e) => (e.text.match(/BUT de (.+?)(?: \(passe| !|$)/) || [])[1] || 'un joueur';
const redOf = (e) => (e.text.match(/pour (.+?)(?: !|,)/) || [])[1];
const ord = (n) => `${n}e`;

export function pressReport(g, lm) {
  const rnd = seeded((lm.day || 0) * 97 + lm.hg * 13 + lm.ag * 7 + (lm.home?.length || 3));
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const uh = lm.home === g.user;
  const U = g.clubs[g.user].name;
  const O = g.clubs[uh ? lm.away : lm.home].name;
  const oppId = uh ? lm.away : lm.home;
  const my = uh ? lm.hg : lm.ag, op = uh ? lm.ag : lm.hg;
  const diff = my - op;
  const mySide = uh ? 'h' : 'a';
  const goals = lm.events.filter((e) => e.type === 'goal').map((e) => ({ min: e.min, mine: e.side === mySide, who: scorerOf(e) }));
  const reds = lm.events.filter((e) => e.type === 'red').map((e) => ({ min: e.min, mine: e.side === mySide, who: redOf(e) }));
  const up = (g.clubs[oppId].rep || 60) - (g.clubs[g.user].rep || 60);
  const [compShort, round] = (lm.label || '').split(' · ');
  const ko = !lm.league && !/Journée/.test(round || '');
  const comp = g.comps && Object.values(g.comps).find((c) => c.short === compShort);
  const compName = comp ? comp.name : compShort;

  // But décisif, buts tardifs
  let h = 0, a = 0, winner = null;
  for (const x of goals) { if (x.mine) h++; else a++; if (diff > 0 && x.mine && h === op + 1) winner = x; if (diff < 0 && !x.mine && a === my + 1) winner = x; }
  const last = goals[goals.length - 1];
  const lateWin = winner && winner.min >= 80;
  const lateDraw = diff === 0 && last && last.min >= 80;

  let headline;
  if (lm.pens === 'gagnés') headline = pick([`${U} passe aux tirs au but`, `La séance de tirs au but sourit à ${U}`]);
  else if (lm.pens === 'perdus') headline = pick([`${U} éliminé aux tirs au but`, `Les tirs au but condamnent ${U}`]);
  else if (ko && diff > 0) headline = diff >= 3 ? `${U} passe en force en ${compName}` : pick([`${U} passe le tour`, `${U} poursuit sa route en ${compName}`]);
  else if (ko && diff < 0) headline = pick([`Fin de parcours pour ${U} en ${compName}`, `${O} sort ${U} de la compétition`]);
  else if (diff >= 3) headline = pick([`${U} écrase ${O}`, `Festival de ${U} contre ${O}`, `${O} balayé par ${U}`]);
  else if (diff > 0 && up >= 6) headline = pick([`${U} fait tomber ${O}`, `Le gros coup de ${U} contre ${O}`]);
  else if (diff > 0 && lateWin) headline = pick([`${winner.who} délivre ${U} à la ${ord(winner.min)} minute`, `${U} arrache la victoire en fin de match`]);
  else if (diff > 0 && my === 1) headline = pick([`Un but a suffi à ${U}`, `${U} s'en sort sur le plus petit écart`]);
  else if (diff > 0) headline = pick([`${U} s'impose face à ${O}`, `${U} prend les trois points contre ${O}`]);
  else if (diff === 0 && my === 0) headline = pick([`${U} et ${O} se neutralisent`, `Pas de but entre ${U} et ${O}`]);
  else if (lateDraw && last.mine) headline = pick([`${U} arrache le nul sur le fil`, `${last.who} sauve ${U} à la ${ord(last.min)} minute`]);
  else if (lateDraw) headline = last.min >= 90 ? `${U} rejoint dans le temps additionnel` : `${U} se fait rejoindre en fin de match`;
  else if (diff === 0) headline = pick([`${U} et ${O} se quittent dos à dos`, `Match nul entre ${U} et ${O}`]);
  else if (diff <= -3) headline = pick([`${U} sombre face à ${O}`, `Soirée noire pour ${U}`, `${O} corrige ${U}`]);
  else if (up <= -6) headline = pick([`Coup d'arrêt pour ${U}`, `${U} trébuche contre ${O}`]);
  else if (winner && winner.min >= 80) headline = `${U} craque en fin de match`;
  else headline = uh ? pick([`${U} cède à domicile`, `${O} fait plier ${U}`]) : pick([`${U} repart bredouille`, `${O} fait plier ${U}`]);

  // Chapeau
  const score = `${my}-${op}`;
  const verdict = diff > 0 ? 'Victoire' : diff < 0 ? 'Défaite' : 'Nul';
  const venue = uh ? 'à domicile' : `sur la pelouse de ${O}`;
  let chapo = `${verdict} ${score} ${venue}`;
  if (lm.pens) chapo += `, puis tirs au but ${lm.pens}`;
  const t = lm.league ? table(g, userClub(g).lg) : null;
  const row = t?.find((r) => r.cid === g.user);
  if (row) {
    const f = row.form.slice(-4);
    const k = f[f.length - 1];
    let n = 0; for (let i = f.length - 1; i >= 0 && f[i] === k; i--) n++;
    if (n >= 3) chapo += k === 'V' ? `, ${n}e succès de rang` : k === 'D' ? `, ${n}e revers d'affilée` : '';
    chapo += `. ${U} est ${ord(t.indexOf(row) + 1)} avec ${row.pts} points`;
  }
  chapo += '.';

  // Le fil du match
  const p1 = [];
  if (!goals.length) p1.push(pick(['Peu d\'occasions franches de part et d\'autre.', 'Les deux défenses ont eu le dessus.']) + ` ${lm.stats[mySide].shots} tirs pour ${U}, ${lm.stats[uh ? 'a' : 'h'].shots} pour ${O}.`);
  else {
    const count = {}; goals.forEach((x) => { count[x.who] = (count[x.who] || 0) + 1; });
    const hat = Object.entries(count).find(([, c]) => c >= 2);
    let hs = 0, as = 0;
    const bits = [];
    for (const x of goals.slice(0, 5)) {
      const team = x.mine ? U : O;
      const before = x.mine ? hs - as : as - hs;
      if (x.mine) hs++; else as++;
      if (hs + as === 1) bits.push(`${x.who} ouvre le score pour ${team} (${x.min}e)`);
      else if (before === -1) bits.push(`${x.who} égalise (${x.min}e)`);
      else if (before === 0) bits.push(`${x.who} redonne l'avantage à ${team} (${x.min}e)`);
      else if (before >= 1) bits.push(`${x.who} ${before === 1 ? 'double la mise' : 'creuse l\'écart'} (${x.min}e)`);
      else bits.push(`${x.who} réduit l'écart (${x.min}e)`);
    }
    let s = bits.length > 1 ? `${bits.slice(0, -1).join(', ')}, puis ${bits[bits.length - 1]}.` : `${bits[0]}.`;
    s = s[0].toUpperCase() + s.slice(1);
    if (goals.length > 5) s += ' La suite n\'est qu\'une formalité.';
    if (hat) s += ` ${hat[1] >= 3 ? 'Triplé' : 'Doublé'} pour ${hat[0]}.`;
    p1.push(s);
  }
  const red = reds.find((r) => r.mine) || reds[0];
  if (red && red.who) p1.push(red.mine ? `${U} a fini à dix après l'exclusion de ${red.who} (${red.min}e).` : `${O} a terminé à dix, ${red.who} ayant été exclu à la ${ord(red.min)} minute.`);

  // Les chiffres
  const S = lm.stats, me = S[mySide], th = S[uh ? 'a' : 'h'];
  const poss = uh ? S.poss : 100 - S.poss;
  const p2 = [];
  if (me.xg > th.xg + 0.8 && diff <= 0) p2.push(poss >= 50 ? `${U} a pourtant eu le ballon (${poss} %) et les meilleures occasions (${me.xg.toFixed(1)} xG contre ${th.xg.toFixed(1)}).` : `${U} a pourtant eu les meilleures occasions (${me.xg.toFixed(1)} xG contre ${th.xg.toFixed(1)}).`);
  else if (th.xg > me.xg + 0.8 && diff > 0) p2.push(`Un succès qui ne dit pas tout : ${O} a créé davantage (${th.xg.toFixed(1)} xG contre ${me.xg.toFixed(1)}).`);
  else p2.push(`${U} : ${poss} % de possession, ${me.shots} tir${me.shots > 1 ? 's' : ''} dont ${me.sot} cadré${me.sot > 1 ? 's' : ''}.`);
  const all = [...lm.players.h.map((x) => ({ ...x, mine: uh })), ...lm.players.a.map((x) => ({ ...x, mine: !uh }))];
  const motm = all.find((x) => x.id === lm.motm);
  if (motm) p2.push(motm.mine ? pick([`${motm.name} (${motm.r.toFixed(1)}) a été le meilleur sur la pelouse.`, `Mention pour ${motm.name}, noté ${motm.r.toFixed(1)}.`]) : `Côté ${O}, ${motm.name} (${motm.r.toFixed(1)}) a fait mal.`);
  if (lm.att) p2.push(`${String(lm.att).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')} spectateurs.`);

  // La phrase du coach
  const nm = nextUserMatch(g);
  const days = nm ? nm.day - (g.day || 0) : null;
  const again = days != null && days > 0 && days <= 7 ? ` On rejoue dans ${days} jour${days > 1 ? 's' : ''}.` : '';
  const quote = diff >= 3 ? pick(['Quand tout le monde court comme ça, ça devient simple.', 'C\'est le match qu\'on voulait faire. Maintenant, on reste calmes.'])
    : diff > 0 ? pick(['On a fait ce qu\'il fallait. On savoure ce soir, on récupère demain.', 'Les garçons ont répondu présent. Je ne retiens que ça.', 'Ce n\'était pas toujours beau, mais c\'est trois points.'])
    : diff === 0 ? (lateDraw && last.mine ? 'Ils n\'ont rien lâché. Ce point peut compter.' : pick(['Un point, ce n\'est pas rien. Avec le ballon, on peut faire mieux.', 'On repart avec un point. Je ne suis pas complètement satisfait.']))
    : diff <= -3 ? 'Il n\'y a rien à garder. On va se parler entre nous.' : pick(['On n\'a pas été au niveau. Je prends ma part.', 'Il faudra vite relever la tête.']);
  const rated = (uh ? lm.players.h : lm.players.a).filter((x) => x.mins >= 45).sort((x, y) => y.r - x.r);
  return {
    paper: PAPER,
    date: fmtDate(g, (lm.day || 0) + 1, { weekday: 'long', day: 'numeric', month: 'long' }),
    kicker: lm.label || '',
    headline,
    chapo,
    body: [p1.join(' '), p2.join(' ')],
    quote: { text: quote + again, who: `${g.manager?.name || 'L\'entraîneur'}, entraîneur de ${U}` },
    tops: rated.slice(0, 3).map((x) => ({ name: x.name, r: x.r })),
    flop: rated.length > 4 ? { name: rated[rated.length - 1].name, r: rated[rated.length - 1].r } : null,
  };
}
