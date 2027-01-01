'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { KINDS, MYTHS, OTHER, SCENARIOS, kindPhoto } from './data';
import { Icon, type IconName } from './icons';
import { collected, dayIndex, earned, GAMES, mondayOf, plus, SKINS, streakOf, todayGame, whoName, type Game } from './logic';
import { authFetch } from '@/lib/api';
import { photoUrl, useGarden } from './store';
import { useShare } from './Community';
import { Btn, Heading, IconBtn, initials, Primary, TextBtn, Tip, useWords } from './ui';

const INFO: Record<Game, [string, string, string, number]> = {
  leaf: ['Mystery leaf', 'Name three plants from close-ups.', '60 sec', 3],
  pairs: ['Leaf pairs', 'Turn over cards to find six matching pairs.', '2 min', 6],
  care: ['Plant detective', 'Solve three everyday plant problems.', '90 sec', 5],
  tiles: ['Petal puzzle', 'Swap the tiles to rebuild the photo.', '2 min', 4],
  myth: ['Green or myth?', 'Separate plant facts from myths.', '60 sec', 7],
};
const AWARDS: Record<string, string> = { post: 'Post a discussion', entry: 'Add a journal entry', care: 'Complete a care check', plant: 'Add a plant', grove_box: 'Daily surprise', ...Object.fromEntries(GAMES.map(g => ['grove_' + g, INFO[g][0]])) };
const THEMES = ['Share a new leaf', 'Show us a small-space garden', 'Share your favourite window plant', 'Tell us about a rescue'];
const weekTheme = (today: string) => Math.floor(dayIndex(today) / 7) % 4;
const Photo = ({ k, className = '' }: { k: number; className?: string }) => <img className={className} alt="" src={kindPhoto(k)} />;

/* ---------- dialogs opened from Grove ---------- */
export function groveDialog(action: string, g: ReturnType<typeof useGarden>) {
  const [, what, arg = '', extra = ''] = action.split(':');
  const { t, S, close, setGrove, open, done } = g;
  const tab = (name: string) => { close(); setGrove(name); };
  if (what === 'stamp') {
    const k = KINDS[+arg], has = collected(S).includes(k.id);
    return { title: t(k.name), body: <div className="stack"><Photo k={k.id} className="guideImage" /><Tip icon={has ? 'BadgeCheck' : 'Sparkles'}>{t(has ? 'In your passport' : 'Finish a new game today to unlock a missing stamp.')}</Tip><p>{t(k.tip)}</p><Primary icon="Plus" onClick={() => { setGrove(null); open(`add:${k.id}`); }}>{t('Add to My Garden')}</Primary><Btn icon="Gamepad" onClick={() => tab('play')}>{t('Play a game')}</Btn></div> };
  }
  if (what === 'gift') {
    const none = arg === 'none';
    return { title: t('Your daily surprise'), body: <div className="gReveal">{none ? <Icon name="Coin" size={65} /> : <Photo k={+arg} />}<h2>{none ? t('Passport complete!') : t(KINDS[+arg].name)}</h2><p>{none ? t('{n} points added.', { n: extra }) : t('A new stamp for your passport and {n} points added.', { n: extra })}</p><Primary icon="BookOpen" onClick={() => tab('collect')}>{t('View passport')}</Primary></div> };
  }
  const [name, cost] = SKINS[arg] ?? SKINS.day;
  if (S.points < cost) return { title: t(name), body: <div className="stack"><Tip>{t('Earn {n} more points to unlock this theme.', { n: cost - S.points })}</Tip><Primary icon="Gamepad" onClick={() => tab('play')}>{t('See games')}</Primary></div> };
  return { title: t('Unlock {name}?', { name: t(name) }), body: <div className="stack"><p>{t('Use {cost} of your {points} points for this island theme. You can switch themes at any time.', { cost, points: S.points })}</p><Primary icon="Coin" onClick={() => void done('theme', { theme: arg }, t('{name} theme applied', { name: t(name) })).then(ok => ok && setGrove('play'))}>{t('Unlock for {n} points', { n: cost })}</Primary><Btn onClick={close}>{t('Cancel')}</Btn></div> };
}

