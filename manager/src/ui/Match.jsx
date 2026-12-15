import React, { useEffect, useReducer, useState } from 'react';
import { useGame, Crest, Btn, Card, Title, Seg, Sheet, Icon, Bar, PosTag, Ovr, Empty, Stat, Spark, Echo } from './kit.jsx';
import { userClub, nextFixture, prepareUserMatch, playRound, table, squadOf, launchSeason, validateLineup, autoLineup, leagueOf } from '../game.js';
import { stepMinute, doSub, teamTalk, refresh, runQuick, createMatch } from '../engine.js';
import { teamLevel } from '../gen.js';
import { ovr, ovrAt, fullName } from '../player.js';
import { STYLES, MENTALITY, PRESSING, LINE, POS_LINE } from '../data.js';
import { Pitch } from './Tactics.jsx';
import { FormDots } from './Home.jsx';

const EV_STYLE = { goal: 'font-extrabold', red: 'font-extrabold', ht: 'font-extrabold', ft: 'font-extrabold', miss: 'text-cream/60', info: 'text-cream/60', save: 'text-cream/85', post: 'text-cream/85' };

function EventLine({ e }) {
  const mark = e.type === 'goal' ? <Spark size={16} />
    : e.type === 'yellow' || e.type === 'red' ? <span className={`inline-block w-2.5 h-3.5 rounded-[3px] ${e.type === 'red' ? 'bg-red' : 'bg-yellow'}`} />
    : e.type === 'sub' ? <Icon name="swap" size={14} className="text-cream/70" />
    : e.type === 'inj' ? <span className="inline-grid place-items-center w-4 h-4 rounded-full bg-red"><Icon name="cross" size={9} className="text-cream" /></span> : null;
  return (
    <div className={`flex gap-3 py-2 items-start ${e.type === 'goal' ? 'bg-cream text-navy -mx-3 px-3 rounded-[14px] my-0.5' : ''}`}>
      <span className={`w-9 shrink-0 text-right font-display text-[15px] tabular-nums ${e.type === 'goal' ? 'text-navy/60' : 'text-muted'}`}>{e.min}'</span>
      <span className="w-4 shrink-0 grid place-items-center pt-0.5">{mark}</span>
      <span className={`text-[14px] leading-snug ${EV_STYLE[e.type] || ''}`}>{e.text}</span>
    </div>
  );
}

function Scoreboard({ g, home, away, hg, ag, min, sub }) {
  const mine = home === g.user || away === g.user;
  return (
    <div className="relative rounded-board bg-tile p-4 pb-5 overflow-hidden">
      <div className="flex items-center gap-2 relative">
        <div className="flex-1 flex flex-col items-center min-w-0"><Crest club={g.clubs[home]} size={52} /><div className="text-[13px] font-extrabold mt-2 truncate w-full text-center">{g.clubs[home].name}</div></div>
        <div className="text-center px-1">
          <div className="font-display text-[60px] leading-none tabular-nums score-pop" key={`${hg}-${ag}`}>{hg === '' ? <span className="text-cream/60 text-[38px]">VS</span> : <>{hg}<span className="text-cream/40 mx-2">–</span>{ag}</>}</div>
          {min != null && <div className="mt-2 inline-block rounded-full bg-yellow text-navy text-[13px] font-extrabold px-3 py-0.5 tabular-nums">{min}</div>}
          {sub && <div className="text-[12px] text-cream/75 mt-2 font-semibold">{sub}</div>}
        </div>
        <div className="flex-1 flex flex-col items-center min-w-0"><Crest club={g.clubs[away]} size={52} /><div className="text-[13px] font-extrabold mt-2 truncate w-full text-center">{g.clubs[away].name}</div></div>
      </div>
      {!mine && null}
    </div>
  );
}

