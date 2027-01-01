'use client';
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Play, Check, Sun, Sunset, CalendarDays } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { addDays, dayNumber, doneCount, formatDay, indiaDay, toDate, useDaily } from '@/lib/daily';
import Bloom from '@/components/daily/Bloom';
import Modal from '@/components/daily/Modal';
import MomentDialog, { MOODS, MomentId, momentDone, momentInfo } from '@/components/daily/Moments';
import styles from '@/components/daily/daily.module.css';

export default function PausePage() {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const tr = (en: string, hindi: string) => (hi ? hindi : en);
  const [db] = useDaily();
  const [today, setToday] = useState('');
  const [name, setName] = useState('');
  const [open, setOpen] = useState<{ id: MomentId; date: string } | null>(null);
  const [review, setReview] = useState('');
  const [month, setMonth] = useState('');
  const [hour, setHour] = useState(12);
  const [calendar, setCalendar] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const date = indiaDay();
    setToday(date);
    setHour(new Date(Date.now() + 19800000).getUTCHours());
    setMonth(date.slice(0, 7) + '-01');
    try { setName(JSON.parse(localStorage.getItem('user') || '{}').name?.split(' ')[0] || ''); } catch {}
    if (window.location.hash === '#calendar') setCalendar(true);
  }, []);
  useEffect(() => {
    const show = () => setCalendar(true);
    window.addEventListener('pnapana:calendar', show);
    return () => window.removeEventListener('pnapana:calendar', show);
  }, []);
  if (!db || !today) return <div className={styles.page} />;

  const day = db.days[today] ?? {};
  const info = momentInfo(hi);
  const greeting = hour < 5 ? tr('A quiet moment', 'दो पल सुकून के') : hour < 12 ? tr('Good morning', 'सुप्रभात') : hour < 17 ? tr('Good afternoon', 'शुभ दोपहर') : tr('Good evening', 'शुभ संध्या');
  const monday = addDays(today, -((toDate(today).getDay() + 6) % 7));
  const first = toDate(month);
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const dates = Array.from({ length: days }, (_, i) => addDays(month, i));
  const blooms = dates.filter(d => doneCount(db.days[d])).length;
  const reviewed = db.days[review] ?? {};
  const rituals: MomentId[] = ['mood', 'breath', 'note'];

  return (
    <div className={styles.page}>
      <div className={styles.intro}>
        <div><div className={styles.date}>{formatDay(today, hi)}</div><h1>{greeting}{name ? `, ${name}` : ''} {hour >= 17 || hour < 5 ? <Sunset aria-hidden="true" className={styles.sunIcon} /> : <Sun aria-hidden="true" className={styles.sunIcon} />}</h1></div>
        <div className={styles.week}>
          {Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map(d => (
            <div key={d} className={d === today ? styles.now : ''}>
              <span>{formatDay(d, hi, { weekday: 'short' })}</span>
              <b>{doneCount(db.days[d]) && d !== today ? <Bloom seed={dayNumber(d)} /> : Number(d.slice(-2))}</b>
            </div>
          ))}
        </div>
      </div>

      <section className={styles.feature} aria-labelledby="trail-title">
        <div className={styles.featureCopy}>
          <div className="over">{tr('Daily puzzle · 2 min', 'आज की पहेली · 2 मिनट')}</div>
          <h2 id="trail-title">{hi ? 'कमल की राह' : <>Lotus <em>Trail</em></>}</h2>
          <p>{tr('Find a path across every lily pad to reach the lotus.', 'हर पत्ते पर एक बार चलकर कमल तक पहुँचें।')}</p>
          <div className={styles.actions}>
            <button type="button" className={styles.primary} onClick={() => setOpen({ id: 'play', date: today })}>
              {day.solved ? <Check size={18} aria-hidden="true" /> : <Play size={16} fill="currentColor" aria-hidden="true" />}
              {day.solved ? tr('View result', 'परिणाम देखें') : (day.path?.length || 0) > 1 ? tr('Continue', 'आगे खेलें') : tr('Play now', 'खेलें')}
            </button>
            <button type="button" className={styles.link} onClick={() => { setHelp(true); setOpen({ id: 'play', date: today }); }}>{tr('How to play', 'कैसे खेलें')}</button>
          </div>
        </div>
      </section>

      <div className={styles.sectionHead}><h2>{tr('Little rituals', 'छोटे पल')}</h2><span>{rituals.filter(id => momentDone(day, id)).length} / 3 {tr('complete', 'पूरे')}</span></div>
      <div className={styles.rituals}>
        {rituals.map((id, i) => (
          <button key={id} type="button" className={styles.ritual} onClick={() => setOpen({ id, date: today })}>
            <span className={`${styles.art} ${styles[`art${i}`]}`} aria-hidden="true" />
            <small>{momentDone(day, id) ? tr('Done today', 'आज पूरा') : info[id].time}</small>
            <strong>{info[id].name}</strong>
            <span>{id === 'mood' && day.mood ? tr(MOODS[day.mood - 1][0], MOODS[day.mood - 1][1]) : info[id].line}</span>
          </button>
        ))}
      </div>

      <div className={styles.actions}><button type="button" className={styles.link} onClick={() => setCalendar(true)}><CalendarDays size={16} aria-hidden="true" />{tr('Bloom calendar', 'फूलों का कैलेंडर')}</button></div>

      {open && <MomentDialog open={open.id} date={open.date} help={help} onClose={() => { setOpen(null); setHelp(false); }} />}
      {calendar && !review && !open && (
        <Modal title={tr('Bloom calendar', 'फूलों का कैलेंडर')} closeLabel={tr('Close', 'बंद करें')} onClose={() => setCalendar(false)}>
      <p className={styles.minor}><b>{blooms} {tr(blooms === 1 ? 'bloom this month' : 'blooms this month', 'फूल इस महीने')}</b></p>
      <p className={styles.minor}>{tr('Finish any ritual or the puzzle to grow a flower for the day. Tap a date to look back.', 'हर दिन एक गतिविधि या पहेली पूरी करके फूल खिलाएँ। दिन देखने के लिए तारीख चुनें।')}</p>
      <div className={styles.month}>
        <div className={styles.monthHead}>
          <button type="button" className={styles.link} onClick={() => setMonth(addDays(month, -1).slice(0, 7) + '-01')}><ChevronLeft size={16} aria-hidden="true" />{tr('Prev', 'पिछला')}</button>
          <strong>{formatDay(month, hi, { month: 'long', year: 'numeric' })}</strong>
          <button type="button" className={styles.link} disabled={month.slice(0, 7) >= today.slice(0, 7)} style={{ visibility: month.slice(0, 7) < today.slice(0, 7) ? 'visible' : 'hidden' }} onClick={() => setMonth(addDays(month, 32).slice(0, 7) + '-01')}>{tr('Next', 'अगला')}<ChevronRight size={16} aria-hidden="true" /></button>
        </div>
        <div className={styles.calendar}>
          {Array.from({ length: 7 }, (_, i) => <small key={i}>{formatDay(addDays('2027-01-04', i), hi, { weekday: 'short' })}</small>)}
          {Array.from({ length: (first.getDay() + 6) % 7 }, (_, i) => <span key={'pad' + i} />)}
          {dates.map(d => d > today
            ? <span key={d} className={styles.off}>{Number(d.slice(-2))}</span>
            : <button key={d} type="button" className={d === today ? styles.today : ''} aria-label={formatDay(d, hi)} onClick={() => setReview(d)}>
                {doneCount(db.days[d]) ? <Bloom seed={dayNumber(d)} size={24} /> : null}<span>{Number(d.slice(-2))}</span>
              </button>)}
        </div>
      </div>

        </Modal>
      )}
      {review && (
        <Modal title={formatDay(review, hi)} closeLabel={tr('Close', 'बंद करें')} onClose={() => setReview('')}>
          {doneCount(reviewed) === 0 ? <p>{tr('A quiet day.', 'एक शांत दिन।')}</p> : <ul className={styles.rules}>
            {reviewed.solved && <li>{tr('Lotus Trail solved', 'पहेली पूरी')}</li>}
            {reviewed.mood && <li>{tr(MOODS[reviewed.mood - 1][0], MOODS[reviewed.mood - 1][1])}</li>}
            {reviewed.breath && <li>{reviewed.breath} {tr('seconds of breathing', 'सेकंड का विराम')}</li>}
            {reviewed.note && <li>{reviewed.note}</li>}
          </ul>}
          <div className={styles.actions}><button type="button" className={styles.link} onClick={() => { setOpen({ id: 'note', date: review }); setReview(''); }}>{reviewed.note ? tr('Edit entry', 'बदलें') : tr('Write for this day', 'इस दिन के लिए लिखें')}</button></div>
        </Modal>
      )}
    </div>
  );
}
