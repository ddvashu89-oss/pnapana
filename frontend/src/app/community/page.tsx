'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Camera, Check, ChevronDown, Coins, Compass, Heart, ImagePlus, Images, Leaf, Link2, Plus, RefreshCw, Search, Sprout, UserRound, Users, X } from 'lucide-react';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import Loader from '@/components/Loader';
import PlantPhoto from '@/components/PlantPhoto';
import { authFetch } from '@/lib/api';
import { avatarDetails, contributionStats, filterFeed, isPhotoUrl, matchesOwner, type FeedFilter, type FeedSort, type Post } from './communityFeed';
import styles from './Community.module.css';

type User = { id: number; name: string; token?: string };
type Plant = { id: number; name: string; image_url: string | null };
type PlantsStatus = 'idle' | 'loading' | 'ready' | 'error';
type PostDraft = { plant: Plant | undefined; caption: string; imageUrl: string };
const POST_REWARD = 15;

function Avatar({ name, large = false }: {name: string; large?: boolean}) {
  const { initials, tone } = avatarDetails(name);
  return <span aria-hidden="true" className={`${styles.avatar} ${large ? styles.avatarLarge : ''}`} data-tone={tone}>{initials}</span>;
}

function formatDate(value: string, language: string) {
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat(language === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

// Client-side compression keeps the existing image_url API usable without
// sending a full-size camera image in the JSON request.
async function preparePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error('invalid-image');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = reject;
      img.src = objectUrl;
    });
    const scale = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('invalid-image');
    context.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.84);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function PostComposer({ user, plants, plantsStatus, onRetryPlants, onClose, onPost }: {
  user: User;
  plants: Plant[];
  plantsStatus: PlantsStatus;
  onRetryPlants: () => void;
  onClose: () => void;
  onPost: (draft: PostDraft) => Promise<void>;
}) {
  const { language, t } = useLanguage();
  const hi = language === 'hi';
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState('');
  const [plantId, setPlantId] = useState('');
  const [uploadedPhoto, setUploadedPhoto] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [showUrl, setShowUrl] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');
  const busy = preparing || posting;
  const plant = plants.find(item => String(item.id) === plantId);
  const validUrl = !photoUrl.trim() || isPhotoUrl(photoUrl);
  const preview = uploadedPhoto || (validUrl ? photoUrl.trim() : '') || plant?.image_url || '';

  useEffect(() => {
    const el = dialog.current;
    const previousOverflow = document.body.style.overflow;
    if (el && !el.open) el.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      if (el?.open) el.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  function close() {
    if (!busy) onClose();
  }

  async function handlePhoto(file?: File) {
    if (!file) return;
    setError('');
    setPreparing(true);
    try {
      const photo = await preparePhoto(file);
      setUploadedPhoto(photo);
      setPhotoUrl('');
      setShowUrl(false);
    } catch {
      setError(hi ? '12 MB से छोटी साफ़ JPG, PNG या WebP फ़ोटो चुनें।' : 'Choose a valid JPG, PNG or WebP photo under 12 MB.');
    } finally {
      setPreparing(false);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!caption.trim() || busy) return;
    if (!validUrl) {
      setError(hi ? 'एक मान्य HTTP या HTTPS फ़ोटो लिंक दें।' : 'Enter a valid HTTP or HTTPS photo URL.');
      return;
    }
    setPosting(true);
    setError('');
    try {
      await onPost({ plant, caption: caption.trim(), imageUrl: preview });
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : (hi ? 'पोस्ट साझा नहीं हो सकी।' : 'Could not share your post.'));
      setPosting(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="community-compose-title"
      onCancel={event => { event.preventDefault(); close(); }}
      onClick={event => { if (event.target === event.currentTarget) close(); }}
    >
      <div className={styles.dialogInner}>
        <div className={styles.dialogHeader}>
          <div>
            <h2 id="community-compose-title">{hi ? 'नया पोस्ट' : 'Create a post'}</h2>
            <p>{hi ? 'अपने बगीचे की एक झलक साझा करें।' : 'Share a moment from your garden.'}</p>
          </div>
          <button type="button" className={styles.iconButton} aria-label={hi ? 'बंद करें' : 'Close composer'} onClick={close} disabled={busy}><X size={21} /></button>
        </div>
        <form className={styles.composerForm} onSubmit={submit}>
          <div className={styles.composerAuthor}>
            <Avatar name={user.name} large />
            <div><strong>{user.name}</strong><span><Users size={13} />{hi ? 'समुदाय के साथ साझा करें' : 'Share with the community'}</span></div>
          </div>
          <div className={styles.field}>
            <label htmlFor="community-caption">{t('community.captionLabel')}</label>
            <textarea id="community-caption" required value={caption} onChange={event => setCaption(event.target.value)} placeholder={t('community.captionPlaceholder')} rows={4} disabled={busy} maxLength={12000} />
          </div>
          <div className={styles.field}>
            <label htmlFor="community-plant">{hi ? 'अपने बगीचे से पौधा जोड़ें (वैकल्पिक)' : 'Attach a plant from your garden (optional)'}</label>
            <div className={styles.selectField}><Sprout size={19} aria-hidden="true" /><select id="community-plant" value={plantId} onChange={event => setPlantId(event.target.value)} disabled={busy || plantsStatus === 'loading'}><option value="">{plantsStatus === 'loading' ? (hi ? 'बगीचा लोड हो रहा है…' : 'Loading garden…') : t('community.pickPlantNone')}</option>{plants.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select><ChevronDown size={16} aria-hidden="true" /></div>
            {plantsStatus === 'error' && <div className={styles.inlineError}>{hi ? 'आपके पौधे लोड नहीं हुए।' : 'Could not load your plants.'}<button type="button" onClick={onRetryPlants}>{hi ? 'फिर कोशिश करें' : 'Retry'}</button></div>}
          </div>
          <div className={styles.field}>
            <span className={styles.fieldLabel}>{hi ? 'फ़ोटो (वैकल्पिक)' : 'Photo (optional)'}</span>
            <input hidden ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" onChange={event => { void handlePhoto(event.target.files?.[0]); event.target.value = ''; }} />
            {preview ? <div className={styles.preview}><PlantPhoto src={preview} name={plant?.name || (hi ? 'पोस्ट की फ़ोटो' : 'Post photo')} eager />{(uploadedPhoto || photoUrl) && <button type="button" className={styles.removePhoto} onClick={() => { setUploadedPhoto(''); setPhotoUrl(''); }} aria-label={hi ? 'कस्टम फ़ोटो हटाएँ' : 'Remove custom photo'} disabled={busy}><X size={17} /></button>}</div> : <button type="button" className={styles.uploadArea} onClick={() => fileInput.current?.click()} disabled={busy}><ImagePlus size={25} strokeWidth={1.6} /><span>{preparing ? (hi ? 'फ़ोटो तैयार हो रही है…' : 'Preparing photo…') : (hi ? 'फ़ोटो चुनें' : 'Choose a plant photo')}</span><small>{hi ? 'JPG, PNG या WebP · 12 MB तक' : 'JPG, PNG or WebP · up to 12 MB'}</small></button>}
            <div className={styles.photoControls}>
              {preview && <button type="button" onClick={() => fileInput.current?.click()} disabled={busy}><Camera size={16} />{hi ? 'फ़ोटो बदलें' : 'Change photo'}</button>}
              <button type="button" aria-expanded={showUrl} onClick={() => setShowUrl(current => !current)} disabled={busy}><Link2 size={17} />{hi ? 'फ़ोटो लिंक' : 'Use photo link'}</button>
            </div>
            {showUrl && <input className={styles.urlInput} aria-label={t('community.imageUrlLabel')} type="url" placeholder={t('community.imageUrlPlaceholder')} value={photoUrl} onChange={event => { setPhotoUrl(event.target.value); setUploadedPhoto(''); }} disabled={busy} />}
          </div>
          {error && <p role="alert" className={styles.formError}>{error}</p>}
          <div className={styles.dialogFooter}>
            <span className={styles.rewardHint}><Coins size={19} />{hi ? `+${POST_REWARD} सिक्के` : `+${POST_REWARD} coins`}</span>
            <button type="submit" className={styles.primaryButton} disabled={busy || !caption.trim()}>{posting ? t('community.posting') : (hi ? 'पोस्ट साझा करें' : 'Publish post')}<ArrowUpRight size={18} /></button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

export default function Community() {
  const router = useRouter();
  const { t, language } = useLanguage();
  const hi = language === 'hi';
  const [user, setUser] = useState<User | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [plants, setPlants] = useState<Plant[]>([]);
  const [plantsStatus, setPlantsStatus] = useState<PlantsStatus>('idle');
  const [coins, setCoins] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [justEarned, setJustEarned] = useState<number | null>(null);
  const [likingIds, setLikingIds] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [sort, setSort] = useState<FeedSort>('latest');
  const [query, setQuery] = useState('');
  const feedRequest = useRef<AbortController | null>(null);
  const plantsRequest = useRef<AbortController | null>(null);
  const pendingLikes = useRef(new Set<number>());
  const coinsVersion = useRef(0);

  const fetchPosts = useCallback(async () => {
    feedRequest.current?.abort();
    const controller = new AbortController();
    feedRequest.current = controller;
    setIsLoading(true);
    setLoadError('');
    try {
      const res = await authFetch('get_community_posts.php', { signal: controller.signal });
      const data = await res.json();
      if (!res.ok || data.status !== 'success' || !Array.isArray(data.posts)) throw new Error(data.message || 'Could not load the community feed.');
      if (!controller.signal.aborted) setPosts(data.posts);
    } catch (cause) {
      if (!controller.signal.aborted) setLoadError(cause instanceof Error ? cause.message : 'Could not load the community feed.');
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
      if (feedRequest.current === controller) feedRequest.current = null;
    }
  }, []);

  const fetchPlants = useCallback(async () => {
    plantsRequest.current?.abort();
    const controller = new AbortController();
    plantsRequest.current = controller;
    setPlantsStatus('loading');
    try {
      const res = await authFetch('get_plants.php', { signal: controller.signal });
      const data = await res.json();
      if (!res.ok || data.status !== 'success' || !Array.isArray(data.plants)) throw new Error('Garden unavailable');
      if (!controller.signal.aborted) {
        setPlants(data.plants);
        setPlantsStatus('ready');
      }
    } catch {
      if (!controller.signal.aborted) setPlantsStatus('error');
    } finally {
      if (plantsRequest.current === controller) plantsRequest.current = null;
    }
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('user');
      if (!stored) throw new Error('No saved user');
      const current = JSON.parse(stored) as User;
      if (!current?.id || !current.name) throw new Error('Invalid saved user');
      setUser(current);
    } catch {
      router.replace('/login');
      return;
    }
    const controller = new AbortController();
    void fetchPosts();
    const walletVersion = coinsVersion.current;
    authFetch('get_gamification.php', { signal: controller.signal }).then(res => res.json()).then(data => {
      if (!controller.signal.aborted && walletVersion === coinsVersion.current && data.status === 'success') setCoins(Number(data.coins) || 0);
    }).catch(() => {});
    return () => {
      controller.abort();
      feedRequest.current?.abort();
      plantsRequest.current?.abort();
    };
  }, [router, fetchPosts]);

  useEffect(() => {
    if (justEarned === null) return;
    const timer = window.setTimeout(() => setJustEarned(null), 3800);
    return () => window.clearTimeout(timer);
  }, [justEarned]);

  const visiblePosts = useMemo(() => filterFeed(posts, filter, query, sort, user?.id || 0), [posts, filter, query, sort, user?.id]);
  const stats = useMemo(() => contributionStats(posts, user?.id || 0), [posts, user?.id]);

  function openComposer() {
    setComposerOpen(true);
    if (plantsStatus === 'idle' || plantsStatus === 'error') void fetchPlants();
  }

  async function createPost(draft: PostDraft) {
    if (!user) throw new Error('Please sign in again.');
    const res = await authFetch('create_post.php', {
      method: 'POST',
      body: JSON.stringify({
        plant_id: draft.plant?.id ?? null,
        plant_name: draft.plant?.name ?? null,
        caption: draft.caption,
        image_url: draft.imageUrl || null,
      }),
    });
    const data = await res.json();
    if (!res.ok || data.status !== 'success') throw new Error(data.message || (hi ? 'पोस्ट साझा नहीं हो सकी।' : 'Could not share this post.'));
    const post: Post = {
      id: Number(data.post_id), user_id: user.id, user_name: user.name,
      plant_id: draft.plant?.id ?? null, plant_name: draft.plant?.name ?? null,
      caption: draft.caption, image_url: draft.imageUrl || null,
      likes_count: 0, liked_by_me: false, coins_earned: Number(data.coins_earned) || 0,
      created_at: new Date().toISOString(),
    };
    setPosts(previous => [post, ...previous.filter(item => Number(item.id) !== post.id)]);
    coinsVersion.current += 1;
    setCoins(Number(data.coins) || 0);
    setJustEarned(post.coins_earned);
    setFilter('all'); setSort('latest'); setQuery('');
    window.dispatchEvent(new Event('pnapana:rewards'));
    // Recover an incomplete initial feed, but avoid downloading it again
    // after normal successful posts. The returned post is already inserted above.
    if (feedRequest.current || loadError) void fetchPosts();
  }

  async function toggleLike(post: Post) {
    if (!user || pendingLikes.current.has(post.id)) return;
    pendingLikes.current.add(post.id);
    setLikingIds(new Set(pendingLikes.current));
    setActionError('');
    const wasLiked = post.liked_by_me;
    const oldCount = Number(post.likes_count) || 0;
    const update = (liked: boolean, likes: number) => setPosts(previous => previous.map(item => Number(item.id) === Number(post.id) ? { ...item, liked_by_me: liked, likes_count: likes } : item));
    update(!wasLiked, Math.max(0, oldCount + (wasLiked ? -1 : 1)));
    try {
      const res = await authFetch('like_post.php', { method: 'POST', body: JSON.stringify({ post_id: post.id }) });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Could not update like.');
      update(Boolean(data.liked), Number(data.likes_count) || 0);
    } catch {
      update(wasLiked, oldCount);
      setActionError(hi ? 'लाइक अपडेट नहीं हुआ। फिर कोशिश करें।' : 'Could not update your like. Please try again.');
    } finally {
      pendingLikes.current.delete(post.id);
      setLikingIds(new Set(pendingLikes.current));
    }
  }

  if (!user) return <Loader fullScreen label={t('common.loading')} />;
  const filters: { id: FeedFilter; label: string; Icon: typeof Users }[] = [
    { id: 'all', label: hi ? 'सभी पोस्ट' : 'All posts', Icon: Users },
    { id: 'photos', label: hi ? 'फ़ोटो' : 'Photos', Icon: Images },
    { id: 'mine', label: hi ? 'मेरे पोस्ट' : 'My posts', Icon: UserRound },
    { id: 'liked', label: hi ? 'पसंद किए' : 'Liked', Icon: Heart },
  ];
  const filtering = filter !== 'all' || !!query.trim();
  const statsUnavailable = (isLoading || !!loadError) && !posts.length;

  return (
    <div className={styles.container}>
      <header className={styles.hero}>
        <div className={styles.heroContent}>
          <h1>{t('community.title')}</h1>
          <p>{hi ? 'अपने पौधों की कहानियाँ, नई पत्तियाँ और छोटे-छोटे बदलाव साथ साझा करें।' : 'Share your plant moments, celebrate new growth, and learn from other growers.'}</p>
          <div className={styles.heroActions}>
            <button className={styles.heroButton} onClick={openComposer}><Plus size={21} strokeWidth={2.5} />{hi ? 'नया पोस्ट' : 'Create post'}</button>
            <span className={styles.heroReward}><Coins size={17} />{hi ? `हर पोस्ट पर ${POST_REWARD} सिक्के` : `Earn ${POST_REWARD} coins per post`}</span>
          </div>
        </div>
      </header>

      <div className={styles.layout}>
        <section className={styles.feedColumn} aria-labelledby="community-feed-heading">
          <div className={styles.quickComposer}>
            <Avatar name={user.name} large />
            <button className={styles.composerPrompt} onClick={openComposer}>{hi ? 'आज आपके बगीचे में क्या नया है?' : "What's growing in your garden?"}</button>
            <button className={styles.photoAction} type="button" onClick={openComposer} aria-label={hi ? 'फ़ोटो के साथ पोस्ट बनाएँ' : 'Create a photo post'}><ImagePlus size={24} strokeWidth={1.8} /></button>
          </div>

          <div className={styles.feedHeader}>
            <div><h2 id="community-feed-heading">{hi ? 'कम्युनिटी फ़ीड' : 'Community feed'}</h2><span className={styles.feedCount}>{!isLoading || posts.length > 0 ? (hi ? `${visiblePosts.length} पोस्ट` : `${visiblePosts.length} ${visiblePosts.length === 1 ? 'post' : 'posts'} shown`) : t('community.loading')}</span></div>
            <button type="button" className={styles.refreshButton} onClick={fetchPosts} aria-label={hi ? 'फ़ीड रिफ़्रेश करें' : 'Refresh feed'} disabled={isLoading || likingIds.size > 0}><RefreshCw size={18} className={isLoading ? styles.spinning : ''} /><span>{hi ? 'रिफ़्रेश' : 'Refresh'}</span></button>
          </div>

          <div className={styles.feedControls}>
            <div className={styles.filterTabs} role="group" aria-label={hi ? 'पोस्ट फ़िल्टर' : 'Filter posts'}>
              {filters.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={filter === id} className={`${styles.filterButton} ${filter === id ? styles.filterActive : ''}`} onClick={() => setFilter(id)}><Icon size={17} strokeWidth={1.75} aria-hidden="true" />{label}</button>)}
            </div>
            <div className={styles.searchRow}>
              <div className={styles.search}><Search size={19} aria-hidden="true" /><input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label={hi ? 'पोस्ट खोजें' : 'Search posts'} placeholder={hi ? 'पौधे, लोग या पोस्ट खोजें' : 'Search plants, growers or posts'} />{query && <button type="button" onClick={() => setQuery('')} aria-label={hi ? 'खोज हटाएँ' : 'Clear search'}><X size={17} /></button>}</div>
              <div className={styles.sortSelect}><select aria-label={hi ? 'पोस्ट क्रम' : 'Sort posts'} value={sort} onChange={event => setSort(event.target.value as FeedSort)}><option value="latest">{hi ? 'नवीनतम' : 'Latest'}</option><option value="popular">{hi ? 'सबसे पसंदीदा' : 'Most liked'}</option></select><ChevronDown size={16} aria-hidden="true" /></div>
            </div>
          </div>

          {loadError && <div className={styles.errorState} role="alert"><span>{loadError}</span><button type="button" onClick={fetchPosts} disabled={isLoading || likingIds.size > 0}>{hi ? 'फिर कोशिश करें' : 'Try again'}</button></div>}
          {actionError && <div className={styles.errorState} role="alert"><span>{actionError}</span><button type="button" onClick={() => setActionError('')} aria-label={hi ? 'बंद करें' : 'Dismiss error'}><X size={18} /></button></div>}

          {isLoading && posts.length === 0 ? <div className={styles.feed} aria-busy="true" aria-label={t('community.loading')}>{[0, 1].map(key => <div className={styles.skeletonCard} key={key}><div className={styles.skeletonHeader}><span /><div><i /><i /></div></div><div className={styles.skeletonLine} /><div className={styles.skeletonImage} /><div className={styles.skeletonLineShort} /></div>)}</div>
            : visiblePosts.length > 0 ? <div className={styles.feed} aria-busy={isLoading}>
              {visiblePosts.map(post => {
                const own = matchesOwner(post, user.id);
                return <article key={post.id} className={styles.postCard} id={`post-${post.id}`}>
                  <div className={styles.postHeader}>
                    <Avatar name={post.user_name} />
                    <div className={styles.postAuthor}><strong>{post.user_name}{own && <span className={styles.ownLabel}> · {hi ? 'आप' : 'You'}</span>}</strong><time dateTime={post.created_at.replace(' ', 'T')}>{formatDate(post.created_at, language)}</time></div>
                    {post.plant_name && <span className={styles.plantTag}><Leaf size={15} aria-hidden="true" /><span>{post.plant_name}</span></span>}
                  </div>
                  <p className={styles.caption}>{post.caption}</p>
                  {post.image_url && <div className={styles.postImage}><PlantPhoto src={post.image_url} name={post.plant_name || (hi ? 'समुदाय के पौधे की फ़ोटो' : 'Community plant photo')} /></div>}
                  <footer className={styles.postFooter}>
                    <button type="button" className={`${styles.likeButton} ${post.liked_by_me ? styles.liked : ''}`} aria-pressed={post.liked_by_me} aria-label={post.liked_by_me ? (hi ? 'लाइक हटाएँ' : 'Unlike post') : (hi ? 'पोस्ट पसंद करें' : 'Like post')} onClick={() => toggleLike(post)} disabled={likingIds.has(post.id) || isLoading}><Heart size={22} strokeWidth={1.9} fill={post.liked_by_me ? 'currentColor' : 'none'} /><strong>{post.likes_count}</strong><span>{hi ? 'लाइक' : (Number(post.likes_count) === 1 ? 'Like' : 'Likes')}</span></button>
                    {Number(post.coins_earned) > 0 && <span className={styles.postReward}><Coins size={16} />{hi ? `${post.coins_earned} सिक्के कमाए` : `${post.coins_earned} coins earned`}</span>}
                  </footer>
                </article>;
              })}
            </div> : !loadError && <div className={styles.emptyState}>
              <div className={styles.emptyIcon}>{filtering ? <Search size={34} strokeWidth={1.5} /> : <Sprout size={36} strokeWidth={1.5} />}</div>
              <h3>{filtering ? (hi ? 'कोई पोस्ट नहीं मिली' : 'No matching posts') : (hi ? 'पहली कहानी आपकी हो सकती है' : 'Be the first to grow together')}</h3>
              <p>{filtering ? (hi ? 'दूसरे फ़िल्टर या खोज शब्द से कोशिश करें।' : 'Try a different search or change your filters.') : (hi ? 'अपने पौधे की फ़ोटो या एक छोटा अपडेट साझा करें।' : 'Share a plant photo or a small garden update to start the conversation.')}</p>
              <button className={styles.primaryButton} type="button" onClick={filtering ? () => { setFilter('all'); setQuery(''); } : openComposer}>{filtering ? (hi ? 'सभी पोस्ट देखें' : 'Show all posts') : (hi ? 'नया पोस्ट' : 'Create post')}{!filtering && <Plus size={18} />}</button>
            </div>}
        </section>

        <aside className={styles.sideRail} aria-label={hi ? 'आपकी समुदाय गतिविधि' : 'Your community activity'}>
          <section className={styles.sideCard}>
            <div className={styles.sideTitle}><h2>{hi ? 'आपकी गतिविधि' : 'Your activity'}</h2><Avatar name={user.name} /></div>
            <div className={styles.activityGrid}>
              <button type="button" className={styles.activityStat} onClick={() => { setFilter('mine'); setQuery(''); }}><span className={styles.statIcon}><Sprout size={20} /></span><strong>{statsUnavailable ? '—' : stats.posts}</strong><span>{hi ? 'मेरे पोस्ट' : 'Your posts'}</span></button>
              <button type="button" className={styles.activityStat} onClick={() => { setFilter('mine'); setQuery(''); setSort('popular'); }}><span className={`${styles.statIcon} ${styles.heartIcon}`}><Heart size={20} /></span><strong>{statsUnavailable ? '—' : stats.likes}</strong><span>{hi ? 'मिले लाइक' : 'Likes received'}</span></button>
            </div>
            <p className={styles.statScope}>{hi ? 'इस फ़ीड के पोस्ट के आधार पर' : 'Based on posts in this feed'}</p>
          </section>

          <section className={`${styles.sideCard} ${styles.rewardsCard}`}>
            <div className={styles.walletHeading}><span className={styles.walletIcon}><Coins size={23} /></span><h2>{hi ? 'आपके सिक्के' : 'Your coins'}</h2></div>
            <div className={styles.walletNumber}>{coins === null ? '—' : coins.toLocaleString(language === 'hi' ? 'hi-IN' : 'en-IN')}</div>
            <p>{hi ? `हर साझा पोस्ट से ${POST_REWARD} सिक्के कमाएँ।` : `Earn ${POST_REWARD} coins for every post you share.`}</p>
            <Link className={styles.walletLink} href="/rewards">{hi ? 'इनाम देखें' : 'View rewards'}<ArrowUpRight size={17} /></Link>
          </section>

          <Link href="/explore" className={styles.exploreCard}>
            <div><Compass size={24} strokeWidth={1.7} /><strong>{hi ? 'और पौधे खोजें' : 'Find more inspiration'}</strong><span>{hi ? 'Explore खोलें' : 'Explore plants'}</span></div>
            <ArrowUpRight size={20} />
          </Link>
        </aside>
      </div>

      {justEarned !== null && <div className={styles.toast} role="status"><span><Check size={19} strokeWidth={2.8}/></span><div><strong>{hi ? 'पोस्ट साझा हो गई!' : 'Post shared!'}</strong><p>{t('community.coinsEarned', { coins: justEarned })}</p></div><button type="button" aria-label={hi ? 'बंद करें' : 'Dismiss notification'} onClick={() => setJustEarned(null)}><X size={18} /></button></div>}
      {composerOpen && <PostComposer user={user} plants={plants} plantsStatus={plantsStatus} onRetryPlants={() => void fetchPlants()} onClose={() => setComposerOpen(false)} onPost={createPost} />}
    </div>
  );
}
