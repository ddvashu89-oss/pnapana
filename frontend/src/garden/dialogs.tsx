'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { chooseWeatherLocation } from '@/lib/weatherStore';
import { GUIDANCE, KINDS, LIGHTS, OTHER, PESTS, SOURCES, SYMPTOMS, TASKS, TIPS, TOPICS, WATER, type Task } from './data';
import { Icon, type IconName } from './icons';
import { isDue, nextInterval, plus, spaceOf, suits, upcoming, whoName, type Entry, type Plant } from './logic';
import { useGarden, type GroveMode } from './store';
import { calendarFile, download, fetchSky, findCity, skyPlace, tripText } from './share';
import { Area, Btn, Check, Empty, Field, Form, Heading, IconBtn, initials, Mini, Pic, PlantPic, plantOptions, Primary, Row, Select, TextBtn, Tip, Upload, useWords, type Option } from './ui';
import { PostCard, useShare } from './Community';
import { groveDialog } from './Grove';

/** Photos and answers carried from one dialog to the next. */
export const draft = { doctor: '', scan: '', check: { pid: '', code: '', soil: '', marks: '', note: '' } };
const MODES: Record<GroveMode, string> = { on: 'Enabled', minimal: 'Minimal', off: 'Disabled' };
const EVENT_ICONS: Record<string, IconName> = { water: 'Droplet', issue: 'Stethoscope', leaves: 'Leaf', turn: 'RotateCw', plant: 'Sprout', review: 'HeartPulse', feed: 'Flower2', soil: 'Droplets' };
const VERDICT: Record<Task, string> = { soil: 'Watering', turn: 'Pot rotation', leaves: 'Leaf check', review: 'Health follow-up' };
export { VERDICT as TASK_TITLES };

export default function Dialogs() {
  const g = useGarden();
  const { stack, close, back, notice, t } = g;
  const ref = useRef<HTMLDialogElement>(null);
  const current = stack.at(-1);
  const open = Boolean(current);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
    document.body.classList.toggle('busy', open);
  }, [open]);
  useEffect(() => { ref.current?.scrollTo(0, 0); }, [current]);
  useEffect(() => { if (notice) ref.current?.querySelector('#notice')?.scrollIntoView({ block: 'nearest' }); }, [notice]);
  const view = current ? dialogFor(current, g) : null;
  // The plant or post behind an open dialog can disappear, for example after Undo.
  useEffect(() => { if (current && !view) close(); }, [current, view, close]);
  return (
    <dialog id="popup" ref={ref} className={view?.wide ? 'wide' : ''} aria-labelledby="popTitle" onCancel={e => { e.preventDefault(); close(); }}
      onMouseDown={e => { if (e.target !== ref.current) return; const r = ref.current.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close(); }}>
      {view && <>
        <div className="modalBar">{stack.length > 1 && <IconBtn icon="ChevronLeft" label={t('Back')} onClick={back} />}<h2 id="popTitle">{view.title}</h2><IconBtn icon="X" label={t('Close')} onClick={close} /></div>
        <div className="body" key={current}>{notice && <div id="notice" role="status">{t(notice)}{/plan covers/.test(notice) && <> <Link href="/subscription" onClick={close}>{t('See plans')}</Link></>}</div>}{view.body}</div>
      </>}
    </dialog>
  );
}

type View = { title: string; body: React.ReactNode; wide?: boolean } | null;
function dialogFor(action: string, g: ReturnType<typeof useGarden>): View {
  const { S, C, t } = g;
  const [a, x = '', y = '', z = '', called = ''] = action.split(':');
  const p = S.plants.find(q => q.id === x);
  const view = (title: string, body: React.ReactNode, wide = false): View => ({ title, body, wide });
  switch (a) {
    case 'plant': return p ? view(p.name, <Profile p={p} />, true) : null;
    case 'log': return p ? view(t('Log care'), <LogForm p={p} type={y || 'water'} />) : null;
    case 'chooseLog': return view(t('Log care'), <ChoosePlant to="log" />);
    case 'assign': return view(t('Assign care'), <ChoosePlant to="plan" />);
    case 'add': return view(t('Add plant'), <PlantForm kind={x} space={y} fromScan={z === 'scan'} called={decodeURIComponent(called)} />);
    case 'edit': return p ? view(t('Edit plant'), <PlantForm p={p} />) : null;
    case 'remove': return p ? view(t('Remove plant?'), <div className="stack"><p>{t('Remove {name} and its journal entries from this garden?', { name: p.name })}</p><Btn className="btn danger" icon="Trash2" onClick={() => g.removeLater('plant_remove', { id: p.id }, t('Plant removed'))}>{t('Remove plant')}</Btn><Btn onClick={g.back}>{t('Cancel')}</Btn></div>) : null;
    case 'plan': return p ? view(t('Care plan'), <PlanForm p={p} />) : null;
    case 'space': return S.spaces.some(s => s.id === x) ? view(t(spaceOf(S, x).name), <SpaceView id={x} />) : null;
    case 'spaceEdit': return view(x ? t('Edit space') : t('New space'), <SpaceForm id={x} />);
    case 'schedule': return view(t('Care schedule'), <Schedule />);
    case 'task': return p ? view(y === 'soil' ? t('Check soil moisture') : y === 'review' ? t('How is it doing?') : t(TASKS[y as Task].name), <TaskView p={p} task={y as Task} />) : null;
    case 'dry': return p ? view(t('Dry soil'), <DrySoil p={p} />) : null;
    case 'group': return view(t(VERDICT[x as Task]), x === 'soil' ? <Watering /> : <GroupList task={x as Task} />);
    case 'reviewLog': return view(t('Today’s activity'), <DoneToday task={x as Task} />);
    case 'health': return view(t('Garden health'), <Health group={x} />);
    case 'doctor': return view(t('Plant Doctor'), <DoctorForm plant={x} />);
    case 'symptom': return view(t('A closer look'), <Symptom code={x} p={S.plants.find(q => q.id === y)} />);
    case 'checks': return view(t('What to check next'), <Checks />);
    case 'journal': return view(t('Growth journal'), <Journal pid={x || 'all'} />, true);
    case 'entry': return view(t('New journal entry'), S.plants.length ? <EntryForm pid={x} /> : <ChoosePlant to="entry" />);
    case 'compare': return view(t('Then & now'), S.plants.length ? <Compare pid={x} /> : <ChoosePlant to="compare" />, true);
    case 'delEntry': return view(t('Delete this entry?'), <div className="stack"><Btn className="btn danger" icon="Trash2" onClick={() => g.removeLater('entry_remove', { id: x }, t('Entry removed'))}>{t('Delete entry')}</Btn><Btn onClick={g.back}>{t('Cancel')}</Btn></div>);
    case 'account': return view(t('Your profile'), <Account />);
    case 'settings': return view(t('Profile & reminders'), <Settings />);
    case 'family': return view(t('Household'), <Family />);
    case 'trip': return view(t('Vacation mode'), <TripForm />);
    case 'tripList': return S.trip ? view(t('Vacation checklist'), <TripList />) : null;
    case 'weather': return view(t('Local weather'), <Weather />);
    case 'identify': return view(t('Scan a plant'), <Identify />, true);
    case 'guide': { const k = KINDS[+x]; return view(t(k.name), <div className="stack"><Pic kind={k.id} name={t(k.name)} className="guideImage" /><strong>{t(k.alt)}</strong><Tip icon="Sun">{t(k.about)}</Tip><Tip icon="Droplet">{t(WATER[k.moisture])}</Tip><p>{t(k.tip)}</p><Primary icon="Plus" onClick={() => g.open(`add:${k.id}`)}>{t('Add to My Garden')}</Primary></div>); }
    case 'guides': return view(t('Care guides'), <div className="stack">{TIPS.map(([name, text]) => <details key={name}><summary>{t(name)}</summary><p>{t(text)}</p></details>)}<h3>{t('Further reading')}</h3>{SOURCES.map(([name, pub, url]) => <a key={url} href={url} className="item" target="_blank" rel="noopener noreferrer"><span>{name}<small>{pub}</small></span><Icon name="ExternalLink" size={17} /></a>)}</div>);
    case 'spacesHelp': return view(t('Match my space'), <div className="stack">{S.spaces.map(s => <Row key={s.id} icon="Sun" title={t(s.name)} small={t(LIGHTS[s.light])} onClick={() => g.go(`/explore?space=${s.id}`)} />)}<Btn icon="Plus" onClick={() => g.open('spaceEdit')}>{t('Add a space')}</Btn></div>);
    case 'compose': return view(t('Create post'), <Compose topic={x} title={y} />);
    case 'thread': return C?.posts.some(q => q.id === x) ? view(t('Discussion'), <Thread id={x} reply={y} />, true) : null;
    case 'deletePost': return view(t('Delete post?'), <div className="stack"><p>{t('This also removes its replies.')}</p><Btn className="btn danger" icon="Trash2" onClick={() => void g.done('post_remove', { id: x }, t('Post deleted'))}>{t('Delete post')}</Btn><Btn onClick={g.close}>{t('Cancel')}</Btn></div>);
    case 'gamePrefs': return view(t('Gaming preferences'), <GamePrefs />);
    case 'copy': return view(t('Copy to share'), <Area label={t('Select and copy')} defaultValue={decodeURIComponent(action.slice(5))} rows={6} maxLength={undefined} readOnly />);
    case 'grove': return groveDialog(action, g);
  }
  return null;
}

