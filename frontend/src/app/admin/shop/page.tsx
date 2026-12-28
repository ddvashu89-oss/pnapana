'use client';
import { useState, useEffect } from 'react';
import { categories, departments, imageUrl, shop, money, type Pack, type Product, type Order } from '@/lib/shop';
import styles from './ShopAdmin.module.css';

type Settings = { free_from: number; delivery_fee: number; wrap_fee: number; low_stock: number; ai_products: number; banner: string };
type Overview = {
  products: Product[];
  counts: { state: string; n: number; is_test: number }[];
  attempts: { attempt: string; order_ref: string; state: string; amount: number }[];
  reviews: { slug: string; user_id: number; comment: string; stars: number; visible: number }[];
  coupons: { code: string; remaining: number; percent_off: number }[];
  returns: { id: number; order_ref: string; customer: string | null; reason: string; details: string; state: string; created_at: string }[];
  lowStock: { sku: string; slug: string; label: string; stock: number; waiting: number }[];
  settings: Settings;
  sampleCount: number;
};
type Report = {
  mode: string;
  revenue: number;
  orders: number;
  created: number;
  aov: number;
  best: { slug: string; name: string; qty: number; revenue: number }[];
  categories: { category: string; revenue: number }[];
  daily: { date: string; revenue: number }[];
  monthly: { month: string; revenue: number }[];
  checkoutAbandonment: number | null;
  cartAbandonment: number | null;
  stockAlerts: number;
  aiSuggestions: number;
  aiConversions: number;
};
type AdminOrder = Order & { customer?: string | null; user_id?: number };

