// Simulation headless : plusieurs saisons en mode démo + contrôles de cohérence.
import { newWorld } from '../src/gen.js';
import { startCareer, simWeek, userClub, wageBill, table, squadOf, ffpResult } from '../src/game.js';
import { money } from '../src/util.js';
import { ROUNDS } from '../src/data.js';

const SEASONS = +(process.argv[2] || 4);
const w = newWorld({});
const div2 = w.divs[2].clubs;
const g = startCareer(w, { userClubId: div2[5], managerName: 'Test' });
let goals = 0, matches = 0, homeW = 0, draws = 0, upsets = 0;
const t0 = Date.now();
let guard = 0;
while (g.season <= SEASONS && guard++ < 2000) {
  const before = g.phase;
  const md = g.md;
  simWeek(g);
  if (before === 'season') {
    for (const d of g.divs) for (const r of d.results[md] || []) { goals += r.hg + r.ag; matches++; if (r.hg > r.ag) homeW++; if (r.hg === r.ag) draws++; }
  }
  if (g.phase === 'end') {
    const s = g.summary; const uc = userClub(g);
    console.log(`Saison ${s.label} | ${uc.name} D${s.div + 1} : ${s.pos}e (${s.pts} pts) | conf ${Math.round(s.conf)} | FFP ${money(s.ffp.result)} (lim ${money(s.ffp.limit)}) | tréso ${money(uc.balance)} | masse ${money(wageBill(g, g.user))}/${money(uc.wCap)} | effectif ${squadOf(g, g.user).length}${s.sacked ? ' | LIMOGÉ' : ''}`);
    const t = table(g, 0); console.log('   L1 champion', g.clubs[t[0].cid].name, t[0].pts, 'pts / dernier', t[11].pts, 'pts');
  }
}
const players = Object.values(g.players);
const bad = players.filter((p) => Object.values(p.a).some((v) => !Number.isFinite(v)));
console.log(`\n${matches} matchs, ${(goals / matches).toFixed(2)} buts/match, victoires dom ${(100 * homeW / matches).toFixed(0)}%, nuls ${(100 * draws / matches).toFixed(0)}%`);
console.log('Joueurs', players.length, 'NaN attrs', bad.length, 'temps', Date.now() - t0, 'ms', 'taille save', (JSON.stringify(g).length / 1024).toFixed(0), 'ko');
const sizes = Object.keys(g.clubs).map((c) => squadOf(g, c).length);
console.log('Effectifs min/max', Math.min(...sizes), Math.max(...sizes));
