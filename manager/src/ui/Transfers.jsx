import React, { useMemo, useState, useEffect } from 'react';
import { useGame, Seg, Chip, Card, Btn, Sheet, Stepper, Empty, Crest, Icon, Title, PosTag, Ovr, Stat, Bar, Echo } from './kit.jsx';
import { userClub, wageBill, isWindow, windowName, windows, squadOf, respondOffer } from '../game.js';
import { openTalk, offerClub, offerContract, suggestContract, askingPrice, canRecruit, evaluateContract } from '../market.js';
import { ovr, value, longName, fullName, potStars } from '../player.js';
import { POS_LINE, ROLES, AGENTS } from '../data.js';
import { LEAGUES } from '../clubs.js';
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
    <div className={`${compact ? '' : 'rounded-tile bg-surface p-3.5'}`} onClick={(e) => e.stopPropagation()}>
      {!compact && (
        <div className="flex items-center gap-3">
          <Crest club={b} size={32} />
          <div className="flex-1 min-w-0"><div className="font-bold truncate">{b.name} veut {fullName(p)}</div><div className="text-[12px] text-muted font-semibold">Vaut environ {money(val)}{p.clause ? ` · clause ${money(p.clause)}` : ''}</div></div>
          <div className="font-display text-[22px] text-yellow">{money(o.fee)}</div>
        </div>
      )}
      {counter == null ? (
        <div className="grid grid-cols-3 gap-2 mt-3">
          <Btn small onClick={() => resp('accept')}>Accepter</Btn>
          <Btn small kind="ghost" onClick={() => setCounter(Math.round(o.fee * 1.25 / 1e4) * 1e4)}>Plus cher</Btn>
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
  const w = windows(g);
  const when = open ? (windowName(g) === 'été' ? `ferme après la J${w.summer}` : `ferme après la J${w.winter[1]}`) : g.md < w.winter[0] ? `rouvre à la J${w.winter[0] + 1}` : 'rouvre cet été';
  const room = uc.wCap - bill;
  return (
    <div className={`relative overflow-hidden rounded-board p-4 ${open ? 'bg-yellow text-navy on-light' : 'bg-surface'}`}>
      <Echo className="text-[96px] -right-2 -bottom-6">{open ? (windowName(g) === 'été' ? 'Été' : 'Hiver') : 'Fermé'}</Echo>
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <div className="font-display text-[26px] leading-none">{open ? `Mercato d'${windowName(g)}` : 'Mercato fermé'}</div>
          <span className={`text-[12px] font-extrabold rounded-full px-2.5 py-1 ${open ? 'bg-navy text-cream' : 'bg-deep text-muted'}`}>{when}</span>
        </div>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div><div className={`eyebrow ${open ? 'text-navy/60' : 'text-muted'}`}>Pour acheter</div><div className="font-display text-[28px] leading-none mt-1">{money(uc.tBudget)}</div></div>
          <div><div className={`eyebrow ${open ? 'text-navy/60' : 'text-muted'}`}>Marge salariale</div><div className={`font-display text-[28px] leading-none mt-1 ${room < 0 ? 'text-red' : ''}`}>{money(room)}</div><div className={`text-[11px] font-bold mt-1 ${open ? 'text-navy/60' : 'text-muted'}`}>{money(bill)} sur {money(uc.wCap)} / sem.</div></div>
        </div>
        {!rec.ok && open && <div className="text-[13px] mt-3 font-extrabold bg-red text-cream rounded-[12px] px-3 py-2">{rec.why}</div>}
      </div>
    </div>
  );
}

const LINES = [['all', 'Tous'], ['G', 'Gardiens'], ['D', 'Défense'], ['M', 'Milieu'], ['A', 'Attaque']];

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
        <input id="market-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Un nom, un club" className="w-full h-12 rounded-full bg-surface pl-10 pr-4 text-[16px] font-semibold outline-none focus:ring-2 focus:ring-yellow placeholder:text-muted" />
      </div>
      <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">{LINES.map(([k, l]) => <Chip key={k} active={line === k} onClick={() => setLine(k)}>{l}</Chip>)}</div>
      <div className="flex gap-2 mt-2 overflow-x-auto no-scrollbar">
        <Chip active={afford} onClick={() => setAfford(!afford)}>Abordables</Chip>
        <Chip active={free} onClick={() => setFree(!free)}>Libres</Chip>
        <Chip active={young} onClick={() => setYoung(!young)}>21 ans max</Chip>
      </div>
      <div className="flex items-center gap-1 mt-1 text-[13px] text-muted font-semibold"><span className="eyebrow mr-1">Tri</span>{[['ovr', 'Note'], ['pot', 'Potentiel'], ['val', 'Prix'], ['age', 'Âge']].map(([k, l]) => <button key={k} onClick={() => setSort(k)} className={`min-h-[36px] px-2 ${sort === k ? 'text-yellow font-extrabold underline underline-offset-4' : ''}`}>{l}</button>)}</div>
      <div className="space-y-2 mt-1">
        {list.length ? list.map((p) => (
          <PlayerRow key={p.id} p={p} own={false} onClick={() => openPlayer(p.id)} right={
            <div className="text-right mr-1">
              <div className="text-[13px] font-extrabold">{p.club ? money(value(p, g.season)) : 'Libre'}</div>
              <div className="text-[11px] text-muted truncate max-w-[92px] font-semibold">{p.club ? g.clubs[p.club].short + ' · ' + LEAGUES[g.clubs[p.club].lg].short : `${money(p.wage)}/s`}</div>
            </div>
          } />
        )) : <Empty title="Personne" text="Retirez un filtre ou deux." />}
      </div>
    </div>
  );
}

