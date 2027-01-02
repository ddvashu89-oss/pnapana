'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { KINDS, LIGHTS, OTHER, TASKS, TASK_ORDER, type Task } from './data';
import { DoctorForm, healthOf, TASK_TITLES } from './dialogs';
import { Icon, type IconName } from './icons';
import { isDue, matchKind, nextDate, plus, spaceOf, suits, upcoming, whoName, type Plant } from './logic';
import { useGarden } from './store';
import { fetchSky, SAMPLE_SKY, savedSky, skyPlace, type Sky } from './share';
import { HI } from './hi';
import Vine from './Vine';
import { Btn, Chip, Empty, Heading, IconBtn, PageHead, Pic, PlantPic, Primary, Row, Select, TextBtn, Tip, useWords, type Option } from './ui';

/** The page frame. Nothing personal is drawn until the garden has loaded. */
export function Page({ children }: { children: () => ReactNode }) {
  const { ready, failed, reload, t, temporary } = useGarden();
  return <div className="pg"><div id="main" className="wrap">
    {failed && <div className="tip failed" role="alert"><Icon name="Info" size={19} /><div>{t(failed)} <TextBtn onClick={reload}>{t('Try again')}</TextBtn></div></div>}
    {temporary && <Tip>{t('Browser storage is full or unavailable. Changes are temporary.')}</Tip>}
    {ready ? children() : !failed && <div className="loading" role="status"><span className="sr">{t('Opening your garden…')}</span><i /><i /><i /></div>}
  </div></div>;
}

/* ---------- Today ---------- */
const VERBS: Record<Task, string> = { soil: 'Check soil', turn: 'Rotate', leaves: 'Inspect', review: 'Follow up' };
export function Today() { return <Page>{() => <TodayView />}</Page>; }
function TodayView() {
  const { S, open, t, account, go } = useGarden();
  const { pretty, count, when, room } = useWords();
  const due = upcoming(S).filter(c => c.date <= S.today);
  const n = new Set(due.map(c => c.p.id)).size;
  const first = t(whoName(S)).split(' ')[0];
  const empty = !S.plants.length;
  const next = upcoming(S)[0];
  const finished = S.plants.reduce((sum, p) => sum + new Set(p.log.filter(l => l.day === S.today && l.task).map(l => l.task)).size, 0);
  const jobs = due.length + finished;
  const greeting = account ? t('Hello, {name}!', { name: first }) : t('Hello!');
  const hero = <section className="hero"><div className="wrap hello">
    <h1>{empty ? greeting : due.length ? t('{name} is asking for a look', { name: due[0].p.name }) : t('You’re all caught up for today.')}</h1>
    <p>{empty ? t('Let’s meet your first plant.') : <>{greeting} {due.length ? t(n === 1 ? '{n} plant needs a little care today.' : '{n} plants need a little care today.', { n }) : next ? t('Nothing due. Your next check is {when}.', { when: when(next.date).toLowerCase() }) : t('No checks scheduled.')}</>}</p>
    {empty ? <div className="flex"><Primary icon="ScanLine" onClick={() => open('identify')}>{t('Scan a plant')}</Primary><Btn icon="Plus" onClick={() => open('add')}>{t('Add manually')}</Btn></div>
      : !account && <div className="flex"><Primary icon="Sprout" onClick={() => go('/login?mode=signup')}>{t('Create my own garden')}</Primary></div>}</div></section>;
  if (empty) return <>{hero}<section className="firstCard card"><h2>{t('Start with one pot')}</h2><p>{t('Choose a plant from the library or take a photo and match its leaves. You can add a nickname and a room, then check the soil when a reminder appears.')}</p><TextBtn icon="Compass" onClick={() => go('/explore')}>{t('Explore the library')}</TextBtn></section></>;

  const groups = TASK_ORDER.map(task => {
    const list = due.filter(c => c.task === task).map(c => c.p);
    const checked = S.plants.filter(p => p.log.some(l => l.day === S.today && l.task === task));
    if (!list.length && !checked.length) return null;
    const done = !list.length, pics = done ? checked : list, one = list[0];
    const line = done ? t('{n} checked', { n: count(checked.length, 'plant') }) : list.length > 1 ? t(task === 'soil' ? '{n} to check' : '{n} pending', { n: count(list.length, 'plant') }) : `${one.name} · ${task === 'review' ? t(one.issue) : room(one)}`;
    return <div className={`careRow${done ? ' finished' : ''}`} key={task}><div className="piles">{pics.slice(0, 3).map(p => <PlantPic key={p.id} p={p} className="tiny" />)}{pics.length > 3 && <i>+{pics.length - 3}</i>}</div><div className="careLabel"><strong><Icon name={done ? 'Check' : TASKS[task].icon} size={18} />{t(TASK_TITLES[task])}</strong><small>{line}</small></div>
      {done ? <Btn className="btn complete" icon="Check" onClick={() => open(`reviewLog:${task}`)}>{t('Done')}</Btn> : <Btn className="btn solid doTask" onClick={() => open(task === 'soil' || list.length > 1 ? `group:${task}` : `task:${one.id}:${task}`)}>{t(VERBS[task])}</Btn>}</div>;
  }).filter(Boolean);
  const states = S.plants.map(p => healthOf(p, S.today));
  const need = { follow: 0, due: 1, clear: 2 };
  const shown = [...S.plants].sort((a, b) => need[healthOf(a, S.today)] - need[healthOf(b, S.today)]).slice(0, 8);
  const summary = ([['No alerts', 'clear'], ['Care due', 'due'], ['Follow-up', 'follow']] as const).map(([label, key]) => ({ label, key, n: states.filter(s => s === key).length }));
  return <>{hero}
    {S.trip && S.trip.end >= S.today && <Row icon="Plane" title={`${t('Vacation plan')} · ${S.trip.caretaker}`} small={`${pretty(S.trip.start)} – ${pretty(S.trip.end)}`} onClick={() => open('trip')} />}
    <div className="dashboard">
      <section className="card care"><Vine done={finished} total={jobs} /><div className="between"><h2>{t('Today’s page')}</h2><TextBtn icon="CalendarDays" onClick={() => open('schedule')}>{t('Schedule')}</TextBtn></div>
        <p className="tally" aria-live="polite">{pretty(S.today, { weekday: 'long', day: 'numeric', month: 'long' })}{jobs > 0 && <> · {due.length ? t('{n} of {all} done', { n: finished, all: jobs }) : t('All done, the page is in flower.')}</>}</p>
        <div className="rows">{groups.length ? groups : <Empty icon="CircleCheck" text={next ? t('Nothing due. Your next check is {when}.', { when: when(next.date).toLowerCase() }) : t('No checks scheduled.')}><Btn icon="Plus" onClick={() => open('chooseLog')}>{t('Log care')}</Btn></Empty>}</div></section>
      <WeatherCard />
    </div>
    <section className="albumRow"><div className="between"><div><h2>{t('My Garden')}</h2><p>{t('The frame colour shows who needs you.')}</p></div><Btn className="btn gold" icon="Plus" onClick={() => open('add')}>{t('Add plant')}</Btn></div>
      <div className="legend">{summary.map(s => <Btn key={s.key} className="stat" onClick={() => open(`health:${s.key}`)}><i className={s.key} />{t(s.label)} <b>{s.n}</b></Btn>)}</div>
      <div className="grid">{shown.map(p => <PlantCard key={p.id} p={p} />)}</div>
      {S.plants.length > shown.length && <Btn className="btn seeAll" onClick={() => go('/my-plants')}>{t('See all {plants}', { plants: count(S.plants.length, 'plant') })}</Btn>}</section></>;
}

