'use client';

import { useState } from 'react';
import { Leaf, Sparkles } from 'lucide-react';
import { LEAF_FACTS } from '@/lib/leafFacts';
import styles from './DailyLeaf.module.css';

type Opened = { day: string; fact: number };

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

/** Cards live in this browser only, one list per account. */
function read(key: string): Opened[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(value)
      ? value.filter((o) => typeof o?.day === 'string' && Number.isInteger(o?.fact) && LEAF_FACTS[o.fact])
      : [];
  } catch {
    return [];
  }
}

/** Mounted only after sign-in has been read, so it never renders on the server. */
export default function DailyLeaf({ userId, hi }: { userId: number; hi: boolean }) {
  const storageKey = `pnapana.leaves.${userId}`;
  const [opened, setOpened] = useState<Opened[]>(() => read(storageKey));
  const now = new Date();
  const today = opened.find((o) => o.day === dayKey(now));
  const copy = (english: string, hindi: string) => (hi ? hindi : english);

  const reveal = () => {
    if (today) return;
    const seen = new Set(opened.map((o) => o.fact));
    const fresh = LEAF_FACTS.map((_, i) => i).filter((i) => !seen.has(i));
    const pool = fresh.length ? fresh : LEAF_FACTS.map((_, i) => i);
    const fact = pool[Math.floor(Math.random() * pool.length)];
    const next = [...opened, { day: dayKey(new Date()), fact }].slice(-400);
    setOpened(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      /* Private browsing: the card still opens, it is just not remembered. */
    }
  };

  const days = new Set(opened.map((o) => o.day));
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
    return { key: dayKey(date), label: date.toLocaleDateString(hi ? 'hi-IN' : 'en-IN', { weekday: 'narrow' }) };
  });
  const collected = new Set(opened.map((o) => o.fact)).size;

  return (
    <section className={styles.daily} aria-labelledby="daily-leaf-title">
      <button type="button" className={styles.card} data-open={!!today} onClick={reveal} aria-disabled={!!today}>
        <span className={styles.inner}>
          <span className={styles.front} aria-hidden={!!today}>
            <Leaf size={34} />
            <strong>{copy('Today’s secret leaf', 'आज की रहस्य पत्ती')}</strong>
            <span>{copy('Tap to turn it over', 'पलटने के लिए छुएँ')}</span>
          </span>
          <span className={styles.back} aria-hidden={!today}>
            <Sparkles size={20} />
            <span aria-live="polite">{today ? LEAF_FACTS[today.fact][hi ? 1 : 0] : ''}</span>
          </span>
        </span>
      </button>

      <div className={styles.progress}>
        <h2 id="daily-leaf-title">{copy('Your leaf collection', 'आपका पत्ती संग्रह')}</h2>
        <p>
          <b>{collected}</b> / {LEAF_FACTS.length}{' '}
          {today
            ? copy('collected. A new leaf grows tomorrow.', 'जमा हुईं। कल नई पत्ती उगेगी।')
            : copy('collected. A new one is ready.', 'जमा हुईं। नई पत्ती तैयार है।')}
        </p>
        <ol className={styles.week} aria-label={copy('Leaves opened in the last seven days', 'पिछले सात दिनों में खोली गई पत्तियाँ')}>
          {week.map((day, i) => (
            <li key={day.key} data-done={days.has(day.key)} data-today={i === 6}>
              <span><Leaf size={13} aria-hidden="true" /></span>
              <small>{day.label}</small>
              <em>{days.has(day.key) ? copy('opened', 'खोली') : copy('not opened', 'नहीं खोली')}</em>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
