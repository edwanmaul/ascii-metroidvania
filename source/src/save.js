// Keep the published save untouched. v2 belongs to a different story branch.
const KEY = 'ascii-metroidvania-save-v3';
const LEGACY = 'ascii-metroidvania-save-v1';

export const freshSave = () => ({
  copy: null, freed: false, doctrine: false, bench: null, dash: false, bossDead: false,
  erratumDefeated: false, sightings: {},
  visited: {}, seen: {}, broken: {}, notes: {},
});

export function loadSave() {
  for (const key of [KEY, LEGACY]) {
    try {
      const data = JSON.parse(localStorage.getItem(key));
      if (!data || typeof data !== 'object' || Array.isArray(data)) continue;
      const save = { ...freshSave(), ...data };
      for (const field of ['visited','seen','broken','notes','sightings']) {
        if (!save[field] || typeof save[field] !== 'object') save[field] = {};
      }
      return save;
    } catch { /* Fall back to the original if the newer record is unreadable. */ }
  }
  return freshSave();
}

export function writeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    return true;
  } catch { return false; }
}
