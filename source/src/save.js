// Progress lives in localStorage: last bench, abilities, the boss, and which rooms you have seen.
const KEY = 'ascii-metroidvania-save-v1';
const fresh = () => ({ copy: null, freed: false, bench: null, dash: false, bossDead: false, visited: {}, seen: {} });

export function loadSave() {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return fresh(); }
}
export function writeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play without saving */ }
}
export function clearSave() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
