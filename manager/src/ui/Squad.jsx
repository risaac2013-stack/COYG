import React, { useState } from 'react';
import { useGame, Sheet, PosTag, Ovr, Stars, Bar, Chip, Seg, Btn, Empty, Icon, Crest, moodColor, Stat, Spark, Panel } from './kit.jsx';
import { squadOf, academyOf, loanedOut, userClub, releasePlayer, releaseCost, promoteYouth, loanOut, wageBill } from '../game.js';
import { openTalk, canRecruit } from '../market.js';
import { ovr, value, potentialRange, potStars, longName, fullName, expectedRole } from '../player.js';
import { POS_LINE, ATTRS, ATTR_LABEL, POS_LABEL, PERSONALITIES, AGENTS, ROLES } from '../data.js';
import { LEAGUES } from '../clubs.js';
import { money, avg, clamp } from '../util.js';
import { START_YEAR } from '../gen.js';

const Flag = ({ tone = 'cream', children }) => (
  <span className={`shrink-0 rounded-full px-1.5 h-[18px] inline-flex items-center gap-0.5 text-[10px] font-extrabold ${tone === 'red' ? 'bg-red text-cream' : tone === 'yellow' ? 'bg-yellow text-navy' : 'bg-cream/20 text-cream'}`}>{children}</span>
);

export function PlayerRow({ p, onClick, right, own = true }) {
  const { g } = useGame();
  const o = ovr(p);
  const flags = [];
  if (p.inj > 0) flags.push(<Flag key="i" tone="red"><Icon name="cross" size={10} />{p.inj} sem.</Flag>);
  if (p.susp > 0) flags.push(<Flag key="s" tone="red"><Icon name="card" size={10} />{p.susp}</Flag>);
  if (p.wantsLeave) flags.push(<Flag key="w" tone="red">Veut partir</Flag>);
  if (p.listed) flags.push(<Flag key="l">À vendre</Flag>);
  if (own && p.until <= g.season && !p.youth && !(p.loan && p.loan.to === g.user)) flags.push(<Flag key="c" tone="yellow">Fin de contrat</Flag>);
  if (p.loan && p.loan.to === g.user) flags.push(<Flag key="p">Prêté</Flag>);
  return (
    <button data-row="player" onClick={onClick} className="w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[8px] bg-surface text-left active:bg-tile transition">
      <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 min-w-0"><span className="font-extrabold truncate text-[13px]">{fullName(p)}</span>{flags}</div>
        <div className="flex items-center gap-2 mt-0.5">
          <span className="text-[12px] text-muted w-[40px] shrink-0 font-semibold">{p.age} ans</span>
          <Stars value={potStars(p, own)} size={11} />
          {own && <div className="flex-1 max-w-[64px]"><Bar value={p.fit} h={4} /></div>}
          {own && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: moodColor(p.mor) }} title="Moral" />}
        </div>
      </div>
      {right}
      <Ovr v={o} />
    </button>
  );
}

const LINES = [['all', 'Tous'], ['G', 'G'], ['D', 'Déf'], ['M', 'Mil'], ['A', 'Att']];

// Tableau dense : une ligne par joueur, tri par en-tête
export const COLS = {
  pos: { label: 'Pos', cls: 'w-[42px]', sort: (p) => ['G', 'D', 'M', 'A'].indexOf(POS_LINE[p.pos]), cell: (p) => <PosTag pos={p.pos} line={POS_LINE[p.pos]} /> },
  age: { label: 'Âge', cls: 'w-[34px] text-right', sort: (p) => p.age, cell: (p) => p.age },
  ovr: { label: 'Note', cls: 'w-[38px] text-right', sort: (p) => -ovr(p), cell: (p) => <Ovr v={ovr(p)} size="sm" /> },
  pot: { label: 'Pot.', cls: 'w-[62px]', sort: (p, own) => -potStars(p, own), cell: (p, own) => <Stars value={potStars(p, own)} size={10} /> },
  fit: { label: 'Cond.', cls: 'w-[54px]', sort: (p) => -p.fit, cell: (p) => <span className="flex items-center gap-1"><span className="flex-1"><Bar value={p.fit} h={4} color={p.fit < 60 ? 'bg-red' : p.fit < 80 ? 'bg-cream' : 'bg-yellow'} /></span></span> },
  mor: { label: 'Mor.', cls: 'w-[34px] text-center', sort: (p) => -p.mor, cell: (p) => <span className="inline-block w-2 h-2 rounded-full" style={{ background: moodColor(p.mor) }} title={`Moral ${Math.round(p.mor)}`} /> },
  form: { label: 'Forme', cls: 'w-[40px] text-right', sort: (p) => -p.form, cell: (p) => Math.round(p.form) },
  val: { label: 'Valeur', cls: 'w-[64px] text-right', sort: (p, own, g) => -value(p, g.season), cell: (p, own, g) => money(value(p, g.season)) },
  wage: { label: 'Salaire', cls: 'w-[60px] text-right', sort: (p) => -p.wage, cell: (p) => money(p.wage) },
  until: { label: 'Fin', cls: 'w-[42px] text-right', sort: (p) => p.until, cell: (p, own, g) => (p.club ? (p.youth ? '—' : <span className={own && p.until <= g.season ? 'text-yellow font-extrabold' : ''}>{START_YEAR + p.until}</span>) : 'Libre') },
  club: { label: 'Club', cls: 'w-[110px]', sort: (p, own, g) => (p.club ? g.clubs[p.club].name : 'zzz'), cell: (p, own, g) => (p.club ? <span className="flex items-center gap-1 min-w-0"><Crest club={g.clubs[p.club]} size={14} /><span className="truncate">{g.clubs[p.club].short}</span></span> : <span className="text-yellow font-bold">Libre</span>) },
};

