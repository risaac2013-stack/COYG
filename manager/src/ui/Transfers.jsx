import React, { useMemo, useState, useEffect } from 'react';
import { useGame, Seg, Chip, Card, Btn, Sheet, Stepper, Empty, Crest, Icon, Title, PosTag, Ovr, Stat, Bar } from './kit.jsx';
import { userClub, wageBill, isWindow, windowName, squadOf, respondOffer } from '../game.js';
import { openTalk, offerClub, offerContract, suggestContract, askingPrice, canRecruit, evaluateContract } from '../market.js';
import { ovr, value, longName, fullName, potStars } from '../player.js';
import { POS_LINE, ROLES, AGENTS, DIVISIONS, WINTER, SUMMER_OPEN_UNTIL } from '../data.js';
import { money } from '../util.js';
import { PlayerRow } from './Squad.jsx';

export function OfferCard({ o, compact }) {
  const { g, act, toast } = useGame();
  const [counter, setCounter] = useState(null);
  const p = g.players[o.pid];
  if (!p) return null;
  const b = g.clubs[o.from];
  const val = value(p, g.season);
  const resp = (a, c) => { const r = act((d) => respondOffer(d, o.id, a, c)); toast(r.msg, r.ok ? 'good' : undefined); setCounter(null); };
  return (
    <div className={`${compact ? '' : 'rounded-2xl bg-surface border border-line p-3'}`} onClick={(e) => e.stopPropagation()}>
      {!compact && (
        <div className="flex items-center gap-3">
          <Crest club={b} size={30} />
          <div className="flex-1 min-w-0"><div className="font-semibold truncate">{b.name} veut {fullName(p)}</div><div className="text-[13px] text-muted">Valeur estimée {money(val)}{p.clause ? ` · clause ${money(p.clause)}` : ''}</div></div>
          <div className="font-display text-xl font-bold text-pitch">{money(o.fee)}</div>
        </div>
      )}
      {counter == null ? (
        <div className="grid grid-cols-3 gap-2 mt-2">
          <Btn small onClick={() => resp('accept')}>Accepter</Btn>
          <Btn small kind="ghost" onClick={() => setCounter(Math.round(o.fee * 1.25 / 1e4) * 1e4)}>Contre-offre</Btn>
          <Btn small kind="danger" onClick={() => resp('reject')}>Refuser</Btn>
        </div>
      ) : (
        <div className="mt-2 space-y-2">
          <Stepper value={counter} onChange={setCounter} step={val > 5e6 ? 5e5 : val > 1e6 ? 1e5 : 2e4} min={o.fee} format={money} label="Votre prix" />
          <div className="grid grid-cols-2 gap-2"><Btn small kind="ghost" onClick={() => setCounter(null)}>Annuler</Btn><Btn small onClick={() => resp('counter', counter)}>Envoyer</Btn></div>
        </div>
      )}
    </div>
  );
}

function Banner() {
  const { g } = useGame();
  const uc = userClub(g);
  const bill = wageBill(g, g.user);
  const open = isWindow(g);
  const rec = canRecruit(g);
  return (
    <div className={`rounded-2xl border p-3 ${open ? 'border-pitch/40 bg-pitch/[.07]' : 'border-line bg-surface'}`}>
      <div className="flex items-center justify-between">
        <div className="font-display text-lg font-bold">{open ? `Mercato d'${windowName(g)} ouvert` : 'Mercato fermé'}</div>
        <span className="text-[13px] text-muted">{open ? (g.phase === 'pre' || g.md < SUMMER_OPEN_UNTIL ? `jusqu'à la J${SUMMER_OPEN_UNTIL}` : `jusqu'à la J${WINTER[1]}`) : g.md < WINTER[0] ? `Hiver : après la J${WINTER[0]}` : 'Réouverture l\'été'}</span>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-2">
        <Stat label="Budget transferts" value={money(uc.tBudget)} />
        <Stat label="Marge salariale" value={`${money(uc.wCap - bill)}`} sub={`${money(bill)} / ${money(uc.wCap)} par sem.`} accent={uc.wCap - bill < 0 ? 'text-red' : 'text-ink'} />
      </div>
      {!rec.ok && open && <div className="text-[13px] text-red mt-2 font-semibold">{rec.why}</div>}
    </div>
  );
}