/* ---------- plants ---------- */
function ChoosePlant({ to }: { to: string }) {
  const { S, open, t } = useGarden();
  return <div className="stack">{S.plants.map(p => <Btn key={p.id} className="pick" onClick={() => open(`${to}:${p.id}`)}><Mini p={p} /></Btn>)}<Btn icon="Plus" onClick={() => open('add')}>{t('Add plant')}</Btn></div>;
}
function Timeline({ log }: { log: Entry[] }) {
  const { t } = useGarden();
  const { when } = useWords();
  if (!log.length) return <Empty text={t('No activity yet.')} />;
  return <>{log.map(e => <div className="event" key={e.id}>{e.photo ? <Pic src={e.photo} /> : <Icon name={EVENT_ICONS[e.type] ?? 'ClipboardCheck'} size={20} />}<div><b>{t(e.text)}</b>{e.note && <p>{t(e.note)}</p>}<small>{when(e.day)} · {t(e.by)}</small></div></div>)}</>;
}
function Profile({ p }: { p: Plant }) {
  const { S, open, t, account } = useGarden();
  const { pretty, when, room, alt } = useWords();
  const k = KINDS[p.kind], s = spaceOf(S, p.space);
  return <div className="stack">
    <div className="profileCover"><PlantPic p={p} className="plantHero" /><div><h3>{t(k.name)}</h3><p>{alt(p)}</p><TextBtn icon="MapPin" onClick={() => open(`space:${s.id}`)}>{room(p)}</TextBtn><small>{t('Since {date}', { date: pretty(p.added, { day: 'numeric', month: 'short', year: 'numeric' }) })}</small><TextBtn icon="Pencil" onClick={() => open(`edit:${p.id}`)}>{t('Edit plant')}</TextBtn></div></div>
    <div className="flex"><Primary icon="Plus" onClick={() => open(`log:${p.id}`)}>{t('Log care')}</Primary><Btn icon="Stethoscope" onClick={() => open(`doctor:${p.id}`)}>{t('Plant Doctor')}</Btn></div>
    {p.notes && <Tip icon="NotebookPen">{p.notes}</Tip>}
    {p.issue && <Row icon="HeartPulse" title={t(p.issue)} small={`${t('Follow up')} · ${when(p.schedule.review ?? '')}`} onClick={() => open(`task:${p.id}:review`)} />}
    <Heading compact title={t('Care plan')}><TextBtn icon="SlidersHorizontal" onClick={() => open(`plan:${p.id}`)}>{t('Adjust')}</TextBtn></Heading>
    <div className="stack tight">{upcoming(S).filter(v => v.p === p && v.task !== 'review').map(({ task, date }) => <Row key={task} icon={TASKS[task].icon} title={t(TASKS[task].name)} small={(date < S.today ? t('Due now') : when(date)) + (p.assigned ? ` · ${t(p.assigned)}` : '')} onClick={() => open(`task:${p.id}:${task}`)} />)}</div>
    <details><summary>{t('Light & watering')}</summary><p>{t(k.about)}</p><p>{t(WATER[k.moisture])}</p><Tip icon="Sun">{t(suits(k, s.light) ? 'The light in this space is a match.' : 'Check the placement in this space.')} {t(s.name)} · {t(LIGHTS[s.light])}.</Tip></details>
    {account && <Link href={`/plant?id=${p.id}`} className="item"><Icon name="Sparkles" /><span><strong>{t('Full AI care plan')}</strong><small>{t('Photo scan, weather advice and plant passport')}</small></span><Icon name="ChevronRight" size={17} /></Link>}
    <Heading compact title={t('Care history')}><TextBtn icon="BookOpen" onClick={() => open(`journal:${p.id}`)}>{t('Journal')}</TextBtn></Heading>
    <Timeline log={p.log} />
    <TextBtn icon="Trash2" onClick={() => open(`remove:${p.id}`)}>{t('Remove plant')}</TextBtn>
  </div>;
}
function PlantForm({ p, kind: preset = '', space: presetSpace = '', fromScan, called }: { p?: Plant; kind?: string; space?: string; fromScan?: boolean; called?: string }) {
  const { S, t, done, open } = useGarden();
  const [photo, setPhoto] = useState(fromScan ? draft.scan : '');
  const [kind, setKind] = useState(p?.kind ?? (preset === '' ? 3 : Number(preset)));
  const [name, setName] = useState(p?.name ?? (called || t(KINDS[kind].name)));
  const [space, setSpace] = useState(p?.space || presetSpace || S.spaces[0].id);
  const [light, setLight] = useState('filtered');
  const k = KINDS[kind];
  const here = space === 'new' ? light : spaceOf(S, space).light;
  const pickKind = (next: number) => { if (name === t(KINDS[kind].name)) setName(t(KINDS[next].name)); setKind(next); };
  const save = (v: Record<string, string>) => void done('plant_save', { ...v, id: p?.id, kind, name, species: kind === OTHER ? (v.species || name) : k.alt, photo }, p ? t('Plant updated') : t('{name} added to My Garden', { name }));
  return <Form onSave={save} submit={p ? t('Save changes') : t('Add to My Garden')} after={!p && <TextBtn icon="ScanSearch" onClick={() => open('identify')}>{t('Help me identify it')}</TextBtn>}>
    <Upload text={t(p?.photo ? 'Change photo' : 'Take or upload a photo')} value={photo || p?.photo || ''} onPhoto={setPhoto} />
    <Select label={t('Plant type')} value={kind} onChange={e => pickKind(Number(e.target.value))} options={KINDS.map(q => [q.id, t(q.name)] as Option)} />
    {kind === OTHER && <Field label={t('Species, if you know it')} name="species" defaultValue={p?.kind === OTHER ? p.species : ''} maxLength={100} />}
    <Field label={t('Name')} value={name} onChange={e => setName(e.target.value)} required maxLength={34} />
    <Select label={t('Where does it live?')} name="space" value={space} onChange={e => setSpace(e.target.value)} options={[...S.spaces.map(s => [s.id, t(s.name)] as Option), ['new', t('+ New space')]]} />
    {space === 'new' && <div id="newRoom"><Field label={t('Space name')} name="newRoomName" required maxLength={32} /><Select label={t('Light')} name="light" value={light} onChange={e => setLight(e.target.value)} options={Object.entries(LIGHTS).map(([v, l]) => [v, t(l)] as Option)} /></div>}
    <Tip icon="Sun">{suits(k, here as never) && `${t('This light looks suitable.')} `}{t(k.about)}</Tip>
    <Field label={t('Plant birthday or date added')} name="added" type="date" defaultValue={p?.added ?? S.today} required max={S.today} />
    {!p && <Field label={t('Last watered (optional)')} name="watered" type="date" max={S.today} />}
    <Area label={t('Notes (optional)')} name="notes" defaultValue={p?.notes} placeholder={t('Pot size, favourite spot, care tips…')} />
  </Form>;
}
function PlanForm({ p }: { p: Plant }) {
  const { S, t, done } = useGarden();
  return <Form submit={t('Save plan')} onSave={v => void done('plan', { ...v, id: p.id }, t('Care plan saved'))}>
    <Mini p={p} />
    <Field label={t('Days between soil checks')} name="days" type="number" min={1} max={90} required defaultValue={p.days} />
    <Select label={t('Caregiver')} name="assigned" defaultValue={p.assigned} options={[['', t('Anyone')], ...S.family.map(f => [f.name, t(f.name)] as Option)]} />
    {(Object.keys(TASKS) as Task[]).filter(k => k !== 'review' || p.issue).map(k => <Field key={k} label={`${t('Next')} · ${t(VERDICT[k])}`} name={k} type="date" min={S.today} required={k === 'soil' || k === 'review'} defaultValue={p.schedule[k] ? (p.schedule[k]! < S.today ? S.today : p.schedule[k]) : ''} />)}
    <Tip>{t('Soil reminders are checks. Clear a leaf or rotation date to turn off that routine.')}</Tip>
  </Form>;
}
function LogForm({ p, type }: { p: Plant; type: string }) {
  const { S, t, done } = useGarden();
  const types = [['water', 'Watered'], ['feed', 'Fertilised'], ['turn', 'Rotated the pot'], ['leaves', 'Inspected leaves'], ['repot', 'Repotted'], ['note', 'Care note']];
  return <Form submit={t('Save activity')} onSave={v => void done('log', { ...v, id: p.id }, t('Care logged for {name}', { name: p.name }))}>
    <Mini p={p} />
    <Select label={t('Activity')} name="type" defaultValue={type} options={types.map(([v, l]) => [v, t(l)] as Option)} />
    <Select label={t('Cared for by')} name="member" defaultValue={whoName(S)} options={S.family.map(f => [f.name, t(f.name)] as Option)} />
    <Field label={t('When')} name="date" type="date" defaultValue={S.today} required min={p.added} max={S.today} />
    <Area label={t('Note (optional)')} name="note" />
  </Form>;
}

