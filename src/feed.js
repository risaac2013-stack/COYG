// Petit bus d'événements pour le fil d'activité en direct.
const listeners = new Set()

export function emit(text, color) {
  const item = { id: Math.random().toString(36).slice(2), text, color, at: Date.now() }
  listeners.forEach((fn) => fn(item))
}

export function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