const LINES = [['all', 'Tous'], ['G', 'GB'], ['D', 'Déf.'], ['M', 'Mil.'], ['A', 'Att.']];

function Market() {
  const { g, openPlayer } = useGame();
  const [q, setQ] = useState('');
  const [line, setLine] = useState('all');
  const [free, setFree] = useState(false);
  const [young, setYoung] = useState(false);
  const [afford, setAfford] = useState(true);
  const [sort, setSort] = useState('ovr');
  const uc = userClub(g);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return Object.values(g.players).filter((p) => {
      if (p.youth || p.club === g.user || (p.loan && p.loan.to === g.user)) return false;
      if (free && p.club) return false;
      if (line !== 'all' && POS_LINE[p.pos] !== line) return false;
      if (young && p.age > 21) return false;
      if (needle && !`${p.fn} ${p.ln}`.toLowerCase().includes(needle) && !(p.club && g.clubs[p.club].name.toLowerCase().includes(needle))) return false;
      if (afford && p.club && value(p, g.season) > uc.tBudget * 1.1) return false;
      return true;
    }).sort((a, b) => sort === 'ovr' ? ovr(b) - ovr(a) : sort === 'pot' ? potStars(b) - potStars(a) : sort === 'val' ? value(a, g.season) - value(b, g.season) : a.age - b.age).slice(0, 60);
  }, [g, q, line, free, young, afford, sort]);
  return (
    <div>
      <div className="relative">
        <Icon name="search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input id="market-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom du joueur ou du club" className="w-full h-12 rounded-xl bg-surface border border-line pl-10 pr-3 text-[16px] outline-none focus:border-pitch" />
      </div>
      <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">{LINES.map(([k, l]) => <Chip key={k} active={line === k} onClick={() => setLine(k)}>{l}</Chip>)}</div>
      <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">
        <Chip active={afford} onClick={() => setAfford(!afford)}>Dans mon budget</Chip>
        <Chip active={free} onClick={() => setFree(!free)}>Agents libres</Chip>
        <Chip active={young} onClick={() => setYoung(!young)}>21 ans et moins</Chip>
      </div>
      <div className="flex items-center gap-1 mt-1 text-[13px] text-muted">Trier : {[['ovr', 'Note'], ['pot', 'Potentiel'], ['val', 'Prix'], ['age', 'Âge']].map(([k, l]) => <button key={k} onClick={() => setSort(k)} className={`min-h-[36px] px-2 ${sort === k ? 'text-pitch font-semibold' : ''}`}>{l}</button>)}</div>
      <div className="space-y-2 mt-1">
        {list.length ? list.map((p) => (
          <PlayerRow key={p.id} p={p} own={false} onClick={() => openPlayer(p.id)} right={
            <div className="text-right mr-1">
              <div className="text-[13px] font-semibold">{p.club ? money(value(p, g.season)) : 'Libre'}</div>
              <div className="text-[12px] text-muted truncate max-w-[92px]">{p.club ? g.clubs[p.club].short + ' · ' + DIVISIONS[g.clubs[p.club].div].short : `${money(p.wage)}/s`}</div>
            </div>
          } />
        )) : <Empty title="Aucun joueur" text="Élargissez vos critères de recherche." />}
      </div>
    </div>
  );
}

function Talks() {
  const { g, openTalk: show } = useGame();
  const list = Object.values(g.talks).filter((t) => t.season === g.season).reverse();
  if (!list.length) return <Empty title="Aucune négociation" text="Depuis le marché, ouvrez la fiche d'un joueur pour lancer une offre, un prêt ou une prolongation." />;
  return (
    <div className="space-y-2">
      {list.map((t) => { const p = g.players[t.pid]; if (!p) return null; return (
        <button key={t.pid} onClick={() => show(t.pid)} className="w-full flex items-center gap-3 rounded-2xl bg-surface border border-line px-3 py-2.5 text-left">
          <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
          <div className="flex-1 min-w-0"><div className="font-semibold truncate">{longName(p)}</div><div className="text-[13px] text-muted">{{ buy: 'Achat', loan: 'Prêt', free: 'Agent libre', renew: 'Prolongation' }[t.kind]} · {{ club: 'Discussion avec le club', player: 'Discussion avec l\'agent', done: 'Conclu', failed: 'Échec' }[t.status]}</div></div>
          <span className={`w-2.5 h-2.5 rounded-full ${t.status === 'done' ? 'bg-pitch' : t.status === 'failed' ? 'bg-red' : 'bg-amber'}`} />
        </button>
      ); })}
    </div>
  );
}