/* ---------- spaces ---------- */
function SpaceView({ id }: { id: string }) {
  const { S, open, t, go } = useGarden();
  const s = spaceOf(S, id);
  return <div className="stack"><Tip icon="Sun">{[t(s.direction), t(LIGHTS[s.light]), t('{hours} of sun', { hours: t(s.hours) }), t(s.outside), t(s.air)].join(' · ')}</Tip>
    <div className="flex"><Primary icon="Plus" onClick={() => open(`add::${id}`)}>{t('Add plant')}</Primary><Btn icon="Pencil" onClick={() => open(`spaceEdit:${id}`)}>{t('Edit space')}</Btn></div>
    {S.plants.filter(p => p.space === id).map(p => <Btn key={p.id} className="pick" onClick={() => open(`plant:${p.id}`)}><Mini p={p} /></Btn>)}
    <TextBtn icon="Compass" onClick={() => go(`/explore?space=${id}`)}>{t('Find suitable plants')}</TextBtn></div>;
}
function SpaceForm({ id }: { id: string }) {
  const { S, t, done } = useGarden();
  const s = id ? spaceOf(S, id) : undefined;
  const list = (items: string[]) => items.map(v => [v, t(v)] as Option);
  const removable = s && S.spaces.length > 1 && !S.plants.some(p => p.space === s.id);
  return <Form submit={t('Save space')} onSave={v => void done('space_save', { ...v, id }, t('Space saved'))} after={removable && <TextBtn icon="Trash2" onClick={() => void done('space_remove', { id }, t('Space removed'))}>{t('Delete empty space')}</TextBtn>}>
    <Field label={t('Space name')} name="name" required maxLength={32} defaultValue={s?.name} placeholder={t('e.g. Kitchen window')} />
    <Select label={t('Light level')} name="light" defaultValue={s?.light ?? 'filtered'} options={Object.entries(LIGHTS).map(([v, l]) => [v, t(l)] as Option)} />
    <div className="flex"><Select label={t('Direct sun')} name="hours" defaultValue={s?.hours} options={list(['Under 1 hour', '1–3 hours', '3–6 hours', '6+ hours'])} /><Select label={t('Facing')} name="direction" defaultValue={s?.direction} options={list(['Not sure', 'North', 'East', 'South', 'West'])} /></div>
    <Select label={t('Rain exposure')} name="outside" defaultValue={s?.outside} options={list(['Indoors', 'Covered', 'Open to rain'])} />
    <Select label={t('Airflow')} name="air" defaultValue={s?.air} options={list(['Natural', 'Air-conditioned', 'Breezy', 'Still'])} />
  </Form>;
}

