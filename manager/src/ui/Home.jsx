import React, { useState } from 'react';
import { useGame, Card, Crest, Ring, Title, Btn, Sheet, Chip, Spark, Echo, moodColor, Bar, Empty } from './kit.jsx';
import { userClub, table, userPos, nextFixture, squadOf, launchSeason, handleRequest, simWeek, isWindow, windowName, yearLabel, wageBill, leagueOf, windows } from '../game.js';
import { LEAGUES, SIM_LEAGUES } from '../clubs.js';
import { money, avg } from '../util.js';
import { OfferCard } from './Transfers.jsx';

export function FormDots({ form }) {
  return (
    <span className="inline-flex gap-1">
      {form.map((f, i) => <span key={i} className={`w-5 h-5 rounded-full grid place-items-center text-[10px] font-extrabold ${f === 'V' ? 'bg-yellow text-navy' : f === 'N' ? 'bg-cream/25 text-cream' : 'bg-red text-cream'}`}>{f}</span>)}
    </span>
  );
}

// Zones : montée directe, barrages, descente
function zoneOf(lg, pos, n) {
  const L = LEAGUES[lg];
  if (L.tier === 2 && pos <= L.auto) return 'up';
  if (L.tier === 2 && L.playoff && pos >= L.playoff[0] && pos <= L.playoff[1]) return 'po';
  if (L.rel && pos > n - L.rel) return 'down';
  return null;
}
const ZONE_BAR = { up: 'bg-yellow', po: 'bg-cream/60', down: 'bg-red' };