function StatRow({ label, a, b, fmt = (x) => x }) {
  const tot = a + b || 1;
  return (
    <div className="py-1.5">
      <div className="flex justify-between items-baseline"><span className="font-display text-[18px] tabular-nums">{fmt(a)}</span><span className="eyebrow text-muted">{label}</span><span className="font-display text-[18px] tabular-nums">{fmt(b)}</span></div>
      <div className="flex gap-1 mt-1 h-1.5"><div className="rounded-full bg-yellow" style={{ width: `${(a / tot) * 100}%` }} /><div className="rounded-full bg-cream/40" style={{ width: `${(b / tot) * 100}%` }} /></div>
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
      <Scoreboard g={g} home={lm.home} away={lm.away} hg={lm.hg} ag={lm.ag} sub={`J${lm.md + 1} · ${my > op ? 'Victoire' : my < op ? 'Défaite' : 'Nul'}${lm.att ? ` · ${lm.att.toLocaleString('fr-FR')} spectateurs` : ''}`} />
      <div className="mt-3"><Seg small value={tab} onChange={setTab} options={[['resume', 'Le match'], ['stats', 'Chiffres'], ['notes', 'Notes']]} /></div>
      {tab === 'resume' && (
        <Card className="mt-3">
          {goals.length ? goals.map((e, i) => (
            <div key={i} className={`flex gap-2 py-1 text-[14px] font-bold ${e.side === 'h' ? '' : 'flex-row-reverse text-right'}`}>
              <span className="font-display text-muted w-8 shrink-0">{e.min}'</span>
              <span className="flex-1">{(e.text.match(/BUT de (.+?)(?: \(passe| !|$)/) || [])[1]}</span>
            </div>
          )) : <div className="text-muted text-[14px] font-semibold">Pas de but.</div>}
          {motm && <div className="mt-3 pt-3 border-t border-line text-[14px] flex items-center gap-2"><Spark size={16} /><span>Homme du match : <b className="text-yellow">{motm.name}</b>, {motm.r.toFixed(1)}</span></div>}
          <div className="mt-3 pt-2 border-t border-line max-h-[260px] overflow-y-auto">
            {lm.events.filter((e) => ['goal', 'red', 'yellow', 'inj', 'sub', 'save', 'post', 'talk'].includes(e.type)).map((e, i) => <EventLine key={i} e={e} />)}
          </div>
        </Card>
      )}
      {tab === 'stats' && (
        <Card className="mt-3">
          <StatRow label="Possession" a={lm.stats.poss} b={100 - lm.stats.poss} fmt={(x) => `${x}%`} />
          <StatRow label="Tirs" a={lm.stats.h.shots} b={lm.stats.a.shots} />
          <StatRow label="Cadrés" a={lm.stats.h.sot} b={lm.stats.a.sot} />
          <StatRow label="xG" a={lm.stats.h.xg} b={lm.stats.a.xg} fmt={(x) => x.toFixed(2)} />
          <StatRow label="Fautes" a={lm.stats.h.fouls} b={lm.stats.a.fouls} />
        </Card>
      )}
      {tab === 'notes' && (
        <div className="mt-3 space-y-1.5">
          {[...mine].sort((a, b) => b.r - a.r).map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-[16px] bg-surface px-3 py-2">
              <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
              <div className="flex-1 min-w-0 truncate font-bold text-[14px]">{p.name} {p.g ? <span className="text-yellow text-[12px] font-extrabold">{p.g} but{p.g > 1 ? 's' : ''}</span> : null} {p.as ? <span className="text-cream/70 text-[12px]">{p.as} passe{p.as > 1 ? 's' : ''}</span> : null} {p.inj ? <span className="bg-red rounded-full px-1.5 text-[11px]">blessé</span> : null}</div>
              <span className="text-[12px] text-muted font-semibold">{p.mins}'</span>
              <span className={`font-display text-[17px] w-10 text-center rounded-full ${p.r >= 7.5 ? 'bg-yellow text-navy' : p.r >= 6.5 ? '' : 'bg-red'}`}>{p.r.toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Calendar() {
  const { g } = useGame();
  const d = g.leagues[userClub(g).lg];
  if (!d.fixtures) return null;
  return (
    <div className="rounded-tile bg-surface p-1.5">
      {d.fixtures.map((rd, i) => {
        const pair = rd.find(([h, a]) => h === g.user || a === g.user);
        if (!pair) return null;
        const res = (d.results[i] || []).find((r) => r.h === pair[0] && r.a === pair[1]);
        const home = pair[0] === g.user;
        const opp = g.clubs[home ? pair[1] : pair[0]];
        let badge = null;
        if (res) {
          const my = home ? res.hg : res.ag, op = home ? res.ag : res.hg;
          badge = <span className={`w-6 h-6 rounded-full grid place-items-center text-[11px] font-extrabold ${my > op ? 'bg-yellow text-navy' : my < op ? 'bg-red text-cream' : 'bg-cream/25'}`}>{my > op ? 'V' : my < op ? 'D' : 'N'}</span>;
        }
        return (
          <div key={i} className={`flex items-center gap-3 px-2.5 py-2 rounded-[14px] ${i === d.played && g.phase === 'season' ? 'bg-cream text-navy' : ''}`}>
            <span className="w-9 text-[15px] opacity-60 font-display">J{i + 1}</span>
            <span className="text-[11px] opacity-60 w-7 font-extrabold">{home ? 'DOM' : 'EXT'}</span>
            <Crest club={opp} size={22} />
            <span className="flex-1 truncate text-[14px] font-semibold">{opp.name}</span>
            {res ? <span className="font-display text-[16px] tabular-nums">{res.hg}–{res.ag}</span> : null}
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
    toast(my > op ? 'Victoire. Ça chante dans le vestiaire.' : my < op ? 'Défaite. Il va falloir réagir.' : 'Match nul.', my > op ? 'good' : my < op ? 'bad' : undefined);
  };
  const setT = (k, v) => { me.tactic[k] = v; refresh(m); force(); };
  const minLabel = m.done ? 'Terminé' : m.pendingTalk ? 'Mi-temps' : m.min > 90 ? `90+${m.min - 90}'` : m.half === 1 && m.min > 45 ? `45+${m.min - 45}'` : `${m.min}'`;
  const possH = m.ticks ? Math.round((m.possH / m.ticks) * 100) : 50;
  const events = [...m.events].reverse();

  return (
    <div className="fade-in">
      <Scoreboard g={g} home={m.home.cid} away={m.away.cid} hg={m.home.goals} ag={m.away.goals} min={minLabel} />
      <div className="mt-2 rounded-tile bg-surface px-4 py-3">
        <StatRow label="Possession" a={possH} b={100 - possH} fmt={(x) => `${x}%`} />
        <StatRow label="Tirs" a={m.home.st.shots} b={m.away.st.shots} />
        <div className="flex justify-between text-[12px] text-muted mt-1 font-semibold"><span>xG {m.home.st.xg.toFixed(2)}</span><span>{m.home.st.sot} – {m.away.st.sot} cadrés</span><span>xG {m.away.st.xg.toFixed(2)}</span></div>
      </div>

      {!m.done ? (
        <div className="flex gap-2 mt-3">
          <button onClick={() => setPaused(!paused)} className="w-12 h-12 rounded-full bg-yellow text-navy grid place-items-center shrink-0" aria-label={paused ? 'Reprendre' : 'Pause'}><Icon name={paused ? 'play' : 'pause'} /></button>
          <div className="flex rounded-full bg-deep p-1 gap-1 shrink-0">{[1, 2, 3].map((s) => <button key={s} onClick={() => setSpeed(s)} className={`w-10 rounded-full text-[13px] font-extrabold ${speed === s ? 'bg-cream text-navy' : 'text-muted'}`}>x{s === 3 ? 8 : s}</button>)}</div>
          <Btn kind="ghost" className="flex-1 !px-3" onClick={() => { setPaused(true); setPanel('tactic'); }}>Coaching · {me.maxSubs - me.subs}</Btn>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <Btn className="w-full" onClick={validate}>Valider le score et continuer</Btn>
        </div>
      )}
      {!m.done && <button className="w-full min-h-[40px] text-[13px] text-muted mt-1 font-semibold" onClick={finish}>Aller directement au coup de sifflet</button>}

      <Card className="mt-2">
        <div className="max-h-[42vh] overflow-y-auto -my-1">{events.map((e, i) => <EventLine key={events.length - i} e={e} />)}</div>
      </Card>
      <p className="text-[12px] text-muted mt-2 px-1 font-semibold">Rien n'est sauvegardé tant que le score n'est pas validé.</p>

      {m.pendingTalk && (
        <div className="fixed inset-0 z-50 grid place-items-end sm:place-items-center">
          <div className="absolute inset-0 bg-deep/80 fade-in" />
          <div className="relative w-full max-w-[480px] mx-auto bg-cream text-navy rounded-t-board p-5 pb-6 sheet-in overflow-hidden on-light">
            <Echo className="text-[110px] -right-3 -top-4">45'</Echo>
            <div className="relative">
              <div className="eyebrow text-navy/60">Mi-temps · {me.goals}–{opp.goals}</div>
              <div className="font-display text-[34px] leading-none mt-1.5">Vous dites quoi ?</div>
              <p className="text-navy/70 text-[15px] mt-2 font-semibold">{me.goals > opp.goals ? 'Vous menez. Il reste 45 minutes.' : me.goals < opp.goals ? 'Vous êtes menés. Ils vous regardent.' : 'Tout reste à faire.'}</p>
              <div className="grid grid-cols-2 gap-2 mt-4">
                {[['encourager', 'Encourager', 'Confiance, pas de pression'], ['calme', 'Rester calme', 'On garde la tête froide'], ['exiger', 'Exiger plus', 'Piquer leur orgueil'], ['colere', 'Hausser le ton', 'Ça passe ou ça casse']].map(([k, l, d]) => (
                  <button key={k} onClick={() => { const r = teamTalk(m, me, k); toast(r.reaction, r.avgD > 0.5 ? 'good' : r.avgD < -2 ? 'bad' : undefined); force(); }} className={`rounded-[20px] p-3.5 text-left min-h-[80px] ${k === 'colere' ? 'bg-red text-cream' : 'bg-navy text-cream'}`}>
                    <div className="font-display text-[19px] leading-none">{l}</div><div className="text-[12px] opacity-75 mt-1.5 font-semibold">{d}</div>
                  </button>
                ))}
              </div>
              <button className="w-full min-h-[44px] mt-3 text-[14px] font-extrabold underline underline-offset-4" onClick={() => { teamTalk(m, me, 'calme'); setPanel('tactic'); setPaused(true); force(); }}>Retoucher la tactique avant la reprise</button>
            </div>
          </div>
        </div>
      )}

      <Sheet open={panel === 'tactic'} onClose={() => { setPanel(null); setSubOut(null); setPaused(false); }} title="Coaching" full>
        <div className="space-y-3">
          {[['Mentalité', 'ment', MENTALITY], ['Pressing', 'press', PRESSING], ['Ligne défensive', 'line', LINE]].map(([l, k, o]) => (
            <div key={k}><div className="eyebrow text-muted mb-1.5">{l}</div><Seg small value={me.tactic[k]} onChange={(v) => setT(k, v)} options={Object.entries(o)} /></div>
          ))}
          <div><div className="eyebrow text-muted mb-1.5">Style</div><Seg small value={me.tactic.style} onChange={(v) => setT('style', v)} options={Object.entries(STYLES).map(([k, v]) => [k, v.label])} /></div>
        </div>
        <Title>Changements · {me.maxSubs - me.subs} restants</Title>
        <p className="text-[13px] text-muted mb-2 font-semibold">{subOut == null ? 'Qui sort ?' : 'Qui entre ?'}</p>
        {subOut == null ? (
          <div className="space-y-1.5">
            {me.xi.map((id, i) => { if (!id) return null; const p = me.live[id]; if (p.red) return null; return (
              <button key={id} disabled={me.subs >= me.maxSubs} onClick={() => setSubOut(i)} className="w-full flex items-center gap-3 rounded-[16px] bg-surface px-3 py-2.5 text-left disabled:opacity-40">
                <PosTag pos={me.slots[i]} line={POS_LINE[me.slots[i]]} />
                <span className="flex-1 truncate font-bold text-[14px]">{p.name}{p.yel ? <span className="inline-block w-2 h-3 bg-yellow rounded-[2px] ml-1.5 align-middle" /> : null}</span>
                <div className="w-16"><Bar value={p.fit} h={5} /></div>
                <span className="text-[16px] font-display w-8 text-right">{p.rating.toFixed(1)}</span>
              </button>
            ); })}
          </div>
        ) : (
          <div className="space-y-1.5">
            {me.bench.filter((id) => !me.used.has(id) && !me.live[id].inj).map((id) => { const p = me.live[id]; return (
              <button key={id} onClick={() => { doSub(m, me, subOut, id); setSubOut(null); force(); toast(`${p.name} entre.`); }} className="w-full flex items-center gap-3 rounded-[16px] bg-surface px-3 py-2.5 text-left">
                <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
                <span className="flex-1 truncate font-bold text-[14px]">{p.name}</span>
                <span className="text-[12px] text-muted font-semibold">à ce poste</span><Ovr v={Math.round(ovrAt(p, me.slots[subOut]))} size="sm" />
              </button>
            ); })}
            <button className="w-full min-h-[44px] text-muted text-[14px] font-semibold" onClick={() => setSubOut(null)}>Annuler</button>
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
  const t = table(g, c.lg);
  const row = t.find((r) => r.cid === oppId);
  const myLvl = teamLevel(squadOf(g, g.user));
  const lvl = teamLevel(sq);
  const diff = lvl - myLvl;
  return (
    <Card tone="cream" className="mt-2">
      <div className="flex items-center justify-between gap-3"><div className="font-display text-[22px] leading-none">Le mot du recruteur</div><span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-extrabold ${diff > 2 ? 'bg-red text-cream' : diff < -2 ? 'bg-navy text-cream' : 'bg-yellow text-navy'}`}>{diff > 2 ? 'Ils sont favoris' : diff < -2 ? 'Vous êtes favoris' : 'Match ouvert'}</span></div>
      <div className="grid grid-cols-3 gap-3 mt-4">
        <div><div className="eyebrow text-navy/55">Niveau</div><div className="font-display text-[26px] leading-none mt-1">{Math.round(lvl)}</div><div className="text-[11px] text-navy/60 font-bold mt-1">vous : {Math.round(myLvl)}</div></div>
        <div><div className="eyebrow text-navy/55">Classement</div><div className="font-display text-[26px] leading-none mt-1">{row && row.p ? `${t.indexOf(row) + 1}e` : '–'}</div><div className="text-[11px] text-navy/60 font-bold mt-1">{row ? `${row.pts} pts` : ''}</div></div>
        <div><div className="eyebrow text-navy/55">Système</div><div className="font-display text-[22px] leading-none mt-1">{c.formation}</div><div className="text-[11px] text-navy/60 font-bold mt-1">{STYLES[c.style].label}</div></div>
      </div>
      <p className="text-[14px] mt-4 leading-snug font-semibold">{c.mgr} sur le banc. Celui à surveiller : <b>{best ? `${fullName(best)} (${best.pos}, ${ovr(best)})` : '—'}</b>.</p>
      {row && row.form.length > 0 && <div className="flex items-center gap-2 mt-2 text-[13px] text-navy/65 font-bold">Leur forme <span className="[&_span]:!text-[10px]"><FormDots form={row.form} /></span></div>}
      {c.style === 'contre' && <p className="text-[13px] mt-3 font-semibold text-navy/75">Ils jouent en contre. Montez la ligne et attaquez, ils aiment moins ça.</p>}
      {c.style === 'possession' && <p className="text-[13px] mt-3 font-semibold text-navy/75">Ils aiment avoir le ballon. Un pressing haut peut dérégler leur milieu.</p>}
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
    toast('Match joué.', 'good');
  };
  const startLive = () => {
    const s = act((d) => prepareUserMatch(d));
    setLive({ m: createMatch(s.home, s.away, { interactive: true }) });
  };

  const problems = squadOf(g, g.user).filter((p) => g.tactic.xi.includes(p.id) && (p.inj > 0 || p.susp > 0));
  return (
    <div className="fade-in">
      <Seg value={view} onChange={setView} options={[['match', 'Prochain match'], ['cal', 'Calendrier']]} />
      {view === 'cal' ? <div className="mt-3"><Calendar /></div> : (
        <div className="mt-3">
          {g.phase === 'pre' && (
            <Empty title="Pas encore de match" text="Bouclez le mercato et la tactique, puis lancez la saison." action={<Btn onClick={() => { act((d) => launchSeason(d)); toast('Saison lancée', 'good'); }}>Lancer la saison</Btn>} />
          )}
          {g.phase === 'season' && f && (
            <>
              <div className="eyebrow text-muted px-1 mb-2">Journée {g.md + 1} sur {g.weeks} · {leagueOf(g, uc.id).name} · {f.home_ ? 'à domicile' : 'à l\'extérieur'}</div>
              <Scoreboard g={g} home={f.home} away={f.away} hg="" ag="" sub="Avant-match" />
              <Scout oppId={f.home_ ? f.away : f.home} home={f.home_} />
              <Title right={<button className="text-yellow text-[14px] font-bold min-h-[40px]" onClick={() => setTab('tactic')}>Modifier</button>}>Votre onze · {g.tactic.formation}</Title>
              <Pitch t={g.tactic} players={players} small />
              {problems.length > 0 && <div className="mt-2 rounded-[16px] bg-cream text-navy px-3.5 py-2.5 text-[14px] font-bold">{problems.map(fullName).join(', ')} {problems.length > 1 ? 'ne peuvent pas jouer' : 'ne peut pas jouer'}. Le staff le{problems.length > 1 ? 's' : ''} remplacera au coup d'envoi.</div>}
              <div className="grid grid-cols-2 gap-2 mt-4">
                <button onClick={quick} className="rounded-tile bg-surface p-4 text-left min-h-[110px] active:scale-[.98] transition">
                  <Icon name="bolt" className="text-yellow" /><div className="font-display text-[22px] leading-none mt-2">Score direct</div><div className="text-[12px] text-muted mt-1.5 font-semibold">Le résultat et les temps forts, tout de suite</div>
                </button>
                <button onClick={startLive} className="rounded-tile bg-yellow text-navy p-4 text-left min-h-[110px] active:scale-[.98] transition">
                  <Icon name="play" /><div className="font-display text-[22px] leading-none mt-2">En direct</div><div className="text-[12px] text-navy/70 mt-1.5 font-semibold">Minute par minute, vous coachez</div>
                </button>
              </div>
            </>
          )}
          {g.lastMatch && <><Title>Le dernier match</Title><Report lm={g.lastMatch} /></>}
        </div>
      )}
    </div>
  );
}
