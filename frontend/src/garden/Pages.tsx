'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { KINDS, LIGHTS, OTHER, TASKS, TASK_ORDER, type Task } from './data';
import { DoctorForm, healthOf, TASK_TITLES } from './dialogs';
import { Icon, type IconName } from './icons';
import { isDue, matchKind, nextDate, plus, spaceOf, suits, upcoming, whoName, type Plant } from './logic';
import { useGarden } from './store';
import { fetchSky, SAMPLE_SKY, savedSky, skyPlace, type Sky } from './share';
import FirstPlant from './FirstPlant';
import Sprouts from './Sprouts';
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
  const hero = <section className={`hero scene${empty ? ' welcome' : ''}`}><div className="hello"><div className="date"><Icon name="CalendarDays" size={18} />{pretty(S.today, { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    <h1>{account ? t('Hello, {name}!', { name: first }) : t('Hello!')}</h1>
    <p>{empty ? t('Let’s meet your first plant.') : n ? t(n === 1 ? '{n} plant needs a little care today.' : '{n} plants need a little care today.', { n }) : t('You’re all caught up for today.')}</p>
    {empty ? <div className="flex"><Primary icon="ScanLine" onClick={() => open('identify')}>{t('Scan a plant')}</Primary><Btn icon="Plus" onClick={() => open('add')}>{t('Add manually')}</Btn></div>
      : !account && <div className="flex"><Primary icon="Sprout" onClick={() => go('/login?mode=signup')}>{t('Create my own garden')}</Primary></div>}</div></section>;
  if (empty) return <>{hero}<FirstPlant /><div className="dashboard starterRow"><Sill /><WeatherCard /></div></>;

  const groups = TASK_ORDER.map(task => {
    const list = due.filter(c => c.task === task).map(c => c.p);
    const checked = S.plants.filter(p => p.log.some(l => l.day === S.today && l.task === task));
    if (!list.length && !checked.length) return null;
    const done = !list.length, pics = done ? checked : list, one = list[0];
    const line = done ? t('{n} checked', { n: count(checked.length, 'plant') }) : list.length > 1 ? t(task === 'soil' ? '{n} to check' : '{n} pending', { n: count(list.length, 'plant') }) : `${one.name} · ${task === 'review' ? t(one.issue) : room(one)}`;
    return <div className="careRow" key={task}><span className={`careIcon ${done ? 'clear' : task}`}><Icon name={done ? 'Check' : TASKS[task].icon} size={24} /></span><div className="careLabel"><strong>{t(TASK_TITLES[task])}</strong><small>{line}</small></div>
      <div className="piles">{pics.slice(0, 3).map(p => <PlantPic key={p.id} p={p} className="tiny" />)}{pics.length > 3 && <i>+{pics.length - 3}</i>}</div>
      {done ? <Btn className="btn complete" icon="Check" onClick={() => open(`reviewLog:${task}`)}>{t('Done')}</Btn> : <Btn className={`btn doTask${task === 'soil' ? ' solid' : ''}`} onClick={() => open(task === 'soil' || list.length > 1 ? `group:${task}` : `task:${one.id}:${task}`)}>{t(VERBS[task])}</Btn>}</div>;
  }).filter(Boolean);
  const states = S.plants.map(p => healthOf(p, S.today));
  const summary = ([['No alerts', 'clear'], ['Care due', 'due'], ['Follow-up', 'follow']] as const).map(([label, key]) => ({ label, key, n: states.filter(s => s === key).length }));
  const next = upcoming(S)[0];
  return <>{hero}
    {S.trip && S.trip.end >= S.today && <Row icon="Plane" title={`${t('Vacation plan')} · ${S.trip.caretaker}`} small={`${pretty(S.trip.start)} – ${pretty(S.trip.end)}`} onClick={() => open('trip')} />}
    <div className="dashboard">
      <section className="card care"><div className="between"><h2>{t('Today’s care')}</h2><TextBtn icon="CalendarDays" onClick={() => open('schedule')}>{t('Schedule')}</TextBtn></div>
        <div className="rows">{groups.length ? groups : <Empty icon="CircleCheck" text={next ? t('Nothing due. Your next check is {when}.', { when: when(next.date).toLowerCase() }) : t('No checks scheduled.')}><Btn icon="Plus" onClick={() => open('chooseLog')}>{t('Log care')}</Btn></Empty>}</div></section>
      <Night />
      <section className="card health"><div className="between"><h2>{t('Garden health')}</h2><TextBtn icon="Sprout" onClick={() => open('health:all')}>{count(S.plants.length, 'plant')}</TextBtn></div>
        <div className="meter">{summary.map(s => s.n > 0 && <i key={s.key} className={s.key} style={{ flex: s.n }} />)}</div>
        <div className="stats">{summary.map(s => <Btn key={s.key} className="stat" onClick={() => open(`health:${s.key}`)}><strong>{s.n}</strong><span><i className={s.key} />{t(s.label)}</span></Btn>)}</div></section>
      <WeatherCard />
    </div></>;
}
function Night() {
  const { S, t } = useGarden();
  const [awake, setAwake] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const p = S.plants.find(q => q.id === awake);
  const wake = (id: string) => { setAwake(id); clearTimeout(timer.current); timer.current = setTimeout(() => setAwake(''), 3900); };
  return <section className="night"><NightSky /><div className="moon" /><div className="nightText"><h2>{t('Your garden is resting')}</h2><p aria-live="polite">{p ? t('{plant} says hello!', { plant: p.name }) : t('Tap a plant to say hello.')}</p></div><div className="sill" />
    <div className="pots">{S.plants.slice(0, 6).map((q, i) => <Btn key={q.id} className={`pot${awake === q.id ? ' happy' : ''}`} aria-label={t('Say hello to {name}', { name: q.name })} title={q.name} onClick={() => wake(q.id)}><Sprouts i={i} /></Btn>)}</div></section>;
}
/** The same windowsill before there are plants to put on it. */
function Sill() {
  const { t } = useGarden();
  return <section className="night"><NightSky /><div className="moon" /><div className="nightText"><h2>{t('Your windowsill is ready')}</h2><p>{t('Each plant you add gets a pot here.')}</p></div><div className="sill" />
    <div className="pots" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map(i => <span key={i} className="pot"><Sprouts i={i} bare={i ? 'empty' : 'seedling'} /></span>)}</div></section>;
}
const STARS = [[336, 40], [346, 131], [126, 169], [398, 25], [492, 143], [35, 156], [228, 148]];
const NightSky = () => <svg className="sky" viewBox="0 0 540 350" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="mount" x2="0" y2="1"><stop stopColor="#536d83" /><stop offset="1" stopColor="#25405a" /></linearGradient></defs>
  {Array.from({ length: 49 }, (_, i) => <circle key={i} cx={(i * 79 + 18) % 540} cy={(i * i * 13 + i * 17 + 11) % 244} r={i % 3 === 0 ? 1.55 : 0.85} fill="#fff9d2" opacity={(0.22 + (i % 6) * 0.14).toFixed(2)} />)}
  <g fill="#ffedb4">{STARS.map(([x, y]) => <path key={x} transform={`translate(${x} ${y})`} d="M0-6Q1 0 5 0Q0 1 0 6Q-1 0-5 0Q0-1 0-6" />)}</g>
  <path d="M0 220Q100 157 236 217T540 184V340H0" fill="url(#mount)" opacity=".6" /><path d="M0 205 Q83 193 180 241T372 232T540 224V340H0" fill="#213e53" /><path d="M0 248 Q70 218 211 249T540 230V325H0" fill="#112f40" /></svg>;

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
  return <section className="card weather"><div className="between"><h2>{t('Local weather')}</h2><TextBtn icon="MapPin" onClick={() => open('weather')}>{t(wx.place)}</TextBtn></div>
    <div className="weatherDays">{wx.code.map((c, j) => <div key={j}><Icon name={c >= 51 ? 'Rain' : c >= 3 ? 'Cloud' : c ? 'CloudSun' : 'Sun'} size={24} /><div>{j === 0 ? t('Today') : pretty(plus(S.today, j), { weekday: 'short' })}<strong>{wx.high[j]}° <em>{wx.low[j]}°</em></strong></div></div>)}</div>
    <p>{t(text)}</p><small>{sky ? 'Open-Meteo · °C' : t('Sample forecast · °C')}</small></section>;
}