/* ---------- floating island ---------- */
const AVOID = '.pot svg,.care .btn,.care .text,.health .text,.weather .text,.night .moon,.page-head .btn,.giftCard .btn,.plantCard .like';
export function Island() {
  const { S, ready, prefs, setPrefs, grove, setGrove, t } = useGarden();
  const box = useRef<HTMLElement>(null);
  const drag = useRef<{ start: number; top: number; y: number } | null>(null);
  const moved = useRef(false);
  const hold = useRef<ReturnType<typeof setTimeout>>(undefined);
  const now = useRef(prefs);
  useLayoutEffect(() => { now.current = prefs; }, [prefs]);
  const [scrolling, setScrolling] = useState(false);
  const shown = ready && prefs.mode === 'on' && !grove;
  const dot = prefs.dots && !earned(S, 'grove_box');

  const place = useCallback(() => {
    const el = box.current, p = now.current;
    if (!el) return 1;
    const min = (document.getElementById('bar')?.getBoundingClientRect().bottom ?? 60) + 12;
    const nav = document.getElementById('mobile')?.getBoundingClientRect();
    const max = Math.max(min, (nav?.height ? nav.top : window.innerHeight) - el.offsetHeight - 18);
    const height = drag.current ? Math.max(0, Math.min(1, (drag.current.y - min) / (max - min || 1))) : p.height;
    let top = min + (max - min) * height;
    // Until it is moved by hand, the island keeps clear of the buttons beside it.
    if (!drag.current && !p.moved && !p.docked) {
      const left = el.getBoundingClientRect().left, h = el.offsetHeight;
      const zones = [...document.querySelectorAll(AVOID)].map(z => z.getBoundingClientRect()).filter(b => b.width && b.right > left - 3 && b.top < window.innerHeight);
      const clear = (y: number) => !zones.some(b => b.top < y + h + 4 && b.bottom > y - 4);
      if (!clear(top)) for (let y = top - 5; y >= min; y -= 5) if (clear(y)) { top = y; break; }
    }
    el.style.top = Math.round(top) + 'px';
    return height;
  }, []);
  useEffect(() => {
    if (!ready || prefs.mode !== 'on' || prefs.seen === S.today) return;
    setPrefs({ seen: S.today, visits: prefs.visits + 1, ...(prefs.auto && prefs.visits >= 3 ? { docked: true } : {}) });
  }, [ready, prefs, S.today, setPrefs]);
  useEffect(() => {
    if (!shown) return;
    const frame = requestAnimationFrame(place);
    let timer: ReturnType<typeof setTimeout>;
    const scroll = () => { if (drag.current) return; setScrolling(true); clearTimeout(timer); timer = setTimeout(() => { setScrolling(false); place(); }, 260); };
    window.addEventListener('resize', place);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); window.removeEventListener('resize', place); window.removeEventListener('scroll', scroll); };
  });
  if (!shown) return null;
  const dock = (docked: boolean) => setPrefs({ docked, visits: 0 });
  const release = () => { clearTimeout(hold.current); box.current?.classList.remove('moving'); if (drag.current && moved.current) setPrefs({ height: place(), moved: true }); drag.current = null; };
  return <aside id="floatGame" ref={box} className={`${dot ? 'rewardReady ' : ''}${prefs.docked ? 'docked ' : ''}${scrolling ? 'scrolling' : ''}`}>
    <button id="island" type="button" aria-describedby="moveHint" style={{ '--arc': `${GAMES.filter(g => earned(S, 'grove_' + g)).length * 72}deg` } as React.CSSProperties}
      aria-label={prefs.docked ? t('Expand Grove island') : t('Open Pnapana Grove games') + (dot ? `, ${t('daily gift available')}` : '')} title={prefs.docked ? t('Expand Grove island') : t('Pnapana Grove · Drag to move, hold to minimise')}
      onPointerDown={e => {
        if (e.button !== 0 || !e.isPrimary) return;
        moved.current = false;
        const top = box.current!.getBoundingClientRect().top;
        drag.current = { start: e.clientY, top, y: top };
        box.current!.classList.add('moving');
        e.currentTarget.setPointerCapture(e.pointerId);
        hold.current = setTimeout(() => { if (!drag.current) return; moved.current = true; drag.current = null; dock(!now.current.docked); }, 620);
      }}
      onPointerMove={e => { const d = drag.current; if (!d) return; const dy = e.clientY - d.start; if (!moved.current && Math.abs(dy) < 5) return; moved.current = true; clearTimeout(hold.current); d.y = d.top + dy; place(); }}
      onPointerUp={release} onPointerCancel={release} onContextMenu={e => e.preventDefault()}
      onKeyDown={e => { if (e.key === '-') { e.preventDefault(); dock(true); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setPrefs({ moved: true, height: Math.min(1, Math.max(0, prefs.height + (e.key === 'ArrowDown' ? 0.08 : -0.08))) }); } }}
      onClick={e => { if (moved.current && e.detail) { moved.current = false; return; } if (prefs.docked) dock(false); else setGrove('play'); }}><span /></button>
    <span className="sr" id="moveHint">{t('Drag vertically or use up and down keys to move. Hold or press minus to minimise.')}</span></aside>;
}

