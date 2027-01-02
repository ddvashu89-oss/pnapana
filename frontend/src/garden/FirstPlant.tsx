'use client';
import { useRef, useState } from 'react';
import { KINDS, LIGHTS, OTHER, WATER } from './data';
import { HI } from './hi';
import { Icon } from './icons';
import { matchKind } from './logic';
import { useGarden } from './store';
import { Btn, Pic, Primary, TextBtn } from './ui';

const COMMON = [0, 1, 2, 5, 9, 13, 4, 3, 14];

/** The first screen of an empty garden: pick a plant, see how it is cared for, then add it. */
export default function FirstPlant() {
  const { open, go, t, hi } = useGarden();
  const [q, setQ] = useState('');
  const [chosen, setChosen] = useState(COMMON[0]);
  const care = useRef<HTMLDivElement>(null);
  const word = q.trim();
  // On a phone the advice sits below the pictures, so bring it into view.
  const choose = (id: number) => {
    setChosen(id);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    requestAnimationFrame(() => care.current?.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }));
  };
  const list = word ? KINDS.filter(k => k.id < OTHER && matchKind(k, word)).slice(0, COMMON.length) : COMMON.map(id => KINDS[id]);
  const k = list.find(x => x.id === chosen) ?? list[0];
  const second = k && (hi ? k.name : HI[k.name]);
  return <section className="card starter">
    <div className="starterPick">
      <div className="between"><h2>{t('Which plant do you have?')}</h2><TextBtn icon="Compass" onClick={() => go('/explore')}>{t('See all {n}', { n: OTHER })}</TextBtn></div>
      <label className="search"><Icon name="Search" /><input type="search" value={q} onChange={e => setQ(e.target.value)} aria-label={t('Search plants')} placeholder={t('Search in English or Hindi')} /></label>
      {list.length ? <div className="starterGrid" role="group" aria-label={t('Plants')}>{list.map(x => <button key={x.id} type="button" className="starterTile" aria-pressed={x.id === k.id} onClick={() => choose(x.id)}><Pic kind={x.id} className="cover" /><i><Icon name="Check" size={15} /></i><span>{t(x.name)}</span></button>)}</div>
        : <p className="starterNone" role="status">{t('“{word}” is not in the library yet. You can still add it and write your own notes.', { word })}</p>}
    </div>
    <div className="starterCare" ref={care} aria-live="polite">{k ? <>
      <Pic key={k.id} kind={k.id} className="starterPhoto" />
      <div className="starterFacts"><h3>{t(k.name)}{second && <span lang={hi ? 'en' : 'hi'}>{second}</span>}</h3>
        <ul><li><Icon name="Sun" /><span>{t(LIGHTS[k.light])}</span></li><li><Icon name="CalendarDays" /><span>{k.days === 1 ? t('Check the soil every day') : t('Check the soil every {n} days', { n: k.days })}</span></li><li><Icon name="Droplet" /><span>{t(WATER[k.moisture])}</span></li></ul>
        <Primary icon="Plus" onClick={() => open(`add:${k.id}`)}>{t('Add {name}', { name: t(k.name) })}</Primary></div></>
      : <div className="starterFacts"><h3>{t('Add your own plant')}</h3><p>{t(WATER.unknown)}</p><Btn className="btn solid" icon="Plus" onClick={() => open(`add:${OTHER}:::${encodeURIComponent(word.slice(0, 34))}`)}>{t('Add {name}', { name: word })}</Btn></div>}</div>
  </section>;
}
