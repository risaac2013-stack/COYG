import React, { useEffect, useReducer, useRef, useState } from 'react';
import { useGame, Crest, Btn, Seg, Icon, Bar, PosTag, Ovr, Empty, Spark, Panel, Panes } from './kit.jsx';
import { userClub, prepareUserMatch, playToday, table, squadOf, validateLineup, autoLineup, moment } from '../game.js';
import { pressReport } from '../press.js';
import { play } from '../sfx.js';
import { SoundToggle } from './Moments.jsx';

// Joue le match du jour et met en file le pop-up du résultat (avant un éventuel trophée gagné dans la foulée)
function playAndReport(d, m, live) {
  const n = d.pops?.length || 0;
  playToday(d, m);
  const lm = d.lastMatch;
  if (lm) moment(d, { kind: 'result', lm, press: pressReport(d, lm), live }, n);
  return lm;
}
import { stepMinute, doSub, teamTalk, refresh, runQuick, createMatch } from '../engine.js';
import { teamLevel } from '../gen.js';
import { ovr, ovrAt, fullName } from '../player.js';
import { STYLES, MENTALITY, PRESSING, LINE, POS_LINE } from '../data.js';
import { LEAGUES } from '../clubs.js';
import { todayMatch, userFixtures, fmtDate, dayOf, MID, uclTable } from '../comps.js';
import { Pitch } from './Tactics.jsx';
import { FormDots, TableView } from './Home.jsx';

const EV_STYLE = { goal: 'font-extrabold', red: 'font-extrabold', ht: 'font-extrabold', ft: 'font-extrabold', miss: 'text-cream/60', info: 'text-cream/60', save: 'text-cream/85', post: 'text-cream/85' };

function EventLine({ e }) {
  const mark = e.type === 'goal' ? <Spark size={13} />
    : e.type === 'yellow' || e.type === 'red' ? <span className={`inline-block w-2 h-3 rounded-[2px] ${e.type === 'red' ? 'bg-red' : 'bg-yellow'}`} />
    : e.type === 'sub' ? <Icon name="swap" size={12} className="text-cream/70" />
    : e.type === 'inj' ? <span className="inline-grid place-items-center w-3.5 h-3.5 rounded-full bg-red"><Icon name="cross" size={8} className="text-cream" /></span> : null;
  return (
    <div className={`flex gap-2 py-1 items-start ${e.type === 'goal' ? 'bg-cream text-navy -mx-1 px-1 rounded-[6px]' : ''}`}>
      <span className={`w-8 shrink-0 text-right font-display text-[13px] tabular-nums ${e.type === 'goal' ? 'text-navy/60' : 'text-muted'}`}>{e.min}'</span>
      <span className="w-3.5 shrink-0 grid place-items-center pt-0.5">{mark}</span>
      <span className={`text-[13px] leading-snug ${EV_STYLE[e.type] || ''}`}>{e.text}</span>
    </div>
  );
}

function Scoreboard({ g, home, away, hg, ag, min, sub }) {
  return (
    <div className="rounded-[10px] bg-tile px-3 py-2.5">
      <div className="flex items-center gap-2">
        <div className="flex-1 flex flex-col items-center gap-1 min-w-0"><Crest club={g.clubs[home]} size={30} /><span className="text-[12px] font-extrabold truncate w-full text-center">{g.clubs[home].name}</span></div>
        <div className="text-center shrink-0 px-1">
          <div className="font-display text-[34px] leading-none tabular-nums score-pop" key={`${hg}-${ag}`}>{hg === '' ? <span className="text-cream/60 text-[22px]">VS</span> : <>{hg}<span className="text-cream/40 mx-1.5">–</span>{ag}</>}</div>
        </div>
        <div className="flex-1 flex flex-col items-center gap-1 min-w-0"><Crest club={g.clubs[away]} size={30} /><span className="text-[12px] font-extrabold truncate w-full text-center">{g.clubs[away].name}</span></div>
      </div>
      {(min != null || sub) && (
        <div className="flex items-center justify-center gap-2 mt-1.5 text-[11px] font-bold text-cream/75">
          {min != null && <span className="rounded-full bg-yellow text-navy px-2 py-px tabular-nums font-extrabold">{min}</span>}
          {sub && <span className="truncate">{sub}</span>}
        </div>
      )}
    </div>
  );
}

