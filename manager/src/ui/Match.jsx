import React, { useEffect, useReducer, useState } from 'react';
import { useGame, Crest, Btn, Card, Title, Seg, Sheet, Icon, Bar, PosTag, Ovr, Empty, Stat } from './kit.jsx';
import { userClub, nextFixture, prepareUserMatch, playRound, table, squadOf, launchSeason, validateLineup, autoLineup, yearLabel } from '../game.js';
import { stepMinute, doSub, teamTalk, refresh, runQuick, createMatch } from '../engine.js';
import { teamLevel } from '../gen.js';
import { ovr, ovrAt, fullName } from '../player.js';
import { STYLES, MENTALITY, PRESSING, LINE, POS_LINE, ROUNDS, DIVISIONS } from '../data.js';
import { Pitch } from './Tactics.jsx';
import { FormDots } from './Home.jsx';

const EV_STYLE = { goal: 'text-pitch font-semibold', red: 'text-red font-semibold', yellow: 'text-amber', inj: 'text-red', sub: 'text-sky', ht: 'text-ink font-semibold', ft: 'text-ink font-semibold', talk: 'text-sky', save: 'text-ink', post: 'text-amber', miss: 'text-muted', info: 'text-muted' };
const EV_ICON = { goal: '⚽', red: '■', yellow: '■', inj: '+', sub: '⇄' };

function EventLine({ e }) {
  const col = e.type === 'yellow' ? 'text-amber' : e.type === 'red' ? 'text-red' : '';
  return (
    <div className={`flex gap-3 py-2 ${e.type === 'goal' ? 'bg-pitch/10 -mx-3 px-3 rounded-lg' : ''}`}>
      <span className="w-9 shrink-0 text-right font-display font-bold tabular-nums text-muted">{e.min}'</span>
      <span className={`w-4 shrink-0 text-center ${col}`}>{e.type === 'goal' ? <span className="inline-block w-2.5 h-2.5 rounded-full bg-pitch" /> : e.type === 'yellow' || e.type === 'red' ? <span className={`inline-block w-2 h-3 rounded-[2px] ${e.type === 'red' ? 'bg-red' : 'bg-amber'}`} /> : e.type === 'sub' ? <Icon name="swap" size={14} className="text-sky inline" /> : e.type === 'inj' ? <Icon name="cross" size={13} className="text-red inline" /> : null}</span>
      <span className={`text-[14px] leading-snug ${EV_STYLE[e.type] || ''}`}>{e.text}</span>
    </div>
  );
}

function Scoreboard({ g, home, away, hg, ag, min, sub }) {
  return (
    <div className="rounded-3xl bg-gradient-to-b from-surface2 to-surface border border-line p-4">
      <div className="flex items-center gap-2">
        <div className="flex-1 flex flex-col items-center min-w-0"><Crest club={g.clubs[home]} size={46} /><div className="text-[13px] font-semibold mt-1 truncate w-full text-center">{g.clubs[home].name}</div></div>
        <div className="text-center px-2">
          <div className="font-display text-[46px] font-bold leading-none tabular-nums score-pop" key={`${hg}-${ag}`}>{hg}<span className="text-muted mx-1.5">–</span>{ag}</div>
          {min != null && <div className="mt-1 inline-block rounded-full bg-pitch/15 text-pitch text-[13px] font-bold px-2.5 py-0.5 tabular-nums">{min}</div>}
          {sub && <div className="text-[13px] text-muted mt-1">{sub}</div>}
        </div>
        <div className="flex-1 flex flex-col items-center min-w-0"><Crest club={g.clubs[away]} size={46} /><div className="text-[13px] font-semibold mt-1 truncate w-full text-center">{g.clubs[away].name}</div></div>
      </div>
    </div>
  );
}

