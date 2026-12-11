import { SEED_MATCHES, SEED_PLAYERS_DB, SEED_TOURNAMENTS } from '../data/seedData';

const STORAGE_KEY = 'gully_cricket_pro_db_v1';
const ADMIN_PASS_KEY = 'gully_cricket_pro_admin_pass_v1';
const ADMIN_SESSION_KEY = 'gully_cricket_pro_admin_unlocked_v1';

export function getAdminPassword() {
  const custom = localStorage.getItem(ADMIN_PASS_KEY);
  if (custom && custom.trim().length > 0) return custom;
  return import.meta.env.VITE_ADMIN_PASSWORD || 'gully123';
}

export function verifyAdminPassword(input) {
  return input === getAdminPassword();
}

export function setCustomAdminPassword(newPassword) {
  if (!newPassword || newPassword.trim().length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }
  localStorage.setItem(ADMIN_PASS_KEY, newPassword.trim());
}

export function isAdminSessionUnlocked() {
  return sessionStorage.getItem(ADMIN_SESSION_KEY) === 'true';
}

export function setAdminSessionUnlocked(val) {
  if (val) {
    sessionStorage.setItem(ADMIN_SESSION_KEY, 'true');
  } else {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  }
}

export function loadDatabase() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = {
        matches: SEED_MATCHES,
        playersDB: SEED_PLAYERS_DB,
        tournaments: SEED_TOURNAMENTS,
        version: 1,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw);
    return {
      matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      playersDB: Array.isArray(parsed.playersDB) ? parsed.playersDB : [],
      tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : [],
      version: parsed.version || 1,
    };
  } catch (e) {
    console.error('Failed to load DB, using seed', e);
    return {
      matches: SEED_MATCHES,
      playersDB: SEED_PLAYERS_DB,
      tournaments: SEED_TOURNAMENTS,
      version: 1,
    };
  }
}

export function saveDatabase(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

export function resetToSeedDatabase() {
  const initial = {
    matches: SEED_MATCHES,
    playersDB: SEED_PLAYERS_DB,
    tournaments: SEED_TOURNAMENTS,
    version: 1,
  };
  saveDatabase(initial);
  return initial;
}

export function clearDatabase() {
  const empty = {
    matches: [],
    playersDB: [],
    tournaments: [],
    version: 1,
  };
  saveDatabase(empty);
  return empty;
}
