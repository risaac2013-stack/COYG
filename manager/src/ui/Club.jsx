import React, { useState } from 'react';
import { useGame, Seg, Card, Title, Btn, Stat, Bar, Ring, Empty, Crest, moodColor, Stars, Echo, Spark } from './kit.jsx';
import { userClub, wageBill, ffpResult, ffpProjection, ffpLimit, academyOf, FAC_COST, upgradeFacility, stadiumCost, shiftBudget, attendance, yearLabel, promoteYouth, loanOut, releasePlayer } from '../game.js';
import { ovr, potStars, fullName, longName } from '../player.js';
import { POS_LINE } from '../data.js';
import { LEAGUES } from '../clubs.js';
import { compact, hydrate } from '../save.js';
import { money } from '../util.js';
import { PlayerRow } from './Squad.jsx';
import { DemoCard } from './Home.jsx';
import { SoundToggle } from './Moments.jsx';

function Lines({ items, total, color }) {
  const max = Math.max(1, ...items.map((i) => Math.abs(i[1])));
  return (
    <div className="space-y-1.5">
      {items.map(([l, v]) => (
        <div key={l}>
          <div className="flex justify-between text-[12px] font-semibold"><span className="text-cream/75">{l}</span><span className="font-extrabold tabular-nums">{money(v)}</span></div>
          <div className="h-1.5 rounded-full bg-deep mt-1 overflow-hidden"><div className={`h-full rounded-full ${color}`} style={{ width: `${(Math.abs(v) / max) * 100}%` }} /></div>
        </div>
      ))}
      {total != null && <div className="flex justify-between items-baseline pt-2 border-t border-line"><span className="eyebrow text-muted">Total</span><span className="font-display text-[17px]">{money(total)}</span></div>}
    </div>
  );
}

function Finances() {
  const { g, act, toast } = useGame();
  const uc = userClub(g);
  const L = g.fin.cur;
  const bill = wageBill(g, g.user);
  const inc = [['Droits TV', L.inc.tv], ['Billetterie', L.inc.tickets], ['Sponsors', L.inc.sponsor], ['Prime de classement', L.inc.prize], ['Ventes de joueurs', L.inc.sales], ['Le reste', L.inc.other]];
  const exp = [['Salaires', L.exp.wages], ['Transferts étalés', L.exp.amort], ['Primes et agents', L.exp.fees], ['Indemnités, divers', L.exp.other], ['Travaux', L.exp.fac]];
  const att = attendance(g, null);
  return (
    <div className="grid landscape:grid-cols-3 gap-2 items-start">
      <div>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="En caisse" value={money(uc.balance)} accent={uc.balance < 0 ? 'text-red' : 'text-yellow'} />
        <Stat label="Pour acheter" value={money(uc.tBudget)} />
      </div>
      <Card tone="cream" className="mt-2">
        <div className="flex justify-between items-baseline"><span className="eyebrow text-navy/60">Salaires / plafond</span><b className="font-display text-[20px]">{money(bill)} / {money(uc.wCap)}</b></div>
        <Bar value={bill} max={uc.wCap} h={8} className="mt-2" color={bill > uc.wCap ? 'bg-red' : bill > uc.wCap * 0.94 ? 'bg-reddeep' : 'bg-navy'} />
        <p className="text-[13px] text-navy/70 mt-3 font-semibold">Vous pouvez basculer de l'argent entre les deux enveloppes. Un cran = 3 % du plafond, compté sur 52 semaines.</p>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <Btn small kind="blue" onClick={() => toast(act((d) => shiftBudget(d, 1)) ? 'Plafond relevé.' : 'Plus assez pour acheter.')}>Plus de salaires</Btn>
          <Btn small kind="blue" onClick={() => toast(act((d) => shiftBudget(d, -1)) ? 'Budget achats en hausse.' : 'Le plafond ne peut pas passer sous vos salaires actuels.')}>Plus d'achats</Btn>
        </div>
      </Card>
      <Card className="mt-2">
        <div className="flex justify-between items-center"><div className="font-display text-[15px] leading-none">Billetterie</div><span className="text-[12px] text-muted font-bold">stade plein à {Math.round(att.fill * 100)} %</span></div>
        <div className="mt-3"><Seg small value={g.ticketLevel || 'normal'} onChange={(v) => act((d) => { d.ticketLevel = v; })} options={[['bas', 'Populaire'], ['normal', 'Normal'], ['eleve', 'Cher']]} /></div>
        <p className="text-[13px] text-muted mt-2 font-semibold">{uc.cap.toLocaleString('fr-FR')} places, environ {money(att.rev)} par match à la maison.</p>
      </Card>
      </div>
      <Card><div className="font-display text-[13px] mb-2">Ce qui rentre · {yearLabel(g)}</div><Lines items={inc} total={inc.reduce((s, x) => s + x[1], 0)} color="bg-yellow" /></Card>
      <div>
      <Card><div className="font-display text-[13px] mb-2">Ce qui sort · {yearLabel(g)}</div><Lines items={exp} total={exp.reduce((s, x) => s + x[1], 0)} color="bg-red" /></Card>
      {g.fin.hist.length > 0 && (
        <>
          <Title>Les années d'avant</Title>
          <div className="rounded-tile bg-surface px-1.5 py-1">
            {g.fin.hist.slice().reverse().map((h) => (
              <div key={h.label} className="flex justify-between px-2 py-1.5 text-[13px] font-semibold"><span>{h.label} · {h.club}</span><b className={`font-display text-[17px] ${h.result >= 0 ? 'text-yellow' : 'text-red'}`}>{money(h.result, { sign: true })}</b></div>
            ))}
          </div>
        </>
      )}
      </div>
    </div>
  );
}

