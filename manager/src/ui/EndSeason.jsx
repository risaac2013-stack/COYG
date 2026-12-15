import React from 'react';
import { useGame, Crest, Btn, Card, Title, Stat, Icon } from './kit.jsx';
import { nextSeason, takeJob, squadOf, OBJ, userClub } from '../game.js';
import { openTalk } from '../market.js';
import { ovr, fullName, longName } from '../player.js';
import { DIVISIONS, POS_LINE } from '../data.js';
import { money } from '../util.js';

export function EndSeason() {
  const { g, act, confirm, openTalk: show, toast, setTab } = useGame();
  const s = g.summary;
  const uc = userClub(g);
  const expiring = squadOf(g, g.user).filter((p) => p.until <= g.season && !p.loan);
  const headline = s.champion ? 'Champions !' : s.promoted ? 'Promus !' : s.relegated ? 'Relégués' : `${s.pos}e place`;
  const go = () => { act((d) => nextSeason(d)); setTab('home'); toast('Nouvelle saison : le mercato d\'été est ouvert.', 'good'); };
  return (
    <div className="fixed inset-0 z-40 bg-night overflow-y-auto">
      <div className="mx-auto max-w-[480px] px-4 pt-6 pb-28">
        <div className={`rounded-3xl p-5 border ${s.champion || s.promoted ? 'border-pitch/50 bg-gradient-to-br from-[#153f2c] to-surface' : s.relegated ? 'border-red/40 bg-gradient-to-br from-[#3a1518] to-surface' : 'border-line bg-surface'}`}>
          <div className="flex items-center gap-3"><Crest club={uc} size={44} /><div><div className="text-[13px] text-muted">Bilan {s.label} · {DIVISIONS[s.div].name}</div><div className="font-display text-[40px] font-bold leading-none mt-1 pop-in">{headline}</div></div></div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            <Stat label="Points" value={s.pts} />
            <Stat label="Victoires-nuls-défaites" value={`${s.w}-${s.d}-${s.l}`} />
            <Stat label="Buts" value={`${s.gf}:${s.ga}`} />
            <Stat label="Board" value={Math.round(s.conf)} accent={s.dConf >= 0 ? 'text-pitch' : 'text-red'} sub={`${s.dConf >= 0 ? '+' : ''}${Math.round(s.dConf)}`} />
          </div>
        </div>

        <Card className="mt-3">
          <div className="text-[13px] text-muted">Objectif : {OBJ[s.obj].label.toLowerCase()}</div>
          <div className="font-semibold mt-1">{s.verdict}</div>
          {s.sacked && <div className="text-red font-semibold mt-2">Le board a décidé de se séparer de vous.</div>}
        </Card>

        <Card className="mt-3">
          <div className="flex items-center justify-between"><div className="font-semibold">Fair-play financier</div><span className={`text-[13px] font-semibold ${s.ffp.ok ? 'text-pitch' : 'text-red'}`}>{s.ffp.ok ? 'Conforme' : 'Sanctionné'}</span></div>
          <p className="text-[14px] text-muted mt-1">{s.ffp.verdict}</p>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <Stat label="Résultat FFP" value={money(s.ffp.result, { sign: true })} accent={s.ffp.result >= 0 ? 'text-pitch' : 'text-red'} />
            <Stat label="Trésorerie" value={money(s.balance)} />
          </div>
        </Card>

        <Title>Distinctions</Title>
        <div className="space-y-2">
          {s.topScorer && <Card className="!p-3"><div className="text-[13px] text-muted">Meilleur buteur de la division</div><div className="font-semibold">{s.topScorer.name} ({s.topScorer.club}) · {s.topScorer.g} buts</div></Card>}
          {s.best && <Card className="!p-3"><div className="text-[13px] text-muted">Joueur de la saison au club</div><div className="font-semibold">{s.best.name} · note moyenne {s.best.r}</div></Card>}
          {s.young && <Card className="!p-3"><div className="text-[13px] text-muted">Révélation (moins de 22 ans)</div><div className="font-semibold">{s.young.name}, {s.young.age} ans · {s.young.r}</div></Card>}
        </div>

        <Title>Mouvements</Title>
        <Card className="space-y-2 text-[14px]">
          {DIVISIONS.map((d, di) => (
            <div key={di}>
              <div className="flex items-center gap-2"><Icon name="trophy" size={16} className="text-amber" /><span className="text-muted">{d.name} :</span><b className="truncate">{g.clubs[s.champions[di]].name}</b></div>
              {s.up[di].length > 0 && <div className="text-pitch ml-6">Montent : {s.up[di].map((c) => g.clubs[c].name).join(', ')}</div>}
              {s.down[di].length > 0 && <div className="text-red ml-6">Descendent : {s.down[di].map((c) => g.clubs[c].name).join(', ')}</div>}
            </div>
          ))}
        </Card>

        {!s.sacked && (
          <>
            <Title>Fins de contrat</Title>
            {expiring.length ? (
              <div className="space-y-2">
                {expiring.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 rounded-2xl bg-surface border border-line px-3 py-2">
                    <span className="flex-1 min-w-0"><span className="font-semibold">{longName(p)}</span><span className="text-[13px] text-muted"> · {p.pos} · {p.age + 1} ans · {ovr(p)}</span></span>
                    <Btn small kind="ghost" onClick={() => { const t = act((d) => openTalk(d, p.id, 'renew')); show(p.id); if (t.status === 'failed') toast(`${fullName(p)} refuse de prolonger.`, 'bad'); }}>Prolonger</Btn>
                  </div>
                ))}
                <p className="text-[13px] text-muted px-1">Sans accord, ces joueurs partiront libres.</p>
              </div>
            ) : <p className="text-[14px] text-muted px-1">Aucun contrat n'arrive à échéance.</p>}
          </>
        )}
      </div>
      <div className="fixed bottom-0 inset-x-0">
        <div className="mx-auto max-w-[480px] p-4 bg-gradient-to-t from-night via-night to-transparent">
          <Btn className="w-full" onClick={() => expiring.length && !s.sacked ? confirm('Passer à la saison suivante ?', `${expiring.length} joueur${expiring.length > 1 ? 's partiront' : ' partira'} libre${expiring.length > 1 ? 's' : ''} : ${expiring.map(fullName).join(', ')}.`, go) : go()}>
            {s.sacked ? 'Continuer' : 'Passer à la saison suivante'}
          </Btn>
        </div>
      </div>
    </div>
  );
}

