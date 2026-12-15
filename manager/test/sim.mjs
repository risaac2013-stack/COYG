// Simulation headless : plusieurs saisons en mode démo + contrôles de cohérence.
// Usage : node test/sim.mjs [saisons] [club]
import { newWorld } from '../src/gen.js';
import { startCareer, simWeek, userClub, wageBill, table, squadOf, simClubs } from '../src/game.js';
import { LEAGUES, SIM_LEAGUES } from '../src/clubs.js';
import { money } from '../src/util.js';
import { compact } from '../src/save.js';

const SEASONS = +(process.argv[2] || 3);
const wanted = process.argv[3] || 'Sunderland';
const w = newWorld({});
const uid = Object.values(w.clubs).find((c) => c.name === wanted)?.id;
const g = startCareer(w, { userClubId: uid, managerName: 'Test' });
g.demoKeepJob = process.argv.includes('--keep');
const uc0 = userClub(g);
console.log(`${uc0.name} | masse ${money(wageBill(g, g.user))}/sem, plafond ${money(uc0.wCap)}, budget ${money(uc0.tBudget)}, sponsor ${money(uc0.sponsor)}, tréso ${money(uc0.balance)}`);
let goals = 0, matches = 0, homeW = 0, draws = 0;
const t0 = Date.now();
let guard = 0;
while (g.season <= SEASONS && guard++ < 4000) {
  simWeek(g);
  if (g.phase === 'end') {
    for (const lg of SIM_LEAGUES) for (const rd of g.leagues[lg].results) for (const r of rd || []) { goals += r.hg + r.ag; matches++; if (r.hg > r.ag) homeW++; if (r.hg === r.ag) draws++; }
    const s = g.summary; const uc = userClub(g);
    console.log(`\n${s.label} | ${uc.name} (${LEAGUES[s.lg].short}) ${s.pos}e/${s.n} ${s.pts} pts | obj ${s.obj} | conf ${Math.round(s.conf)} | FFP ${money(s.ffp.result)} (lim ${money(s.ffp.limit)}) | tréso ${money(uc.balance)} | masse ${money(wageBill(g, g.user))}/${money(uc.wCap)} | eff ${squadOf(g, g.user).length}${s.sacked ? ' | LIMOGÉ' : ''}${s.promoted ? ' | MONTÉE' : ''}${s.relegated ? ' | DESCENTE' : ''}`);
    for (const lg of SIM_LEAGUES) {
      const t = table(g, lg);
      const up = s.moves.filter((m) => m.to === lg && m.why === 'up').map((m) => g.clubs[m.cid].short).join(',');
      console.log(`   ${LEAGUES[lg].short.padEnd(4)} ${g.clubs[t[0].cid].name.padEnd(22)} ${t[0].pts} pts | 2e ${t[1].pts} | dernier ${g.clubs[t.at(-1).cid].short} ${t.at(-1).pts} | montent: ${up}`);
    }
    console.log('   Coupes : ' + s.cups.map((c) => `${c.short} ${c.winner ? g.clubs[c.winner].short : '??'}`).join(' | ') + ' || vous : ' + s.runs.map((r) => `${r.short} ${r.result}`).join(', ') + (s.ucl ? ' | qualifié LdC' : ''));
    const cm = Object.values(g.comps).reduce((n, c) => n + c.rounds.filter((r) => r.played).length, 0), ct = Object.values(g.comps).reduce((n, c) => n + c.rounds.length, 0);
    console.log(`   Tours joués ${cm}/${ct} | jour ${g.day} | forme moy. effectif ${Math.round(squadOf(g, g.user).reduce((a, p) => a + p.fit, 0) / squadOf(g, g.user).length)}`);
  }
}
const players = Object.values(g.players);
const bad = players.filter((p) => Object.values(p.a).some((v) => !Number.isFinite(v)));
console.log(`\n${matches} matchs, ${(goals / matches).toFixed(2)} buts/match, victoires dom ${(100 * homeW / matches).toFixed(0)}%, nuls ${(100 * draws / matches).toFixed(0)}%`);
const raw = JSON.stringify(g).length, small = JSON.stringify(compact(g)).length;
console.log('Joueurs', players.length, '| NaN', bad.length, '|', Date.now() - t0, 'ms | save', (raw / 1024).toFixed(0), 'ko →', (small / 1024).toFixed(0), 'ko compacté');
const sizes = simClubs(g).map((c) => squadOf(g, c.id).length);
console.log('Effectifs min/max', Math.min(...sizes), Math.max(...sizes), '| libres', players.filter((p) => !p.club).length);
for (const lg of SIM_LEAGUES) if (g.leagues[lg].clubs.length !== { ENG1: 20, ENG2: 24, FRA1: 18, FRA2: 18, ESP1: 20, ITA1: 20, GER1: 18 }[lg]) console.log('TAILLE ANORMALE', lg, g.leagues[lg].clubs.length);
