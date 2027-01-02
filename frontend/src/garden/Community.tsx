'use client';
import { useEffect, useState } from 'react';
import { TOPIC_ICONS, TOPICS } from './data';
import { Icon } from './icons';
import type { Post } from './logic';
import { useGarden } from './store';
import { Btn, Chip, Empty, IconBtn, initials, PageHead, Pic, Primary, Row, Select, TextBtn, type Option } from './ui';
import { Page, Search } from './Pages';

/** Opens the phone's share sheet, or copies the text. */
export function useShare() {
  const { t, note, open } = useGarden();
  return async (text: string) => {
    try {
      if (navigator.share) await navigator.share({ title: 'Pnapana', text });
      else { await navigator.clipboard.writeText(text); note(t('Copied to clipboard.')); }
    } catch (e) { if ((e as Error).name !== 'AbortError') open(`copy:${encodeURIComponent(text)}`); }
  };
}
const score = (p: Post) => p.votes + p.vote;

export function PostCard({ p, full, onReply, onDelete }: { p: Post; full?: boolean; onReply?: () => void; onDelete?: () => void }) {
  const { C, t, act, open } = useGarden();
  const share = useShare();
  const saved = C!.saved.includes(p.id);
  const [now] = useState(Date.now);
  const hours = Math.max(0, Math.floor((now - p.time) / 3600000));
  const answer = () => (full ? onReply?.() : open(`thread:${p.id}`));
  const vote = (v: number) => void act('vote', { id: p.id, vote: p.vote === v ? 0 : v });
  return <article className={`post${full ? '' : ' card'}`}><div className="postline"><span className={`initial c${p.t}`}>{initials(p.author)}</span><div><strong className="topicName">{t(TOPICS[p.t] ?? TOPICS[0])}</strong><small>{p.author} · {!hours ? t('Just now') : hours < 24 ? t('{n}h ago', { n: hours }) : t('{n}d ago', { n: Math.floor(hours / 24) })}</small></div><IconBtn icon="Bookmark" label={t(saved ? 'Remove saved post' : 'Save post')} aria-pressed={saved} className={saved ? 'liked' : ''} onClick={() => void act('bookmark', { id: p.id })} /></div>
    <button type="button" className="postBody" onClick={answer}><h3>{p.title}</h3>{p.text && <p>{p.text}</p>}{(p.kind != null || p.photo) && <Pic src={p.photo} kind={p.kind} className="postImage" photo />}</button>
    <div className="actions"><div className="votes"><IconBtn icon="Up" label={t('Upvote')} aria-pressed={p.vote === 1} className={p.vote === 1 ? 'green' : ''} onClick={() => vote(1)} /><b>{score(p)}</b><IconBtn icon="Down" label={t('Downvote')} aria-pressed={p.vote === -1} className={p.vote === -1 ? 'orange' : ''} onClick={() => vote(-1)} /></div>
      <Btn className="soft" icon="MessageCircle" onClick={answer}>{t(p.replies.length === 1 ? '{n} reply' : '{n} replies', { n: p.replies.length })}</Btn><IconBtn icon="Share2" label={t('Share post')} onClick={() => share(`${p.title}\n${p.text}\n— ${p.author} · Pnapana`)} />{p.mine && <IconBtn icon="Trash2" label={t('Delete post')} onClick={() => (onDelete ? onDelete() : open(`deletePost:${p.id}`))} />}</div></article>;
}

export default function Community() { return <Page>{() => <Feed />}</Page>; }
function Feed() {
  const { C, t, act, open, account, loadCommunity } = useGarden();
  const [topic, setTopic] = useState('all');
  const [sort, setSort] = useState('hot');
  const [view, setView] = useState('all');
  const [q, setQ] = useState('');
  const [now] = useState(Date.now);
  useEffect(() => { loadCommunity(); }, [loadCommunity]);
  if (!C) return <div className="loading" role="status"><span className="sr">{t('Opening your garden…')}</span><i /><i /></div>;
  const pickTopic = (v: string) => { setTopic(v); setView('all'); setQ(''); };
  const rank = (p: Post) => (sort === 'new' ? p.time : sort === 'top' ? score(p) : (score(p) + 2 * p.replies.length + 5) / Math.pow(1 + Math.max(0, now - p.time) / 3600000, 1.25));
  const word = q.toLowerCase().trim();
  const list = C.posts.filter(p => (topic === 'all' || p.t === +topic) && (view === 'all' || (view === 'joined' && C.joined.includes(p.t)) || (view === 'saved' && C.saved.includes(p.id)) || (view === 'mine' && p.mine))
    && [t(TOPICS[p.t] ?? ''), p.title, p.text, p.author].join(' ').toLowerCase().includes(word)).sort((a, b) => rank(b) - rank(a));
  const joined = (i: number) => C.joined.includes(i);
  const compose = () => open(`compose:${topic === 'all' ? '' : topic}`);
  return <><PageHead title={t('Community')} text={t('Ask for help, trade tips and share your progress.')}><Primary icon="Plus" onClick={compose}>{t('Create post')}</Primary></PageHead>
    <div className="social"><div className="feed"><div className="feedbar"><Search hint={t('Search discussions')} value={q} onChange={setQ} /><Select hint={t('Sort feed')} value={sort} onChange={e => setSort(e.target.value)} options={[['hot', t('Hot')], ['new', t('New')], ['top', t('Top voted')]]} /></div>
      <div className="chips">{[['all', 'All posts'], ['joined', 'Following'], ['saved', 'Saved'], ['mine', 'My posts']].map(([v, l]) => <Chip key={v} on={view === v} onClick={() => { setView(v); setTopic('all'); }}>{t(l)}</Chip>)}</div>
      <div className="mobileTopics"><Select hint={t('Choose a topic')} value={topic} onChange={e => pickTopic(e.target.value)} options={[['all', t('All topics')], ...TOPICS.map((n, i) => [String(i), t(n)] as Option)]} />{topic !== 'all' && <Btn icon={joined(+topic) ? 'Check' : 'Plus'} onClick={() => void act('join', { topic: +topic })}>{t(joined(+topic) ? 'Joined' : 'Join')}</Btn>}</div>
      <div id="posts">{list.map(p => <PostCard key={p.id} p={p} />)}{!list.length && <Empty icon="People" text={t(!C.posts.length ? 'No posts yet. Start the first discussion.' : view === 'joined' ? 'Join a topic to see its posts here.' : 'No discussions in this view.')}>{C.posts.length ? <Btn onClick={() => pickTopic('all')}>{t('Browse all posts')}</Btn> : <Primary icon="Plus" onClick={compose}>{t('Create post')}</Primary>}</Empty>}</div></div>
      <aside className="card topics"><h2>{t('Topics')}</h2><Row icon="People" title={t('All topics')} end={topic === 'all' && <Icon name="Check" />} onClick={() => pickTopic('all')} />
        {TOPICS.map((n, i) => <div key={n} className={`topic${topic === String(i) ? ' selected' : ''}`}><TextBtn icon={TOPIC_ICONS[i]} onClick={() => pickTopic(String(i))}>{t(n)}</TextBtn><IconBtn icon={joined(i) ? 'Check' : 'Plus'} label={`${t(joined(i) ? 'Leave' : 'Join')} ${t(n)}`} aria-pressed={joined(i)} onClick={() => void act('join', { topic: i })} /></div>)}
        <small>{t(account ? 'Posts are visible to everyone signed in to Pnapana.' : 'These sample discussions are fictional and stay in this browser. Sign in to join the real community.')}</small></aside></div></>;
}
