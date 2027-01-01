'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Share2 } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { Day, dayNumber, formatDay, indiaDay, streakOf, useDaily } from '@/lib/daily';
import Modal from './Modal';
import Bloom from './Bloom';
import LotusTrail from './LotusTrail';
import Breathe from './Breathe';
import styles from './daily.module.css';

export type MomentId = 'play' | 'breath' | 'mood' | 'note';

export const momentInfo = (hi: boolean) => ({
  play: { name: hi ? 'कमल की राह' : 'Lotus Trail', time: hi ? '2 मिनट पहेली' : '2 min puzzle', line: '' },
  breath: { name: hi ? 'गहरी साँस' : 'Just breathe', time: hi ? '1 मिनट' : '1 min', line: hi ? 'थोड़ा ठहरें।' : 'Take a gentle pause.' },
  mood: { name: hi ? 'मन का हाल' : 'Mood check-in', time: hi ? '30 सेकंड' : '30 sec', line: hi ? 'आज कैसा लग रहा है?' : 'How are you feeling?' },
  note: { name: hi ? 'अच्छी याद' : 'One good thing', time: hi ? '2 मिनट' : '2 min', line: hi ? 'एक पल संजो लें।' : 'Keep a little memory.' },
});
export const momentDone = (day: Day | undefined, id: MomentId) => !!(id === 'play' ? day?.solved : day?.[id]);

