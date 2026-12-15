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
  const solid = ['play', 'pause', 'fast', 'cross', 'card', 'star', 'bolt', 'heart'].includes(name) || fill;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true"
      fill={solid ? 'currentColor' : 'none'} stroke={solid ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} fillRule={name === 'match' || name === 'gear' ? 'evenodd' : undefined} />
    </svg>
  );
}

// L'étincelle de la marque : rayons jaunes, cœur rouge, point jaune. Remplace les puces.
export function Spark({ size = 18, className = '' }) {
  const rays = [0, 45, 90, 135, 180, 225, 270, 315];
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={`shrink-0 ${className}`} aria-hidden="true">
      {rays.map((a, i) => (
        <line key={a} x1="20" y1={i % 2 ? 7 : 3} x2="20" y2="12" stroke="#F2E58F" strokeWidth="3.2" strokeLinecap="round" transform={`rotate(${a} 20 20)`} />
      ))}
      <circle cx="20" cy="20" r="7.5" fill="#D7202F" />
      <circle cx="20" cy="20" r="2.8" fill="#F2E58F" />
    </svg>
  );
}

// Un club = un jeton rond à ses couleurs et son sigle. Jamais d'écusson.
export function Crest({ club, size = 36 }) {
  if (!club) return <div style={{ width: size, height: size }} />;
  const [a, b] = club.colors;
  const light = lum(a) > 0.6;
  const txt = lum(b) > 0.5 === light ? (light ? '#131A3A' : '#F6F2E8') : b;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-label={club.name} className="shrink-0">
      <circle cx="20" cy="20" r="19" fill={a} />
      <circle cx="20" cy="20" r="15.5" fill="none" stroke={b} strokeWidth="2.2" opacity=".9" />
      <text x="20" y="24.6" textAnchor="middle" fontFamily="Anton, Impact, sans-serif" fontSize="12.5" fill={txt} letterSpacing=".3">{club.short}</text>
    </svg>
  );
}
function lum(hex) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function Bar({ value, max = 100, color, className = '', h = 6 }) {
  const p = Math.max(0, Math.min(100, (value / max) * 100));
  const c = color || (p > 66 ? 'bg-yellow' : p > 40 ? 'bg-cream' : 'bg-red');
  return (
    <div className={`w-full rounded-full bg-deep/70 overflow-hidden ${className}`} style={{ height: h }}>
      <div className={`h-full rounded-full ${c} transition-all duration-500`} style={{ width: `${p}%` }} />
    </div>
  );
}

export function Ring({ value, size = 56, label, color = '#F2E58F', sub }) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, value));
  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#0B1029" strokeWidth="6" fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth="6" fill="none" strokeDasharray={c} strokeDashoffset={c * (1 - p / 100)} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset .6s' }} />
        <text x="50%" y="55%" textAnchor="middle" dominantBaseline="middle" fill="#F6F2E8" fontFamily="Anton, Impact, sans-serif" fontSize={size / 3.2}>{label ?? Math.round(p)}</text>
      </svg>
      {sub && <div className="eyebrow text-muted mt-1">{sub}</div>}
    </div>
  );
}

export const moodColor = (v) => (v >= 66 ? '#F2E58F' : v >= 42 ? '#F6F2E8' : '#D7202F');

export function Stars({ value, size = 13 }) {
  const full = Math.floor(value), half = value - full >= 0.5;
  return (
    <span className="inline-flex items-center gap-[1px] text-yellow" aria-label={`${value.toFixed(1)} étoiles sur 5`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24">
          <defs><linearGradient id={`h${i}`}><stop offset="50%" stopColor="currentColor" /><stop offset="50%" stopColor="#34427A" /></linearGradient></defs>
          <path d={PATHS.star} fill={i < full ? 'currentColor' : i === full && half ? `url(#h${i})` : '#34427A'} />
        </svg>
      ))}
    </span>
  );
}

export function Ovr({ v, size = 'md' }) {
  const c = v >= 80 ? 'text-yellow' : v >= 60 ? 'text-cream' : 'text-muted';
  const s = size === 'lg' ? 'text-[44px]' : size === 'sm' ? 'text-[19px]' : 'text-[27px]';
  return <span className={`font-display tabular-nums leading-none ${c} ${s}`}>{v}</span>;
}

const POS_COL = { G: 'bg-yellow text-navy', D: 'bg-cream text-navy', M: 'bg-tile text-cream', A: 'bg-red text-cream' };
export function PosTag({ pos, line }) {
  return <span className={`inline-flex items-center justify-center rounded-full px-2 h-6 min-w-[40px] text-[11px] font-extrabold tracking-wider ${POS_COL[line] || 'bg-tile text-cream'}`}>{pos}</span>;
}

