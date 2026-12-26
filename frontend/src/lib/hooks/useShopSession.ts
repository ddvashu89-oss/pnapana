'use client';
import { useSyncExternalStore } from 'react';

function subscribe(notify: () => void) {
  window.addEventListener('storage', notify);
  return () => window.removeEventListener('storage', notify);
}

function readSession() {
  try {
    return Boolean(JSON.parse(localStorage.getItem('user') || 'null')?.token);
  } catch {
    return false;
  }
}

// Navigation is only a display preference. All private API calls validate the session.
export function useShopSession() {
  return useSyncExternalStore(subscribe, readSession, () => false);
}