/* ---------- My Garden ---------- */
const Search = ({ hint, value, onChange }: { hint: string; value: string; onChange: (v: string) => void }) => <label className="search"><Icon name="Search" /><input aria-label={hint} type="search" placeholder={hint} value={value} onChange={e => onChange(e.target.value)} /></label>;
export { Search };
export function MyGarden() { return <Page>{() => <GardenView />}</Page>; }
function GardenView() {
  const { S, open, t } = useGarden();
  const router = useRouter();
  const { count } = useWords();
  const spaces = useSearchParams().get('view') === 'spaces';
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const word = q.trim().toLowerCase();
  const list = S.plants.filter(p => (filter === 'all' || (filter === 'fav' && p.fav) || (filter === 'due' && isDue(p, S.today)) || p.space === filter) && (p.name.toLowerCase().includes(word) || p.species.toLowerCase().includes(word) || (p.kind !== OTHER && matchKind(KINDS[p.kind], word))));
  return <><PageHead title={t('My Garden')} text={t('{plants} across {spaces}', { plants: count(S.plants.length, 'plant'), spaces: count(S.spaces.length, 'space') })}>
    {spaces ? <Btn icon="BookOpen" onClick={() => open('journal')}>{t('Journal')}</Btn> : <Btn icon="ScanLine" onClick={() => open('identify')}>{t('Scan a plant')}</Btn>}<Primary icon="Plus" onClick={() => open(spaces ? 'spaceEdit' : 'add')}>{t(spaces ? 'Add space' : 'Add plant')}</Primary></PageHead>
    <div className="chips"><Chip on={!spaces} onClick={() => router.push('/my-plants')}>{t('Plants')}</Chip><Chip on={spaces} onClick={() => router.push('/my-plants?view=spaces')}>{t('Spaces')}</Chip>
      {!spaces && <Btn className="chip" onClick={() => open('journal')}>{t('Journal')}</Btn>}<Btn className="chip" onClick={() => open('schedule')}>{t('Schedule')}</Btn><Btn className="chip" onClick={() => open('family')}>{t('Household')}</Btn><Btn className="chip" onClick={() => open('trip')}>{t('Vacation mode')}</Btn></div>
    {spaces ? <><div className="grid rooms large">{S.spaces.map(s => <Row key={s.id} icon={s.outside === 'Indoors' ? 'House' : 'Sun'} title={t(s.name)} small={`${count(S.plants.filter(p => p.space === s.id).length, 'plant')} · ${t(LIGHTS[s.light])}`} end={<Icon name="ChevronRight" size={17} />} onClick={() => open(`space:${s.id}`)} />)}</div><Tip icon="Sun">{t('Set up each space once. Plants added to it share its light and exposure details.')}</Tip></>
      : <><div className="filters"><Search hint={t('Search plants')} value={q} onChange={setQ} /><Select hint={t('Filter plants')} value={filter} onChange={e => setFilter(e.target.value)} options={[['all', t('All spaces')], ...S.spaces.map(s => [s.id, t(s.name)] as Option), ['due', t('Care due')], ['fav', t('Favourites')]]} /></div>
        <div className="grid">{list.map(p => <PlantCard key={p.id} p={p} />)}{!list.length && <Empty text={t(S.plants.length ? 'No matches here.' : 'Your garden is empty. Add your first plant.')}><Primary icon="Plus" onClick={() => open('add')}>{t('Add plant')}</Primary></Empty>}</div></>}</>;
}
function PlantCard({ p }: { p: Plant }) {
  const { S, open, act, t } = useGarden();
  const { when, room } = useWords();
  const due = isDue(p, S.today), next = nextDate(p);
  return <article className="plantCard"><button type="button" onClick={() => open(`plant:${p.id}`)}><PlantPic p={p} className="cover" /><strong>{p.name}</strong><small><Icon name="MapPin" size={14} />{room(p)}</small><span className={`status${due ? ' pending' : ''}`}>{due ? t('Care due') : p.issue ? t('In recovery') : next ? `${t('Next check')} · ${when(next)}` : t('No checks scheduled')}</span></button>
    <IconBtn icon="Heart" label={`${t('Favourite')} ${p.name}`} aria-pressed={p.fav} className={`like${p.fav ? ' liked' : ''}`} onClick={() => void act('fav', { id: p.id })} /></article>;
}