/* ---------- checks ---------- */
function useComplete() {
  const { done, open, t, S } = useGarden();
  const { when } = useWords();
  const words: Record<string, string> = { damp: 'Soil still damp', dry: 'Dry soil recorded', water: 'Watered', unsure: 'Moisture unclear', better: 'Improving', same: 'No change', worse: 'Getting worse' };
  return async (p: Plant, task: Task, outcome: string) => {
    const next = outcome === 'better' ? '' : ` · ${t('Next check')} ${when(plus(S.today, nextInterval(p, task, outcome))).toLowerCase()}`;
    const ok = await done('complete', { id: p.id, task, outcome }, t(words[outcome] ?? TASKS[task].done) + next);
    if (ok && outcome === 'worse') open(`doctor:${p.id}`);
  };
}
function TaskView({ p, task }: { p: Plant; task: Task }) {
  const { open, t, done } = useGarden();
  const { ago, when } = useWords();
  const complete = useComplete();
  const k = KINDS[p.kind];
  if (task === 'soil') {
    const last = p.log.find(l => l.type === 'water');
    return <div className="stack"><Mini p={p} /><Tip icon="Droplet">{t(WATER[k.moisture])}</Tip>{last && <p>{t('Last watered {when} by {name}.', { when: ago(last.day), name: t(last.by) })}</p>}<h3>{t('How does the soil feel?')}</h3>
      <Row icon="Sun" title={t('Dry')} small={t('Review before watering')} onClick={() => open(`dry:${p.id}`)} />
      <Row icon="Droplets" title={t('Still damp')} small={t('Log a check and leave it for now')} onClick={() => void complete(p, 'soil', 'damp')} />
      <Row icon="CircleHelp" title={t('I’m not sure')} small={t('Remind me to check tomorrow')} onClick={() => void complete(p, 'soil', 'unsure')} />
      <TextBtn icon="Check" onClick={() => open(`log:${p.id}:water`)}>{t('Already watered it? Log care')}</TextBtn></div>;
  }
  if (task === 'review') {
    const last = p.log.find(l => l.type === 'issue');
    return <div className="stack"><Mini p={p} /><Tip icon="HeartPulse"><b>{t(p.issue || 'Plant check')}</b> · {last ? when(last.day) : t('Today')}{last?.note && <><br />{t(last.note)}</>}</Tip>{last?.photo && <Pic src={last.photo} className="plantHero" />}
      <Row icon="Smile" title={t('Improving')} small={t('Close this follow-up')} onClick={() => void complete(p, 'review', 'better')} />
      <Row icon="Meh" title={t('About the same')} small={t('Check again in 3 days')} onClick={() => void complete(p, 'review', 'same')} />
      <Row icon="Frown" title={t('Getting worse')} small={t('Log the change and reopen Plant Doctor')} onClick={() => void complete(p, 'review', 'worse')} /></div>;
  }
  return <div className="stack"><Mini p={p} /><Tip icon={TASKS[task].icon}>{t(task === 'turn' ? 'If the pot gets uneven light, give it a quarter turn. Keep the same spot and check that the base is stable.' : 'Check both sides of a few leaves. Look for changes in colour, spots or insects.')}</Tip>
    <Primary icon="Check" onClick={() => void complete(p, task, 'yes')}>{t(task === 'turn' ? 'I rotated it' : 'Leaves look good')}</Primary>
    {task === 'leaves' && <Btn icon="Stethoscope" onClick={() => open(`doctor:${p.id}`)}>{t('I see a problem')}</Btn>}
    <Btn icon="Clock3" onClick={() => void done('snooze', { id: p.id, task }, t('Check moved to tomorrow'))}>{t('Remind me tomorrow')}</Btn></div>;
}
function DrySoil({ p }: { p: Plant }) {
  const { t } = useGarden();
  const complete = useComplete();
  return <div className="stack"><Mini p={p} /><Tip icon="Droplet">{t(WATER[KINDS[p.kind].moisture])}</Tip><Primary icon="Droplet" onClick={() => void complete(p, 'soil', 'water')}>{t('I watered it')}</Primary><Btn icon="Check" onClick={() => void complete(p, 'soil', 'dry')}>{t('Only log dry soil')}</Btn></div>;
}
function GroupList({ task }: { task: Task }) {
  const { S, open, t } = useGarden();
  const list = upcoming(S).filter(c => c.task === task && c.date <= S.today);
  return <div className="stack">{list.map(({ p }) => <Btn key={p.id} className="pick" onClick={() => open(`task:${p.id}:${task}`)}><Mini p={p} /></Btn>)}{!list.length && <Empty icon="CircleCheck" text={t('You’re all caught up for today.')} />}</div>;
}
function DoneToday({ task }: { task: Task }) {
  const { S, open, t } = useGarden();
  return <div className="stack">{S.plants.flatMap(p => { const e = p.log.find(l => l.day === S.today && l.task === task); return e ? [<Row key={p.id} icon="Check" title={p.name} small={t(e.text)} onClick={() => open(`plant:${p.id}`)} />] : []; })}</div>;
}
function Watering() {
  const { S, open, t, done, busy } = useGarden();
  const { count } = useWords();
  const list = upcoming(S).filter(c => c.task === 'soil' && c.date <= S.today).map(c => c.p);
  const [ids, setIds] = useState<string[]>(list.length === 1 ? [list[0].id] : []);
  const save = (action: string, outcome: string, label: string) => void done(action, { ids, task: 'soil', outcome }, `${count(ids.length, 'plant')} · ${t(label)}`);
  const off = !ids.length || busy;
  if (!list.length) return <Empty icon="CircleCheck" text={t('You’re all caught up for today.')} />;
  return <div className="stack"><p>{t('Select the pots you checked. Use the question mark for individual guidance.')}</p>
    <div className="flex"><TextBtn icon="CheckCheck" onClick={() => setIds(list.map(p => p.id))}>{t('Select all')}</TextBtn><TextBtn onClick={() => setIds([])}>{t('Clear')}</TextBtn></div>
    <div className="waterList">{list.map(p => <div className="waterLine" key={p.id}><label><input type="checkbox" checked={ids.includes(p.id)} onChange={e => setIds(e.target.checked ? [...ids, p.id] : ids.filter(i => i !== p.id))} /><Mini p={p} /></label><IconBtn icon="CircleHelp" label={t('Check {name} soil', { name: p.name })} onClick={() => open(`task:${p.id}:soil`)} /></div>)}</div>
    <small>{ids.length ? t('{n} selected', { n: ids.length }) : t('Select at least one plant')}</small>
    <div className="flex"><Primary icon="Droplet" disabled={off} onClick={() => save('bulk', 'water', 'Watered')}>{t('Watered')}</Primary><Btn icon="Droplets" disabled={off} onClick={() => save('bulk', 'damp', 'Still damp')}>{t('Still damp')}</Btn></div>
    <TextBtn icon="Clock3" disabled={off} onClick={() => save('snooze', '', 'Check tomorrow')}>{t('Check tomorrow')}</TextBtn>
    <small>{t('Only mark pots you actually watered. Unselected plants stay pending.')}</small></div>;
}
export const healthOf = (p: Plant, today: string) => (p.issue ? 'follow' : isDue(p, today) ? 'due' : 'clear');
function Health({ group }: { group: string }) {
  const { S, open, t } = useGarden();
  const { room } = useWords();
  const list = S.plants.filter(p => group === 'all' || healthOf(p, S.today) === group);
  const label = (p: Plant) => ({ follow: p.issue, clear: 'No alerts', due: 'Care due' })[healthOf(p, S.today)];
  return <div className="stack"><p>{t('Based on your saved checks and open follow-ups.')}</p>{list.map(p => <Row key={p.id} icon="Sprout" title={p.name} small={`${room(p)} · ${t(label(p))}`} onClick={() => open(`plant:${p.id}`)} />)}{!list.length && <Empty text={t('No plants in this group.')} />}</div>;
}
function Schedule() {
  const { S, open, t } = useGarden();
  const { pretty, when, room } = useWords();
  const [day, setDay] = useState(S.today);
  const found = upcoming(S).filter(q => q.date === day || (day === S.today && q.date < S.today));
  return <div className="stack"><div className="week">{Array.from({ length: 7 }, (_, i) => plus(S.today, i)).map(d => <Btn key={d} className={`day${day === d ? ' chosen' : ''}`} aria-pressed={day === d} onClick={() => setDay(d)}><small>{pretty(d, { weekday: 'short' })}</small>{Number(d.slice(-2))}</Btn>)}</div>
    <Field label={t('Choose another date')} type="date" value={day} min={S.today} onChange={e => { if (e.target.value >= S.today) setDay(e.target.value); }} />
    <h3>{when(day)}</h3>
    {found.map(({ p, task, date }) => <Row key={p.id + task} icon={TASKS[task].icon} title={`${p.name} · ${t(TASKS[task].name)}`} small={room(p) + (p.assigned ? ` · ${t(p.assigned)}` : '')} onClick={() => open(date > S.today ? `plan:${p.id}` : `task:${p.id}:${task}`)} />)}
    {!found.length && <Empty icon="CircleCheck" text={t('No checks scheduled for this date.')} />}
    <Tip>{t('Shows the next check for each routine. Each log updates the next date.')}</Tip>
    <Btn icon="CalendarPlus" disabled={!S.plants.length} onClick={() => download(calendarFile(S, t), 'Pnapana-checks.ics', 'text/calendar')}>{t('Save upcoming checks to calendar')}</Btn></div>;
}

