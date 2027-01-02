'use client';
import { useEffect, useState, type ButtonHTMLAttributes, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';
import { KINDS, OTHER, kindPhoto, kindPlate } from './data';
import { Icon, type IconName } from './icons';
import { daysBetween, plus, spaceOf, type Garden, type Plant } from './logic';
import { photoUrl, useGarden } from './store';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon?: IconName };
export const Btn = ({ icon, children, className = 'btn', ...rest }: BtnProps) => <button type="button" className={className} {...rest}>{icon && <Icon name={icon} size={19} />}{children}</button>;
export const Primary = ({ className = '', ...rest }: BtnProps) => <Btn className={`btn solid ${className}`} {...rest} />;
export const TextBtn = (p: BtnProps) => <Btn className="text" {...p} />;
export const IconBtn = ({ label, icon, className = '', ...rest }: BtnProps & { label: string; icon: IconName }) => <Btn className={`icon ${className}`} icon={icon} title={label} aria-label={label} {...rest} />;
export const Chip = ({ on, children, ...rest }: BtnProps & { on: boolean }) => <Btn className={`chip${on ? ' on' : ''}`} aria-pressed={on} {...rest}>{children}</Btn>;
export const Row = ({ icon, title, small, end, ...rest }: Omit<BtnProps, 'title'> & { title: ReactNode; small?: ReactNode; end?: ReactNode }) =>
  <Btn className="item" icon={icon} {...rest}><span><strong>{title}</strong>{small && <small>{small}</small>}</span>{end}</Btn>;
export const Tip = ({ icon = 'Info', children }: { icon?: IconName; children: ReactNode }) => <div className="tip"><Icon name={icon} size={19} /><div>{children}</div></div>;
export const Empty = ({ icon = 'Sprout', text, children }: { icon?: IconName; text: string; children?: ReactNode }) => <div className="empty"><Icon name={icon} size={33} /><p>{text}</p>{children}</div>;
export const Heading = ({ title, compact, children }: { title: string; compact?: boolean; children?: ReactNode }) => <div className={`between sectionHead${compact ? ' compact' : ''}`}><h2>{title}</h2>{children}</div>;
export const PageHead = ({ title, text, children }: { title: string; text?: string; children?: ReactNode }) => <div className="page-head"><div><h1>{title}</h1>{text && <p>{text}</p>}</div><div className="actions">{children}</div></div>;

export type Option = string | [string | number, string];
export function Select({ label, options, hint, ...rest }: Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'label'> & { label?: string; options: Option[]; hint?: string }) {
  return <label>{label}<select aria-label={label ? undefined : hint} {...rest}>{options.map(o => { const [v, text] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{text}</option>; })}</select></label>;
}
export const Field = ({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) => <label>{label}<input {...rest} /></label>;
export const Area = ({ label, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) => <label>{label}<textarea rows={3} maxLength={480} {...rest} /></label>;
export const Check = ({ label, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string }) => <label className="check"><input type="checkbox" {...rest} /><span>{label}</span></label>;

/** A form that hands over its trimmed text fields. */
export function Form({ onSave, submit, children, after }: { onSave: (values: Record<string, string>) => void; submit: string; children: ReactNode; after?: ReactNode }) {
  const { busy } = useGarden();
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const values: Record<string, string> = {};
    new FormData(e.currentTarget).forEach((v, k) => { if (typeof v === 'string') values[k] = v.trim(); });
    onSave(values);
  };
  return <form className="stack" onSubmit={save}>{children}<button className="btn solid full" type="submit" disabled={busy}>{submit}</button>{after}</form>;
}

/** A person's own photo if there is one, otherwise the painted plate (or the library photograph with `photo`). */
export function Pic({ src, kind = OTHER, name = '', className = 'thumb', photo }: { src?: string; kind?: number | null; name?: string; className?: string; photo?: boolean }) {
  const [broken, setBroken] = useState('');
  const own = src && broken !== src ? photoUrl(src) : '';
  const url = own || (photo ? kindPhoto : kindPlate)(kind ?? OTHER);
  if (!url) return <span className={`${className} placeholder`}><Icon name="Sprout" size={32} /></span>;
  return <img className={own || photo ? className : `${className} painted`} src={url} alt={name} loading="lazy" onError={() => { if (own) setBroken(src!); }} />;
}
export const PlantPic = ({ p, className }: { p: Plant; className?: string }) => <Pic src={p.photo} kind={p.kind} name={p.name} className={className} />;

const MAX_SIDE = 1100;
export async function readPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  } finally { URL.revokeObjectURL(url); }
}
export function Upload({ text, value, onPhoto, preview = 'thumb' }: { text: string; value: string; onPhoto: (photo: string) => void; preview?: string }) {
  const { t, say, note, stack } = useGarden();
  return <label className="upload">{value ? <Pic src={value} className={preview} /> : <Icon name="Camera" size={24} />}<span>{value ? t('Change photo') : text}</span>
    <input type="file" accept="image/*" onChange={async e => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try { onPhoto(await readPhoto(file)); } catch { const m = t('This photo could not be read. Try a JPG or PNG.'); if (stack.length) say(m); else note(m); }
    }} /></label>;
}

/** Counts, dates and names in the chosen language. */
export function useWords() {
  const { t, hi, S } = useGarden();
  const locale = hi ? 'hi-IN' : 'en-IN';
  const pretty = (day: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => (day ? new Date(day + 'T12:00:00').toLocaleDateString(locale, options) : '');
  const count = (n: number, one: string) => `${n} ${t(n === 1 ? one : one + 's')}`;
  return {
    pretty, count,
    when: (day: string) => (day === S.today ? t('Today') : day === plus(S.today, 1) ? t('Tomorrow') : day === plus(S.today, -1) ? t('Yesterday') : pretty(day)),
    ago: (day: string) => { const n = daysBetween(day, S.today); return n === 0 ? t('today') : n === 1 ? t('yesterday') : t('{n} days ago', { n }); },
    room: (p: Plant) => t(spaceOf(S, p.space)?.name ?? ''),
    alt: (p: Plant) => (p.kind === OTHER ? p.species : t(KINDS[p.kind].alt)),
  };
}
export const plantOptions = (S: Garden, t: (s: string) => string): Option[] => S.plants.map(p => [p.id, `${p.name} · ${t(spaceOf(S, p.space).name)}`]);
export function Mini({ p, small }: { p: Plant; small?: string }) {
  const { room, alt } = useWords();
  return <div className="plantName"><PlantPic p={p} /><span><strong>{p.name}</strong><small>{small || `${room(p)} · ${alt(p)}`}</small></span></div>;
}
export const initials = (name: string) => name.split(' ').slice(0, 2).map(w => w[0] ?? '').join('').toUpperCase();

/** Two-way value that starts from, and follows, a prop. */
export function useLocal<V>(value: V) {
  const [v, set] = useState(value);
  useEffect(() => set(value), [value]);
  return [v, set] as const;
}
