// Feste Teams für die Kampagne zu zweit. Ein Team ist sein Code mit acht Zeichen, der Link dazu gilt dauerhaft.
// Beide Handys speichern denselben Stand und legen ihn beim Verbinden zusammen, einen Server dafür gibt es nicht.
// Stand: done geschaffte Levels, best bester Sieg je Level, lv das nächste Level samt Stufe d, lvAt wann es gewählt wurde,
// mate Name des Mitspielers, at zuletzt benutzt.
const Team = (() => {
  const MAX = 12, obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, fin = (v, hi) => typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(hi, Math.round(v))) : 0;
  const level = id => LEVELS.find(l => l.id === id), better = (a, b) => !b || a.d > b.d || (a.d === b.d && a.t < b.t) ? a : b;
  // Der Stand kann vom anderen Handy kommen: nur Bekanntes übernehmen. Eine vorgehende Uhr darf nicht dauerhaft gewinnen
  function clean(s) {
    s = obj(s); const done = Array.isArray(s.done) ? s.done : [], B = obj(s.best), best = {}; for (const l of LEVELS) if (Object.hasOwn(B, l.id)) { const r = obj(B[l.id]); best[l.id] = { t: fin(r.t, 3600), d: fin(r.d, 2), sunk: fin(r.sunk, 999) }; }
    const lv = level(s.lv)?.id || null; return { done: LEVELS.filter(l => done.includes(l.id)).map(l => l.id), best, lv, d: fin(s.d, 2), lvAt: lv ? fin(s.lvAt, Date.now()) : 0 };
  }
  function merge(a, b) {
    a = clean(a); b = clean(b); const best = { ...a.best }, last = b.lvAt > a.lvAt ? b : a; for (const id in b.best) best[id] = better(b.best[id], best[id]);
    return { done: LEVELS.filter(l => a.done.includes(l.id) || b.done.includes(l.id)).map(l => l.id), best, lv: last.lv, d: last.d, lvAt: last.lvAt };
  }
  const all = () => obj(store.get('teams', {})), is = c => typeof c === 'string' && c.length === 8, get = c => Object.hasOwn(all(), c) ? all()[c] : null;
  // Das eben benutzte Team steht vorn, damit es bei gleicher Uhrzeit nicht als ältestes wegfällt
  function put(c, s) { const { [c]: was, ...rest } = all(), T = { [c]: { mate: '', ...was, ...s, at: Date.now() }, ...rest }; store.set('teams', Object.fromEntries(Object.entries(T).sort((a, b) => b[1].at - a[1].at).slice(0, MAX))); }
  return {
    is, get, clean, merge, state: c => clean(get(c)),
    // Neues Team: beginnt mit den Levels, die schon geschafft sind
    create(c, lv, d, done, best) { put(c, clean({ done, best, lv, d, lvAt: Date.now() })); },
    absorb(c, s) { const was = JSON.stringify(clean(get(c))), now = merge(get(c), s); if (!get(c) || JSON.stringify(now) !== was) put(c, now); },
    // Level gewählt oder begonnen
    pick(c, lv, d, mate) { put(c, { ...clean(get(c)), lv, d, lvAt: Date.now(), ...(mate ? { mate } : {}) }); },
    won(c, id, r) { const s = clean(get(c)), next = LEVELS[LEVELS.indexOf(level(id)) + 1]; put(c, { ...merge(s, { done: [id], best: { [id]: r } }), lv: next?.id || id, d: r.d, lvAt: Date.now() }); },
    // Zuletzt benutztes Team. Kam noch nie jemand dazu, verfällt das Angebot nach drei Tagen
    last() { const [e] = Object.entries(all()).filter(([c, s]) => is(c) && (s.mate || Date.now() - s.at < 2592e5)).sort((a, b) => b[1].at - a[1].at); return e ? { code: e[0], ...e[1] } : null; },
    opened: id => Object.values(all()).some(s => clean(s).done.includes(id)),
  };
})();