/* ---------- Plant Doctor ---------- */
export function DoctorForm({ plant = '' }: { plant?: string }) {
  const { S, open, t } = useGarden();
  const [pid, setPid] = useState(plant || S.plants[0]?.id || '');
  const [photo, setPhoto] = useState('');
  useEffect(() => { draft.doctor = ''; }, []);
  return <div className="stack">
    {S.plants.length > 0 && <Select label={t('Which plant needs help?')} value={pid} onChange={e => setPid(e.target.value)} options={[...plantOptions(S, t), ['', t('Another plant')]]} />}
    <Upload text={t('Add a photo for comparison')} value={photo} onPhoto={v => { draft.doctor = v; setPhoto(v); }} />
    <h3>{t('What are you seeing?')}</h3>
    <div className="two">{SYMPTOMS.map(([code, name, icon]) => <Btn key={code} className="choice" icon={icon} onClick={() => open(`symptom:${code}:${pid}`)}>{t(name)}</Btn>)}</div>
    <small>{t('Guidance is based on your answers. A photo is saved only when you start a follow-up.')}</small></div>;
}
function Symptom({ code, p }: { code: string; p?: Plant }) {
  const { S, open, t } = useGarden();
  const { ago, room } = useWords();
  const last = p?.log.find(l => l.type === 'water');
  const soils = ['Not sure', 'Dry', 'Slightly damp', 'Wet for several days'];
  const marks: [string, string][] = [['none', 'Nothing obvious'], ['web', 'Fine webs or speckles'], ['sticky', 'Sticky patches'], ['cotton', 'White, cotton-like spots']];
  return <Form submit={t('See suggested checks')} onSave={v => { draft.check = { pid: p?.id ?? '', code, soil: v.soil, marks: v.marks, note: v.note }; open('checks'); }}>
    {p && <Mini p={p} small={t(SYMPTOMS.find(x => x[0] === code)![1])} />}
    {p && last && <Tip icon="History">{t('Last watered {when}', { when: ago(last.day) })} · {room(p)} · {t(LIGHTS[spaceOf(S, p.space).light])}</Tip>}
    <Select label={t('How does the soil feel?')} name="soil" options={soils.map(v => [v, t(v)] as Option)} />
    <Select label={t('Anything on the leaves?')} name="marks" options={marks.map(([v, l]) => [v, t(l)] as Option)} />
    <Area label={t('More details (optional)')} name="note" /></Form>;
}
function Checks() {
  const { S, open, replace, t, done, account } = useGarden();
  const { pretty } = useWords();
  const { pid, code, soil, marks, note } = draft.check;
  const p = S.plants.find(q => q.id === pid);
  if (!code) return null;
  const [heading, info] = GUIDANCE[code];
  const moisture = soil === 'Wet for several days' ? 'Check the pot’s drainage and empty standing water before watering again.' : soil === 'Dry' && p ? WATER[KINDS[p.kind].moisture] : 'Feel beneath the soil surface and compare with the last watering date.';
  const track = () => void done('track', { id: pid, code, photo: draft.doctor, note: [note, `${t('Soil')} · ${t(soil)}`, t(heading)].filter(Boolean).join(' · ') }, t('Follow-up saved for {date}', { date: pretty(plus(S.today, 3)) }));
  return <div className="stack">{p && <Mini p={p} />}<h3>{t(heading)}</h3><p>{t(info)}</p><Tip icon="Droplet">{t(moisture)}</Tip><Tip icon="Leaf">{t(PESTS[marks])}</Tip>
    <small>{t('These are possible causes. If damage spreads quickly, ask a local nursery for an in-person assessment.')}</small>
    {p ? <Primary icon="CalendarPlus" onClick={track}>{t('Follow up in 3 days')}</Primary> : <Primary icon="Plus" onClick={() => open('add')}>{t('Add a plant')}</Primary>}
    {account && <Link className="btn" href="/ai-doctor"><Icon name="Sparkles" size={19} />{t('Check a photo with AI')}</Link>}
    <TextBtn icon="RefreshCw" onClick={() => replace(`doctor:${pid}`)}>{t('Start over')}</TextBtn></div>;
}
const SHAPES: Record<string, number[]> = { tall: [2, 5, 10, 16], heart: [1, 3, 6, 11, 12], small: [0, 7, 8, 13, 15, 17], flower: [4, 6, 9, 14] };
function Identify() {
  const { open, t, account } = useGarden();
  const [photo, setPhoto] = useState('');
  const [shape, setShape] = useState('all');
  useEffect(() => { draft.scan = ''; }, []);
  return <div className="stack">
    <Link className="item" href={account ? '/scan' : '/login?mode=signup'}><Icon name="Sparkles" /><span><strong>{t('Identify with AI')}</strong><small>{t(account ? 'Two or three photos give you the species and a care plan' : 'Create a free account to identify a plant from photos')}</small></span><Icon name="ChevronRight" size={17} /></Link>
    <Upload text={t('Take or choose a photo')} value={photo} preview="scanPreview" onPhoto={v => { draft.scan = v; setPhoto(v); }} />
    <p>{t('Match the photo to a plant below. Choose a leaf shape to narrow the list.')}</p>
    <Select label={t('Leaf shape')} value={shape} onChange={e => setShape(e.target.value)} options={[['all', t('Show all')], ['tall', t('Upright or pointed')], ['heart', t('Broad or heart-shaped')], ['small', t('Small leaves')], ['flower', t('Flowering')]]} />
    <div className="matchGrid">{KINDS.filter(k => k.id < OTHER && (!SHAPES[shape] || SHAPES[shape].includes(k.id))).map(k => <Btn key={k.id} className="sample" onClick={() => open(`add:${k.id}::scan`)}><Pic kind={k.id} className="cover" />{t(k.name)}</Btn>)}</div>
    <Btn icon="CircleHelp" onClick={() => open(`add:${OTHER}::scan`)}>{t('Not sure yet')}</Btn>
    <small>{t('The picture list is a visual matching tool. You choose the plant type.')}</small></div>;
}