/* ---------- full-screen Grove ---------- */
const TABS: [string, string, IconName][] = [['play', 'Play', 'Gamepad'], ['collect', 'Collect', 'BookOpen'], ['compete', 'Compete', 'Cup'], ['rewards', 'Rewards', 'Gift']];
export default function Grove() {
  const { S, grove, setGrove, prefs, setPrefs, open, t, note, toast, stack } = useGarden();
  const ref = useRef<HTMLDialogElement>(null);
  const [round, setRound] = useState<Round | null>(null);
  const shown = Boolean(grove) && prefs.mode !== 'off';
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (shown && !el.open) el.showModal();
    if (!shown && el.open) el.close();
    document.body.classList.toggle('inGrove', shown);
    if (!shown) setRound(null);
  }, [shown]);
  useEffect(() => { ref.current?.scrollTo(0, 0); }, [grove, round?.k, round?.finished]);
  const tab = (name: string) => { setRound(null); setGrove(name); };
  const exit = () => setGrove(null);
  const current = round ? 'play' : grove === 'streak' ? '' : grove;
  const start = (k: Game) => setRound(newRound(k, S.today));
  return <dialog id="grove" ref={ref} aria-label="Pnapana Grove" data-skin={S.grove.theme} onCancel={e => { e.preventDefault(); if (round) setRound(null); else exit(); }}>
    {shown && <>
      <div className="groveHead"><div className="groveWrap gbar"><button type="button" className="groveBrand" onClick={() => tab('play')}><i className="artIsland" /><span>Pnapana <b>Grove</b></span></button>
        <nav aria-label="Grove" className="gNav">{TABS.map(([id, label, icon]) => <Btn key={id} className={`gTab${current === id ? ' current' : ''}`} icon={icon} aria-current={current === id ? 'page' : undefined} onClick={() => tab(id)}>{t(label)}</Btn>)}</nav>
        <div className="gTools"><Btn className="counter flame" icon="Flame" aria-label={t('View daily streak')} onClick={() => tab('streak')}>{streakOf(S)}</Btn><Btn className="counter coin" icon="Coin" aria-label={t('View points and rewards')} onClick={() => tab('rewards')}>{S.points}</Btn><IconBtn icon="Settings" label={t('Gaming preferences')} onClick={() => open('gamePrefs')} /><IconBtn icon="X" label={t('Return to Pnapana')} onClick={exit} /></div></div></div>
      <div className="groveWrap gContent">{round ? <Board r={round} setRound={setRound} tab={tab} start={start} /> : grove === 'streak' ? <StreakPanel tab={tab} start={start} /> : grove === 'collect' ? <Passport /> : grove === 'compete' ? <Compete /> : grove === 'rewards' ? <Rewards tab={tab} /> : <PlayPage tab={tab} start={start} />}</div>
      <div className="gFoot"><TextBtn icon="SlidersHorizontal" onClick={() => open('gamePrefs')}>{t('Gaming preferences')}</TextBtn>{prefs.mode === 'on' && <TextBtn icon="Minus" onClick={() => { exit(); setPrefs({ docked: true, visits: 0 }); note(t('Tap the small island to expand it.')); }}>{t('Minimise island')}</TextBtn>}<TextBtn icon="House" onClick={exit}>{t('Return to care')}</TextBtn></div>
      {toast && !stack.length && <div id="groveAlert" role="status">{toast.text}</div>}
    </>}
  </dialog>;
}