/* ---------- Explore ---------- */
export function Explore() { return <Page>{() => <ExploreView />}</Page>; }
function ExploreView() {
  const { S, open, act, t } = useGarden();
  const asked = useSearchParams().get('space') ?? '';
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  useEffect(() => { if (S.spaces.some(s => s.id === asked)) { setFilter(asked); setQ(''); } }, [asked, S.spaces]);
  const space = S.spaces.find(s => s.id === filter);
  const list = KINDS.filter(k => k.id < OTHER && matchKind(k, q) && (filter === 'all' || (filter === 'fav' ? S.favorites.includes(k.id) : suits(k, spaceOf(S, filter).light))));
  return <><PageHead title={t('Explore')} text={t('Search by English or Hindi name, or match a plant to your space.')}><Btn icon="Sun" onClick={() => open('spacesHelp')}>{t('Match my space')}</Btn></PageHead>
    <div className="filters"><Search hint={t('Search plants')} value={q} onChange={setQ} /><Select hint={t('Match a space')} value={filter} onChange={e => setFilter(e.target.value)} options={[['all', t('All plants')], ['fav', t('Saved plants')], ...S.spaces.map(s => [s.id, t(s.name)] as Option)]} /></div>
    <Heading compact title={space ? t('Ideas for {name}', { name: t(space.name) }) : t(filter === 'fav' ? 'Saved plants' : 'Plant library')}><TextBtn icon="BookOpen" onClick={() => open('guides')}>{t('Care guides')}</TextBtn></Heading>
    <div className="grid">{list.map(k => { const liked = S.favorites.includes(k.id); return <article className="plantCard" key={k.id}><button type="button" onClick={() => open(`guide:${k.id}`)}><Pic kind={k.id} className="cover" name={t(k.name)} /><strong>{t(k.name)}</strong><small><Icon name="Sun" size={15} />{t(LIGHTS[k.light])}</small></button><IconBtn icon="Heart" label={`${t(liked ? 'Unsave' : 'Save')} ${t(k.name)}`} aria-pressed={liked} className={`like${liked ? ' liked' : ''}`} onClick={() => void act('like', { kind: k.id })} /></article>; })}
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
