import React, { useState } from 'react';
import { useGame, Card, Crest, Ring, Title, Btn, Sheet, Seg, Icon, moodColor, Bar, Empty } from './kit.jsx';
import { userClub, table, userPos, nextFixture, OBJ, squadOf, launchSeason, handleRequest, simWeek, isWindow, windowName, yearLabel, wageBill } from '../game.js';
import { DIVISIONS, ROUNDS, PROMO, TEAMS_PER_DIV } from '../data.js';
import { money, avg } from '../util.js';
import { OfferCard } from './Transfers.jsx';

export function FormDots({ form }) {
  return (
    <span className="inline-flex gap-1">
      {form.map((f, i) => <span key={i} className={`w-5 h-5 rounded-md grid place-items-center text-[11px] font-bold ${f === 'V' ? 'bg-pitch text-night' : f === 'N' ? 'bg-white/20 text-ink' : 'bg-red text-white'}`}>{f}</span>)}
    </span>
  );
}

export function TableView({ g, di, compact }) {
  const t = table(g, di);
  const idx = t.findIndex((r) => r.cid === g.user);
  let rows = t.map((r, i) => ({ ...r, pos: i + 1 }));
  if (compact && idx >= 0) { const s = Math.max(0, Math.min(t.length - 5, idx - 2)); rows = rows.slice(s, s + 5); }
  return (
    <div className="rounded-2xl bg-surface border border-line overflow-hidden">
      <div className="grid grid-cols-[28px_1fr_32px_40px_40px] gap-2 px-3 py-2 text-[12px] text-muted border-b border-line">
        <span>#</span><span>Club</span><span className="text-right">J</span><span className="text-right">Diff</span><span className="text-right">Pts</span>
      </div>
      {rows.map((r) => {
        const c = g.clubs[r.cid];
        const zone = di > 0 && r.pos <= PROMO ? 'border-l-pitch' : di < g.divs.length - 1 && r.pos > TEAMS_PER_DIV - PROMO ? 'border-l-red' : 'border-l-transparent';
        return (
          <div key={r.cid} className={`grid grid-cols-[28px_1fr_32px_40px_40px] gap-2 items-center px-3 py-2 border-l-[3px] ${zone} ${r.cid === g.user ? 'bg-pitch/10' : ''}`}>
            <span className="font-display font-bold tabular-nums text-muted">{r.pos}</span>
            <span className="flex items-center gap-2 min-w-0"><Crest club={c} size={20} /><span className={`truncate text-[14px] ${r.cid === g.user ? 'font-bold text-pitch' : ''}`}>{c.name}</span></span>
            <span className="text-right tabular-nums text-[14px] text-muted">{r.p}</span>
            <span className="text-right tabular-nums text-[14px]">{r.gd > 0 ? '+' : ''}{r.gd}</span>
            <span className="text-right tabular-nums font-display font-bold">{r.pts}</span>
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
    while (!stop(d) && guard < 400) {
      simWeek(d);
      guard++;
      if (guard % 6 === 0) {
        replace(d); d = structuredClone(d);
        setBusy(kind === 'multi' ? Math.min(99, Math.round(((d.season - startSeason) * 24 + d.md) / 72 * 100)) : Math.round(d.md / ROUNDS * 100));
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    replace(d);
    setBusy(null);
    const h = d.history.slice(-3).map((x) => `${x.label} : ${x.pos}e (${DIVISIONS[x.div].short})`).join(' · ');
    if (kind !== 'week') toast(h || 'Simulation terminée', 'good');
  };
  return (
    <Card>
      <div className="flex items-center gap-2"><Icon name="fast" className="text-sky" /><div className="font-display text-lg font-bold">Mode démo accéléré</div></div>
      <p className="text-[13px] text-muted mt-1">L'IA prend vos décisions (composition, offres, prolongations) pour tester la carrière rapidement.</p>
      {busy != null ? (
        <div className="mt-3"><Bar value={busy} color="bg-sky" h={8} /><div className="text-[13px] text-muted mt-1">Simulation… {busy}%</div></div>
      ) : (
        <div className="grid grid-cols-3 gap-2 mt-3">
          <Btn small kind="ghost" onClick={() => run('week')}>1 semaine</Btn>
          <Btn small kind="ghost" onClick={() => run('season')}>Fin de saison</Btn>
          <Btn small kind="blue" onClick={() => run('multi')}>+3 saisons</Btn>
        </div>
      )}
    </Card>
  );
}

function Inbox() {
  const { g, act, toast } = useGame();
  const [all, setAll] = useState(false);
  const msgs = all ? g.inbox : g.inbox.slice(0, 6);
  if (!g.inbox.length) return <Empty title="Boîte vide" text="Les messages du board, des agents et du staff apparaîtront ici." />;
  return (
    <div className="space-y-2">
      {msgs.map((m) => {
        const offer = m.offerId && g.offers.find((o) => o.id === m.offerId);
        return (
          <div key={m.id} onClick={() => !m.read && act((d) => { const x = d.inbox.find((y) => y.id === m.id); if (x) x.read = true; })}
            className={`rounded-2xl border p-3 ${m.read ? 'bg-surface border-line' : 'bg-surface2 border-sky/40'}`}>
            <div className="flex items-start gap-2">
              <span className={`mt-1 w-2 h-2 rounded-full shrink-0 ${m.bad ? 'bg-red' : m.good ? 'bg-pitch' : m.type === 'board' ? 'bg-amber' : 'bg-sky'}`} />
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-[15px]">{m.title}</div>
                <p className="text-[14px] text-muted leading-snug mt-0.5">{m.body}</p>
                <div className="text-[12px] text-muted/70 mt-1">{m.md === 0 ? 'Pré-saison' : `Semaine ${m.md}`}</div>
              </div>
            </div>
            {offer && offer.status === 'open' && <div className="mt-2"><OfferCard o={offer} compact /></div>}
            {m.actions && !m.done && (
              <div className="flex gap-2 mt-2 flex-wrap">
                {m.actions.map((a) => (
                  <Btn key={a} small kind={a === 'refuse' ? 'danger' : 'ghost'} onClick={(e) => { e.stopPropagation(); const r = act((d) => handleRequest(d, m.id, a)); toast(r); }}>
                    {{ promise: 'Promettre du temps de jeu', list: 'Le placer sur la liste', refuse: 'Refuser' }[a]}
                  </Btn>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {g.inbox.length > 6 && <button className="w-full min-h-[44px] text-sky text-sm font-semibold" onClick={() => setAll(!all)}>{all ? 'Réduire' : `Voir les ${g.inbox.length} messages`}</button>}
      {g.inbox.some((m) => !m.read) && <button className="w-full min-h-[40px] text-muted text-[13px]" onClick={() => act((d) => d.inbox.forEach((m) => (m.read = true)))}>Tout marquer comme lu</button>}
    </div>
  );
}

export function Home() {
  const { g, act, setTab, toast } = useGame();
  const [tableOpen, setTableOpen] = useState(false);
  const [tdiv, setTdiv] = useState(userClub(g).div);
  const uc = userClub(g);
  const sq = squadOf(g, g.user);
  const mor = avg(sq.map((p) => p.mor));
  const pos = userPos(g);
  const t = table(g, uc.div);
  const me = t.find((r) => r.cid === g.user);
  const f = nextFixture(g);
  const opp = f ? g.clubs[f.home_ ? f.away : f.home] : null;
  const oppRow = opp ? t.find((r) => r.cid === opp.id) : null;
  const obj = OBJ[g.board.obj];
  const bill = wageBill(g, g.user);

  return (
    <div className="fade-in">
      {/* Prochain rendez-vous */}
      <div className="rounded-3xl overflow-hidden border border-line bg-gradient-to-br from-[#123a2a] via-[#0f2a22] to-surface relative">
        <div className="absolute inset-0 opacity-[.07] pitch-stripes" />
        <div className="relative p-4">
          {g.phase === 'pre' && (
            <>
              <div className="text-[13px] text-pitch font-semibold">Pré-saison {yearLabel(g)}</div>
              <div className="font-display text-[30px] font-bold leading-tight mt-1">Préparez la saison</div>
              <p className="text-[14px] text-muted mt-1">Mercato d'été ouvert. Réglez votre tactique, recrutez, puis lancez la première journée.</p>
              {opp && <div className="flex items-center gap-2 mt-3 text-[14px]"><span className="text-muted">J1 :</span><Crest club={opp} size={22} /><span className="font-semibold">{opp.name}</span><span className="text-muted">({f.home_ ? 'dom.' : 'ext.'})</span></div>}
              <div className="flex gap-2 mt-4">
                <Btn className="flex-1" onClick={() => { act((d) => launchSeason(d)); toast('La saison est lancée !', 'good'); setTab('match'); }}>Lancer la saison</Btn>
                <Btn kind="ghost" onClick={() => setTab('transfer')}>Mercato</Btn>
              </div>
            </>
          )}
          {g.phase === 'season' && opp && (
            <>
              <div className="text-[13px] text-pitch font-semibold">Journée {g.md + 1} sur {ROUNDS} · {f.home_ ? 'à domicile' : 'à l\'extérieur'}</div>
              <div className="flex items-center gap-3 mt-3">
                <div className="flex-1 flex flex-col items-center text-center min-w-0"><Crest club={f.home_ ? uc : opp} size={52} /><div className="text-[14px] font-semibold mt-1 truncate w-full">{(f.home_ ? uc : opp).name}</div></div>
                <div className="font-display text-[26px] font-bold text-muted">VS</div>
                <div className="flex-1 flex flex-col items-center text-center min-w-0"><Crest club={f.home_ ? opp : uc} size={52} /><div className="text-[14px] font-semibold mt-1 truncate w-full">{(f.home_ ? opp : uc).name}</div></div>
              </div>
              {oppRow && <div className="flex items-center justify-center gap-2 mt-2 text-[13px] text-muted">Adversaire {t.indexOf(oppRow) + 1}e · <FormDots form={oppRow.form} /></div>}
              <Btn className="w-full mt-4" onClick={() => setTab('match')}>Préparer le match</Btn>
            </>
          )}
          {g.phase === 'end' && <div className="font-display text-2xl font-bold">Saison terminée</div>}
        </div>
      </div>

      {/* Indicateurs */}
      <div className="grid grid-cols-4 gap-2 mt-3">
        <div className="rounded-2xl bg-surface border border-line py-3 flex flex-col items-center">
          <div className="font-display text-[30px] font-bold leading-none">{g.phase === 'pre' ? '–' : pos}<span className="text-[14px] text-muted">{g.phase === 'pre' ? '' : 'e'}</span></div>
          <div className="text-[13px] text-muted mt-2">Classement</div>
        </div>
        <div className="rounded-2xl bg-surface border border-line py-2 grid place-items-center"><Ring value={mor} size={52} color={moodColor(mor)} sub="Vestiaire" /></div>
        <div className="rounded-2xl bg-surface border border-line py-2 grid place-items-center"><Ring value={g.board.conf} size={52} color={moodColor(g.board.conf)} sub="Board" /></div>
        <div className="rounded-2xl bg-surface border border-line py-3 flex flex-col items-center justify-center">
          <div className="font-display text-[19px] font-bold leading-none">{money(uc.tBudget)}</div>
          <div className="text-[13px] text-muted mt-2 text-center">Budget transf.</div>
        </div>
      </div>

      {/* Objectif */}
      <Card className="mt-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[13px] text-muted">Objectif du board</div>
            <div className="font-semibold">{obj.label}</div>
          </div>
          {g.phase !== 'pre' && <div className={`text-[13px] font-semibold ${pos <= obj.target ? 'text-pitch' : pos <= obj.target + 2 ? 'text-amber' : 'text-red'}`}>{pos <= obj.target ? 'En bonne voie' : pos <= obj.target + 2 ? 'Juste' : 'En retard'}</div>}
        </div>
        <div className="flex items-center gap-3 mt-3 text-[13px] text-muted">
          <span className="flex-1">Masse salariale {money(bill)} / {money(uc.wCap)} par sem.</span>
          <span>{isWindow(g) ? `Mercato d'${windowName(g)} ouvert` : 'Mercato fermé'}</span>
        </div>
        <Bar value={bill} max={uc.wCap} className="mt-1.5" color={bill > uc.wCap ? 'bg-red' : bill > uc.wCap * 0.94 ? 'bg-amber' : 'bg-pitch'} />
        {g.ffp.ban && <div className="mt-2 text-[13px] text-red font-semibold">Interdiction de recrutement (sanction FFP)</div>}
      </Card>

      <Title right={<button className="text-sky text-[14px] font-semibold min-h-[40px]" onClick={() => setTableOpen(true)}>Classement complet</button>}>{DIVISIONS[uc.div].name}</Title>
      <TableView g={g} di={uc.div} compact />
      {me && me.form.length > 0 && <div className="flex items-center gap-2 mt-2 px-1 text-[13px] text-muted">Forme récente <FormDots form={me.form} /></div>}

      <Title>Messages</Title>
      <Inbox />

      <Title>Actualité des championnats</Title>
      {g.news.length ? (
        <div className="rounded-2xl bg-surface border border-line divide-y divide-line">
          {g.news.slice(0, 6).map((n) => <div key={n.id} className="px-3 py-2.5 text-[14px] leading-snug">{n.text}</div>)}
        </div>
      ) : <Empty title="Rien pour l'instant" text="Transferts et changements d'entraîneurs des clubs adverses s'afficheront ici." />}

      <div className="mt-6"><DemoCard /></div>

      <Sheet open={tableOpen} onClose={() => setTableOpen(false)} title="Classements" full>
        <Seg small value={tdiv} onChange={setTdiv} options={DIVISIONS.map((d) => [d.id, d.short])} />
        <div className="mt-3"><TableView g={g} di={tdiv} /></div>
        <p className="text-[13px] text-muted mt-2">Vert : montée · Rouge : relégation. {g.ffp.deduction ? `Pénalité FFP : −${g.ffp.deduction} pts.` : ''}</p>
      </Sheet>
    </div>
  );
}
