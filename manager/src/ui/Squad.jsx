import React, { useMemo, useState } from 'react';
import { useGame, Sheet, PosTag, Ovr, Stars, Bar, Chip, Seg, Btn, Card, Empty, Icon, Crest, moodColor, Stat } from './kit.jsx';
import { squadOf, academyOf, loanedOut, userClub, releasePlayer, releaseCost, promoteYouth, loanOut, isWindow, wageBill } from '../game.js';
import { openTalk, canRecruit } from '../market.js';
import { ovr, value, potentialRange, potStars, longName, fullName, expectedRole } from '../player.js';
import { POS_LINE, ATTRS, ATTR_LABEL, POS_LABEL, PERSONALITIES, AGENTS, ROLES, DIVISIONS } from '../data.js';
import { money, avg, clamp } from '../util.js';
import { START_YEAR } from '../gen.js';

export function PlayerRow({ p, onClick, right, own = true }) {
  const { g } = useGame();
  const o = ovr(p);
  const flags = [];
  if (p.inj > 0) flags.push(<span key="i" className="text-red text-[12px] font-bold flex items-center gap-0.5"><Icon name="cross" size={12} />{p.inj}s</span>);
  if (p.susp > 0) flags.push(<span key="s" className="text-red text-[12px] font-bold flex items-center"><Icon name="card" size={12} />{p.susp}</span>);
  if (p.wantsLeave) flags.push(<span key="w" className="text-amber text-[12px] font-semibold">Veut partir</span>);
  if (p.listed) flags.push(<span key="l" className="text-sky text-[12px] font-semibold">Liste</span>);
  if (own && p.until <= g.season && !p.youth && !(p.loan && p.loan.to === g.user)) flags.push(<span key="c" className="text-amber text-[12px] font-semibold">Fin contrat</span>);
  if (p.loan && p.loan.to === g.user) flags.push(<span key="p" className="text-sky text-[12px] font-semibold">Prêté</span>);
  return (
    <button data-row="player" onClick={onClick} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl bg-surface border border-line text-left active:bg-surface2 transition">
      <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0"><span className="font-semibold truncate">{fullName(p)}</span>{flags}</div>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[13px] text-muted w-[42px] shrink-0">{p.age} ans</span>
          <Stars value={potStars(p, own)} size={11} />
          {own && <div className="flex-1 max-w-[70px]"><Bar value={p.fit} h={4} /></div>}
          {own && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: moodColor(p.mor) }} title="Moral" />}
        </div>
      </div>
      {right}
      <Ovr v={o} />
    </button>
  );
}

const LINES = [['all', 'Tous'], ['G', 'GB'], ['D', 'Déf.'], ['M', 'Mil.'], ['A', 'Att.']];
const SORTS = { ovr: ['Note', (p) => -ovr(p)], age: ['Âge', (p) => p.age], val: ['Valeur', (p) => -value(p)], fit: ['Forme', (p) => -p.form], wage: ['Salaire', (p) => -p.wage] };

