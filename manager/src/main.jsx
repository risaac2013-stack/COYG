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
import { userClub, yearLabel, isWindow } from './game.js';
import { money } from './util.js';
import { DIVISIONS, ROUNDS } from './data.js';

const KEY = 'vestiaire-carriere-v1';
function load() {
  try {
    const s = localStorage.getItem(KEY);
    if (!s) return null;
    const g = JSON.parse(s);
    return g && g.v >= 2 && g.user ? g : null;
  } catch { return null; }
}

const TABS = [
  ['home', 'Accueil', 'home'], ['squad', 'Effectif', 'squad'], ['tactic', 'Tactique', 'tactic'],
  ['match', 'Match', 'match'], ['transfer', 'Transferts', 'transfer'], ['club', 'Club', 'club'],
];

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
      try { localStorage.setItem(KEY, JSON.stringify(g)); setSaved(true); } catch { /* stockage indisponible */ }
    }, 350);
    return () => clearTimeout(t);
  }, [g]);
  useEffect(() => { try { localStorage.setItem(KEY + '-tab', tab); } catch {} }, [tab]);
  useEffect(() => { window.claude?.hot?.snapshot?.(() => gRef.current); }, []);

  const confirm = (title, text, onOk, opts = {}) => setConfirm({ title, text, onOk, ...opts });
  const ctx = { g, act, replace, toast, confirm, openPlayer: setPlayerId, openTalk: setTalkId, tab, setTab, live, setLive };

  if (!g) return (
    <Ctx.Provider value={ctx}>
      <Setup onStart={(ng) => { replace(ng); setTab('home'); }} />
      <Toasts items={toasts} />
    </Ctx.Provider>
  );

  const uc = userClub(g);
  const unread = g.inbox.filter((m) => !m.read).length;
  const openOffers = g.offers.filter((o) => o.status === 'open').length;
  const phaseTxt = g.phase === 'pre' ? 'Pré-saison' : g.phase === 'season' ? `J${g.md + 1}/${ROUNDS}` : g.phase === 'end' ? 'Fin de saison' : 'Sans club';
  const Screen = { home: Home, squad: Squad, tactic: Tactics, match: MatchTab, transfer: Transfers, club: Club }[tab];

  return (
    <Ctx.Provider value={ctx}>
      <div className="app mx-auto max-w-[480px] min-h-full flex flex-col bg-night">
        <header className="sticky top-0 z-30 bg-night/95 backdrop-blur border-b border-line px-4 pt-[max(10px,env(safe-area-inset-top))] pb-2.5 flex items-center gap-3">
          <Crest club={uc} size={34} />
          <div className="min-w-0 flex-1">
            <div className="font-display text-[19px] font-bold leading-tight truncate">{uc.name}</div>
            <div className="text-[13px] text-muted truncate">{DIVISIONS[uc.div].name} · {yearLabel(g)} · {phaseTxt}{isWindow(g) ? ' · Mercato ouvert' : ''}</div>
          </div>
          <div className="text-right">
            <div className={`font-display text-[17px] font-bold tabular-nums ${uc.balance < 0 ? 'text-red' : 'text-ink'}`}>{money(uc.balance)}</div>
            <div className="text-[12px] text-muted flex items-center justify-end gap-1"><span className={`inline-block w-1.5 h-1.5 rounded-full ${saved ? 'bg-pitch' : 'bg-amber'}`} />{saved ? 'Sauvegardé' : 'Sauvegarde…'}</div>
          </div>
        </header>
        <main className="flex-1 px-4 pb-28 pt-3">
          <Screen key={tab} />
        </main>
        <nav className="fixed bottom-0 inset-x-0 z-30">
          <div className="mx-auto max-w-[480px] bg-[#0d131b]/95 backdrop-blur border-t border-line grid grid-cols-6 pb-[max(6px,env(safe-area-inset-bottom))]">
            {TABS.map(([k, label, icon]) => {
              const badge = k === 'home' ? unread : k === 'transfer' ? openOffers : k === 'match' && live ? '•' : 0;
              return (
                <button key={k} onClick={() => setTab(k)} className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[58px] text-[11px] font-semibold ${tab === k ? 'text-pitch' : 'text-muted'}`} aria-current={tab === k ? 'page' : undefined}>
                  <Icon name={icon} size={22} />
                  {label}
                  {badge ? <span className="absolute top-1.5 right-[22%] min-w-[17px] h-[17px] px-1 rounded-full bg-red text-white text-[10px] grid place-items-center">{badge}</span> : null}
                  {tab === k && <span className="absolute top-0 inset-x-5 h-[3px] rounded-b bg-pitch" />}
                </button>
              );
            })}
          </div>
        </nav>
      </div>
      {g.phase === 'end' && g.summary && <EndSeason />}
      {g.phase === 'sacked' && <Sacked />}
      <PlayerSheet pid={playerId} onClose={() => setPlayerId(null)} />
      <NegotiationSheet pid={talkId} onClose={() => setTalkId(null)} />
      <Confirm state={confirmState} close={() => setConfirm(null)} />
      <Toasts items={toasts} />
    </Ctx.Provider>
  );
}

function boot() {
  const root = createRoot(document.getElementById('root'));
  const start = (hot) => root.render(<App initial={hot && hot.v >= 2 && hot.user ? hot : load()} />);
  if (window.claude?.hot?.ready) window.claude.hot.ready(start);
  else start(window.claude?.hot?.data ?? null);
}
boot();
