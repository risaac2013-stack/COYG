import React, { useEffect, useState } from 'react';
import { useGame, Seg, Chip, Card, Title, Btn, Sheet, PosTag, Ovr, Bar, Spark, moodColor } from './kit.jsx';
import { squadOf, autoLineup, validateLineup, userClub } from '../game.js';
import { ovrAt, ovr, fullName, familiarity } from '../player.js';
import { FORMATIONS, FORMATION_XY, STYLES, MENTALITY, PRESSING, LINE, POS_LINE, TRAINING, INTENSITY } from '../data.js';
import { cond } from '../engine.js';

// Tableau tactique de la marque : fond bleu, lignes de craie, jetons ronds (rouge = nous, crème = gardien, jaune = sélection)
export function Pitch({ t, players, onSlot, small, focus }) {
  const slots = FORMATIONS[t.formation];
  const xy = FORMATION_XY[t.formation];
  return (
    <div className={`relative w-full rounded-board overflow-hidden bg-tile ${small ? 'aspect-square' : 'aspect-[3/4]'}`}>
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <g stroke="#5666A8" strokeWidth=".6" fill="none" vectorEffect="non-scaling-stroke">
          <rect x="5" y="3.5" width="90" height="93" rx="1.5" /><line x1="5" y1="50" x2="95" y2="50" /><ellipse cx="50" cy="50" rx="11" ry="8.5" />
          <rect x="29" y="3.5" width="42" height="13" /><rect x="29" y="83.5" width="42" height="13" />
          <rect x="40" y="3.5" width="20" height="5" /><rect x="40" y="91.5" width="20" height="5" />
        </g>
      </svg>
      {slots.map((pos, i) => {
        const id = t.xi[i];
        const p = id ? players[id] : null;
        const r = p ? Math.round(ovrAt(p, pos)) : null;
        const fam = p ? familiarity(p, pos) : 0;
        const sel = focus === i;
        const gk = pos === 'GB';
        const fill = sel ? 'bg-yellow text-navy' : !p ? 'bg-navy/60 text-cream/70 border-2 border-cream/40' : gk ? 'bg-cream text-navy' : 'bg-red text-cream';
        const [x, y] = xy[i];
        return (
          <button key={i} onClick={() => onSlot && onSlot(i)} className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center w-[23%]" style={{ left: `${x}%`, top: `${small ? 4 + y * 0.86 : y}%` }}>
            <div className={`relative ${small ? 'w-10 h-10 text-[16px]' : 'w-11 h-11 text-[18px]'} rounded-full grid place-items-center font-display ${fill}`}>
              {r ?? '+'}
              {p && fam < 1 && <span className={`absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full text-[9px] font-sans font-extrabold grid place-items-center ${fam >= 0.9 ? 'bg-cream text-navy' : 'bg-yellow text-navy'}`}>{fam >= 0.9 ? '~' : '!'}</span>}
              {p && p.fit < 70 && <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-tile" style={{ background: moodColor(p.fit) }} />}
            </div>
            <div className="mt-1 px-1.5 rounded-full bg-navy text-[11px] font-bold truncate max-w-full">{p ? fullName(p) : pos}</div>
            {!small && <div className="text-[10px] text-cream/60 font-bold mt-0.5">{pos}</div>}
          </button>
        );
      })}
    </div>
  );
}

function Choice({ label, value, options, onChange, desc }) {
  return (
    <div className="mt-3">
      <div className="flex justify-between gap-3 mb-1.5"><span className="eyebrow text-muted">{label}</span>{desc && <span className="text-[12px] text-muted text-right font-semibold">{desc}</span>}</div>
      <Seg small value={value} onChange={onChange} options={Object.entries(options).map(([k, v]) => [k, typeof v === 'string' ? v : v.label])} />
    </div>
  );
}

const ROLE_KEYS = [['captain', 'Capitaine', 'Si c\'est un leader, vos causeries portent plus.'], ['pens', 'Penaltys', 'Celui qui s\'avance au point de penalty.'], ['playmaker', 'Meneur', 'Bon passeur ? Le milieu tourne mieux.'], ['keyAtt', 'Finisseur', 'On le cherche en priorité dans la surface.']];

export function Tactics() {
  const { g, act, toast, confirm } = useGame();
  const [slot, setSlot] = useState(null);
  const [role, setRole] = useState(null);
  const t = g.tactic;
  const players = Object.fromEntries(squadOf(g, g.user).map((p) => [p.id, p]));
  const set = (k, v) => act((d) => { d.tactic[k] = v; });
  const sq = squadOf(g, g.user);
  useEffect(() => { const n = t.xi.filter(Boolean).length; if (n === 0) act((d) => autoLineup(d)); else if (n < 11) act((d) => validateLineup(d)); }, []);

  const changeFormation = (f) => {
    if (f === t.formation) return;
    const go = () => { act((d) => { d.tactic.formation = f; d.tactic.fam = Math.max(20, d.tactic.fam - 22); autoLineup(d); }); toast(`On passe en ${f}. Il va falloir le répéter à l'entraînement.`); };
    if (t.fam > 60) confirm('Changer de système ?', `Les automatismes vont en prendre un coup (${Math.round(t.fam)} → ${Math.max(20, Math.round(t.fam - 22))}). Un entraînement collectif les fera remonter.`, go);
    else go();
  };

  const assign = (pid) => {
    act((d) => {
      const tt = d.tactic;
      const i = slot;
      if (i === 'bench') return;
      const prev = tt.xi[i];
      const j = tt.xi.indexOf(pid);
      if (j >= 0) tt.xi[j] = prev; // échange de postes
      else {
        const b = tt.bench.indexOf(pid);
        if (b >= 0) { if (prev) tt.bench[b] = prev; else tt.bench.splice(b, 1); }
      }
      tt.xi[i] = pid;
    });
    setSlot(null);
  };

  const problems = (() => {
    const out = [];
    t.xi.forEach((id) => { const p = id && players[id]; if (p && (p.inj > 0 || p.susp > 0)) out.push(`${fullName(p)} ${p.inj > 0 ? 'blessé' : 'suspendu'}`); });
    if (t.xi.filter(Boolean).length < 11) out.push('Il manque du monde');
    return out;
  })();

  const slotPos = slot != null && slot !== 'bench' ? FORMATIONS[t.formation][slot] : null;
  const cands = slotPos ? [...sq].sort((a, b) => ovrAt(b, slotPos) * cond(b) - ovrAt(a, slotPos) * cond(a)) : [];

  return (
    <div className="fade-in">
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">{Object.keys(FORMATIONS).map((f) => <Chip key={f} active={t.formation === f} onClick={() => changeFormation(f)}>{f}</Chip>)}</div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <div className="rounded-[18px] bg-surface px-3.5 py-2.5"><div className="flex justify-between items-baseline"><span className="eyebrow text-muted">Automatismes</span><span className="font-display text-[18px]">{Math.round(t.fam)}</span></div><Bar value={t.fam} h={5} className="mt-1.5" /></div>
        <div className="rounded-[18px] bg-surface px-3.5 py-2.5"><div className="flex justify-between items-baseline"><span className="eyebrow text-muted">Cohésion</span><span className="font-display text-[18px]">{Math.round(t.coh)}</span></div><Bar value={t.coh} h={5} className="mt-1.5" /></div>
      </div>
      <div className="mt-2"><Pitch t={t} players={players} onSlot={setSlot} focus={slot} /></div>
      {problems.length > 0 && <div className="mt-2 rounded-[16px] bg-red px-3.5 py-2.5 text-[14px] font-bold">{problems.join(' · ')}</div>}
      <div className="flex gap-2 mt-3">
        <Btn className="flex-1" onClick={() => { act((d) => autoLineup(d)); toast('Le staff a fait l\'équipe.', 'good'); }}>Laisser le staff choisir</Btn>
        <Btn kind="ghost" onClick={() => { act((d) => validateLineup(d)); toast('Onze vérifié.'); }}>Vérifier</Btn>
      </div>
      <div className="flex gap-2 mt-3 px-1 text-[13px] text-muted leading-snug"><Spark size={14} className="mt-0.5" /><span>Touchez un jeton pour changer de joueur. « ~ » : poste voisin, « ! » : hors de son poste.</span></div>

      <Title>Sur le banc</Title>
      <div className="flex flex-wrap gap-2">
        {t.bench.map((id) => { const p = players[id]; if (!p) return null; return (
          <span key={id} className="inline-flex items-center gap-1.5 rounded-full bg-surface pl-1 pr-3 py-1 text-[13px]"><PosTag pos={p.pos} line={POS_LINE[p.pos]} /><span className="font-bold">{fullName(p)}</span><span className="font-display text-muted text-[15px]">{ovr(p)}</span></span>
        ); })}
        {!t.bench.length && <span className="text-[14px] text-muted">Laissez le staff choisir pour remplir le banc.</span>}
      </div>

      <Title>Consignes</Title>
      <Card className="!pt-1">
        <Choice label="Style de jeu" value={t.style} options={STYLES} onChange={(v) => set('style', v)} />
        <p className="text-[13px] text-cream/75 mt-2 leading-snug">{STYLES[t.style].desc}</p>
        <Choice label="Mentalité" value={t.ment} options={MENTALITY} onChange={(v) => set('ment', v)} />
        <Choice label="Pressing" value={t.press} options={PRESSING} onChange={(v) => set('press', v)} desc={t.press === 'high' ? 'Étouffe leur milieu, use les jambes' : t.press === 'low' ? 'On garde des forces' : ''} />
        <Choice label="Ligne défensive" value={t.line} options={LINE} onChange={(v) => set('line', v)} desc={t.line === 'high' ? 'Gare aux attaquants rapides' : t.line === 'low' ? 'Solide, mais on attaque moins' : ''} />
      </Card>

      <Title>Qui fait quoi</Title>
      <div className="space-y-2">
        {ROLE_KEYS.map(([k, l, desc]) => { const p = t.roles[k] && players[t.roles[k]]; return (
          <button key={k} onClick={() => setRole(k)} className="w-full flex items-center justify-between gap-3 rounded-[20px] bg-surface px-3.5 py-3 text-left">
            <div className="min-w-0"><div className="font-extrabold text-[15px]">{l}</div><div className="text-[13px] text-muted leading-snug">{desc}</div></div>
            <span className={`shrink-0 text-[14px] font-extrabold ${p ? 'text-yellow' : 'text-muted'}`}>{p ? fullName(p) : 'Choisir'}</span>
          </button>
        ); })}
      </div>

      <Title>Cette semaine à l'entraînement</Title>
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(TRAINING).map(([k, v]) => (
          <button key={k} onClick={() => act((d) => { d.training.focus = k; })} className={`rounded-[20px] p-3.5 text-left min-h-[88px] ${g.training.focus === k ? 'bg-yellow text-navy' : 'bg-surface'}`}>
            <div className="font-display text-[19px] leading-none">{v.label}</div>
            <div className={`text-[12px] leading-snug mt-1.5 font-semibold ${g.training.focus === k ? 'text-navy/70' : 'text-muted'}`}>{v.desc}</div>
          </button>
        ))}
      </div>
      <div className="mt-3"><Seg small value={g.training.intensity} onChange={(v) => act((d) => { d.training.intensity = v; })} options={Object.entries(INTENSITY)} /></div>
      <p className="text-[13px] text-muted mt-2.5 px-1 leading-snug">{g.training.intensity === 'high' ? 'Ils progressent plus vite, récupèrent moins bien, et se blessent deux fois plus.' : g.training.intensity === 'low' ? 'Moins de progrès, plus de fraîcheur.' : 'Le bon compromis entre progrès et fraîcheur.'} Centre d'entraînement : niveau {userClub(g).fac.train} sur 5.</p>

      <Sheet open={slot != null} onClose={() => setSlot(null)} title={slotPos ? `Qui en ${slotPos} ?` : ''} full>
        <div className="space-y-2">
          {cands.map((p) => {
            const r = Math.round(ovrAt(p, slotPos));
            const unavailable = p.inj > 0 || p.susp > 0;
            const inXi = t.xi.includes(p.id);
            return (
              <button key={p.id} disabled={unavailable} onClick={() => assign(p.id)} className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-[20px] text-left ${t.xi[slot] === p.id ? 'bg-cream text-navy' : 'bg-surface'} disabled:opacity-40`}>
                <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold truncate">{fullName(p)} {inXi && <span className="text-[12px] font-semibold opacity-60">déjà titulaire</span>}</div>
                  <div className="text-[12px] opacity-70 font-semibold">{unavailable ? (p.inj > 0 ? `Blessé, ${p.inj} sem.` : 'Suspendu') : `Fraîcheur ${Math.round(p.fit)} · moral ${Math.round(p.mor)}`}</div>
                </div>
                <Ovr v={r} />
              </button>
            );
          })}
        </div>
      </Sheet>
      <Sheet open={!!role} onClose={() => setRole(null)} title={ROLE_KEYS.find((r) => r[0] === role)?.[1] || ''}>
        <div className="space-y-2">
          {t.xi.filter(Boolean).map((id) => players[id]).filter(Boolean).sort((a, b) => role === 'pens' || role === 'keyAtt' ? b.a.tir - a.a.tir : role === 'playmaker' ? b.a.pas - a.a.pas : b.age - a.age).map((p) => (
            <button key={p.id} onClick={() => { act((d) => { d.tactic.roles[role] = p.id; }); setRole(null); }} className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-[20px] text-left ${t.roles[role] === p.id ? 'bg-cream text-navy' : 'bg-surface'}`}>
              <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
              <div className="flex-1 min-w-0"><div className="font-extrabold truncate">{fullName(p)}</div><div className="text-[12px] opacity-70 font-semibold">{role === 'captain' ? `${p.age} ans${p.pers === 'leader' ? ', leader' : ''}` : role === 'playmaker' ? `Passe ${Math.round(p.a.pas)}` : `Finition ${Math.round(p.a.tir)}`}</div></div>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
