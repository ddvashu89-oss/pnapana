export type Post = {
  id: number;
  user_id: number;
  user_name: string;
  plant_id: number | null;
  plant_name: string | null;
  caption: string;
  image_url: string | null;
  likes_count: number;
  liked_by_me: boolean;
  coins_earned: number;
  created_at: string;
};

export type FeedFilter = 'all' | 'photos' | 'mine' | 'liked';
export type FeedSort = 'latest' | 'popular';

function timestamp(value: string): number {
  return Date.parse(value.replace(' ', 'T')) || 0;
}

export function matchesOwner(post: Post, userId: number): boolean {
  return Number(post.user_id) === Number(userId);
}

export function filterFeed(posts: Post[], filter: FeedFilter, query: string, sort: FeedSort, userId: number): Post[] {
  const search = query.trim().toLocaleLowerCase();
  return posts.filter(post => {
    if (filter === 'photos' && !post.image_url) return false;
    if (filter === 'mine' && !matchesOwner(post, userId)) return false;
    if (filter === 'liked' && !post.liked_by_me) return false;
    if (!search) return true;
    return [post.caption, post.user_name, post.plant_name].some(value => String(value ?? '').toLocaleLowerCase().includes(search));
  }).sort((a, b) => {
    if (sort === 'popular' && Number(b.likes_count) !== Number(a.likes_count)) {
      return Number(b.likes_count) - Number(a.likes_count);
    }
    return timestamp(b.created_at) - timestamp(a.created_at) || Number(b.id) - Number(a.id);
  });
}

export function contributionStats(posts: Post[], userId: number) {
  const ownPosts = posts.filter(post => matchesOwner(post, userId));
  return {
    posts: ownPosts.length,
    likes: ownPosts.reduce((total, post) => total + (Number(post.likes_count) || 0), 0),
  };
}

export function avatarDetails(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = words.slice(0, 2).map(word => Array.from(word)[0]).join('').toLocaleUpperCase() || '?';
  const tone = Array.from(name).reduce((total, char) => total + (char.codePointAt(0) || 0), 0) % 4;
  return { initials, tone };
}

export function isPhotoUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}