function StatRow({ label, a, b, fmt = (x) => x }) {
  const tot = a + b || 1;
  return (
    <div className="py-1">
      <div className="flex justify-between items-baseline text-[13px]"><span className="font-extrabold tabular-nums">{fmt(a)}</span><span className="text-[11px] text-muted font-bold">{label}</span><span className="font-extrabold tabular-nums">{fmt(b)}</span></div>
      <div className="flex gap-0.5 mt-0.5 h-1"><div className="rounded-full bg-yellow" style={{ width: `${(a / tot) * 100}%` }} /><div className="rounded-full bg-cream/40" style={{ width: `${(b / tot) * 100}%` }} /></div>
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
  const verdict = lm.pens ? `Tirs au but ${lm.pens}` : my > op ? 'Victoire' : my < op ? 'Défaite' : 'Nul';
  return (
    <div>
      <Scoreboard g={g} home={lm.home} away={lm.away} hg={lm.hg} ag={lm.ag} sub={`${lm.label || ''}${lm.day != null ? ` · ${fmtDate(g, lm.day, { day: 'numeric', month: 'short' })}` : ''} · ${verdict}`} />
      <div className="mt-2"><Seg small value={tab} onChange={setTab} options={[['resume', 'Résumé'], ['stats', 'Chiffres'], ['notes', 'Notes']]} /></div>
      {tab === 'resume' && (
        <div className="mt-2">
          {goals.length ? goals.map((e, i) => (
            <div key={i} className={`flex gap-2 py-0.5 text-[13px] font-bold ${e.side === 'h' ? '' : 'flex-row-reverse text-right'}`}>
              <span className="font-display text-muted w-7 shrink-0">{e.min}'</span>
              <span className="flex-1 truncate">{(e.text.match(/BUT de (.+?)(?: \(passe| !|$)/) || [])[1]}</span>
            </div>
          )) : <div className="text-muted text-[13px] font-semibold">Pas de but.</div>}
          {motm && <div className="mt-2 pt-2 border-t border-line text-[13px] flex items-center gap-2"><Spark size={13} /><span>Homme du match : <b className="text-yellow">{motm.name}</b> ({motm.r.toFixed(1)})</span></div>}
          <div className="mt-2 pt-1 border-t border-line">
            {lm.events.filter((e) => ['goal', 'red', 'yellow', 'inj', 'sub', 'save', 'post', 'talk'].includes(e.type)).map((e, i) => <EventLine key={i} e={e} />)}
          </div>
        </div>
      )}
      {tab === 'stats' && (
        <div className="mt-2">
          <StatRow label="Possession" a={lm.stats.poss} b={100 - lm.stats.poss} fmt={(x) => `${x}%`} />
          <StatRow label="Tirs" a={lm.stats.h.shots} b={lm.stats.a.shots} />
          <StatRow label="Cadrés" a={lm.stats.h.sot} b={lm.stats.a.sot} />
          <StatRow label="xG" a={lm.stats.h.xg} b={lm.stats.a.xg} fmt={(x) => x.toFixed(2)} />
          <StatRow label="Fautes" a={lm.stats.h.fouls} b={lm.stats.a.fouls} />
        </div>
      )}
      {tab === 'notes' && (
        <div className="mt-1">
          {[...mine].sort((a, b) => b.r - a.r).map((p) => (
            <div key={p.id} className="row">
              <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
              <div className="flex-1 min-w-0 truncate font-bold text-[13px]">{p.name} {p.g ? <span className="text-yellow text-[11px] font-extrabold">{p.g} but{p.g > 1 ? 's' : ''}</span> : null} {p.as ? <span className="text-cream/70 text-[11px]">{p.as} p.d.</span> : null} {p.inj ? <span className="bg-red rounded-full px-1.5 text-[10px]">blessé</span> : null}</div>
              <span className="text-[11px] text-muted font-semibold">{p.mins}'</span>
              <span className={`font-display text-[14px] w-9 text-center rounded-full ${p.r >= 7.5 ? 'bg-yellow text-navy' : p.r >= 6.5 ? '' : 'bg-red'}`}>{p.r.toFixed(1)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ResBadge({ my, op, pens }) {
  const k = pens ? (pens === 'w' ? 'V' : 'D') : my > op ? 'V' : my < op ? 'D' : 'N';
  return <span className={`w-5 h-5 rounded-full grid place-items-center text-[10px] font-extrabold shrink-0 ${k === 'V' ? 'bg-yellow text-navy' : k === 'D' ? 'bg-red text-cream' : 'bg-cream/25'}`}>{k}</span>;
}

function Calendar() {
  const { g } = useGame();
  const list = userFixtures(g);
  const ref = useRef(null);
  const next = list.find((m) => !m.played && m.day >= g.day);
  useEffect(() => { ref.current?.scrollIntoView({ block: 'center' }); }, []);
  if (!list.length) return <Empty title="Pas de calendrier" />;
  return (
    <div className="space-y-px">
      {list.map((m) => {
        const opp = g.clubs[m.home_ ? m.away : m.home];
        const r = m.res;
        const my = r && (m.home_ ? r.hg : r.ag), op = r && (m.home_ ? r.ag : r.hg);
        const isNext = m === next;
        const cup = m.comp !== 'league';
        return (
          <div key={m.day} ref={isNext ? ref : null} className={`flex items-center gap-2 h-8 px-2 rounded-[6px] text-[12px] ${isNext ? 'bg-cream text-navy' : ''}`}>
            <span className="w-[44px] shrink-0 font-bold opacity-70 whitespace-nowrap">{fmtDate(g, m.day, { day: 'numeric', month: 'short' }).replace('.', '')}</span>
            <span className={`w-[34px] shrink-0 truncate text-[10px] font-extrabold ${cup ? (isNext ? 'text-red' : 'text-yellow') : 'opacity-60'}`}>{cup ? m.label.split(' · ')[0] : m.label.split(' · ')[1]}</span>
            <Crest club={opp} size={18} />
            <span className="flex-1 truncate font-semibold text-[13px]">{m.home_ ? '' : <span className="opacity-60">@ </span>}{opp.name}</span>
            {r ? <><span className="font-display text-[14px] tabular-nums whitespace-nowrap shrink-0">{r.hg}–{r.ag}</span><ResBadge my={my} op={op} pens={r.pens ? (r.w === g.user ? 'w' : 'l') : null} /></> : null}
          </div>
        );
      })}
    </div>
  );
}

function Tie({ g, t }) {
  const done = t.hg != null;
  const mine = t.h === g.user || t.a === g.user;
  const side = (cid, right) => (
    <span className={`flex items-center gap-1.5 min-w-0 flex-1 ${right ? 'justify-end text-right' : ''} ${done && t.w && t.w !== cid ? 'opacity-50' : ''}`}>
      {!right && <Crest club={g.clubs[cid]} size={16} />}
      <span className={`truncate ${done && t.w === cid ? 'font-extrabold' : 'font-semibold'}`}>{g.clubs[cid].name}</span>
      {right && <Crest club={g.clubs[cid]} size={16} />}
    </span>
  );
  return (
    <div className={`flex items-center gap-2 h-7 px-2 rounded-[6px] text-[12px] ${mine ? 'bg-cream text-navy' : ''}`}>
      {side(t.h)}
      <span className="w-12 shrink-0 text-center font-display text-[13px] tabular-nums">{done ? `${t.hg}–${t.ag}` : '–'}{t.pens ? <span className="text-[9px] font-sans font-extrabold"> tab</span> : null}</span>
      {side(t.a, true)}
    </div>
  );
}

function CupView({ comp }) {
  const { g } = useGame();
  const cur = comp.rounds.findIndex((r) => !r.played);
  const [ri, setRi] = useState(cur < 0 ? comp.rounds.length - 1 : Math.max(0, cur));
  const rd = comp.rounds[ri];
  const out = comp.out?.[g.user];
  return (
    <div>
      <div className="flex gap-1 flex-wrap px-1">
        {comp.rounds.map((r, i) => <button key={i} onClick={() => setRi(i)} className={`h-6 px-2 rounded-full text-[11px] font-bold ${i === ri ? 'bg-cream text-navy' : 'bg-deep text-cream/80'}`}>{r.short || r.name}</button>)}
      </div>
      <div className="flex justify-between px-2 mt-2 text-[11px] text-muted font-bold">
        <span>{rd.name} · {fmtDate(g, dayOf(rd.week, MID), { day: 'numeric', month: 'short' })}</span>
        <span>{comp.winner ? `Vainqueur : ${g.clubs[comp.winner].name}` : out ? `Vous : éliminés (${out})` : comp.clubs.includes(g.user) ? 'Vous : en course' : ''}</span>
      </div>
      <div className="mt-1 space-y-px">
        {rd.ties.length ? rd.ties.map((t, i) => <Tie key={i} g={g} t={t} />) : <div className="text-[13px] text-muted px-2 py-3">Tirage après le tour précédent.</div>}
      </div>
    </div>
  );
}

function UclView({ comp }) {
  const { g } = useGame();
  const [v, setV] = useState(comp.rounds.filter((r) => r.league).every((r) => r.played) ? 'ko' : 'phase');
  const ko = comp.rounds.filter((r) => !r.league);
  const rows = uclTable(g);
  return (
    <div>
      <div className="px-1"><Seg small value={v} onChange={setV} options={[['phase', 'Phase de ligue'], ['ko', 'Élimination']]} /></div>
      {v === 'phase' ? (
        <div className="mt-1.5">
          <TableView g={g} rows={rows} zones={false} highlight={rows.slice(0, 8).map((r) => r.cid)} />
          <div className="text-[11px] text-muted px-2 mt-1">Les 8 premiers jouent les quarts.</div>
        </div>
      ) : (
        <div className="mt-1.5 space-y-2">
          {ko.map((rd, i) => (
            <div key={i}>
              <div className="flex justify-between px-2 text-[11px] text-muted font-bold"><span>{rd.name}</span><span>{fmtDate(g, dayOf(rd.week, MID), { day: 'numeric', month: 'short' })}</span></div>
              {rd.ties.length ? rd.ties.map((t, j) => <Tie key={j} g={g} t={t} />) : <div className="text-[12px] text-muted px-2 py-1">À venir</div>}
            </div>
          ))}
          {comp.winner && <div className="px-2 text-[13px] font-extrabold text-yellow">Vainqueur : {g.clubs[comp.winner].name}</div>}
        </div>
      )}
    </div>
  );
}

function Competitions() {
  const { g } = useGame();
  const uc = userClub(g);
  const comps = Object.values(g.comps || {});
  const opts = [['league', LEAGUES[uc.lg].short], ...comps.map((c) => [c.id, c.short])];
  const [k, setK] = useState('league');
  const comp = g.comps?.[k];
  return (
    <Panel title="Compétitions" body="p-1" right={<select value={k} onChange={(e) => setK(e.target.value)} aria-label="Compétition" className="h-7 max-w-[120px] rounded-full px-2 text-[12px] font-bold bg-deep text-cream border-0">{opts.map(([v, l]) => <option key={v} value={v}>{v === 'league' ? LEAGUES[uc.lg].name : g.comps[v].name}</option>)}</select>}>
      {k === 'league' || !comp ? <TableView g={g} lg={uc.lg} /> : comp.kind === 'ucl' ? <UclView comp={comp} /> : <CupView comp={comp} />}
    </Panel>
  );
}

const OPTS = [['Mentalité', 'ment', MENTALITY], ['Pressing', 'press', PRESSING], ['Ligne', 'line', LINE]];

function Live() {
  const { g, act, setLive, live, toast } = useGame();
  const m = live.m;
  const [, force] = useReducer((x) => x + 1, 0);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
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
    act((d) => playAndReport(d, m, true));
    setLive(null);
  };
  // Sons du direct : coup d'envoi, mi-temps, buts, coup de sifflet final
  const heard = useRef(-1);
  useEffect(() => {
    if (heard.current < 0) { heard.current = m.events.length; play('whistle'); return; }
    const fresh = m.events.slice(heard.current);
    heard.current = m.events.length;
    if (fresh.length > 6) { if (m.done) play('whistleEnd'); return; }
    const mySide = m.home.user ? 'h' : 'a';
    for (const e of fresh) {
      if (e.type === 'goal') play(e.side === mySide ? 'cheer' : 'groan', { vol: e.side === mySide ? 0.75 : 0.5, max: 3 });
      else if (e.type === 'ht') play('whistle');
      else if (e.type === 'ft') play('whistleEnd');
    }
  });
  const setT = (k, v) => { me.tactic[k] = v; refresh(m); force(); };
  const minLabel = m.done ? 'Terminé' : m.pendingTalk ? 'Mi-temps' : m.min > 90 ? `90+${m.min - 90}'` : m.half === 1 && m.min > 45 ? `45+${m.min - 45}'` : `${m.min}'`;
  const possH = m.ticks ? Math.round((m.possH / m.ticks) * 100) : 50;
  const events = [...m.events].reverse();
  const tm = todayMatch(g);

  const feed = (
    <Panel title={tm?.label || 'En direct'} right={<><span className="text-muted font-semibold portrait:hidden">Rien n'est sauvegardé avant validation</span><SoundToggle className="text-muted" /></>} body="p-2 flex flex-col">
      <Scoreboard g={g} home={m.home.cid} away={m.away.cid} hg={m.home.goals} ag={m.away.goals} min={minLabel} />
      {!m.done ? (
        <div className="flex gap-1.5 mt-2 items-center">
          <button onClick={() => setPaused(!paused)} className="w-9 h-9 rounded-full bg-yellow text-navy grid place-items-center shrink-0" aria-label={paused ? 'Reprendre' : 'Pause'}><Icon name={paused ? 'play' : 'pause'} size={16} /></button>
          <div className="flex rounded-full bg-deep p-0.5 gap-0.5 shrink-0">{[1, 2, 3].map((s) => <button key={s} onClick={() => setSpeed(s)} className={`w-9 h-8 rounded-full text-[12px] font-extrabold ${speed === s ? 'bg-cream text-navy' : 'text-muted'}`}>x{s === 3 ? 8 : s}</button>)}</div>
          <button className="ml-auto h-8 px-3 text-[12px] text-muted font-bold" onClick={finish}>Fin du match</button>
        </div>
      ) : <Btn className="w-full mt-2" onClick={validate}>Valider le score</Btn>}
      <div className="mt-2 flex-1 min-h-[120px]">{events.map((e, i) => <EventLine key={events.length - i} e={e} />)}</div>
    </Panel>
  );

  const coach = (
    <Panel title="Coaching" right={<span className="text-muted font-semibold">{me.maxSubs - me.subs} changement{me.maxSubs - me.subs > 1 ? 's' : ''}</span>}>
      <StatRow label="Possession" a={possH} b={100 - possH} fmt={(x) => `${x}%`} />
      <StatRow label="Tirs (cadrés)" a={m.home.st.shots} b={m.away.st.shots} />
      <div className="flex justify-between text-[11px] text-muted font-semibold"><span>xG {m.home.st.xg.toFixed(2)} · {m.home.st.sot} cadrés</span><span>{m.away.st.sot} cadrés · xG {m.away.st.xg.toFixed(2)}</span></div>
      <div className="mt-2 space-y-1.5">
        {OPTS.map(([l, k, o]) => (
          <div key={k} className="flex items-center gap-2"><span className="w-[62px] shrink-0 text-[11px] text-muted font-bold">{l}</span><div className="flex-1 min-w-0"><Seg small value={me.tactic[k]} onChange={(v) => setT(k, v)} options={Object.entries(o)} /></div></div>
        ))}
      </div>
      <div className="flex items-center justify-between mt-3 mb-1">
        <span className="text-[11px] text-muted font-bold uppercase">{subOut == null ? 'Qui sort ?' : `Qui remplace ${me.live[me.xi[subOut]]?.name} ?`}</span>
        {subOut != null && <button className="text-[12px] text-muted font-bold" onClick={() => setSubOut(null)}>Annuler</button>}
      </div>
      {subOut == null ? (
        <div className="space-y-px">
          {me.xi.map((id, i) => { if (!id) return null; const p = me.live[id]; if (p.red) return null; return (
            <button key={id} disabled={me.subs >= me.maxSubs || m.done} onClick={() => setSubOut(i)} className="row w-full text-left disabled:opacity-50">
              <PosTag pos={me.slots[i]} line={POS_LINE[me.slots[i]]} />
              <span className="flex-1 truncate font-bold text-[13px]">{p.name}{p.yel ? <span className="inline-block w-1.5 h-2.5 bg-yellow rounded-[1px] ml-1.5 align-middle" /> : null}</span>
              <div className="w-12"><Bar value={p.fit} h={4} color={p.fit < 55 ? 'bg-red' : undefined} /></div>
              <span className="text-[13px] font-display w-7 text-right">{p.rating.toFixed(1)}</span>
            </button>
          ); })}
        </div>
      ) : (
        <div className="space-y-px">
          {me.bench.filter((id) => !me.used.has(id) && !me.live[id].inj).map((id) => { const p = me.live[id]; return (
            <button key={id} onClick={() => { doSub(m, me, subOut, id); setSubOut(null); force(); toast(`${p.name} entre.`); }} className="row w-full text-left">
              <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
              <span className="flex-1 truncate font-bold text-[13px]">{p.name}</span>
              <Ovr v={Math.round(ovrAt(p, me.slots[subOut]))} size="sm" />
            </button>
          ); })}
        </div>
      )}
    </Panel>
  );

  return (
    <>
      <Panes cols="minmax(0,1.15fr) minmax(0,1fr)" items={[{ k: 'feed', label: 'Direct', node: feed }, { k: 'coach', label: 'Coaching', node: coach }]} />
      {m.pendingTalk && (
        <div className="fixed inset-0 z-50 grid place-items-end landscape:place-items-center">
          <div className="absolute inset-0 bg-deep/80 fade-in" />
          <div className="relative w-full max-w-[460px] mx-auto bg-cream text-navy rounded-t-[14px] landscape:rounded-[14px] p-4 pop-in on-light">
            <div className="text-[11px] font-bold text-navy/60">Mi-temps · {me.goals}–{opp.goals}</div>
            <div className="font-display text-[24px] leading-none mt-1">La causerie</div>
            <div className="grid grid-cols-2 gap-1.5 mt-3">
              {[['encourager', 'Encourager', 'Confiance, sans pression'], ['calme', 'Rester calme', 'Tête froide'], ['exiger', 'Exiger plus', 'Piquer leur orgueil'], ['colere', 'Hausser le ton', 'Ça passe ou ça casse']].map(([k, l, d]) => (
                <button key={k} onClick={() => { const r = teamTalk(m, me, k); toast(r.reaction, r.avgD > 0.5 ? 'good' : r.avgD < -2 ? 'bad' : undefined); force(); }} className={`rounded-[10px] px-3 py-2 text-left ${k === 'colere' ? 'bg-red text-cream' : 'bg-navy text-cream'}`}>
                  <div className="font-display text-[15px] leading-none">{l}</div><div className="text-[11px] opacity-75 mt-1 font-semibold">{d}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Scout({ oppId }) {
  const { g } = useGame();
  const c = g.clubs[oppId];
  const sq = squadOf(g, oppId);
  const best = [...sq].sort((a, b) => ovr(b) - ovr(a))[0];
  const t = c.lg && g.leagues[c.lg] ? table(g, c.lg) : [];
  const row = t.find((r) => r.cid === oppId);
  const myLvl = teamLevel(squadOf(g, g.user));
  const lvl = teamLevel(sq);
  const diff = lvl - myLvl;
  return (
    <div className="rounded-[10px] bg-cream text-navy p-3 mt-2 on-light">
      <div className="flex items-center justify-between gap-2"><span className="font-display text-[15px] leading-none">Le recruteur</span><span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-extrabold ${diff > 2 ? 'bg-red text-cream' : diff < -2 ? 'bg-navy text-cream' : 'bg-yellow text-navy'}`}>{diff > 2 ? 'Ils sont favoris' : diff < -2 ? 'Vous êtes favoris' : 'Match ouvert'}</span></div>
      <div className="grid grid-cols-3 gap-2 mt-2">
        <div><div className="text-[10px] font-bold uppercase text-navy/55">Niveau</div><div className="font-display text-[20px] leading-none mt-0.5">{Math.round(lvl)} <span className="text-[11px] font-sans font-bold text-navy/55">vs {Math.round(myLvl)}</span></div></div>
        <div><div className="text-[10px] font-bold uppercase text-navy/55">{c.lg ? LEAGUES[c.lg].short : 'Rang'}</div><div className="font-display text-[20px] leading-none mt-0.5">{row && row.p ? `${t.indexOf(row) + 1}e` : '–'}</div></div>
        <div><div className="text-[10px] font-bold uppercase text-navy/55">Système</div><div className="font-display text-[18px] leading-none mt-0.5">{c.formation}</div></div>
      </div>
      <p className="text-[12px] mt-2 leading-snug font-semibold">{STYLES[c.style].label}, {c.mgr} sur le banc. À surveiller : <b>{best ? `${fullName(best)} (${best.pos}, ${ovr(best)})` : '—'}</b>.{c.style === 'contre' ? ' Ils jouent en contre : montez la ligne.' : c.style === 'possession' ? ' Ils aiment le ballon : un pressing haut peut les gêner.' : ''}</p>
      {row && row.form.length > 0 && <div className="flex items-center gap-2 mt-1.5 text-[12px] text-navy/65 font-bold">Forme <FormDots form={row.form.slice(-5)} /></div>}
    </div>
  );
}

export function MatchTab() {
  const { g, act, live, setLive, setTab, toast } = useGame();
  useEffect(() => { if (g.phase === 'season' && !live && g.tactic.xi.filter(Boolean).length < 11) act((d) => (g.tactic.xi.filter(Boolean).length ? validateLineup(d) : autoLineup(d))); }, []);
  if (live) return <Live />;
  const tm = todayMatch(g);
  const players = Object.fromEntries(squadOf(g, g.user).map((p) => [p.id, p]));

  const quick = () => {
    act((d) => { const s = prepareUserMatch(d); const m = runQuick(s.home, s.away); return playAndReport(d, m, false); });
  };
  const startLive = () => {
    const s = act((d) => prepareUserMatch(d));
    setLive({ m: createMatch(s.home, s.away, { interactive: true }) });
  };

  if (tm) {
    const problems = squadOf(g, g.user).filter((p) => g.tactic.xi.includes(p.id) && (p.inj > 0 || p.susp > 0));
    const xiFit = g.tactic.xi.map((id) => players[id]).filter(Boolean);
    const tired = xiFit.filter((p) => p.fit < 70);
    const pre = (
      <Panel title={tm.label} right={<span className="text-muted font-semibold">{tm.home_ ? 'À domicile' : 'À l\'extérieur'}{tm.ko ? ' · élimination directe' : ''}</span>}>
        <Scoreboard g={g} home={tm.home} away={tm.away} hg="" ag="" sub={tm.name} />
        <div className="grid grid-cols-2 gap-2 mt-2">
          <button onClick={quick} className="rounded-[10px] bg-surface px-3 py-2.5 text-left active:scale-[.98] transition">
            <div className="flex items-center gap-1.5"><Icon name="bolt" size={16} className="text-yellow" /><span className="font-display text-[16px] leading-none">Score direct</span></div>
            <div className="text-[11px] text-muted mt-1 font-semibold">Résultat immédiat</div>
          </button>
          <button onClick={startLive} className="rounded-[10px] bg-yellow text-navy px-3 py-2.5 text-left active:scale-[.98] transition">
            <div className="flex items-center gap-1.5"><Icon name="play" size={16} /><span className="font-display text-[16px] leading-none">En direct</span></div>
            <div className="text-[11px] text-navy/70 mt-1 font-semibold">Vous coachez</div>
          </button>
        </div>
        <Scout oppId={tm.home_ ? tm.away : tm.home} />
      </Panel>
    );
    const xi = (
      <Panel title={`Votre onze · ${g.tactic.formation}`} right={<button className="text-yellow font-bold" onClick={() => setTab('tactic')}>Modifier</button>}>
        <div className="max-w-[300px] mx-auto"><Pitch t={g.tactic} players={players} small /></div>
        {problems.length > 0 && <div className="mt-2 rounded-[8px] bg-red px-2.5 py-1.5 text-[12px] font-bold">{problems.map(fullName).join(', ')} indisponible{problems.length > 1 ? 's' : ''}. Le staff remplacera au coup d'envoi.</div>}
        {tired.length > 0 && <div className="mt-2 text-[12px] text-cream/80 font-semibold">Fatigués : {tired.map((p) => `${fullName(p)} (${Math.round(p.fit)})`).join(', ')}</div>}
        <Btn small kind="ghost" className="w-full mt-2" onClick={() => { act((d) => autoLineup(d)); toast('Le staff a fait l\'équipe en tenant compte de la fraîcheur.'); }}>Laisser le staff choisir</Btn>
      </Panel>
    );
    return <Panes cols="minmax(0,1.1fr) minmax(0,1fr)" items={[{ k: 'pre', label: 'Avant-match', node: pre }, { k: 'xi', label: 'Composition', node: xi }]} />;
  }

  const cal = <Panel title="Calendrier" body="p-1"><Calendar /></Panel>;
  const last = <Panel title="Dernier match">{g.lastMatch ? <Report lm={g.lastMatch} /> : <Empty title="Pas encore joué" text={g.phase === 'pre' ? `Reprise le ${fmtDate(g, 14, { day: 'numeric', month: 'long' })}.` : null} />}</Panel>;
  return <Panes cols="minmax(0,1fr) minmax(0,1.1fr) minmax(0,1fr)" initial={g.lastMatch && g.lastMatch.day === g.day ? 'last' : 'cal'} items={[{ k: 'cal', label: 'Calendrier', node: cal }, { k: 'comp', label: 'Compétitions', node: <Competitions /> }, { k: 'last', label: 'Dernier match', node: last }]} />;
}