function FFP() {
  const { g } = useGame();
  const L = g.fin.cur;
  const res = ffpResult(L);
  const proj = ffpProjection(g);
  const lim = ffpLimit(g);
  const status = proj >= -lim * 0.7 ? ['Dans les clous', 'bg-yellow text-navy', proj >= 0 ? 'Si ça continue comme ça, vous finissez dans le vert.' : 'Vous perdez de l\'argent, mais moins que la limite.'] : proj >= -lim ? ['Attention', 'bg-cream text-navy', 'Vous vous rapprochez de la limite. Une vente ferait du bien.'] : ['Hors limite', 'bg-red text-cream', 'Si rien ne change, la sanction tombe en fin de saison.'];
  const pctUsed = Math.max(0, Math.min(100, (-proj / lim) * 100));
  return (
    <div className="grid landscape:grid-cols-2 gap-2 items-start">
      <div>
      <Card>
        <div className="flex items-center justify-between gap-2"><div className="font-display text-[16px] leading-none">Fair-play financier</div><span className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-extrabold ${status[1]}`}>{status[0]}</span></div>
        <p className="text-[13px] text-cream/80 mt-2 font-semibold">{status[2]}</p>
        <div className="grid grid-cols-3 gap-2 mt-3">
          <Stat small label="Aujourd'hui" value={money(res, { sign: true })} accent={res >= 0 ? 'text-yellow' : 'text-red'} />
          <Stat small label="En fin d'année" value={money(proj, { sign: true })} accent={proj >= -lim ? (proj >= 0 ? 'text-yellow' : 'text-cream') : 'text-red'} />
          <Stat small label="Perte max" value={money(-lim)} />
        </div>
        <div className="mt-3 eyebrow text-muted">Part de la limite déjà prise</div>
        <Bar value={pctUsed} h={8} className="mt-1.5" color={pctUsed < 70 ? 'bg-yellow' : pctUsed < 100 ? 'bg-cream' : 'bg-red'} />
      </Card>
      <Card className="mt-2">
        <div className="font-display text-[15px] leading-none">Le casier</div>
        <div className="flex gap-2 mt-3">{[0, 1].map((i) => <span key={i} className={`flex-1 h-2 rounded-full ${i < g.ffp.strikes ? 'bg-red' : 'bg-deep'}`} />)}</div>
        <p className="text-[13px] text-muted mt-2 font-semibold">{g.ffp.strikes === 0 ? 'Vierge.' : `${g.ffp.strikes} faute${g.ffp.strikes > 1 ? 's' : ''} récente${g.ffp.strikes > 1 ? 's' : ''}. Une saison propre en efface une.`}</p>
        {g.ffp.ban && <p className="text-[13px] mt-2 font-extrabold bg-red rounded-[12px] px-3 py-2">Interdit de recruter au mercato d'été.</p>}
        {g.ffp.deduction > 0 && <p className="text-[13px] mt-2 font-extrabold bg-red rounded-[12px] px-3 py-2">{g.ffp.deduction} points en moins cette saison.</p>}
      </Card>
      </div>
      <Card tone="cream" className="text-[13px] space-y-2 leading-snug font-medium">
        <p><b>Le calcul.</b> Ce qui rentre (TV, billets, sponsors, primes, ventes) moins les salaires, les transferts étalés, les primes et les agents.</p>
        <p><b>Les transferts étalés.</b> Un achat compte un peu chaque année jusqu'à la fin du contrat. Revendre rapporte le prix de vente moins ce qui n'a pas encore été compté.</p>
        <p><b>Les travaux ne comptent pas.</b> Stade et centres, c'est hors calcul.</p>
        <p><b>Les sanctions.</b> Première faute : avertissement et interdiction de recruter. Deuxième : interdiction, 6 points en moins et vente forcée du plus gros salaire.</p>
        <p><b>Le plafond salarial.</b> Aucune signature ne peut le dépasser. S'il est dépassé à la fin du mercato, la direction vend à votre place.</p>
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
      <div className="flex items-center justify-between gap-2 px-1"><div className="text-[12px] text-muted font-bold">Centre niveau {uc.fac.youth}/5 · {ys.length} jeunes · nouvelle fournée chaque été · départ à 20 ans</div><Stars value={uc.fac.youth} size={11} /></div>
      <div className="grid landscape:grid-cols-2 gap-1.5 mt-2">
        {ys.length ? ys.map((p) => (
          <div key={p.id} className="rounded-[10px] bg-surface p-1">
            <PlayerRow p={p} onClick={() => openPlayer(p.id)} />
            <div className="grid grid-cols-3 gap-1.5 px-1 pb-1">
              <Btn small onClick={() => { act((d) => promoteYouth(d, p.id)); toast(`${fullName(p)} monte chez les pros.`, 'good'); }}>Chez les pros</Btn>
              <Btn small kind="ghost" onClick={() => { const r = act((d) => loanOut(d, p.id)); toast(r.msg, r.ok ? 'good' : 'bad'); }}>Prêter</Btn>
              <Btn small kind="danger" onClick={() => confirm('Le laisser partir ?', `${longName(p)} quitte le club. Pas de retour possible.`, () => { act((d) => releasePlayer(d, p.id)); toast(`${fullName(p)} est parti.`); }, { danger: true, ok: 'Il part' })}>Libérer</Btn>
            </div>
          </div>
        )) : <Empty title="Personne pour l'instant" text="La prochaine fournée arrive cet été." />}
      </div>
    </div>
  );
}

function Facilities() {
  const { g, act, toast, confirm } = useGame();
  const uc = userClub(g);
  const st = stadiumCost(g);
  const items = [
    ['train', 'Centre d\'entraînement', 'Tout l\'effectif progresse plus vite.', uc.fac.train],
    ['youth', 'Centre de formation', 'De meilleurs gamins, qui grandissent plus vite.', uc.fac.youth],
  ];
  return (
    <div className="grid landscape:grid-cols-3 gap-2 items-start">
      {items.map(([k, l, d, lvl]) => (
        <Card key={k}>
          <div className="flex items-center justify-between"><div className="font-display text-[15px] leading-none">{l}</div><span className="font-display text-[15px] text-yellow">{lvl}/5</span></div>
          <div className="flex gap-1 mt-3">{[1, 2, 3, 4, 5].map((i) => <span key={i} className={`flex-1 h-2 rounded-full ${i <= lvl ? 'bg-yellow' : 'bg-deep'}`} />)}</div>
          <p className="text-[13px] text-muted mt-2 font-semibold">{d}</p>
          {lvl < 5 ? <Btn small className="mt-3 w-full" disabled={uc.balance < FAC_COST[lvl]} onClick={() => confirm(`${l} : un cran de plus`, `${money(FAC_COST[lvl])} pris dans la caisse (il y a ${money(uc.balance)}). Ne compte pas pour le FFP.`, () => { const r = act((d2) => upgradeFacility(d2, k)); toast(r.msg, r.ok ? 'good' : 'bad'); })}>Un cran de plus · {money(FAC_COST[lvl])}</Btn> : <div className="text-[13px] text-yellow mt-3 font-extrabold">Au maximum.</div>}
        </Card>
      ))}
      <Card>
        <div className="flex items-center justify-between"><div className="font-display text-[15px] leading-none">Le stade</div><span className="font-display text-[15px] text-yellow">{uc.cap.toLocaleString('fr-FR')}</span></div>
        <p className="text-[13px] text-muted mt-2 font-semibold">Plus de places, plus de billets vendus. À condition que les gens viennent.</p>
        <Btn small className="mt-3 w-full" disabled={uc.balance < st.cost} onClick={() => confirm('Pousser les murs ?', `${st.seats.toLocaleString('fr-FR')} places de plus pour ${money(st.cost)}. Ne compte pas pour le FFP.`, () => { const r = act((d) => upgradeFacility(d, 'stadium')); toast(r.msg, r.ok ? 'good' : 'bad'); })}>+{st.seats.toLocaleString('fr-FR')} places · {money(st.cost)}</Btn>
      </Card>
    </div>
  );
}

function Career() {
  const { g } = useGame();
  const m = g.manager;
  return (
    <div className="grid landscape:grid-cols-2 gap-2 items-start">
      <div>
      <Card tone="cream">
        <div className="flex items-center gap-3">
          <Ring value={g.board.conf} size={56} color={moodColor(g.board.conf)} />
          <div className="flex-1">
            <div className="font-display text-[16px] leading-none">La direction</div>
            <div className="text-[13px] text-navy/75 font-semibold mt-1.5">Elle attend : {(g.board.objLabel || '').toLowerCase()}.</div>
            <div className="text-[13px] text-navy/60 font-bold mt-1">{g.board.conf < 25 ? 'Votre chaise est chaude.' : g.board.conf < 50 ? 'Elle attend une réaction.' : 'Elle est derrière vous.'}</div>
          </div>
        </div>
      </Card>
      <Title>Vous</Title>
      <div className="grid grid-cols-3 gap-2">
        <Stat small label="Nom" value={m.name} />
        <Stat small label="Cote" value={Math.round(m.rep)} />
        <Stat small label="Saisons" value={m.seasons} />
      </div>
      {m.trophies.length > 0 && <Card tone="yellow" className="mt-2"><div className="eyebrow text-navy/60 mb-2">Palmarès</div>{m.trophies.map((t) => <div key={t} className="flex items-center gap-2 font-display text-[18px]"><Spark size={16} />{t}</div>)}</Card>}
      </div>
      <div>
      <div className="font-display text-[13px] mb-2 px-1">Le parcours</div>
      {g.history.length ? (
        <div className="rounded-tile bg-surface px-1.5 py-1">
          {g.history.slice().reverse().map((h) => (
            <div key={h.season + h.club} className="flex items-center gap-3 px-2 py-1.5 text-[13px] font-semibold">
              <span className="w-14 text-muted text-[12px] font-bold">{h.label}</span>
              <span className="flex-1 truncate">{h.club} · {LEAGUES[h.lg]?.short || ''}</span>
              <span className="font-display text-[18px]">{h.pos}e</span>
              <span className={`text-[11px] font-extrabold w-[74px] text-center rounded-full py-0.5 ${h.champion || h.promoted ? 'bg-yellow text-navy' : h.relegated ? 'bg-red' : 'text-muted'}`}>{h.champion ? 'Champion' : h.promoted ? 'Montée' : h.relegated ? 'Descente' : `${h.pts} pts`}</span>
            </div>
          ))}
        </div>
      ) : <Empty title="Page blanche" text="Votre parcours s'écrit ici, une saison après l'autre." />}
      </div>
    </div>
  );
}

function Settings() {
  const { g, replace, confirm, toast } = useGame();
  const [txt, setTxt] = useState('');
  return (
    <div className="grid landscape:grid-cols-3 gap-2 items-start">
      <Card>
        <div className="font-display text-[16px] leading-none">Sauvegarde</div>
        <p className="text-[13px] text-muted mt-2 font-semibold">Tout est enregistré dans ce navigateur, à chaque action. Pour changer d'appareil, copiez le texte et collez-le de l'autre côté.</p>
        <Btn small kind="ghost" className="mt-3 w-full" onClick={async () => { try { await navigator.clipboard.writeText(JSON.stringify(compact(g))); toast('Copié.', 'good'); } catch { toast('Le navigateur refuse la copie ici.', 'bad'); } }}>Copier ma partie</Btn>
        <textarea id="import-save" value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Collez une partie ici" className="mt-2 w-full h-20 rounded-[18px] bg-deep p-3 text-[13px] placeholder:text-muted" />
        <Btn small kind="ghost" className="mt-2 w-full" disabled={!txt.trim()} onClick={() => { try { const ng = JSON.parse(txt); if (!ng.user || !ng.players || !ng.leagues) throw 0; replace(hydrate(ng)); setTxt(''); toast('Partie chargée.', 'good'); } catch { toast('Ce texte n\'est pas une partie valide.', 'bad'); } }}>Charger</Btn>
      </Card>
      <Card>
        <div className="font-display text-[16px] leading-none">Son</div>
        <p className="text-[13px] text-muted mt-2 font-semibold">Coups de sifflet, clameurs du stade, flashs des photographes.</p>
        <SoundToggle label className="mt-3 h-9 px-3 rounded-full border border-cream/30" />
      </Card>
      <Card>
        <div className="font-display text-[16px] leading-none">Mode démo</div>
        <div className="mt-2"><DemoCard /></div>
      </Card>
      <Card>
        <div className="font-display text-[16px] leading-none">Tout recommencer</div>
        <p className="text-[13px] text-muted mt-2 font-semibold">La partie en cours disparaît. Pour de bon.</p>
        <Btn small kind="danger" className="mt-3 w-full" onClick={() => confirm('Vraiment ?', 'Votre carrière sera effacée. Pas de retour en arrière.', () => { try { localStorage.removeItem('vestiaire-carriere-v5'); } catch {} replace(null); }, { danger: true, ok: 'Effacer' })}>Effacer et recommencer</Btn>
      </Card>
    </div>
  );
}

export function Club() {
  const [seg, setSeg] = useState('fin');
  return (
    <div className="h-full flex flex-col min-h-0">
      <Seg small value={seg} onChange={setSeg} options={[['fin', 'Argent'], ['ffp', 'FFP'], ['academy', 'Jeunes'], ['fac', 'Travaux'], ['career', 'Direction'], ['settings', 'Partie']]} />
      <div className="mt-2 flex-1 min-h-0 overflow-y-auto pb-2">{{ fin: <Finances />, ffp: <FFP />, academy: <Academy />, fac: <Facilities />, career: <Career />, settings: <Settings /> }[seg]}</div>
    </div>
  );
}
