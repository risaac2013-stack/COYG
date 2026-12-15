import React, { createContext, useContext, useEffect, useState } from 'react';

export const Ctx = createContext(null);
export const useGame = () => useContext(Ctx);

const PATHS = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  squad: 'M16 11a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm-8 0a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.7 0-6 1.3-6 3.5V19h12v-2.5C14 14.3 10.7 13 8 13zm8 0c-.3 0-.7 0-1 .1a4.4 4.4 0 0 1 1.9 3.4V19H22v-2.5c0-2.2-3.3-3.5-6-3.5z',
  tactic: 'M4 4h16v16H4zM12 4v16M4 12h4m8 0h4M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  match: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 3.2 2.8 2-1 3.3h-3.6l-1-3.3zM5.3 9.7l2.3.7.9 3-1.9 2.6-2-.6a7.8 7.8 0 0 1 .7-5.7zm13.4 0a7.8 7.8 0 0 1 .7 5.7l-2 .6-1.9-2.6.9-3zM10 15.6h4l1.6 2.3-1 2a7.7 7.7 0 0 1-5.2 0l-1-2z',
  transfer: 'M7 7h11l-3-3m3 3-3 3M17 17H6l3 3m-3-3 3-3',
  club: 'M12 2 4 5v6c0 5 3.4 9.6 8 11 4.6-1.4 8-6 8-11V5z',
  back: 'M15 18l-6-6 6-6',
  close: 'M6 6l12 12M18 6 6 18',
  play: 'M8 5v14l11-7z',
  pause: 'M7 5h4v14H7zm6 0h4v14h-4z',
  fast: 'M4 5v14l8-7zm8 0v14l8-7z',
  cross: 'M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z',
  card: 'M7 3h10v18H7z',
  swap: 'M7 16V4m0 0L3 8m4-4 4 4m6 4v12m0 0 4-4m-4 4-4-4',
  mail: 'M3 6h18v12H3zm0 0 9 7 9-7',
  check: 'M5 12l5 5 9-10',
  warn: 'M12 3 2 21h20zM12 10v5m0 3v.5',
  up: 'M12 19V5m-6 6 6-6 6 6',
  down: 'M12 5v14m-6-6 6 6 6-6',
  euro: 'M17 6.5A6 6 0 0 0 7.5 9M17 17.5A6 6 0 0 1 7.5 15M5 10h9M5 14h8',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.5-4.5',
  star: 'M12 3l2.7 5.6 6.2.9-4.5 4.4 1 6.1L12 17l-5.5 3 1-6.1L3 9.5l6.2-.9z',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm8 3-2.2-.7-.5-1.3 1-2.1-1.4-1.4-2.1 1-1.3-.5L12.8 4h-1.6l-.7 2.2-1.3.5-2.1-1L5.7 7.1l1 2.1-.5 1.3L4 11.2v1.6l2.2.7.5 1.3-1 2.1 1.4 1.4 2.1-1 1.3.5.7 2.2h1.6l.7-2.2 1.3-.5 2.1 1 1.4-1.4-1-2.1.5-1.3 2.2-.7z',
  chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
  trophy: 'M8 4h8v4a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 3m8-3h4a3 3 0 0 1-4 3m-4 3v4m-3 4h6l-1-4h-4z',
};
export function Icon({ name, size = 20, className = '', fill = false }) {
  const solid = ['play', 'pause', 'fast', 'cross', 'card', 'star', 'bolt', 'heart', 'squad', 'match', 'club', 'home'].includes(name) || fill;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true"
      fill={solid ? 'currentColor' : 'none'} stroke={solid ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} fillRule={name === 'match' || name === 'gear' ? 'evenodd' : undefined} />
    </svg>
  );
}

export function Crest({ club, size = 36 }) {
  if (!club) return <div style={{ width: size, height: size }} />;
  const [a, b] = club.colors;
  return (
    <svg width={size} height={size * 1.1} viewBox="0 0 40 44" aria-label={club.name} className="shrink-0">
      <path d="M20 1 3 7v12c0 11 7.5 20 17 24 9.5-4 17-13 17-24V7z" fill={a} stroke="rgba(255,255,255,.25)" strokeWidth="1.2" />
      <path d="M20 1v42c9.5-4 17-13 17-24V7z" fill={b} opacity=".22" />
      <path d="M6 17h28" stroke={b} strokeWidth="3" opacity=".9" />
      <text x="20" y="31" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="12" fill={b}>{club.short}</text>
    </svg>
  );
}

