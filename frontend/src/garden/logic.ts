import { KINDS, OTHER, SYMPTOMS, TASKS, type Light, type Moisture, type Task } from './data';

export type Entry = { id: string; day: string; type: string; text: string; note: string; by: string; photo?: string; task?: string; outcome?: string };
export type Plant = { id: string; name: string; species: string; kind: number; space: string; added: string; days: number; schedule: Partial<Record<Task, string>>; log: Entry[]; issue: string; photo: string; notes: string; assigned: string; fav: boolean };
export type Space = { id: string; name: string; light: Light; hours: string; direction: string; outside: string; air: string };
export type Trip = { start: string; end: string; caretaker: string; notes: string };
export type JournalEntry = { id: string; pid: string; kind: number; photo: string; day: string; note: string; by: string };
export type Reply = { id: string; author: string; text: string; parent: string; mine: boolean };
export type Post = { id: string; t: number; author: string; title: string; text: string; kind: number | null; photo: string; votes: number; vote: number; time: number; mine: boolean; replies: Reply[] };
export type Community = { posts: Post[]; joined: number[]; saved: string[] };
export type Grove = { stamps: number[]; unlocked: string[]; theme: string; scores: { pairs?: number; tiles?: number }; league: boolean };
export type Garden = {
  today: string; plants: Plant[]; spaces: Space[]; family: { id: string; name: string }[]; who: string; time: string; remind: boolean; trip: Trip | null;
  journal: JournalEntry[]; favorites: number[]; points: number; streak: number; lastDay: string; rewards: { day: string; code: string; pts: number }[]; posted: boolean; grove: Grove;
};
export type Payload = Record<string, unknown>;
export type Result = { id?: string; undo?: string; gain?: number; stamp?: number | null };