export function TableView({ g, lg, compact }) {
  const t = table(g, lg);
  const idx = t.findIndex((r) => r.cid === g.user);
  let rows = t.map((r, i) => ({ ...r, pos: i + 1 }));
  if (compact) { const s = idx >= 0 ? Math.max(0, Math.min(t.length - 5, idx - 2)) : 0; rows = rows.slice(s, s + 5); }
  return (
    <div className="rounded-tile bg-surface overflow-hidden">
      <div className="grid grid-cols-[30px_1fr_30px_38px_36px] gap-2 px-3.5 py-2.5 eyebrow text-muted">
        <span>#</span><span>Club</span><span className="text-right">J</span><span className="text-right">Diff</span><span className="text-right">Pts</span>
      </div>
      {rows.map((r) => {
        const c = g.clubs[r.cid];
        const z = zoneOf(lg, r.pos, t.length);
        const me = r.cid === g.user;
        return (
          <div key={r.cid} className={`relative grid grid-cols-[30px_1fr_30px_38px_36px] gap-2 items-center px-3.5 py-2 ${me ? 'bg-cream text-navy' : ''}`}>
            {z && <span className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r ${ZONE_BAR[z]}`} />}
            <span className={`font-display text-[16px] tabular-nums ${me ? '' : 'text-muted'}`}>{r.pos}</span>
            <span className="flex items-center gap-2 min-w-0"><Crest club={c} size={22} /><span className={`truncate text-[14px] ${me ? 'font-extrabold' : 'font-semibold'}`}>{c.name}</span></span>
            <span className={`text-right tabular-nums text-[13px] ${me ? 'text-navy/60' : 'text-muted'}`}>{r.p}</span>
            <span className="text-right tabular-nums text-[13px] font-semibold">{r.gd > 0 ? '+' : ''}{r.gd}</span>
            <span className="text-right tabular-nums font-display text-[17px]">{r.pts}</span>
          </div>
        );
      })}
    </div>
  );
}

function DemoCard() {
  const { g, replace, toast } = useGame();
  const [busy, setBusy] = useState(null);
  const run = async (kind) => {
    let d = structuredClone(g);
    const startSeason = d.season;
    let guard = 0;
    const stop = (x) => {
      if (kind === 'week') return guard >= 1;
      if (kind === 'season') return x.phase === 'end' || x.phase === 'sacked';
      return x.season >= startSeason + 3 && x.phase !== 'end';
    };
    setBusy(0);
    while (!stop(d) && guard < 800) {
      simWeek(d);
      guard++;
      if (guard % 4 === 0) {
        replace(d); d = structuredClone(d);
        const W = d.weeks || 38;
        setBusy(kind === 'multi' ? Math.min(99, Math.round(((d.season - startSeason) * W + d.md) / (3 * W) * 100)) : Math.round(d.md / W * 100));
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    replace(d);
    setBusy(null);
    const h = d.history.slice(-3).map((x) => `${x.label} : ${x.pos}e en ${LEAGUES[x.lg].short}`).join(' · ');
    if (kind !== 'week') toast(h || 'Simulation terminée', 'good');
  };
  return (
    <Card tone="deep">
      <div className="eyebrow text-yellow">Pour tester vite</div>
      <div className="font-display text-[24px] leading-none mt-1.5">Mode démo</div>
      <p className="text-[13px] text-muted mt-2 leading-snug">L'ordinateur fait les choix à votre place : composition, offres, prolongations. Pratique pour voir une carrière défiler.</p>
      {busy != null ? (
        <div className="mt-4"><Bar value={busy} color="bg-yellow" h={8} /><div className="text-[13px] text-muted mt-1.5 font-semibold">On simule… {busy} %</div></div>
      ) : (
        <div className="grid grid-cols-3 gap-2 mt-4">
          <Btn small kind="ghost" onClick={() => run('week')}>Une semaine</Btn>
          <Btn small kind="ghost" onClick={() => run('season')}>Fin de saison</Btn>
          <Btn small kind="primary" onClick={() => run('multi')}>3 saisons</Btn>
        </div>
      )}
    </Card>
  );
}

const ACTION_LABEL = { promise: 'Promettre du temps de jeu', list: 'Le mettre sur la liste', refuse: 'Refuser' };

function Inbox() {
  const { g, act, toast } = useGame();
  const [all, setAll] = useState(false);
  const msgs = all ? g.inbox : g.inbox.slice(0, 6);
  if (!g.inbox.length) return <Empty title="Rien de neuf" text="La direction, les agents et le staff vous écriront ici." />;
  return (
    <div className="space-y-2">
      {msgs.map((m) => {
        const offer = m.offerId && g.offers.find((o) => o.id === m.offerId);
        const dot = m.bad ? 'bg-red' : m.good ? 'bg-yellow' : 'bg-cream/50';
        return (
          <div key={m.id} onClick={() => !m.read && act((d) => { const x = d.inbox.find((y) => y.id === m.id); if (x) x.read = true; })}
            className={`rounded-[20px] p-3.5 ${m.read ? 'bg-surface' : 'bg-tile'}`}>
            <div className="flex items-start gap-2.5">
              {m.read ? <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${dot}`} /> : <Spark size={16} className="mt-0.5" />}
              <div className="min-w-0 flex-1">
                <div className="font-extrabold text-[15px] leading-snug">{m.title}</div>
                <p className="text-[14px] text-cream/75 leading-snug mt-1">{m.body}</p>
                <div className="text-[11px] text-muted mt-1.5 font-semibold">{m.md === 0 ? 'Pré-saison' : `Semaine ${m.md}`}</div>
              </div>
            </div>
            {offer && offer.status === 'open' && <div className="mt-2.5"><OfferCard o={offer} compact /></div>}
            {m.actions && !m.done && (
              <div className="flex gap-2 mt-3 flex-wrap">
                {m.actions.map((a) => (
                  <Btn key={a} small kind={a === 'refuse' ? 'danger' : 'ghost'} onClick={(e) => { e.stopPropagation(); const r = act((d) => handleRequest(d, m.id, a)); toast(r); }}>{ACTION_LABEL[a]}</Btn>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {g.inbox.length > 6 && <button className="w-full min-h-[44px] text-yellow text-[14px] font-bold" onClick={() => setAll(!all)}>{all ? 'Moins' : `Les ${g.inbox.length} messages`}</button>}
      {g.inbox.some((m) => !m.read) && <button className="w-full min-h-[40px] text-muted text-[13px] font-semibold" onClick={() => act((d) => d.inbox.forEach((m) => (m.read = true)))}>Tout marquer comme lu</button>}
    </div>
  );
}

export function Home() {
  const { g, act, setTab, toast } = useGame();
  const [tableOpen, setTableOpen] = useState(false);
  const uc = userClub(g);
  const [tlg, setTlg] = useState(uc.lg);
  const sq = squadOf(g, g.user);
  const mor = avg(sq.map((p) => p.mor));
  const pos = userPos(g);
  const t = table(g, uc.lg);
  const me = t.find((r) => r.cid === g.user);
  const f = nextFixture(g);
  const opp = f ? g.clubs[f.home_ ? f.away : f.home] : null;
  const oppRow = opp ? t.find((r) => r.cid === opp.id) : null;
  const target = g.board.objTarget;
  const bill = wageBill(g, g.user);
  const L = leagueOf(g, uc.id);
  const status = pos <= target ? ['Dans les clous', 'bg-yellow text-navy'] : pos <= target + 2 ? ['Ça se joue', 'bg-cream text-navy'] : ['En retard', 'bg-red text-cream'];

  return (
    <div className="fade-in">
      {/* Prochain rendez-vous */}
      <div className="relative rounded-board bg-red overflow-hidden p-5">
        <Echo className="text-[150px] -right-4 -bottom-8 !text-reddeep">{g.phase === 'pre' ? 'J1' : g.phase === 'season' ? `J${g.md + 1}` : 'Fin'}</Echo>
        <div className="relative">
          {g.phase === 'pre' && (
            <>
              <div className="eyebrow text-cream/80">Pré-saison {yearLabel(g)}</div>
              <div className="font-display text-[40px] leading-[.9] mt-2">On prépare<br />la saison</div>
              <p className="text-[14px] text-cream/85 mt-3 leading-snug max-w-[30ch]">Le mercato d'été est ouvert. Calez l'effectif et la tactique, puis on lance la J1.</p>
              {opp && <div className="flex items-center gap-2 mt-4 text-[14px] font-semibold"><span className="text-cream/70">J1</span><Crest club={opp} size={24} /><span>{opp.name}</span><span className="text-cream/70">{f.home_ ? 'à domicile' : 'à l\'extérieur'}</span></div>}
              <div className="flex gap-2 mt-5">
                <Btn kind="cream" className="flex-1" onClick={() => { act((d) => launchSeason(d)); toast('Saison lancée', 'good'); setTab('match'); }}>Lancer la saison</Btn>
                <Btn kind="ghost" onClick={() => setTab('transfer')}>Mercato</Btn>
              </div>
            </>
          )}
          {g.phase === 'season' && opp && (
            <>
              <div className="eyebrow text-cream/80">Journée {g.md + 1} sur {g.weeks} · {f.home_ ? 'à domicile' : 'à l\'extérieur'}</div>
              <div className="flex items-center gap-3 mt-4">
                <div className="flex-1 flex flex-col items-center text-center min-w-0"><Crest club={f.home_ ? uc : opp} size={58} /><div className="text-[14px] font-extrabold mt-2 truncate w-full">{(f.home_ ? uc : opp).name}</div></div>
                <div className="font-display text-[34px] text-cream/80">VS</div>
                <div className="flex-1 flex flex-col items-center text-center min-w-0"><Crest club={f.home_ ? opp : uc} size={58} /><div className="text-[14px] font-extrabold mt-2 truncate w-full">{(f.home_ ? opp : uc).name}</div></div>
              </div>
              {oppRow && <div className="flex items-center justify-center gap-2 mt-3 text-[13px] font-semibold text-cream/85">{opp.short} est {t.indexOf(oppRow) + 1}e <FormDots form={oppRow.form} /></div>}
              <Btn kind="cream" className="w-full mt-5" onClick={() => setTab('match')}>Préparer le match</Btn>
            </>
          )}
          {g.phase === 'end' && <div className="font-display text-[40px] leading-none">Saison terminée</div>}
        </div>
      </div>

      {/* Indicateurs */}
      <div className="grid grid-cols-[1.1fr_1fr_1fr] gap-2 mt-2">
        <div className="rounded-tile bg-yellow text-navy p-3.5 flex flex-col justify-between">
          <div className="eyebrow text-navy/70">Classement</div>
          <div className="font-display text-[52px] leading-none mt-1">{g.phase === 'pre' ? '–' : pos}<span className="text-[20px]">{g.phase === 'pre' ? '' : 'e'}</span></div>
        </div>
        <div className="rounded-tile bg-surface py-3 grid place-items-center"><Ring value={mor} size={58} color={moodColor(mor)} sub="Vestiaire" /></div>
        <div className="rounded-tile bg-surface py-3 grid place-items-center"><Ring value={g.board.conf} size={58} color={moodColor(g.board.conf)} sub="Direction" /></div>
      </div>

      {/* Objectif et argent */}
      <Card tone="cream" className="mt-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="eyebrow text-navy/60">Ce que veut la direction</div>
            <div className="font-extrabold text-[17px] mt-1 leading-snug">{g.board.objLabel}</div>
          </div>
          {g.phase !== 'pre' && <span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-extrabold ${status[1]}`}>{status[0]}</span>}
        </div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div>
            <div className="eyebrow text-navy/60">Budget transferts</div>
            <div className="font-display text-[24px] leading-none mt-1">{money(uc.tBudget)}</div>
          </div>
          <div>
            <div className="eyebrow text-navy/60">Masse salariale</div>
            <div className="font-display text-[24px] leading-none mt-1">{money(bill)}<span className="text-[13px] font-sans font-bold normal-case text-navy/60"> / {money(uc.wCap)} sem.</span></div>
          </div>
        </div>
        <div className="w-full h-2 rounded-full bg-navy/15 mt-3 overflow-hidden"><div className={`h-full rounded-full ${bill > uc.wCap ? 'bg-red' : 'bg-navy'}`} style={{ width: `${Math.min(100, bill / uc.wCap * 100)}%` }} /></div>
        <div className="flex justify-between mt-2 text-[12px] font-bold text-navy/65">
          <span>{isWindow(g) ? `Mercato d'${windowName(g)} ouvert` : `Mercato fermé · hiver à la J${windows(g).winter[0] + 1}`}</span>
          {g.ffp.ban && <span className="text-reddeep">Recrutement interdit</span>}
        </div>
      </Card>

      <Title right={<button className="text-yellow text-[14px] font-bold min-h-[40px]" onClick={() => { setTlg(uc.lg); setTableOpen(true); }}>Tous les classements</button>}>{L.name}</Title>
      <TableView g={g} lg={uc.lg} compact />
      {me && me.form.length > 0 && <div className="flex items-center gap-2 mt-2.5 px-1 text-[13px] text-muted font-semibold">Vos 5 derniers <FormDots form={me.form} /></div>}

      <Title>Messages</Title>
      <Inbox />

      <Title>Ailleurs</Title>
      {g.news.length ? (
        <div className="rounded-tile bg-surface p-1.5">
          {g.news.slice(0, 7).map((n) => <div key={n.id} className="flex gap-2.5 px-2.5 py-2.5 text-[14px] leading-snug"><Spark size={14} className="mt-1" /><span>{n.text}</span></div>)}
        </div>
      ) : <Empty title="Calme plat" text="Les transferts et les changements de coach des autres clubs arriveront ici." />}

      <div className="mt-7"><DemoCard /></div>

      <Sheet open={tableOpen} onClose={() => setTableOpen(false)} title="Classements" full>
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5 pb-1">
          {SIM_LEAGUES.map((k) => <Chip key={k} active={tlg === k} onClick={() => setTlg(k)}>{LEAGUES[k].name}</Chip>)}
        </div>
        <div className="mt-3"><TableView g={g} lg={tlg} /></div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-[12px] text-muted font-semibold">
          {LEAGUES[tlg].tier === 2 && <span className="flex items-center gap-1.5"><span className="w-3 h-1.5 rounded bg-yellow" />Montée</span>}
          {LEAGUES[tlg].playoff && <span className="flex items-center gap-1.5"><span className="w-3 h-1.5 rounded bg-cream/60" />Barrages</span>}
          <span className="flex items-center gap-1.5"><span className="w-3 h-1.5 rounded bg-red" />Descente</span>
          {g.ffp.deduction && tlg === uc.lg ? <span>Vous : −{g.ffp.deduction} pts (fair-play financier)</span> : null}
        </div>
      </Sheet>
    </div>
  );
}