function WeatherCard() {
  const { S, open, t } = useGarden();
  const { pretty } = useWords();
  const [sky, setSky] = useState<Sky | null>(null);
  useEffect(() => {
    const saved = savedSky();
    if (saved?.date === S.today) setSky(saved);
    else fetchSky(skyPlace(), S.today).then(setSky).catch(() => { /* the sample forecast stays, and says so */ });
    const update = (e: Event) => setSky((e as CustomEvent<Sky>).detail);
    window.addEventListener('pnapana:sky', update);
    return () => window.removeEventListener('pnapana:sky', update);
  }, [S.today]);
  const wx = sky ?? SAMPLE_SKY;
  const text = wx.code.some(c => c >= 51) ? 'Rain is likely. Check whether it reaches your balcony pots. Indoor pots still need their own soil check.'
    : Math.max(...wx.high) > 31 ? 'Warm days ahead. Check sunny balcony pots first, then feel the soil indoors.'
    : Math.min(...wx.low) < 14 ? 'Keep indoor pots away from cold drafts. Feel the soil before watering.' : 'Mild days ahead. Feel the soil before watering.';
  return <section className="weather"><div className="between"><h2>{t('Local weather')}</h2><TextBtn icon="MapPin" onClick={() => open('weather')}>{t(wx.place)}</TextBtn></div>
    <strong className="now">{wx.high[0]}°<Icon name={skyIcon(wx.code[0])} size={34} /></strong><p>{t(text)}</p>
    <div className="weatherDays">{wx.code.map((c, j) => <div key={j}>{j === 0 ? t('Tonight') : pretty(plus(S.today, j), { weekday: 'long' })}<strong>{j > 0 && <>{wx.high[j]}° </>}<em>{wx.low[j]}°</em></strong></div>)}</div>
    <small>{sky ? 'Open-Meteo · °C' : t('Sample forecast · °C')}</small></section>;
}
const skyIcon = (c: number): IconName => (c >= 51 ? 'Rain' : c >= 3 ? 'Cloud' : c ? 'CloudSun' : 'Sun');

