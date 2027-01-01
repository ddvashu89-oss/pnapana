'use client';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { authFetch, getApiUrl } from '@/lib/api';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { HI } from './hi';
import { ActionError, applyAction, plus, sampleFeed, sampleGarden, ymd, type Community, type Garden, type Payload, type Result } from './logic';

const SAMPLE = 'pnapana-sample-garden-1';
const PREFS = 'pnapana-grove-v1';
const UNDO_MS = 7500;
// Shown at once; the server answer then replaces it.
const INSTANT = ['fav', 'like', 'vote', 'bookmark', 'join', 'who'];
const COMMUNITY = ['post', 'post_remove', 'reply', 'reply_remove', 'vote', 'bookmark', 'join'];

export type GroveMode = 'on' | 'minimal' | 'off';
export type Prefs = { mode: GroveMode; height: number; docked: boolean; moved: boolean; visits: number; seen: string; dots: boolean; auto: boolean };
const DEFAULT_PREFS: Prefs = { mode: 'on', height: 1, docked: false, moved: false, visits: 0, seen: '', dots: true, auto: true };
type Toast = { text: string; undo?: () => void } | null;
type T = (text: string, vars?: Record<string, string | number>) => string;

type Value = {
  ready: boolean; account: boolean; failed: string; S: Garden; C: Community | null; prefs: Prefs; temporary: boolean;
  act: (action: string, data?: Payload) => Promise<Result | null>;
  /** Runs an action, closes the dialogs and shows the message with Undo when it can be undone. */
  done: (action: string, data: Payload, message: string) => Promise<Result | null>;
  /** Removes something now, but only tells the server once Undo is no longer offered. */
  removeLater: (action: string, data: Payload, message: string) => void;
  reload: () => void; loadCommunity: () => void; setPrefs: (p: Partial<Prefs>) => void;
  stack: string[]; open: (dialog: string) => void; replace: (dialog: string) => void; back: () => void; close: () => void;
  notice: string; say: (text: string) => void; toast: Toast; note: (text: string, undo?: () => void) => void;
  grove: string | null; setGrove: (tab: string | null) => void;
  t: T; hi: boolean; go: (path: string) => void; busy: boolean;
};
const Ctx = createContext<Value | null>(null);
export function useGarden() {
  const value = useContext(Ctx);
  if (!value) throw new Error('useGarden needs GardenProvider');
  return value;
}

/** Uploaded photos are served by the API host, which is another port during development. */
export function photoUrl(src: string) {
  if (!src.includes('/uploads/') || !src.startsWith('/')) return src;
  const api = getApiUrl('');
  return api.startsWith('http') ? new URL(src, api).toString() : src;
}

