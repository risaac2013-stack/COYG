import React from 'react';
import { useGame, Crest, Btn, Card, Title, Stat, Spark, Echo } from './kit.jsx';
import { nextSeason, takeJob, squadOf, userClub } from '../game.js';
import { openTalk } from '../market.js';
import { ovr, fullName, longName } from '../player.js';
import { LEAGUES, SIM_LEAGUES } from '../clubs.js';
import { money } from '../util.js';

const clubName = (g, cid) => g.clubs[cid]?.name || '?';

function Moves({ g, s }) {
  const leagues = [s.lg, ...SIM_LEAGUES.filter((k) => k !== s.lg)];
  return (
    <div className="space-y-2">
      {leagues.map((lg) => {
        const L = LEAGUES[lg];
        const champ = s.champs.find((c) => c.lg === lg);
        const up = s.moves.filter((m) => m.to === lg && m.why === 'up');
        const down = s.moves.filter((m) => m.from === lg && m.why === 'down');
        const po = s.playoffs[lg];
        const final = po?.games.find((x) => x.final);
        return (
          <div key={lg} className={`rounded-[10px] px-3 py-2 ${lg === s.lg ? 'bg-cream text-navy' : 'bg-surface'}`}>
            <div className="flex items-center gap-2">
              <span className="eyebrow opacity-60 w-[86px] shrink-0 truncate">{L.short}</span>
              <Spark size={14} />
              <b className="truncate text-[14px]">{champ ? clubName(g, champ.cid) : ''}</b>
            </div>
            {up.length > 0 && <div className="text-[13px] font-semibold mt-1.5"><span className={`inline-block rounded-full px-2 mr-1.5 text-[11px] font-extrabold ${lg === s.lg ? 'bg-navy text-cream' : 'bg-yellow text-navy'}`}>Montent</span>{up.map((m) => clubName(g, m.cid)).join(', ')}</div>}
            {down.length > 0 && <div className="text-[13px] font-semibold mt-1.5"><span className="inline-block rounded-full px-2 mr-1.5 text-[11px] font-extrabold bg-red text-cream">Descendent</span>{down.map((m) => clubName(g, m.cid)).join(', ')}</div>}
            {final && <div className="text-[12px] font-semibold opacity-70 mt-1.5">Finale des barrages : {clubName(g, final.h)} {final.hg}–{final.ag} {clubName(g, final.a)}{final.tab ? ', aux tirs au but' : ''}</div>}
          </div>
        );
      })}
    </div>
  );
}