export const MOODS: [string, string, string][] = [['Low', 'उदास', '#c7cfe4'], ['Uneasy', 'बेचैन', '#e3c6da'], ['Okay', 'ठीक', '#edd59e'], ['Calm', 'शांत', '#bed8c2'], ['Happy', 'खुश', '#ffd26e']];
const MOUTHS = ['M13 29Q20 21 27 29', 'M14 28L26 25', 'M14 27H26', 'M14 25Q20 30 26 25', 'M12 24Q20 35 28 24'];
export function Face({ mood, size = 44 }: { mood: number; size?: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <circle cx="20" cy="20" r="19" fill={MOODS[mood - 1][2]} />
      <path d="M13 16h1M26 16h1" stroke="#33473a" strokeWidth="3" strokeLinecap="round" />
      <path d={MOUTHS[mood - 1]} fill="none" stroke="#33473a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const MOOD_TIPS: [string, string][] = [
  ['Try one small kindness for yourself. What would make the next five minutes easier?', 'अपने लिए एक छोटी सी अच्छी चीज़ करें। अगले पाँच मिनट कैसे आसान होंगे?'],
  ['Find three familiar things around you. Let your attention settle on one.', 'आसपास तीन जानी-पहचानी चीज़ें ढूँढ़ें। किसी एक को पल भर देखें।'],
  ['Take a sip of water and give yourself a moment before the next task.', 'थोड़ा पानी पिएँ। अगले काम से पहले एक पल अपने लिए रखें।'],
  ['What helped you feel calm today? Hold on to that for a breath.', 'आज किस चीज़ से सुकून मिला? उसे एक पल याद करें।'],
  ['Who would you like to share a little of this feeling with?', 'अपनी खुशी किसके साथ बाँटना चाहेंगे?'],
];
export const PROMPTS: [string, string][] = [
  ['What made you smile today?', 'आज किस बात पर मुस्कुराए?'], ['What sound would you like to remember?', 'आज की कौन सी आवाज़ याद रखना चाहेंगे?'],
  ['What went a little easier than expected?', 'आज क्या उम्मीद से आसान रहा?'], ['Who made today gentler?', 'किसने आज का दिन आसान बनाया?'],
  ['What did you notice on your way home?', 'घर के रास्ते में क्या अच्छा लगा?'], ['What is one small thing you did for yourself?', 'आज अपने लिए क्या किया?'],
  ['What did you see outside your window?', 'खिड़की के बाहर क्या देखा?'], ['Which moment would you replay?', 'आज का कौन सा पल दोबारा जीना चाहेंगे?'],
  ['What felt like home today?', 'आज कहाँ घर जैसा लगा?'], ['What are you quietly proud of?', 'आज खुद पर कब गर्व हुआ?'],
];

/** Dialogs for the four small daily activities. Render with the one to open. */
export default function MomentDialog({ open, date = indiaDay(), help, onClose }: { open: MomentId; date?: string; help?: boolean; onClose: () => void }) {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const tr = (en: string, hindi: string) => (hi ? hindi : en);
  const [db, update] = useDaily();
  const [finished, setFinished] = useState('');
  const [memo, setMemo] = useState<string | null>(null);
  const [promptIndex, setPromptIndex] = useState<number | null>(null);
  const [shared, setShared] = useState('');
  if (!db) return null;
  const day = db.days[date] ?? {};
  const names = momentInfo(hi);
  const save = (change: Partial<Day>) => update(d => { d.days[date] = { ...d.days[date], ...change }; });
  const prompt = promptIndex ?? day.prompt ?? Math.abs(dayNumber(date)) % PROMPTS.length;
  const close = { closeLabel: tr('Close', 'बंद करें'), onClose };

  if (finished) return (
    <Modal title={tr('A new bloom', 'नया फूल')} {...close}>
      <div className={styles.celebrate}><Bloom seed={dayNumber(date)} size={96} /><p>{finished}</p></div>
      <div className={styles.actions}>
        <Link href="/pause#calendar" className={styles.primary} onClick={() => { onClose(); window.dispatchEvent(new Event('pnapana:calendar')); }}>{tr('Bloom calendar', 'फूलों का कैलेंडर')}</Link>
        {open === 'play' && <button type="button" className={styles.link} onClick={async () => {
          const text = `Pnapana · ${names.play.name} · ${formatDay(date, hi)}\n${streakOf(db, indiaDay())} ${tr('day streak', 'दिन लगातार')} 🪷`;
          try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setShared(tr('Copied', 'कॉपी हुआ')); } } catch { setShared(text); }
        }}><Share2 size={16} aria-hidden="true" />{shared || tr('Share', 'शेयर')}</button>}
        <button type="button" className={styles.link} onClick={onClose}>{tr('Done', 'हो गया')}</button>
      </div>
    </Modal>
  );

  if (open === 'play') return (
    <Modal title={names.play.name} {...close}>
      {day.solved ? <>
        <div className={styles.celebrate}><Bloom seed={dayNumber(date)} size={96} /><p>{tr('Today’s trail is complete. Come back tomorrow for a new one.', 'आज की पहेली पूरी हुई। कल फिर एक नई राह मिलेगी।')}</p></div>
        <button type="button" className={styles.link} onClick={() => save({ solved: false, path: undefined })}>{tr('Play again', 'फिर खेलें')}</button>
      </> : <LotusTrail help={help} date={date} saved={day.path} hi={hi} onPath={path => save({ path })}
        onSolved={path => { save({ path, solved: true }); setFinished(tr('Lotus Trail complete. Today’s flower is in your bloom calendar.', 'पहेली पूरी हुई। आज का फूल आपके कैलेंडर में है।')); }} />}
    </Modal>
  );

  if (open === 'breath') return (
    <Modal title={names.breath.name} {...close}>
      <Breathe hi={hi} onDone={seconds => { save({ breath: (day.breath || 0) + seconds }); setFinished(tr(`You took ${seconds} seconds for yourself.`, `आपने अपने लिए ${seconds} सेकंड निकाले।`)); }} />
    </Modal>
  );

  if (open === 'mood') return (
    <Modal title={names.mood.name} {...close}>
      <p className={styles.minor}>{tr('How do you feel right now?', 'इस वक्त कैसा महसूस हो रहा है?')}</p>
      <div className={styles.faces}>
        {MOODS.map(([en, hindi], i) => <button key={en} type="button" aria-pressed={day.mood === i + 1} onClick={() => { save({ mood: i + 1 }); setFinished(tr(...MOOD_TIPS[i])); }}><Face mood={i + 1} />{tr(en, hindi)}</button>)}
      </div>
      <p className={styles.minor}>{tr('Tap to save. You can change it any time today.', 'चुनते ही सेव होगा। आज कभी भी बदल सकते हैं।')}</p>
    </Modal>
  );

  return (
    <Modal title={names.note.name} {...close}>
      <p className={styles.minor}>{formatDay(date, hi)}</p>
      <form onSubmit={e => {
        e.preventDefault();
        const note = (memo ?? day.note ?? '').trim();
        if (!note) return;
        save({ note, prompt });
        if (date === indiaDay()) setFinished(tr('Your line is tucked away in your journal.', 'आपकी याद डायरी में सेव हो गई।')); else onClose();
      }}>
        <label htmlFor="memo" className={styles.label}>{tr(...PROMPTS[prompt])}</label>
        <textarea id="memo" className={styles.textarea} required maxLength={800} value={memo ?? day.note ?? ''} onChange={e => setMemo(e.target.value)} placeholder={tr('A line for yourself…', 'अपने लिए कुछ लिखें…')} />
        <div className={styles.actions}>
          <button type="submit" className={styles.primary}>{tr('Save entry', 'सेव करें')}</button>
          <button type="button" className={styles.link} onClick={() => setPromptIndex((prompt + 1) % PROMPTS.length)}>{tr('Another prompt', 'दूसरा सवाल')}</button>
          {day.note && <button type="button" className={styles.danger} onClick={() => { if (confirm(tr('Delete this entry?', 'यह याद हटाएँ?'))) { save({ note: undefined }); onClose(); } }}>{tr('Delete entry', 'हटाएँ')}</button>}
        </div>
      </form>
    </Modal>
  );
}