/* ---------- My Garden ---------- */
const Search = ({ hint, value, onChange }: { hint: string; value: string; onChange: (v: string) => void }) => <label className="search"><Icon name="Search" /><input aria-label={hint} type="search" placeholder={hint} value={value} onChange={e => onChange(e.target.value)} /></label>;
export { Search };
/** Plants, spaces and the plant library share one section of the app. */
function GardenTabs({ on }: { on: 'plants' | 'spaces' | 'explore' }) {
  const { t } = useGarden();
  const router = useRouter();
  return <><Chip on={on === 'plants'} onClick={() => router.push('/my-plants')}>{t('Plants')}</Chip><Chip on={on === 'spaces'} onClick={() => router.push('/my-plants?view=spaces')}>{t('Spaces')}</Chip><Chip on={on === 'explore'} onClick={() => router.push('/explore')}>{t('Explore')}</Chip></>;
}
export function MyGarden() { return <Page>{() => <GardenView />}</Page>; }
function GardenView() {
  const { S, open, t } = useGarden();
  const { count } = useWords();
  const spaces = useSearchParams().get('view') === 'spaces';
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const word = q.trim().toLowerCase();
  const list = S.plants.filter(p => (filter === 'all' || (filter === 'fav' && p.fav) || (filter === 'due' && isDue(p, S.today)) || p.space === filter) && (p.name.toLowerCase().includes(word) || p.species.toLowerCase().includes(word) || (p.kind !== OTHER && matchKind(KINDS[p.kind], word))));
  return <><PageHead title={t('My Garden')} text={t('{plants} across {spaces}', { plants: count(S.plants.length, 'plant'), spaces: count(S.spaces.length, 'space') })}>
    {spaces ? <Btn icon="BookOpen" onClick={() => open('journal')}>{t('Journal')}</Btn> : <Btn icon="ScanLine" onClick={() => open('identify')}>{t('Scan a plant')}</Btn>}<Primary icon="Plus" onClick={() => open(spaces ? 'spaceEdit' : 'add')}>{t(spaces ? 'Add space' : 'Add plant')}</Primary></PageHead>
    <div className="chips"><GardenTabs on={spaces ? 'spaces' : 'plants'} />
      {!spaces && <Btn className="chip" onClick={() => open('journal')}>{t('Journal')}</Btn>}<Btn className="chip" onClick={() => open('schedule')}>{t('Schedule')}</Btn><Btn className="chip" onClick={() => open('family')}>{t('Household')}</Btn><Btn className="chip" onClick={() => open('trip')}>{t('Vacation mode')}</Btn></div>
    {spaces ? <><div className="grid rooms large">{S.spaces.map(s => <Row key={s.id} icon={s.outside === 'Indoors' ? 'House' : 'Sun'} title={t(s.name)} small={`${count(S.plants.filter(p => p.space === s.id).length, 'plant')} · ${t(LIGHTS[s.light])}`} end={<Icon name="ChevronRight" size={17} />} onClick={() => open(`space:${s.id}`)} />)}</div><Tip icon="Sun">{t('Set up each space once. Plants added to it share its light and exposure details.')}</Tip></>
      : <><div className="filters"><Search hint={t('Search plants')} value={q} onChange={setQ} /><Select hint={t('Filter plants')} value={filter} onChange={e => setFilter(e.target.value)} options={[['all', t('All spaces')], ...S.spaces.map(s => [s.id, t(s.name)] as Option), ['due', t('Care due')], ['fav', t('Favourites')]]} /></div>
        <div className="grid">{list.map(p => <PlantCard key={p.id} p={p} />)}{!list.length && <Empty text={t(S.plants.length ? 'No matches here.' : 'Your garden is empty. Add your first plant.')}><Primary icon="Plus" onClick={() => open('add')}>{t('Add plant')}</Primary></Empty>}</div></>}</>;
}
function PlantCard({ p }: { p: Plant }) {
  const { S, open, act, t, hi } = useGarden();
  const { when, room } = useWords();
  const due = isDue(p, S.today), next = nextDate(p), other = p.kind === OTHER ? '' : hi ? KINDS[p.kind].name : HI[KINDS[p.kind].name];
  return <article className={`plantCard ${healthOf(p, S.today)}`}><button type="button" onClick={() => open(`plant:${p.id}`)}><PlantPic p={p} className="cover" /><strong>{p.name}{other && other !== p.name && <i lang={hi ? 'en' : 'hi'}>{other}</i>}</strong><small><Icon name="MapPin" size={14} />{room(p)}</small><span className="status">{p.issue ? `${t(p.issue)} · ${t(due ? 'Care due' : 'In recovery')}` : due ? t('Care due') : next ? `${t('Next check')} · ${when(next)}` : t('No checks scheduled')}</span></button>
    <IconBtn icon="Heart" label={`${t('Favourite')} ${p.name}`} aria-pressed={p.fav} className={`like${p.fav ? ' liked' : ''}`} onClick={() => void act('fav', { id: p.id })} /></article>;
}

