// Settings and progress saved in localStorage. Storage can be blocked (private mode), so every access is guarded.
const SKEY = 'simmer.settings';
const PKEY = 'simmer.progress';

function read(key, fallback) {
  try { return Object.assign({}, fallback, JSON.parse(localStorage.getItem(key) || '{}')); }
  catch (e) { return Object.assign({}, fallback); }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
}

// Reduced shake/flash starts on if the OS asks for reduced motion and nothing is saved yet.
const prefersReduced = (() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } })();
export const settings = read(SKEY, { muted: false, reduced: prefersReduced });
export const progress = read(PKEY, { day: 1, calmDays: 0 });
export const saveSettings = () => write(SKEY, settings);
export const saveProgress = () => write(PKEY, progress);