export function EndSeason() {
  const { g, act, confirm, openTalk: show, toast, setTab } = useGame();
  const s = g.summary;
  const uc = userClub(g);
  const L = LEAGUES[s.lg];
  const expiring = squadOf(g, g.user).filter((p) => p.until <= g.season && !p.loan);
  const headline = s.champion ? 'Champions' : s.promoted ? 'Ça monte' : s.relegated ? 'Relégués' : `${s.pos}e sur ${s.n}`;
  const tone = s.champion || s.promoted ? 'bg-yellow text-navy on-light' : s.relegated ? 'bg-red text-cream' : 'bg-tile text-cream';
  const go = () => { act((d) => nextSeason(d)); setTab('home'); toast('Nouvelle saison. Le mercato d\'été est ouvert.', 'good'); };
  return (
    <div className="fixed inset-0 z-40 bg-navy overflow-y-auto">
      <div className="mx-auto max-w-[480px] landscape:max-w-[1100px] px-3 pt-3 pb-24 landscape:pb-20 grid landscape:grid-cols-2 gap-x-3 items-start">
        <div>
        <div className={`relative overflow-hidden rounded-[12px] p-4 ${tone}`}>
          <div className="relative">
            <div className="flex items-center gap-3"><Crest club={uc} size={44} /><div className="eyebrow opacity-70">{s.label} · {L.name}</div></div>
            <div className="font-display text-[38px] leading-[0.9] mt-3 pop-in">{headline}</div>
            <div className="grid grid-cols-4 gap-2 mt-3">
              {[['Points', s.pts], ['Bilan', `${s.w}-${s.d}-${s.l}`], ['Buts', `${s.gf}:${s.ga}`], ['Direction', `${s.dConf >= 0 ? '+' : ''}${Math.round(s.dConf)}`]].map(([l, v]) => (
                <div key={l}><div className="eyebrow opacity-60 truncate">{l}</div><div className="font-display text-[19px] leading-none mt-1">{v}</div></div>
              ))}
            </div>
          </div>
        </div>

        <Card tone="cream" className="mt-2">
          <div className="eyebrow text-navy/60">On vous demandait : {(s.obj || '').toLowerCase()}</div>
          <div className="font-bold text-[16px] mt-1.5 leading-snug">{s.verdict}</div>
          {s.sacked && <div className="mt-3 rounded-[12px] bg-red text-cream px-3 py-2 font-extrabold text-[14px]">La direction a décidé de se passer de vous.</div>}
        </Card>

        <Card className="mt-2">
          <div className="flex items-center justify-between gap-2"><div className="font-display text-[20px] leading-none">Fair-play financier</div><span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-extrabold ${s.ffp.ok ? 'bg-yellow text-navy' : 'bg-red text-cream'}`}>{s.ffp.ok ? 'Validé' : 'Sanction'}</span></div>
          <p className="text-[14px] text-cream/80 mt-2 font-semibold">{s.ffp.verdict}</p>
          <div className="grid grid-cols-2 gap-2 mt-3">
            <Stat small label="Résultat" value={money(s.ffp.result, { sign: true })} accent={s.ffp.result >= 0 ? 'text-yellow' : 'text-red'} />
            <Stat small label="En caisse" value={money(s.balance)} />
          </div>
        </Card>

        {(s.runs?.length > 0 || s.cups?.length > 0) && (
          <Card className="mt-2">
            <div className="font-display text-[15px] leading-none">Les coupes</div>
            {s.runs?.map((r) => <div key={r.name} className="flex justify-between gap-2 mt-2 text-[13px] font-semibold"><span>{r.name}</span><span className={`rounded-full px-2 text-[11px] font-extrabold ${r.result === 'Vainqueur' ? 'bg-yellow text-navy' : r.result === 'Finaliste' ? 'bg-cream text-navy' : 'bg-deep'}`}>{r.result}</span></div>)}
            <div className="mt-2 pt-2 border-t border-line text-[12px] text-muted font-semibold leading-snug">{s.cups?.filter((c) => c.winner).map((c) => `${c.short} : ${clubName(g, c.winner)}`).join(' · ')}</div>
            {s.ucl && <div className="mt-1.5 text-[12px] font-extrabold text-yellow">Qualifiés pour la Ligue des champions la saison prochaine.</div>}
          </Card>
        )}
        </div>
        <div>
        <Title>Les noms de la saison</Title>
        <div className="space-y-2">
          {s.topScorer && <Card className="!p-2.5"><div className="eyebrow text-muted">Meilleur buteur · {L.short}</div><div className="font-bold mt-1">{s.topScorer.name}, {s.topScorer.club} · <span className="text-yellow">{s.topScorer.g} buts</span></div></Card>}
          {s.best && <Card className="!p-2.5"><div className="eyebrow text-muted">Le meilleur chez vous</div><div className="font-bold mt-1">{s.best.name} · <span className="text-yellow">{s.best.r} de moyenne</span></div></Card>}
          {s.young && <Card className="!p-2.5"><div className="eyebrow text-muted">La révélation, 21 ans max</div><div className="font-bold mt-1">{s.young.name}, {s.young.age} ans · <span className="text-yellow">{s.young.r}</span></div></Card>}
        </div>

        <Title>Ce qui bouge</Title>
        <Moves g={g} s={s} />

        {!s.sacked && (
          <>
            <Title>Fins de contrat</Title>
            {expiring.length ? (
              <div className="space-y-2">
                {expiring.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 rounded-[10px] bg-surface px-3 py-1.5">
                    <span className="flex-1 min-w-0"><span className="font-bold">{longName(p)}</span><span className="text-[12px] text-muted font-semibold"> · {p.pos} · {p.age + 1} ans · {ovr(p)}</span></span>
                    <Btn small kind="ghost" onClick={() => { const t = act((d) => openTalk(d, p.id, 'renew')); show(p.id); if (t.status === 'failed') toast(`${fullName(p)} ne veut pas rester.`, 'bad'); }}>Prolonger</Btn>
                  </div>
                ))}
                <p className="text-[13px] text-muted px-1 font-semibold">Sans accord, ils partent libres.</p>
              </div>
            ) : <p className="text-[13px] text-muted px-1 font-semibold">Personne en fin de contrat.</p>}
          </>
        )}
        </div>
      </div>
      <div className="fixed bottom-0 inset-x-0">
        <div className="mx-auto max-w-[480px] landscape:max-w-[1100px] px-3 py-2 bg-navy/95 backdrop-blur border-t border-line">
          <Btn className="w-full" onClick={() => expiring.length && !s.sacked ? confirm('On passe à la suite ?', `${expiring.length > 1 ? 'Ils partiront' : 'Il partira'} libre${expiring.length > 1 ? 's' : ''} : ${expiring.map(fullName).join(', ')}.`, go) : go()}>
            {s.sacked ? 'Continuer' : 'Saison suivante'}
          </Btn>
        </div>
      </div>
    </div>
  );
}

export function Sacked() {
  const { g, act, toast, replace, setTab } = useGame();
  return (
    <div className="fixed inset-0 z-40 bg-navy overflow-y-auto">
      <div className="mx-auto max-w-[480px] landscape:max-w-[900px] px-3 pt-4 pb-8 landscape:grid landscape:grid-cols-2 landscape:gap-3 items-start">
        <div className="relative overflow-hidden rounded-[12px] p-4 bg-red">
          <div className="relative">
            <div className="eyebrow text-cream/70">Communiqué du club</div>
            <div className="font-display text-[34px] leading-[0.95] mt-2">Merci pour tout</div>
            <p className="text-[15px] text-cream/85 mt-3 font-semibold">{g.sackReason}</p>
          </div>
        </div>
        <div>
        <Title>Le téléphone sonne</Title>
        <div className="space-y-1.5">
          {(g.jobOffers || []).map((cid) => { const c = g.clubs[cid]; return (
            <button key={cid} onClick={() => { act((d) => takeJob(d, cid)); setTab('home'); toast(`Bienvenue à ${c.name}.`, 'good'); }} className="w-full flex items-center gap-3 p-2.5 rounded-[10px] bg-surface text-left active:scale-[.98] transition">
              <Crest club={c} size={40} />
              <div className="flex-1 min-w-0"><div className="font-bold truncate">{c.name}</div><div className="text-[12px] text-muted font-semibold">{LEAGUES[c.lg].name} · {money(c.balance)} en caisse</div></div>
              <span className="rounded-full bg-yellow text-navy font-extrabold text-[13px] px-3 py-1.5">Signer</span>
            </button>
          ); })}
        </div>
        <Btn kind="ghost" className="w-full mt-4" onClick={() => { try { localStorage.removeItem('vestiaire-carriere-v4'); } catch {} replace(null); }}>Nouvelle carrière</Btn>
        </div>
      </div>
    </div>
  );
}