/* ---------- Explore ---------- */
export function Explore() { return <Page>{() => <ExploreView />}</Page>; }
function ExploreView() {
  const { S, open, act, t, hi } = useGarden();
  const asked = useSearchParams().get('space') ?? '';
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  useEffect(() => { if (S.spaces.some(s => s.id === asked)) { setFilter(asked); setQ(''); } }, [asked, S.spaces]);
  const space = S.spaces.find(s => s.id === filter);
  const list = KINDS.filter(k => k.id < OTHER && matchKind(k, q) && (filter === 'all' || (filter === 'fav' ? S.favorites.includes(k.id) : suits(k, spaceOf(S, filter).light))));
  return <><PageHead title={t('Explore')} text={t('Search by English or Hindi name, or match a plant to your space.')}><Btn icon="Sun" onClick={() => open('spacesHelp')}>{t('Match my space')}</Btn></PageHead>
    <div className="chips"><GardenTabs on="explore" /></div>
    <div className="filters"><Search hint={t('Search plants')} value={q} onChange={setQ} /><Select hint={t('Match a space')} value={filter} onChange={e => setFilter(e.target.value)} options={[['all', t('All plants')], ['fav', t('Saved plants')], ...S.spaces.map(s => [s.id, t(s.name)] as Option)]} /></div>
    <Heading compact title={space ? t('Ideas for {name}', { name: t(space.name) }) : t(filter === 'fav' ? 'Saved plants' : 'Plant library')}><TextBtn icon="BookOpen" onClick={() => open('guides')}>{t('Care guides')}</TextBtn></Heading>
    <div className="grid">{list.map(k => { const liked = S.favorites.includes(k.id); return <article className="plantCard" key={k.id}><button type="button" onClick={() => open(`guide:${k.id}`)}><Pic kind={k.id} className="cover" name={t(k.name)} /><strong>{t(k.name)}<i lang={hi ? 'en' : 'hi'}>{hi ? k.name : HI[k.name]}</i></strong><small><Icon name="Sun" size={15} />{t(LIGHTS[k.light])}</small></button><IconBtn icon="Heart" label={`${t(liked ? 'Unsave' : 'Save')} ${t(k.name)}`} aria-pressed={liked} className={`like${liked ? ' liked' : ''}`} onClick={() => void act('like', { kind: k.id })} /></article>; })}
      {!list.length && <Empty text={t('No matches here.')}><Btn onClick={() => { setQ(''); setFilter('all'); }}>{t('Clear filters')}</Btn></Empty>}</div></>;
}

/* ---------- Plant Doctor ---------- */
export function Doctor() { return <Page>{() => <DoctorView />}</Page>; }
function DoctorView() {
  const { S, open, t, account } = useGarden();
  const { when } = useWords();
  const cases = S.plants.filter(p => p.issue);
  const tools: [string, IconName, string, string][] = [['identify', 'ScanLine', 'Identify a plant', 'Compare a photo with the plant library'], ['guides', 'BookOpen', 'Care guides', 'Light, watering and seasonal care'], ['journal', 'Images', 'Photo journal', 'Compare changes over time']];
  return <><PageHead title={t('Plant Doctor')} text={t('Check symptoms and track recovery.')} />
    <div className="doctorGrid"><section className="card"><DoctorForm /></section><aside className="stack">
      <div className="card"><h2>{t('Follow-ups')}</h2>{cases.map(p => <Row key={p.id} icon="HeartPulse" title={p.name} small={`${t(p.issue)} · ${when(p.schedule.review ?? '')}`} onClick={() => open(`task:${p.id}:review`)} />)}{!cases.length && <Empty text={t('No open follow-ups.')} />}</div>
      <div className="card stack"><h2>{t('Plant tools')}</h2>{tools.map(([a, icon, title, small]) => <Row key={a} icon={icon} title={t(title)} small={t(small)} onClick={() => open(a)} />)}
        <Link className="item" href={account ? '/ai-doctor' : '/login'}><Icon name="Sparkles" /><span><strong>{t('Check a photo with AI')}</strong><small>{t(account ? 'Get a likely cause and a treatment' : 'Sign in to check a photo')}</small></span></Link></div></aside></div></>;
}