const Landscape = () => <span className="groveArt" aria-hidden="true"><span className="sunOrb" /><span className="cloud cLeft" /><span className="cloud cRight" /><svg viewBox="0 0 900 175" preserveAspectRatio="none"><path fill="var(--far)" d="M0 150Q110 80 190 125T400 96T610 95T900 20V175H0Z" /><path fill="var(--mid)" d="M0 170Q137 120 313 141T645 104T900 87V175H0Z" /><path fill="var(--near)" d="M0 149 Q129 126 273 164T600 142Q820 62 900 78V175H0Z" /></svg><span className="floatArt artIsland" /></span>;
function Week() {
  const { S } = useGarden();
  const { pretty } = useWords();
  return <div className="gWeek">{Array.from({ length: 7 }, (_, i) => plus(S.today, i - 6)).map(d => {
    const lit = S.rewards.some(r => r.day === d) || (d <= S.lastDay && d > plus(S.lastDay, -S.streak));
    return <div key={d} className={d === S.today ? 'now' : ''} title={pretty(d, { day: 'numeric', month: 'short', weekday: 'short' })}><small>{pretty(d, { weekday: 'short' })}</small><span className={lit ? 'lit' : ''}>{lit ? <Icon name="Check" size={16} /> : Number(d.slice(-2))}</span></div>;
  })}</div>;
}
function GameArt({ k }: { k: Game }) {
  return <span className={`gameArt ${k === 'care' ? 'detective' : k}`}>{k === 'pairs' ? <><i><Photo k={6} /></i><i><Photo k={6} /></i></> : k === 'tiles' ? Array.from({ length: 4 }, (_, i) => <i key={i} style={{ backgroundImage: `url(${kindPhoto(4)})`, backgroundPosition: `${(i % 2) * 100}% ${Math.floor(i / 2) * 100}%` }} />) : k === 'myth' ? <><i><Icon name="Check" size={26} /></i><i><Icon name="X" size={26} /></i></> : <><Photo k={INFO[k][3]} /><Icon name={k === 'leaf' ? 'ScanLine' : 'Search'} size={37} /></>}</span>;
}
type Nav = { tab: (name: string) => void; start: (k: Game) => void };
function Daily({ start }: Pick<Nav, 'start'>) {
  const { S, t } = useGarden();
  const k = todayGame(S.today), [name, text, time] = INFO[k], won = earned(S, 'grove_' + k);
  return <section className="gHero"><Landscape /><div className="gCopy"><div className="gLabel"><Icon name={won ? 'CircleCheck' : 'CalendarDays'} size={17} /> {t(won ? 'Challenge complete' : 'Daily challenge')} · {t(time)}</div><h1>{t(name)}</h1><p>{t(text)}</p><div className="actions"><Primary icon={won ? 'RotateCcw' : 'Play'} className={won ? '' : 'play'} onClick={() => start(k)}>{t(won ? 'Play again' : 'Start challenge')}</Primary><span className="gPrize"><Icon name="Coin" size={19} /> {t(won ? '15 earned' : '+15 points')}</span></div></div></section>;
}
function PlayPage({ tab, start }: Nav) {
  const { S, t, act, open, busy } = useGarden();
  const { count } = useWords();
  const ready = !earned(S, 'grove_box'), stamps = collected(S), streak = streakOf(S);
  const gift = () => void act('gift').then(r => r && open(`grove:gift:${r.stamp ?? 'none'}:${r.gain}`));
  return <div className="groveGrid"><div><Daily start={start} /><div className="between arcadeHead"><h2>{t('More games')}</h2><small>{t('{n} of 5 played today', { n: GAMES.filter(g => earned(S, 'grove_' + g)).length })}</small></div>
    <div className="arcade">{GAMES.filter(k => k !== todayGame(S.today)).map(k => <Btn key={k} className="gGame" onClick={() => start(k)}><GameArt k={k} /><span><strong>{t(INFO[k][0])}</strong><small>{t(INFO[k][2])} · {t(earned(S, 'grove_' + k) ? 'Play again' : '+5 points')}</small></span></Btn>)}</div></div>
    <aside className="stack gSide"><section className="card streakCard"><Btn className="streakLink" onClick={() => tab('streak')}><span className="fireIcon"><Icon name="Flame" size={26} /></span><span><strong>{count(streak, 'day')} {t(streak ? 'in a row' : 'so far')}</strong><small>{t('Streak history')}</small></span></Btn><Week /></section>
      <div className="card giftCard"><span className="giftArt"><Icon name="Gift" size={38} /></span><h2>{t('Daily surprise')}</h2><p>{t(ready ? 'Open a free gift for your collection.' : 'Your next gift arrives tomorrow.')}</p>{ready ? <Primary icon="Sparkles" disabled={busy} onClick={gift}>{t('Open gift')}</Primary> : <Btn icon="BookOpen" onClick={() => tab('collect')}>{t('View passport')}</Btn>}</div>
      <Btn className="card stampLink" onClick={() => tab('collect')}><span className="stampPile">{(stamps.length ? stamps.slice(0, 3) : [8, 2, 4]).map(k => <Photo key={k} k={k} />)}</span><span><strong>{t('Plant passport')}</strong><small>{t('{n} of 18 collected', { n: stamps.length })}</small></span></Btn></aside></div>;
}
function StreakPanel({ tab, start }: Nav) {
  const { S, t } = useGarden();
  const { count, pretty } = useWords();
  const streak = streakOf(S), days = [...new Set(S.rewards.map(r => r.day))].sort().reverse();
  return <div className="gNarrow"><Heading title={t('Daily streak')}><TextBtn icon="Gamepad" onClick={() => tab('play')}>{t('All games')}</TextBtn></Heading>
    <div className="card stack"><div className="streakLink"><span className="fireIcon"><Icon name="Flame" size={28} /></span><div><h2>{count(streak, 'day')} {t(streak ? 'in a row' : 'so far')}</h2><p>{t(S.lastDay === S.today ? 'You’ve checked in today.' : 'Play a game or log care to check in.')}</p></div></div><Week /><small>{t('Play, claim a gift or log care on consecutive days. A soil check counts even when you skip watering.')}</small></div>
    <Daily start={start} /><h2>{t('Recent activity')}</h2>
    {days.slice(0, 14).map(d => { const items = S.rewards.filter(r => r.day === d); return <div className="between panelLine" key={d}><div><b>{pretty(d, { day: 'numeric', month: 'short', weekday: 'short' })}</b><small>{items.map(r => t(AWARDS[r.code] ?? 'Activity')).join(' · ')}</small></div><strong>+{items.reduce((s, r) => s + r.pts, 0)}</strong></div>; })}
    {!days.length && <Tip>{t('New activities will appear here.')}</Tip>}</div>;
}
function Passport() {
  const { S, t, open } = useGarden();
  const stamps = collected(S);
  return <section><div className="page-head"><div><h1>{t('Plant passport')}</h1><p>{t('Collect stamps by adding plants, finishing games or opening a daily gift.')}</p></div><span className="gPrize"><Icon name="BookOpen" size={22} /> {stamps.length} / 18</span></div>
    <div className="stamps">{KINDS.slice(0, OTHER).map(k => { const has = stamps.includes(k.id); return <Btn key={k.id} className={`stamp${has ? ' collected' : ''}`} onClick={() => open(`grove:stamp:${k.id}`)}><span><Photo k={k.id} /><Icon name={has ? 'BadgeCheck' : 'PlusCircle'} size={21} /></span><b>{t(k.name)}</b><small>{t(has ? 'Collected' : 'Discover')}</small></Btn>; })}</div></section>;
}
type Rank = { rank: number; name: string; pts: number; you: boolean };
function Compete() {
  const { S, t, account, open, setGrove, go } = useGarden();
  const { pretty, count } = useWords();
  const share = useShare();
  const monday = mondayOf(S.today);
  const mine = S.rewards.filter(r => r.day >= monday && r.day <= S.today).reduce((v, r) => v + r.pts, 0);
  const [league, setLeague] = useState<Rank[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (account) authFetch('garden.php?view=league').then(r => r.json()).then(d => { if (d.status === 'success') setLeague(d.league); else setFailed(true); }).catch(() => setFailed(true)); }, [account, mine]);
  const sample = [['Aanya S.', 95], ['Ishaan B.', 75], ['Meera V.', 50], ['Dev P.', 30], ['Prisha K.', 15], ['', mine]].sort((a, b) => Number(b[1]) - Number(a[1])).map(([name, pts], i) => ({ rank: i + 1, name: String(name), pts: Number(pts), you: !name }));
  const rows = account ? league : sample;
  const theme = weekTheme(S.today);
  return <><div className="page-head"><div><h1>{t('Weekly league')}</h1><p>{pretty(monday)} – {pretty(plus(monday, 6))} · {t('Resets on Monday')}</p></div><Btn icon="Share2" onClick={() => share(t('My week in Pnapana Grove: {points} points and {stamps} plant stamps so far!', { points: mine, stamps: collected(S).length }))}>{t('Share score')}</Btn></div>
    <div className="groveGrid"><div className="card board"><div className="between"><h2>{t('Leaderboard')}</h2><small>{t('Points earned')}</small></div>
      {rows?.map(r => <div key={r.rank} className={`rank${r.you ? ' you' : ''}`}><b>{r.rank}</b><span className={`initial c${(r.rank - 1) % 5}`}>{initials(r.you ? t(whoName(S)) : r.name)}</span><strong>{r.you ? t('You') : r.name}</strong>{r.rank === 1 && <Icon name="Cup" size={19} />}<b>{r.pts}</b></div>)}
      {!rows && <p>{t(failed ? 'The league could not be loaded. Please try again.' : 'Loading the league…')}</p>}
      <small>{t(account ? 'First names of people who earned points this week. You can hide yours in Gaming preferences.' : 'Sample standings. Sign in to join the real league.')}</small></div>
      <aside className="stack"><div className="card stack gChallenge"><Photo k={1} className="guideImage" /><small>{t('Community challenge')}</small><h2>{t(THEMES[theme])}</h2><p>{t('Join the weekly theme with a photo or a short story.')}</p><Primary icon="People" onClick={() => { setGrove(null); go('/community'); setTimeout(() => open(`compose:3:${theme}`), 400); }}>{t('Create a post')}</Primary></div>
        <div className="card stack"><h3>{t('Personal bests')}</h3>{(['pairs', 'tiles'] as const).map(k => <div className="between" key={k}><span>{t(INFO[k][0])}</span><b>{S.grove.scores[k] ? count(S.grove.scores[k]!, 'move') : t('Unplayed')}</b></div>)}</div></aside></div></>;
}
function Rewards({ tab }: Pick<Nav, 'tab'>) {
  const { S, C, t, act, open, account, go, note } = useGarden();
  const gr = S.grove;
  const badges: [string, boolean, IconName, string][] = [['First sprout', S.plants.length > 0, 'Sprout', 'Add a plant'], ['Green thumb', S.plants.length >= 5, 'Leaf', 'Care for five plants'], ['Shutterbug', S.journal.length > 0, 'Camera', 'Start a journal'], ['Growing together', S.posted || Boolean(C?.posts.some(p => p.mine)), 'People', 'Write a post'], ['Plant collector', collected(S).length >= 10, 'BookOpen', 'Collect 10 stamps'], ['Full house', GAMES.every(k => S.rewards.some(r => r.code === 'grove_' + k)), 'Cup', 'Finish all five games']];
  const ways: [string, string, boolean][] = [['Daily challenge', '+15', earned(S, 'grove_' + todayGame(S.today))], ['Other games', t('+5 each'), GAMES.every(k => earned(S, 'grove_' + k))], ...Object.entries({ care: 5, entry: 5, post: 15, plant: 10 }).map(([k, v]) => [AWARDS[k], `+${v}`, earned(S, k)] as [string, string, boolean])];
  const use = (k: string) => { if (gr.unlocked.includes(k)) void act('theme', { theme: k }).then(ok => ok && note(t('{name} theme applied', { name: t(SKINS[k][0]) }))); else open(`grove:skin:${k}`); };
  return <><div className="page-head"><div><h1>{t('Rewards')}</h1><p>{t('Spend your points on a new look for Grove.')}</p></div><div className="gPrize"><Icon name="Coin" size={23} /> {t('{n} points', { n: S.points })}</div></div>
    <div className="groveGrid"><div className="stack"><div className="skinCards">{Object.entries(SKINS).map(([k, [name, cost]]) => <section className="skin" data-skin={k} key={k}><span className="swatch"><Landscape /></span><h3>{t(name)}</h3>{gr.theme === k ? <TextBtn icon="Check" disabled>{t('Active')}</TextBtn> : gr.unlocked.includes(k) ? <Btn onClick={() => use(k)}>{t('Use theme')}</Btn> : <Btn icon="Coin" onClick={() => use(k)}>{t('{n} pts', { n: cost })}</Btn>}</section>)}</div>
      <div className="card stack"><h2>{t('Achievements')}</h2><div className="two">{badges.map(([label, on, icon, hint]) => <div key={label} className={`badge${on ? ' unlocked' : ''}`}><Icon name={icon} /><span>{t(label)}<small>{t(hint)}</small></span>{on && <Icon name="Check" size={15} />}</div>)}</div></div></div>
      <aside className="stack"><div className="card stack"><h2>{t('Earn points')}</h2>{ways.map(([label, v, on]) => <div className="between" key={label}><span>{t(label)}</span><b>{on ? t('Done') : v}</b></div>)}<small>{t('One award per activity per day, including each game.')}</small><Btn icon="History" onClick={() => tab('streak')}>{t('Activity history')}</Btn></div>
        {account && <div className="card stack"><h3>{t('Scratch cards')}</h3><p>{t('Care and posts also earn a scratch card with extra points.')}</p><Btn icon="Gift" onClick={() => go('/rewards')}>{t('Open scratch cards')}</Btn></div>}</aside></div></>;
}