export function Bar({ value, max = 100, color, className = '', h = 6 }) {
  const p = Math.max(0, Math.min(100, (value / max) * 100));
  const c = color || (p > 66 ? 'bg-pitch' : p > 40 ? 'bg-amber' : 'bg-red');
  return (
    <div className={`w-full rounded-full bg-white/10 overflow-hidden ${className}`} style={{ height: h }}>
      <div className={`h-full rounded-full ${c} transition-all duration-500`} style={{ width: `${p}%` }} />
    </div>
  );
}

export function Ring({ value, size = 56, label, color = '#3be38b', sub }) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, value));
  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.1)" strokeWidth="6" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth="6" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset .6s' }} />
        <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" className="fill-ink font-display" fontSize={size / 3.4} fontWeight="700">{label ?? Math.round(p)}</text>
      </svg>
      {sub && <div className="text-[13px] text-muted mt-1">{sub}</div>}
    </div>
  );
}

export const moodColor = (v) => (v >= 66 ? '#3be38b' : v >= 42 ? '#f5b942' : '#ff5d5d');

export function Stars({ value, size = 13 }) {
  const full = Math.floor(value), half = value - full >= 0.5;
  return (
    <span className="inline-flex items-center gap-[1px] text-amber" aria-label={`${value.toFixed(1)} étoiles`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24">
          <defs><linearGradient id={`h${i}`}><stop offset="50%" stopColor="currentColor" /><stop offset="50%" stopColor="rgba(255,255,255,.15)" /></linearGradient></defs>
          <path d={PATHS.star} fill={i < full ? 'currentColor' : i === full && half ? `url(#h${i})` : 'rgba(255,255,255,.15)'} />
        </svg>
      ))}
    </span>
  );
}

export function Ovr({ v, size = 'md' }) {
  const c = v >= 80 ? 'text-pitch' : v >= 70 ? 'text-sky' : v >= 60 ? 'text-ink' : 'text-muted';
  const s = size === 'lg' ? 'text-4xl' : size === 'sm' ? 'text-lg' : 'text-2xl';
  return <span className={`font-display font-bold tabular-nums leading-none ${c} ${s}`}>{v}</span>;
}

const POS_COL = { G: 'bg-amber/20 text-amber', D: 'bg-sky/20 text-sky', M: 'bg-pitch/20 text-pitch', A: 'bg-red/20 text-red' };
export function PosTag({ pos, line }) {
  return <span className={`inline-flex items-center justify-center rounded-md px-1.5 h-6 min-w-[38px] text-[12px] font-bold font-display tracking-wide ${POS_COL[line] || 'bg-white/10'}`}>{pos}</span>;
}

