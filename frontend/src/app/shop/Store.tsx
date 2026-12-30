'use client';
import Link from 'next/link';
import GardenAssistant from '@/components/GardenAssistant';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { authFetch } from '@/lib/api';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownUp,
  Check,
  ChevronDown,
  Droplet,
  Flower2,
  Gauge,
  GitCompare,
  Heart,
  Layers,
  Leaf,
  Package,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  Shovel,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  X,
  ArrowLeft,
} from 'lucide-react';
import {
  categories,
  defaults,
  departments,
  DEFAULT_SETTINGS,
  loadCatalog,
  merge,
  money,
  pick,
  publishCount,
  results,
  season,
  shop,
  suggestions,
  takePending,
  tasks,
  TEST_UPI_ID,
  type Account,
  type Basket,
  type Catalog,
  type Filter,
  type Pack,
  type Product,
} from '@/lib/shop';
import { Filters, Picture, Quantity, Sheet } from './Controls';
import Checkout from './Checkout';
import ProductDetail, { stockNote } from './ProductDetail';

const icons: Record<string, typeof Leaf> = {
  fertilisers: Sprout,
  soil: Layers,
  tools: Shovel,
  watering: Droplet,
  meters: Gauge,
  protection: Shield,
  planters: Flower2,
  kits: Package,
};
const sorting: Record<string, string> = {
  featured: 'Featured',
  relevance: 'Best match',
  cheap: 'Price, low to high',
  high: 'Price, high to low',
  az: 'Name, A to Z',
};
const empty: Basket = { cart: {}, saved: [] };
const paths = ['cart', 'orders', 'addresses', 'offers', 'buy'];
function stored(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
function remember(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Optional convenience data.
  }
}
/** Care tags from a user's saved plants: placement and recognisable species names. */
function plantTags(plants: { species?: string; name?: string; placement?: string }[]) {
  const tags = new Set<string>();
  const text = plants.map((p) => `${p.species || ''} ${p.name || ''}`).join(' ').toLowerCase();
  for (const p of plants) {
    if (p.placement === 'indoor') tags.add('indoor');
    if (p.placement === 'outdoor') tags.add('balcony');
  }
  const words: [string, string[]][] = [
    ['succulent', ['succulent', 'cactus', 'snake', 'sansevieria', 'aloe', 'jade', 'zz']],
    ['orchid', ['orchid']],
    ['roses', ['rose']],
    ['climbers', ['money plant', 'pothos', 'monstera', 'philodendron', 'epipremnum']],
    ['vegetables', ['tomato', 'chilli', 'tulsi', 'basil', 'mint', 'ocimum', 'capsicum']],
    ['flowering', ['hibiscus', 'jasmine', 'marigold', 'bougainvillea', 'periwinkle']],
  ];
  for (const [tag, needles] of words) if (needles.some((n) => text.includes(n))) tags.add(tag);
  if (!tags.size) tags.add('beginner');
  return [...tags];
}
/** Care tags for reminders due now. Disease follow-ups never map to treatments. */
function taskTags(data: { notifications?: unknown[]; care_reminders?: { type: string }[] }) {
  const tags = new Set<string>();
  if (data.notifications?.length) ['watering', 'monitoring', 'dry-soil'].forEach((t) => tags.add(t));
  const map: Record<string, string[]> = {
    fertilizer: ['nutrition'],
    fertilizer_weeks: ['nutrition'],
    repotting: ['repot'],
    leaf_cleaning_days: ['dusty-leaves'],
    light_review_days: ['low-light'],
    health_check_days: ['monitoring'],
  };
  for (const r of data.care_reminders || []) map[r.type]?.forEach((t) => tags.add(t));
  return [...tags];
}

