import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { Ctx, Icon, Crest, Confirm, Toasts, useToasts } from './ui/kit.jsx';
import { Setup } from './ui/Setup.jsx';
import { Home } from './ui/Home.jsx';
import { Squad, PlayerSheet } from './ui/Squad.jsx';
import { Tactics } from './ui/Tactics.jsx';
import { MatchTab } from './ui/Match.jsx';
import { Transfers, NegotiationSheet } from './ui/Transfers.jsx';
import { Club } from './ui/Club.jsx';
import { EndSeason, Sacked } from './ui/EndSeason.jsx';
import { Moments } from './ui/Moments.jsx';
import { unlock } from './sfx.js';
import { userClub, yearLabel, isWindow, leagueOf, advanceDay, sessionOf, SESSION } from './game.js';
import { todayMatch, nextUserMatch, fmtDate, dow } from './comps.js';
import { money } from './util.js';
import { compact, hydrate } from './save.js';
import { DRILLS } from './data.js';

const KEY = 'vestiaire-carriere-v5';
function load() {
  try {
    const s = localStorage.getItem(KEY);
    if (!s) return null;
    const g = JSON.parse(s);
    return g && g.v >= 4 && g.user ? hydrate(g) : null;
  } catch { return null; }
}

const TABS = [
  ['home', 'Accueil', 'home'], ['squad', 'Effectif', 'squad'], ['tactic', 'Tactique', 'tactic'],
  ['match', 'Matchs', 'match'], ['transfer', 'Mercato', 'transfer'], ['club', 'Club', 'club'],
];
const STOP_TYPES = ['offer', 'request', 'talk'];

// Avance jusqu'au prochain événement : match, réponse, offre. Au plus deux semaines.
function runDays(d, until) {
  const seen = new Set(d.inbox.map((m) => m.id));
  const phase0 = d.phase;
  let n = 0, why = null;
  while (n < 14) {
    const r = advanceDay(d);
    if (r.blocked) { why = r.blocked; break; }
    n++;
    if (r.ended || d.phase !== phase0) { why = 'phase'; break; }
    if (todayMatch(d)) { why = 'match'; break; }
    const fresh = d.inbox.filter((m) => !seen.has(m.id));
    if (fresh.some((m) => m.stop || STOP_TYPES.includes(m.type))) { why = 'msg'; break; }
    if (until && until(d)) { why = 'until'; break; }
  }
  return { n, why };
}

