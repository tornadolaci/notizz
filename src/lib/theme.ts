import { writable } from 'svelte/store';

type Theme = 'light' | 'dark';
type Mode = Theme | 'system';
const system = matchMedia('(prefers-color-scheme: dark)');
let mode: Mode = 'system';
const current = writable<Theme>(system.matches ? 'dark' : 'light');
export const theme = { subscribe: current.subscribe };

function apply() {
  const resolved = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  const color = getComputedStyle(root).getPropertyValue('--app-page').trim();
  if (meta && color && meta.content !== color) meta.content = color;
  current.set(resolved);
}

export function setTheme(modePreference: Mode) {
  mode = modePreference;
  apply();
}

export function watchTheme() {
  const controller = new AbortController();
  const options = { signal: controller.signal };
  system.addEventListener('change', apply, options);
  // A suspended PWA may have missed the system change while in the background.
  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden) apply();
    },
    options
  );
  window.addEventListener('pageshow', apply, options);
  apply();
  return () => controller.abort();
}
