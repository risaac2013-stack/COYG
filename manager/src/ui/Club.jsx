import React, { useState } from 'react';
import { useGame, Seg, Card, Title, Btn, Stat, Bar, Ring, Empty, Crest, moodColor, Stars } from './kit.jsx';
import { userClub, wageBill, ffpResult, ffpProjection, ffpLimit, academyOf, FAC_COST, upgradeFacility, stadiumCost, shiftBudget, OBJ, attendance, yearLabel, promoteYouth, loanOut, releasePlayer } from '../game.js';
import { ovr, potStars, fullName, longName } from '../player.js';
import { DIVISIONS, POS_LINE } from '../data.js';
import { money } from '../util.js';
import { PlayerRow } from './Squad.jsx';

function Lines({ items, total, color }) {
  const max = Math.max(1, ...items.map((i) => Math.abs(i[1])));
  return (
    <div className="space-y-2">
      {items.map(([l, v]) => (
        <div key={l}>
          <div className="flex justify-between text-[14px]"><span className="text-muted">{l}</span><span className="font-display font-bold tabular-nums">{money(v)}</span></div>
          <div className="h-2 rounded-full bg-white/5 mt-1 overflow-hidden"><div className={`h-full rounded-full ${color}`} style={{ width: `${(Math.abs(v) / max) * 100}%` }} /></div>
        </div>
      ))}
      {total != null && <div className="flex justify-between pt-2 border-t border-line text-[15px] font-semibold"><span>Total</span><span>{money(total)}</span></div>}
    </div>
  );
}