function App({ initial }) {
  const [g, setG] = useState(initial);
  const gRef = useRef(initial);
  const [tab, setTab] = useState(() => { try { return localStorage.getItem(KEY + '-tab') || 'home'; } catch { return 'home'; } });
  const [toasts, toast] = useToasts();
  const [confirmState, setConfirm] = useState(null);
  const [playerId, setPlayerId] = useState(null);
  const [talkId, setTalkId] = useState(null);
  const [live, setLive] = useState(null); // match en direct (hors sauvegarde)
  const [saved, setSaved] = useState(true);

  const act = useCallback((fn) => {
    const d = structuredClone(gRef.current);
    const r = fn(d);
    gRef.current = d;
    setG(d);
    return r;
  }, []);
  const replace = useCallback((ng) => { gRef.current = ng; setG(ng); }, []);

  useEffect(() => {
    if (!g) return;
    setSaved(false);
    const t = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(compact(g))); setSaved(true); } catch { /* stockage plein ou indisponible */ }
    }, 350);
    return () => clearTimeout(t);
  }, [g]);
  useEffect(() => { try { localStorage.setItem(KEY + '-tab', tab); } catch {} }, [tab]);
  // Le navigateur ne joue un son qu'après un geste : on déverrouille l'audio au premier contact
  useEffect(() => { const f = () => unlock(); window.addEventListener('pointerdown', f); window.addEventListener('keydown', f); return () => { window.removeEventListener('pointerdown', f); window.removeEventListener('keydown', f); }; }, []);
  useEffect(() => { window.claude?.hot?.snapshot?.(() => gRef.current); }, []);

  const confirm = (title, text, onOk, opts = {}) => setConfirm({ title, text, onOk, ...opts });
  const advance = (until) => {
    if (todayMatch(gRef.current)) { setTab('match'); return { n: 0, why: 'match' }; }
    const r = act((d) => runDays(d, until));
    const d = gRef.current;
    const when = r.n ? `${r.n} jour${r.n > 1 ? 's' : ''} plus tard` : '';
    if (r.why === 'match') { setTab('match'); toast(`${when} · jour de match`); }
    else if (r.why === 'msg' || r.why === 'until') { const m = d.inbox[0]; toast(`${when} · ${m ? m.title : 'du nouveau'}`); }
    else if (r.why === 'phase' && d.phase === 'season') toast('La saison commence.', 'good');
    else if (when) toast(when);
    return r;
  };
  // Un seul jour : pour suivre les séances une par une
  const nextDay = () => {
    if (todayMatch(gRef.current)) { setTab('match'); return; }
    act((d) => runDays(d, () => true));
    const d = gRef.current;
    if (todayMatch(d)) { setTab('match'); toast('Jour de match'); return; }
    const s = sessionOf(d, d.day);
    const drill = s === 'train' && d.training.plan?.[dow(d.day)];
    toast(`${fmtDate(d, d.day, { weekday: 'long', day: 'numeric', month: 'long' })} · ${drill ? `séance ${DRILLS[drill].label.toLowerCase()}` : SESSION[s].label.toLowerCase()}`);
  };
  const ctx = { g, act, replace, toast, confirm, openPlayer: setPlayerId, openTalk: setTalkId, tab, setTab, live, setLive, advance };

  if (!g) return (
    <Ctx.Provider value={ctx}>
      <Setup onStart={(ng) => { replace(ng); setTab('home'); }} />
      <Toasts items={toasts} />
    </Ctx.Provider>
  );

  const uc = userClub(g);
  const unread = g.inbox.filter((m) => !m.read).length;
  const openOffers = g.offers.filter((o) => o.status === 'open').length;
  const tm = todayMatch(g);
  const nm = !tm && nextUserMatch(g);
  const days = nm ? nm.day - g.day : null;
  const phaseTxt = g.phase === 'pre' ? 'Préparation' : g.phase === 'season' ? `J${Math.min(g.md + 1, g.weeks)}/${g.weeks}` : g.phase === 'end' ? 'Fin de saison' : 'Sans club';
  const Screen = { home: Home, squad: Squad, tactic: Tactics, match: MatchTab, transfer: Transfers, club: Club }[tab];
  const busy = g.phase === 'pre' || g.phase === 'season';
  const badge = (k) => k === 'home' ? unread : k === 'transfer' ? openOffers : k === 'match' ? (live ? '•' : tm ? '!' : 0) : 0;

  const NavBtn = ({ k, label, icon, rail }) => (
    <button onClick={() => setTab(k)} aria-current={tab === k ? 'page' : undefined}
      className={`relative flex flex-col items-center justify-center gap-0.5 ${rail ? 'h-[54px] w-full rounded-[10px]' : 'flex-1 h-[52px]'} text-[10px] font-bold ${tab === k ? 'text-yellow' : 'text-muted'} ${rail && tab === k ? 'bg-surface' : ''}`}>
      <Icon name={icon} size={20} />
      {label}
      {badge(k) ? <span className="absolute top-1 right-[18%] min-w-[16px] h-[16px] px-1 rounded-full bg-red text-cream text-[9px] font-extrabold grid place-items-center">{badge(k)}</span> : null}
    </button>
  );

  return (
    <Ctx.Provider value={ctx}>
      <div className="app h-[100dvh] flex bg-navy overflow-hidden">
        <nav className="portrait:hidden w-[70px] shrink-0 bg-deep flex flex-col items-center gap-1 px-1.5 pt-[max(8px,env(safe-area-inset-top))] pl-[max(6px,env(safe-area-inset-left))]">
          <Crest club={uc} size={34} />
          <div className="h-1" />
          {TABS.map(([k, label, icon]) => <NavBtn key={k} k={k} label={label} icon={icon} rail />)}
        </nav>
        <div className="flex-1 min-w-0 flex flex-col">
          <header className="shrink-0 h-12 px-3 flex items-center gap-2.5 border-b border-line pt-[env(safe-area-inset-top)]">
            <span className="landscape:hidden"><Crest club={uc} size={28} /></span>
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-baseline gap-2 min-w-0"><span className="font-display text-[16px] truncate">{uc.name}</span><span className="text-[11px] text-muted font-semibold truncate portrait:hidden">{leagueOf(g, uc.id).short} · {yearLabel(g)} · {phaseTxt}{isWindow(g) ? ' · mercato ouvert' : ''}</span></div>
              <div className="text-[11px] text-muted font-semibold truncate">{busy ? <span className="text-cream">{fmtDate(g, g.day, { weekday: 'long', day: 'numeric', month: 'long' })}</span> : phaseTxt}<span className="landscape:hidden"> · {phaseTxt}</span> · <span className={uc.balance < 0 ? 'text-red' : ''}>{money(uc.balance)}</span><span className={`inline-block w-1.5 h-1.5 rounded-full ml-1.5 align-middle ${saved ? 'bg-yellow' : 'bg-cream/40'}`} title={saved ? 'Sauvegardé' : 'Sauvegarde'} /></div>
            </div>
            {busy && (tm
              ? <button onClick={() => setTab('match')} className="shrink-0 h-9 px-3.5 rounded-full bg-red text-cream font-extrabold text-[13px]">Jour de match</button>
              : <><button onClick={nextDay} aria-label="Avancer d'un jour" className="shrink-0 h-9 px-3 rounded-full bg-surface text-cream font-extrabold text-[12px]">+1 j</button><button onClick={() => advance()} className="shrink-0 h-9 pl-3.5 pr-3 rounded-full bg-yellow text-navy font-extrabold text-[13px] flex items-center gap-1.5">Continuer<span className="text-[11px] font-bold opacity-60 portrait:hidden">{days != null ? (days <= 1 ? 'match demain' : `match dans ${days} j`) : ''}</span><Icon name="play" size={14} /></button></>)}
          </header>
          <main className="flex-1 min-h-0 p-2 pl-[max(8px,env(safe-area-inset-left))] pr-[max(8px,env(safe-area-inset-right))]">
            <div className="h-full max-w-[1200px] mx-auto"><Screen key={tab} /></div>
          </main>
          <nav className="landscape:hidden shrink-0 bg-deep flex pb-[env(safe-area-inset-bottom)]">
            {TABS.map(([k, label, icon]) => <NavBtn key={k} k={k} label={label} icon={icon} />)}
          </nav>
        </div>
      </div>
      {g.phase === 'end' && g.summary && <EndSeason />}
      {g.phase === 'sacked' && <Sacked />}
      <Moments />
      <PlayerSheet pid={playerId} onClose={() => setPlayerId(null)} />
      <NegotiationSheet pid={talkId} onClose={() => setTalkId(null)} />
      <Confirm state={confirmState} close={() => setConfirm(null)} />
      <Toasts items={toasts} />
    </Ctx.Provider>
  );
}

function boot() {
  const root = createRoot(document.getElementById('root'));
  const start = (hot) => root.render(<App initial={hot && hot.v >= 4 && hot.user ? hydrate(hot) : load()} />);
  if (window.claude?.hot?.ready) window.claude.hot.ready(start);
  else start(window.claude?.hot?.data ?? null);
}
boot();