function Sales() {
  const { g, act, openPlayer, toast } = useGame();
  const listed = squadOf(g, g.user).filter((p) => p.listed);
  const offers = g.offers.filter((o) => o.status === 'open');
  return (
    <div>
      <Title>Offres reçues</Title>
      {offers.length ? <div className="space-y-2">{offers.map((o) => <OfferCard key={o.id} o={o} />)}</div>
        : <Empty title="Aucune offre en cours" text="Pendant le mercato, les clubs font des offres pour vos joueurs, surtout ceux placés sur la liste." />}
      <Title>Joueurs à vendre</Title>
      {listed.length ? (
        <div className="space-y-2">{listed.map((p) => (
          <div key={p.id} className="rounded-2xl bg-surface border border-line p-3">
            <div className="flex items-center gap-3"><PosTag pos={p.pos} line={POS_LINE[p.pos]} /><button onClick={() => openPlayer(p.id)} className="flex-1 text-left font-semibold truncate">{longName(p)}</button><Ovr v={ovr(p)} size="sm" /></div>
            <div className="mt-2"><Stepper value={p.ask || value(p, g.season)} onChange={(v) => act((d) => { d.players[p.id].ask = v; })} step={value(p) > 3e6 ? 2e5 : 2e4} min={1e4} format={money} label="Prix demandé" /></div>
            <button className="w-full min-h-[40px] text-[13px] text-muted mt-1" onClick={() => { act((d) => { d.players[p.id].listed = false; }); toast('Retiré de la liste.'); }}>Retirer de la liste</button>
          </div>
        ))}</div>
      ) : <Empty title="Aucun joueur en vente" text="Depuis l'effectif, ouvrez la fiche d'un joueur et choisissez « Mettre en vente »." />}
    </div>
  );
}

export function Transfers() {
  const { g } = useGame();
  const [seg, setSeg] = useState('market');
  const open = g.offers.filter((o) => o.status === 'open').length;
  return (
    <div className="fade-in">
      <Banner />
      <div className="mt-3"><Seg value={seg} onChange={setSeg} options={[['market', 'Marché'], ['talks', 'Négociations'], ['sales', `Ventes${open ? ` (${open})` : ''}`]]} /></div>
      <div className="mt-3">{seg === 'market' ? <Market /> : seg === 'talks' ? <Talks /> : <Sales />}</div>
    </div>
  );
}

function Bubble({ who, text }) {
  const me = who === 'you';
  return (
    <div className={`flex ${me ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-[14px] leading-snug ${me ? 'bg-sky/20 text-ink rounded-br-md' : who === 'club' ? 'bg-surface2 rounded-bl-md' : 'bg-pitch/10 rounded-bl-md'}`}>
        {!me && <div className="text-[11px] font-semibold text-muted mb-0.5">{who === 'club' ? 'Club' : 'Agent'}</div>}
        {text}
      </div>
    </div>
  );
}

function Patience({ n, max }) {
  return <span className="inline-flex gap-1" aria-label={`Patience ${n} sur ${max}`}>{Array.from({ length: max }).map((_, i) => <span key={i} className={`w-2 h-2 rounded-full ${i < n ? 'bg-pitch' : 'bg-white/15'}`} />)}</span>;
}