export function Sacked() {
  const { g, act, toast, replace, setTab } = useGame();
  return (
    <div className="fixed inset-0 z-40 bg-night overflow-y-auto">
      <div className="mx-auto max-w-[480px] px-4 pt-8 pb-10">
        <div className="rounded-3xl p-5 border border-red/40 bg-gradient-to-br from-[#3a1518] to-surface">
          <div className="text-[13px] text-red font-semibold">Communiqué officiel</div>
          <div className="font-display text-[38px] font-bold leading-tight mt-1">Vous êtes limogé</div>
          <p className="text-[15px] text-muted mt-2">{g.sackReason}</p>
        </div>
        <Title>Propositions de poste</Title>
        <div className="space-y-2">
          {(g.jobOffers || []).map((cid) => { const c = g.clubs[cid]; return (
            <button key={cid} onClick={() => { act((d) => takeJob(d, cid)); setTab('home'); toast(`Bienvenue à ${c.name} !`, 'good'); }} className="w-full flex items-center gap-3 p-3 rounded-2xl border border-line bg-surface text-left">
              <Crest club={c} size={38} />
              <div className="flex-1 min-w-0"><div className="font-semibold truncate">{c.name}</div><div className="text-[13px] text-muted">{DIVISIONS[c.div].name} · trésorerie {money(c.balance)}</div></div>
              <span className="text-pitch font-semibold text-[14px]">Signer</span>
            </button>
          ); })}
        </div>
        <Btn kind="ghost" className="w-full mt-4" onClick={() => { try { localStorage.removeItem('vestiaire-carriere-v1'); } catch {} replace(null); }}>Nouvelle carrière</Btn>
      </div>
    </div>
  );
}
