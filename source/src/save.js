// Progress lives in localStorage: last bench, syllables, the boss, which rooms you have seen,
// the walls of loose type you broke, and the prologue (the line you copied and the name you signed).
// 'dash' is the CUR syllable (kept under its old key so older saves still load).
const KEY = 'ascii-metroidvania-save-v2';
const fresh = () => ({ bench: null, dash: false, bossDead: false, visited: {}, seen: {}, broken: {}, prologue: false, name: '' });

export function loadSave() {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return fresh(); }
}
export function writeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode: play without saving */ }
}
export function clearSave() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }
