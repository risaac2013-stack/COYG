import React, { useEffect, useState } from 'react';
import { useGame, Seg, Chip, Card, Title, Btn, Sheet, PosTag, Ovr, Bar, Icon, moodColor } from './kit.jsx';
import { squadOf, autoLineup, validateLineup, userClub } from '../game.js';
import { ovrAt, ovr, fullName, familiarity } from '../player.js';
import { FORMATIONS, FORMATION_XY, STYLES, MENTALITY, PRESSING, LINE, POS_LINE, TRAINING, INTENSITY } from '../data.js';
import { cond } from '../engine.js';

export function Pitch({ t, players, onSlot, small }) {
  const slots = FORMATIONS[t.formation];
  const xy = FORMATION_XY[t.formation];
  return (
    <div className={`relative w-full rounded-2xl overflow-hidden border border-line ${small ? 'aspect-[4/3]' : 'aspect-[3/4]'}`} style={{ background: 'linear-gradient(#11402b,#0c2c1f)' }}>
      <div className="absolute inset-0 pitch-stripes opacity-[.08]" />
      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <g stroke="rgba(232,238,245,.35)" strokeWidth=".5" fill="none">
          <rect x="4" y="3" width="92" height="94" /><line x1="4" y1="50" x2="96" y2="50" /><circle cx="50" cy="50" r="9" />
          <rect x="28" y="3" width="44" height="14" /><rect x="28" y="83" width="44" height="14" />
        </g>
      </svg>
      {slots.map((pos, i) => {
        const id = t.xi[i];
        const p = id ? players[id] : null;
        const r = p ? Math.round(ovrAt(p, pos)) : null;
        const fam = p ? familiarity(p, pos) : 0;
        const ring = !p ? 'border-red' : fam >= 1 ? 'border-pitch' : fam >= 0.9 ? 'border-amber' : 'border-red';
        const [x, y] = xy[i];
        return (
          <button key={i} onClick={() => onSlot && onSlot(i)} className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center w-[23%]" style={{ left: `${x}%`, top: `${y}%` }}>
            <div className={`w-11 h-11 rounded-full bg-night/90 border-2 ${ring} grid place-items-center font-display font-bold text-[16px] relative`}>
              {r ?? '+'}
              {p && p.fit < 70 && <span className="absolute -bottom-1 -right-1 w-3 h-3 rounded-full border border-night" style={{ background: moodColor(p.fit) }} />}
            </div>
            <div className="mt-0.5 px-1.5 rounded bg-night/80 text-[11px] font-semibold truncate max-w-full">{p ? fullName(p) : pos}</div>
            {!small && <div className="text-[10px] text-ink/60 font-semibold">{pos}</div>}
          </button>
        );
      })}
    </div>
  );
}

function Choice({ label, value, options, onChange, desc }) {
  return (
    <div className="mt-3">
      <div className="flex justify-between text-[13px] mb-1"><span className="text-muted">{label}</span>{desc && <span className="text-muted/80 text-right">{desc}</span>}</div>
      <Seg small value={value} onChange={onChange} options={Object.entries(options).map(([k, v]) => [k, typeof v === 'string' ? v : v.label])} />
    </div>
  );
}

