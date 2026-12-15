import React, { useMemo, useState } from 'react';
import { Crest, Btn, Seg, Card, Stars, Icon } from './kit.jsx';
import { newWorld, teamLevel, ovrForRep } from '../gen.js';
import { startCareer, squadOf, wageBill } from '../game.js';
import { DIVISIONS } from '../data.js';
import { money } from '../util.js';

const PALETTE = ['#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#0f172a', '#ffffff', '#facc15', '#0891b2', '#ea580c', '#be185d', '#111827'];

function difficulty(c, di) {
  const d = DIVISIONS[di];
  const t = (c.rep - d.rep[0]) / (d.rep[1] - d.rep[0]);
  if (di === 0 && t > 0.7) return ['Favori', 'text-sky'];
  if (t > 0.65) return ['Ambitieux', 'text-pitch'];
  if (t > 0.35) return ['Équilibré', 'text-ink'];
  return ['Survie', 'text-amber'];
}

export function Setup({ onStart }) {
  const [step, setStep] = useState(0);
  const [world, setWorld] = useState(() => newWorld({}));
  const [div, setDiv] = useState(2);
  const [sel, setSel] = useState(null);
  const [name, setName] = useState('');
  const [mode, setMode] = useState('pick');
  const [custom, setCustom] = useState({ name: '', short: '', colors: ['#16a34a', '#ffffff'], div: 2, ambition: 'modeste' });

  const clubs = useMemo(() => world.divs[div].clubs.map((id) => world.clubs[id]).sort((a, b) => b.rep - a.rep), [world, div]);
  const levelOf = (cid) => Math.round(teamLevel(Object.values(world.players).filter((p) => p.at === cid)));

  const start = () => {
    const w = structuredClone(world);
    let userClubId = sel;
    let cust = null;
    if (mode === 'create') {
      const d = DIVISIONS[custom.div];
      const ids = w.divs[custom.div].clubs.map((id) => w.clubs[id]).sort((a, b) => a.rep - b.rep);
      const target = custom.ambition === 'modeste' ? ids[1] : custom.ambition === 'moyen' ? ids[5] : ids[9];
      userClubId = target.id;
      const t = custom.ambition === 'modeste' ? 0.15 : custom.ambition === 'moyen' ? 0.5 : 0.85;
      cust = { name: custom.name.trim() || 'FC Nouveau', short: (custom.short.trim() || custom.name.trim().slice(0, 3) || 'NOU').toUpperCase().slice(0, 3), colors: custom.colors, rep: Math.round(d.rep[0] + t * (d.rep[1] - d.rep[0])) };
    }
    const g = startCareer(w, { userClubId, managerName: name.trim() || 'Le coach', custom: cust });
    onStart(g);
  };

  if (step === 0) return (
    <div className="mx-auto max-w-[480px] min-h-full flex flex-col px-5 pt-10 pb-8 bg-night">
      <div className="relative rounded-3xl overflow-hidden border border-line">
        <svg viewBox="0 0 400 300" className="w-full block" aria-hidden="true">
          <defs>
            <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0f3a26" /><stop offset="1" stopColor="#0a1f16" /></linearGradient>
            <radialGradient id="lt" cx=".5" cy="0" r=".9"><stop offset="0" stopColor="#3be38b" stopOpacity=".35" /><stop offset="1" stopColor="#3be38b" stopOpacity="0" /></radialGradient>
          </defs>
          <rect width="400" height="300" fill="url(#pg)" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x="0" y={i * 44} width="400" height="22" fill="#ffffff" opacity=".025" />)}
          <g stroke="#e8eef5" strokeOpacity=".5" strokeWidth="2" fill="none">
            <rect x="30" y="20" width="340" height="260" rx="2" />
            <line x1="30" y1="150" x2="370" y2="150" />
            <circle cx="200" cy="150" r="40" />
            <rect x="130" y="20" width="140" height="50" />
            <rect x="130" y="230" width="140" height="50" />
          </g>
          {[[200, 60], [120, 110], [280, 110], [160, 190], [240, 190], [200, 250]].map(([x, y], i) => (
            <g key={i}><circle cx={x} cy={y} r="9" fill={i === 5 ? '#f5b942' : '#3be38b'} /><circle cx={x} cy={y} r="14" fill="none" stroke="#3be38b" strokeOpacity=".3" /></g>
          ))}
          <g stroke="#4aa8ff" strokeWidth="2.5" fill="none" strokeDasharray="6 6"><path d="M200 250 Q150 220 160 190" /><path d="M160 190 Q200 150 280 110" /><path d="M280 110 Q260 70 200 60" /></g>
          <rect width="400" height="300" fill="url(#lt)" />
        </svg>
      </div>
      <h1 className="font-display text-[52px] font-bold leading-[1.02] mt-7">Vestiaire</h1>
      <p className="text-[17px] text-muted mt-2 leading-relaxed">Prenez les rênes d'un club, de la troisième division jusqu'au titre. Recrutez sous plafond salarial, faites éclore vos jeunes, survivez au fair-play financier et au jugement du board.</p>
      <div className="mt-6 space-y-3">
        <label className="block">
          <span className="text-[13px] text-muted">Votre nom d'entraîneur</span>
          <input id="mgr-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. : A. Martin" className="mt-1 w-full h-12 rounded-xl bg-surface border border-line px-4 text-[16px] outline-none focus:border-pitch" />
        </label>
        <Btn className="w-full" onClick={() => setStep(1)}>Nouvelle carrière</Btn>
      </div>
      <p className="text-[13px] text-muted mt-auto pt-8">Clubs, joueurs et compétitions sont entièrement fictifs. La progression est sauvegardée automatiquement dans ce navigateur.</p>
    </div>
  );

  return (
    <div className="mx-auto max-w-[480px] min-h-full flex flex-col bg-night">
      <div className="sticky top-0 z-10 bg-night/95 backdrop-blur border-b border-line px-4 py-3 flex items-center gap-2">
        <button onClick={() => setStep(0)} className="w-11 h-11 -ml-2 grid place-items-center text-muted" aria-label="Retour"><Icon name="back" /></button>
        <div className="font-display text-xl font-bold flex-1">Choisir son club</div>
        <button onClick={() => { setWorld(newWorld({})); setSel(null); }} className="text-[13px] text-sky font-semibold min-h-[44px] px-2">Nouveau monde</button>
      </div>
      <div className="px-4 pt-3 pb-32 space-y-3">
        <Seg value={mode} onChange={setMode} options={[['pick', 'Club existant'], ['create', 'Créer mon club']]} />
        {mode === 'pick' ? (
          <>
            <Seg small value={div} onChange={(d) => { setDiv(d); setSel(null); }} options={DIVISIONS.map((d) => [d.id, d.name])} />
            <p className="text-[13px] text-muted px-1">{div === 2 ? 'Le grand chemin : partir d\'en bas avec peu de moyens.' : div === 1 ? 'Un cran au-dessus : la montée est à portée.' : 'L\'élite : pression maximale, budgets conséquents.'}</p>
            <div className="space-y-2">
              {clubs.map((c) => {
                const [dl, dc] = difficulty(c, div);
                const lvl = levelOf(c.id);
                return (
                  <button key={c.id} onClick={() => setSel(c.id)} className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition ${sel === c.id ? 'border-pitch bg-pitch/10' : 'border-line bg-surface'}`}>
                    <Crest club={c} size={38} />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate">{c.name}</div>
                      <div className="text-[13px] text-muted">Niveau {lvl} · Trésorerie {money(c.balance)} · {c.cap.toLocaleString('fr-FR')} places</div>
                    </div>
                    <div className="text-right">
                      <Stars value={Math.max(0.5, (c.rep - 35) / 11)} size={12} />
                      <div className={`text-[13px] font-semibold ${dc}`}>{dl}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <Card className="space-y-4">
            <div className="flex items-center gap-4">
              <Crest club={{ name: custom.name || 'Mon club', short: (custom.short || custom.name.slice(0, 3) || 'NOU').toUpperCase().slice(0, 3), colors: custom.colors }} size={64} />
              <div className="flex-1 space-y-2">
                <input id="club-name" value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} placeholder="Nom du club" className="w-full h-11 rounded-xl bg-night border border-line px-3 text-[16px] outline-none focus:border-pitch" />
                <input id="club-short" value={custom.short} maxLength={3} onChange={(e) => setCustom({ ...custom, short: e.target.value })} placeholder="Sigle (3 lettres)" className="w-full h-11 rounded-xl bg-night border border-line px-3 text-[16px] uppercase outline-none focus:border-pitch" />
              </div>
            </div>
            {[0, 1].map((k) => (
              <div key={k}>
                <div className="text-[13px] text-muted mb-1">{k === 0 ? 'Couleur principale' : 'Couleur secondaire'}</div>
                <div className="flex flex-wrap gap-2">
                  {PALETTE.map((c) => (
                    <button key={c} onClick={() => { const cs = [...custom.colors]; cs[k] = c; setCustom({ ...custom, colors: cs }); }} aria-label={`Couleur ${c}`}
                      className={`w-9 h-9 rounded-full border-2 ${custom.colors[k] === c ? 'border-pitch scale-110' : 'border-line'}`} style={{ background: c }} />
                  ))}
                </div>
              </div>
            ))}
            <div>
              <div className="text-[13px] text-muted mb-1">Division de départ</div>
              <Seg small value={custom.div} onChange={(d) => setCustom({ ...custom, div: d })} options={[[2, DIVISIONS[2].name], [1, DIVISIONS[1].name]]} />
            </div>
            <div>
              <div className="text-[13px] text-muted mb-1">Moyens du club</div>
              <Seg small value={custom.ambition} onChange={(a) => setCustom({ ...custom, ambition: a })} options={[['modeste', 'Modestes'], ['moyen', 'Moyens'], ['riche', 'Confortables']]} />
              <p className="text-[13px] text-muted mt-2">Le club créé remplace un club fictif de la division et hérite d'un effectif généré à sa mesure.</p>
            </div>
          </Card>
        )}
      </div>
      <div className="fixed bottom-0 inset-x-0 z-20">
        <div className="mx-auto max-w-[480px] p-4 bg-gradient-to-t from-night via-night to-transparent">
          <Btn className="w-full" disabled={mode === 'pick' && !sel} onClick={start}>
            {mode === 'pick' ? (sel ? `Signer à ${world.clubs[sel].name}` : 'Sélectionnez un club') : 'Fonder le club et commencer'}
          </Btn>
        </div>
      </div>
    </div>
  );
}