function StatRow({ label, a, b, fmt = (x) => x }) {
  const tot = a + b || 1;
  return (
    <div className="py-1.5">
      <div className="flex justify-between text-[14px]"><span className="font-display font-bold tabular-nums">{fmt(a)}</span><span className="text-muted text-[13px]">{label}</span><span className="font-display font-bold tabular-nums">{fmt(b)}</span></div>
      <div className="flex gap-1 mt-1 h-1.5"><div className="rounded-full bg-pitch" style={{ width: `${(a / tot) * 100}%` }} /><div className="rounded-full bg-sky" style={{ width: `${(b / tot) * 100}%` }} /></div>
    </div>
  );
}

function Report({ lm }) {
  const { g } = useGame();
  const [tab, setTab] = useState('resume');
  const userHome = lm.home === g.user;
  const mine = userHome ? lm.players.h : lm.players.a;
  const goals = lm.events.filter((e) => e.type === 'goal');
  const motm = [...lm.players.h, ...lm.players.a].find((p) => p.id === lm.motm);
  const my = userHome ? lm.hg : lm.ag, op = userHome ? lm.ag : lm.hg;
  return (
    <div>
      <Scoreboard g={g} home={lm.home} away={lm.away} hg={lm.hg} ag={lm.ag} sub={`J${lm.md + 1} · ${my > op ? 'Victoire' : my < op ? 'Défaite' : 'Match nul'}${lm.att ? ` · ${lm.att.toLocaleString('fr-FR')} spectateurs` : ''}`} />
      <div className="mt-3"><Seg small value={tab} onChange={setTab} options={[['resume', 'Résumé'], ['stats', 'Stats'], ['notes', 'Notes']]} /></div>
      {tab === 'resume' && (
        <Card className="mt-3">
          {goals.length ? goals.map((e, i) => (
            <div key={i} className={`flex gap-2 py-1 text-[14px] ${e.side === 'h' ? '' : 'flex-row-reverse text-right'}`}>
              <span className="font-display font-bold text-muted w-8 shrink-0">{e.min}'</span>
              <span className="flex-1">{(e.text.match(/BUT de ([^(!]+)/) || [])[1]?.trim()}</span>
            </div>
          )) : <div className="text-muted text-[14px]">Aucun but.</div>}
          {motm && <div className="mt-3 pt-3 border-t border-line text-[14px]">Homme du match : <b className="text-pitch">{motm.name}</b> ({motm.r.toFixed(1)})</div>}
          <div className="mt-3 pt-2 border-t border-line max-h-[260px] overflow-y-auto">
            {lm.events.filter((e) => ['goal', 'red', 'yellow', 'inj', 'sub', 'save', 'post', 'talk'].includes(e.type)).map((e, i) => <EventLine key={i} e={e} />)}
          </div>
        </Card>
      )}
      {tab === 'stats' && (
        <Card className="mt-3">
          <StatRow label="Possession %" a={lm.stats.poss} b={100 - lm.stats.poss} />
          <StatRow label="Tirs" a={lm.stats.h.shots} b={lm.stats.a.shots} />
          <StatRow label="Tirs cadrés" a={lm.stats.h.sot} b={lm.stats.a.sot} />
          <StatRow label="xG" a={lm.stats.h.xg} b={lm.stats.a.xg} fmt={(x) => x.toFixed(2)} />
          <StatRow label="Fautes" a={lm.stats.h.fouls} b={lm.stats.a.fouls} />
        </Card>
      )}
      {tab === 'notes' && (
        <div className="mt-3 space-y-1.5">
          {[...mine].sort((a, b) => b.r - a.r).map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-xl bg-surface border border-line px-3 py-2">
              <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
              <div className="flex-1 min-w-0 truncate font-semibold text-[14px]">{p.name} {p.g ? <span className="text-pitch text-[12px]">{p.g}B</span> : null} {p.as ? <span className="text-sky text-[12px]">{p.as}PD</span> : null} {p.inj ? <span className="text-red text-[12px]">blessé</span> : null}</div>
              <span className="text-[13px] text-muted">{p.mins}'</span>
              <span className={`font-display font-bold w-10 text-right ${p.r >= 7.5 ? 'text-pitch' : p.r >= 6.5 ? 'text-ink' : 'text-red'}`}>{p.r.toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Calendar() {
  const { g } = useGame();
  const di = userClub(g).div;
  const d = g.divs[di];
  return (
    <div className="rounded-2xl bg-surface border border-line divide-y divide-line">
      {d.fixtures.map((rd, i) => {
        const pair = rd.find(([h, a]) => h === g.user || a === g.user);
        if (!pair) return null;
        const res = (d.results[i] || []).find((r) => r.h === pair[0] && r.a === pair[1]);
        const home = pair[0] === g.user;
        const opp = g.clubs[home ? pair[1] : pair[0]];
        let badge = null;
        if (res) {
          const my = home ? res.hg : res.ag, op = home ? res.ag : res.hg;
          badge = <span className={`w-6 h-6 rounded-md grid place-items-center text-[11px] font-bold ${my > op ? 'bg-pitch text-night' : my < op ? 'bg-red text-white' : 'bg-white/20'}`}>{my > op ? 'V' : my < op ? 'D' : 'N'}</span>;
        }
        return (
          <div key={i} className={`flex items-center gap-3 px-3 py-2 ${i === g.md && g.phase === 'season' ? 'bg-pitch/10' : ''}`}>
            <span className="w-8 text-[13px] text-muted font-display font-bold">J{i + 1}</span>
            <span className="text-[12px] text-muted w-7">{home ? 'DOM' : 'EXT'}</span>
            <Crest club={opp} size={20} />
            <span className="flex-1 truncate text-[14px]">{opp.name}</span>
            {res ? <span className="font-display font-bold tabular-nums">{res.hg}–{res.ag}</span> : null}
            {badge}
          </div>
        );
      })}
    </div>
  );
}

function Live() {
  const { g, act, setLive, live, toast } = useGame();
  const m = live.m;
  const [, force] = useReducer((x) => x + 1, 0);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [panel, setPanel] = useState(null);
  const [subOut, setSubOut] = useState(null);
  const me = m.home.user ? m.home : m.away;
  const opp = m.home.user ? m.away : m.home;

  useEffect(() => {
    if (paused || m.done || m.pendingTalk) return;
    const ms = speed === 1 ? 650 : speed === 2 ? 260 : 70;
    const id = setInterval(() => {
      stepMinute(m);
      force();
      if (m.done || m.pendingTalk) clearInterval(id);
    }, ms);
    return () => clearInterval(id);
  }, [paused, speed, m.done, m.pendingTalk]);

  const finish = () => {
    while (!m.done) { if (m.pendingTalk) teamTalk(m, me, 'calme'); stepMinute(m); }
    force();
  };
  const validate = () => {
    act((d) => playRound(d, m));
    setLive(null);
    const my = me.goals, op = opp.goals;
    toast(my > op ? 'Victoire ! Le vestiaire exulte.' : my < op ? 'Défaite. Il faudra réagir.' : 'Match nul.', my > op ? 'good' : my < op ? 'bad' : undefined);
  };
  const setT = (k, v) => { me.tactic[k] = v; refresh(m); force(); };
  const minLabel = m.done ? 'Terminé' : m.pendingTalk ? 'Mi-temps' : m.min > 90 ? `90+${m.min - 90}'` : m.half === 1 && m.min > 45 ? `45+${m.min - 45}'` : `${m.min}'`;
  const possH = m.ticks ? Math.round((m.possH / m.ticks) * 100) : 50;
  const events = [...m.events].reverse();

  return (
    <div className="fade-in">
      <Scoreboard g={g} home={m.home.cid} away={m.away.cid} hg={m.home.goals} ag={m.away.goals} min={minLabel} />
      <div className="mt-2 rounded-2xl bg-surface border border-line p-3">
        <StatRow label="Possession %" a={possH} b={100 - possH} />
        <StatRow label="Tirs" a={m.home.st.shots} b={m.away.st.shots} fmt={(x) => x} />
        <div className="flex justify-between text-[13px] text-muted mt-1"><span>xG {m.home.st.xg.toFixed(2)}</span><span>{m.home.st.sot} – {m.away.st.sot} cadrés</span><span>xG {m.away.st.xg.toFixed(2)}</span></div>
      </div>

      {!m.done ? (
        <div className="flex gap-2 mt-3">
          <button onClick={() => setPaused(!paused)} className="w-12 h-12 rounded-xl bg-pitch text-night grid place-items-center" aria-label={paused ? 'Reprendre' : 'Pause'}><Icon name={paused ? 'play' : 'pause'} /></button>
          <div className="flex rounded-xl bg-white/5 p-1 gap-1">{[1, 2, 3].map((s) => <button key={s} onClick={() => setSpeed(s)} className={`w-11 rounded-lg text-[13px] font-bold ${speed === s ? 'bg-sky text-night' : 'text-muted'}`}>x{s === 3 ? 8 : s}</button>)}</div>
          <Btn kind="ghost" className="flex-1" onClick={() => { setPaused(true); setPanel('tactic'); }}>Tactique · {me.maxSubs - me.subs} chgt</Btn>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <Btn className="w-full" onClick={validate}>Valider le résultat et continuer</Btn>
        </div>
      )}
      {!m.done && <button className="w-full min-h-[40px] text-[13px] text-muted mt-1" onClick={finish}>Simuler la fin du match</button>}

      <Card className="mt-3">
        <div className="max-h-[42vh] overflow-y-auto -my-1">{events.map((e, i) => <EventLine key={events.length - i} e={e} />)}</div>
      </Card>
      <p className="text-[13px] text-muted mt-2 px-1">Le match en direct n'est sauvegardé qu'une fois le résultat validé.</p>

      {m.pendingTalk && (
        <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center">
          <div className="absolute inset-0 bg-black/70 fade-in" />
          <div className="relative w-full max-w-[480px] mx-auto bg-night border-t border-line rounded-t-3xl p-5 sheet-in">
            <div className="font-display text-2xl font-bold">Causerie de la mi-temps</div>
            <p className="text-muted text-[15px] mt-1">{me.goals > opp.goals ? 'Vous menez.' : me.goals < opp.goals ? 'Vous êtes menés.' : 'Tout est à faire.'} Comment s'adresser au vestiaire ?</p>
            <div className="grid grid-cols-2 gap-2 mt-4">
              {[['encourager', 'Encourager', 'Confiance, sans pression'], ['calme', 'Rester calme', 'Garder la tête froide'], ['exiger', 'Exiger plus', 'Piquer leur orgueil'], ['colere', 'Hausser le ton', 'Quitte ou double']].map(([k, l, d]) => (
                <button key={k} onClick={() => { const r = teamTalk(m, me, k); toast(r.reaction, r.avgD > 0.5 ? 'good' : r.avgD < -2 ? 'bad' : undefined); force(); }} className="rounded-2xl border border-line bg-surface p-3 text-left min-h-[76px]">
                  <div className="font-semibold">{l}</div><div className="text-[13px] text-muted">{d}</div>
                </button>
              ))}
            </div>
            <button className="w-full min-h-[44px] mt-3 text-[14px] text-sky font-semibold" onClick={() => { teamTalk(m, me, 'calme'); setPanel('tactic'); setPaused(true); force(); }}>Ajuster la tactique avant la reprise</button>
          </div>
        </div>
      )}

      <Sheet open={panel === 'tactic'} onClose={() => { setPanel(null); setSubOut(null); setPaused(false); }} title="Ajustements en direct" full>
        <div className="space-y-3">
          {[['Mentalité', 'ment', MENTALITY], ['Pressing', 'press', PRESSING], ['Ligne défensive', 'line', LINE]].map(([l, k, o]) => (
            <div key={k}><div className="text-[13px] text-muted mb-1">{l}</div><Seg small value={me.tactic[k]} onChange={(v) => setT(k, v)} options={Object.entries(o)} /></div>
          ))}
          <div><div className="text-[13px] text-muted mb-1">Style</div><Seg small value={me.tactic.style} onChange={(v) => setT('style', v)} options={Object.entries(STYLES).map(([k, v]) => [k, v.label])} /></div>
        </div>
        <Title>Remplacements ({me.maxSubs - me.subs} restants)</Title>
        <p className="text-[13px] text-muted mb-2">{subOut == null ? 'Choisissez le joueur qui sort.' : 'Choisissez le joueur qui entre.'}</p>
        {subOut == null ? (
          <div className="space-y-1.5">
            {me.xi.map((id, i) => { if (!id) return null; const p = me.live[id]; if (p.red) return null; return (
              <button key={id} disabled={me.subs >= me.maxSubs} onClick={() => setSubOut(i)} className="w-full flex items-center gap-3 rounded-xl bg-surface border border-line px-3 py-2 text-left disabled:opacity-40">
                <PosTag pos={me.slots[i]} line={POS_LINE[me.slots[i]]} />
                <span className="flex-1 truncate font-semibold text-[14px]">{p.name}{p.yel ? <span className="inline-block w-2 h-3 bg-amber rounded-[2px] ml-1.5 align-middle" /> : null}</span>
                <div className="w-16"><Bar value={p.fit} h={5} /></div>
                <span className="text-[13px] font-display font-bold w-8 text-right">{p.rating.toFixed(1)}</span>
              </button>
            ); })}
          </div>
        ) : (
          <div className="space-y-1.5">
            {me.bench.filter((id) => !me.used.has(id) && !me.live[id].inj).map((id) => { const p = me.live[id]; return (
              <button key={id} onClick={() => { doSub(m, me, subOut, id); setSubOut(null); force(); toast(`${p.name} entre en jeu.`); }} className="w-full flex items-center gap-3 rounded-xl bg-surface border border-line px-3 py-2 text-left">
                <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
                <span className="flex-1 truncate font-semibold text-[14px]">{p.name}</span>
                <span className="text-[13px] text-muted">au poste</span><Ovr v={Math.round(ovrAt(p, me.slots[subOut]))} size="sm" />
              </button>
            ); })}
            <button className="w-full min-h-[44px] text-muted text-[14px]" onClick={() => setSubOut(null)}>Annuler</button>
          </div>
        )}
      </Sheet>
    </div>
  );
}

function Scout({ oppId, home }) {
  const { g } = useGame();
  const c = g.clubs[oppId];
  const sq = squadOf(g, oppId);
  const best = [...sq].sort((a, b) => ovr(b) - ovr(a))[0];
  const t = table(g, c.div);
  const row = t.find((r) => r.cid === oppId);
  const myLvl = teamLevel(squadOf(g, g.user));
  const lvl = teamLevel(sq);
  const diff = lvl - myLvl;
  return (
    <Card className="mt-3">
      <div className="flex items-center justify-between"><div className="font-display text-lg font-bold">Rapport de l'observateur</div><span className={`text-[13px] font-semibold ${diff > 2 ? 'text-red' : diff < -2 ? 'text-pitch' : 'text-amber'}`}>{diff > 2 ? 'Favori adverse' : diff < -2 ? 'Vous êtes favoris' : 'Match ouvert'}</span></div>
      <div className="grid grid-cols-3 gap-2 mt-2">
        <Stat label="Niveau" value={Math.round(lvl)} sub={`vous : ${Math.round(myLvl)}`} />
        <Stat label="Classement" value={row && row.p ? `${t.indexOf(row) + 1}e` : '–'} sub={row ? `${row.pts} pts` : ''} />
        <Stat small label="Système" value={c.formation} sub={STYLES[c.style].label} />
      </div>
      <div className="text-[14px] mt-2">Entraîneur : {c.mgr}. Joueur à surveiller : <b>{best ? `${fullName(best)} (${best.pos}, ${ovr(best)})` : '—'}</b>.</div>
      {row && row.form.length > 0 && <div className="flex items-center gap-2 mt-2 text-[13px] text-muted">Forme <FormDots form={row.form} /></div>}
      {c.style === 'contre' && <p className="text-[13px] text-sky mt-2">Équipe de contre : une ligne haute et une mentalité offensive l'avantageraient.</p>}
      {c.style === 'possession' && <p className="text-[13px] text-sky mt-2">Équipe de possession : un pressing haut peut perturber leur milieu.</p>}
    </Card>
  );
}

export function MatchTab() {
  const { g, act, live, setLive, setTab, toast } = useGame();
  const [view, setView] = useState('match');
  useEffect(() => { if (g.phase === 'season' && !live && (!g.tactic.xi.length || g.tactic.xi.filter(Boolean).length < 11)) act((d) => (g.tactic.xi.filter(Boolean).length ? validateLineup(d) : autoLineup(d))); }, []);
  if (live) return <Live />;
  const f = nextFixture(g);
  const uc = userClub(g);
  const players = Object.fromEntries(squadOf(g, g.user).map((p) => [p.id, p]));

  const quick = () => {
    act((d) => { const s = prepareUserMatch(d); const m = runQuick(s.home, s.away); playRound(d, m); });
    toast('Match simulé.', 'good');
  };
  const startLive = () => {
    const s = act((d) => prepareUserMatch(d));
    setLive({ m: createMatch(s.home, s.away, { interactive: true }) });
  };

  const problems = squadOf(g, g.user).filter((p) => g.tactic.xi.includes(p.id) && (p.inj > 0 || p.susp > 0));
  return (
    <div className="fade-in">
      <Seg value={view} onChange={setView} options={[['match', 'Match'], ['cal', 'Calendrier']]} />
      {view === 'cal' ? <div className="mt-3"><Calendar /></div> : (
        <div className="mt-3">
          {g.phase === 'pre' && (
            <Empty title="La saison n'a pas commencé" text="Finalisez votre mercato et votre tactique, puis lancez la saison." action={<Btn onClick={() => { act((d) => launchSeason(d)); toast('La saison est lancée !', 'good'); }}>Lancer la saison</Btn>} />
          )}
          {g.phase === 'season' && f && (
            <>
              <div className="text-[13px] text-muted px-1 mb-2">Journée {g.md + 1}/{ROUNDS} · {DIVISIONS[uc.div].name} · {f.home_ ? 'À domicile' : 'À l\'extérieur'}</div>
              <Scoreboard g={g} home={f.home} away={f.away} hg="" ag="" sub="Avant-match" />
              <Scout oppId={f.home_ ? f.away : f.home} home={f.home_} />
              <Title right={<button className="text-sky text-[14px] font-semibold min-h-[40px]" onClick={() => setTab('tactic')}>Modifier</button>}>Votre onze · {g.tactic.formation}</Title>
              <Pitch t={g.tactic} players={players} small />
              {problems.length > 0 && <div className="mt-2 rounded-xl bg-amber/10 border border-amber/30 px-3 py-2 text-[14px] text-amber">{problems.map(fullName).join(', ')} indisponible{problems.length > 1 ? 's' : ''} : remplacement automatique au coup d'envoi.</div>}
              <div className="grid grid-cols-2 gap-2 mt-4">
                <button onClick={quick} className="rounded-2xl border border-line bg-surface p-4 text-left min-h-[96px] active:scale-[.98] transition">
                  <Icon name="bolt" className="text-amber" /><div className="font-display text-lg font-bold mt-1">Simulation rapide</div><div className="text-[13px] text-muted">Score et faits marquants instantanés</div>
                </button>
                <button onClick={startLive} className="rounded-2xl border border-pitch/50 bg-pitch/10 p-4 text-left min-h-[96px] active:scale-[.98] transition">
                  <Icon name="play" className="text-pitch" /><div className="font-display text-lg font-bold mt-1">Match en direct</div><div className="text-[13px] text-muted">Minute par minute, coaching en temps réel</div>
                </button>
              </div>
            </>
          )}
          {g.lastMatch && <><Title>Dernier match</Title><Report lm={g.lastMatch} /></>}
        </div>
      )}
    </div>
  );
}
