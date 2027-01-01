'use client';
import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { CalendarDays, ChevronDown, MapPin, Plus } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { getServerWeatherSnapshot, getWeatherSnapshot, initializeWeather, subscribeWeather } from '@/lib/weatherStore';
import { formatDay, indiaDay, useDaily } from '@/lib/daily';
import { SPECIES, Sky } from '@/lib/plantCare';
import WeatherCard from '@/components/WeatherCard';
import Modal from './Modal';
import MomentDialog, { MomentId, momentDone, momentInfo } from './Moments';
import styles from './daily.module.css';

type Fallback = { temp: number; high: number; low: number; rain: number };
let hisar: Promise<Fallback | null> | undefined;
/** Fixed public coordinates, so nothing about the visitor is sent. */
const hisarForecast = () => (hisar ??= fetch('https://api.open-meteo.com/v1/forecast?latitude=29.15&longitude=75.72&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=1&timezone=Asia%2FKolkata')
  .then(r => (r.ok ? r.json() : Promise.reject()))
  .then(d => ({ temp: d.current.temperature_2m, high: d.daily.temperature_2m_max[0], low: d.daily.temperature_2m_min[0], rain: d.daily.precipitation_probability_max[0] ?? 0 }))
  .catch(() => null));

/** Today's conditions: what the person typed in wins over the forecast. */
export function useSky() {
  const state = useSyncExternalStore(subscribeWeather, getWeatherSnapshot, getServerWeatherSnapshot);
  const [db] = useDaily();
  useEffect(() => { initializeWeather(); }, []);
  const manual = db?.manualWeather?.date === indiaDay() ? db.manualWeather : null;
  const chosen = state.selectedLocation?.city;
  const [fallback, setFallback] = useState<Fallback | null>(null);
  useEffect(() => { if (!chosen) hisarForecast().then(setFallback); }, [chosen]);
  const forecast = state.weather?.dailyForecast?.[0];
  const live = forecast && forecast.max_c != null && forecast.min_c != null ? { high: forecast.max_c, low: forecast.min_c, rain: forecast.rain_probability ?? 0 } : null;
  const sky: Sky = manual ? { high: manual.high, low: manual.low, rain: manual.rain, manual: true }
    : chosen ? live : fallback && { high: fallback.high, low: fallback.low, rain: fallback.rain };
  return { sky, city: chosen || 'Hisar', temp: manual ? null : chosen ? state.weather?.temp : fallback?.temp };
}

export function DayLine({ name }: { name?: string }) {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const tr = (en: string, hindi: string) => (hi ? hindi : en);
  const { sky, city, temp } = useSky();
  const [, update] = useDaily();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState('');
  useEffect(() => setDate(indiaDay()), []);
  const fields = [['high', tr('High °C', 'अधिकतम °C'), -40, 60], ['low', tr('Low °C', 'न्यूनतम °C'), -45, 60], ['rain', tr('Chance of rain (%)', 'बारिश की संभावना (%)'), 0, 100]] as const;

  return (
    <div className={styles.dayline}>
      <div>{date && formatDay(date, hi)}{name ? ` · ${name}` : ''}</div>
      <div className={styles.sky}>
        <button type="button" onClick={() => setOpen(true)}><MapPin size={17} aria-hidden="true" />{city}{temp != null ? ` · ${Math.round(temp)}°C` : ''}<ChevronDown size={15} aria-hidden="true" /></button>
        {sky && <span>{tr('High', 'अधिकतम')} {Math.round(sky.high)}° · {tr('Rain', 'बारिश')} {sky.rain}%{sky.manual ? ` · ${tr('entered by you', 'आपने बताया')}` : ''}</span>}
      </div>
      {open && (
        <Modal title={tr('Local weather', 'स्थानीय मौसम')} closeLabel={tr('Close', 'बंद करें')} onClose={() => setOpen(false)}>
          <WeatherCard />
          <details className={styles.manual}>
            <summary>{tr('Enter today’s weather yourself', 'आज का मौसम खुद भरें')}</summary>
            <form onSubmit={e => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const high = Number(data.get('high')), low = Number(data.get('low')), rain = Number(data.get('rain'));
              if (low > high) return;
              update(d => { d.manualWeather = { date: indiaDay(), high, low, rain }; });
              setOpen(false);
            }}>
              {fields.map(([key, label, min, max]) => <label key={key}>{label}<input name={key} type="number" required step="1" min={min} max={max} defaultValue={sky ? Math.round(sky[key]) : ''} /></label>)}
              <button type="submit" className={styles.primary}>{tr('Use for today', 'आज के लिए सेव करें')}</button>
              {sky?.manual && <button type="button" className={styles.link} onClick={() => update(d => { delete d.manualWeather; })}>{tr('Use the forecast again', 'पूर्वानुमान इस्तेमाल करें')}</button>}
            </form>
          </details>
        </Modal>
      )}
    </div>
  );
}

