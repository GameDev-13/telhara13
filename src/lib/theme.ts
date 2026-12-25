export type AppThemeMode = 'dark' | 'light';

const THEME_STORAGE_KEY = 'joker_ludo_theme_mode_v1';
const THEME_EVENT = 'joker-ludo-theme-changed';

export function getSavedThemeMode(): AppThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    return raw === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyThemeMode(mode: AppThemeMode): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('theme-maroon-light', mode === 'light');
  document.documentElement.setAttribute('data-theme', mode);
}

export function setThemeMode(mode: AppThemeMode): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // ignore storage errors
  }
  applyThemeMode(mode);
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: mode }));
}

export function initThemeMode(): AppThemeMode {
  const mode = getSavedThemeMode();
  applyThemeMode(mode);
  return mode;
}

export function subscribeThemeMode(cb: (mode: AppThemeMode) => void): () => void {
  const handler = (ev: Event) => {
    const custom = ev as CustomEvent<AppThemeMode>;
    cb(custom.detail === 'light' ? 'light' : 'dark');
  };
  window.addEventListener(THEME_EVENT, handler);
  return () => window.removeEventListener(THEME_EVENT, handler);
}
