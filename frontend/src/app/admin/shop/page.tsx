'use client';
import { useState, useEffect } from 'react';
import { categories, shop, money, type Pack, type Product, type Order } from '@/lib/shop';
import styles from './ShopAdmin.module.css';

type Overview = {
  products: Product[];
  counts: { state: string; n: number }[];
  attempts: { attempt: string; order_ref: string; state: string; amount: number }[];
  reviews: { slug: string; user_id: number; comment: string; stars: number; visible: number }[];
  coupons: { code: string; remaining: number; percent_off: number }[];
};
const blankPack: Pack = { sku: '', price: 100, stock: 0, label: '' };
const blank: Product = {
  name: '',
  slug: '',
  space: 'both',
  category: 'tools',
  description: '',
  essential: false,
  image: 2,
  words: '',
  contents: '',
  state: 'draft',
  packs: [blankPack],
};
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
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState('Catalog');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState<Product>();
  async function refresh() {
    const [overview, history] = await Promise.all([
      shop<Overview>('admin.overview'),
      shop<{ orders: Order[] }>('admin.orders'),
    ]);
    setData(overview);
    setOrders(history.orders);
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
      const { ready } = await shop<{ ready: boolean }>('catalog');
      if (ready) await refresh();
      else setNeedsSetup(true);
    }, false);
    // Initial load only. Later refreshes follow explicit admin actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const low =
    data?.products
      .filter((p) => p.state === 'published')
      .flatMap((p) => p.packs.filter((a) => a.stock <= 5)) || [];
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
      {message && <p role="status">{message}</p>}
      {busy && <p>Working…</p>}
      {needsSetup && (
        <article>
          <div>
            <h2>Set up your garden shop</h2>
            <p>Create the shop tables to manage products and inventory. Sample items stay in preview until you publish your first product.</p>
          </div>
          <button disabled={busy} onClick={() => {
            if (!window.confirm('Create shop tables in this database? This will not publish products or enable payments.')) return;
            void run(async () => {
              await shop('admin.setup', { confirm: 'install-014' });
              setNeedsSetup(false);
            });
          }}>Set up shop</button>
        </article>
      )}
      {data && (
        <>
          <section className={styles.metrics}>
            <div>
              Published products<b>{published}</b>
            </div>
            <div>
              Low stock ≤ 5<b>{low.length}</b>
            </div>
            <div>
              Test orders<b>{data.counts.reduce((n, r) => n + Number(r.n), 0)}</b>
            </div>
            <div>
              Awaiting moderation<b>{data.reviews.filter((r) => !Number(r.visible)).length}</b>
            </div>
          </section>
          <nav>
            {['Catalog', 'Orders', 'Test payments', 'Coupons', 'Reviews'].map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </nav>
          {tab === 'Catalog' && (
            <>
              {!!low.length && <p>Low stock · {low.map((a) => a.sku + ' (' + a.stock + ')').join(', ')}</p>}
              {!editing ? (
                <>
                  <button onClick={() => setEditing(blank)}>+ Add product</button>
                  {data.products.map((p) => (
                    <article key={p.slug}>
                      <div>
                        <strong>{p.name}</strong> · {p.state}
                        <p>
                          {categories[p.category]} ·{' '}
                          {p.packs.map((a) => a.label + ' × ' + a.stock).join(', ')}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          setEditing({ ...p, packs: p.packs.map((a) => ({ ...a, previous: a.stock })) })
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
                  {(['name', 'slug', 'description', 'words', 'contents'] as const).map((key, i) => (
                    <label key={key}>
                      {['Product name', 'URL slug', 'Description', 'Search keywords', 'Gift contents'][i]}
                      <input
                        required={i < 3}
                        disabled={key === 'slug' && editing.packs[0].previous !== undefined}
                        value={editing[key]}
                        onChange={(e) => update({ [key]: e.target.value })}
                      />
                    </label>
                  ))}
                  <label>
                    Category
                    <select value={editing.category} onChange={(e) => update({ category: e.target.value })}>
                      {Object.entries(categories)
                        .slice(1)
                        .map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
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
                    <img width={100} alt="Product" src={'/backend/uploads/shop/' + editing.image} />
                  ) : (
                    <p>Upload a photo before publishing.</p>
                  )}
                  <label>
                    <input
                      type="checkbox"
                      checked={editing.essential}
                      onChange={(e) => update({ essential: e.target.checked })}
                    />{' '}
                    Feature in essentials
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
                <div key={r.state}>
                  {r.state} <meter value={r.n} max={Math.max(...data.counts.map((c) => c.n))} /> {r.n}
                </div>
              ))}
              {!orders.length && <p>No test orders yet.</p>}
              {orders.map((o) => (
                <article key={o.reference}>
                  <div>
                    <strong>
                      {o.reference} · {o.state} · {money(o.total)}
                    </strong>
                    <p>{o.snapshot.lines.map((l) => l.sku + ' × ' + l.qty).join(', ')}</p>
                    <details>
                      <summary>Delivery details</summary>
                      {Object.values(o.snapshot.address).join(', ')}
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