export function CareHero({ title, line, children }: { title: ReactNode; line: string; children: ReactNode }) {
  return (
    <section className={styles.careHero}>
      <div className={styles.copy}>
        <h1>{title}</h1>
        <p>{line}</p>
        <div className={styles.actions}>{children}</div>
      </div>
      <div className={styles.courtyard} aria-hidden="true" />
    </section>
  );
}

/** Quick-add cards for common Indian home plants. */
export function PopularPlants({ signedIn, all = false }: { signedIn: boolean; all?: boolean }) {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const [every, setEvery] = useState(all);
  return (
    <section className={styles.shelf}>
      <div className={styles.sectionHead}>
        <h2>{hi ? 'घर के पौधे' : 'Popular plants'}</h2>
        {!all && <button type="button" className={styles.link} aria-expanded={every} onClick={() => setEvery(v => !v)}>{every ? (hi ? 'कम दिखाएँ' : 'Show less') : (hi ? 'सभी पौधे' : 'All varieties')}</button>}
      </div>
      <div className={styles.starters}>
        {SPECIES.slice(0, every ? SPECIES.length : 4).map((s, i) => (
          <Link key={s.en} className={styles.starter} href={signedIn ? `/dashboard?add=${encodeURIComponent(s.en)}` : '/login?mode=signup'}>
            {i < 4 ? <span className={`${styles.pot} ${styles[`pot${i}`]}`} aria-hidden="true" /> : <span className={styles.sprig} aria-hidden="true">{s.en[0]}</span>}
            <span>{hi ? s.hi : s.en}</span>
            <Plus size={28} aria-hidden="true" className={styles.plus} />
          </Link>
        ))}
      </div>
    </section>
  );
}

export function MomentsRow() {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const [db] = useDaily();
  const [open, setOpen] = useState<MomentId | null>(null);
  const info = momentInfo(hi);
  const day = db?.days[indiaDay()];
  return (
    <section className={styles.shelf}>
      <div className={styles.sectionHead}>
        <h2>{hi ? 'आपके लिए एक पल' : 'A moment for you'}</h2>
        <Link href="/pause#calendar" className={styles.link}><CalendarDays size={17} aria-hidden="true" />{hi ? 'फूलों का कैलेंडर' : 'Bloom calendar'}</Link>
      </div>
      <div className={styles.moments}>
        {(['play', 'breath', 'mood', 'note'] as MomentId[]).map((id, i) => (
          <button key={id} type="button" className={styles.moment} onClick={() => setOpen(id)}>
            <span className={i ? `${styles.art} ${styles[`art${i - 1}`]}` : styles.pondThumb} aria-hidden="true" />
            <span>{info[id].name}<small>{momentDone(day, id) ? (hi ? 'आज पूरा' : 'Done today') : info[id].time}</small></span>
          </button>
        ))}
      </div>
      {open && <MomentDialog open={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