export function Squad() {
  const { g, openPlayer } = useGame();
  const [seg, setSeg] = useState('first');
  const [line, setLine] = useState('all');
  const [sort, setSort] = useState('ovr');
  const sq = squadOf(g, g.user);
  const list = seg === 'first' ? sq : seg === 'youth' ? academyOf(g, g.user) : loanedOut(g, g.user);
  const shown = list.filter((p) => line === 'all' || POS_LINE[p.pos] === line).sort((a, b) => SORTS[sort][1](a) - SORTS[sort][1](b));
  const uc = userClub(g);
  return (
    <div className="fade-in">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Joueurs" value={sq.length} sub={`${academyOf(g, g.user).length} à l'académie`} />
        <Stat label="Âge moyen" value={avg(sq.map((p) => p.age)).toFixed(1)} />
        <Stat label="Moral" value={Math.round(avg(sq.map((p) => p.mor)))} accent={avg(sq.map((p) => p.mor)) > 60 ? 'text-pitch' : 'text-amber'} />
      </div>
      <div className="mt-3"><Seg value={seg} onChange={setSeg} options={[['first', 'Équipe première'], ['youth', 'Académie'], ['loan', 'Prêtés']]} /></div>
      <div className="flex gap-2 mt-3 overflow-x-auto no-scrollbar">{LINES.map(([k, l]) => <Chip key={k} active={line === k} onClick={() => setLine(k)}>{l}</Chip>)}</div>
      <div className="flex items-center gap-2 mt-2 overflow-x-auto no-scrollbar text-[13px] text-muted">Trier : {Object.entries(SORTS).map(([k, [l]]) => <button key={k} onClick={() => setSort(k)} className={`min-h-[36px] px-2 rounded-lg ${sort === k ? 'text-pitch font-semibold' : ''}`}>{l}</button>)}</div>
      <div className="space-y-2 mt-1">
        {shown.length ? shown.map((p) => <PlayerRow key={p.id} p={p} onClick={() => openPlayer(p.id)} />)
          : <Empty title={seg === 'youth' ? 'Académie vide' : seg === 'loan' ? 'Aucun joueur prêté' : 'Aucun joueur'} text={seg === 'youth' ? 'Une nouvelle génération arrive à chaque intersaison. Améliorez le centre de formation pour de meilleurs profils.' : seg === 'loan' ? 'Prêtez un jeune pour lui offrir du temps de jeu : il progressera selon ses minutes.' : 'Aucun joueur ne correspond à ce filtre.'} />}
      </div>
      {seg === 'first' && <p className="text-[13px] text-muted mt-3 px-1">Masse salariale : {money(wageBill(g, g.user))} / {money(uc.wCap)} par semaine.</p>}
    </div>
  );
}