/* ---------- journal ---------- */
function Journal({ pid }: { pid: string }) {
  const { S, open, replace, t } = useGarden();
  const { when, pretty } = useWords();
  const share = useShare();
  const list = S.journal.filter(j => pid === 'all' || j.pid === pid);
  const nameOf = (id: string) => S.plants.find(p => p.id === id)?.name ?? '';
  return <div className="stack"><div className="flex"><Primary icon="Plus" onClick={() => open(`entry:${pid}`)}>{t('New entry')}</Primary><Btn icon="Images" onClick={() => open(`compare:${pid}`)}>{t('Compare')}</Btn></div>
    <Select hint={t('Plant')} value={pid} onChange={e => replace(`journal:${e.target.value}`)} options={[['all', t('All plants')], ...plantOptions(S, t)]} />
    {list.map(j => <article className="entry" key={j.id}><Pic src={j.photo} kind={j.kind} className="entryPhoto" /><div><b>{nameOf(j.pid)}</b><small>{when(j.day)} · {t(j.by)}</small><p>{t(j.note)}</p><TextBtn icon="Share2" onClick={() => share(`${nameOf(j.pid)} · ${pretty(j.day)}\n${j.note}`)}>{t('Share')}</TextBtn> <IconBtn icon="Trash2" label={t('Delete entry')} onClick={() => open(`delEntry:${j.id}`)} /></div></article>)}
    {!list.length && <Empty text={t('Start with a photo or a note about your plant.')} />}</div>;
}
function EntryForm({ pid }: { pid: string }) {
  const { S, t, act, close, open } = useGarden();
  const [photo, setPhoto] = useState('');
  return <Form submit={t('Save entry')} onSave={v => void act('entry', { ...v, photo }).then(ok => { if (ok) { close(); open(`journal:${v.plant}`); } })}>
    <Select label={t('Plant')} name="plant" defaultValue={pid === 'all' ? undefined : pid} options={plantOptions(S, t)} />
    <Upload text={t('Take or choose a photo')} value={photo} onPhoto={setPhoto} />
    <Area label={t('What changed?')} name="note" placeholder={t('A new leaf, first flowers, repotting…')} />
    <Field label={t('Date')} name="date" type="date" defaultValue={S.today} required max={S.today} /></Form>;
}
function Compare({ pid }: { pid: string }) {
  const { S, open, replace, t } = useGarden();
  const { pretty } = useWords();
  const id = S.plants.some(p => p.id === pid) ? pid : S.journal[0]?.pid || S.plants[0].id;
  const p = S.plants.find(q => q.id === id)!;
  const shots = S.journal.filter(j => j.pid === id && (j.photo || j.kind < OTHER)).map(j => ({ day: j.day, photo: j.photo, note: j.note, kind: j.kind }));
  if (p.photo) shots.push({ day: p.added, photo: p.photo, note: t('Plant profile'), kind: p.kind });
  shots.sort((a, b) => b.day.localeCompare(a.day));
  return <div className="stack"><Select label={t('Choose a plant')} value={id} onChange={e => replace(`compare:${e.target.value}`)} options={plantOptions(S, t)} />
    {shots.length >= 2 ? <div className="two">{[shots.at(-1)!, shots[0]].map((s, i) => <div key={i}><Pic src={s.photo} kind={s.kind} className="compare" /><b>{pretty(s.day)}</b><p>{t(s.note)}</p></div>)}</div> : <Tip icon="Images">{t('Add two dated photos of the same plant to see them side by side.')}</Tip>}
    <Primary icon="Camera" onClick={() => open(`entry:${id}`)}>{t('Add a photo')}</Primary></div>;
}