const ROLE_KEYS = [['captain', 'Capitaine', 'Un leader amplifie les causeries.'], ['pens', 'Tireur de penaltys', 'Prend les penaltys.'], ['playmaker', 'Meneur de jeu', 'Bonus au milieu si bonne passe.'], ['keyAtt', 'Joueur clé offensif', 'Reçoit plus de ballons de but.']];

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
    const go = () => { act((d) => { d.tactic.formation = f; d.tactic.fam = Math.max(20, d.tactic.fam - 22); autoLineup(d); }); toast(`Passage en ${f}. Assimilation tactique en baisse : travaillez le collectif.`); };
    if (t.fam > 60) confirm('Changer de système ?', `L'assimilation tactique baissera nettement (${Math.round(t.fam)} → ${Math.max(20, Math.round(t.fam - 22))}). Le collectif à l'entraînement la fera remonter.`, go);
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
    if (t.xi.filter(Boolean).length < 11) out.push('Onze incomplet');
    return out;
  })();

  const slotPos = slot != null && slot !== 'bench' ? FORMATIONS[t.formation][slot] : null;
  const cands = slotPos ? [...sq].sort((a, b) => ovrAt(b, slotPos) * cond(b) - ovrAt(a, slotPos) * cond(a)) : [];

  return (
    <div className="fade-in">
      <div className="flex gap-2 overflow-x-auto no-scrollbar">{Object.keys(FORMATIONS).map((f) => <Chip key={f} active={t.formation === f} onClick={() => changeFormation(f)}>{f}</Chip>)}</div>
      <div className="grid grid-cols-2 gap-2 mt-3">
        <div className="rounded-xl bg-surface border border-line px-3 py-2"><div className="flex justify-between text-[13px]"><span className="text-muted">Assimilation</span><b>{Math.round(t.fam)}</b></div><Bar value={t.fam} h={5} className="mt-1" /></div>
        <div className="rounded-xl bg-surface border border-line px-3 py-2"><div className="flex justify-between text-[13px]"><span className="text-muted">Cohésion</span><b>{Math.round(t.coh)}</b></div><Bar value={t.coh} h={5} className="mt-1" /></div>
      </div>
      <div className="mt-3"><Pitch t={t} players={players} onSlot={setSlot} /></div>
      {problems.length > 0 && <div className="mt-2 rounded-xl bg-red/10 border border-red/30 px-3 py-2 text-[14px] text-red">{problems.join(' · ')}</div>}
      <div className="flex gap-2 mt-3">
        <Btn className="flex-1" onClick={() => { act((d) => autoLineup(d)); toast('Composition optimisée par le staff.', 'good'); }}>Composition auto</Btn>
        <Btn kind="ghost" onClick={() => { act((d) => validateLineup(d)); toast('Onze vérifié.'); }}>Vérifier</Btn>
      </div>
      <p className="text-[13px] text-muted mt-2 px-1">Touchez un joueur pour le remplacer. Cercle vert : poste naturel, orange : poste voisin, rouge : hors poste.</p>

      <Title>Remplaçants</Title>
      <div className="flex flex-wrap gap-2">
        {t.bench.map((id) => { const p = players[id]; if (!p) return null; return (
          <span key={id} className="inline-flex items-center gap-1.5 rounded-xl bg-surface border border-line pl-1.5 pr-2.5 py-1.5 text-[13px]"><PosTag pos={p.pos} line={POS_LINE[p.pos]} /><span className="font-semibold">{fullName(p)}</span><span className="text-muted">{ovr(p)}</span></span>
        ); })}
        {!t.bench.length && <span className="text-[14px] text-muted">Utilisez la composition auto pour remplir le banc.</span>}
      </div>

      <Title>Consignes</Title>
      <Card>
        <Choice label="Style de jeu" value={t.style} options={STYLES} onChange={(v) => set('style', v)} />
        <p className="text-[13px] text-muted mt-1">{STYLES[t.style].desc}</p>
        <Choice label="Mentalité" value={t.ment} options={MENTALITY} onChange={(v) => set('ment', v)} />
        <Choice label="Pressing" value={t.press} options={PRESSING} onChange={(v) => set('press', v)} desc={t.press === 'high' ? 'Étouffe le milieu adverse, fatigue +35 %' : t.press === 'low' ? 'Économise les jambes' : ''} />
        <Choice label="Ligne défensive" value={t.line} options={LINE} onChange={(v) => set('line', v)} desc={t.line === 'high' ? 'Risquée face aux attaquants rapides' : t.line === 'low' ? 'Solide, moins d\'impact offensif' : ''} />
      </Card>

      <Title>Rôles clés</Title>
      <div className="space-y-2">
        {ROLE_KEYS.map(([k, l, desc]) => { const p = t.roles[k] && players[t.roles[k]]; return (
          <button key={k} onClick={() => setRole(k)} className="w-full flex items-center justify-between rounded-2xl bg-surface border border-line px-3 py-2.5 text-left">
            <div><div className="font-semibold text-[15px]">{l}</div><div className="text-[13px] text-muted">{desc}</div></div>
            <span className={`text-[14px] font-semibold ${p ? 'text-pitch' : 'text-muted'}`}>{p ? fullName(p) : 'Choisir'}</span>
          </button>
        ); })}
      </div>

      <Title>Entraînement de la semaine</Title>
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(TRAINING).map(([k, v]) => (
          <button key={k} onClick={() => act((d) => { d.training.focus = k; })} className={`rounded-2xl border p-3 text-left min-h-[84px] ${g.training.focus === k ? 'border-pitch bg-pitch/10' : 'border-line bg-surface'}`}>
            <div className={`font-semibold ${g.training.focus === k ? 'text-pitch' : ''}`}>{v.label}</div>
            <div className="text-[13px] text-muted leading-snug mt-0.5">{v.desc}</div>
          </button>
        ))}
      </div>
      <div className="mt-3"><Seg small value={g.training.intensity} onChange={(v) => act((d) => { d.training.intensity = v; })} options={Object.entries(INTENSITY)} /></div>
      <p className="text-[13px] text-muted mt-2 px-1">{g.training.intensity === 'high' ? 'Progression +30 %, mais récupération plus lente et risque de blessure doublé.' : g.training.intensity === 'low' ? 'Progression −30 %, meilleure récupération.' : 'Équilibre entre progression et fraîcheur.'} Centre d'entraînement niveau {userClub(g).fac.train}/5.</p>

      <Sheet open={slot != null} onClose={() => setSlot(null)} title={slotPos ? `Poste : ${slotPos}` : ''} full>
        <div className="space-y-2">
          {cands.map((p) => {
            const r = Math.round(ovrAt(p, slotPos));
            const unavailable = p.inj > 0 || p.susp > 0;
            const inXi = t.xi.includes(p.id);
            return (
              <button key={p.id} disabled={unavailable} onClick={() => assign(p.id)} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl border text-left ${t.xi[slot] === p.id ? 'border-pitch bg-pitch/10' : 'border-line bg-surface'} disabled:opacity-40`}>
                <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold truncate">{fullName(p)} {inXi && <span className="text-[12px] text-muted">(titulaire)</span>}</div>
                  <div className="text-[13px] text-muted">{unavailable ? (p.inj > 0 ? `Blessé ${p.inj} sem.` : 'Suspendu') : `Fraîcheur ${Math.round(p.fit)} · Moral ${Math.round(p.mor)}`}</div>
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
            <button key={p.id} onClick={() => { act((d) => { d.tactic.roles[role] = p.id; }); setRole(null); }} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl border text-left ${t.roles[role] === p.id ? 'border-pitch bg-pitch/10' : 'border-line bg-surface'}`}>
              <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
              <div className="flex-1 min-w-0"><div className="font-semibold truncate">{fullName(p)}</div><div className="text-[13px] text-muted">{role === 'captain' ? `${p.age} ans${p.pers === 'leader' ? ' · Leader' : ''}` : role === 'playmaker' ? `Passe ${Math.round(p.a.pas)}` : `Finition ${Math.round(p.a.tir)}`}</div></div>
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  );
}