function Finances() {
  const { g, act, toast } = useGame();
  const uc = userClub(g);
  const L = g.fin.cur;
  const bill = wageBill(g, g.user);
  const inc = [['Droits TV', L.inc.tv], ['Billetterie', L.inc.tickets], ['Sponsors', L.inc.sponsor], ['Primes de classement', L.inc.prize], ['Plus-values de ventes', L.inc.sales], ['Divers', L.inc.other]];
  const exp = [['Salaires', L.exp.wages], ['Amortissements', L.exp.amort], ['Primes et commissions', L.exp.fees], ['Indemnités et divers', L.exp.other], ['Infrastructures', L.exp.fac]];
  const att = attendance(g, null);
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Trésorerie" value={money(uc.balance)} accent={uc.balance < 0 ? 'text-red' : 'text-ink'} />
        <Stat label="Budget transferts" value={money(uc.tBudget)} />
      </div>
      <Card className="mt-3">
        <div className="flex justify-between text-[14px]"><span className="text-muted">Masse salariale / plafond</span><b>{money(bill)} / {money(uc.wCap)}</b></div>
        <Bar value={bill} max={uc.wCap} h={8} className="mt-2" color={bill > uc.wCap ? 'bg-red' : bill > uc.wCap * 0.94 ? 'bg-amber' : 'bg-pitch'} />
        <p className="text-[13px] text-muted mt-2">Réaffecter le budget : chaque palier convertit le budget transferts en marge salariale hebdomadaire (et inversement), sur la base d'une saison de 52 semaines.</p>
        <div className="grid grid-cols-2 gap-2 mt-2">
          <Btn small kind="ghost" onClick={() => toast(act((d) => shiftBudget(d, 1)) ? 'Plafond salarial relevé.' : 'Budget transferts insuffisant.')}>Transferts → salaires</Btn>
          <Btn small kind="ghost" onClick={() => toast(act((d) => shiftBudget(d, -1)) ? 'Budget transferts augmenté.' : 'Le plafond ne peut pas passer sous la masse actuelle.')}>Salaires → transferts</Btn>
        </div>
      </Card>
      <Card className="mt-3">
        <div className="flex justify-between items-center"><div className="font-semibold">Prix des billets</div><span className="text-[13px] text-muted">Affluence estimée {Math.round(att.fill * 100)} %</span></div>
        <div className="mt-2"><Seg small value={g.ticketLevel || 'normal'} onChange={(v) => act((d) => { d.ticketLevel = v; })} options={[['bas', 'Populaire'], ['normal', 'Standard'], ['eleve', 'Premium']]} /></div>
        <p className="text-[13px] text-muted mt-2">{uc.cap.toLocaleString('fr-FR')} places · recette estimée {money(att.rev)} par match à domicile.</p>
      </Card>
      <Title>Revenus {yearLabel(g)}</Title>
      <Card><Lines items={inc} total={inc.reduce((s, x) => s + x[1], 0)} color="bg-pitch" /></Card>
      <Title>Dépenses {yearLabel(g)}</Title>
      <Card><Lines items={exp} total={exp.reduce((s, x) => s + x[1], 0)} color="bg-red" /></Card>
      {g.fin.hist.length > 0 && (
        <>
          <Title>Saisons précédentes</Title>
          <div className="rounded-2xl bg-surface border border-line divide-y divide-line">
            {g.fin.hist.slice().reverse().map((h) => (
              <div key={h.label} className="flex justify-between px-3 py-2.5 text-[14px]"><span>{h.label} · {h.club}</span><b className={h.result >= 0 ? 'text-pitch' : 'text-red'}>{money(h.result, { sign: true })}</b></div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function FFP() {
  const { g } = useGame();
  const L = g.fin.cur;
  const res = ffpResult(L);
  const proj = ffpProjection(g);
  const lim = ffpLimit(g);
  const status = proj >= 0 ? ['Conforme', 'text-pitch', 'Exercice projeté bénéficiaire.'] : proj >= -lim * 0.7 ? ['Conforme', 'text-pitch', 'Déficit projeté sous la limite.'] : proj >= -lim ? ['Vigilance', 'text-amber', 'Le déficit projeté approche la limite autorisée.'] : ['Hors limites', 'text-red', 'En l\'état, le club sera sanctionné en fin de saison.'];
  const pctUsed = Math.max(0, Math.min(100, (-proj / lim) * 100));
  return (
    <div>
      <Card>
        <div className="flex items-center justify-between"><div className="font-display text-lg font-bold">Fair-play financier</div><span className={`font-semibold ${status[1]}`}>{status[0]}</span></div>
        <p className="text-[14px] text-muted mt-1">{status[2]}</p>
        <div className="grid grid-cols-3 gap-2 mt-3">
          <Stat label="À date" value={money(res, { sign: true })} accent={res >= 0 ? 'text-pitch' : 'text-red'} />
          <Stat label="Projection" value={money(proj, { sign: true })} accent={proj >= 0 ? 'text-pitch' : proj >= -lim ? 'text-amber' : 'text-red'} />
          <Stat label="Déficit max" value={money(-lim)} />
        </div>
        <div className="mt-3 text-[13px] text-muted">Limite consommée par la projection</div>
        <Bar value={pctUsed} h={8} className="mt-1" color={pctUsed < 70 ? 'bg-pitch' : pctUsed < 100 ? 'bg-amber' : 'bg-red'} />
      </Card>
      <Card className="mt-3">
        <div className="font-semibold">Dossier du club</div>
        <div className="flex gap-2 mt-2">{[0, 1].map((i) => <span key={i} className={`flex-1 h-2 rounded-full ${i < g.ffp.strikes ? 'bg-red' : 'bg-white/10'}`} />)}</div>
        <p className="text-[14px] text-muted mt-2">{g.ffp.strikes === 0 ? 'Aucun antécédent.' : `${g.ffp.strikes} infraction${g.ffp.strikes > 1 ? 's' : ''} récente${g.ffp.strikes > 1 ? 's' : ''}. Une saison conforme efface une infraction.`}</p>
        {g.ffp.ban && <p className="text-[14px] text-red mt-1 font-semibold">Interdiction de recrutement pendant le mercato d'été.</p>}
        {g.ffp.deduction > 0 && <p className="text-[14px] text-red mt-1 font-semibold">{g.ffp.deduction} points retirés cette saison.</p>}
      </Card>
      <Title>Les règles</Title>
      <Card className="text-[14px] text-muted space-y-2 leading-relaxed">
        <p><b className="text-ink">Résultat FFP</b> = revenus (TV, billetterie, sponsors, primes, plus-values) − salaires − amortissements − primes et commissions.</p>
        <p><b className="text-ink">Amortissement :</b> une indemnité de transfert est étalée sur la durée du contrat. Revendre un joueur dégage une plus-value égale au prix de vente moins sa valeur comptable restante.</p>
        <p><b className="text-ink">Infrastructures exclues :</b> investir dans le stade ou la formation ne pèse pas sur le résultat FFP.</p>
        <p><b className="text-ink">Sanctions :</b> 1re infraction : avertissement et interdiction de recrutement. Récidive : interdiction, 6 points de pénalité et vente forcée du plus gros salaire.</p>
        <p><b className="text-ink">Plafond salarial :</b> aucune signature ne peut le dépasser. S'il est dépassé à la clôture du mercato, le board vend d'office.</p>
      </Card>
    </div>
  );
}

function Academy() {
  const { g, act, toast, openPlayer, confirm } = useGame();
  const uc = userClub(g);
  const ys = academyOf(g, g.user).sort((a, b) => potStars(b, true) - potStars(a, true));
  return (
    <div>
      <Card>
        <div className="flex items-center justify-between"><div><div className="font-display text-lg font-bold">Centre de formation</div><div className="text-[13px] text-muted">Niveau {uc.fac.youth}/5 · {ys.length} jeunes</div></div><Stars value={uc.fac.youth} /></div>
        <p className="text-[14px] text-muted mt-2">Chaque intersaison, une nouvelle génération de 15–17 ans arrive. Le niveau du centre influe sur leur talent et leur progression. Mettez l'entraînement sur « Jeunes » pour accélérer leur développement. À 20 ans, un jeune non intégré quitte le club.</p>
      </Card>
      <div className="space-y-2 mt-3">
        {ys.length ? ys.map((p) => (
          <div key={p.id} className="rounded-2xl bg-surface border border-line p-2">
            <PlayerRow p={p} onClick={() => openPlayer(p.id)} />
            <div className="grid grid-cols-3 gap-2 mt-2 px-1 pb-1">
              <Btn small onClick={() => { act((d) => promoteYouth(d, p.id)); toast(`${fullName(p)} intègre l'équipe première.`, 'good'); }}>Intégrer</Btn>
              <Btn small kind="ghost" onClick={() => { const r = act((d) => loanOut(d, p.id)); toast(r.msg, r.ok ? 'good' : 'bad'); }}>Prêter</Btn>
              <Btn small kind="danger" onClick={() => confirm('Libérer ce jeune ?', `${longName(p)} quittera définitivement le club.`, () => { act((d) => releasePlayer(d, p.id)); toast(`${fullName(p)} libéré.`); }, { danger: true, ok: 'Libérer' })}>Libérer</Btn>
            </div>
          </div>
        )) : <Empty title="Académie vide" text="La prochaine génération arrivera à l'intersaison." />}
      </div>
    </div>
  );
}

function Facilities() {
  const { g, act, toast, confirm } = useGame();
  const uc = userClub(g);
  const st = stadiumCost(g);
  const items = [
    ['train', 'Centre d\'entraînement', 'Accélère la progression de tout l\'effectif.', uc.fac.train],
    ['youth', 'Centre de formation', 'Meilleurs jeunes et progression plus rapide de l\'académie.', uc.fac.youth],
  ];
  return (
    <div className="space-y-3">
      {items.map(([k, l, d, lvl]) => (
        <Card key={k}>
          <div className="flex items-center justify-between"><div className="font-semibold">{l}</div><span className="font-display font-bold">Niv. {lvl}/5</span></div>
          <div className="flex gap-1 mt-2">{[1, 2, 3, 4, 5].map((i) => <span key={i} className={`flex-1 h-2 rounded-full ${i <= lvl ? 'bg-pitch' : 'bg-white/10'}`} />)}</div>
          <p className="text-[13px] text-muted mt-2">{d}</p>
          {lvl < 5 ? <Btn small className="mt-2 w-full" disabled={uc.balance < FAC_COST[lvl]} onClick={() => confirm(`Améliorer : ${l}`, `Coût : ${money(FAC_COST[lvl])}, prélevé sur la trésorerie (${money(uc.balance)}). Investissement exclu du résultat FFP.`, () => { const r = act((d2) => upgradeFacility(d2, k)); toast(r.msg, r.ok ? 'good' : 'bad'); })}>Améliorer · {money(FAC_COST[lvl])}</Btn> : <div className="text-[13px] text-pitch mt-2 font-semibold">Niveau maximal</div>}
        </Card>
      ))}
      <Card>
        <div className="flex items-center justify-between"><div className="font-semibold">Stade</div><span className="font-display font-bold">{uc.cap.toLocaleString('fr-FR')} places</span></div>
        <p className="text-[13px] text-muted mt-2">Plus de places, plus de recettes les jours de match si l'affluence suit.</p>
        <Btn small className="mt-2 w-full" disabled={uc.balance < st.cost} onClick={() => confirm('Agrandir le stade ?', `+${st.seats.toLocaleString('fr-FR')} places pour ${money(st.cost)}. Investissement exclu du résultat FFP.`, () => { const r = act((d) => upgradeFacility(d, 'stadium')); toast(r.msg, r.ok ? 'good' : 'bad'); })}>+{st.seats.toLocaleString('fr-FR')} places · {money(st.cost)}</Btn>
      </Card>
    </div>
  );
}

function Career() {
  const { g } = useGame();
  const m = g.manager;
  return (
    <div>
      <Card>
        <div className="flex items-center gap-4">
          <Ring value={g.board.conf} size={72} color={moodColor(g.board.conf)} />
          <div className="flex-1">
            <div className="font-display text-lg font-bold">Confiance du board</div>
            <div className="text-[14px] text-muted">Objectif : {OBJ[g.board.obj].label.toLowerCase()}.</div>
            <div className="text-[13px] text-muted mt-1">{g.board.conf < 25 ? 'Votre poste est menacé.' : g.board.conf < 50 ? 'Le board attend une réaction.' : 'Le board vous soutient.'}</div>
          </div>
        </div>
      </Card>
      <Title>Profil de l'entraîneur</Title>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Nom" value={m.name} />
        <Stat label="Réputation" value={Math.round(m.rep)} />
        <Stat label="Saisons" value={m.seasons} />
      </div>
      {m.trophies.length > 0 && <Card className="mt-2"><div className="font-semibold mb-1">Palmarès</div>{m.trophies.map((t) => <div key={t} className="text-[14px] text-pitch">{t}</div>)}</Card>}
      <Title>Historique</Title>
      {g.history.length ? (
        <div className="rounded-2xl bg-surface border border-line divide-y divide-line">
          {g.history.slice().reverse().map((h) => (
            <div key={h.season + h.club} className="flex items-center gap-3 px-3 py-2.5 text-[14px]">
              <span className="w-14 text-muted">{h.label}</span>
              <span className="flex-1 truncate">{h.club} · {DIVISIONS[h.div].short}</span>
              <span className="font-display font-bold">{h.pos}e</span>
              <span className={`text-[12px] font-semibold w-16 text-right ${h.champion || h.promoted ? 'text-pitch' : h.relegated ? 'text-red' : 'text-muted'}`}>{h.champion ? 'Champion' : h.promoted ? 'Montée' : h.relegated ? 'Relégation' : `${h.pts} pts`}</span>
            </div>
          ))}
        </div>
      ) : <Empty title="Première saison" text="Votre parcours s'écrira ici, saison après saison." />}
    </div>
  );
}

function Settings() {
  const { g, replace, confirm, toast } = useGame();
  const [txt, setTxt] = useState('');
  return (
    <div className="space-y-3">
      <Card>
        <div className="font-semibold">Sauvegarde</div>
        <p className="text-[14px] text-muted mt-1">La carrière est sauvegardée automatiquement dans ce navigateur après chaque action.</p>
        <Btn small kind="ghost" className="mt-2 w-full" onClick={async () => { try { await navigator.clipboard.writeText(JSON.stringify(g)); toast('Sauvegarde copiée dans le presse-papiers.', 'good'); } catch { toast('Copie impossible dans ce contexte.', 'bad'); } }}>Copier la sauvegarde</Btn>
        <textarea id="import-save" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Coller une sauvegarde ici pour l'importer" className="mt-2 w-full h-20 rounded-xl bg-night border border-line p-3 text-[14px]" />
        <Btn small kind="ghost" className="mt-2 w-full" disabled={!txt.trim()} onClick={() => { try { const ng = JSON.parse(txt); if (!ng.user || !ng.players) throw 0; replace(ng); setTxt(''); toast('Sauvegarde importée.', 'good'); } catch { toast('Sauvegarde invalide.', 'bad'); } }}>Importer</Btn>
      </Card>
      <Card>
        <div className="font-semibold">Nouvelle carrière</div>
        <p className="text-[14px] text-muted mt-1">Efface définitivement la carrière en cours.</p>
        <Btn small kind="danger" className="mt-2 w-full" onClick={() => confirm('Recommencer ?', 'Votre carrière actuelle sera définitivement effacée.', () => { try { localStorage.removeItem('vestiaire-carriere-v1'); } catch {} replace(null); }, { danger: true, ok: 'Effacer' })}>Effacer et recommencer</Btn>
      </Card>
    </div>
  );
}

export function Club() {
  const [seg, setSeg] = useState('fin');
  return (
    <div className="fade-in">
      <Seg small value={seg} onChange={setSeg} options={[['fin', 'Finances'], ['ffp', 'FFP'], ['academy', 'Formation'], ['fac', 'Installations'], ['career', 'Board'], ['settings', 'Réglages']]} />
      <div className="mt-3">{{ fin: <Finances />, ffp: <FFP />, academy: <Academy />, fac: <Facilities />, career: <Career />, settings: <Settings /> }[seg]}</div>
    </div>
  );
}