function Bars({ rows, label }: { rows: { name: string; value: number; hint?: string }[]; label: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className={styles.empty}>No {label} yet. Charts fill in from real orders.</p>;
  return (
    <div className={styles.bars} role="list" aria-label={label}>
      {rows.map((r) => (
        <div role="listitem" key={r.name} className={styles.bar}>
          <span>{r.name}</span>
          <i style={{ width: `${(r.value / max) * 100}%` }} />
          <b>{r.hint || r.value}</b>
        </div>
      ))}
    </div>
  );
}

function Columns({ rows }: { rows: { date: string; revenue: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.revenue));
  return (
    <div className={styles.columns} role="img" aria-label="Daily sales for the last 30 days">
      {rows.map((r) => (
        <span key={r.date} title={`${r.date}: ${money(r.revenue)}`} style={{ height: `${Math.max(2, (r.revenue / max) * 100)}%` }} />
      ))}
    </div>
  );
}
const blankPack: Pack = { sku: '', price: 100, stock: 0, label: '' };
const blank: Product = {
  name: '',
  slug: '',
  space: 'both',
  category: 'tools',
  description: '',
  essential: false,
  featured: false,
  image: 2,
  gallery: [],
  tags: [],
  pairs: [],
  care: '',
  words: '',
  contents: '',
  state: 'draft',
  packs: [blankPack],
};
const TABS = ['Analytics', 'Catalog', 'Orders', 'Returns', 'Inventory', 'Coupons', 'Reviews', 'Test payments', 'Settings'];
const steps: Record<string, string[]> = {
  paid: ['packed', 'refunded'],
  packed: ['shipped', 'refunded'],
  shipped: ['delivered'],
  'refund requested': ['refunded'],
  pending: ['cancelled'],
  failed: ['cancelled'],
};

export default function AdminShop() {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [data, setData] = useState<Overview>();
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [tab, setTab] = useState('Analytics');
  const [report, setReport] = useState<Report>();
  const [mode, setMode] = useState<'live' | 'test'>('test');
  const [customer, setCustomer] = useState<number>();
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<Product>();
  async function refresh(view = mode, user = customer) {
    const [overview, history, analytics] = await Promise.all([
      shop<Overview>('admin.overview'),
      shop<{ orders: AdminOrder[] }>('admin.orders', user ? { user } : {}),
      shop<Report>('admin.analytics', { mode: view }),
    ]);
    setData(overview);
    setOrders(history.orders);
    setReport(analytics);
  }
  async function run(fn: () => Promise<void>, reload = true) {
    setBusy(true);
    setMessage('');
    try {
      await fn();
      if (reload) {
        await refresh();
        setMessage('Changes saved.');
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Request failed.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void run(async () => {
      const { version } = await shop<{ version: number }>('catalog');
      setVersion(version || 0);
      if (version === 15) await refresh();
      else setNeedsSetup(true);
    }, false);
    // Initial load only. Later refreshes follow explicit admin actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const low = data?.lowStock || [];
  const published = data?.products.filter((p) => p.state === 'published').length;
  const update = (changes: Partial<Product>) => setEditing((p) => (p ? { ...p, ...changes } : p));
  function pack(i: number, changes: Partial<Pack>) {
    update({ packs: editing?.packs.map((a, j) => (i === j ? { ...a, ...changes } : a)) });
  }
  return (
    <div className={styles.admin}>
      <header>
        <div>
          <h1>Garden shop</h1>
          <p>Manage supplies and test orders. Live payments are off.</p>
        </div>
        <a href="/shop/">View store ↗</a>
      </header>
      <p className={styles.testNote}>
        <strong>TEST MODE.</strong> Only the sandbox UPI adapter exists. Test orders never change stock, coupons or live revenue. Real payments need an
        approved gateway; see backend/shop/payments.php.
      </p>
      <header hidden>
      </header>
      {message && <p role="status">{message}</p>}
      {busy && <p>Working…</p>}
      {needsSetup && (
        <article>
          <div>
            <h2>{version === 14 ? 'Upgrade your garden shop' : 'Set up your garden shop'}</h2>
            <p>
              {version === 14
                ? 'Add the tables for returns, stock alerts, analytics and store settings. Existing products, orders and customers are kept.'
                : 'Create the shop tables to manage products and inventory. The sample catalogue stays on view until you publish your first product.'}
            </p>
          </div>
          <button disabled={busy} onClick={() => {
            if (!window.confirm('Back up the database first. Apply the additive shop migration now? This will not publish products or enable payments.')) return;
            void run(async () => {
              await shop('admin.setup', { confirm: 'install-015' });
              setNeedsSetup(false);
              setVersion(15);
            });
          }}>{version === 14 ? 'Upgrade shop' : 'Set up shop'}</button>
        </article>
      )}
      {data && (
        <>
          <section className={styles.metrics}>
            <div>
              Published products<b>{published}</b>
            </div>
            <div>
              Low stock ≤ {data.settings.low_stock}<b>{low.length}</b>
            </div>
            <div>
              Test orders<b>{data.counts.filter((r) => Number(r.is_test)).reduce((n, r) => n + Number(r.n), 0)}</b>
            </div>
            <div>
              Open returns<b>{data.returns.filter((r) => r.state === 'requested').length}</b>
            </div>
            <div>
              Awaiting moderation<b>{data.reviews.filter((r) => !Number(r.visible)).length}</b>
            </div>
          </section>
          <nav>
            {TABS.map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </nav>
          {tab === 'Analytics' && report && (
            <section className={styles.report}>
              <div className={styles.modeSwitch} role="group" aria-label="Report source">
                {(['test', 'live'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => {
                      setMode(m);
                      void run(() => refresh(m), false);
                    }}
                  >
                    {m === 'test' ? 'Test orders' : 'Live orders'}
                  </button>
                ))}
              </div>
              {mode === 'live' && !report.created && <p className={styles.empty}>No live orders yet. Live payments are switched off.</p>}
              <div className={styles.metrics}>
                <div>
                  Revenue<b>{money(report.revenue)}</b>
                </div>
                <div>
                  Paid orders<b>{report.orders}</b>
                </div>
                <div>
                  Average order<b>{money(report.aov)}</b>
                </div>
                <div>
                  Checkout drop-off<b>{report.checkoutAbandonment === null ? '—' : report.checkoutAbandonment + '%'}</b>
                </div>
                <div>
                  Carts not ordered<b>{report.cartAbandonment === null ? '—' : report.cartAbandonment + '%'}</b>
                </div>
                <div>
                  AI-assisted orders<b>{report.aiConversions}</b>
                  <small>{report.aiSuggestions} AI suggestions shown</small>
                </div>
              </div>
              <article className={styles.chart}>
                <h3>Daily sales · last 30 days</h3>
                <Columns rows={report.daily} />
              </article>
              <article className={styles.chart}>
                <h3>Monthly sales</h3>
                <Bars label="monthly sales" rows={report.monthly.map((m) => ({ name: m.month, value: m.revenue, hint: money(m.revenue) }))} />
              </article>
              <article className={styles.chart}>
                <h3>Best-selling products</h3>
                <Bars label="sales" rows={report.best.map((b) => ({ name: b.name, value: b.qty, hint: `${b.qty} sold · ${money(b.revenue)}` }))} />
              </article>
              <article className={styles.chart}>
                <h3>Department performance</h3>
                <Bars label="department sales" rows={report.categories.map((c) => ({ name: categories[c.category] || c.category, value: c.revenue, hint: money(c.revenue) }))} />
              </article>
              <article className={styles.chart}>
                <h3>Stock alerts</h3>
                <p>
                  {report.stockAlerts} variant{report.stockAlerts === 1 ? '' : 's'} at or below {data.settings.low_stock} units.{' '}
                  <button type="button" onClick={() => setTab('Inventory')}>
                    Review inventory
                  </button>
                </p>
              </article>
            </section>
          )}
          {tab === 'Catalog' && (
            <>
              {!editing ? (
                <>
                  <div className={styles.row}>
                    <button onClick={() => setEditing(blank)}>+ Add product</button>
                    {data.sampleCount > 0 && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (!window.confirm(`Import ${data.sampleCount} sample products as drafts? Existing products are not changed. Review prices and stock before publishing.`)) return;
                          void run(async () => {
                            const { added } = await shop<{ added: number }>('admin.seed');
                            setMessage(`${added} sample products imported as drafts.`);
                          });
                        }}
                      >
                        Import sample catalogue as drafts
                      </button>
                    )}
                  </div>
                  {data.products.map((p) => (
                    <article key={p.slug}>
                      <div>
                        <strong>{p.name}</strong> · {p.state}
                        {p.featured && ' · featured'}
                        <p>
                          {categories[p.category]} ·{' '}
                          {p.packs.map((a) => a.label + ' × ' + a.stock).join(', ')}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          setEditing({ ...blank, ...p, packs: p.packs.map((a) => ({ ...a, previous: a.stock })) })
                        }
                      >
                        Edit
                      </button>
                    </article>
                  ))}
                </>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const suppliesOnly = new FormData(e.currentTarget).has('reviewed');
                    void run(async () => {
                      await shop('admin.product', { ...editing, suppliesOnly });
                      setEditing(undefined);
                    });
                  }}
                >
                  {(['name', 'slug', 'description', 'words', 'contents', 'care'] as const).map((key, i) => (
                    <label key={key}>
                      {['Product name', 'URL slug', 'Description', 'Search keywords', 'Kit contents (separate with |)', 'Safe-use note'][i]}
                      <input
                        required={i < 3}
                        disabled={key === 'slug' && editing.packs[0].previous !== undefined}
                        value={editing[key] || ''}
                        onChange={(e) => update({ [key]: e.target.value })}
                      />
                    </label>
                  ))}
                  <label>
                    Recommendation tags (comma separated, e.g. repot, indoor, drainage)
                    <input
                      value={(editing.tags || []).join(', ')}
                      onChange={(e) => update({ tags: e.target.value.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean) })}
                    />
                  </label>
                  <label>
                    Frequently bought together (product slugs, comma separated)
                    <input
                      value={(editing.pairs || []).join(', ')}
                      onChange={(e) => update({ pairs: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })}
                    />
                  </label>
                  <label>
                    Category
                    <select value={editing.category} onChange={(e) => update({ category: e.target.value })}>
                      {Object.entries(departments).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                      {!Object.hasOwn(departments, editing.category) && <option value={editing.category}>{categories[editing.category]}</option>}
                    </select>
                  </label>
                  <label>
                    Space
                    <select value={editing.space} onChange={(e) => update({ space: e.target.value })}>
                      {['both', 'indoor', 'outdoor'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Status
                    <select value={editing.state} onChange={(e) => update({ state: e.target.value })}>
                      {['draft', 'published', 'archived'].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Photo · JPEG or PNG up to 3 MB
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      disabled={busy}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const body = new FormData();
                        body.set('image', file);
                        void run(
                          async () => update(await shop<{ image: string }>('admin.photo', body)),
                          false,
                        );
                      }}
                    />
                  </label>
                  {typeof editing.image === 'string' ? (
                     
                    <img width={100} alt="Product" src={imageUrl(editing.image) || ''} />
                  ) : (
                    <p>Upload a photo before publishing.</p>
                  )}
                  <label>
                    Add gallery photo (up to 6)
                    <input
                      type="file"
                      accept="image/jpeg,image/png"
                      disabled={busy || (editing.gallery || []).length >= 6}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const body = new FormData();
                        body.set('image', file);
                        void run(async () => {
                          const { image } = await shop<{ image: string }>('admin.photo', body);
                          update({ gallery: [...(editing.gallery || []), image] });
                        }, false);
                      }}
                    />
                  </label>
                  {!!editing.gallery?.length && (
                    <div className={styles.row}>
                      {editing.gallery.map((g) => (
                        <span key={g} className={styles.thumb}>
                          { }
                          <img width={64} alt="Gallery" src={imageUrl(g) || ''} />
                          <button type="button" onClick={() => update({ gallery: editing.gallery?.filter((x) => x !== g) })}>
                            Remove
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={editing.essential}
                      onChange={(e) => update({ essential: e.target.checked })}
                    />{' '}
                    Feature in essentials
                  </label>
                  <label>
                    <input type="checkbox" checked={!!editing.featured} onChange={(e) => update({ featured: e.target.checked })} /> Featured product
                  </label>
                  {editing.packs.map((a, i) => (
                    <fieldset key={i}>
                      <legend>Pack {i + 1}</legend>
                      <label>
                        SKU
                        <input
                          required
                          disabled={a.previous !== undefined}
                          value={a.sku}
                          onChange={(e) => pack(i, { sku: e.target.value })}
                        />
                      </label>
                      <label>
                        Size
                        <input
                          required
                          value={a.label}
                          onChange={(e) => pack(i, { label: e.target.value })}
                        />
                      </label>
                      <label>
                        Price in paise
                        <input
                          required
                          type="number"
                          min="1"
                          max="10000000"
                          value={a.price}
                          onChange={(e) => pack(i, { price: Number(e.target.value) })}
                        />
                        {money(a.price)}
                      </label>
                      <label>
                        Stock
                        <input
                          required
                          type="number"
                          min="0"
                          max="100000"
                          value={a.stock}
                          onChange={(e) => pack(i, { stock: Number(e.target.value) })}
                        />
                      </label>
                      {i > 0 && a.previous === undefined && (
                        <button
                          type="button"
                          onClick={() => update({ packs: editing.packs.filter((_, j) => i !== j) })}
                        >
                          Remove
                        </button>
                      )}
                    </fieldset>
                  ))}
                  <button type="button" onClick={() => update({ packs: [...editing.packs, blankPack] })}>
                    Add pack
                  </button>
                  <label>
                    <input name="reviewed" type="checkbox" required={editing.state === 'published'} /> I
                    verified this listing contains supplies only and no live plants.
                  </label>
                  <button
                    disabled={busy || (editing.state === 'published' && typeof editing.image !== 'string')}
                  >
                    Save product
                  </button>
                  <button disabled={busy} type="button" onClick={() => setEditing(undefined)}>
                    Cancel
                  </button>
                </form>
              )}
            </>
          )}
          {tab === 'Orders' && (
            <>
              {data.counts.map((r) => (
                <div key={r.state + r.is_test}>
                  {r.state} {Number(r.is_test) ? '(test)' : '(live)'} <meter value={r.n} max={Math.max(...data.counts.map((c) => c.n))} /> {r.n}
                </div>
              ))}
              {customer && (
                <p>
                  Showing purchase history for customer #{customer}.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setCustomer(undefined);
                      void run(() => refresh(mode, undefined), false);
                    }}
                  >
                    Show all orders
                  </button>
                </p>
              )}
              {!orders.length && <p>No orders yet.</p>}
              {orders.map((o) => (
                <article key={o.reference}>
                  <div>
                    <strong>
                      {o.reference} · {o.state} · {money(o.total)} {o.is_test !== false && '· TEST'}
                    </strong>
                    <p>{o.snapshot.lines.map((l) => l.sku + ' × ' + l.qty).join(', ')}</p>
                    {o.user_id && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomer(o.user_id);
                          void run(() => refresh(mode, o.user_id), false);
                        }}
                      >
                        {o.customer || 'Customer #' + o.user_id} · purchase history
                      </button>
                    )}
                    <details>
                      <summary>Delivery details</summary>
                      {Object.values(o.snapshot.address || {}).join(', ')}
                      <p>{o.snapshot.note}</p>
                      {o.tracking}
                    </details>
                  </div>
                  {steps[o.state]?.map((state) => (
                    <button
                      disabled={busy}
                      key={state}
                      onClick={() => {
                        const tracking = state === 'shipped' ? window.prompt('Tracking reference') : '';
                        if (tracking === null) return;
                        void run(() => shop('admin.fulfil', { reference: o.reference, state, tracking }));
                      }}
                    >
                      Mark {state}
                    </button>
                  ))}
                </article>
              ))}
            </>
          )}
          {tab === 'Returns' && (
            <>
              {!data.returns.length && <p className={styles.empty}>No return requests yet.</p>}
              {data.returns.map((r) => (
                <article key={r.id}>
                  <div>
                    <strong>
                      {r.order_ref} · {r.reason.replaceAll('-', ' ')} · {r.state}
                    </strong>
                    <p>
                      {r.customer || 'Customer'} · {r.created_at}
                      {r.details && ' · ' + r.details}
                    </p>
                  </div>
                  {r.state === 'requested' && (
                    <span className={styles.row}>
                      <button disabled={busy} onClick={() => run(() => shop('admin.return', { id: r.id, decision: 'approve' }))}>
                        Approve and refund
                      </button>
                      <button type="button" disabled={busy} onClick={() => run(() => shop('admin.return', { id: r.id, decision: 'reject' }))}>
                        Reject
                      </button>
                    </span>
                  )}
                </article>
              ))}
            </>
          )}
          {tab === 'Inventory' && (
            <>
              <p>
                Variants at or below {data.settings.low_stock} units. Customers waiting are those who asked to be notified when an item is back.
              </p>
              {!low.length && <p className={styles.empty}>Everything is above the low-stock threshold.</p>}
              {low.map((a) => {
                const product = data.products.find((p) => p.slug === a.slug);
                return (
                  <article key={a.sku}>
                    <div>
                      <strong>
                        {product?.name || a.slug} · {a.label}
                      </strong>
                      <p>
                        {a.stock} in stock · {a.waiting} waiting
                      </p>
                    </div>
                    {product && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditing({ ...blank, ...product, packs: product.packs.map((x) => ({ ...x, previous: x.stock })) });
                          setTab('Catalog');
                        }}
                      >
                        Restock
                      </button>
                    )}
                  </article>
                );
              })}
            </>
          )}
          {tab === 'Settings' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                const rupees = (name: string) => Math.round(Number(d.get(name)) * 100);
                void run(() =>
                  shop('admin.settings', {
                    free_from: rupees('free_from'),
                    delivery_fee: rupees('delivery_fee'),
                    wrap_fee: rupees('wrap_fee'),
                    low_stock: Number(d.get('low_stock')),
                    ai_products: d.has('ai_products') ? 1 : 0,
                    banner: String(d.get('banner') || ''),
                  }),
                );
              }}
            >
              <label>
                Free delivery from (₹)
                <input name="free_from" type="number" min="0" step="1" defaultValue={data.settings.free_from / 100} required />
              </label>
              <label>
                Delivery charge below that (₹)
                <input name="delivery_fee" type="number" min="0" step="1" defaultValue={data.settings.delivery_fee / 100} required />
              </label>
              <label>
                Gift wrap (₹)
                <input name="wrap_fee" type="number" min="0" step="1" defaultValue={data.settings.wrap_fee / 100} required />
              </label>
              <label>
                Low-stock threshold (units)
                <input name="low_stock" type="number" min="0" max="1000" defaultValue={data.settings.low_stock} required />
              </label>
              <label>
                Store banner (shown at the top of the shop; leave empty to hide)
                <input name="banner" maxLength={160} defaultValue={data.settings.banner} />
              </label>
              <label>
                <input name="ai_products" type="checkbox" defaultChecked={!!data.settings.ai_products} /> Let Garden AI suggest store products
                (care advice continues either way)
              </label>
              <button disabled={busy}>Save settings</button>
            </form>
          )}
          {tab === 'Test payments' && (
            <>
              <p>Latest 50 simulated attempts. These do not count as revenue.</p>
              {data.attempts.map((a) => (
                <article key={a.attempt}>
                  {a.order_ref} · {a.attempt} · {money(a.amount)} · {a.state}
                </article>
              ))}
            </>
          )}
          {tab === 'Coupons' && (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const d = new FormData(form);
                  void run(async () => {
                    await shop('admin.coupon', {
                      code: d.get('code'),
                      percent: Number(d.get('percent')),
                      uses: Number(d.get('uses')),
                    });
                    form.reset();
                  });
                }}
              >
                <label>
                  Code
                  <input name="code" required />
                </label>
                <label>
                  Discount %<input name="percent" type="number" min="1" max="90" required />
                </label>
                <label>
                  Redemptions
                  <input name="uses" type="number" min="1" max="10000" required />
                </label>
                <button disabled={busy}>Create coupon</button>
              </form>
              {data.coupons.map((c) => (
                <article key={c.code}>
                  {c.code} · {c.percent_off}% · {c.remaining} left
                </article>
              ))}
            </>
          )}
          {tab === 'Reviews' && (
            <>
              {!data.reviews.length && <p>No reviews yet.</p>}
              {data.reviews.map((r) => (
                <article key={r.slug + r.user_id}>
                  <div>
                    {r.slug} · {r.stars}/5<p>{r.comment}</p>
                  </div>
                  <button
                    disabled={busy}
                    onClick={() =>
                      run(() => shop('admin.moderate', { ...r, visible: Number(r.visible) ? 0 : 1 }))
                    }
                  >
                    {Number(r.visible) ? 'Hide' : 'Publish'}
                  </button>
                </article>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
