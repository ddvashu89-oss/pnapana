'use client';
import { useCallback, useEffect, useState } from 'react';

/* Small daily rituals and plant care notes. Everything here stays in this browser. */
export type Day = { solved?: boolean; mood?: number; breath?: number; note?: string; prompt?: number; path?: number[] };
export type CareKind = 'watered' | 'fed' | 'repot' | 'wet' | 'moist' | 'pending';
export type CareEntry = { uid: number; plantId: number; name: string; date: string; kind: CareKind };
export type ManualWeather = { date: string; high: number; low: number; rain: number };
export type Daily = { days: Record<string, Day>; careLog?: CareEntry[]; manualWeather?: ManualWeather };

const KEY = 'pnapana.daily.v1';
const EVENT = 'pnapana:daily';

export const indiaDay = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);
export const dayNumber = (d: string) => Math.round((Date.parse(d + 'T00:00:00Z') - Date.UTC(2027, 0, 1)) / 86400000);
export const toDate = (d: string) => new Date(d + 'T12:00:00');
export const addDays = (d: string, delta: number) => {
  const next = toDate(d);
  next.setDate(next.getDate() + delta);
  return [next.getFullYear(), String(next.getMonth() + 1).padStart(2, '0'), String(next.getDate()).padStart(2, '0')].join('-');
};
export const formatDay = (d: string, hi: boolean, options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }) =>
  toDate(d).toLocaleDateString(hi ? 'hi-IN' : 'en-IN', options);
export const doneCount = (d?: Day) => (d ? [d.solved, d.mood, d.breath, d.note].filter(Boolean).length : 0);
export function streakOf(db: Daily, today: string) {
  let d = doneCount(db.days[today]) ? today : addDays(today, -1), n = 0;
  while (doneCount(db.days[d])) { n++; d = addDays(d, -1); }
  return n;
}

function read(): Daily {
  try {
    const db = JSON.parse(localStorage.getItem(KEY) || 'null');
    return db && db.days ? db : { days: {} };
  } catch { return { days: {} }; }
}

/** `db` is null until the browser store has been read. */
export function useDaily() {
  const [db, setDb] = useState<Daily | null>(null);
  useEffect(() => {
    const sync = () => setDb(read());
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  const update = useCallback((change: (draft: Daily) => void) => {
    const draft = read();
    change(draft);
    try { localStorage.setItem(KEY, JSON.stringify(draft)); } catch { setDb(draft); return; }
    window.dispatchEvent(new Event(EVENT));
  }, []);
  return [db, update] as const;
}