/* ---------- games ---------- */
type Question = { prompt: string; opts: string[]; correct: number; why: string; img: number };
type Round = { k: Game; moves: number; finished: boolean; img: number; ix: number; score: number; chosen: number | null; deck: number[]; exposed: number[]; found: number[]; tiles: number[]; show: boolean; questions: Question[]; gain?: number; stamp?: number | null };
function shuffled<V>(items: V[], seed: number) {
  const a = items.slice();
  let n = seed >>> 0;
  for (let i = a.length - 1; i > 0; i--) { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; const j = Math.floor((n / 4294967296) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const sorted = (tiles: number[]) => tiles.every((v, i) => v === i);
function newRound(k: Game, today: string): Round {
  const seed = dayIndex(today) * 37 + GAMES.indexOf(k) + 1009, ids = shuffled(Array.from({ length: OTHER }, (_, i) => i), seed);
  const r: Round = { k, moves: 0, finished: false, img: ids[0], ix: 0, score: 0, chosen: null, deck: [], exposed: [], found: [], tiles: [], show: false, questions: [] };
  if (k === 'pairs') r.deck = shuffled([...ids.slice(0, 6), ...ids.slice(0, 6)], seed + 44);
  else if (k === 'tiles') { r.tiles = shuffled([0, 1, 2, 3, 4, 5, 6, 7, 8], seed + 99); if (sorted(r.tiles)) r.tiles.reverse(); }
  else {
    const mixed = (names: string[], i: number, q: Omit<Question, 'opts' | 'correct'>): Question => { const opts = shuffled(names, seed * 31 + i * 481); return { ...q, opts, correct: opts.indexOf(names[0]) }; };
    r.questions = k === 'myth' ? shuffled(MYTHS, seed + 70).slice(0, 3).map(q => ({ prompt: q[0], opts: ['True', 'Myth'], correct: q[1] ? 0 : 1, why: q[2], img: q[3] }))
      : k === 'care' ? shuffled(SCENARIOS, seed + 70).slice(0, 3).map((q, i) => mixed(q[1], i, { prompt: q[0], why: q[2], img: q[3] }))
      : shuffled(ids, seed + 70).slice(0, 3).map((q, i) => mixed([q, ...shuffled(ids.filter(v => v !== q), seed + i).slice(0, 3)].map(j => KINDS[j].name), i, { prompt: 'Which plant is this?', why: KINDS[q].tip, img: q }));
    r.img = r.questions[0].img;
  }
  return r;
}
function Board({ r, setRound, tab, start }: Nav & { r: Round; setRound: (r: Round | null) => void }) {
  const { S, t, act } = useGarden();
  const { count } = useWords();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const [name, intro] = INFO[r.k];
  const update = (change: Partial<Round>) => setRound({ ...r, ...change });
  const finish = async (last: Round) => {
    const result = await act('game', { game: last.k, moves: last.moves, plant: last.img });
    setRound({ ...last, finished: true, gain: result?.gain ?? 0, stamp: result?.stamp ?? null });
  };
  const flip = (i: number) => {
    if (r.exposed.length === 2 || r.exposed.includes(i) || r.found.includes(i)) return;
    const exposed = [...r.exposed, i];
    if (exposed.length < 2) return update({ exposed });
    const next = { ...r, moves: r.moves + 1, exposed };
    if (r.deck[exposed[0]] === r.deck[i]) {
      next.found = [...r.found, ...exposed]; next.exposed = [];
      if (next.found.length === 12) { setRound(next); void finish(next); return; }
    } else timer.current = setTimeout(() => setRound({ ...next, exposed: [] }), 900);
    setRound(next);
  };
  const swap = (i: number) => {
    if (r.chosen === null) return update({ chosen: i });
    if (r.chosen === i) return update({ chosen: null });
    const tiles = [...r.tiles];
    [tiles[r.chosen], tiles[i]] = [tiles[i], tiles[r.chosen]];
    const next = { ...r, tiles, moves: r.moves + 1, chosen: null };
    setRound(next);
    if (sorted(tiles)) void finish(next);
  };
  const won = earned(S, 'grove_' + r.k), worth = r.k === todayGame(S.today) ? 15 : 5;
  const head = <div className="between gameHeading"><TextBtn icon="Gamepad" onClick={() => tab('play')}>{t('All games')}</TextBtn><small>{r.finished ? t('Complete') : won ? t('Practice round') : t('{n} points for finishing', { n: worth })}</small></div>;
  if (r.finished) return <div className="gameStage">{head}<section className="card gReveal"><div className="win"><Icon name="Cup" size={45} /></div><h1>{r.questions.length ? t('{n} of 3 correct', { n: r.score }) : t(r.k === 'tiles' ? 'Picture complete!' : 'All pairs found!')}</h1><p>{r.moves ? `${count(r.moves, 'move')} · ${t('Best {n}', { n: count(S.grove.scores[r.k as 'pairs' | 'tiles'] ?? r.moves, 'move') })}` : t(name)}</p><b className="gPrize"><Icon name="Coin" /> {r.gain ? t('+{n} points', { n: r.gain }) : t('Already rewarded today')}</b>
    {r.stamp != null && <Btn className="stampLink card" onClick={() => tab('collect')}><Photo k={r.stamp} className="thumb" /><span>{t('New stamp')} · {t(KINDS[r.stamp].name)}<small>{t('View plant passport')}</small></span></Btn>}
    <div className="actions"><Primary icon="Gamepad" onClick={() => tab('play')}>{t('More games')}</Primary><Btn icon="RotateCw" onClick={() => start(r.k)}>{t('Replay')}</Btn></div></section></div>;
  const q = r.questions[r.ix], answered = r.chosen !== null;
  return <div className="gameStage">{head}<section className="stack card">
    {r.k === 'pairs' && <><h2>{t(name)}</h2><p>{t(intro)}</p><div className="between"><b>{count(r.moves, 'move')}</b><small>{t('{n} of 6 pairs', { n: r.found.length / 2 })}</small></div><div className="pairBoard">{r.deck.map((v, i) => { const found = r.found.includes(i), on = found || r.exposed.includes(i); return <Btn key={i} className={`pair${found ? ' found' : on ? ' flipped' : ''}`} disabled={on} aria-label={`${t('Card {n}', { n: i + 1 })}${on ? `, ${t(KINDS[v].name)}` : ''}`} onClick={() => flip(i)}>{on ? <Photo k={v} /> : <Icon name="Sprout" size={37} />}</Btn>; })}</div></>}
    {r.k === 'tiles' && <><h2>{t(name)}</h2><p>{t('Tap two tiles to swap their positions.')}</p><div className="between"><b>{count(r.moves, 'move')}</b><TextBtn icon="Image" onClick={() => update({ show: !r.show })}>{t(r.show ? 'Back to puzzle' : 'View original')}</TextBtn></div>
      <div className="tileBoard" style={{ '--photo': `url(${photoUrl(kindPhoto(r.img))})` } as React.CSSProperties}>{!r.show && r.tiles.map((v, i) => <Btn key={i} className={`piece${r.chosen === i ? ' marked' : ''}`} aria-label={t('Tile {n}, belongs at position {m}', { n: i + 1, m: v + 1 })} aria-pressed={r.chosen === i} style={{ backgroundPosition: `${(v % 3) * 50}% ${Math.floor(v / 3) * 50}%` }} onClick={() => swap(i)} />)}</div></>}
    {q && <><div className="between"><b>{t(name)}</b><small>{t('Question {n} of 3', { n: r.ix + 1 })}</small></div><div className={`qPhoto${r.k === 'leaf' && !answered ? ' zoomed' : ''}`}><Photo k={q.img} /></div><h2>{t(q.prompt)}</h2>
      <div className={`answers${r.k === 'leaf' ? ' quad' : ''}`}>{q.opts.map((o, i) => <Btn key={o} className={`btn${answered ? (i === q.correct ? ' right' : r.chosen === i ? ' wrong' : '') : ''}`} icon={answered && i === q.correct ? 'Check' : undefined} disabled={answered} onClick={() => update({ chosen: i, score: r.score + (i === q.correct ? 1 : 0) })}>{t(o)}</Btn>)}</div>
      {answered && <><Tip icon="Lightbulb"><b>{q.correct === r.chosen ? t('Correct!') : `${t('Answer')} · ${t(q.opts[q.correct])}`}</b> {t(q.why)}</Tip><NextButton label={t(r.ix === 2 ? 'Finish game' : 'Next question')} onClick={() => (r.ix === 2 ? void finish(r) : update({ ix: r.ix + 1, chosen: null }))} /></>}</>}
  </section></div>;
}
function NextButton({ label, onClick }: { label: string; onClick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const { busy } = useGarden();
  useEffect(() => { ref.current?.scrollIntoView({ block: 'nearest' }); }, []);
  return <button ref={ref} type="button" className="btn solid" disabled={busy} onClick={onClick}>{label}</button>;
}