export function NegotiationSheet({ pid, onClose }) {
  const { g, act, toast } = useGame();
  const t = pid ? g.talks[pid] : null;
  const p = pid ? g.players[pid] : null;
  const [fee, setFee] = useState(0);
  const [swap, setSwap] = useState(null);
  const [pct, setPct] = useState(0.5);
  const [c, setC] = useState(null);
  useEffect(() => {
    if (!t || !p) return;
    if (t.status === 'club' && t.kind === 'buy') setFee(Math.round(value(p, g.season) * 0.9 / 1e4) * 1e4);
    if (t.status === 'player' && !c) setC(suggestContract(g, t));
  }, [pid, t?.status]);
  useEffect(() => { if (!pid) { setC(null); setSwap(null); } }, [pid]);
  if (!t || !p) return <Sheet open={false} onClose={onClose} />;
  const uc = userClub(g);
  const val = value(p, g.season);
  const step = val > 1e7 ? 5e5 : val > 2e6 ? 1e5 : val > 3e5 ? 2e4 : 5e3;
  const bill = wageBill(g, g.user);
  const mySquad = squadOf(g, g.user).filter((x) => !x.loan).sort((a, b) => value(b) - value(a));
  const sendClub = () => { act((d) => offerClub(d, pid, { fee, swap, loanPct: pct })); };
  const sendContract = () => {
    const r = act((d) => offerContract(d, pid, c));
    if (r.done) toast(t.kind === 'renew' ? `${fullName(p)} prolonge !` : `${fullName(p)} signe au club !`, 'good');
  };
  const ev = c && t.status === 'player' && !t.loan ? evaluateContract(g, t, c) : null;
  const mood = ev ? (ev.ratio >= 1 ? ['Proche d\'un accord', 'text-pitch'] : ev.ratio >= 0.86 ? ['Discutable', 'text-amber'] : ['Loin des attentes', 'text-red']) : null;
  const title = { buy: 'Transfert', loan: 'Prêt', free: 'Agent libre', renew: 'Prolongation' }[t.kind];

  return (
    <Sheet open={!!t} onClose={onClose} title={`${title} · ${longName(p)}`} full>
      <div className="flex items-center gap-3">
        <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
        <div className="flex-1 text-[14px]">{p.age} ans · Valeur {money(val)} · Salaire actuel {money(p.wage)}/s</div>
        <Ovr v={ovr(p)} />
      </div>
      <div className="flex items-center gap-4 mt-2 text-[13px] text-muted">
        {(t.kind === 'buy' || t.kind === 'loan') && <span className="flex items-center gap-1.5">Club <Patience n={Math.max(0, t.cPatience)} max={4} /></span>}
        <span className="flex items-center gap-1.5">Agent ({AGENTS[p.agent].label.toLowerCase()}) <Patience n={Math.max(0, t.pPatience)} max={AGENTS[p.agent].patience} /></span>
      </div>

      <div className="mt-3 space-y-2 rounded-2xl bg-black/20 p-3 max-h-[34vh] overflow-y-auto flex flex-col-reverse">
        <div className="space-y-2">{t.log.map((l, i) => <Bubble key={i} {...l} />)}</div>
      </div>

      {t.status === 'club' && t.kind === 'buy' && (
        <div className="mt-4 space-y-3">
          <Stepper value={fee} onChange={setFee} step={step} min={0} max={uc.tBudget} format={money} label={`Indemnité proposée (budget ${money(uc.tBudget)})`} />
          {p.clause && <div className="text-[13px] text-sky">Clause libératoire : {money(p.clause)}. L'atteindre force la vente.</div>}
          <div>
            <div className="text-[13px] text-muted mb-1">Inclure un joueur (échange)</div>
            <select id="swap-player" value={swap || ''} onChange={(e) => setSwap(e.target.value || null)} className="w-full h-12 rounded-xl bg-surface border border-line px-3 text-[16px]">
              <option value="">Aucun</option>
              {mySquad.map((x) => <option key={x.id} value={x.id}>{fullName(x)} · {x.pos} · {ovr(x)} · {money(value(x, g.season))}</option>)}
            </select>
          </div>
          <Btn className="w-full" onClick={sendClub}>Envoyer l'offre</Btn>
        </div>
      )}
      {t.status === 'club' && t.kind === 'loan' && (
        <div className="mt-4 space-y-3">
          <div className="text-[13px] text-muted">Part du salaire ({money(p.wage)}/s) prise en charge</div>
          <Seg small value={pct} onChange={setPct} options={[[0.25, '25 %'], [0.5, '50 %'], [0.75, '75 %'], [1, '100 %']]} />
          <Btn className="w-full" onClick={sendClub}>Proposer le prêt</Btn>
        </div>
      )}
      {t.status === 'player' && t.loan && (
        <div className="mt-4">
          <p className="text-[14px] text-muted">Coût salarial : {money(p.wage * (t.loanPct || 0.5))}/sem. Masse après arrivée : {money(bill + p.wage * (t.loanPct || 0.5))} / {money(uc.wCap)}.</p>
          <Btn className="w-full mt-2" onClick={sendContract}>Finaliser le prêt</Btn>
        </div>
      )}
      {t.status === 'player' && !t.loan && c && (
        <div className="mt-4 space-y-3">
          <Stepper value={c.wage} onChange={(v) => setC({ ...c, wage: v })} step={c.wage > 20000 ? 1000 : c.wage > 4000 ? 250 : 50} min={100} format={(v) => `${money(v)}/sem`} label="Salaire hebdomadaire" />
          <div><div className="text-[13px] text-muted mb-1">Durée (préférence : {t.years[0]}–{t.years[1]} ans)</div><Seg small value={c.years} onChange={(v) => setC({ ...c, years: v })} options={[1, 2, 3, 4, 5].map((y) => [y, `${y} an${y > 1 ? 's' : ''}`])} /></div>
          <Stepper value={c.bonus} onChange={(v) => setC({ ...c, bonus: v })} step={c.wage > 5000 ? 10000 : 2000} min={0} format={money} label="Prime à la signature" />
          <div>
            <div className="flex items-center justify-between text-[13px] text-muted mb-1"><span>Clause libératoire</span><button className="text-sky font-semibold min-h-[36px]" onClick={() => setC({ ...c, clause: c.clause ? 0 : Math.round(val * 2.5 / 1e5) * 1e5 })}>{c.clause ? 'Retirer' : 'Ajouter'}</button></div>
            {c.clause ? <Stepper value={c.clause} onChange={(v) => setC({ ...c, clause: v })} step={Math.max(1e5, Math.round(val / 10 / 1e5) * 1e5)} min={1e5} format={money} /> : <div className="text-[13px] text-muted">Sans clause : plus de contrôle, mais certains joueurs y tiennent.</div>}
          </div>
          <div><div className="text-[13px] text-muted mb-1">Statut promis (souhaité : {ROLES[t.expRole].label.toLowerCase()})</div><Seg small value={c.role} onChange={(v) => setC({ ...c, role: v })} options={Object.entries(ROLES).map(([k, r]) => [k, r.label.replace('Joueur vedette', 'Vedette')])} /></div>
          <div className="rounded-xl bg-surface border border-line p-3 text-[14px] space-y-1">
            <div className="flex justify-between"><span className="text-muted">Masse salariale après signature</span><b className={bill - (p.club === g.user ? p.wage : 0) + c.wage > uc.wCap ? 'text-red' : ''}>{money(bill - (p.club === g.user ? p.wage : 0) + c.wage)} / {money(uc.wCap)}</b></div>
            {t.kind !== 'renew' && <div className="flex justify-between"><span className="text-muted">Coût immédiat (indemnité + prime)</span><b>{money((t.fee || 0) + c.bonus)}</b></div>}
            {mood && <div className="flex justify-between"><span className="text-muted">Réaction probable</span><b className={mood[1]}>{mood[0]}</b></div>}
          </div>
          <Btn className="w-full" onClick={sendContract}>Proposer le contrat</Btn>
        </div>
      )}
      {t.status === 'done' && <div className="mt-4 rounded-xl bg-pitch/10 border border-pitch/30 p-3 text-pitch font-semibold text-center pop-in">Accord conclu</div>}
      {t.status === 'failed' && <div className="mt-4 rounded-xl bg-red/10 border border-red/30 p-3 text-red text-[14px] text-center">Négociation rompue. Réessayez plus tard dans la saison.</div>}
    </Sheet>
  );
}