export function GardenProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { language } = useLanguage();
  const hi = language === 'hi';
  const [S, setS] = useState<Garden | null>(null);
  const [C, setC] = useState<Community | null>(null);
  const [account, setAccount] = useState(false);
  const [failed, setFailed] = useState('');
  const [temporary, setTemporary] = useState(false);
  const [prefs, savePrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [stack, setStack] = useState<string[]>([]);
  const [notice, say] = useState('');
  const [toast, setToast] = useState<Toast>(null);
  const [grove, setGrove] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const live = useRef({ S, C, account });
  useLayoutEffect(() => { live.current = { S, C, account }; }, [S, C, account]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const later = useRef<{ action: string; data: Payload } | null>(null);
  const owner = useRef('');
  const requests = useRef(0);

  const t = useCallback<T>((text, vars) => {
    const line = (hi && HI[text]) || text;
    return vars ? line.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')) : line;
  }, [hi]);

  const store = useCallback((garden: Garden, feed: Community | null) => {
    setS(garden);
    if (feed) setC(feed);
    live.current = { ...live.current, S: garden, C: feed ?? live.current.C };
    if (live.current.account) return;
    try { localStorage.setItem(SAMPLE, JSON.stringify({ S: garden, C: feed ?? live.current.C })); setTemporary(false); } catch { setTemporary(true); }
  }, []);

  const load = useCallback(async () => {
    const request = ++requests.current;
    setFailed('');
    try {
      const res = await authFetch('garden.php');
      const data = await res.json();
      if (request !== requests.current) return;
      if (data.status !== 'success') throw new Error(data.message);
      setS(data.state);
    } catch (e) {
      if (request === requests.current) setFailed(e instanceof Error && e.message ? e.message : 'Something went wrong. Please try again.');
    }
  }, []);
  const loadCommunity = useCallback(async () => {
    if (!live.current.account) return;
    try {
      const data = await (await authFetch('garden.php?view=community')).json();
      if (data.status === 'success') setC(data.community); else setFailed(data.message);
    } catch { setFailed('Something went wrong. Please try again.'); }
  }, []);

  // Sign-in and sign-out happen on other pages, so this is checked on every page change.
  useEffect(() => {
    const raw = localStorage.getItem('user');
    let id = '';
    try { id = raw ? String(JSON.parse(raw).id) : ''; } catch { /* treated as signed out */ }
    setStack([]);
    if (id === owner.current && live.current.S) { if (id && !later.current) void load(); return; }
    owner.current = id;
    setAccount(Boolean(id));
    live.current = { S: null, C: null, account: Boolean(id) };
    setS(null); setC(null);
    if (id) { void load(); return; }
    let saved: { S: Garden; C: Community } | null = null;
    try { saved = JSON.parse(localStorage.getItem(SAMPLE) || 'null'); } catch { /* start again with a fresh sample */ }
    // The sample is dated, so one left for a few days is rebuilt instead of showing everything overdue.
    const fresh = saved?.S?.plants && saved.C?.posts && saved.S.today >= plus(ymd(), -3) ? saved : { S: sampleGarden(), C: sampleFeed() };
    setS({ ...fresh.S, today: ymd() }); setC(fresh.C);
  }, [pathname, load]);

  useEffect(() => {
    try { savePrefs(p => ({ ...p, ...JSON.parse(localStorage.getItem(PREFS) || '{}') })); } catch { /* defaults */ }
    const refresh = () => { if (live.current.account) void load(); };
    window.addEventListener('pnapana:plants-changed', refresh);
    const wake = () => {
      if (document.hidden || !live.current.S || live.current.S.today === ymd()) return;
      if (live.current.account) void load(); else setS({ ...live.current.S, today: ymd() });
    };
    document.addEventListener('visibilitychange', wake);
    const clock = setInterval(wake, 60000);
    return () => { window.removeEventListener('pnapana:plants-changed', refresh); document.removeEventListener('visibilitychange', wake); clearInterval(clock); };
  }, [load]);

  const setPrefs = useCallback((change: Partial<Prefs>) => savePrefs(p => {
    const next = { ...p, ...change };
    try { localStorage.setItem(PREFS, JSON.stringify(next)); } catch { /* kept for this visit */ }
    return next;
  }), []);

  const note = useCallback((text: string, undo?: () => void) => {
    clearTimeout(timer.current);
    setToast({ text, undo });
    timer.current = setTimeout(() => setToast(null), undo ? UNDO_MS : 3400);
  }, []);
  const close = useCallback(() => { setStack([]); say(''); }, []);

  const send = useCallback(async (action: string, data: Payload, keepalive = false) => {
    const res = await authFetch('garden.php', { method: 'POST', body: JSON.stringify({ action, ...data }), keepalive });
    return res.json();
  }, []);
  /** Sends a removal that was waiting for Undo. It finishes even if the page closes. */
  const flush = useCallback(async () => {
    const waiting = later.current;
    later.current = null;
    if (!waiting) return;
    for (let attempt = 0; attempt < 2; attempt++) {
      try { if ((await send(waiting.action, waiting.data, true)).status === 'success') return; } catch { /* try once more */ }
      await new Promise(next => setTimeout(next, 800));
    }
    await load();
    note('That could not be removed. Please try again.');
  }, [send, load, note]);
  useEffect(() => {
    const leave = () => void flush();
    window.addEventListener('pagehide', leave);
    return () => window.removeEventListener('pagehide', leave);
  }, [flush]);

  const act = useCallback(async (action: string, data: Payload = {}): Promise<Result | null> => {
    const { S: garden, C: feed, account: signedIn } = live.current;
    if (!garden) return null;
    const problem = (message: string) => { say(message); if (document.querySelector('#popup[open]')) return null; setToast({ text: message }); clearTimeout(timer.current); timer.current = setTimeout(() => setToast(null), 4500); return null; };
    say('');
    if (!signedIn) {
      try {
        const next = applyAction(garden, feed ?? sampleFeed(), action, data);
        store(next.S, next.C);
        return next.result;
      } catch (e) { return problem(e instanceof ActionError ? e.message : 'Something went wrong. Please try again.'); }
    }
    if (later.current) { setToast(null); await flush(); }
    const instant = INSTANT.includes(action);
    if (instant) try { const next = applyAction(garden, feed ?? { posts: [], joined: [], saved: [] }, action, data); setS(next.S); if (feed) setC(next.C); } catch { /* the server decides */ }
    const request = ++requests.current;
    if (!instant) setBusy(true);
    try {
      const answer = await send(action, data);
      if (answer.status !== 'success') throw new ActionError(answer.message);
      if (request === requests.current) {
        if (answer.state) {
          const old = new Map(garden.plants.map(p => [p.id, p.photo]));
          answer.state.plants.forEach((p: Garden['plants'][number]) => { if (p.photo === '=') p.photo = old.get(p.id) ?? ''; });
          setS(answer.state);
          window.dispatchEvent(new Event('pnapana:rewards'));
        }
        if (answer.community) setC(answer.community);
      }
      return answer.result;
    } catch (e) {
      if (instant) { setS(garden); setC(feed); }
      return problem(e instanceof ActionError && e.message ? e.message : 'Something went wrong. Please try again.');
    } finally { if (!instant) setBusy(false); }
  }, [flush, send, store]);

  const done = useCallback(async (action: string, data: Payload, message: string) => {
    const before = { S: live.current.S!, C: live.current.C };
    const result = await act(action, data);
    if (!result) return null;
    close();
    const undoable = live.current.account ? Boolean(result.undo) : !COMMUNITY.includes(action) && !['settings', 'who', 'plan', 'space_save', 'space_remove', 'league'].includes(action);
    note(message, undoable ? () => {
      setToast(null);
      if (live.current.account) void act('undo', { token: result.undo }).then(r => r && note('Last change undone'));
      else { store(before.S, before.C); note('Last change undone'); }
    } : undefined);
    return result;
  }, [act, close, note, store]);

  const removeLater = useCallback((action: string, data: Payload, message: string) => {
    const { S: garden, C: feed, account: signedIn } = live.current;
    if (!garden) return;
    void flush();
    const next = applyAction(garden, feed ?? { posts: [], joined: [], saved: [] }, action, data);
    store(next.S, feed ? next.C : null);
    close();
    if (signedIn) {
      const waiting = { action, data };
      later.current = waiting;
      setTimeout(() => { if (later.current === waiting) void flush(); }, UNDO_MS);
    }
    note(message, () => { later.current = null; store(garden, feed); note('Last change undone'); });
  }, [close, flush, note, store]);

  const open = useCallback((dialog: string) => { say(''); setStack(list => (list.at(-1) === dialog ? list : [...list, dialog])); }, []);
  const replace = useCallback((dialog: string) => { say(''); setStack(list => [...list.slice(0, -1), dialog]); }, []);
  const back = useCallback(() => { say(''); setStack(list => list.slice(0, -1)); }, []);
  const go = useCallback((path: string) => { close(); setGrove(null); router.push(path); }, [close, router]);

  // Until the garden has loaded, pages see an empty one and no dialog can open.
  const value = useMemo<Value>(() => ({
    ready: Boolean(S), S: S ?? EMPTY, stack: S ? stack : [], grove: S ? grove : null,
    account, failed, C, prefs, temporary, act, done, removeLater, reload: load, loadCommunity, setPrefs, open, replace, back, close, notice, say, toast, note, setGrove, t, hi, go, busy,
  }), [S, account, failed, C, prefs, temporary, act, done, removeLater, load, loadCommunity, setPrefs, stack, open, replace, back, close, notice, toast, note, grove, t, hi, go, busy]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Fixed values, so the page built ahead of time matches the first paint in the browser.
const EMPTY: Garden = { today: '2027-01-01', plants: [], spaces: [], family: [{ id: '0', name: '' }], who: '0', time: '08:30', remind: true, trip: null, journal: [], favorites: [], points: 0, streak: 0, lastDay: '', rewards: [], posted: false, grove: { stamps: [], unlocked: ['day'], theme: 'day', scores: {}, league: true } };