/* ---------- account ---------- */
const MORE: [string, string][] = [['/journal', 'Reflections and growth journal'], ['/pause', 'Lotus Trail and quiet moments'], ['/care', 'Care reminders'], ['/garden-manager', 'Plant Manager'], ['/space', 'AI plants for your space'], ['/remedies', 'Remedies'], ['/rituals', 'Rituals'], ['/rewards', 'Scratch cards and badges'], ['/buddies', 'Plant buddies'], ['/care-guide', 'Care guide'], ['/subscription', 'Your plan'], ['/settings', 'Account settings']];
const OPEN = ['/pause', '/care-guide'];
function Account() {
  const { S, open, t, account, prefs, setGrove, close, hi, go, note } = useGarden();
  const { language, setLanguage } = useLanguage();
  const { count, pretty } = useWords();
  const [admin, setAdmin] = useState(false);
  useEffect(() => { try { setAdmin(Boolean(JSON.parse(localStorage.getItem('user') || '{}').is_admin)); } catch { /* not an admin */ } }, []);
  const signOut = () => { localStorage.removeItem('user'); go('/'); note(t('You’re signed out.')); };
  return <div className="stack">
    <div className="profileIntro"><span className="avatar">{initials(t(whoName(S)))}</span><div><h3>{t(whoName(S))}</h3><small>{t(account ? 'Personal garden' : 'Sample garden')} · {count(S.plants.length, 'plant')}</small></div></div>
    {!account && <><Primary icon="Sprout" onClick={() => go('/login?mode=signup')}>{t('Create my own garden')}</Primary><Btn icon="LogIn" onClick={() => go('/login')}>{t('Sign in')}</Btn></>}
    {prefs.mode !== 'off' && <Row icon="Flame" title={t('Streak & rewards')} small={`${count(S.streak, 'day')} · ${t('{n} points', { n: S.points })}`} onClick={() => { close(); setGrove('rewards'); }} />}
    <Row icon="SlidersHorizontal" title={t('Gaming preferences')} small={t(MODES[prefs.mode])} onClick={() => open('gamePrefs')} />
    <Row icon="People" title={t('Household')} small={t('Record who took care of each pot')} onClick={() => open('family')} />
    <Row icon="Plane" title={t('Vacation mode')} small={S.trip ? `${pretty(S.trip.start)} – ${pretty(S.trip.end)}` : t('Plan a handover')} onClick={() => open('trip')} />
    <Row icon="Settings" title={t('Profile & reminders')} onClick={() => open('settings')} />
    <Row icon="Languages" title={language === 'hi' ? 'English' : 'हिन्दी'} small={t('Change language')} onClick={() => setLanguage(hi ? 'en' : 'hi')} />
    <details><summary>{t('More in Pnapana')}</summary><div className="stack tight moreLinks">{[...(admin ? [['/admin', 'Admin panel'] as [string, string]] : []), ...MORE.filter(([href]) => account || OPEN.includes(href))].map(([href, label]) => <Link key={href} href={href} onClick={close}>{t(label)}<Icon name="ChevronRight" size={16} /></Link>)}</div></details>
    {account && <TextBtn onClick={signOut}>{t('Sign out')}</TextBtn>}
    {!account && <small>{t('This sample is saved only in this browser.')}</small>}</div>;
}
function Settings() {
  const { S, t, done, account } = useGarden();
  const save = async (v: Record<string, string>) => {
    if (!await done('settings', { ...v, remind: Boolean(v.remind) }, t('Preferences saved')) || !account) return;
    try { localStorage.setItem('user', JSON.stringify({ ...JSON.parse(localStorage.getItem('user')!), name: v.name })); } catch { /* updated at the next sign-in */ }
  };
  return <Form submit={t('Save changes')} onSave={v => void save(v)}>
    <Field label={t('Your name')} name="name" required maxLength={28} defaultValue={S.family[0].name} />
    <Field label={t('Preferred check time')} name="time" type="time" required defaultValue={S.time} />
    <Check label={t('Include reminder alerts in calendar export')} name="remind" defaultChecked={S.remind} />
    <Tip>{t('Save the upcoming checks from Schedule to your calendar. Export again after changing dates. No background alerts are sent by this file.')}</Tip></Form>;
}
function Family() {
  const { S, open, t, act, done } = useGarden();
  const [key, setKey] = useState(0);
  return <div className="stack"><p>{t('Select who is caring for the plants now.')}</p>
    {S.family.map((f, i) => <div className="between" key={f.id}><Row icon="CircleUserRound" title={t(f.name)} small={f.id === S.who ? t('Active profile') : ''} end={f.id === S.who && <Icon name="Check" />} onClick={() => void done('who', { id: f.id }, t('Logging care as {name}', { name: t(f.name) }))} />{i > 0 && <IconBtn icon="Trash2" label={t('Remove {name}', { name: f.name })} onClick={() => void act('member_remove', { id: f.id })} />}</div>)}
    <Form key={key} submit={t('Add member')} onSave={v => void act('member_add', { name: v.member }).then(ok => ok && setKey(n => n + 1))}><Field label={t('Add someone')} name="member" maxLength={28} required placeholder={t('Name')} /></Form>
    <Btn icon="ClipboardList" onClick={() => open('assign')}>{t('Assign plant care')}</Btn>
    <Tip>{t('Use a plant’s care plan to assign a person. These are names in your garden, not separate logins.')}</Tip></div>;
}
function TripForm() {
  const { S, t, act, open, replace, removeLater } = useGarden();
  const r = S.trip;
  return <Form submit={t('Save & view checklist')} onSave={v => void act('trip_save', v).then(ok => ok && replace('tripList'))}
    after={r && <><TextBtn icon="ClipboardList" onClick={() => open('tripList')}>{t('View checklist')}</TextBtn><Btn icon="Trash2" onClick={() => removeLater('trip_end', {}, t('Vacation plan removed'))}>{t('Remove plan')}</Btn></>}>
    <div className="flex"><Field label={t('Leaving')} name="start" type="date" required defaultValue={r?.start ?? plus(S.today, 1)} /><Field label={t('Returning')} name="end" type="date" required min={S.today} defaultValue={r?.end ?? plus(S.today, 5)} /></div>
    <Field label={t('Who will take care of your plants?')} name="caretaker" required maxLength={32} defaultValue={r?.caretaker ?? S.family[1]?.name ?? ''} />
    <Area label={t('Handover notes')} name="notes" defaultValue={r?.notes} placeholder={t('Where to find the watering can…')} />
    <Tip>{t('Create a checklist with rooms, next checks and care notes. You can share it yourself.')}</Tip></Form>;
}
function TripList() {
  const { S, t } = useGarden();
  const words = useWords();
  const share = useShare();
  const text = tripText(S, { t, ...words });
  return <div className="stack"><pre>{text}</pre><div className="flex"><Btn icon="Download" onClick={() => download(text, 'Pnapana-vacation.txt')}>{t('Download')}</Btn><Primary icon="Share2" onClick={() => share(text)}>{t('Share')}</Primary></div></div>;
}
function Weather() {
  const { S, t, close, note } = useGarden();
  const [status, setStatus] = useState('');
  const look = async (name: string) => {
    setStatus(t('Looking up the forecast…'));
    try {
      const city = await findCity(name);
      if (!city) { setStatus(t('City not found. Try another spelling.')); return; }
      await fetchSky({ place: city.place, lat: city.lat, lon: city.lon }, S.today);
      void chooseWeatherLocation({ city: city.place, lat: city.lat, lon: city.lon, region: city.region, country: city.country });
      close();
      note(t('Forecast updated for {name}', { name: city.place }));
    } catch { setStatus(t('Weather is unavailable. Your current card is unchanged.')); }
  };
  return <><Form submit={t('Update forecast')} onSave={v => void look(v.city)}><Field label={t('Town or city')} name="city" required maxLength={64} defaultValue={skyPlace().place} /><Tip>{t('Look up a three-day forecast using Open-Meteo. Only the city you enter is sent.')}</Tip></Form><div aria-live="polite" className="status-line">{status}</div></>;
}

