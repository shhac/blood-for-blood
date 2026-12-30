// What this browser remembers between visits. A private window can refuse, so nothing here ever throws.
/// The words kept under a name, or nothing.
export function recall(name) {
  try { return localStorage.getItem(`bfb-${name}`); } catch { return null; }
}
/// The object kept under a name, or nothing if there isn't one or it isn't ours.
export function recallAll(name) {
  try { return JSON.parse(recall(name)); } catch { return null; }
}
/// Keeps words, or an object, under a name.
export function remember(name, what) {
  try { localStorage.setItem(`bfb-${name}`, typeof what === 'string' ? what : JSON.stringify(what)); } catch { /* a private window, or it's full */ }
}
