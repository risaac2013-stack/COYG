import React, { useEffect, useState } from 'react';
import { useGame, Crest, Btn, Ovr, PosTag, Icon, Spark } from './kit.jsx';
import { userClub, squadOf, yearLabel } from '../game.js';
import { nextUserMatch, fmtDate } from '../comps.js';
import { ovr, longName, fullName } from '../player.js';
import { POS_LINE } from '../data.js';
import { LEAGUES } from '../clubs.js';
import { money } from '../util.js';
import { play, soundOn, setSound, onSoundChange } from '../sfx.js';

export function useSound() {
  const [on, setOn] = useState(soundOn());
  useEffect(() => onSoundChange(setOn), []);
  return [on, (v) => setSound(v)];
}

export function SoundToggle({ className = '', label }) {
  const [on, set] = useSound();
  return (
    <button onClick={() => set(!on)} aria-pressed={on} aria-label={on ? 'Couper le son' : 'Activer le son'}
      className={`inline-flex items-center gap-1.5 ${className}`}>
      <Icon name={on ? 'sound' : 'mute'} size={18} />{label && <span className="text-[12px] font-bold">{on ? 'Son activé' : 'Son coupé'}</span>}
    </button>
  );
}

// Éclats de l'étincelle de la marque, qui partent du centre
function Burst({ n = 14, r = 120, className = '' }) {
  const cols = ['#F2E58F', '#D7202F', '#F6F2E8'];
  return (
    <div className={`burst pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="ray" style={{ '--a': `${(360 / n) * i + (i % 2 ? 8 : 0)}deg`, '--r': `${r * (i % 3 === 0 ? 1 : 0.78)}px`, background: cols[i % 3], animationDelay: `${(i % 4) * 40}ms` }} />
      ))}
    </div>
  );
}

function Fact({ label, value, light }) {
  return (
    <div className="min-w-0">
      <div className={`text-[10px] font-bold uppercase ${light ? 'text-navy/55' : 'text-muted'}`}>{label}</div>
      <div className="font-display text-[17px] leading-tight truncate mt-0.5">{value}</div>
    </div>
  );
}

function Welcome({ m, done }) {
  const { g } = useGame();
  const c = g.clubs[m.cid];
  const nm = nextUserMatch(g);
  const opp = nm && g.clubs[nm.home_ ? nm.away : nm.home];
  const star = [...squadOf(g, c.id)].sort((a, b) => ovr(b) - ovr(a))[0];
  useEffect(() => { play('flash', { vol: 0.7 }); play('chant', { delay: 0.5, max: 5 }); }, []);
  return (
    <div className="relative w-full max-w-[460px] landscape:max-w-[760px] rounded-[14px] bg-navy border border-line overflow-hidden landscape:grid landscape:grid-cols-[1fr_1.25fr] pop-in">
      <div className="relative bg-tile px-4 py-6 grid place-items-center text-center overflow-hidden">
        <Burst r={130} />
        <div className="relative crest-in"><Crest club={c} size={96} /></div>
        <div className="relative eyebrow text-cream/70 mt-4">{m.job ? 'Nouveau défi' : 'Présentation officielle'}</div>
        <div className="relative text-[12px] text-cream/70 font-semibold mt-1">{LEAGUES[c.lg].name} · {yearLabel(g)}</div>
      </div>
      <div className="p-4">
        <div className="font-display text-[30px] leading-[0.95]">Bienvenue à {c.name}</div>
        <p className="text-[13px] text-cream/75 font-semibold mt-2 leading-snug">{g.manager.name} signe son contrat devant les caméras. Au premier rang, la direction attend des résultats.</p>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2.5 mt-3">
          <Fact label="Objectif" value={g.board.objLabel} />
          <Fact label="Budget mercato" value={money(c.tBudget)} />
          <Fact label="Premier match" value={nm ? `${fmtDate(g, nm.day, { day: 'numeric', month: 'short' })} · ${opp.short}` : '—'} />
          <Fact label="Joueur phare" value={star ? `${fullName(star)} · ${ovr(star)}` : '—'} />
        </div>
        <Btn className="w-full mt-4" onClick={done}>Au travail</Btn>
      </div>
    </div>
  );
}

function Signing({ m, done }) {
  const { g, openPlayer } = useGame();
  const p = g.players[m.pid];
  const uc = userClub(g);
  useEffect(() => { play('flash'); play('cheer', { delay: 0.7, vol: 0.35, max: 3 }); }, []);
  if (!p) return null;
  const swap = m.swap && g.players[m.swap];
  return (
    <>
      <div className="flash fixed inset-0 bg-cream pointer-events-none z-[1]" aria-hidden="true" />
      <div className="relative w-full max-w-[440px] rounded-[14px] bg-cream text-navy on-light p-4 overflow-hidden pop-in">
        <Burst r={150} className="opacity-90" />
        <div className="relative flex items-start justify-between gap-2">
          <div className="text-[11px] font-extrabold uppercase text-navy/60">{m.loan ? 'Prêt' : 'Transfert'} · {fmtDate(g, m.day, { day: 'numeric', month: 'long' })}</div>
          <span className="stamp inline-block border-[3px] border-red text-red rounded-[6px] px-2 py-0.5 font-display text-[18px] leading-none">Officiel</span>
        </div>
        <div className="relative flex items-center gap-3 mt-3">
          <div className="w-[64px] h-[64px] rounded-full bg-navy grid place-items-center shrink-0 crest-in"><Ovr v={ovr(p)} size="lg" /></div>
          <div className="min-w-0">
            <div className="flex items-center gap-2"><PosTag pos={p.pos} line={POS_LINE[p.pos]} /><span className="text-[12px] font-bold text-navy/65">{p.age} ans · {p.nat}</span></div>
            <div className="font-display text-[30px] leading-[0.95] mt-1">{longName(p)}</div>
          </div>
        </div>
        <div className="relative flex items-center gap-2 mt-3 text-[13px] font-bold">
          <span className="truncate text-navy/70">{m.from}</span><span className="text-red">→</span><Crest club={uc} size={20} /><span className="truncate">{uc.name}</span>
        </div>
        <div className="relative grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-navy/15">
          <Fact light label={m.loan ? 'Salaire pris' : 'Indemnité'} value={m.loan ? `${Math.round((m.pct || 0.5) * 100)} %` : m.fee ? money(m.fee) : 'Libre'} />
          <Fact light label="Contrat" value={m.loan ? 'Jusqu\'à l\'été' : `${m.years} an${m.years > 1 ? 's' : ''}`} />
          <Fact light label="Salaire" value={`${money(m.loan ? p.wage * (m.pct || 0.5) : m.wage || p.wage)}/sem.`} />
        </div>
        {swap && <div className="relative text-[12px] font-semibold text-navy/65 mt-2">{longName(swap)} fait le chemin inverse.</div>}
        <div className="relative grid grid-cols-2 gap-2 mt-4">
          <Btn kind="ghost" className="!text-navy !border-navy/30" onClick={() => { done(); openPlayer(p.id); }}>Sa fiche</Btn>
          <Btn kind="blue" onClick={done}>Bienvenue</Btn>
        </div>
      </div>
    </>
  );
}

function Sale({ m, done }) {
  const { g } = useGame();
  const p = g.players[m.pid];
  const to = g.clubs[m.to];
  useEffect(() => { play('flash', { vol: 0.6 }); }, []);
  if (!p || !to) return null;
  return (
    <div className="relative w-full max-w-[400px] rounded-[14px] bg-navy border border-line p-4 pop-in">
      <div className="flex items-center justify-between"><span className="eyebrow text-muted">Vente conclue</span><span className="stamp inline-block border-[3px] border-yellow text-yellow rounded-[6px] px-2 py-0.5 font-display text-[16px] leading-none">Vendu</span></div>
      <div className="font-display text-[26px] leading-none mt-3">{longName(p)}</div>
      <div className="flex items-center gap-2 mt-2 text-[13px] font-bold text-cream/80"><span>Direction</span><Crest club={to} size={20} /><span className="truncate">{to.name}</span></div>
      <div className="mt-3 rounded-[10px] bg-yellow text-navy px-3 py-2 flex items-baseline justify-between"><span className="text-[11px] font-extrabold uppercase">Encaissé</span><span className="font-display text-[26px] leading-none score-pop">{money(m.fee)}</span></div>
      <Btn className="w-full mt-4" onClick={done}>Bonne affaire</Btn>
    </div>
  );
}

function Trophy({ m, done }) {
  const { g } = useGame();
  useEffect(() => { play('cheer'); play('chant', { delay: 2.6, max: 5 }); }, []);
  return (
    <div className="relative w-full max-w-[440px] rounded-[14px] bg-yellow text-navy on-light px-5 py-6 text-center overflow-hidden pop-in">
      <Burst n={18} r={170} />
      <div className="relative crest-in inline-grid place-items-center w-20 h-20 rounded-full bg-navy text-yellow"><Icon name="trophy" size={40} /></div>
      <div className="relative eyebrow text-navy/60 mt-3">{yearLabel(g)}</div>
      <div className="relative font-display text-[52px] leading-[0.9] mt-1">Vainqueur</div>
      <div className="relative font-display text-[22px] leading-none mt-1">{m.name}</div>
      <p className="relative text-[13px] font-semibold text-navy/70 mt-3">{userClub(g).name} soulève le trophée. {g.manager.trophies.length > 1 ? `Le ${g.manager.trophies.length}e de votre carrière.` : 'Le premier de votre carrière.'}</p>
      <Btn kind="blue" className="relative w-full mt-4" onClick={done}>Profiter</Btn>
    </div>
  );
}

function Clipping({ press }) {
  return (
    <article className="clip-in relative bg-cream text-navy on-light rounded-[6px] px-4 py-3 shadow-soft">
      <header className="text-center border-b-[3px] border-double border-navy/70 pb-1.5">
        <div className="font-display text-[24px] leading-none tracking-wide">{press.paper}</div>
        <div className="text-[10px] font-bold uppercase tracking-wider text-navy/55 mt-1">Quotidien sportif · {press.date}</div>
      </header>
      <div className="text-[10px] font-extrabold uppercase text-red mt-2.5 tracking-wide">{press.kicker}</div>
      <h3 className="font-display text-[25px] leading-[0.98] mt-1">{press.headline}</h3>
      <p className="text-[13px] font-bold leading-snug mt-2">{press.chapo}</p>
      <div className="text-[12.5px] leading-snug mt-2 landscape:columns-2 landscape:gap-4 space-y-1.5 font-medium text-navy/85">
        {press.body.map((t, i) => <p key={i} className="break-inside-avoid">{t}</p>)}
      </div>
      <blockquote className="mt-2.5 border-l-[3px] border-red pl-2.5">
        <p className="text-[13px] font-bold leading-snug">« {press.quote.text} »</p>
        <footer className="text-[11px] font-semibold text-navy/60 mt-0.5">{press.quote.who}</footer>
      </blockquote>
      {press.tops?.length > 0 && (
        <div className="mt-2.5 pt-2 border-t border-navy/20 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold">
          <span className="uppercase text-navy/55">Les notes</span>
          {press.tops.map((x) => <span key={x.name}>{x.name} <span className="text-red">{x.r.toFixed(1)}</span></span>)}
          {press.flop && <span className="text-navy/60">· à revoir : {press.flop.name} {press.flop.r.toFixed(1)}</span>}
        </div>
      )}
    </article>
  );
}

function Result({ m, done }) {
  const { g, setTab } = useGame();
  const lm = m.lm;
  const uh = lm.home === g.user;
  const my = uh ? lm.hg : lm.ag, op = uh ? lm.ag : lm.hg;
  const won = lm.pens ? lm.pens === 'gagnés' : my > op;
  const lost = lm.pens ? lm.pens === 'perdus' : my < op;
  useEffect(() => {
    const d = m.live ? 0.1 : 1.7;
    if (!m.live) play('whistleEnd');
    if (won) play('cheer', { delay: d, max: 4 });
    else if (lost) play('groan', { delay: d, vol: 0.8, max: 3.5 });
  }, []);
  const goals = lm.events.filter((e) => e.type === 'goal');
  const name = (e) => (e.text.match(/BUT de (.+?)(?: \(passe| !|$)/) || [])[1];
  const verdict = lm.pens ? (won ? 'Qualifiés aux tirs au but' : 'Éliminés aux tirs au but') : won ? 'Victoire' : lost ? 'Défaite' : 'Match nul';
  return (
    <div className="relative w-full max-w-[460px] landscape:max-w-[880px] grid landscape:grid-cols-[0.85fr_1.15fr] gap-2.5 items-start">
      <div className="rounded-[14px] bg-navy border border-line p-4 pop-in">
        <div className="flex items-center justify-between gap-2"><span className="eyebrow text-muted">Coup de sifflet final</span><span className="text-[11px] font-bold text-muted truncate">{lm.label}</span></div>
        <div className="flex items-center gap-2 mt-3">
          <div className="flex-1 flex flex-col items-center gap-1 min-w-0"><Crest club={g.clubs[lm.home]} size={44} /><span className="text-[12px] font-extrabold truncate w-full text-center">{g.clubs[lm.home].name}</span></div>
          <div className="font-display text-[56px] leading-none tabular-nums score-pop shrink-0">{lm.hg}<span className="text-cream/40 mx-1.5">–</span>{lm.ag}</div>
          <div className="flex-1 flex flex-col items-center gap-1 min-w-0"><Crest club={g.clubs[lm.away]} size={44} /><span className="text-[12px] font-extrabold truncate w-full text-center">{g.clubs[lm.away].name}</span></div>
        </div>
        <div className="flex justify-center mt-2"><span className={`rounded-full px-3 py-0.5 text-[12px] font-extrabold ${won ? 'bg-yellow text-navy' : lost ? 'bg-red text-cream' : 'bg-cream text-navy'}`}>{verdict}</span></div>
        {goals.length > 0 && (
          <div className="grid grid-cols-2 gap-x-3 mt-3 text-[12px] font-semibold text-cream/80">
            <div>{goals.filter((e) => e.side === 'h').map((e, i) => <div key={i} className="truncate"><span className="text-muted">{e.min}'</span> {name(e)}</div>)}</div>
            <div className="text-right">{goals.filter((e) => e.side === 'a').map((e, i) => <div key={i} className="truncate">{name(e)} <span className="text-muted">{e.min}'</span></div>)}</div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 mt-4">
          <Btn kind="ghost" small onClick={() => { done(); setTab('match'); }}>Rapport complet</Btn>
          <Btn small onClick={done}>Continuer</Btn>
        </div>
      </div>
      {m.press && <Clipping press={m.press} />}
    </div>
  );
}

const VIEWS = { welcome: Welcome, signing: Signing, sale: Sale, trophy: Trophy, result: Result };

function valid(g, m) {
  switch (m.kind) {
    case 'welcome': return !!g.clubs[m.cid];
    case 'signing': return !!g.players[m.pid];
    case 'sale': return !!g.players[m.pid] && !!g.clubs[m.to];
    case 'result': return !!m.lm;
    default: return true;
  }
}

export function Moments() {
  const { g, act } = useGame();
  const m = g?.pops?.[0];
  const View = m && VIEWS[m.kind];
  const ok = m && View && valid(g, m);
  useEffect(() => {
    if (m && !ok) act((d) => { d.pops = (d.pops || []).filter((x) => x.id !== m.id); });
  }, [m?.id, ok]);
  useEffect(() => {
    if (!m) return;
    const k = (e) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [m?.id]);
  if (!m) return null;
  function close() { act((d) => { d.pops = (d.pops || []).filter((x) => x.id !== m.id); }); }
  if (!ok) return null;
  return (
    <div className="fixed inset-0 z-[65] overflow-y-auto" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-deep/85 fade-in" onClick={close} />
      <div className="relative min-h-full grid place-items-center p-3 py-10 landscape:py-3">
        <View key={m.id} m={m} done={close} />
      </div>
      <SoundToggle className="fixed top-3 right-3 z-[2] w-9 h-9 justify-center rounded-full bg-navy/80 text-cream" />
    </div>
  );
}
