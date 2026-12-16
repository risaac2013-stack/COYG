import React, { useState } from 'react';
import { DRILLS } from '../data.js';
import { useGame, Crest, Btn, Panel, Panes, Spark, Bar, Empty, Seg, moodColor } from './kit.jsx';
import { userClub, table, userPos, squadOf, handleRequest, simWeek, isWindow, windowName, windowLabel, wageBill, sessionOf, SESSION } from '../game.js';
import { todayMatch, nextUserMatch, userMatchOn, fmtDate, dow, uclTable } from '../comps.js';
import { LEAGUES, SIM_LEAGUES } from '../clubs.js';
import { money, avg } from '../util.js';
import { OfferCard } from './Transfers.jsx';

export function FormDots({ form }) {
  return (
    <span className="inline-flex gap-0.5">
      {form.map((f, i) => <span key={i} className={`w-4 h-4 rounded-full grid place-items-center text-[9px] font-extrabold ${f === 'V' ? 'bg-yellow text-navy' : f === 'N' ? 'bg-cream/25 text-cream' : 'bg-red text-cream'}`}>{f}</span>)}
    </span>
  );
}

function zoneOf(lg, pos, n) {
  const L = LEAGUES[lg];
  if (L.tier === 2 && pos <= L.auto) return 'up';
  if (L.tier === 2 && L.playoff && pos >= L.playoff[0] && pos <= L.playoff[1]) return 'po';
  if (L.rel && pos > n - L.rel) return 'down';
  return null;
}
const ZONE_BAR = { up: 'bg-yellow', po: 'bg-cream/60', down: 'bg-red' };

export function TableView({ g, lg, rows: given, zones = true, highlight, full }) {
  const t = given || table(g, lg);
  const cols = full ? 'grid-cols-[20px_minmax(0,1fr)_22px_22px_22px_22px_30px_28px]' : 'grid-cols-[18px_minmax(0,1fr)_22px_30px_26px]';
  const wide = full ? '' : 'hidden';
  return (
    <div className="text-[12px]">
      <div className={`grid ${cols} gap-1 px-2 h-6 items-center th`}>
        <span>#</span><span>Club</span><span className="text-right">J</span><span className={`text-right ${wide}`}>G</span><span className={`text-right ${wide}`}>N</span><span className={`text-right ${wide}`}>P</span><span className="text-right">Diff</span><span className="text-right">Pts</span>
      </div>
      {t.map((r, i) => {
        const c = g.clubs[r.cid];
        const z = zones && lg ? zoneOf(lg, i + 1, t.length) : null;
        const me = r.cid === g.user;
        const hl = highlight?.includes(r.cid);
        return (
          <div key={r.cid} className={`relative grid ${cols} gap-1 items-center px-2 h-7 rounded-[6px] ${me ? 'bg-cream text-navy font-extrabold' : hl ? 'bg-tile' : i % 2 ? '' : 'bg-deep/30'}`}>
            {z && <span className={`absolute left-0 top-1 bottom-1 w-[3px] rounded-r ${ZONE_BAR[z]}`} />}
            <span className={`tabular-nums ${me ? '' : 'text-muted'}`}>{i + 1}</span>
            <span className="flex items-center gap-1.5 min-w-0"><Crest club={c} size={16} /><span className="truncate font-semibold">{c.name}</span></span>
            <span className="text-right tabular-nums opacity-70">{r.p}</span>
            <span className={`text-right tabular-nums opacity-70 ${wide}`}>{r.w}</span>
            <span className={`text-right tabular-nums opacity-70 ${wide}`}>{r.d}</span>
            <span className={`text-right tabular-nums opacity-70 ${wide}`}>{r.l}</span>
            <span className="text-right tabular-nums">{r.gd > 0 ? '+' : ''}{r.gd}</span>
            <span className="text-right tabular-nums font-extrabold">{r.pts}</span>
          </div>
        );
      })}
    </div>
  );
}

