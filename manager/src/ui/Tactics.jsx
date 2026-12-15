import React, { useEffect, useState } from 'react';
import { useGame, Seg, Btn, Sheet, PosTag, Ovr, Bar, moodColor, Panel, Panes } from './kit.jsx';
import { squadOf, autoLineup, validateLineup, userClub, sessionOf, SESSION } from '../game.js';
import { dow } from '../comps.js';
import { avg } from '../util.js';
import { ovrAt, ovr, fullName, familiarity } from '../player.js';
import { FORMATIONS, FORMATION_XY, STYLES, MENTALITY, PRESSING, LINE, POS_LINE, TRAINING, INTENSITY } from '../data.js';
import { cond } from '../engine.js';

// Tableau tactique de la marque : fond bleu, lignes de craie, jetons ronds (rouge = nous, crème = gardien, jaune = sélection)
export function Pitch({ t, players, onSlot, small, focus, className = '' }) {
  const slots = FORMATIONS[t.formation];
  const xy = FORMATION_XY[t.formation];
  return (
    <div className={`relative rounded-[10px] overflow-hidden bg-tile ${small ? 'aspect-square w-full' : 'aspect-[3/4]'} ${className || (small ? '' : 'w-full')}`}>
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
            <div className={`relative w-8 h-8 text-[14px] rounded-full grid place-items-center font-display ${fill}`}>
              {r ?? '+'}
              {p && fam < 1 && <span className={`absolute -top-1 -right-1 h-4 min-w-4 px-1 rounded-full text-[9px] font-sans font-extrabold grid place-items-center ${fam >= 0.9 ? 'bg-cream text-navy' : 'bg-yellow text-navy'}`}>{fam >= 0.9 ? '~' : '!'}</span>}
              {p && p.fit < 70 && <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-tile" style={{ background: moodColor(p.fit) }} />}
            </div>
            <div className="mt-0.5 px-1 rounded-full bg-navy text-[10px] font-bold truncate max-w-full leading-[15px]">{p ? fullName(p) : pos}</div>
                      </button>
        );
      })}
    </div>
  );
}

function Choice({ label, value, options, onChange, desc }) {
  return (
    <div className="mt-2">
      <div className="flex justify-between gap-2 mb-1"><span className="text-[11px] font-bold text-muted uppercase">{label}</span>{desc && <span className="text-[11px] text-muted text-right font-semibold truncate">{desc}</span>}</div>
      <Seg small value={value} onChange={onChange} options={Object.entries(options).map(([k, v]) => [k, typeof v === 'string' ? v : v.label])} />
    </div>
  );
}

