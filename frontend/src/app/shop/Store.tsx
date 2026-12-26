'use client';
import Link from 'next/link';
import GardenAssistant from '@/components/GardenAssistant';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownUp,
  ChevronDown,
  Droplet,
  Flower2,
  Gift,
  Heart,
  Layers,
  LayoutGrid,
  Leaf,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  Shovel,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Package,
  X,
} from 'lucide-react';
import {
  categories,
  defaults,
  merge,
  money,
  results,
  shop,
  tasks,
  type Account,
  type Basket,
  type Filter,
  type Pack,
  type Product,
} from '@/lib/shop';
import { Filters, Picture, Quantity, Sheet } from './Controls';
import Checkout from './Checkout';
import samples from './preview.json';

const icons = [LayoutGrid, Sprout, Shield, Shovel, Layers, Droplet, Flower2, Gift];
const sorting: Record<string, string> = {
  featured: 'Featured',
  cheap: 'Price, low to high',
  high: 'Price, high to low',
  az: 'Name, A to Z',
};
const empty: Basket = { cart: {}, saved: [] };
const paths = ['cart', 'orders', 'addresses', 'offers'];
function stored(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
}
export default function Store() {
  const { language } = useLanguage();
  const hi = language === 'hi';
  const [products, setProducts] = useState<Product[]>([]);
  const [ready, setReady] = useState(false);
  const [signed, setSigned] = useState(false);
  const [mock, setMock] = useState(false);
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState('');
  const [basket, setBasket] = useState<Basket>(empty);
  const revision = useRef(0);
  const queue = useRef(Promise.resolve());
  const [panel, show] = useState('');
  const [filter, setFilter] = useState(defaults);
  const [query, search] = useState('');
  const [sort, setSort] = useState('featured');
  const [savedOnly, setSavedOnly] = useState(false);
  const [limit, setLimit] = useState(12);
  const [chosen, choose] = useState<Record<string, string>>({});
  const [detail, setDetail] = useState<Product>();
  const [qty, setQty] = useState(1);
  const [zoom, setZoom] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [shared, setShared] = useState(false);
  const { cart, saved } = basket;
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const close = () => show('');
  const scroll = () => requestAnimationFrame(() => document.getElementById('catalogue')?.scrollIntoView());
  function browse(f: Filter = defaults, only = false, keep = false) {
    setFilter(f);
    setSavedOnly(only);
    setLimit(12);
    close();
    if (!keep) {
      search('');
      setSort('featured');
    }
    scroll();
  }
  function open(p: Product, a?: Pack) {
    setDetail(p);
    setQty(1);
    setZoom(false);
    setShared(false);
    show('details');
    if (a) choose((old) => ({ ...old, [p.slug]: a.sku }));
    setRecent((old) => [p.slug, ...old.filter((x) => x !== p.slug)].slice(0, 8));
  }
  useEffect(() => {
    let active = true;
    async function load() {
      const session = stored('user');
      const data = await shop<{ products: Product[]; mock: boolean; ready: boolean }>('catalog');
      if (!active) return;
      const demo = !data.ready || !data.products.length;
      const list: Product[] = demo ? samples : data.products;
      const key = demo ? 'shop.preview' : 'shop.guest';
      const local = stored(key);
      const guest = local?.cart && Array.isArray(local.saved) ? local : empty;
      let next = merge(list, empty, guest);
      if (!demo && session?.token) {
        const account = await shop<Account>('account');
        if (!active) return;
        revision.current = account.revision;
        next = merge(list, account.basket, guest);
        if (Object.keys(guest.cart).length || guest.saved.length) {
          const synced = await shop<{ revision: number }>('sync', { ...next, revision: account.revision });
          revision.current = synced.revision;
          localStorage.removeItem(key);
        }
      }
      if (!active) return;
      setBasket(next);
      setSigned(!!session?.token);
      setPreview(demo);
      setMock(data.mock);
      setProducts(list);
      setReady(true);
      const params = new URLSearchParams(location.search);
      const view = params.get('view') || '';
      const cat = params.get('category');
      const product = list.find((p) => p.slug === params.get('product'));
      if (product) {
        open(product);
        if (view === 'ai') show('product-ai');
      } else if (cat && Object.hasOwn(categories, cat)) browse({ ...defaults, category: cat });
      else if (view === 'saved') browse(defaults, true);
      else if ([...paths, 'finder', 'ai'].includes(view)) show(view);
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
  function update(next: Basket) {
    if (!ready) return;
    setBasket(next);
    if (preview || !signed) {
      try {
        localStorage.setItem(preview ? 'shop.preview' : 'shop.guest', JSON.stringify(next));
      } catch {
        setMessage('Your selections are only available for this visit.');
      }
    } else {
      queue.current = queue.current
        .then(async () => {
          const res = await shop<{ revision: number }>('sync', { ...next, revision: revision.current });
          revision.current = res.revision;
        })
        .catch(() => setMessage('Cart sync failed. Refresh before checking out.'));
    }
  }
  function quantity(a: Pack, n: number) {
    const next = { ...cart };
    if (n > 0) next[a.sku] = Math.min(99, a.stock, n);
    else delete next[a.sku];
    update({ ...basket, cart: next });
  }
  function fav(p: Product) {
    const on = saved.includes(p.slug);
    return (
      <button
        className={'save plain ' + (on ? 'on' : '')}
        aria-pressed={on}
        aria-label={(on ? 'Unsave ' : 'Save ') + p.name}
        onClick={() => update({ cart, saved: on ? saved.filter((x) => x !== p.slug) : [...saved, p.slug] })}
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
  const pack = detail?.packs.find((a) => a.sku === chosen[detail.slug]) || detail?.packs[0];
  const gifts = () => browse({ ...defaults, category: 'gifts' });
  const title = savedOnly
    ? 'Saved items'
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
    filter.max ? 'Up to ' + money(filter.max) : '',
    filter.available ? 'In stock' : '',
    tasks[filter.task]?.[0],
  ].filter(Boolean);
  const cartBadge = <b className="numCart">{count}</b>;
  const savedBadge = !!saved.length && <b className="numSaved">{saved.length}</b>;

  const related = detail
    ? products.filter((p) => p.slug !== detail.slug && p.category === detail.category).slice(0, 3)
    : [];
  return (
    <div className="pna-store">
      <a className="skip" href="#catalogue">
        Skip to products
      </a>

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
            <p>
              {hi
                ? 'घर और बालकनी के लिए खाद, मिट्टी और औज़ार।'
                : 'Plant food, potting mixes and tools for your space.'}
            </p>
            <button className="solid" onClick={() => show('ai')}>
              <Sparkles size={17} />
              {hi ? 'AI से पूछें' : 'Ask Garden AI'}
            </button>
          </div>
        </section>
        <div className="shopContext">
          <button className="shopMode" onClick={() => show('info')}>
            <Leaf size={16} />
            {!ready
              ? 'Garden supplies'
              : preview
                ? 'Sample products · Test UPI'
                : 'Test checkout · No real payments'}
          </button>
          <div className="shortcuts">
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
              scroll();
            }}
          >
            <button aria-label="Search">
              <Search size={20} />
            </button>
            <input
              type="search"
              aria-label="Search products"
              list="suggestions"
              autoComplete="off"
              placeholder={hi ? 'सामान खोजें' : 'Search products'}
              maxLength={90}
              value={query}
              onChange={(e) => {
                search(e.target.value);
                setLimit(12);
              }}
            />
            <datalist id="suggestions">
              {query && rows.slice(0, 5).map(({ p }) => <option value={p.name} key={p.slug} />)}
            </datalist>
            <button type="button" aria-label="Clear search" hidden={!query} onClick={() => search('')}>
              <X size={18} />
            </button>
          </form>
          <div className="actions">
            <button
              className="plain saved-nav"
              aria-label="Saved items"
              aria-pressed={savedOnly}
              onClick={() => browse(defaults, !savedOnly)}
            >
              <Heart size={25} />
              {savedBadge}
            </button>
            <button className="solid" onClick={() => show('cart')}>
              <ShoppingBag size={20} />
              Cart {cartBadge}
            </button>
          </div>
        </div>
        <section id="catalogue" aria-labelledby="heading">
          {message && (
            <div role="alert" className="notice">
              {message}
              <button onClick={() => location.reload()}>Refresh</button>
            </div>
          )}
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
          <div ref={categoriesRef} className="categories" role="group" aria-label="Product categories">
            {Object.entries(categories).map(([category, label], i) => {
              const Icon = icons[i] || Leaf;
              return (
                <button
                  className={category === filter.category ? 'chosen' : ''}
                  key={category}
                  aria-pressed={category === filter.category}
                  onClick={() => {
                    setFilter(
                      category === 'all' ? defaults : { ...filter, category, task: -1, essential: false },
                    );
                    if (category === 'all') {
                      setSavedOnly(false);
                      search('');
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
            {!ready && !message && [1, 2, 3, 4].map((i) => <div className="visual" key={i} />)}
            {ready && !rows.length && (
              <div className="empty">
                <Leaf />
                <h3>{savedOnly ? 'No saved matches' : 'No matching supplies'}</h3>
                <button className="border" onClick={() => browse()}>
                  Browse all products
                </button>
              </div>
            )}
            {rows.slice(0, limit).map(({ p, a, packs }) => (
              <article className="card" key={p.slug}>
                <div className="face">
                  <Picture product={p} open={() => open(p, a)} />
                  {p.category === 'gifts' ? (
                    <span className="ribbon rib3">Gift set</span>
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
                      <select
                        aria-label={'Size of ' + p.name}
                        value={a.sku}
                        onChange={(e) => choose({ ...chosen, [p.slug]: e.target.value })}
                      >
                        {packs.map((k) => (
                          <option key={k.sku} value={k.sku}>
                            {k.label} · {money(k.price)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                <div className="card-bottom">
                  <span className="price">{money(a.price)}</span>
                  {cart[a.sku] ? (
                    <Quantity n={cart[a.sku]} name={p.name} max={a.stock} set={(n) => quantity(a, n)} />
                  ) : (
                    <button
                      className="add border"
                      disabled={!a.stock}
                      onClick={() => quantity(a, 1)}
                      aria-label={'Add ' + p.name + ' to cart'}
                    >
                      {a.stock ? (
                        <>
                          <Plus size={17} />
                          Add
                        </>
                      ) : (
                        'Sold out'
                      )}
                    </button>
                  )}
                </div>
              </article>
            ))}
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
          <div className="question">
            <h3>Recently viewed</h3>
            <div className="choices">
              {recent.map((slug) => {
                const p = products.find((p) => p.slug === slug);
                return (
                  p && (
                    <button className="choice" key={slug} onClick={() => open(p)}>
                      {p.name}
                    </button>
                  )
                );
              })}
            </div>
          </div>
        )}

        <aside className="shopLinks" aria-label="More from Pnapana">
          {products.some((p) => p.category === 'gifts') && (
            <button onClick={gifts}>
              <Gift size={17} />
              Gift sets
            </button>
          )}
          <Link href="/care-guide/">
            <Leaf size={17} />
            Care guide
          </Link>
          <button onClick={() => show('info')}>Delivery &amp; gifts</button>
          <button onClick={() => window.scrollTo(0, 0)}>Back to top ↑</button>
        </aside>
      </div>
      {(panel === 'ai' || panel === 'product-ai') && (
        <Sheet
          kind="advice"
          title={panel === 'product-ai' ? detail?.name || 'Garden AI' : 'Garden AI'}
          close={() => show(panel === 'product-ai' ? 'details' : '')}
        >
          {signed ? (
            <GardenAssistant
              product={panel === 'product-ai' ? detail?.name : undefined}
              available={products.filter((p) => p.packs.some((a) => a.stock > 0)).map((p) => p.category)}
              onCategory={(category) => browse({ ...defaults, category, available: true })}
            />
          ) : (
            <div className="aiWelcome">
              <Sparkles size={28} />
              <h3>Ask about your plants</h3>
              <p>
                Sign in to use your saved garden and weather with Garden AI. Personal chat is included with
                Premium.
              </p>
              <Link
                className="solid"
                href={
                  '/login/?return=shop-ai' +
                  (panel === 'product-ai' && detail ? '&product=' + encodeURIComponent(detail.slug) : '')
                }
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
          count={(f) =>
            results(panel === 'finder' ? products : source, f, panel === 'finder' ? '' : query, sort, chosen)
              .length
          }
          apply={(f) => browse(f, panel === 'filters' && savedOnly, panel === 'filters')}
        />
      )}
      {panel === 'details' && detail && pack && (
        <Sheet
          key={detail.slug}
          kind="details"
          title={categories[detail.category]}
          close={close}
          foot={
            <div id="add-line" className="row pair">
              <Quantity
                n={qty}
                set={setQty}
                min={1}
                max={Math.min(pack.stock, 99) - (cart[pack.sku] || 0)}
                name={detail.name}
              />
              <button
                className="solid"
                disabled={qty + (cart[pack.sku] || 0) > Math.min(pack.stock, 99)}
                onClick={() => {
                  quantity(pack, (cart[pack.sku] || 0) + qty);
                  show('cart');
                }}
              >
                {pack.stock ? 'Add · ' + money(qty * pack.price) : 'Sold out'}
              </button>
            </div>
          }
        >
          <div className="product-view">
            <div className={'face ' + (zoom ? 'zoomed' : '')}>
              <Picture product={detail} open={() => setZoom(!zoom)} />
              {fav(detail)}
            </div>
            <div className="product-copy">
              <p className="eyebrow">
                <Leaf size={16} />
                {detail.space === 'both' ? 'Indoor & outdoor' : detail.space}
              </p>
              <h3>{detail.name}</h3>
              <div className="detail-cost">
                <strong>{money(pack.price)}</strong>
                <span>{pack.label}</span>
              </div>
              <p>{detail.description}</p>
              <button className="soft" onClick={() => show('product-ai')}>
                <Sparkles size={17} />
                Ask AI about this item
              </button>
              {detail.contents && <p>{detail.contents.split('|').join(' · ')}</p>}
              <div className="choices">
                {detail.packs.map((a) => (
                  <button
                    key={a.sku}
                    className={'choice ' + (pack.sku === a.sku ? 'selected' : '')}
                    onClick={() => {
                      choose({ ...chosen, [detail.slug]: a.sku });
                      setQty(1);
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
              {detail.reviews?.map((r, i) => (
                <p key={i}>
                  {r.stars}/5 · {r.comment}
                </p>
              ))}
              <button
                className="underline"
                onClick={async () => {
                  const url =
                    location.origin +
                    (preview ? '/shop/?product=' + detail.slug : '/shop/product/' + detail.slug + '/');
                  try {
                    await navigator.clipboard.writeText(url);
                    setShared(true);
                  } catch {
                    window.prompt('Product link', url);
                  }
                }}
              >
                {shared ? 'Copied' : 'Copy product link'}
              </button>
              {!!related.length && (
                <div className="hints">
                  <h4>Related supplies</h4>
                  {related.map((p) => (
                    <span key={p.slug}>
                      <button onClick={() => open(p)}>{p.name}</button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Sheet>
      )}
      {panel === 'info' && (
        <Sheet kind="info" title="Delivery & gifts" close={close}>
          <p>
            Real payments and shipping are disabled. In the preview, delivery costs ₹69 below ₹799. Gift sets
            include packaging. Wrap other eligible items together for ₹79. Bulk sacks are excluded.
          </p>
        </Sheet>
      )}
      {paths.includes(panel) && ready && (
        <Checkout
          start={panel}
          products={products}
          cart={cart}
          update={(cart) => update({ cart, saved })}
          signed={signed}
          preview={preview}
          mock={mock}
          close={close}
        />
      )}
    </div>
  );
}
