import React, { useMemo, useState, useEffect } from 'react';
import { useGame, Seg, Btn, Sheet, Stepper, Empty, Crest, Icon, PosTag, Ovr, Panel, Panes } from './kit.jsx';
import { fmtDate } from '../comps.js';
import { userClub, wageBill, isWindow, windowName, windowLabel, squadOf, respondOffer } from '../game.js';
import { openTalk, offerClub, offerContract, suggestContract, askingPrice, canRecruit, evaluateContract, clubForecast, roundFee } from '../market.js';
import { ovr, value, longName, fullName, potStars, potentialRange, marketWage } from '../player.js';
import { POS_LINE, ROLES, AGENTS } from '../data.js';
import { LEAGUES } from '../clubs.js';
import { money } from '../util.js';
import { PlayerTable } from './Squad.jsx';

export function OfferCard({ o, compact }) {
  const { g, act, toast } = useGame();
  const [counter, setCounter] = useState(null);
  const p = g.players[o.pid];
  if (!p) return null;
  const b = g.clubs[o.from];
  const val = value(p, g.season);
  const resp = (a, c) => { const r = act((d) => respondOffer(d, o.id, a, c)); toast(r.msg, r.ok ? 'good' : undefined); setCounter(null); };
  return (
    <div className={`${compact ? '' : 'rounded-[10px] bg-deep/40 p-2'}`} onClick={(e) => e.stopPropagation()}>
      {!compact && (
        <div className="flex items-center gap-3">
          <Crest club={b} size={24} />
          <div className="flex-1 min-w-0"><div className="font-bold truncate text-[13px]">{b.name} veut {fullName(p)}</div><div className="text-[11px] text-muted font-semibold">Vaut environ {money(val)}{p.clause ? ` · clause ${money(p.clause)}` : ''}</div></div>
          <div className="font-display text-[17px] text-yellow">{money(o.fee)}</div>
        </div>
      )}
      {counter == null ? (
        <div className="grid grid-cols-3 gap-1.5 mt-2">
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

function WindowStrip() {
  const { g } = useGame();
  const uc = userClub(g);
  const bill = wageBill(g, g.user);
  const open = isWindow(g);
  const rec = canRecruit(g);
  const when = windowLabel(g);
  const room = uc.wCap - bill;
  return (
    <div className={`rounded-[10px] px-3 py-2 ${open ? 'bg-yellow text-navy on-light' : 'bg-deep'}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-[15px] leading-none">{open ? `Mercato d'${windowName(g)}` : 'Mercato fermé'}</span>
        <span className={`text-[11px] font-bold ${open ? 'text-navy/70' : 'text-muted'}`}>{when}</span>
      </div>
      <div className="flex gap-4 mt-1.5 text-[12px] font-semibold">
        <span><span className={open ? 'text-navy/60' : 'text-muted'}>Budget </span><b>{money(uc.tBudget)}</b></span>
        <span><span className={open ? 'text-navy/60' : 'text-muted'}>Marge salariale </span><b className={room < 0 ? 'text-red' : ''}>{money(room)}/sem.</b></span>
      </div>
      {!rec.ok && open && <div className="text-[12px] mt-1.5 font-extrabold text-red">{rec.why}</div>}
    </div>
  );
}

const LINES = [['all', 'Tous'], ['G', 'G'], ['D', 'Déf'], ['M', 'Mil'], ['A', 'Att']];
const PROFILES = [['all', 'Tous'], ['afford', 'Abordables'], ['prime', '22-29 ans'], ['young', 'Pépites'], ['free', 'Libres']];
const PRICES = [[0, 'Prix : tous'], [-1, 'Mon budget'], [5e6, '≤ 5 M€'], [15e6, '≤ 15 M€'], [40e6, '≤ 40 M€'], [80e6, '≤ 80 M€']];
const MINS = [[0, 'Note : toutes'], [65, '65+'], [70, '70+'], [75, '75+'], [80, '80+']];
const SORTS = [['int', 'Tri : intérêt'], ['ovr', 'Tri : note'], ['pot', 'Tri : potentiel'], ['val', 'Tri : valeur'], ['age', 'Tri : âge']];
// Intérêt : la note, plus la marge de progression, moins l'âge qui pèse
export const interest = (p) => ovr(p) + Math.max(0, p.pot - ovr(p)) * 0.45 - Math.max(0, p.age - 28) * 1.6;
const Sel = ({ id, value, onChange, options }) => (
  <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="h-7 rounded-full bg-deep px-2.5 text-[12px] font-bold outline-none focus:ring-2 focus:ring-yellow max-w-[150px]">
    {options.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
  </select>
);

function Market() {
  const { g, openPlayer } = useGame();
  const [q, setQ] = useState('');
  const [line, setLine] = useState('all');
  const [prof, setProfRaw] = useState('all');
  const setProf = (v) => { setProfRaw(v); if (v === 'young') setSort('pot'); };
  const [lg, setLg] = useState('all');
  const [price, setPrice] = useState(0);
  const [min, setMin] = useState(0);
  const [sort, setSort] = useState('int');
  const uc = userClub(g);
  const room = Math.max(0, uc.wCap - wageBill(g, g.user));
  const lgOpts = useMemo(() => [['all', 'Tous championnats'], ...Object.keys(LEAGUES).filter((k) => LEAGUES[k].sim).map((k) => [k, LEAGUES[k].name]), ['foreign', 'Étranger']], []);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const cap = +price === -1 ? uc.tBudget * 1.1 : +price;
    return Object.values(g.players).filter((p) => {
      if (p.youth || p.club === g.user || (p.loan && p.loan.to === g.user)) return false;
      if (line !== 'all' && POS_LINE[p.pos] !== line) return false;
      if (prof === 'free' && p.club) return false;
      if (prof === 'young' && (p.age > 21 || p.pot < ovr(p) + 6)) return false;
      if (prof === 'prime' && (p.age < 22 || p.age > 29)) return false;
      if (prof === 'afford' && ((p.club && value(p, g.season) > uc.tBudget * 1.1) || marketWage(p) * 0.9 > room + 2000)) return false;
      if (lg !== 'all') {
        const L = p.club ? LEAGUES[g.clubs[p.club].lg] : null;
        if (lg === 'foreign' ? !L?.foreign : g.clubs[p.club]?.lg !== lg) return false;
      }
      if (cap && p.club && value(p, g.season) > cap) return false;
      if (+min && ovr(p) < +min) return false;
      if (needle && !`${p.fn} ${p.ln}`.toLowerCase().includes(needle) && !(p.club && g.clubs[p.club].name.toLowerCase().includes(needle))) return false;
      return true;
    }).map((p) => [p, sort === 'int' ? -interest(p) : sort === 'ovr' ? -ovr(p) : sort === 'pot' ? -potentialRange(p, false)[1] : sort === 'val' ? -value(p, g.season) : p.age]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
  }, [g, q, line, prof, lg, price, min, sort]);
  return (
    <Panel title="Marché" body="p-1"
      right={<div className="flex items-center gap-2">
        <span className="text-[11px] text-muted font-bold portrait:hidden">{list.length > 250 ? `250 sur ${list.length}` : `${list.length} joueur${list.length > 1 ? 's' : ''}`}</span>
        <div className="relative">
          <Icon name="search" size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted" />
          <input id="market-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nom, club" className="w-[120px] h-7 rounded-full bg-deep pl-7 pr-2 text-[12px] font-semibold outline-none focus:ring-2 focus:ring-yellow placeholder:text-muted" />
        </div>
      </div>}>
      <div className="flex gap-1.5 px-1 pb-1 overflow-x-auto no-scrollbar">
        <Seg small value={line} onChange={setLine} options={LINES} />
        <Seg small value={prof} onChange={setProf} options={PROFILES} />
      </div>
      <div className="flex gap-1.5 px-1 pb-1.5 overflow-x-auto no-scrollbar">
        <Sel id="market-league" value={lg} onChange={setLg} options={lgOpts} />
        <Sel id="market-price" value={price} onChange={setPrice} options={PRICES} />
        <Sel id="market-min" value={min} onChange={setMin} options={MINS} />
        <Sel id="market-sort" value={sort} onChange={setSort} options={SORTS} />
      </div>
      {list.length ? <PlayerTable key={sort + prof} list={list} own={false} onRow={(p) => openPlayer(p.id)} cols={['age', 'ovr', 'pot', 'club', 'val']} hide={['club']} initialSort="given" limit={250} />
        : <Empty title="Personne" text="Élargissez les filtres." />}
    </Panel>
  );
}

const KIND = { buy: 'Achat', loan: 'Prêt', free: 'Libre', renew: 'Prolongation' };

function Talks() {
  const { g, openTalk: show } = useGame();
  const list = Object.values(g.talks).filter((t) => t.season === g.season).reverse();
  if (!list.length) return <Empty title="Rien en cours" text="Ouvrez la fiche d'un joueur pour faire une offre." />;
  return (
    <div className="space-y-px">
      {list.map((t) => { const p = g.players[t.pid]; if (!p) return null;
        const st = t.pending ? ['Réponse attendue', 'bg-cream text-navy'] : t.status === 'done' ? ['Signé', 'bg-yellow text-navy'] : t.status === 'failed' ? ['Raté', 'bg-red'] : ['À vous', 'bg-tile'];
        return (
          <button key={t.pid} onClick={() => show(t.pid)} className="row w-full text-left hover:bg-tile/60">
            <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
            <span className="flex-1 min-w-0"><span className="block font-bold truncate text-[13px]">{fullName(p)}</span><span className="block text-[11px] text-muted font-semibold">{KIND[t.kind]} · {t.status === 'club' ? 'avec le club' : t.status === 'player' ? 'avec l\'agent' : ''}{t.pending ? ` · vers le ${fmtDate(g, t.pending.due, { day: 'numeric', month: 'short' })}` : ''}</span></span>
            <span className={`text-[10px] font-extrabold rounded-full px-2 py-0.5 shrink-0 ${st[1]}`}>{st[0]}</span>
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
    <div className="space-y-2">
      {offers.length ? offers.map((o) => <OfferCard key={o.id} o={o} />) : <div className="text-[12px] text-muted px-2 py-1">Aucune offre reçue. Les clubs appellent pendant le mercato.</div>}
      <div className="th px-2 pt-1">En vente</div>
      {listed.length ? listed.map((p) => (
        <div key={p.id} className="rounded-[10px] bg-deep/40 p-2">
          <div className="flex items-center gap-2"><PosTag pos={p.pos} line={POS_LINE[p.pos]} /><button onClick={() => openPlayer(p.id)} className="flex-1 text-left font-bold truncate text-[13px]">{fullName(p)}</button><Ovr v={ovr(p)} size="sm" />
            <button className="text-[11px] text-muted font-bold px-1" onClick={() => { act((d) => { d.players[p.id].listed = false; }); toast('Il reste.'); }}>Retirer</button></div>
          <div className="mt-1.5"><Stepper value={p.ask || value(p, g.season)} onChange={(v) => act((d) => { d.players[p.id].ask = v; })} step={value(p) > 3e6 ? 2e5 : 2e4} min={1e4} format={money} label="Prix demandé" /></div>
        </div>
      )) : <div className="text-[12px] text-muted px-2">Personne. Mettez un joueur en vente depuis sa fiche.</div>}
    </div>
  );
}

export function Transfers() {
  const { g } = useGame();
  const open = g.offers.filter((o) => o.status === 'open').length;
  const waiting = Object.values(g.talks).filter((t) => t.pending).length;
  const [seg, setSeg] = useState(open ? 'sales' : 'talks');
  const follow = (
    <Panel title="Suivi" right={<Seg small value={seg} onChange={setSeg} options={[['talks', `Discussions${waiting ? ` · ${waiting}` : ''}`], ['sales', `Ventes${open ? ` · ${open}` : ''}`]]} />}>
      <WindowStrip />
      <div className="mt-2">{seg === 'talks' ? <Talks /> : <Sales />}</div>
    </Panel>
  );
  return <Panes cols="minmax(0,1.7fr) minmax(0,1fr)" items={[{ k: 'market', label: 'Marché', node: <Market /> }, { k: 'follow', label: `Suivi${open + waiting ? ` · ${open + waiting}` : ''}`, node: follow }]} />;
}

function Bubble({ who, text }) {
  const me = who === 'you';
  return (
    <div className={`flex ${me ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[85%] rounded-[12px] px-3 py-2 text-[13px] leading-snug font-semibold ${me ? 'bg-yellow text-navy rounded-br-[4px]' : who === 'club' ? 'bg-cream text-navy rounded-bl-[4px]' : 'bg-tile rounded-bl-[4px]'}`}>
        {!me && <div className="eyebrow opacity-60 mb-0.5">{who === 'club' ? 'Le club' : 'L\'agent'}</div>}
        {text}
      </div>
    </div>
  );
}

// Jauge d'humeur : vert détendu, jaune agacé, rouge à bout
function MoodGauge({ label, v }) {
  const m = Math.max(0, Math.round(v ?? 100));
  const [word, col] = m >= 70 ? ['Détendu', 'bg-[#3BB273]'] : m >= 40 ? ['Agacé', 'bg-yellow'] : ['À bout', 'bg-red'];
  return (
    <div className="flex-1 min-w-0" aria-label={`${label} : ${word}`}>
      <div className="flex justify-between text-[11px] font-bold"><span className="text-muted truncate">{label}</span><span className={m < 40 ? 'text-red' : m < 70 ? 'text-yellow' : 'text-[#3BB273]'}>{word}</span></div>
      <div className="h-1.5 rounded-full bg-cream/10 mt-1 overflow-hidden"><div className={`h-full rounded-full transition-all duration-500 ${col}`} style={{ width: `${m}%` }} /></div>
    </div>
  );
}

// Échelle des prix : leur demande, votre offre, et la zone où vos recruteurs pensent qu'ils céderont
function FeeScale({ t, fee }) {
  const lo = Math.min(t.hint?.[0] ?? t.ask * 0.85, fee) * 0.92;
  const hi = Math.max(t.ask, fee) * 1.04;
  const x = (v) => `${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100))}%`;
  const [h0, h1] = t.hint || [t.ask * 0.85, t.ask * 0.92];
  return (
    <div className="rounded-[10px] bg-deep px-3 pt-2 pb-2.5">
      <div className="flex justify-between text-[11px] font-bold text-muted"><span>Zone d'accord estimée</span><span className="text-cream">{money(h0)} – {money(h1)}</span></div>
      <div className="relative h-2 rounded-full bg-cream/10 mt-2">
        <div className="absolute inset-y-0 rounded-full bg-yellow/35" style={{ left: x(h0), width: `calc(${x(h1)} - ${x(h0)})` }} />
        <div className="absolute -top-1 w-0.5 h-4 bg-cream" style={{ left: x(t.ask) }} title="Leur demande" />
        <div className="absolute -top-1.5 w-3 h-5 -ml-1.5 rounded-full bg-yellow border-2 border-navy transition-all" style={{ left: x(fee) }} title="Votre offre" />
      </div>
      <div className="flex justify-between text-[11px] font-semibold mt-1.5"><span className="text-muted">Votre offre <b className="text-yellow">{money(fee)}</b></span><span className="text-muted">Leur demande <b className="text-cream">{money(t.ask)}</b></span></div>
    </div>
  );
}

export function NegotiationSheet({ pid, onClose }) {
  const { g, act, toast, advance } = useGame();
  const t = pid ? g.talks[pid] : null;
  const p = pid ? g.players[pid] : null;
  const [fee, setFee] = useState(0);
  const [swap, setSwap] = useState(null);
  const [pct, setPct] = useState(0.5);
  const [c, setC] = useState(null);
  useEffect(() => {
    if (!t || !p) return;
    if (t.status === 'club' && t.kind === 'buy') setFee(roundFee(Math.min(t.ask || value(p, g.season), value(p, g.season)) * 0.9));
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
    if (r.blocked) toast('Bloqué : voyez le dernier message.', 'bad');
    else if (r.done) toast(t.kind === 'renew' ? `${fullName(p)} prolonge.` : `${fullName(p)} signe chez vous.`, 'good');
  };
  const wait = () => {
    const r = advance((d) => !d.talks[pid]?.pending);
    if (r?.why === 'match') onClose();
  };
  const busy = !!t.pending;
  const fc = t.status === 'club' && t.kind === 'buy' ? clubForecast(t, fee + (swap ? value(g.players[swap], g.season) * 0.75 : 0)) : null;
  const ev = c && t.status === 'player' && !t.loan ? evaluateContract(g, t, c) : null;
  const mood = ev ? (ev.ratio >= 0.995 ? ['Ça devrait passer', 'bg-yellow text-navy'] : ev.ratio >= 0.9 ? ['Ça se discute', 'bg-cream text-navy'] : ev.ratio >= 0.78 ? ['Il va grincer', 'bg-cream text-navy'] : ['Il va rire', 'bg-red text-cream']) : null;
  const title = { buy: 'Transfert', loan: 'Prêt', free: 'Agent libre', renew: 'Prolongation' }[t.kind];

  return (
    <Sheet open={!!t} onClose={onClose} title={`${title} · ${longName(p)}`} full>
      <div className="flex items-center gap-3">
        <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
        <div className="flex-1 text-[13px] font-semibold text-cream/80">{p.age} ans · vaut {money(val)} · touche {money(p.wage)}/sem.</div>
        <Ovr v={ovr(p)} />
      </div>
      <div className="flex items-center gap-4 mt-3">
        {(t.kind === 'buy' || t.kind === 'loan') && <MoodGauge label={`Humeur de ${g.clubs[p.club]?.short || 'club'}`} v={t.mood} />}
        <MoodGauge label={`Agent ${AGENTS[p.agent].label.toLowerCase()}`} v={t.pMood} />
      </div>

      <div className="mt-2 rounded-[10px] bg-deep p-2 max-h-[30vh] landscape:max-h-[36vh] overflow-y-auto flex flex-col-reverse">
        <div className="space-y-1.5">{t.log.map((l, i) => <Bubble key={i} {...l} />)}
          {busy && <div className="flex justify-start"><div className="rounded-[12px] rounded-bl-[4px] bg-tile px-3 py-2 text-[12px] font-semibold text-cream/80 flex items-center gap-2"><span className="typing"><i /><i /><i /></span>{t.pending.kind === 'club' ? 'Le club étudie votre offre' : 'L\'agent en parle à son joueur'}</div></div>}
        </div>
      </div>
      {busy && (
        <div className="mt-2 rounded-[10px] bg-cream text-navy p-2.5 on-light">
          <div className="text-[13px] font-extrabold">Offre envoyée. Réponse attendue vers le {fmtDate(g, t.pending.due, { weekday: 'long', day: 'numeric', month: 'long' })}.</div>
          <div className="text-[12px] text-navy/65 font-semibold mt-0.5">Les jours passent avec « Continuer ». Vous serez prévenu dans la boîte.</div>
          <Btn small kind="blue" className="w-full mt-2" onClick={wait}>Continuer jusqu'à la réponse</Btn>
        </div>
      )}

      {!busy && t.status === 'club' && t.kind === 'buy' && (
        <div className="mt-3 space-y-2">
          <Stepper value={fee} onChange={setFee} step={step} min={0} max={uc.tBudget} format={money} label={`Votre offre · budget ${money(uc.tBudget)}`} />
          {t.ask > 0 && <FeeScale t={t} fee={fee + (swap ? value(g.players[swap], g.season) * 0.75 : 0)} />}
          {fc && <div className="flex items-center justify-between text-[12px] font-bold"><span className="text-muted">Pronostic de vos recruteurs</span><span className={`rounded-full px-2.5 py-0.5 ${fc[1] === 'good' ? 'bg-yellow text-navy' : fc[1] === 'mid' ? 'bg-cream text-navy' : 'bg-red text-cream'}`}>{fc[0]}</span></div>}
          {p.clause && <div className="text-[13px] font-bold text-yellow">Clause à {money(p.clause)}. Payez-la et le club ne peut pas dire non.</div>}
          <div>
            <div className="eyebrow text-muted mb-1.5">Mettre un joueur dans la balance</div>
            <select id="swap-player" value={swap || ''} onChange={(e) => setSwap(e.target.value || null)} className="w-full h-9 rounded-full bg-surface px-3 text-[13px] font-semibold">
              <option value="">Non, juste de l'argent</option>
              {mySquad.map((x) => <option key={x.id} value={x.id}>{fullName(x)} · {x.pos} · {ovr(x)} · {money(value(x, g.season))}</option>)}
            </select>
          </div>
          <Btn className="w-full" onClick={sendClub}>Envoyer</Btn>
        </div>
      )}
      {!busy && t.status === 'club' && t.kind === 'loan' && (
        <div className="mt-3 space-y-2">
          <div className="eyebrow text-muted">On paie quelle part de ses {money(p.wage)}/sem. ?</div>
          <Seg small value={pct} onChange={setPct} options={[[0.25, '25 %'], [0.5, '50 %'], [0.75, '75 %'], [1, '100 %']]} />
          <Btn className="w-full" onClick={sendClub}>Proposer le prêt</Btn>
        </div>
      )}
      {!busy && t.status === 'player' && t.loan && (
        <div className="mt-4">
          <p className="text-[14px] text-cream/80 font-semibold">Il vous coûtera {money(p.wage * (t.loanPct || 0.5))}/sem. Masse salariale ensuite : {money(bill + p.wage * (t.loanPct || 0.5))} sur {money(uc.wCap)}.</p>
          <Btn className="w-full mt-3" onClick={sendContract}>Boucler le prêt</Btn>
        </div>
      )}
      {!busy && t.status === 'player' && !t.loan && c && (
        <div className="mt-3 space-y-2">
          <Stepper value={c.wage} onChange={(v) => setC({ ...c, wage: v })} step={c.wage > 20000 ? 1000 : c.wage > 4000 ? 250 : 50} min={100} format={(v) => `${money(v)}/sem.`} label="Salaire par semaine" />
          <div><div className="eyebrow text-muted mb-1.5">Durée · il veut {t.years[0]} à {t.years[1]} ans</div><Seg small value={c.years} onChange={(v) => setC({ ...c, years: v })} options={[1, 2, 3, 4, 5].map((y) => [y, `${y} an${y > 1 ? 's' : ''}`])} /></div>
          <Stepper value={c.bonus} onChange={(v) => setC({ ...c, bonus: v })} step={c.wage > 5000 ? 10000 : 2000} min={0} format={money} label="Prime à la signature" />
          <div>
            <div className="flex items-center justify-between mb-1"><span className="eyebrow text-muted">Clause libératoire</span><button className="text-yellow text-[13px] font-extrabold min-h-[36px]" onClick={() => setC({ ...c, clause: c.clause ? 0 : Math.round(val * 2.5 / 1e5) * 1e5 })}>{c.clause ? 'Enlever' : 'Ajouter'}</button></div>
            {c.clause ? <Stepper value={c.clause} onChange={(v) => setC({ ...c, clause: v })} step={Math.max(1e5, Math.round(val / 10 / 1e5) * 1e5)} min={1e5} format={money} /> : <div className="text-[13px] text-muted font-semibold">Sans clause, vous gardez la main. Certains agents la réclament quand même.</div>}
          </div>
          <div><div className="eyebrow text-muted mb-1.5">Sa place dans le groupe · il espère « {ROLES[t.expRole].label.toLowerCase()} »</div><Seg small value={c.role} onChange={(v) => setC({ ...c, role: v })} options={Object.entries(ROLES).map(([k, r]) => [k, r.label])} /></div>
          <div className="rounded-[10px] bg-cream text-navy p-2.5 text-[13px] space-y-1 font-semibold">
            <div className="flex justify-between gap-2"><span className="text-navy/65">Masse salariale ensuite</span><b className={bill - (p.club === g.user ? p.wage : 0) + c.wage > uc.wCap ? 'text-red' : ''}>{money(bill - (p.club === g.user ? p.wage : 0) + c.wage)} / {money(uc.wCap)}</b></div>
            {t.kind !== 'renew' && <div className="flex justify-between gap-2"><span className="text-navy/65">À sortir tout de suite</span><b>{money((t.fee || 0) + c.bonus)}</b></div>}
            {mood && <div className="flex justify-between items-center gap-2"><span className="text-navy/65">Notre pronostic</span><b className={`rounded-full px-2.5 py-0.5 text-[12px] ${mood[1]}`}>{mood[0]}</b></div>}
          </div>
          <Btn className="w-full" onClick={sendContract}>Proposer ce contrat</Btn>
        </div>
      )}
      {t.status === 'done' && <div className="mt-3 rounded-[10px] bg-yellow text-navy p-3 font-display text-[20px] text-center pop-in">C'est signé</div>}
      {t.status === 'failed' && <div className="mt-3 rounded-[10px] bg-red p-3 text-[13px] text-center font-bold">Ils ont raccroché. Retentez plus tard.</div>}
    </Sheet>
  );
}