export function Seg({ value, onChange, options, small }) {
  return (
    <div className="flex p-1 rounded-xl bg-white/5 gap-1 overflow-x-auto no-scrollbar">
      {options.map(([k, label]) => (
        <button key={k} onClick={() => onChange(k)}
          className={`flex-1 min-w-max whitespace-nowrap rounded-lg px-3 ${small ? 'min-h-[36px] text-[13px]' : 'min-h-[40px] text-sm'} font-semibold transition ${value === k ? 'bg-pitch text-night shadow' : 'text-muted hover:text-ink'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children }) {
  return (
    <button onClick={onClick} className={`shrink-0 rounded-full px-3 min-h-[36px] text-[13px] font-semibold border transition ${active ? 'border-pitch bg-pitch/15 text-pitch' : 'border-line text-muted'}`}>{children}</button>
  );
}

export function Card({ children, className = '', onClick }) {
  const C = onClick ? 'button' : 'div';
  return <C onClick={onClick} className={`block w-full text-left rounded-2xl bg-surface border border-line p-4 ${onClick ? 'active:scale-[.99] transition' : ''} ${className}`}>{children}</C>;
}

export function Title({ children, right }) {
  return (
    <div className="flex items-end justify-between mt-6 mb-2 px-1">
      <h2 className="font-display text-[20px] font-bold text-ink">{children}</h2>
      {right}
    </div>
  );
}

export function Btn({ children, onClick, kind = 'primary', disabled, className = '', small }) {
  const k = {
    primary: 'bg-pitch text-night',
    ghost: 'bg-white/5 text-ink border border-line',
    danger: 'bg-red/15 text-red border border-red/30',
    blue: 'bg-sky text-night',
  }[kind];
  return (
    <button disabled={disabled} onClick={onClick}
      className={`rounded-xl font-semibold ${small ? 'min-h-[38px] px-3 text-[13px]' : 'min-h-[46px] px-4 text-[15px]'} ${k} disabled:opacity-40 active:scale-[.98] transition ${className}`}>
      {children}
    </button>
  );
}

export function Stat({ label, value, sub, accent, small }) {
  return (
    <div className="rounded-xl bg-white/[.04] px-3 py-2.5 min-w-0">
      <div className="text-[13px] text-muted truncate">{label}</div>
      <div className={`font-display ${small ? 'text-[18px]' : 'text-[22px]'} font-bold leading-tight tabular-nums truncate ${accent || 'text-ink'}`}>{value}</div>
      {sub && <div className="text-[13px] text-muted truncate">{sub}</div>}
    </div>
  );
}

export function Empty({ title, text, action }) {
  return (
    <div className="rounded-2xl border border-dashed border-line p-6 text-center">
      <div className="font-display text-lg font-bold">{title}</div>
      <p className="text-muted text-sm mt-1">{text}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Sheet({ open, onClose, children, title, full }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60 fade-in" onClick={onClose} />
      <div className={`relative w-full max-w-[480px] bg-night border-t border-line rounded-t-3xl sheet-in flex flex-col ${full ? 'h-[94%]' : 'max-h-[90%]'}`}>
        <div className="flex items-center justify-between px-4 pt-3 pb-2">
          <div className="font-display text-lg font-bold truncate">{title}</div>
          <button onClick={onClose} className="w-11 h-11 -mr-2 grid place-items-center text-muted" aria-label="Fermer"><Icon name="close" /></button>
        </div>
        <div className="overflow-y-auto px-4 pb-8 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ state, close }) {
  if (!state) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-5" role="alertdialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/70 fade-in" onClick={close} />
      <div className="relative w-full max-w-[400px] rounded-2xl bg-surface border border-line p-5 pop-in">
        <div className="font-display text-xl font-bold">{state.title}</div>
        <p className="text-muted mt-2 text-[15px] leading-relaxed">{state.text}</p>
        <div className="flex gap-2 mt-5">
          <Btn kind="ghost" className="flex-1" onClick={close}>Annuler</Btn>
          <Btn kind={state.danger ? 'danger' : 'primary'} className="flex-1" onClick={() => { close(); state.onOk(); }}>{state.ok || 'Confirmer'}</Btn>
        </div>
      </div>
    </div>
  );
}

export function Toasts({ items }) {
  return (
    <div className="fixed top-3 inset-x-0 z-[60] flex flex-col items-center gap-2 pointer-events-none px-3">
      {items.map((t) => (
        <div key={t.id} className={`toast-in pointer-events-auto max-w-[440px] w-full rounded-xl px-4 py-3 text-[14px] font-medium shadow-xl border ${t.kind === 'bad' ? 'bg-[#2a1416] border-red/40 text-red' : t.kind === 'good' ? 'bg-[#10261b] border-pitch/40 text-pitch' : 'bg-surface2 border-line text-ink'}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, step, min = 0, max = Infinity, format = (v) => v, label }) {
  const set = (v) => onChange(Math.max(min, Math.min(max, Math.round(v / step) * step)));
  return (
    <div>
      {label && <div className="text-[13px] text-muted mb-1">{label}</div>}
      <div className="flex items-center gap-2">
        <button className="w-11 h-11 rounded-xl bg-white/5 border border-line text-xl font-bold" onClick={() => set(value - step * 5)} aria-label="Diminuer beaucoup">«</button>
        <button className="w-11 h-11 rounded-xl bg-white/5 border border-line text-xl font-bold" onClick={() => set(value - step)} aria-label="Diminuer">−</button>
        <div className="flex-1 text-center font-display text-xl font-bold tabular-nums">{format(value)}</div>
        <button className="w-11 h-11 rounded-xl bg-white/5 border border-line text-xl font-bold" onClick={() => set(value + step)} aria-label="Augmenter">+</button>
        <button className="w-11 h-11 rounded-xl bg-white/5 border border-line text-xl font-bold" onClick={() => set(value + step * 5)} aria-label="Augmenter beaucoup">»</button>
      </div>
    </div>
  );
}

export function useToasts() {
  const [items, setItems] = useState([]);
  const push = (text, kind) => {
    const id = Math.random().toString(36).slice(2);
    setItems((x) => [...x.slice(-2), { id, text, kind }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3200);
  };
  return [items, push];
}

export function Row({ children, onClick, className = '' }) {
  return <button onClick={onClick} className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-surface border border-line text-left active:bg-surface2 transition ${className}`}>{children}</button>;
}
