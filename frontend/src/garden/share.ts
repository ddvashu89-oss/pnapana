import { KINDS, TASKS, WATER } from './data';
import { plus, spaceOf, upcoming, type Garden } from './logic';

export function download(content: string, file: string, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = file;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

type Words = { t: (s: string, v?: Record<string, string | number>) => string; pretty: (d: string) => string; when: (d: string) => string };
export function tripText(S: Garden, { t, pretty, when }: Words) {
  const r = S.trip!;
  return [t('Pnapana · Care for {name}', { name: r.caretaker }), `${pretty(r.start)} – ${pretty(r.end)}`, r.notes, t('Check each pot before watering. Skip damp pots.'),
    ...S.plants.map(p => `\n${p.name} · ${t(spaceOf(S, p.space).name)}\n${upcoming(S).filter(x => x.p === p && x.date <= r.end).map(x => `${t(TASKS[x.task].name)} · ${when(x.date)}`).join('\n') || t('No checks currently scheduled')}\n${t(WATER[KINDS[p.kind].moisture])}${p.notes ? '\n' + p.notes : ''}`)].filter(Boolean).join('\n');
}

/** Upcoming checks as an .ics file for any calendar app. */
export function calendarFile(S: Garden, t: Words['t']) {
  const time = S.time.replace(':', '') + '00';
  const clean = (s: string) => s.replace(/[\\,;\n]/g, ' ');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pnapana//Care//EN',
    ...upcoming(S).flatMap(({ p, task, date }) => ['BEGIN:VEVENT', `UID:${p.id}${task}@pnapana`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
      `DTSTART:${(date < S.today ? S.today : date).replaceAll('-', '')}T${time}`, 'DURATION:PT10M', `SUMMARY:${clean(p.name)} - ${clean(t(TASKS[task].name))}`,
      ...(S.remind ? ['BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Plant care', 'END:VALARM'] : []), 'END:VEVENT']), 'END:VCALENDAR', ''].join('\r\n');
}

/* ---------- weather: three days from Open-Meteo, kept in this browser ---------- */
export type Sky = { place: string; lat: number; lon: number; date: string; high: number[]; low: number[]; code: number[] };
const SKY = 'pnapana-sky-1';
const HOME = { place: 'Hisar', lat: 29.1492, lon: 75.7217 };
const get = async (url: string) => { const r = await fetch(url, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(); return r.json(); };

export async function fetchSky(place: { place: string; lat: number; lon: number }, today: string): Promise<Sky> {
  const { daily } = await get(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=3`);
  const sky = { ...place, date: today, high: daily.temperature_2m_max.map(Math.round), low: daily.temperature_2m_min.map(Math.round), code: daily.weather_code };
  try { localStorage.setItem(SKY, JSON.stringify(sky)); } catch { /* shown for this visit */ }
  window.dispatchEvent(new CustomEvent('pnapana:sky', { detail: sky }));
  return sky;
}
export async function findCity(name: string) {
  const { results } = await get('https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(name));
  const c = results?.[0];
  return c ? { place: c.name as string, lat: c.latitude as number, lon: c.longitude as number, region: (c.admin1 ?? null) as string | null, country: (c.country ?? null) as string | null } : null;
}
export function savedSky(): Sky | null { try { return JSON.parse(localStorage.getItem(SKY) || 'null'); } catch { return null; } }
export const skyPlace = () => { const s = savedSky(); return s ? { place: s.place, lat: s.lat, lon: s.lon } : HOME; };
export const SAMPLE_SKY = { place: 'Hisar', high: [22, 23, 21], low: [10, 11, 9], code: [1, 2, 0] };
export const dayAfter = plus;