/* ---------- dates ---------- */
const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function plus(day: string, n: number) { const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
export const mondayOf = (day: string) => plus(day, -((new Date(day + 'T12:00').getDay() + 6) % 7));
const newId = () => Math.random().toString(36).slice(2, 12);

/* ---------- care rules (same as garden_helper.php) ---------- */
export function nextInterval(p: Plant, task: string, outcome = '') {
  if (task === 'leaves') return 7;
  if (task === 'turn') return 14;
  if (task === 'review') return 3;
  if (outcome === 'damp') return Math.min(p.days, KINDS[p.kind].moisture === 'dry' ? 4 : 2);
  if (outcome === 'unsure' || outcome === 'dry') return 1;
  return p.days;
}
export function matchKind(k: { name: string; alt: string; aliases: string }, q: string) {
  const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[\s’'.,-]/g, '');
  return norm(`${k.name} ${k.alt} ${k.aliases}`).includes(norm(q));
}
export function suits(k: { id: number; light: Light }, light?: Light) {
  if (!light) return true;
  if (light === 'filtered') return k.light === 'filtered' || k.light === 'soft';
  if (light === 'soft') return k.light === 'soft' || k.id === 1;
  return k.light === light;
}
export type Check = { p: Plant; task: Task; date: string };
export const upcoming = (S: Garden): Check[] => S.plants.flatMap(p => (Object.entries(p.schedule) as [Task, string][]).map(([task, date]) => ({ p, task, date }))).sort((a, b) => a.date.localeCompare(b.date));
export const isDue = (p: Plant, today: string) => Object.values(p.schedule).some(d => d <= today);
export const nextDate = (p: Plant) => Object.values(p.schedule).sort()[0];
export const spaceOf = (S: Garden, id: string) => S.spaces.find(s => s.id === id) || S.spaces[0];
export const whoName = (S: Garden) => S.family.find(f => f.id === S.who)?.name || S.family[0].name;
export const streakOf = (S: Garden) => (S.lastDay >= plus(S.today, -1) ? S.streak : 0);
export const collected = (S: Garden) => [...new Set([...S.grove.stamps, ...S.plants.map(p => p.kind).filter(k => k < OTHER)])];
export const earned = (S: Garden, code: string) => S.rewards.some(r => r.code === code && r.day === S.today);

/* ---------- Grove ---------- */
export const GAMES = ['leaf', 'pairs', 'care', 'tiles', 'myth'] as const;
export type Game = (typeof GAMES)[number];
export const SKINS: Record<string, [string, number]> = { day: ['Meadow', 0], dusk: ['Sunset', 40], night: ['Moonlight', 60] };
export const dayIndex = (today: string) => Math.floor(Date.parse(today) / 86400000);
export const todayGame = (today: string): Game => GAMES[(((dayIndex(today) - dayIndex('2027-01-01')) % 5) + 5) % 5];

/* ---------- the sample garden ---------- */
export function sampleGarden(): Garden {
  const today = ymd(), d = (n: number) => plus(today, n);
  const spaces: Space[] = [
    { id: '1', name: 'Living room', light: 'filtered', hours: '1–3 hours', air: 'Air-conditioned', outside: 'Indoors', direction: 'East' },
    { id: '2', name: 'Balcony', light: 'sun', hours: '3–6 hours', air: 'Breezy', outside: 'Covered', direction: 'East' },
    { id: '3', name: 'Bedroom', light: 'soft', hours: 'Under 1 hour', air: 'Air-conditioned', outside: 'Indoors', direction: 'North' },
  ];
  const plants = ([[3, 1, 3], [0, 2, 1], [6, 3, 4], [1, 1, 2], [2, 3, 5], [5, 2, 4]] as const).map(([kind, space, last], i): Plant => {
    const k = KINDS[kind];
    const schedule: Plant['schedule'] = { soil: d([0, 3, 5].includes(i) ? 0 : Math.max(1, k.days - last)), leaves: d(4 + i) };
    if (i === 1) schedule.turn = today;
    if (i === 2) schedule.review = today;
    const log: Entry[] = [
      { id: newId(), day: d(-last), type: 'water', text: 'Watered', note: '', by: i === 1 ? 'Mum' : 'You' },
      { id: newId(), day: d(-40 - i * 5), type: 'plant', text: 'Added to My Garden', note: '', by: 'You' },
    ];
    if (i === 1) log.splice(1, 0, { id: newId(), day: d(-14), type: 'turn', text: 'Rotated the pot', note: '', by: 'You' });
    if (i === 2) log.unshift({ id: newId(), day: d(-3), type: 'issue', text: 'Yellow leaves', note: 'Two lower leaves are turning yellow.', by: 'You' });
    return { id: 'p' + i, name: k.name, species: k.alt, kind, space: String(space), added: d(-40 - i * 5), days: k.days, schedule, log, issue: i === 2 ? 'Yellow leaves' : '', photo: '', notes: '', assigned: '', fav: false };
  });
  const journal = ([['A new leaf unfurled', 0, 2], ['First flowers!', 2, 9], ['New growth on the vine', 3, 13]] as const)
    .map(([note, i, n]) => ({ id: newId(), pid: 'p' + i, kind: plants[i].kind, photo: '', note, day: d(-n), by: 'You' }));
  return { today, plants, spaces, family: [{ id: '0', name: 'You' }, { id: '1', name: 'Mum' }], who: '0', time: '08:30', remind: true, trip: null, journal, favorites: [], points: 85, streak: 4, lastDay: d(-1), rewards: [], posted: false, grove: { stamps: [], unlocked: ['day'], theme: 'day', scores: {}, league: true } };
}
export function sampleFeed(): Community {
  const list: [number, string, string, string, number | null, number, string[]][] = [
    [0, 'Aanya S.', 'My Monstera finally put out a split leaf!', 'Six months in a rental with one bright window. I took this photo today. How long did your first split leaf take?', 3, 64, ['Mine took almost a year. The day it happened I sent a photo to everyone I knew.', 'Is that an east-facing window?']],
    [2, 'Kabir M.', 'Is my peace lily getting too much afternoon sun?', 'The tips closest to the glass have gone brown, but the rest look fine. Has anyone had this happen in a west-facing room?', 6, 27, ['I would compare the leaves on both sides of the pot. Did you move it recently?']],
    [1, 'Prisha K.', 'Balcony growers, how do you organise small spaces?', 'I have just enough floor space for four pots. I’m thinking about a narrow tiered stand for herbs.', null, 18, ['I kept the top shelf for my tulsi. I can still reach the pots behind it.']],
    [3, 'Arjun N.', 'My first hibiscus bloom of the season', 'This is why I take a photo of the balcony every weekend.', 4, 43, ['That colour is beautiful!']],
    [4, 'Meera V.', 'A watering trick for shared flats', 'We put the watering can on a different shelf once someone has watered the pots. Now we also leave a quick note with the plant names.', null, 15, []],
    [0, 'Dev P.', 'What’s your favourite low-light plant?', 'I have room for one pot beside my desk. I’m deciding between a snake plant and a ZZ plant.', 2, 22, ['My ZZ plant has been a very patient desk companion.']],
  ];
  return {
    joined: [], saved: [],
    posts: list.map(([t, author, title, text, kind, votes, replies], i) => ({
      id: 's' + i, t, author, title, text, kind, photo: '', votes, vote: 0, mine: false, time: Date.now() - (i + 1) * 3600000,
      replies: replies.map((r, j) => ({ id: `s${i}r${j}`, author: ['Neha R.', 'Ishaan B.'][j], text: r, parent: '', mine: false })),
    })),
  };
}

/* ---------- changes ----------
   Applies one action to a copy of the garden. The sample garden is saved from this;
   a signed-in garden uses it only to show a change before the server confirms it. */
export class ActionError extends Error {}

export function applyAction(garden: Garden, feed: Community, action: string, d: Payload): { S: Garden; C: Community; result: Result } {
  const S: Garden = structuredClone(garden), C: Community = structuredClone(feed), result: Result = {};
  const today = S.today, by = whoName(S);
  const s = (k: string) => String(d[k] ?? '').trim();
  const fail = (message: string): never => { throw new ActionError(message); };
  const plant = (id: unknown) => S.plants.find(p => p.id === String(id)) ?? fail('This plant is no longer in your garden.');
  const post = () => C.posts.find(p => p.id === s('id')) ?? fail('This post is no longer available.');
  const toggle = <T,>(list: T[], x: T) => { const i = list.indexOf(x); if (i < 0) list.push(x); else list.splice(i, 1); };
  const log = (p: Plant, text: string, type: string, extra: Partial<Entry> = {}) => {
    p.log.unshift({ id: newId(), day: today, text, type, note: '', by, ...extra });
    p.log.sort((a, b) => b.day.localeCompare(a.day));
  };
  const reward = (code: string, pts: number) => {
    if (S.rewards.some(r => r.code === code && r.day === today)) return 0;
    if (S.lastDay !== today) { S.streak = S.lastDay === plus(today, -1) ? S.streak + 1 : 1; S.lastDay = today; }
    S.points += pts;
    S.rewards.unshift({ day: today, code, pts });
    return pts;
  };
  const stamp = (preferred = -1) => {
    const missing = KINDS.slice(0, OTHER).map(k => k.id).filter(k => !collected(S).includes(k));
    if (!missing.length) return null;
    const hit = missing.includes(preferred) ? preferred : missing[Math.floor(Math.random() * missing.length)];
    S.grove.stamps.unshift(hit);
    return hit;
  };
  const record = (p: Plant, task: Task, outcome: string) => {
    const words: Record<string, string> = { damp: 'Soil still damp', dry: 'Dry soil recorded', water: 'Watered', unsure: 'Moisture unclear', better: 'Improving', same: 'No change', worse: 'Getting worse' };
    let wait = nextInterval(p, task, outcome);
    if (outcome === 'damp' && p.log.find(l => l.task === 'soil')?.outcome === 'damp') wait = Math.min(p.days + 1, wait + 1);
    const note = task === 'review' ? p.issue : '';
    if (outcome === 'better') { delete p.schedule.review; p.issue = ''; } else p.schedule[task] = plus(today, wait);
    log(p, words[outcome] || TASKS[task].done, outcome === 'water' ? 'water' : task, { task, outcome, note });
  };

  switch (action) {
    case 'plant_save': {
      const kind = Number(d.kind), name = s('name');
      let space = s('space');
      if (!name) fail('Fill in all required fields.');
      if (space === 'new') {
        const roomName = s('newRoomName');
        if (!roomName) fail('Fill in all required fields.');
        if (S.spaces.some(x => x.name.toLowerCase() === roomName.toLowerCase())) fail('Select the existing space from the list.');
        space = newId();
        S.spaces.push({ id: space, name: roomName, light: s('light') as Light, direction: 'Not sure', hours: 'Under 1 hour', outside: 'Indoors', air: 'Natural' });
      }
      const base = { kind, name, species: s('species'), space, added: s('added'), notes: s('notes') };
      if (d.id) {
        const p = plant(d.id);
        if (p.space !== space || p.kind !== kind) {
          p.schedule.soil = today;
          log(p, 'Care plan updated', 'plant', { note: spaceOf(S, space).name });
          if (p.kind !== kind) p.days = KINDS[kind].days;
        }
        Object.assign(p, base);
        if (d.photo) p.photo = s('photo');
        result.id = p.id;
      } else {
        const days = KINDS[kind].days, watered = s('watered');
        const p: Plant = { ...base, id: newId(), photo: s('photo'), days, log: [], assigned: '', issue: '', fav: false, schedule: { soil: watered ? plus(watered, days) : today, leaves: plus(today, 7) } };
        log(p, 'Added to My Garden', 'plant', { day: p.added });
        if (watered) log(p, 'Watered', 'water', { day: watered });
        S.plants.unshift(p);
        reward('plant', 10);
        result.id = p.id;
      }
      break;
    }
    case 'plant_remove': S.plants = S.plants.filter(p => p.id !== s('id')); S.journal = S.journal.filter(j => j.pid !== s('id')); break;
    case 'fav': { const p = plant(d.id); p.fav = !p.fav; break; }
    case 'plan': {
      const p = plant(d.id);
      p.days = Number(d.days); p.assigned = s('assigned');
      (Object.keys(TASKS) as Task[]).forEach(t => { if (t === 'review' && !p.issue) return; if (s(t)) p.schedule[t] = s(t); else delete p.schedule[t]; });
      break;
    }
    case 'complete': case 'bulk': {
      const ids = (d.ids as string[]) ?? [s('id')];
      ids.forEach(id => record(plant(id), (s('task') || 'soil') as Task, s('outcome')));
      reward('care', 5);
      break;
    }
    case 'snooze': ((d.ids as string[]) ?? [s('id')]).forEach(id => { plant(id).schedule[(s('task') || 'soil') as Task] = plus(today, 1); }); break;
    case 'log': {
      const p = plant(d.id), type = s('type'), date = s('date');
      const task = type === 'water' ? 'soil' : type;
      const isTask = task in TASKS, previous = p.log.find(l => l.type === type);
      if (isTask && (!previous || previous.day <= date)) p.schedule[task as Task] = plus(date, nextInterval(p, task));
      log(p, ({ water: 'Watered', feed: 'Fertilised', turn: 'Rotated the pot', leaves: 'Inspected leaves', repot: 'Repotted', note: 'Care note' } as Record<string, string>)[type], type,
        { day: date, note: s('note'), by: s('member') || by, ...(isTask && date === today ? { task } : {}) });
      if (isTask && date === today) reward('care', 5);
      break;
    }
    case 'track': {
      const p = plant(d.id);
      p.issue = SYMPTOMS.find(x => x[0] === s('code'))![1];
      p.schedule.review = plus(today, 3);
      log(p, p.issue, 'issue', { photo: s('photo'), note: s('note') });
      reward('care', 5);
      break;
    }
    case 'space_save': {
      const name = s('name');
      if (!name) fail('Fill in all required fields.');
      if (S.spaces.some(x => x.name.toLowerCase() === name.toLowerCase() && x.id !== s('id'))) fail('Choose a different space name.');
      const v = { name, light: s('light') as Light, hours: s('hours'), direction: s('direction'), outside: s('outside'), air: s('air') };
      if (d.id) Object.assign(spaceOf(S, s('id')), v); else S.spaces.push({ ...v, id: newId() });
      break;
    }
    case 'space_remove': S.spaces = S.spaces.filter(x => x.id !== s('id')); break;
    case 'member_add':
      if (S.family.some(f => f.name.toLowerCase() === s('name').toLowerCase())) fail('This name is already in your household.');
      S.family.push({ id: newId(), name: s('name') });
      break;
    case 'member_remove': {
      const gone = S.family.find(f => f.id === s('id'));
      S.family = S.family.filter(f => f.id !== s('id'));
      S.plants.forEach(p => { if (p.assigned === gone?.name) p.assigned = ''; });
      if (S.who === s('id')) S.who = S.family[0].id;
      break;
    }
    case 'who': S.who = s('id'); break;
    case 'settings':
      if (S.family.slice(1).some(f => f.name.toLowerCase() === s('name').toLowerCase())) fail('This name is already in your household.');
      S.plants.forEach(p => { if (p.assigned === S.family[0].name) p.assigned = s('name'); });
      S.family[0].name = s('name'); S.time = s('time'); S.remind = Boolean(d.remind);
      break;
    case 'trip_save':
      if (s('end') < s('start') || s('end') < today) fail('Please check the return date.');
      S.trip = { start: s('start'), end: s('end'), caretaker: s('caretaker'), notes: s('notes') };
      break;
    case 'trip_end': S.trip = null; break;
    case 'entry': {
      if (!d.photo && !s('note')) fail('Add a photo or write a note first.');
      const p = plant(d.plant);
      result.id = newId();
      S.journal.unshift({ id: result.id, pid: p.id, kind: p.kind, photo: s('photo'), note: s('note') || 'Growth photo', day: s('date'), by });
      S.journal.sort((a, b) => b.day.localeCompare(a.day));
      log(p, 'Journal entry', 'note', { day: s('date'), note: s('note') });
      reward('entry', 5);
      break;
    }
    case 'entry_remove': S.journal = S.journal.filter(j => j.id !== s('id')); break;
    case 'like': toggle(S.favorites, Number(d.kind)); break;
    case 'gift':
      if (earned(S, 'grove_box')) fail('Your next gift arrives tomorrow.');
      result.stamp = stamp();
      result.gain = reward('grove_box', result.stamp === null ? 10 : 5);
      break;
    case 'game': {
      const game = s('game') as Game, moves = Number(d.moves) || 0;
      if (moves && (game === 'pairs' || game === 'tiles')) S.grove.scores[game] = Math.min(S.grove.scores[game] || Infinity, moves);
      result.gain = reward('grove_' + game, game === todayGame(today) ? 15 : 5);
      result.stamp = result.gain ? stamp(Number(d.plant)) : null;
      break;
    }
    case 'theme': {
      const theme = s('theme');
      if (!S.grove.unlocked.includes(theme)) {
        if (S.points < SKINS[theme][1]) fail('You need more points to unlock this theme.');
        S.points -= SKINS[theme][1];
        S.grove.unlocked.push(theme);
      }
      S.grove.theme = theme;
      break;
    }
    case 'league': S.grove.league = Boolean(d.show); break;
    case 'post':
      if (!s('title')) fail('Fill in all required fields.');
      result.id = newId();
      C.posts.unshift({ id: result.id, t: Number(d.topic), author: by, title: s('title'), text: s('body'), kind: null, photo: s('photo'), votes: 0, vote: 1, time: Date.now(), mine: true, replies: [] });
      S.posted = true;
      reward('post', 15);
      break;
    case 'post_remove': C.posts = C.posts.filter(p => p.id !== s('id')); break;
    case 'reply': post().replies.push({ id: newId(), author: by, text: s('text'), parent: s('parent'), mine: true }); break;
    case 'reply_remove': {
      const p = C.posts.find(x => x.replies.some(r => r.id === s('id')));
      if (!p) break;
      const gone = new Set([s('id')]);
      p.replies.forEach(r => { if (gone.has(r.parent)) gone.add(r.id); });
      p.replies = p.replies.filter(r => !gone.has(r.id));
      break;
    }
    case 'vote': post().vote = Number(d.vote); break;
    case 'bookmark': toggle(C.saved, s('id')); break;
    case 'join': toggle(C.joined, Number(d.topic)); break;
    default: fail('This action is not available.');
  }
  return { S, C, result };
}
export type { Moisture };
