'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { formatDay, indiaDay, useDaily } from '@/lib/daily';
import MomentDialog, { Face, MomentId, MOODS, PROMPTS } from './Moments';
import styles from './daily.module.css';

/** Mood check-ins and "one good thing" notes saved in this browser. */
export default function Reflections({ guest = false }: { guest?: boolean }) {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const tr = (en: string, hindi: string) => (hi ? hindi : en);
  const [db] = useDaily();
  const [open, setOpen] = useState<{ id: MomentId; date: string } | null>(null);
  if (!db) return null;
  const dates = Object.keys(db.days).filter(d => db.days[d].note || db.days[d].mood).sort().reverse();

  return (
    <section className={`${styles.page} ${styles.journal}`} aria-labelledby="days-title">
      <div className="over">{tr('Personal reflections', 'आपकी बातें')}</div>
      <h1 id="days-title">{tr('Journal', 'डायरी')}</h1>
      <p className={styles.minor}>{tr('Saved in this browser.', 'इसी ब्राउज़र में सेव।')}</p>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => setOpen({ id: 'note', date: indiaDay() })}><Pencil size={17} aria-hidden="true" />{tr('Write today', 'आज लिखें')}</button>
        <button type="button" className={styles.link} onClick={() => setOpen({ id: 'mood', date: indiaDay() })}>{tr('Mood check-in', 'मन का हाल')}</button>
        <Link href={guest ? '/login' : '/my-plants'} className={styles.link}>{tr('Plant photo', 'पौधे की फ़ोटो')}</Link>
      </div>
      {!dates.length && <div className={styles.empty}><span className={`${styles.art} ${styles.art2}`} aria-hidden="true" /><h2>{tr('Start with one good thing.', 'एक अच्छी याद से शुरू करें।')}</h2></div>}
      {dates.map(d => {
        const entry = db.days[d];
        return (
          <article key={d} className={styles.entry}>
            <div className={styles.entryDate}><span>{formatDay(d, hi)}</span>{entry.mood && <span><Face mood={entry.mood} size={24} />{tr(MOODS[entry.mood - 1][0], MOODS[entry.mood - 1][1])}</span>}</div>
            {entry.note && <>
              <h3>{tr(...PROMPTS[(entry.prompt ?? 0) % PROMPTS.length])}</h3>
              <p>{entry.note}</p>
              <button type="button" className={styles.link} onClick={() => setOpen({ id: 'note', date: d })}>{tr('Edit entry', 'बदलें')}</button>
            </>}
          </article>
        );
      })}
      {guest && <p className={styles.minor}><Link href="/login" className={styles.link}>{tr('Sign in', 'साइन इन')}</Link> {tr('to keep growth photos and care history for your plants.', 'करें और पौधों की फ़ोटो व देखभाल का रिकॉर्ड रखें।')}</p>}
      {open && <MomentDialog open={open.id} date={open.date} onClose={() => setOpen(null)} />}
    </section>
  );
}