function Talks() {
  const { g, openTalk: show } = useGame();
  const list = Object.values(g.talks).filter((t) => t.season === g.season).reverse();
  if (!list.length) return <Empty title="Rien en cours" text="Ouvrez la fiche d'un joueur pour faire une offre, demander un prêt ou prolonger." />;
  return (
    <div className="space-y-2">
      {list.map((t) => { const p = g.players[t.pid]; if (!p) return null; return (
        <button key={t.pid} onClick={() => show(t.pid)} className="w-full flex items-center gap-3 rounded-[18px] bg-surface px-3 py-3 text-left">
          <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
          <div className="flex-1 min-w-0"><div className="font-bold truncate">{longName(p)}</div><div className="text-[12px] text-muted font-semibold">{{ buy: 'Achat', loan: 'Prêt', free: 'Libre', renew: 'Prolongation' }[t.kind]} · {{ club: 'on parle au club', player: 'on parle à l\'agent', done: 'signé', failed: 'raté' }[t.status]}</div></div>
          <span className={`text-[11px] font-extrabold rounded-full px-2 py-0.5 ${t.status === 'done' ? 'bg-yellow text-navy' : t.status === 'failed' ? 'bg-red' : 'bg-cream text-navy'}`}>{t.status === 'done' ? 'OK' : t.status === 'failed' ? 'Non' : 'En cours'}</span>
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
      <Title>On vous appelle</Title>
      {offers.length ? <div className="space-y-2">{offers.map((o) => <OfferCard key={o.id} o={o} />)}</div>
        : <Empty title="Le téléphone ne sonne pas" text="Pendant le mercato, les clubs appellent pour vos joueurs. Surtout ceux que vous mettez en vente." />}
      <Title>En vitrine</Title>
      {listed.length ? (
        <div className="space-y-2">{listed.map((p) => (
          <div key={p.id} className="rounded-tile bg-surface p-3.5">
            <div className="flex items-center gap-3"><PosTag pos={p.pos} line={POS_LINE[p.pos]} /><button onClick={() => openPlayer(p.id)} className="flex-1 text-left font-bold truncate">{longName(p)}</button><Ovr v={ovr(p)} size="sm" /></div>
            <div className="mt-2"><Stepper value={p.ask || value(p, g.season)} onChange={(v) => act((d) => { d.players[p.id].ask = v; })} step={value(p) > 3e6 ? 2e5 : 2e4} min={1e4} format={money} label="Prix demandé" /></div>
            <button className="w-full min-h-[40px] text-[13px] text-muted mt-1 font-semibold" onClick={() => { act((d) => { d.players[p.id].listed = false; }); toast('Il reste.'); }}>Finalement, il reste</button>
          </div>
        ))}</div>
      ) : <Empty title="Personne en vitrine" text="Dans l'effectif, ouvrez la fiche d'un joueur et mettez-le en vente." />}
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
      <div className="mt-3"><Seg value={seg} onChange={setSeg} options={[['market', 'Joueurs'], ['talks', 'En cours'], ['sales', `Ventes${open ? ` · ${open}` : ''}`]]} /></div>
      <div className="mt-3">{seg === 'market' ? <Market /> : seg === 'talks' ? <Talks /> : <Sales />}</div>
    </div>
  );
}

function Bubble({ who, text }) {
  const me = who === 'you';
  return (
    <div className={`flex ${me ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] rounded-[18px] px-3.5 py-2.5 text-[14px] leading-snug font-semibold ${me ? 'bg-yellow text-navy rounded-br-[6px]' : who === 'club' ? 'bg-cream text-navy rounded-bl-[6px]' : 'bg-tile rounded-bl-[6px]'}`}>
        {!me && <div className="eyebrow opacity-60 mb-1">{who === 'club' ? 'Le club' : 'L\'agent'}</div>}
        {text}
      </div>
    </div>
  );
}

function Patience({ n, max }) {
  return <span className="inline-flex gap-1" aria-label={`Patience ${n} sur ${max}`}>{Array.from({ length: max }).map((_, i) => <span key={i} className={`w-2 h-2 rounded-full ${i < n ? 'bg-yellow' : 'bg-cream/15'}`} />)}</span>;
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
    if (r.done) toast(t.kind === 'renew' ? `${fullName(p)} prolonge.` : `${fullName(p)} signe chez vous.`, 'good');
  };
  const ev = c && t.status === 'player' && !t.loan ? evaluateContract(g, t, c) : null;
  const mood = ev ? (ev.ratio >= 1 ? ['Ça devrait passer', 'bg-yellow text-navy'] : ev.ratio >= 0.86 ? ['Ça se discute', 'bg-cream text-navy'] : ['Il va rire', 'bg-red text-cream']) : null;
  const title = { buy: 'Transfert', loan: 'Prêt', free: 'Agent libre', renew: 'Prolongation' }[t.kind];

  return (
    <Sheet open={!!t} onClose={onClose} title={`${title} · ${longName(p)}`} full>
      <div className="flex items-center gap-3">
        <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
        <div className="flex-1 text-[13px] font-semibold text-cream/80">{p.age} ans · vaut {money(val)} · touche {money(p.wage)}/sem.</div>
        <Ovr v={ovr(p)} />
      </div>
      <div className="flex items-center gap-4 mt-3 text-[12px] text-muted font-semibold">
        {(t.kind === 'buy' || t.kind === 'loan') && <span className="flex items-center gap-1.5">Patience du club <Patience n={Math.max(0, t.cPatience)} max={4} /></span>}
        <span className="flex items-center gap-1.5">Agent {AGENTS[p.agent].label.toLowerCase()} <Patience n={Math.max(0, t.pPatience)} max={AGENTS[p.agent].patience} /></span>
      </div>

      <div className="mt-3 space-y-2 rounded-tile bg-deep p-3 max-h-[34vh] overflow-y-auto flex flex-col-reverse">
        <div className="space-y-2">{t.log.map((l, i) => <Bubble key={i} {...l} />)}</div>
      </div>

      {t.status === 'club' && t.kind === 'buy' && (
        <div className="mt-4 space-y-3">
          <Stepper value={fee} onChange={setFee} step={step} min={0} max={uc.tBudget} format={money} label={`Votre offre · budget ${money(uc.tBudget)}`} />
          {p.clause && <div className="text-[13px] font-bold text-yellow">Clause à {money(p.clause)}. Payez-la et le club ne peut pas dire non.</div>}
          <div>
            <div className="eyebrow text-muted mb-1.5">Mettre un joueur dans la balance</div>
            <select id="swap-player" value={swap || ''} onChange={(e) => setSwap(e.target.value || null)} className="w-full h-12 rounded-full bg-surface px-4 text-[15px] font-semibold">
              <option value="">Non, juste de l'argent</option>
              {mySquad.map((x) => <option key={x.id} value={x.id}>{fullName(x)} · {x.pos} · {ovr(x)} · {money(value(x, g.season))}</option>)}
            </select>
          </div>
          <Btn className="w-full" onClick={sendClub}>Envoyer</Btn>
        </div>
      )}
      {t.status === 'club' && t.kind === 'loan' && (
        <div className="mt-4 space-y-3">
          <div className="eyebrow text-muted">On paie quelle part de ses {money(p.wage)}/sem. ?</div>
          <Seg small value={pct} onChange={setPct} options={[[0.25, '25 %'], [0.5, '50 %'], [0.75, '75 %'], [1, '100 %']]} />
          <Btn className="w-full" onClick={sendClub}>Proposer le prêt</Btn>
        </div>
      )}
      {t.status === 'player' && t.loan && (
        <div className="mt-4">
          <p className="text-[14px] text-cream/80 font-semibold">Il vous coûtera {money(p.wage * (t.loanPct || 0.5))}/sem. Masse salariale ensuite : {money(bill + p.wage * (t.loanPct || 0.5))} sur {money(uc.wCap)}.</p>
          <Btn className="w-full mt-3" onClick={sendContract}>Boucler le prêt</Btn>
        </div>
      )}
      {t.status === 'player' && !t.loan && c && (
        <div className="mt-4 space-y-3">
          <Stepper value={c.wage} onChange={(v) => setC({ ...c, wage: v })} step={c.wage > 20000 ? 1000 : c.wage > 4000 ? 250 : 50} min={100} format={(v) => `${money(v)}/sem.`} label="Salaire par semaine" />
          <div><div className="eyebrow text-muted mb-1.5">Durée · il veut {t.years[0]} à {t.years[1]} ans</div><Seg small value={c.years} onChange={(v) => setC({ ...c, years: v })} options={[1, 2, 3, 4, 5].map((y) => [y, `${y} an${y > 1 ? 's' : ''}`])} /></div>
          <Stepper value={c.bonus} onChange={(v) => setC({ ...c, bonus: v })} step={c.wage > 5000 ? 10000 : 2000} min={0} format={money} label="Prime à la signature" />
          <div>
            <div className="flex items-center justify-between mb-1"><span className="eyebrow text-muted">Clause libératoire</span><button className="text-yellow text-[13px] font-extrabold min-h-[36px]" onClick={() => setC({ ...c, clause: c.clause ? 0 : Math.round(val * 2.5 / 1e5) * 1e5 })}>{c.clause ? 'Enlever' : 'Ajouter'}</button></div>
            {c.clause ? <Stepper value={c.clause} onChange={(v) => setC({ ...c, clause: v })} step={Math.max(1e5, Math.round(val / 10 / 1e5) * 1e5)} min={1e5} format={money} /> : <div className="text-[13px] text-muted font-semibold">Sans clause, vous gardez la main. Certains agents la réclament quand même.</div>}
          </div>
          <div><div className="eyebrow text-muted mb-1.5">Sa place dans le groupe · il espère « {ROLES[t.expRole].label.toLowerCase()} »</div><Seg small value={c.role} onChange={(v) => setC({ ...c, role: v })} options={Object.entries(ROLES).map(([k, r]) => [k, r.label])} /></div>
          <div className="rounded-tile bg-cream text-navy p-3.5 text-[14px] space-y-1.5 font-semibold">
            <div className="flex justify-between gap-2"><span className="text-navy/65">Masse salariale ensuite</span><b className={bill - (p.club === g.user ? p.wage : 0) + c.wage > uc.wCap ? 'text-red' : ''}>{money(bill - (p.club === g.user ? p.wage : 0) + c.wage)} / {money(uc.wCap)}</b></div>
            {t.kind !== 'renew' && <div className="flex justify-between gap-2"><span className="text-navy/65">À sortir tout de suite</span><b>{money((t.fee || 0) + c.bonus)}</b></div>}
            {mood && <div className="flex justify-between items-center gap-2"><span className="text-navy/65">Notre pronostic</span><b className={`rounded-full px-2.5 py-0.5 text-[12px] ${mood[1]}`}>{mood[0]}</b></div>}
          </div>
          <Btn className="w-full" onClick={sendContract}>Proposer ce contrat</Btn>
        </div>
      )}
      {t.status === 'done' && <div className="mt-4 rounded-tile bg-yellow text-navy p-4 font-display text-[24px] text-center pop-in">C'est signé</div>}
      {t.status === 'failed' && <div className="mt-4 rounded-tile bg-red p-4 text-[14px] text-center font-bold">Ils ont raccroché. Retentez plus tard dans la saison.</div>}
    </Sheet>
  );
}