export function Seg({ value, onChange, options, small }) {
  return (
    <div className="flex p-1 rounded-full bg-deep gap-1 overflow-x-auto no-scrollbar">
      {options.map(([k, label]) => (
        <button key={k} onClick={() => onChange(k)}
          className={`flex-1 min-w-max whitespace-nowrap rounded-full px-3.5 ${small ? 'min-h-[36px] text-[13px]' : 'min-h-[40px] text-[14px]'} font-bold transition ${value === k ? 'bg-yellow text-navy' : 'text-muted'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children }) {
  return (
    <button onClick={onClick} className={`shrink-0 rounded-full px-3.5 min-h-[36px] text-[13px] font-bold transition ${active ? 'bg-cream text-navy' : 'bg-surface text-muted'}`}>{children}</button>
  );
}

const TONE = {
  base: 'bg-surface text-cream',
  tile: 'bg-tile text-cream',
  cream: 'bg-cream text-navy on-light',
  yellow: 'bg-yellow text-navy on-light',
  red: 'bg-red text-cream',
  deep: 'bg-deep text-cream',
};
export function Card({ children, className = '', onClick, tone = 'base' }) {
  const C = onClick ? 'button' : 'div';
  return <C onClick={onClick} className={`relative block w-full text-left rounded-tile p-4 overflow-hidden ${TONE[tone]} ${onClick ? 'active:scale-[.99] transition' : ''} ${className}`}>{children}</C>;
}

export function Title({ children, right }) {
  return (
    <div className="flex items-end justify-between mt-7 mb-2.5 px-1 gap-3">
      <h2 className="font-display text-[23px] leading-none text-cream min-w-0 truncate">{children}</h2>
      {right && <div className="shrink-0 whitespace-nowrap">{right}</div>}
    </div>
  );
}

export function Btn({ children, onClick, kind = 'primary', disabled, className = '', small }) {
  const k = {
    primary: 'bg-yellow text-navy',
    ghost: 'bg-transparent text-cream border border-cream/30',
    danger: 'bg-red text-cream',
    blue: 'bg-tile text-cream',
    cream: 'bg-cream text-navy',
  }[kind];
  return (
    <button disabled={disabled} onClick={onClick}
      className={`rounded-full font-extrabold ${small ? 'min-h-[38px] px-4 text-[13px]' : 'min-h-[48px] px-5 text-[15px]'} ${k} disabled:opacity-35 active:scale-[.98] transition ${className}`}>
      {children}
    </button>
  );
}

export function Stat({ label, value, sub, accent, small }) {
  return (
    <div className="rounded-[18px] bg-surface px-3.5 py-3 min-w-0">
      <div className="eyebrow text-muted truncate">{label}</div>
      <div className={`font-display ${small ? 'text-[21px]' : 'text-[26px]'} leading-none mt-1.5 tabular-nums truncate ${accent || 'text-cream'}`}>{value}</div>
      {sub && <div className="text-[12px] text-muted truncate mt-1">{sub}</div>}
    </div>
  );
}

export function Empty({ title, text, action }) {
  return (
    <div className="rounded-tile bg-surface p-6 text-center">
      <div className="font-display text-[22px]">{title}</div>
      <p className="text-muted text-[14px] mt-1.5">{text}</p>
      {action && <div className="mt-4">{action}</div>}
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
      <div className="absolute inset-0 bg-deep/75 fade-in" onClick={onClose} />
      <div className={`relative w-full max-w-[480px] bg-navy rounded-t-board sheet-in flex flex-col ${full ? 'h-[94%]' : 'max-h-[90%]'}`}>
        <div className="mx-auto mt-2.5 w-10 h-1 rounded-full bg-cream/25" />
        <div className="flex items-center justify-between px-5 pt-2 pb-2">
          <div className="font-display text-[24px] leading-none truncate">{title}</div>
          <button onClick={onClose} className="w-11 h-11 -mr-2 grid place-items-center text-muted" aria-label="Fermer"><Icon name="close" /></button>
        </div>
        <div className="overflow-y-auto px-5 pb-8 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ state, close }) {
  if (!state) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-5" role="alertdialog" aria-modal="true">
      <div className="absolute inset-0 bg-deep/80 fade-in" onClick={close} />
      <div className="relative w-full max-w-[400px] rounded-board bg-cream text-navy p-6 pop-in on-light">
        <div className="font-display text-[28px] leading-none">{state.title}</div>
        <p className="text-navy/75 mt-3 text-[15px] leading-relaxed">{state.text}</p>
        <div className="flex gap-2 mt-6">
          <button className="flex-1 min-h-[48px] rounded-full border border-navy/25 font-extrabold" onClick={close}>Annuler</button>
          <button className={`flex-1 min-h-[48px] rounded-full font-extrabold ${state.danger ? 'bg-red text-cream' : 'bg-navy text-cream'}`} onClick={() => { close(); state.onOk(); }}>{state.ok || 'Valider'}</button>
        </div>
      </div>
    </div>
  );
}

export function Toasts({ items }) {
  return (
    <div className="fixed top-3 inset-x-0 z-[60] flex flex-col items-center gap-2 pointer-events-none px-3">
      {items.map((t) => (
        <div key={t.id} className={`toast-in pointer-events-auto max-w-[440px] w-full rounded-[18px] px-4 py-3 text-[14px] font-bold shadow-soft ${t.kind === 'bad' ? 'bg-red text-cream' : t.kind === 'good' ? 'bg-yellow text-navy' : 'bg-cream text-navy'}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, step, min = 0, max = Infinity, format = (v) => v, label }) {
  const set = (v) => onChange(Math.max(min, Math.min(max, Math.round(v / step) * step)));
  const b = 'w-11 h-11 rounded-full bg-deep text-[18px] font-extrabold text-cream';
  return (
    <div>
      {label && <div className="eyebrow text-muted mb-1.5">{label}</div>}
      <div className="flex items-center gap-1.5">
        <button className={b} onClick={() => set(value - step * 5)} aria-label="Baisser beaucoup">«</button>
        <button className={b} onClick={() => set(value - step)} aria-label="Baisser">−</button>
        <div className="flex-1 text-center font-display text-[24px] tabular-nums">{format(value)}</div>
        <button className={b} onClick={() => set(value + step)} aria-label="Monter">+</button>
        <button className={b} onClick={() => set(value + step * 5)} aria-label="Monter beaucoup">»</button>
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
  return <button onClick={onClick} className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-[18px] bg-surface text-left active:bg-tile transition ${className}`}>{children}</button>;
}

// Mot géant ton sur ton, en fond de bloc
export function Echo({ children, className = '' }) {
  return <div aria-hidden="true" className={`echo ${className}`}>{children}</div>;
}