/* ---------- community ---------- */
const CHALLENGES = ['A new leaf', 'My small-space garden', 'My favourite window plant', 'My rescue story'];
function Compose({ topic, title }: { topic: string; title: string }) {
  const { t, act, close, note, go, account } = useGarden();
  const [photo, setPhoto] = useState('');
  return <Form submit={t('Create post')} onSave={v => void act('post', { ...v, photo }).then(ok => { if (!ok) return; close(); go('/community'); note(t(account ? 'Post shared' : 'Post saved to the sample feed')); })}>
    <Select label={t('Topic')} name="topic" defaultValue={topic || 0} options={TOPICS.map((n, i) => [i, t(n)] as Option)} />
    <Field label={t('Title')} name="title" maxLength={120} required placeholder={t('What would you like to share?')} defaultValue={title ? t(CHALLENGES[+title]) : ''} />
    <Area label={t('Details')} name="body" maxLength={2000} placeholder={t('Tell us about the plant and its surroundings.')} />
    <Upload text={t('Add a photo')} value={photo} onPhoto={setPhoto} />
    <small>{t(account ? 'Everyone signed in to Pnapana can see your post with your first name.' : 'This sample feed is saved in your browser. Nothing is posted publicly.')}</small></Form>;
}
function Thread({ id, reply }: { id: string; reply: string }) {
  const { C, t, act, open, replace } = useGarden();
  const [sent, setSent] = useState(0);
  const p = C!.posts.find(x => x.id === id)!;
  const target = p.replies.find(r => r.id === reply);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (reply) box.current?.querySelector('textarea')?.focus(); }, [reply]);
  const branch = (parent = '') => p.replies.filter(r => r.parent === parent).map(r => <div className="response" key={r.id}><b>{r.author}</b><p>{r.text}</p><TextBtn icon="MessageCircle" onClick={() => replace(`thread:${id}:${r.id}`)}>{t('Reply')}</TextBtn>{r.mine && <TextBtn icon="Trash2" onClick={() => void act('reply_remove', { id: r.id })}>{t('Delete')}</TextBtn>}{branch(r.id)}</div>);
  return <><PostCard p={p} full onReply={() => { box.current?.querySelector('textarea')?.focus(); }} onDelete={() => open(`deletePost:${id}`)} />
    <div ref={box} key={sent}><Form submit={t('Post reply')} onSave={v => void act('reply', { id, parent: target?.id ?? '', text: v.message }).then(ok => ok && setSent(n => n + 1))}><Area label={target ? t('Reply to {name}', { name: target.author }) : t('Add a reply')} name="message" required placeholder={t('Share an observation…')} /></Form></div>{branch()}</>;
}

/* ---------- Grove preferences ---------- */
function GamePrefs() {
  const { t, prefs, setPrefs, close, note, S, act, account } = useGarden();
  const [mode, setMode] = useState(prefs.mode);
  const text: Record<GroveMode, string> = { on: 'Show the floating island and both header shortcuts.', minimal: 'Only the streak and points icons open Grove.', off: 'Hide games, streaks and points. Your rewards stay saved.' };
  return <form className="stack" id="grovePreferences" onSubmit={e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget), reset = f.has('reset') || mode !== prefs.mode;
    setPrefs({ mode, dots: f.has('dots') || mode !== 'on', auto: f.has('auto') || mode !== 'on', ...(reset ? { height: 1, docked: false, visits: 0, moved: false } : {}) });
    if (account && f.has('league') !== S.grove.league) void act('league', { show: f.has('league') });
    close(); note(t('Gaming preferences saved'));
  }}>
    <fieldset className="stack tight"><legend>{t('How should Pnapana Grove appear?')}</legend>{(Object.keys(MODES) as GroveMode[]).map(k => <label className="modeChoice" key={k}><input type="radio" name="mode" value={k} checked={mode === k} onChange={() => setMode(k)} /><span>{t(MODES[k])}<small>{t(text[k])}</small></span></label>)}</fieldset>
    {mode === 'on' && <div className="stack" id="gameExtras"><Check label={t('Show a gold dot for an unclaimed daily gift')} name="dots" defaultChecked={prefs.dots} /><Check label={t('Minimise after three days of visits without playing')} name="auto" defaultChecked={prefs.auto} /><small>{t('Drag the island up or down. Hold it to tuck it into the edge. Tap the small tab to bring it back.')}</small><Check label={t('Reset island size and position')} name="reset" /></div>}
    {account && <Check label={t('Show my first name in the weekly league')} name="league" defaultChecked={S.grove.league} />}
    <button className="btn solid" type="submit">{t('Save preferences')}</button></form>;
}