const ROLE_KEYS = [['captain', 'Capitaine'], ['pens', 'Penaltys'], ['playmaker', 'Meneur'], ['keyAtt', 'Finisseur']];
const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function TrainingWeek() {
  const { g, act } = useGame();
  const tr = g.training;
  const plan = tr.plan || {};
  const start = g.day - dow(g.day);
  const sq = squadOf(g, g.user);
  const fit = avg(sq.filter((p) => p.inj <= 0).map((p) => p.fit));
  return (
    <Panel title="Entraînement" right={<span className="text-muted font-semibold">Condition moyenne {Math.round(fit)}</span>}>
      <div className="text-[11px] font-bold text-muted uppercase mb-1">Thème de la semaine</div>
      <div className="grid grid-cols-2 gap-1">
        {Object.entries(TRAINING).map(([k, v]) => (
          <button key={k} onClick={() => act((d) => { d.training.focus = k; })} title={v.desc} className={`rounded-[8px] px-2 py-1.5 text-left ${tr.focus === k ? 'bg-yellow text-navy' : 'bg-deep/50'}`}>
            <div className="font-display text-[13px] leading-none">{v.label}</div>
            <div className={`text-[10px] leading-tight mt-0.5 font-semibold line-clamp-2 ${tr.focus === k ? 'text-navy/70' : 'text-muted'}`}>{v.desc}</div>
          </button>
        ))}
      </div>
      <Choice label="Intensité" value={tr.intensity} options={INTENSITY} onChange={(v) => act((d) => { d.training.intensity = v; })} desc={tr.intensity === 'high' ? 'Plus de progrès, plus de blessures' : tr.intensity === 'low' ? 'Plus de fraîcheur' : ''} />
      <div className="text-[11px] font-bold text-muted uppercase mt-3 mb-1">Programme · touchez un jour pour le repos</div>
      <div className="grid grid-cols-7 gap-1">
        {DAYS.map((l, i) => {
          const day = start + i;
          const sess = sessionOf(g, day);
          const fixed = sess === 'match' || sess === 'recup' || sess === 'veille';
          const off = plan[i] === 'repos';
          const today = day === g.day;
          return (
            <button key={i} disabled={fixed} onClick={() => act((d) => { d.training.plan = { ...(d.training.plan || {}) }; if (off) delete d.training.plan[i]; else d.training.plan[i] = 'repos'; })}
              className={`rounded-[8px] py-1.5 text-center ${sess === 'match' ? 'bg-red' : sess === 'repos' ? 'bg-deep text-muted' : fixed ? 'bg-tile' : 'bg-cream text-navy'} ${today ? 'ring-2 ring-yellow' : ''} disabled:cursor-default`}>
              <div className="text-[10px] font-extrabold uppercase">{l}</div>
              <div className="text-[9px] font-bold mt-0.5 leading-tight">{sess === 'train' ? TRAINING[tr.focus]?.label.slice(0, 6) : SESSION[sess].label.split(' ')[0]}</div>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-muted mt-2 leading-snug">Le lendemain d'un match, c'est récup. La veille, mise en place. Centre d'entraînement niveau {userClub(g).fac.train}/5.</p>
    </Panel>
  );
}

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

  const pitch = (
    <Panel title={`Onze · ${t.formation}`} body="p-2 flex flex-col"
      right={<>
        <select value={t.formation} onChange={(e) => changeFormation(e.target.value)} aria-label="Système" className="h-7 rounded-full px-2 text-[12px] font-bold bg-deep text-cream border-0">{Object.keys(FORMATIONS).map((f) => <option key={f} value={f}>{f}</option>)}</select>
        <Btn small kind="cream" className="!h-7 !px-2.5 !text-[12px]" onClick={() => { act((d) => autoLineup(d)); toast('Le staff a fait l\'équipe.', 'good'); }}>Staff</Btn>
      </>}>
      <div className="flex-1 min-h-0 flex justify-center"><Pitch t={t} players={players} onSlot={setSlot} focus={slot} className="landscape:h-full portrait:w-full max-w-full" /></div>
      {problems.length > 0 && <div className="mt-1.5 rounded-[8px] bg-red px-2.5 py-1 text-[12px] font-bold shrink-0">{problems.join(' · ')}</div>}
    </Panel>
  );
  const orders = (
    <Panel title="Consignes">
      <div className="grid grid-cols-2 gap-2">
        <div><div className="flex justify-between text-[11px] font-bold text-muted uppercase"><span>Automatismes</span><span className="text-cream">{Math.round(t.fam)}</span></div><Bar value={t.fam} h={4} className="mt-1" /></div>
        <div><div className="flex justify-between text-[11px] font-bold text-muted uppercase"><span>Cohésion</span><span className="text-cream">{Math.round(t.coh)}</span></div><Bar value={t.coh} h={4} className="mt-1" /></div>
      </div>
      <Choice label="Style" value={t.style} options={STYLES} onChange={(v) => set('style', v)} />
      <div className="text-[11px] text-cream/70 mt-1 leading-snug">{STYLES[t.style].desc}</div>
      <Choice label="Mentalité" value={t.ment} options={MENTALITY} onChange={(v) => set('ment', v)} />
      <Choice label="Pressing" value={t.press} options={PRESSING} onChange={(v) => set('press', v)} desc={t.press === 'high' ? 'Use les jambes' : t.press === 'low' ? 'Garde des forces' : ''} />
      <Choice label="Ligne défensive" value={t.line} options={LINE} onChange={(v) => set('line', v)} desc={t.line === 'high' ? 'Gare à la vitesse' : t.line === 'low' ? 'Solide, moins offensif' : ''} />
      <div className="text-[11px] font-bold text-muted uppercase mt-3 mb-1">Rôles</div>
      <div className="grid grid-cols-2 gap-1">
        {ROLE_KEYS.map(([k, l]) => { const p = t.roles[k] && players[t.roles[k]]; return (
          <button key={k} onClick={() => setRole(k)} className="rounded-[8px] bg-deep/50 px-2 py-1 text-left min-w-0">
            <div className="text-[10px] font-bold text-muted uppercase">{l}</div>
            <div className={`text-[12px] font-extrabold truncate ${p ? 'text-yellow' : 'text-muted'}`}>{p ? fullName(p) : 'Choisir'}</div>
          </button>
        ); })}
      </div>
      <div className="text-[11px] font-bold text-muted uppercase mt-3 mb-1">Banc</div>
      <div className="flex flex-wrap gap-1">
        {t.bench.map((id) => { const p = players[id]; if (!p) return null; return (
          <span key={id} className="inline-flex items-center gap-1 rounded-full bg-deep/50 pl-0.5 pr-2 py-0.5 text-[11px]"><PosTag pos={p.pos} line={POS_LINE[p.pos]} /><span className="font-bold">{fullName(p)}</span><span className="text-muted">{ovr(p)}</span></span>
        ); })}
        {!t.bench.length && <span className="text-[12px] text-muted">Laissez le staff choisir.</span>}
      </div>
    </Panel>
  );

  return (
    <>
      <Panes cols="minmax(0,1fr) minmax(0,1.05fr) minmax(0,1fr)" items={[{ k: 'pitch', label: 'Terrain', node: pitch }, { k: 'orders', label: 'Consignes', node: orders }, { k: 'week', label: 'Semaine', node: <TrainingWeek /> }]} />
      <Sheet open={slot != null} onClose={() => setSlot(null)} title={slotPos ? `Qui en ${slotPos} ?` : ''} full>
        <div className="space-y-1">
          {cands.map((p) => {
            const r = Math.round(ovrAt(p, slotPos));
            const unavailable = p.inj > 0 || p.susp > 0;
            const inXi = t.xi.includes(p.id);
            return (
              <button key={p.id} disabled={unavailable} onClick={() => assign(p.id)} className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[8px] text-left ${t.xi[slot] === p.id ? 'bg-cream text-navy' : 'bg-surface'} disabled:opacity-40`}>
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
            <button key={p.id} onClick={() => { act((d) => { d.tactic.roles[role] = p.id; }); setRole(null); }} className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[8px] text-left ${t.roles[role] === p.id ? 'bg-cream text-navy' : 'bg-surface'}`}>
              <PosTag pos={p.pos} line={POS_LINE[p.pos]} />
              <div className="flex-1 min-w-0"><div className="font-extrabold truncate">{fullName(p)}</div><div className="text-[12px] opacity-70 font-semibold">{role === 'captain' ? `${p.age} ans${p.pers === 'leader' ? ', leader' : ''}` : role === 'playmaker' ? `Passe ${Math.round(p.a.pas)}` : `Finition ${Math.round(p.a.tir)}`}</div></div>
            </button>
          ))}
        </div>
      </Sheet>
    </>
  );
}