function AttrBars({ p }) {
  const keys = p.pos === 'GB' ? ['gar', 'phy', 'pas', 'vit'] : ATTRS.filter((k) => k !== 'gar');
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
      {keys.map((k) => {
        const v = Math.round(p.a[k]);
        return (
          <div key={k}>
            <div className="flex justify-between text-[13px]"><span className="text-muted">{ATTR_LABEL[k]}</span><span className="font-display font-bold tabular-nums">{v}</span></div>
            <Bar value={v} h={5} color={v >= 75 ? 'bg-pitch' : v >= 60 ? 'bg-sky' : v >= 45 ? 'bg-amber' : 'bg-red'} />
          </div>
        );
      })}
    </div>
  );
}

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
    if (t.status === 'failed') toast('Discussion impossible pour le moment.', 'bad');
  };

  return (
    <Sheet open={!!p} onClose={onClose} title={longName(p)} full>
      <div className="flex items-center gap-3">
        <div className="w-[68px] h-[68px] rounded-2xl bg-surface2 border border-line grid place-items-center"><Ovr v={o} size="lg" /></div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><PosTag pos={p.pos} line={POS_LINE[p.pos]} /><span className="text-[14px] text-muted truncate">{POS_LABEL[p.pos]}</span></div>
          <div className="text-[14px] mt-1">{p.age} ans · {p.nat} · {PERSONALITIES[p.pers].label}</div>
          <div className="flex items-center gap-2 mt-1 text-[13px] text-muted"><Stars value={potStars(p, mine)} size={12} /> Potentiel {lo === hi ? lo : `${lo}–${hi}`}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3 text-[14px]">
        {club ? <><Crest club={club} size={20} /><span className="truncate">{club.name}</span></> : <span className="text-amber font-semibold">Agent libre</span>}
        {atClub && <span className="text-muted truncate">· en prêt à {atClub.name}</span>}
      </div>

      <div className="grid grid-cols-3 gap-2 mt-3">
        <Stat label="Valeur" value={money(val)} />
        <Stat label="Salaire" value={money(p.wage)} sub="par semaine" />
        <Stat label="Contrat" value={p.club ? (p.youth ? 'Académie' : `${START_YEAR + p.until}`) : '—'} sub={p.clause ? `Clause ${money(p.clause)}` : 'Sans clause'} />
      </div>

      {p.inj > 0 && <div className="mt-3 rounded-xl bg-red/10 border border-red/30 px-3 py-2 text-[14px] text-red">{p.injName} · retour dans {p.inj} semaine{p.inj > 1 ? 's' : ''}</div>}
      {p.susp > 0 && <div className="mt-2 rounded-xl bg-red/10 border border-red/30 px-3 py-2 text-[14px] text-red">Suspendu {p.susp} match{p.susp > 1 ? 's' : ''}</div>}
      {p.wantsLeave && <div className="mt-2 rounded-xl bg-amber/10 border border-amber/30 px-3 py-2 text-[14px] text-amber">A demandé à être transféré.</div>}

      <h3 className="font-display text-lg font-bold mt-5 mb-2">Attributs</h3>
      <AttrBars p={p} />

      {mine && !p.youth && (
        <>
          <h3 className="font-display text-lg font-bold mt-5 mb-2">État</h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            {[['Fraîcheur', p.fit], ['Moral', p.mor], ['Forme', p.form], ['Satisfaction', p.happy]].map(([l, v]) => (
              <div key={l}><div className="flex justify-between text-[13px]"><span className="text-muted">{l}</span><span className="font-display font-bold">{Math.round(v)}</span></div><Bar value={v} h={5} /></div>
            ))}
          </div>
          <div className="mt-3 text-[14px] flex items-center justify-between">
            <span className="text-muted">Statut promis</span>
            <button className="font-semibold text-sky min-h-[40px]" onClick={() => setRoleOpen(!roleOpen)}>{ROLES[p.role]?.label || '—'}</button>
          </div>
          {roleOpen && (
            <div className="flex flex-wrap gap-2 mb-2">
              {Object.entries(ROLES).map(([k, r]) => (
                <Chip key={k} active={p.role === k} onClick={() => {
                  act((d) => { const q = d.players[p.id]; const diff = ROLES[q.role].rank - r.rank; q.role = k; q.happy = clamp(q.happy + (diff > 0 ? 5 : diff < 0 ? -12 * -diff : 0), 0, 100); });
                  setRoleOpen(false);
                  toast(ROLES[k].rank > ROLES[p.role].rank ? `${fullName(p)} n'apprécie pas d'être rétrogradé.` : `Nouveau statut : ${r.label}.`, ROLES[k].rank > ROLES[p.role].rank ? 'bad' : 'good');
                }}>{r.label}</Chip>
              ))}
            </div>
          )}
          <div className="text-[13px] text-muted">Agent : {AGENTS[p.agent].label}. Statut attendu dans l'effectif actuel : {ROLES[expectedRole(p, squadOf(g, g.user))].label.toLowerCase()}.</div>
        </>
      )}

      <h3 className="font-display text-lg font-bold mt-5 mb-2">{p.st.apps ? 'Saison en cours' : 'Saison précédente'}</h3>
      <div className="grid grid-cols-4 gap-2">
        <Stat label="Matchs" value={st.apps} />
        <Stat label="Buts" value={st.g} />
        <Stat label="PD" value={st.as} />
        <Stat label="Note" value={st.apps ? (st.rt / st.apps).toFixed(1) : '–'} />
      </div>
      {p.hist?.length > 0 && <div className="flex gap-1.5 mt-2 text-[13px] items-center text-muted">Dernières notes {p.hist.map((r, i) => <span key={i} className={`px-1.5 rounded font-bold ${r >= 7.5 ? 'bg-pitch/20 text-pitch' : r >= 6.5 ? 'bg-white/10 text-ink' : 'bg-red/20 text-red'}`}>{r.toFixed(1)}</span>)}</div>}
      <div className="text-[13px] text-muted mt-2">Carrière : {p.car.apps + p.st.apps} matchs, {p.car.g + p.st.g} buts.</div>

      {/* Actions */}
      <div className="mt-6 space-y-2">
        {mine && p.youth && (
          <>
            <Btn className="w-full" onClick={() => { act((d) => promoteYouth(d, p.id)); toast(`${fullName(p)} intègre l'équipe première.`, 'good'); onClose(); }}>Intégrer à l'équipe première</Btn>
            <Btn kind="ghost" className="w-full" onClick={() => confirm('Prêter ce jeune ?', `${longName(p)} partira jusqu'à la fin de la saison. Il progressera selon son temps de jeu dans son club d'accueil.`, () => { const r = act((d) => loanOut(d, p.id)); toast(r.msg, r.ok ? 'good' : 'bad'); onClose(); })}>Prêter pour la saison</Btn>
            <Btn kind="danger" className="w-full" onClick={() => confirm('Libérer ce jeune ?', `${longName(p)} quittera définitivement l'académie.`, () => { act((d) => releasePlayer(d, p.id)); toast(`${fullName(p)} est libéré.`); onClose(); }, { danger: true, ok: 'Libérer' })}>Libérer</Btn>
          </>
        )}
        {mine && !p.youth && here && (
          <>
            <Btn className="w-full" onClick={() => talk('renew')}>Prolonger le contrat</Btn>
            <div className="grid grid-cols-2 gap-2">
              <Btn kind="ghost" onClick={() => { act((d) => { const q = d.players[p.id]; q.listed = !q.listed; q.ask = value(q, d.season); }); toast(p.listed ? 'Retiré de la liste des transferts.' : 'Placé sur la liste des transferts. Les offres arriveront pendant le mercato.'); }}>{p.listed ? 'Retirer de la liste' : 'Mettre en vente'}</Btn>
              <Btn kind="ghost" onClick={() => confirm('Prêter ce joueur ?', `${longName(p)} sera prêté jusqu'à la fin de la saison. Le club d'accueil prendra en charge une partie de son salaire.`, () => { const r = act((d) => loanOut(d, p.id)); toast(r.msg, r.ok ? 'good' : 'bad'); onClose(); })}>Prêter</Btn>
            </div>
            <Btn kind="danger" className="w-full" onClick={() => confirm('Résilier le contrat ?', `Indemnité de résiliation : ${money(releaseCost(g, p))} (50 % des salaires restants). La valeur comptable restante sera passée en charge. Décision irréversible.`, () => { const c = act((d) => releasePlayer(d, p.id)); toast(`${fullName(p)} est libéré (${money(c)}).`); onClose(); }, { danger: true, ok: 'Résilier' })}>Résilier le contrat</Btn>
          </>
        )}
        {mine && p.loan && !here && <p className="text-[14px] text-muted">En prêt jusqu'à la fin de saison. Il reviendra automatiquement.</p>}
        {!mine && !(p.loan && p.loan.to === g.user) && (
          <>
            {!rec.ok && <div className="rounded-xl bg-amber/10 border border-amber/30 px-3 py-2 text-[14px] text-amber">{rec.why}</div>}
            {p.club ? (
              <div className="grid grid-cols-2 gap-2">
                <Btn disabled={!rec.ok} onClick={() => talk('buy')}>Faire une offre</Btn>
                <Btn kind="ghost" disabled={!rec.ok} onClick={() => talk('loan')}>Demander un prêt</Btn>
              </div>
            ) : <Btn className="w-full" disabled={!rec.ok} onClick={() => talk('free')}>Négocier un contrat</Btn>}
            {g.talks[p.id] && g.talks[p.id].status !== 'done' && <Btn kind="ghost" className="w-full" onClick={() => { onClose(); showTalk(p.id); }}>Reprendre la négociation</Btn>}
          </>
        )}
        {p.loan && p.loan.to === g.user && <p className="text-[14px] text-muted">Prêté par {g.clubs[p.loan.from]?.name} jusqu'à la fin de saison ({Math.round(p.loan.pct * 100)} % du salaire à votre charge).</p>}
      </div>
    </Sheet>
  );
}