export default function Store() {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const [catalog, setCatalog] = useState<Catalog>();
  const products = useMemo(() => catalog?.products || [], [catalog]);
  const preview = !!catalog?.sample;
  const settings = catalog?.settings || DEFAULT_SETTINGS;
  const [ready, setReady] = useState(false);
  const [signed, setSigned] = useState(false);
  const [message, setMessage] = useState('');
  const [toast, setToast] = useState('');
  const [basket, setBasket] = useState<Basket>(empty);
  const revision = useRef(0);
  const queue = useRef(Promise.resolve());
  const [panel, show] = useState('');
  const [filter, setFilter] = useState(defaults);
  const [query, search] = useState('');
  const [typed, setTyped] = useState('');
  const [suggest, setSuggest] = useState(false);
  const [sort, setSort] = useState('featured');
  const [savedOnly, setSavedOnly] = useState(false);
  const [limit, setLimit] = useState(12);
  const [chosen, choose] = useState<Record<string, string>>({});
  const [detail, setDetail] = useState<Product>();
  const [recent, setRecent] = useState<string[]>([]);
  const [compare, setCompare] = useState<string[]>([]);
  const [alerts, setAlerts] = useState<string[]>([]);
  const [garden, setGarden] = useState<{ plants: string[]; tasks: string[]; count: number }>();
  const [buy, setBuy] = useState(false);
  const { cart, saved } = basket;
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const close = () => show('');
  const flash = (text: string) => {
    setToast(text);
    window.setTimeout(() => setToast((t) => (t === text ? '' : t)), 2600);
  };
  const scroll = () => requestAnimationFrame(() => document.getElementById('catalogue')?.scrollIntoView());
  function browse(f: Filter = defaults, only = false, keep = false) {
    setFilter(f);
    setSavedOnly(only);
    setLimit(12);
    close();
    if (!keep) {
      search('');
      setTyped('');
      setSort('featured');
    }
    scroll();
  }
  function open(p: Product, a?: Pack) {
    setDetail(p);
    show('details');
    if (a) choose((old) => ({ ...old, [p.slug]: a.sku }));
    setRecent((old) => {
      const next = [p.slug, ...old.filter((x) => x !== p.slug)].slice(0, 12);
      remember('shop.recent', next);
      return next;
    });
    if (signed && !preview) shop('viewed', { slug: p.slug }).catch(() => {});
  }

  useEffect(() => {
    let active = true;
    async function load() {
      const session = stored('user');
      const data = await loadCatalog();
      if (!active) return;
      const list = data.products;
      const key = data.sample ? 'shop.preview' : 'shop.guest';
      const local = stored(key);
      const guest: Basket = local?.cart && Array.isArray(local.saved) ? local : empty;
      // Items added from Garden AI, Plant Doctor or the dashboard while away from the shop.
      for (const [sku, n] of Object.entries(takePending())) guest.cart[sku] = Math.min(99, (guest.cart[sku] || 0) + n);
      let next = merge(list, empty, guest);
      const localRecent: string[] = Array.isArray(stored('shop.recent')) ? stored('shop.recent') : [];
      let recentList = localRecent;
      let alertList: string[] = Array.isArray(stored('shop.alerts')) ? stored('shop.alerts') : [];
      if (!data.sample && session?.token) {
        try {
          const account = await shop<Account>('account');
          if (!active) return;
          revision.current = account.revision;
          next = merge(list, account.basket, guest);
          recentList = [...new Set([...localRecent, ...(account.recent || [])])].slice(0, 12);
          alertList = (account.alerts || []).map((a) => a.sku);
          if (Object.keys(guest.cart).length || guest.saved.length) {
            const synced = await shop<{ revision: number }>('sync', { ...next, revision: account.revision });
            revision.current = synced.revision;
            localStorage.removeItem(key);
          }
          const back = (account.alerts || []).filter((a) => a.stock > 0);
          if (back.length) setToast(`${back.length} item${back.length > 1 ? 's' : ''} you were waiting for ${back.length > 1 ? 'are' : 'is'} back in stock.`);
        } catch {
          setMessage('Your saved cart could not be loaded. Items added now stay on this device.');
        }
      } else {
        remember(key, next);
      }
      if (!active) return;
      setBasket(next);
      setSigned(!!session?.token);
      setRecent(recentList.filter((slug) => list.some((p) => p.slug === slug)));
      setAlerts(alertList);
      setCatalog(data);
      setReady(true);
      const params = new URLSearchParams(location.search);
      const view = params.get('view') || '';
      const cat = params.get('category');
      const q = params.get('q');
      const product = list.find((p) => p.slug === params.get('product'));
      if (product) {
        setDetail(product);
        show(view === 'ai' ? 'product-ai' : 'details');
      } else if (cat && Object.hasOwn(categories, cat)) browse({ ...defaults, category: cat });
      else if (q) {
        search(q.slice(0, 90));
        setTyped(q.slice(0, 90));
        setSort('relevance');
        scroll();
      } else if (view === 'saved') browse(defaults, true);
      else if ([...paths, 'finder', 'ai', 'compare'].includes(view)) show(view);
      if (params.get('focus') === 'search') requestAnimationFrame(() => document.getElementById('shop-search')?.focus());
      if (session?.token) {
        Promise.all([
          authFetch('get_plants.php').then((r) => r.json()),
          authFetch('get_notifications.php').then((r) => r.json()),
        ])
          .then(([plants, notes]) => {
            if (!active || plants.status !== 'success') return;
            setGarden({ plants: plantTags(plants.plants || []), tasks: notes.status === 'success' ? taskTags(notes) : [], count: (plants.plants || []).length });
          })
          .catch(() => {});
      }
    }
    load().catch(() => {
      if (active) setMessage('The store could not load. Please refresh to try again.');
    });
    return () => {
      active = false;
    };
    // Read the initial deep link once. Filtering must not reset on edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready) publishCount(count);
  }, [count, ready]);

  // Debounced search: suggestions update as you type, results after a short pause.
  useEffect(() => {
    const id = window.setTimeout(() => {
      search(typed);
      setLimit(12);
      if (typed && sort === 'featured') setSort('relevance');
    }, 180);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);

  // Keep the robots policy honest: sample listings must not be indexed as real products.
  useEffect(() => {
    if (!preview) return;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, follow';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [preview]);

  function update(next: Basket) {
    if (!ready) return;
    setBasket(next);
    if (preview || !signed) {
      remember(preview ? 'shop.preview' : 'shop.guest', next);
    } else {
      queue.current = queue.current
        .then(async () => {
          const res = await shop<{ revision: number }>('sync', { ...next, revision: revision.current });
          revision.current = res.revision;
        })
        .catch(() => setMessage('Cart sync failed. Refresh before checking out.'));
    }
  }
  function quantity(a: Pack, n: number, announce = false) {
    const next = { ...cart };
    if (n > 0) next[a.sku] = Math.min(99, a.stock, n);
    else delete next[a.sku];
    update({ ...basket, cart: next });
    if (announce) flash('Added to cart');
  }
  function addMany(packs: Pack[]) {
    const next = { ...cart };
    for (const a of packs) if (a.stock) next[a.sku] = Math.min(99, a.stock, (next[a.sku] || 0) + 1);
    update({ ...basket, cart: next });
    flash(`${packs.length} items added to cart`);
  }
  function toggleSaved(slug: string) {
    const on = saved.includes(slug);
    update({ cart, saved: on ? saved.filter((x) => x !== slug) : [...saved, slug] });
    flash(on ? 'Removed from wishlist' : 'Saved to wishlist');
  }
  function toggleCompare(slug: string) {
    setCompare((old) => {
      if (old.includes(slug)) return old.filter((x) => x !== slug);
      if (old.length >= 3) {
        flash('Compare up to 3 products. Remove one first.');
        return old;
      }
      return [...old, slug];
    });
  }
  async function toggleAlert(a: Pack) {
    const on = !alerts.includes(a.sku);
    const next = on ? [...alerts, a.sku] : alerts.filter((x) => x !== a.sku);
    setAlerts(next);
    if (signed && !preview) {
      try {
        await shop('alert', { sku: a.sku, on });
      } catch (e) {
        setAlerts(alerts);
        flash(e instanceof Error ? e.message : 'Could not save the alert.');
        return;
      }
    } else remember('shop.alerts', next);
    flash(on ? 'You will see a notice here when it is back in stock' : 'Stock alert removed');
  }
  function fav(p: Product) {
    const on = saved.includes(p.slug);
    return (
      <button
        className={'save plain ' + (on ? 'on' : '')}
        aria-pressed={on}
        aria-label={(on ? 'Remove from wishlist: ' : 'Save to wishlist: ') + p.name}
        onClick={() => toggleSaved(p.slug)}
      >
        <Heart size={19} />
      </button>
    );
  }
  // Make a category opened from Garden AI visible in the horizontal list.
  const categoriesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = categoriesRef.current;
    const selected = strip?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (!strip || !selected) return;
    const offset = selected.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    if (offset < 0 || offset + selected.offsetWidth > strip.clientWidth - 16) {
      strip.scrollLeft += offset - (strip.clientWidth - selected.offsetWidth) / 2;
    }
  }, [filter.category]);

  const source = savedOnly ? products.filter((p) => saved.includes(p.slug)) : products;
  const rows = results(source, filter, query, sort, chosen);
  const pack = detail?.packs.find((a) => a.sku === chosen[detail.slug]) || detail?.packs.find((a) => a.stock) || detail?.packs[0];
  const tips = suggestions(products, typed);
  const browsing = !query && !savedOnly && filter === defaults;
  const title = savedOnly
    ? 'Wishlist'
    : query
      ? 'Search results'
      : filter.category === 'all'
        ? 'Shop all'
        : categories[filter.category];
  const tags = [
    query,
    filter.essential ? 'Essentials' : '',
    filter.space,
    filter.big ? 'Bulk sizes' : '',
    filter.min ? 'From ' + money(filter.min) : '',
    filter.max ? 'Up to ' + money(filter.max) : '',
    filter.available ? 'In stock' : '',
    tasks[filter.task]?.[0],
  ].filter(Boolean);
  const now = season();
  const shelves = useMemo(() => {
    if (!products.length) return [];
    const list: { id: string; title: string; note: string; items: Product[] }[] = [];
    if (garden?.count)
      list.push({ id: 'garden', title: 'Recommended for your garden', note: `Based on the ${garden.count} plant${garden.count > 1 ? 's' : ''} in My Garden`, items: pick(products, garden.plants, { limit: 8 }) });
    if (garden?.tasks.length)
      list.push({ id: 'task', title: 'Supplies for your next care task', note: 'Matched to reminders due in your garden', items: pick(products, garden.tasks, { limit: 8 }) });
    list.push({ id: 'season', title: `${now.name} garden essentials`, note: 'Picked for the season in India', items: pick(products, now.tags, { limit: 8 }) });
    list.push({ id: 'indoor', title: 'Indoor gardening essentials', note: 'For houseplants on shelves and windowsills', items: pick(products, ['indoor', 'dusty-leaves', 'monitoring', 'humidity'], { limit: 8 }) });
    list.push({ id: 'budget', title: 'Under ₹300', note: 'Useful basics within a small budget', items: pick(products, [], { budget: 30000, limit: 12 }) });
    // Each product appears on one shelf only, so the rails stay varied.
    const seen = new Set<string>();
    return list
      .map((s) => {
        const items = s.items.filter((p) => !seen.has(p.slug)).slice(0, 4);
        items.forEach((p) => seen.add(p.slug));
        return { ...s, items };
      })
      .filter((s) => s.items.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, garden]);
  const cartBadge = <b className="numCart">{count}</b>;
  const savedBadge = !!saved.length && <b className="numSaved">{saved.length}</b>;
  const compared = compare.map((slug) => products.find((p) => p.slug === slug)).filter((p): p is Product => !!p);

  const card = (p: Product, a: Pack, packs: Pack[]) => (
    <article className="card" key={p.slug}>
      <div className="face">
        <Picture product={p} open={() => open(p, a)} />
        {p.category === 'kits' || p.category === 'gifts' ? (
          <span className="ribbon rib3">Kit</span>
        ) : p.featured ? (
          <span className="ribbon rib2">Featured</span>
        ) : (
          p.essential && <span className="ribbon">Essential</span>
        )}
        {fav(p)}
      </div>
      <h3>
        <button onClick={() => open(p, a)}>{p.name}</button>
      </h3>
      <div className="item-spec">
        {packs.length === 1 ? (
          <span className="only">{a.label}</span>
        ) : (
          <label className="unit-select border">
            {a.label}
            <ChevronDown size={14} />
            <select aria-label={'Size of ' + p.name} value={a.sku} onChange={(e) => choose({ ...chosen, [p.slug]: e.target.value })}>
              {packs.map((k) => (
                <option key={k.sku} value={k.sku}>
                  {k.label} · {money(k.price)}
                </option>
              ))}
            </select>
          </label>
        )}
        {a.stock > 0 && a.stock <= settings.low_stock && <span className="stock low">Only {a.stock} left</span>}
      </div>
      <div className="card-bottom">
        <span className="price">{money(a.price)}</span>
        {cart[a.sku] ? (
          <Quantity n={cart[a.sku]} name={p.name} max={a.stock} set={(n) => quantity(a, n)} />
        ) : a.stock ? (
          <button className="add border" onClick={() => quantity(a, 1, true)} aria-label={'Add ' + p.name + ' to cart'}>
            <Plus size={17} />
            Add
          </button>
        ) : (
          <button className="add border" onClick={() => toggleAlert(a)} aria-pressed={alerts.includes(a.sku)}>
            {alerts.includes(a.sku) ? 'Alert set' : 'Notify me'}
          </button>
        )}
      </div>
      <label className="compare-check">
        <input type="checkbox" checked={compare.includes(p.slug)} onChange={() => toggleCompare(p.slug)} />
        Compare
      </label>
    </article>
  );

  return (
    <div className="pna-store">
      <a className="skip" href="#catalogue">
        Skip to products
      </a>
      <div className="test-banner" role="note">
        <strong>TEST MODE</strong> — No real money will be transferred.{' '}
        {preview ? 'Sample products and sample prices.' : 'Orders are simulated.'}
      </div>

      <div className="wrap">
        <section className="hero">
          <div className="hero-art" role="img" aria-label="Garden tools and plant care supplies" />
          <div className="hero-copy">
            <h1>
              {hi ? (
                <>
                  बगीचे की <em>दुकान</em>
                </>
              ) : (
                <>
                  Garden <em>shop</em>
                </>
              )}
            </h1>
            <p>{hi ? 'घर और बालकनी के लिए खाद, मिट्टी और औज़ार।' : 'Supplies matched to your plants, your space and the season.'}</p>
            <button className="solid" onClick={() => show('ai')}>
              <Sparkles size={17} />
              {hi ? 'AI से पूछें' : 'Ask the shopping assistant'}
            </button>
          </div>
        </section>
        {settings.banner && <p className="store-banner">{settings.banner}</p>}
        <div className="shopContext">
          <button className="shopMode" onClick={() => show('info')}>
            <Leaf size={16} />
            {!ready ? 'Garden supplies' : preview ? 'Sample catalogue · Test UPI' : 'Test checkout · No real payments'}
          </button>
          <div className="shortcuts">
            <Link href={signed ? '/dashboard/' : '/'}>
              <ArrowLeft size={16} />
              {signed ? 'My garden' : 'Home'}
            </Link>
            <button onClick={() => show('finder')}>
              <Sparkles size={16} />
              Care finder
            </button>
            <button onClick={() => show('orders')}>
              <Package size={16} />
              My orders
            </button>
          </div>
        </div>
        <div className="shopTools">
          <form
            className="search"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              search(typed);
              setSuggest(false);
              scroll();
            }}
          >
            <button aria-label="Search">
              <Search size={20} />
            </button>
            <input
              id="shop-search"
              type="search"
              role="combobox"
              aria-label="Search garden supplies"
              aria-expanded={suggest && !!(tips.products.length || tips.departments.length)}
              aria-controls="shop-suggestions"
              aria-autocomplete="list"
              autoComplete="off"
              placeholder={hi ? 'सामान खोजें' : 'Search fertiliser, pots, meters…'}
              maxLength={90}
              value={typed}
              onFocus={() => setSuggest(true)}
              onBlur={() => window.setTimeout(() => setSuggest(false), 150)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSuggest(false);
              }}
              onChange={(e) => {
                setTyped(e.target.value);
                setSuggest(true);
              }}
            />
            <button
              type="button"
              aria-label="Clear search"
              hidden={!typed}
              onClick={() => {
                setTyped('');
                search('');
              }}
            >
              <X size={18} />
            </button>
            {suggest && (tips.products.length > 0 || tips.departments.length > 0) && (
              <ul className="suggestions" id="shop-suggestions" role="listbox">
                {tips.departments.map((d) => (
                  <li key={d} role="option" aria-selected={false}>
                    <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => browse({ ...defaults, category: d })}>
                      <Layers size={15} /> {departments[d]} <span>Department</span>
                    </button>
                  </li>
                ))}
                {tips.products.map((p) => (
                  <li key={p.slug} role="option" aria-selected={false}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setSuggest(false);
                        open(p);
                      }}
                    >
                      <Search size={15} /> {p.name} <span>{departments[p.category] || categories[p.category]}</span>
                    </button>
                  </li>
                ))}
                <li role="option" aria-selected={false}>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => show('ai')}>
                    <Sparkles size={15} /> Ask the assistant about “{typed.slice(0, 40)}”
                  </button>
                </li>
              </ul>
            )}
          </form>
          <div className="actions">
            {!!compare.length && (
              <button className="plain saved-nav" aria-label={`Compare ${compare.length} products`} onClick={() => show('compare')}>
                <GitCompare size={22} />
                <b className="numSaved">{compare.length}</b>
              </button>
            )}
            <button className="plain saved-nav" aria-label="Wishlist" aria-pressed={savedOnly} onClick={() => browse(defaults, !savedOnly)}>
              <Heart size={25} />
              {savedBadge}
            </button>
            <button className="solid" onClick={() => show('cart')}>
              <ShoppingBag size={20} />
              Cart {cartBadge}
            </button>
          </div>
        </div>
        {message && (
          <div role="alert" className="notice">
            {message}
            <button onClick={() => location.reload()}>Refresh</button>
          </div>
        )}
        {ready && browsing && (
          <div className="shelves">
            {shelves.map((s) => (
              <section className="shelf" key={s.id} aria-labelledby={'shelf-' + s.id}>
                <div className="shelf-head">
                  <div>
                    <h2 id={'shelf-' + s.id}>{s.title}</h2>
                    <p>{s.note}</p>
                  </div>
                </div>
                <div className="shelf-row">
                  {s.items.map((p) => {
                    const a = p.packs.find((x) => x.stock) || p.packs[0];
                    return card(p, a, p.packs);
                  })}
                </div>
              </section>
            ))}
            {!signed && (
              <p className="shelf-cta">
                <Sprout size={18} />
                <span>
                  <Link href="/login/?return=shop">Sign in</Link> to see supplies matched to the plants in your garden.
                </span>
              </p>
            )}
          </div>
        )}
        <section id="catalogue" aria-labelledby="heading">
          <div className={'catalogue-head ' + (title.length > 8 ? 'heading-wide' : '')}>
            <div className="title">
              <h2 id="heading">{title}</h2>
              <span role="status" id="total">
                {!ready ? 'Loading…' : rows.length === 1 ? '1 product' : rows.length + ' products'}
              </span>
            </div>
            <div className="refine">
              <button className="border" onClick={() => show('filters')}>
                <SlidersHorizontal size={18} />
                Filters
              </button>
              <label className="sort border">
                <ArrowDownUp size={18} />
                <span className="sortLabel">Sort by</span>
                <span id="sorted">{sorting[sort]}</span>
                <ChevronDown size={16} />
                <select
                  value={sort}
                  aria-label="Sort products"
                  onChange={(e) => {
                    setSort(e.target.value);
                    setLimit(12);
                  }}
                >
                  {Object.entries(sorting).map(([id, label]) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
          <div ref={categoriesRef} className="categories" role="group" aria-label="Departments">
            {Object.entries({ all: 'All', ...departments }).map(([category, label]) => {
              const Icon = icons[category] || Leaf;
              return (
                <button
                  className={category === filter.category ? 'chosen' : ''}
                  key={category}
                  aria-pressed={category === filter.category}
                  onClick={() => {
                    setFilter(category === 'all' ? defaults : { ...filter, category, task: -1, essential: false });
                    if (category === 'all') {
                      setSavedOnly(false);
                      search('');
                      setTyped('');
                    }
                    setLimit(12);
                  }}
                >
                  <Icon size={18} />
                  {label}
                </button>
              );
            })}
          </div>
          {!!tags.length && (
            <div id="tags">
              {tags.map((tag, i) => (
                <span key={i}>{tag}</span>
              ))}
              <button className="underline" onClick={() => browse()}>
                Clear filters
              </button>
            </div>
          )}
          <div className="grid">
            {!ready && !message && [1, 2, 3, 4, 5, 6, 7, 8].map((i) => <div className="visual skeleton-card" key={i} />)}
            {ready && !rows.length && (
              <div className="empty">
                <Leaf />
                <h3>{savedOnly ? 'Your wishlist is empty' : 'No matching supplies'}</h3>
                <p>{savedOnly ? 'Tap the heart on any product to save it here.' : 'Try another word, or ask the assistant what you need.'}</p>
                <div className="choices">
                  <button className="border" onClick={() => browse()}>
                    Browse all products
                  </button>
                  {!savedOnly && (
                    <button className="soft" onClick={() => show('ai')}>
                      <Sparkles size={16} /> Ask the assistant
                    </button>
                  )}
                </div>
              </div>
            )}
            {rows.slice(0, limit).map(({ p, a, packs }) => card(p, a, packs))}
          </div>
          {rows.length > limit && (
            <div id="more">
              <p>
                Showing {limit} of {rows.length}
              </p>
              <button className="border" onClick={() => setLimit(limit + 12)}>
                Load more
              </button>
            </div>
          )}
        </section>
        {!!recent.length && (
          <section className="shelf recent" aria-labelledby="recent-heading">
            <div className="shelf-head">
              <h2 id="recent-heading">Recently viewed</h2>
              <button
                className="underline"
                onClick={() => {
                  setRecent([]);
                  remember('shop.recent', []);
                }}
              >
                Clear
              </button>
            </div>
            <div className="recent-row">
              {recent.map((slug) => {
                const p = products.find((p) => p.slug === slug);
                return (
                  p && (
                    <button className="recent-item" key={slug} onClick={() => open(p)}>
                      <Picture product={p} />
                      <span>{p.name}</span>
                    </button>
                  )
                );
              })}
            </div>
          </section>
        )}

        <aside className="shopLinks" aria-label="More from Pnapana">
          <Link href="/plant-doctor/">
            <Sparkles size={17} />
            Plant Doctor
          </Link>
          <Link href="/garden-manager/">
            <Sprout size={17} />
            Garden Manager
          </Link>
          <Link href="/care-guide/">
            <Leaf size={17} />
            Care guide
          </Link>
          <button onClick={() => show('info')}>Delivery &amp; returns</button>
          <button onClick={() => window.scrollTo(0, 0)}>Back to top ↑</button>
        </aside>
      </div>
      {(panel === 'ai' || panel === 'product-ai') && (
        <Sheet
          kind="advice"
          title={panel === 'product-ai' ? detail?.name || 'Shopping assistant' : 'Shopping assistant'}
          close={() => show(panel === 'product-ai' ? 'details' : '')}
        >
          {signed ? (
            <GardenAssistant
              mode="shop"
              product={panel === 'product-ai' ? detail?.name : undefined}
              available={products.filter((p) => p.packs.some((a) => a.stock > 0)).map((p) => p.category)}
              onCategory={(category) => browse({ ...defaults, category, available: true })}
              onOpen={(slug) => {
                const p = products.find((x) => x.slug === slug);
                if (p) open(p);
              }}
              onAdd={(sku) => {
                const p = products.find((x) => x.packs.some((a) => a.sku === sku));
                const a = p?.packs.find((x) => x.sku === sku);
                if (a) quantity(a, (cart[sku] || 0) + 1, true);
              }}
            />
          ) : (
            <div className="aiWelcome">
              <Sparkles size={28} />
              <h3>Ask about your plants</h3>
              <p>Sign in to get answers that use your saved garden and local weather. Personal AI chat is included with Premium.</p>
              <Link
                className="solid"
                href={'/login/?return=shop-ai' + (panel === 'product-ai' && detail ? '&product=' + encodeURIComponent(detail.slug) : '')}
              >
                Sign in to Pnapana
              </Link>
            </div>
          )}
          <div className="choices">
            <button className="border" onClick={() => show('finder')}>
              Free care finder
            </button>
            {signed && (
              <Link className="border" href="/garden-manager/">
                Garden Manager ↗
              </Link>
            )}
          </div>
        </Sheet>
      )}
      {['finder', 'filters'].includes(panel) && (
        <Filters
          finder={panel === 'finder'}
          current={filter}
          close={close}
          count={(f) => results(panel === 'finder' ? products : source, f, panel === 'finder' ? '' : query, sort, chosen).length}
          apply={(f) => browse(f, panel === 'filters' && savedOnly, panel === 'filters')}
        />
      )}
      {panel === 'details' && detail && pack && (
        <Sheet key={detail.slug} kind="details" title={categories[detail.category]} close={close}>
          <ProductDetail
            key={detail.slug}
            product={detail}
            pack={pack}
            products={products}
            cart={cart}
            sample={preview}
            lowStock={settings.low_stock}
            comparing={compare.includes(detail.slug)}
            alerted={alerts.includes(pack.sku)}
            fav={fav(detail)}
            choose={(sku) => choose({ ...chosen, [detail.slug]: sku })}
            open={(p) => open(p)}
            add={(a, n) => {
              quantity(a, (cart[a.sku] || 0) + n);
              show('cart');
            }}
            addPair={(packs) => {
              addMany(packs);
              show('cart');
            }}
            buy={(a, n) => {
              quantity(a, (cart[a.sku] || 0) + n);
              setBuy(true);
              show('buy');
            }}
            toggleCompare={() => toggleCompare(detail.slug)}
            toggleAlert={toggleAlert}
            askAi={() => show('product-ai')}
          />
        </Sheet>
      )}
      {panel === 'compare' && (
        <Sheet kind="compare" title="Compare products" close={close}>
          {compared.length < 2 ? (
            <div className="empty">
              <GitCompare />
              <h3>Choose at least two products</h3>
              <p>Tick Compare on up to three product cards.</p>
            </div>
          ) : (
            <div className="compare-table" role="table" aria-label="Product comparison" style={{ "--cols": compared.length } as React.CSSProperties}>
              <div role="row" className="compare-row head">
                <span role="columnheader">Product</span>
                {compared.map((p) => (
                  <span role="columnheader" key={p.slug}>
                    <Picture product={p} />
                    <button className="underline" onClick={() => open(p)}>
                      {p.name}
                    </button>
                  </span>
                ))}
              </div>
              {[
                ['Price from', (p: Product) => money(Math.min(...p.packs.map((a) => a.price)))],
                ['Sizes', (p: Product) => p.packs.map((a) => a.label).join(', ')],
                ['Department', (p: Product) => categories[p.category]],
                ['Space', (p: Product) => (p.space === 'both' ? 'Indoor & outdoor' : p.space)],
                ['Availability', (p: Product) => stockNote(p.packs.find((a) => a.stock) || p.packs[0], settings.low_stock)],
                ['In the box', (p: Product) => (p.contents ? p.contents.split('|').join(', ') : '—')],
              ].map(([label, value]) => (
                <div role="row" className="compare-row" key={label as string}>
                  <span role="rowheader">{label as string}</span>
                  {compared.map((p) => (
                    <span role="cell" key={p.slug}>
                      {(value as (p: Product) => React.ReactNode)(p)}
                    </span>
                  ))}
                </div>
              ))}
              <div role="row" className="compare-row">
                <span role="rowheader">Actions</span>
                {compared.map((p) => {
                  const a = p.packs.find((x) => x.stock);
                  return (
                    <span role="cell" key={p.slug} className="compare-actions">
                      <button className="border" disabled={!a} onClick={() => a && quantity(a, (cart[a.sku] || 0) + 1, true)}>
                        {cart[a?.sku || ''] ? <Check size={16} /> : <Plus size={16} />} Add
                      </button>
                      <button className="underline" onClick={() => toggleCompare(p.slug)}>
                        Remove
                      </button>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </Sheet>
      )}
      {panel === 'info' && (
        <Sheet kind="info" title="Delivery & returns" close={close}>
          <div className="info-list">
            <p>
              <strong>TEST MODE — No real money will be transferred.</strong> Real payments and shipping are switched off.
            </p>
            <p>
              Delivery costs {money(settings.delivery_fee)} below {money(settings.free_from)} and is free above it. Delivery dates are estimates from
              PIN-code zones.
            </p>
            <p>Returns can be requested within 7 days of delivery from My orders. Approved returns are refunded to the original payment method once real payments exist.</p>
            <p>
              Test UPI ID: <code>{catalog?.testUpi || TEST_UPI_ID}</code>. It cannot receive money. Never enter a UPI PIN or bank details for a test order.
            </p>
            {preview && <p>The catalogue shows sample products and sample prices for testing. Reviews are only collected after real deliveries.</p>}
          </div>
        </Sheet>
      )}
      {paths.includes(panel) && ready && catalog && (
        <Checkout
          start={panel === 'buy' ? 'cart' : panel}
          buyNow={panel === 'buy' && buy}
          products={products}
          cart={cart}
          saved={saved}
          update={(cart) => update({ cart, saved })}
          saveForLater={(sku, slug) => {
            const next = { ...cart };
            delete next[sku];
            update({ cart: next, saved: saved.includes(slug) ? saved : [...saved, slug] });
            flash('Saved for later');
          }}
          moveToCart={(slug) => {
            const p = products.find((x) => x.slug === slug);
            const a = p?.packs.find((x) => x.stock);
            if (!a) return flash('This item is out of stock.');
            update({ cart: { ...cart, [a.sku]: Math.min(99, (cart[a.sku] || 0) + 1) }, saved: saved.filter((x) => x !== slug) });
          }}
          signed={signed}
          preview={preview}
          mock={catalog.mock}
          settings={settings}
          coupons={catalog.coupons}
          testUpi={catalog.testUpi || TEST_UPI_ID}
          close={() => {
            setBuy(false);
            close();
          }}
        />
      )}
      <div className="toast" role="status" aria-live="polite" hidden={!toast}>
        {toast}
      </div>
    </div>
  );
}