// Mode démo : l'ordinateur joue à votre place
export function DemoCard() {
  const { g, replace, toast } = useGame();
  const [busy, setBusy] = useState(null);
  const run = async (kind) => {
    let d = structuredClone(g);
    const s0 = d.season;
    let n = 0;
    const done = (x) => kind === 'week' ? n >= 1
      : kind === 'season' ? (x.phase === 'end' || x.phase === 'sacked')
      : (x.season >= s0 + 3 && x.phase !== 'end') || x.phase === 'sacked';
    setBusy(0);
    while (!done(d) && n < 800) {
      simWeek(d);
      n++;
      if (n % 3 === 0) {
        d.pops = []; replace(d); d = structuredClone(d);
        const W = d.weeks || 38;
        setBusy(kind === 'multi' ? Math.min(99, Math.round(((d.season - s0) * W + d.md) / (3 * W) * 100)) : Math.round(d.md / W * 100));
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    d.pops = [];
    replace(d);
    setBusy(null);
    const h = d.history.slice(-3).map((x) => `${x.label} : ${x.pos}e en ${LEAGUES[x.lg].short}`).join(' · ');
    if (kind !== 'week') toast(h || 'Simulation terminée', 'good');
  };
  return (
    <div>
      <p className="text-[13px] text-muted leading-snug">L'ordinateur décide à votre place : compo, offres, prolongations.</p>
      {busy != null ? (
        <div className="mt-3"><Bar value={busy} color="bg-yellow" h={6} /><div className="text-[12px] text-muted mt-1 font-semibold">{busy} %</div></div>
      ) : (
        <div className="grid grid-cols-3 gap-2 mt-3">
          <Btn small kind="ghost" onClick={() => run('week')}>Une semaine</Btn>
          <Btn small kind="ghost" onClick={() => run('season')}>Fin de saison</Btn>
          <Btn small onClick={() => run('multi')}>3 saisons</Btn>
        </div>
      )}
    </div>
  );
}

const ACTION_LABEL = { promise: 'Promettre du temps de jeu', list: 'Le mettre en vente', refuse: 'Refuser' };

function Inbox() {
  const { g, act, toast, openTalk } = useGame();
  const [open, setOpen] = useState(null);
  if (!g.inbox.length) return <Empty title="Rien de neuf" />;
  const markRead = (id) => act((d) => { const x = d.inbox.find((y) => y.id === id); if (x) x.read = true; });
  return (
    <div className="space-y-px">
      {g.inbox.slice(0, 40).map((m) => {
        const offer = m.offerId && g.offers.find((o) => o.id === m.offerId);
        const pending = (offer && offer.status === 'open') || (m.actions && !m.done);
        const isOpen = open === m.id || (pending && !m.read);
        return (
          <div key={m.id} className={`rounded-[8px] ${isOpen ? 'bg-surface' : ''}`}>
            <button className="w-full flex items-start gap-2 px-2 py-1.5 text-left" onClick={() => { setOpen(open === m.id ? null : m.id); if (!m.read && !pending) markRead(m.id); }}>
              <span className={`mt-[6px] w-1.5 h-1.5 rounded-full shrink-0 ${m.read ? 'bg-transparent' : m.bad ? 'bg-red' : 'bg-yellow'}`} />
              <span className="min-w-0 flex-1">
                <span className={`block text-[13px] leading-snug truncate ${m.read ? 'text-cream/70 font-semibold' : 'font-extrabold'}`}>{m.title}</span>
                {!isOpen && <span className="block text-[12px] text-muted truncate">{m.body}</span>}
              </span>
              <span className="text-[10px] text-muted font-bold shrink-0 mt-0.5">{fmtDate(g, m.day ?? 0, { day: 'numeric', month: 'short' })}</span>
            </button>
            {isOpen && (
              <div className="px-2 pb-2 pl-[22px]">
                <p className="text-[13px] text-cream/80 leading-snug whitespace-pre-line">{m.body}</p>
                {offer && offer.status === 'open' && <div className="mt-2"><OfferCard o={offer} compact /></div>}
                {m.pid && g.talks[m.pid] && <Btn small kind="ghost" className="mt-2" onClick={() => { markRead(m.id); openTalk(m.pid); }}>Ouvrir la discussion</Btn>}
                {m.actions && !m.done && (
                  <div className="flex gap-1.5 mt-2 flex-wrap">
                    {m.actions.map((a) => <Btn key={a} small kind={a === 'refuse' ? 'danger' : 'ghost'} onClick={() => { const r = act((d) => handleRequest(d, m.id, a)); toast(r); }}>{ACTION_LABEL[a]}</Btn>)}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function News() {
  const { g } = useGame();
  if (!g.news.length) return <Empty title="Calme plat" />;
  return <div>{g.news.slice(0, 30).map((n) => <div key={n.id} className="flex gap-2 px-2 py-1.5 text-[13px] leading-snug"><Spark size={12} className="mt-1 shrink-0" /><span className="flex-1">{n.text}</span>{n.day != null && <span className="text-[10px] text-muted font-bold shrink-0 mt-0.5">{fmtDate(g, n.day, { day: 'numeric', month: 'short' })}</span>}</div>)}</div>;
}

function MatchCard({ m }) {
  const { g, setTab } = useGame();
  const uc = userClub(g);
  if (!m) return <div className="rounded-[10px] bg-tile p-3 text-[13px] font-semibold">Plus de match cette saison.</div>;
  const opp = g.clubs[m.home_ ? m.away : m.home];
  const t = m.comp === 'league' ? table(g, uc.lg) : null;
  const oi = t ? t.findIndex((r) => r.cid === opp.id) : -1;
  const days = m.day - g.day;
  return (
    <div className={`rounded-[10px] p-3 ${days === 0 ? 'bg-red' : 'bg-tile'}`}>
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-cream/80"><span className="truncate">{m.label}</span><span className="shrink-0">{days === 0 ? "Aujourd'hui" : days === 1 ? 'Demain' : `${fmtDate(g, m.day)} · J-${days}`}</span></div>
      <div className="flex items-center gap-2.5 mt-2">
        <Crest club={opp} size={34} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-[18px] leading-none truncate">{opp.name}</div>
          <div className="text-[12px] text-cream/75 font-semibold mt-1">{m.home_ ? 'À domicile' : 'À l\'extérieur'}{oi >= 0 && g.phase === 'season' ? ` · ${oi + 1}e` : ''}</div>
        </div>
        {oi >= 0 && t[oi].form.length ? <FormDots form={t[oi].form.slice(-5)} /> : null}
      </div>
      <div className="flex gap-1.5 mt-2.5">
        {days === 0 ? <Btn small kind="cream" className="flex-1" onClick={() => setTab('match')}>Aller au match</Btn>
          : <Btn small kind="ghost" className="flex-1" onClick={() => setTab('tactic')}>Préparer le onze</Btn>}
      </div>
    </div>
  );
}

function WeekStrip() {
  const { g } = useGame();
  const start = g.day - dow(g.day);
  return (
    <div className="mt-2 space-y-px">
      {Array.from({ length: 7 }, (_, i) => {
        const day = start + i;
        const m = g.phase === 'season' || day >= 14 ? userMatchOn({ ...g, phase: 'season' }, day) : null;
        const s = sessionOf(g, day);
        const today = day === g.day;
        const opp = m && g.clubs[m.home_ ? m.away : m.home];
        return (
          <div key={i} className={`flex items-center gap-2 h-7 px-2 rounded-[6px] text-[12px] ${today ? 'bg-cream text-navy font-extrabold' : day < g.day ? 'opacity-45' : ''}`}>
            <span className="w-[58px] shrink-0 font-bold capitalize">{fmtDate(g, day, { weekday: 'short', day: 'numeric' })}</span>
            {m ? (
              <span className="flex items-center gap-1.5 min-w-0 flex-1">
                <span className="text-[10px] font-extrabold px-1.5 py-px rounded-full bg-red text-cream shrink-0">{m.short || m.label.split(' · ')[0]}</span>
                <span className="truncate font-bold">{m.home_ ? '' : '@ '}{opp.name}</span>
                {m.res && <span className="ml-auto tabular-nums font-extrabold whitespace-nowrap shrink-0">{m.res.hg}-{m.res.ag}</span>}
              </span>
            ) : <span className={`flex-1 ${today ? '' : s === 'repos' ? 'text-muted' : 'text-cream/75'}`}>{s === 'train' && g.training.plan?.[i] ? `Séance ${DRILLS[g.training.plan[i]].label.toLowerCase()}${g.training.plan[i] === 'tactique' ? ` (${g.training.drill || g.tactic.formation})` : ''}` : SESSION[s].label}</span>}
          </div>
        );
      })}
    </div>
  );
}

function Kpi({ label, value, color, tone = 'bg-deep' }) {
  return (
    <div className={`rounded-[10px] px-2 py-1.5 min-w-0 ${tone}`}>
      <div className={`text-[10px] font-bold uppercase ${tone === 'bg-yellow' ? 'text-navy/70' : 'text-muted'}`}>{label}</div>
      <div className="font-display text-[18px] leading-none mt-0.5 truncate" style={color ? { color } : undefined}>{value}</div>
    </div>
  );
}

export function Home() {
  const { g, act } = useGame();
  const uc = userClub(g);
  const [box, setBox] = useState('msg');
  const [tlg, setTlg] = useState(uc.lg);
  const sq = squadOf(g, g.user);
  const mor = avg(sq.map((p) => p.mor));
  const pos = userPos(g);
  const target = g.board.objTarget;
  const bill = wageBill(g, g.user);
  const m = todayMatch(g) || nextUserMatch(g);
  const unread = g.inbox.filter((x) => !x.read).length;
  const status = g.phase === 'pre' ? null : pos <= target ? ['Dans les clous', 'bg-yellow text-navy'] : pos <= target + 2 ? ['Ça se joue', 'bg-cream text-navy'] : ['En retard', 'bg-red text-cream'];

  const week = (
    <Panel title="Cette semaine" right={<span className="text-muted font-semibold">{isWindow(g) ? `Mercato ouvert ${windowLabel(g)}` : `Mercato ${windowLabel(g)}`}</span>}>
      <MatchCard m={m} />
      <WeekStrip />
      <div className="grid grid-cols-4 gap-1.5 mt-2">
        <Kpi label="Rang" value={g.phase === 'pre' ? '–' : `${pos}e`} tone="bg-yellow" />
        <Kpi label="Direction" value={Math.round(g.board.conf)} color={moodColor(g.board.conf)} />
        <Kpi label="Moral" value={Math.round(mor)} color={moodColor(mor)} />
        <Kpi label="Achats" value={money(uc.tBudget)} />
      </div>
      <div className="flex items-center gap-2 mt-2 text-[12px]">
        <span className="text-muted font-semibold truncate flex-1">Objectif : <span className="text-cream">{g.board.objLabel}</span></span>
        {status && <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${status[1]}`}>{status[0]}</span>}
      </div>
      <div className="flex items-center gap-2 mt-1.5 text-[12px] text-muted font-semibold">
        <span className="shrink-0">Salaires</span><Bar value={bill} max={uc.wCap} h={5} color={bill > uc.wCap ? 'bg-red' : 'bg-cream'} className="flex-1" /><span className="shrink-0 tabular-nums">{money(bill)} / {money(uc.wCap)}</span>
      </div>
      {g.ffp.ban && <div className="mt-1.5 text-[12px] font-extrabold text-red">Interdit de recruter cet été (FFP).</div>}
    </Panel>
  );

  const msgs = (
    <Panel title="Messages" body="p-1"
      right={<Seg small value={box} onChange={setBox} options={[['msg', unread ? `Boîte · ${unread}` : 'Boîte'], ['news', 'Actu']]} />}>
      {box === 'msg' && unread > 1 && <div className="flex justify-end px-1"><button className="text-muted font-bold text-[11px] h-6 px-1" onClick={() => act((d) => { d.inbox.forEach((x) => { if (!(x.actions && !x.done) && !(x.offerId && d.offers.find((o) => o.id === x.offerId)?.status === 'open')) x.read = true; }); })}>Tout marquer lu</button></div>}
      {box === 'msg' ? <Inbox /> : <News />}
    </Panel>
  );

  const ucl = g.comps?.ucl;
  const standings = (
    <Panel title="Classement" body="p-1"
      right={<select value={tlg} onChange={(e) => setTlg(e.target.value)} aria-label="Championnat" className="h-7 max-w-[124px] rounded-full px-2 text-[12px] font-bold bg-deep text-cream border-0">
        {SIM_LEAGUES.map((k) => <option key={k} value={k}>{LEAGUES[k].name}</option>)}
        {ucl && <option value="ucl">Ligue des champions</option>}
      </select>}>
      {tlg === 'ucl' ? <TableView g={g} rows={uclTable(g)} zones={false} /> : <TableView g={g} lg={tlg} />}
      {g.ffp.deduction && tlg === uc.lg ? <div className="text-[11px] text-muted px-2 mt-1">Vous : −{g.ffp.deduction} pts (fair-play financier)</div> : null}
    </Panel>
  );

  return <Panes cols="minmax(0,1fr) minmax(0,1.1fr) minmax(0,1.05fr)" items={[
    { k: 'week', label: 'Semaine', node: week },
    { k: 'msg', label: unread ? `Messages · ${unread}` : 'Messages', node: msgs },
    { k: 'table', label: 'Classement', node: standings },
  ]} />;
}
