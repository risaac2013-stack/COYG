import React, { useMemo, useState } from 'react';
import { Crest, Btn, Seg, Card, Stars, Icon, Spark, Chip } from './kit.jsx';
import { newWorld, teamLevel } from '../gen.js';
import { startCareer } from '../game.js';
import { LEAGUES, COUNTRIES } from '../clubs.js';
import { money } from '../util.js';

const PALETTE = ['#D7202F', '#131A3A', '#F6F2E8', '#F2E58F', '#1F6FD1', '#0B7A3E', '#6B1E3C', '#F07D1A', '#111111', '#7FB8E8', '#5B2A86', '#FFFFFF'];

// Étiquette de difficulté selon le rang de réputation dans le championnat
function difficulty(rank, n, tier) {
  const t = rank / n;
  if (tier === 1 && rank <= 2) return 'Favori';
  if (tier === 1 && t <= 0.3) return 'Europe';
  if (tier === 2 && t <= 0.25) return 'Montée';
  if (t <= 0.6) return 'Milieu de tableau';
  return 'Survie';
}

function Cover() {
  // Tableau tactique : jetons ronds, flèches fines jaunes terminées par l'étincelle
  const reds = [[200, 228], [128, 176], [272, 176], [168, 120], [244, 112]];
  const creams = [[200, 62], [150, 92], [256, 84]];
  return (
    <div className="relative rounded-board bg-tile overflow-hidden">
      <svg viewBox="0 0 400 300" className="w-full block" aria-hidden="true">
        <g stroke="#5666A8" strokeWidth="2" fill="none">
          <rect x="24" y="18" width="352" height="264" rx="6" />
          <line x1="24" y1="150" x2="376" y2="150" />
          <circle cx="200" cy="150" r="38" />
          <rect x="128" y="18" width="144" height="52" />
          <rect x="128" y="230" width="144" height="52" />
        </g>
        <g stroke="#F2E58F" strokeWidth="2.6" fill="none" strokeLinecap="round">
          <path d="M200 228 C170 210 150 196 132 182" />
          <path d="M132 176 C170 150 214 128 238 116" />
          <path d="M248 108 C238 88 222 76 206 70" />
        </g>
        {creams.map(([x, y], i) => <circle key={'c' + i} cx={x} cy={y} r="11" fill="#F6F2E8" />)}
        {reds.map(([x, y], i) => <circle key={'r' + i} cx={x} cy={y} r="11" fill="#D7202F" />)}
        <circle cx="244" cy="112" r="11" fill="#F2E58F" />
        <g transform="translate(190 52)">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => <line key={a} x1="10" y1={i % 2 ? 1.5 : -1} x2="10" y2="4" stroke="#F2E58F" strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${a} 10 10)`} />)}
          <circle cx="10" cy="10" r="5" fill="#D7202F" /><circle cx="10" cy="10" r="1.8" fill="#F2E58F" />
        </g>
      </svg>
    </div>
  );
}

export function Setup({ onStart }) {
  const [step, setStep] = useState(0);
  const [world, setWorld] = useState(() => newWorld({}));
  const [cc, setCc] = useState('ENG');
  const [lg, setLg] = useState('ENG1');
  const [sel, setSel] = useState(null);
  const [name, setName] = useState('');
  const [mode, setMode] = useState('pick');
  const [custom, setCustom] = useState({ name: '', short: '', colors: ['#D7202F', '#F6F2E8'], lg: 'FRA2', ambition: 'modeste' });

  const leaguesOf = (c) => Object.keys(LEAGUES).filter((k) => LEAGUES[k].cc === c && LEAGUES[k].sim);
  const clubs = useMemo(() => world.leagues[lg].clubs.map((id) => world.clubs[id]).sort((a, b) => b.rep - a.rep), [world, lg]);
  const levelOf = (cid) => Math.round(teamLevel(Object.values(world.players).filter((p) => p.at === cid)));

  const start = () => {
    const w = structuredClone(world);
    let userClubId = sel;
    let cust = null;
    if (mode === 'create') {
      const list = w.leagues[custom.lg].clubs.map((id) => w.clubs[id]).sort((a, b) => a.rep - b.rep);
      userClubId = list[0].id; // prend la place du plus petit budget
      const reps = list.map((c) => c.rep);
      const rep = custom.ambition === 'modeste' ? reps[0] - 1 : custom.ambition === 'moyen' ? reps[Math.floor(reps.length / 2)] : reps[Math.floor(reps.length * 0.8)];
      const nm = custom.name.trim() || 'FC Nouveau';
      cust = { name: nm, short: (custom.short.trim() || nm.replace(/^(FC|AS|SC|US)\s+/i, '').slice(0, 3)).toUpperCase().slice(0, 3), colors: custom.colors, rep };
    }
    onStart(startCareer(w, { userClubId, managerName: name.trim() || 'Le coach', custom: cust }));
  };

  if (step === 0) return (
    <div className="mx-auto max-w-[480px] landscape:max-w-[920px] min-h-full flex flex-col landscape:grid landscape:grid-cols-[1.1fr_1fr] landscape:gap-6 landscape:items-center px-5 pt-6 pb-6 landscape:py-4 bg-navy">
      <div className="relative border border-cream/25 rounded-[14px] p-4 pt-9 pb-5 landscape:pb-4 overflow-hidden">
        <div className="absolute top-3 left-4 eyebrow text-cream/70">The Gunners Fuse</div>
        <div className="absolute top-3 right-4 eyebrow text-cream/70">Mode carrière</div>
        <Cover />
        <div className="flex items-center justify-between mt-4 eyebrow text-cream/60">
          <span>PL · EFL · L1 · L2 · LaLiga · Serie A · BL</span>
          <span>2026/27</span>
        </div>
      </div>
      <div className="mt-6 landscape:mt-0 space-y-3">
        <div className="relative">
          <h1 className="relative font-display text-[64px] landscape:text-[56px] leading-[.85]">Vestiaire</h1>
          <p className="relative text-[15px] text-cream/85 mt-2 leading-snug max-w-[34ch]">Sept championnats, les vrais clubs, la Coupe et la Ligue des champions. À vous de voir jusqu'où vous les emmenez.</p>
        </div>
        <label className="block">
          <span className="eyebrow text-muted">Votre nom sur le banc</span>
          <input id="mgr-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="A. Martin" className="mt-1.5 w-full h-12 rounded-full bg-surface px-5 text-[16px] font-semibold outline-none focus:ring-2 focus:ring-yellow" />
        </label>
        <Btn className="w-full" onClick={() => setStep(1)}>Choisir un club</Btn>
        <p className="text-[12px] text-muted pt-2 leading-relaxed">Clubs réels. Les joueurs, eux, sont inventés. La partie se sauvegarde dans ce navigateur. Se joue de préférence à l'horizontale.</p>
      </div>
    </div>
  );

  const L = LEAGUES[lg];
  return (
    <div className="mx-auto max-w-[480px] landscape:max-w-[1100px] min-h-full landscape:h-full flex flex-col bg-navy">
      <div className="sticky top-0 z-10 bg-navy/95 backdrop-blur px-4 h-12 shrink-0 flex items-center gap-2 border-b border-line">
        <button onClick={() => setStep(0)} className="w-10 h-10 -ml-2 grid place-items-center text-muted" aria-label="Retour"><Icon name="back" /></button>
        <div className="font-display text-[18px] leading-none flex-1">Votre club</div>
        <button onClick={() => { setWorld(newWorld({})); setSel(null); }} className="text-[12px] text-yellow font-bold min-h-[40px] px-2">Regénérer les effectifs</button>
        <Btn small className="portrait:hidden" disabled={mode === 'pick' && !sel} onClick={start}>{mode === 'pick' ? (sel ? `Signer à ${world.clubs[sel].name}` : 'Choisissez un club') : 'Fonder le club'}</Btn>
      </div>
      <div className="px-4 pt-3 pb-28 landscape:pb-3 space-y-3 landscape:space-y-0 landscape:flex-1 landscape:min-h-0 landscape:grid landscape:grid-cols-[280px_minmax(0,1fr)] landscape:gap-4">
        <div className="space-y-2.5 landscape:overflow-y-auto">
        <Seg value={mode} onChange={setMode} options={[['pick', 'Prendre un club'], ['create', 'Créer le mien']]} />
        {mode === 'pick' && (
          <>
            <div className="flex gap-1.5 flex-wrap">
              {COUNTRIES.map(([k, label]) => <Chip key={k} active={cc === k} onClick={() => { setCc(k); setLg(leaguesOf(k)[0]); setSel(null); }}>{label}</Chip>)}
            </div>
            {leaguesOf(cc).length > 1 && <Seg small value={lg} onChange={(v) => { setLg(v); setSel(null); }} options={leaguesOf(cc).map((k) => [k, LEAGUES[k].name])} />}
            <div className="flex items-start gap-2 px-1 pt-1">
              <Spark size={16} className="mt-0.5" />
              <p className="text-[13px] text-muted leading-snug">{L.name} : {world.leagues[lg].clubs.length} clubs, {(world.leagues[lg].clubs.length - 1) * 2} journées. {L.tier === 1 ? `${L.rel} descentes.` : `${L.auto} montées directes${L.playoff ? ' et des barrages' : ''}.`}</p>
            </div>
          </>
        )}
        </div>
        <div className="landscape:overflow-y-auto landscape:pb-2">
        {mode === 'pick' ? (
          <>
            <div className="grid landscape:grid-cols-2 gap-1.5">
              {clubs.map((c, i) => {
                const on = sel === c.id;
                return (
                  <button key={c.id} onClick={() => setSel(c.id)} className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-left transition ${on ? 'bg-cream text-navy' : 'bg-surface'}`}>
                    <Crest club={c} size={32} />
                    <div className="flex-1 min-w-0">
                      <div className="font-extrabold truncate">{c.name}</div>
                      <div className={`text-[12px] font-semibold ${on ? 'text-navy/65' : 'text-muted'}`}>Niveau {levelOf(c.id)} · {money(c.balance)} en caisse · {Math.round(c.cap / 1000)} k places</div>
                    </div>
                    <div className="text-right shrink-0">
                      <Stars value={Math.max(0.5, (c.rep - 45) / 9.5)} size={11} />
                      <div className={`text-[12px] font-extrabold mt-0.5 ${on ? 'text-reddeep' : 'text-yellow'}`}>{difficulty(i + 1, clubs.length, L.tier)}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <Card className="space-y-4">
            <div className="flex items-center gap-4">
              <Crest club={{ name: custom.name || 'Mon club', short: (custom.short || custom.name.slice(0, 3) || 'NOU').toUpperCase().slice(0, 3), colors: custom.colors }} size={68} />
              <div className="flex-1 space-y-2">
                <input id="club-name" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="Nom du club" className="w-full h-11 rounded-full bg-deep px-4 text-[16px] font-semibold outline-none focus:ring-2 focus:ring-yellow" />
                <input id="club-short" value={custom.short} maxLength={3} onChange={(e) => setCustom({ ...custom, short: e.target.value })} placeholder="Sigle, 3 lettres" className="w-full h-11 rounded-full bg-deep px-4 text-[16px] font-semibold uppercase outline-none focus:ring-2 focus:ring-yellow" />
              </div>
            </div>
            {[0, 1].map((k) => (
              <div key={k}>
                <div className="eyebrow text-muted mb-2">{k === 0 ? 'Couleur du maillot' : 'Deuxième couleur'}</div>
                <div className="flex flex-wrap gap-2">
                  {PALETTE.map((c) => (
                    <button key={c} onClick={() => { const cs = [...custom.colors]; cs[k] = c; setCustom({ ...custom, colors: cs }); }} aria-label={`Couleur ${c}`}
                      className={`w-9 h-9 rounded-full ${custom.colors[k] === c ? 'ring-[3px] ring-yellow ring-offset-2 ring-offset-surface' : ''}`} style={{ background: c }} />
                  ))}
                </div>
              </div>
            ))}
            <div>
              <div className="eyebrow text-muted mb-2">Championnat</div>
              <div className="flex flex-wrap gap-2">
                {['ENG2', 'FRA2', 'ENG1', 'FRA1', 'ESP1', 'ITA1', 'GER1'].map((k) => <Chip key={k} active={custom.lg === k} onClick={() => setCustom({ ...custom, lg: k })}>{LEAGUES[k].name}</Chip>)}
              </div>
            </div>
            <div>
              <div className="eyebrow text-muted mb-2">Moyens</div>
              <Seg small value={custom.ambition} onChange={(a) => setCustom({ ...custom, ambition: a })} options={[['modeste', 'Petit budget'], ['moyen', 'Dans la moyenne'], ['riche', 'Gros moyens']]} />
              <p className="text-[13px] text-muted mt-3 leading-snug">Votre club prend la place du plus petit budget du championnat, qui descend d'un étage. Effectif généré à votre niveau.</p>
            </div>
          </Card>
        )}
      </div>
      </div>
      <div className="fixed bottom-0 inset-x-0 z-20 landscape:hidden">
        <div className="mx-auto max-w-[480px] p-3 bg-navy/95 backdrop-blur border-t border-line">
          <Btn className="w-full" disabled={mode === 'pick' && !sel} onClick={start}>
            {mode === 'pick' ? (sel ? `Signer à ${world.clubs[sel].name}` : 'Choisissez un club') : 'Fonder le club'}
          </Btn>
        </div>
      </div>
    </div>
  );
}
