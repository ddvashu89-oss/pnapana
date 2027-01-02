import { useSyncExternalStore } from 'react';

/** Whether an account is saved in this browser. The server still checks its token on every request. */
export function hasAccount(): boolean {
  try { return Boolean(JSON.parse(localStorage.getItem('user') || 'null')?.id); } catch { return false; }
}

const subscribe = (changed: () => void) => {
  window.addEventListener('storage', changed);
  return () => window.removeEventListener('storage', changed);
};
/** null while the page is still static HTML, before the browser can be asked. */
export const useAccount = () => useSyncExternalStore<boolean | null>(subscribe, hasAccount, () => null);
