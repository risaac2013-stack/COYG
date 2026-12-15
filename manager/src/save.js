// Sauvegarde compacte : on retire les champs à leur valeur par défaut et on arrondit.
// ~3 000 joueurs doivent tenir dans le localStorage.
const DEF = {
  inj: 0, injName: '', susp: 0, yel: 0, clause: null, youth: false, loan: null, listed: false, ask: 0,
  loanListed: false, wantsLeave: false, book: 0, amort: 0, starts: 0, benched: 0, mood: 0, suspNew: false, seen: 0,
};
const r1 = (v) => Math.round(v * 10) / 10;

export function compact(g) {
  const players = {};
  for (const id in g.players) {
    const p = g.players[id];
    const o = {};
    for (const k in p) {
      const v = p[k];
      if (k in DEF && (v === DEF[k] || v == null)) continue;
      if (k === 'hist' && (!v || !v.length)) continue;
      if (k === 'lastSt' && p.club !== g.user) continue;
      if (k === 'st' && !v.apps && !v.mins) continue;
      if (k === 'car' && !v.apps) continue;
      o[k] = v;
    }
    o.a = {};
    for (const k in p.a) o.a[k] = r1(p.a[k]);
    for (const k of ['fit', 'mor', 'form', 'happy']) if (o[k] != null) o[k] = Math.round(o[k]);
    if (o.st) o.st = { ...o.st, rt: r1(o.st.rt) };
    players[id] = o;
  }
  return { ...g, players };
}

export function hydrate(g) {
  for (const id in g.players) {
    const p = g.players[id];
    for (const k in DEF) if (!(k in p)) p[k] = DEF[k];
    if (!p.hist) p.hist = [];
    if (!p.st) p.st = { apps: 0, g: 0, as: 0, rt: 0, mins: 0 };
    if (!p.car) p.car = { apps: 0, g: 0, as: 0 };
  }
  return g;
}