function flagsOf(g, p, own) {
  const f = [];
  if (p.inj > 0) f.push(<Flag key="i" tone="red"><Icon name="cross" size={9} />{p.inj}</Flag>);
  if (p.susp > 0) f.push(<Flag key="s" tone="red"><Icon name="card" size={9} />{p.susp}</Flag>);
  if (p.wantsLeave) f.push(<Flag key="w" tone="red">Départ</Flag>);
  if (p.listed) f.push(<Flag key="l">Vente</Flag>);
  if (p.loan && p.loan.to === g.user) f.push(<Flag key="p">Prêt</Flag>);
  if (g.talks[p.id]?.pending) f.push(<Flag key="t" tone="yellow">Offre</Flag>);
  return f;
}

export function PlayerTable({ list, cols, own = true, hide = [], onRow, initialSort = 'ovr', limit }) {
  const { g } = useGame();
  const [sort, setSort] = useState(initialSort);
  const [dir, setDir] = useState(1);
  const key = (p) => (sort === 'name' ? p.ln : COLS[sort].sort(p, own, g));
  const rows = (sort === 'given' ? [...list] : [...list].sort((a, b) => { const x = key(a), y = key(b); return (x < y ? -1 : x > y ? 1 : 0) * dir; })).slice(0, limit || 999);
  const clickSort = (k) => { if (k === sort) setDir(-dir); else { setSort(k); setDir(1); } };
  const th = (k, label, cls) => (
    <th key={k} className={`th font-extrabold h-7 px-1 ${cls} ${hide.includes(k) ? 'portrait:hidden' : ''}`}>
      <button onClick={() => clickSort(k)} className={`uppercase ${sort === k ? 'text-yellow' : ''}`}>{label}{sort === k ? (dir > 0 ? ' ↓' : ' ↑') : ''}</button>
    </th>
  );
  return (
    <table className="w-full text-[12px] border-separate border-spacing-0 table-fixed">
      <thead className="sticky top-0 bg-surface z-[1]">
        <tr className="text-left">
          {th('pos', 'Pos', COLS.pos.cls)}
          {th('name', 'Nom', '')}
          {cols.map((k) => th(k, COLS[k].label, COLS[k].cls))}
        </tr>
      </thead>
      <tbody>
        {rows.map((p, i) => (
          <tr key={p.id} data-row="player" onClick={() => onRow(p)} className={`cursor-pointer active:bg-tile ${i % 2 ? '' : 'bg-deep/30'} hover:bg-tile/60`}>
            <td className="px-1 h-8 rounded-l-[6px]">{COLS.pos.cell(p)}</td>
            <td className="px-1 h-8 min-w-0"><span className="flex items-center gap-1 min-w-0"><span className="font-bold truncate text-[13px]">{fullName(p)}</span>{flagsOf(g, p, own)}</span></td>
            {cols.map((k, j) => <td key={k} className={`px-1 h-8 tabular-nums ${COLS[k].cls} ${hide.includes(k) ? 'portrait:hidden' : ''} ${j === cols.length - 1 ? 'rounded-r-[6px]' : ''}`}>{COLS[k].cell(p, own, g)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Squad() {
  const { g, openPlayer } = useGame();
  const [seg, setSeg] = useState('first');
  const [line, setLine] = useState('all');
  const sq = squadOf(g, g.user);
  const youth = academyOf(g, g.user);
  const loaned = loanedOut(g, g.user);
  const list = seg === 'first' ? sq : seg === 'youth' ? youth : loaned;
  const shown = list.filter((p) => line === 'all' || POS_LINE[p.pos] === line);
  const uc = userClub(g);
  const bill = wageBill(g, g.user);
  const unavailable = sq.filter((p) => p.inj > 0 || p.susp > 0).length;
  return (
    <Panel className="h-full" body="p-1"
      title={<span className="flex items-center gap-3">Effectif<span className="font-sans text-[11px] text-muted font-semibold normal-case portrait:hidden">{sq.length} joueurs · {avg(sq.map((p) => p.age)).toFixed(1)} ans de moyenne · {unavailable} indisponible{unavailable > 1 ? 's' : ''} · salaires {money(bill)} / {money(uc.wCap)}</span></span>}
      right={<>
        <div className="portrait:hidden"><Seg small value={line} onChange={setLine} options={LINES} /></div>
        <Seg small value={seg} onChange={setSeg} options={[['first', 'Équipe'], ['youth', `Centre · ${youth.length}`], ['loan', `Prêtés · ${loaned.length}`]]} />
      </>}>
      {shown.length ? <PlayerTable list={shown} onRow={(p) => openPlayer(p.id)} cols={seg === 'youth' ? ['age', 'ovr', 'pot', 'mor'] : ['age', 'ovr', 'pot', 'fit', 'mor', 'form', 'val', 'wage', 'until']} hide={['pot', 'form', 'val', 'wage', 'until', 'mor']} />
        : <Empty title={seg === 'youth' ? 'Centre vide' : seg === 'loan' ? 'Personne en prêt' : 'Personne ici'} text={seg === 'youth' ? 'Une fournée arrive à chaque intersaison.' : seg === 'loan' ? 'Un jeune qui ne joue pas stagne. En prêt, il progresse.' : null} />}
    </Panel>
  );
}

function AttrBars({ p }) {
  const keys = p.pos === 'GB' ? ['gar', 'phy', 'pas', 'vit'] : ATTRS.filter((k) => k !== 'gar');
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
      {keys.map((k) => {
        const v = Math.round(p.a[k]);
        return (
          <div key={k}>
            <div className="flex justify-between items-baseline text-[13px]"><span className="text-muted font-semibold">{ATTR_LABEL[k]}</span><span className="font-display text-[17px] tabular-nums">{v}</span></div>
            <Bar value={v} h={5} color={v >= 75 ? 'bg-yellow' : v >= 55 ? 'bg-cream' : 'bg-red'} />
          </div>
        );
      })}
    </div>
  );
}

const H3 = ({ children }) => <h3 className="font-display text-[14px] leading-none mt-4 mb-2">{children}</h3>;
const Note = ({ tone = 'red', children }) => <div className={`mt-2 rounded-[8px] px-2.5 py-1.5 text-[12px] font-bold ${tone === 'red' ? 'bg-red text-cream' : 'bg-cream text-navy'}`}>{children}</div>;

export function PlayerSheet({ pid, onClose }) {
  const { g, act, toast, confirm, openTalk: showTalk } = useGame();
  const p = pid ? g.players[pid] : null;
  const [roleOpen, setRoleOpen] = useState(false);
  if (!p) return <Sheet open={false} onClose={onClose} />;
  const mine = p.club === g.user;
  const here = p.at === g.user;
  const o = ovr(p);
  const [lo, hi] = potentialRange(p, mine);
  const val = value(p, g.season);
  const st = p.st.apps ? p.st : p.lastSt || p.st;
  const club = p.club ? g.clubs[p.club] : null;
  const atClub = p.at && p.at !== p.club ? g.clubs[p.at] : null;
  const rec = canRecruit(g);

  const talk = (kind) => {
    const t = act((d) => openTalk(d, p.id, kind));
    onClose();
    showTalk(p.id);
    if (t.status === 'failed') toast('Pas de discussion possible pour l\'instant.', 'bad');
  };

  return (
    <Sheet open={!!p} onClose={onClose} title={longName(p)} full>
      <div className="relative rounded-[10px] bg-tile p-3 overflow-hidden">
        <div className="relative flex items-center gap-4">
          <div className="w-[52px] h-[52px] rounded-full bg-navy grid place-items-center shrink-0"><Ovr v={o} /></div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2"><PosTag pos={p.pos} line={POS_LINE[p.pos]} /><span className="text-[13px] text-cream/80 font-semibold truncate">{POS_LABEL[p.pos]}</span></div>
            <div className="text-[14px] mt-1.5 font-semibold">{p.age} ans · {p.nat} · {PERSONALITIES[p.pers].label}</div>
            <div className="flex items-center gap-2 mt-1 text-[13px] text-cream/80 font-semibold"><Stars value={potStars(p, mine)} size={12} /> potentiel {lo === hi ? lo : `${lo} à ${hi}`}</div>
          </div>
        </div>
        <div className="relative flex items-center gap-2 mt-3 text-[14px] font-semibold">
          {club ? <><Crest club={club} size={22} /><span className="truncate">{club.name}</span><span className="text-cream/60">{LEAGUES[club.lg].short}</span></> : <span className="text-yellow font-extrabold">Sans club</span>}
          {atClub && <span className="text-cream/70 truncate">· prêté à {atClub.name}</span>}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mt-2">
        <Stat small label="Valeur" value={money(val)} />
        <Stat small label="Salaire" value={money(p.wage)} sub="par semaine" />
        <Stat small label="Contrat" value={p.club ? (p.youth ? 'Centre' : `${START_YEAR + p.until}`) : '—'} sub={p.clause ? `clause ${money(p.clause)}` : 'sans clause'} />
      </div>

      {p.inj > 0 && <Note>{p.injName}, retour dans {p.inj} semaine{p.inj > 1 ? 's' : ''}</Note>}
      {p.susp > 0 && <Note>Suspendu {p.susp} match{p.susp > 1 ? 's' : ''}</Note>}
      {p.wantsLeave && <Note>Il a demandé son transfert.</Note>}

      <H3>Profil</H3>
      <AttrBars p={p} />

      {mine && !p.youth && (
        <>
          <H3>Comment il va</H3>
          <div className="grid grid-cols-2 gap-x-5 gap-y-3">
            {[['Fraîcheur', p.fit], ['Moral', p.mor], ['Forme', p.form], ['Satisfaction', p.happy]].map(([l, v]) => (
              <div key={l}><div className="flex justify-between items-baseline text-[13px]"><span className="text-muted font-semibold">{l}</span><span className="font-display text-[17px]">{Math.round(v)}</span></div><Bar value={v} h={5} /></div>
            ))}
          </div>
          <div className="mt-4 text-[14px] flex items-center justify-between">
            <span className="text-muted font-semibold">Statut promis</span>
            <button className="font-extrabold text-yellow min-h-[40px]" onClick={() => setRoleOpen(!roleOpen)}>{ROLES[p.role]?.label || '—'} ›</button>
          </div>
          {roleOpen && (
            <div className="flex flex-wrap gap-2 mb-2">
              {Object.entries(ROLES).map(([k, r]) => (
                <Chip key={k} active={p.role === k} onClick={() => {
                  act((d) => { const q = d.players[p.id]; const diff = ROLES[q.role].rank - r.rank; q.role = k; q.happy = clamp(q.happy + (diff > 0 ? 5 : diff < 0 ? -12 * -diff : 0), 0, 100); });
                  setRoleOpen(false);
                  const down = ROLES[k].rank > ROLES[p.role].rank;
                  toast(down ? `${fullName(p)} n'a pas aimé.` : `${fullName(p)} : ${r.label.toLowerCase()}.`, down ? 'bad' : 'good');
                }}>{r.label}</Chip>
              ))}
            </div>
          )}
          <div className="text-[13px] text-muted leading-snug">Agent {AGENTS[p.agent].label.toLowerCase()}. Vu le reste de l'effectif, il se voit {ROLES[expectedRole(p, squadOf(g, g.user))].label.toLowerCase()}.</div>
        </>
      )}

      <H3>{p.st.apps ? 'Cette saison' : 'Saison dernière'}</H3>
      <div className="grid grid-cols-4 gap-2">
        <Stat small label="Matchs" value={st.apps} />
        <Stat small label="Buts" value={st.g} />
        <Stat small label="Passes D." value={st.as} />
        <Stat small label="Note" value={st.apps ? (st.rt / st.apps).toFixed(1) : '–'} />
      </div>
      {p.hist?.length > 0 && <div className="flex gap-1.5 mt-2.5 text-[13px] items-center text-muted font-semibold">5 derniers matchs {p.hist.map((r, i) => <span key={i} className={`px-2 py-0.5 rounded-full font-extrabold text-[12px] ${r >= 7.5 ? 'bg-yellow text-navy' : r >= 6.5 ? 'bg-cream/20 text-cream' : 'bg-red text-cream'}`}>{r.toFixed(1)}</span>)}</div>}
      <div className="text-[13px] text-muted mt-2 font-semibold">En carrière : {p.car.apps + p.st.apps} matchs, {p.car.g + p.st.g} buts.</div>

      <div className="mt-4 space-y-1.5">
        {mine && p.youth && (
          <>
            <Btn className="w-full" onClick={() => { act((d) => promoteYouth(d, p.id)); toast(`${fullName(p)} monte en équipe première.`, 'good'); onClose(); }}>Le faire monter en équipe première</Btn>
            <Btn kind="ghost" className="w-full" onClick={() => confirm('Le prêter ?', `${longName(p)} part jusqu'à la fin de la saison. Il progressera selon ses minutes là-bas.`, () => { const r = act((d) => loanOut(d, p.id)); toast(r.msg, r.ok ? 'good' : 'bad'); onClose(); })}>Prêter pour la saison</Btn>
            <Btn kind="danger" className="w-full" onClick={() => confirm('Le laisser partir ?', `${longName(p)} quitte le centre pour de bon.`, () => { act((d) => releasePlayer(d, p.id)); toast(`${fullName(p)} est libre.`); onClose(); }, { danger: true, ok: 'Libérer' })}>Libérer</Btn>
          </>
        )}
        {mine && !p.youth && here && (
          <>
            <Btn className="w-full" onClick={() => talk('renew')}>Prolonger</Btn>
            <div className="grid grid-cols-2 gap-2">
              <Btn kind="ghost" onClick={() => { act((d) => { const q = d.players[p.id]; q.listed = !q.listed; q.ask = value(q, d.season); }); toast(p.listed ? 'Retiré de la vente.' : 'Mis en vente. Les offres tombent pendant le mercato.'); }}>{p.listed ? 'Retirer de la vente' : 'Mettre en vente'}</Btn>
              <Btn kind="ghost" onClick={() => confirm('Le prêter ?', `${longName(p)} part jusqu'à l'été. Le club d'accueil paie une partie du salaire.`, () => { const r = act((d) => loanOut(d, p.id)); toast(r.msg, r.ok ? 'good' : 'bad'); onClose(); })}>Prêter</Btn>
            </div>
            <Btn kind="danger" className="w-full" onClick={() => confirm('Résilier son contrat ?', `Ça coûte ${money(releaseCost(g, p))}, soit la moitié des salaires restants. Ce qui reste à amortir passe en charge. Pas de retour en arrière.`, () => { const c = act((d) => releasePlayer(d, p.id)); toast(`${fullName(p)} est libre (${money(c)}).`); onClose(); }, { danger: true, ok: 'Résilier' })}>Résilier le contrat</Btn>
          </>
        )}
        {mine && p.loan && !here && <p className="text-[14px] text-muted">En prêt jusqu'à l'été, il reviendra tout seul.</p>}
        {!mine && !(p.loan && p.loan.to === g.user) && (
          <>
            {!rec.ok && <Note tone="cream">{rec.why}</Note>}
            {p.club ? (
              <div className="grid grid-cols-2 gap-2">
                <Btn disabled={!rec.ok} onClick={() => talk('buy')}>Faire une offre</Btn>
                <Btn kind="ghost" disabled={!rec.ok} onClick={() => talk('loan')}>Demander un prêt</Btn>
              </div>
            ) : <Btn className="w-full" disabled={!rec.ok} onClick={() => talk('free')}>Lui proposer un contrat</Btn>}
            {g.talks[p.id] && g.talks[p.id].status !== 'done' && <Btn kind="ghost" className="w-full" onClick={() => { onClose(); showTalk(p.id); }}>Reprendre la discussion</Btn>}
          </>
        )}
        {p.loan && p.loan.to === g.user && <div className="flex gap-2 text-[14px] text-muted"><Spark size={14} className="mt-1" /><span>Prêté par {g.clubs[p.loan.from]?.name} jusqu'à l'été. Vous payez {Math.round(p.loan.pct * 100)} % du salaire.</span></div>}
      </div>
    </Sheet>
  );
}
