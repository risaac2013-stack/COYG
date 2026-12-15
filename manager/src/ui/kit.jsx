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
  sound: 'M4 9h4l5-4v14l-5-4H4zm12.5 0a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11',
  mute: 'M4 9h4l5-4v14l-5-4H4zm12 1 5 5m0-5-5 5',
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
  const s = size === 'lg' ? 'text-[36px]' : size === 'sm' ? 'text-[16px]' : 'text-[20px]';
  return <span className={`font-display tabular-nums leading-none ${c} ${s}`}>{v}</span>;
}

const POS_COL = { G: 'bg-yellow text-navy', D: 'bg-cream text-navy', M: 'bg-tile text-cream', A: 'bg-red text-cream' };
export function PosTag({ pos, line }) {
  return <span className={`inline-flex items-center justify-center rounded-full px-1.5 h-5 min-w-[34px] text-[10px] font-extrabold tracking-wide ${POS_COL[line] || 'bg-tile text-cream'}`}>{pos}</span>;
}

export function Seg({ value, onChange, options, small }) {
  return (
    <div className="flex p-0.5 rounded-full bg-deep gap-0.5 overflow-x-auto no-scrollbar shrink-0">
      {options.map(([k, label]) => (
        <button key={k} onClick={() => onChange(k)}
          className={`flex-1 min-w-max whitespace-nowrap rounded-full px-3 ${small ? 'min-h-[28px] text-[12px]' : 'min-h-[32px] text-[13px]'} font-bold transition ${value === k ? 'bg-yellow text-navy' : 'text-muted'}`}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children }) {
  return (
    <button onClick={onClick} className={`shrink-0 rounded-full px-3 min-h-[28px] text-[12px] font-bold transition ${active ? 'bg-cream text-navy' : 'bg-surface text-muted'}`}>{children}</button>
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
  return <C onClick={onClick} className={`relative block w-full text-left rounded-[12px] p-3 overflow-hidden ${TONE[tone]} ${onClick ? 'active:scale-[.99] transition' : ''} ${className}`}>{children}</C>;
}

export function Title({ children, right }) {
  return (
    <div className="flex items-end justify-between mt-3 mb-1.5 px-0.5 gap-3">
      <h2 className="font-display text-[15px] leading-none text-cream/90 min-w-0 truncate">{children}</h2>
      {right && <div className="shrink-0 whitespace-nowrap text-[12px]">{right}</div>}
    </div>
  );
}

// Bloc d'écran : en-tête fin, corps qui défile seul
export function Panel({ title, right, children, className = '', body = '', tone = 'base' }) {
  return (
    <section className={`flex-1 flex flex-col min-h-0 rounded-[12px] overflow-hidden ${TONE[tone]} ${className}`}>
      {(title || right) && (
        <header className="flex items-center justify-between gap-2 px-3 h-9 shrink-0 border-b border-line/70">
          <h2 className="font-display text-[14px] leading-none truncate">{title}</h2>
          {right && <div className="shrink-0 flex items-center gap-1.5 text-[12px]">{right}</div>}
        </header>
      )}
      <div className={`flex-1 min-h-0 overflow-y-auto ${body || 'p-2.5'}`}>{children}</div>
    </section>
  );
}

// Paysage : panneaux côte à côte. Portrait : les mêmes panneaux en onglets.
export function Panes({ items, cols, initial }) {
  const list = items.filter(Boolean);
  const [cur, setCur] = useState(initial || list[0]?.k);
  const active = list.some((x) => x.k === cur) ? cur : list[0]?.k;
  return (
    <div className="h-full flex flex-col gap-2 min-h-0">
      {list.length > 1 && <div className="landscape:hidden"><Seg small value={active} onChange={setCur} options={list.map((x) => [x.k, x.label])} /></div>}
      <div className="flex-1 min-h-0 flex flex-col landscape:grid gap-2" style={{ gridTemplateColumns: cols || `repeat(${list.length}, minmax(0, 1fr))` }}>
        {list.map((x) => <div key={x.k} className={`min-h-0 flex-1 flex flex-col ${x.k === active ? '' : 'portrait:hidden'}`}>{x.node}</div>)}
      </div>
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
      className={`rounded-full font-extrabold ${small ? 'min-h-[32px] px-3.5 text-[12px]' : 'min-h-[40px] px-4 text-[14px]'} ${k} disabled:opacity-35 active:scale-[.98] transition ${className}`}>
      {children}
    </button>
  );
}

export function Stat({ label, value, sub, accent, small }) {
  return (
    <div className="rounded-[10px] bg-surface px-2.5 py-2 min-w-0">
      <div className="text-[10px] font-bold uppercase tracking-wide text-muted truncate">{label}</div>
      <div className={`font-display ${small ? 'text-[16px]' : 'text-[19px]'} leading-none mt-1 tabular-nums truncate ${accent || 'text-cream'}`}>{value}</div>
      {sub && <div className="text-[11px] text-muted truncate mt-0.5">{sub}</div>}
    </div>
  );
}

export function Empty({ title, text, action }) {
  return (
    <div className="rounded-[12px] p-4 text-center">
      <div className="font-display text-[16px]">{title}</div>
      {text && <p className="text-muted text-[13px] mt-1">{text}</p>}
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
    <div className="fixed inset-0 z-40 flex items-end justify-center landscape:justify-end landscape:items-stretch" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-deep/70 fade-in" onClick={onClose} />
      <div className={`relative w-full max-w-[520px] bg-navy rounded-t-[18px] landscape:rounded-none landscape:w-[min(520px,64vw)] landscape:h-full landscape:border-l landscape:border-line sheet-in flex flex-col ${full ? 'h-[92%]' : 'max-h-[88%] landscape:max-h-none'}`}>
        <div className="flex items-center justify-between pl-4 pr-2 h-11 shrink-0 border-b border-line/70">
          <div className="font-display text-[17px] leading-none truncate">{title}</div>
          <button onClick={onClose} className="w-10 h-10 grid place-items-center text-muted" aria-label="Fermer"><Icon name="close" size={20} /></button>
        </div>
        <div className="overflow-y-auto px-4 pt-3 pb-6 flex-1">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({ state, close }) {
  if (!state) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-5" role="alertdialog" aria-modal="true">
      <div className="absolute inset-0 bg-deep/80 fade-in" onClick={close} />
      <div className="relative w-full max-w-[380px] rounded-[16px] bg-cream text-navy p-5 pop-in on-light">
        <div className="font-display text-[20px] leading-none">{state.title}</div>
        <p className="text-navy/75 mt-2 text-[14px] leading-snug">{state.text}</p>
        <div className="flex gap-2 mt-4">
          <button className="flex-1 min-h-[40px] rounded-full border border-navy/25 font-extrabold text-[14px]" onClick={close}>Annuler</button>
          <button className={`flex-1 min-h-[40px] rounded-full font-extrabold text-[14px] ${state.danger ? 'bg-red text-cream' : 'bg-navy text-cream'}`} onClick={() => { close(); state.onOk(); }}>{state.ok || 'Valider'}</button>
        </div>
      </div>
    </div>
  );
}

export function Toasts({ items }) {
  return (
    <div className="fixed bottom-16 inset-x-0 landscape:bottom-auto landscape:top-14 landscape:left-auto landscape:right-3 landscape:w-[320px] z-[60] flex flex-col items-center gap-1.5 pointer-events-none px-3 landscape:px-0">
      {items.map((t) => (
        <div key={t.id} className={`toast-in pointer-events-auto max-w-[380px] w-full rounded-[12px] px-3.5 py-2 text-[13px] font-bold shadow-soft ${t.kind === 'bad' ? 'bg-red text-cream' : t.kind === 'good' ? 'bg-yellow text-navy' : 'bg-cream text-navy'}`}>
          {t.text}
        </div>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, step, min = 0, max = Infinity, format = (v) => v, label }) {
  const set = (v) => onChange(Math.max(min, Math.min(max, Math.round(v / step) * step)));
  const b = 'w-9 h-9 rounded-full bg-deep text-[16px] font-extrabold text-cream shrink-0';
  return (
    <div>
      {label && <div className="text-[11px] font-bold text-muted mb-1">{label}</div>}
      <div className="flex items-center gap-1">
        <button className={b} onClick={() => set(value - step * 5)} aria-label="Baisser beaucoup">«</button>
        <button className={b} onClick={() => set(value - step)} aria-label="Baisser">−</button>
        <div className="flex-1 text-center font-display text-[19px] tabular-nums">{format(value)}</div>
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
  return <button onClick={onClick} className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] bg-surface text-left active:bg-tile transition ${className}`}>{children}</button>;
}

// Mot géant ton sur ton, en fond de bloc
export function Echo({ children, className = '' }) {
  return <div aria-hidden="true" className={`echo ${className}`}>{children}</div>;
}
