import { useEffect, useState } from 'react';
import { Gift, ShoppingBag, Trash2, Truck } from 'lucide-react';
import {
  bulk,
  money,
  shop,
  type Address,
  type Basket,
  type Bill,
  type Order,
  type Payment,
  type Product,
} from '@/lib/shop';
import { Picture, Quantity, Sheet } from './Controls';

type Props = {
  start: string;
  close: () => void;
  products: Product[];
  cart: Basket['cart'];
  update: (cart: Basket['cart']) => void;
  preview: boolean;
  mock: boolean;
  signed: boolean;
};
const labels = {
  name: 'Full name',
  street: 'Street and house number',
  city: 'City',
  state: 'State',
  pin: 'PIN code',
  phone: 'Mobile number',
};
const titles: Record<string, string> = {
  cart: 'Your cart',
  orders: 'My orders',
  addresses: 'Saved addresses',
  review: 'Review order',
  upi: 'Test UPI',
  done: 'Payment simulation',
  offers: 'Offers',
};

function Totals({ bill: b }: { bill: Bill }) {
  return (
    <div className="sums">
      <div className="row">
        Subtotal<b>{money(b.subtotal)}</b>
      </div>
      {!!b.wrap && (
        <div className="row">
          Gift wrap<b>{money(b.wrap)}</b>
        </div>
      )}
      {!!b.discount && (
        <div className="row">
          Discount<b>−{money(b.discount)}</b>
        </div>
      )}
      <div className="row">
        Test delivery<b>{b.shipping ? money(b.shipping) : 'Free'}</b>
      </div>
      <div className="row sum">
        <strong>Total</strong>
        <strong>{money(b.total)}</strong>
      </div>
    </div>
  );
}

export default function Checkout({ start, close, cart, products, update, preview, mock, signed }: Props) {
  const [view, setView] = useState(start);
  const [wrap, setWrap] = useState(false);
  const [note, setNote] = useState('');
  const [coupon, setCoupon] = useState('');
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [address, setAddress] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [bill, setBill] = useState<Bill>();
  const [key, setKey] = useState('');
  const [payment, setPayment] = useState<Payment>();
  const [outcome, setOutcome] = useState('');
  const lines = products.flatMap((p) =>
    p.packs.filter((a) => cart[a.sku]).map((a) => ({ p, a, n: cart[a.sku] })),
  );
  const subtotal = lines.reduce((n, l) => n + l.n * l.a.price, 0);
  const gift = lines.some(({ p }) => p.category === 'gifts');
  const eligible = lines.some(({ p, a }) => p.category !== 'gifts' && !bulk(a));
  const wrapping = eligible && wrap ? 7900 : 0;
  const shipping = subtotal >= 79900 ? 0 : 6900;
  const estimate = {
    subtotal,
    shipping,
    wrap: wrapping,
    discount: 0,
    total: subtotal + shipping + wrapping,
    quoteId: '',
  };
  const payload = { cart, wrap: !!wrapping, note, coupon, address };
  const unavailable = lines.some((l) => l.n > l.a.stock);
  const needsAccount = !signed && !preview;
  const login = (
    <a className="solid wide" href="/login/?return=shop">
      Sign in to continue
    </a>
  );
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  async function loadAddresses() {
    const data = await shop<{ addresses: Address[] }>('account');
    setAddresses(data.addresses);
    setAddress(String(data.addresses[0]?.id || ''));
  }
  async function loadOrders() {
    setOrders((await shop<{ orders: Order[] }>('orders')).orders);
  }
  useEffect(() => {
    if (!signed || preview) return;
    if (view === 'orders') void run(loadOrders);
    if (view === 'addresses' || (view === 'cart' && mock)) void run(loadAddresses);
    // Fetch once per screen transition. Form edits do not reload account data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, signed, preview, mock]);
  const addressBook = (
    <div className="wrapbox">
      <h4>Delivery address</h4>
      {addresses.map((a) => (
        <div className="row" key={a.id}>
          <label>
            <input
              type="radio"
              name="address"
              checked={address === String(a.id)}
              onChange={() => setAddress(String(a.id))}
            />{' '}
            {Object.values(JSON.parse(a.address)).join(', ')}
          </label>
          <button
            aria-label="Remove address"
            onClick={() =>
              run(async () => {
                await shop('forget', { id: a.id });
                await loadAddresses();
              })
            }
          >
            <Trash2 size={17} />
          </button>
        </div>
      ))}
      <details open={!addresses.length}>
        <summary>Add address</summary>
        <form
          className="fields"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            void run(async () => {
              await shop('address', Object.fromEntries(new FormData(form)));
              form.reset();
              await loadAddresses();
            });
          }}
        >
          {Object.entries(labels).map(([id, label]) => (
            <label key={id}>
              {label}
              <input
                name={id}
                required
                maxLength={id === 'street' ? 200 : 80}
                pattern={id === 'pin' ? '[1-9][0-9]{5}' : id === 'phone' ? '[6-9][0-9]{9}' : undefined}
              />
            </label>
          ))}
          <button className="border" disabled={busy}>
            Save address
          </button>
        </form>
      </details>
    </div>
  );
  async function review() {
    setBill(preview ? estimate : await shop<Bill>('quote', payload));
    setKey(crypto.randomUUID());
    setView('review');
  }
  async function place() {
    if (!preview) setPayment(await shop<Payment>('checkout', { ...payload, key, quoteId: bill?.quoteId }));
    setView('upi');
  }
  async function pay(scenario: string) {
    const state = preview
      ? scenario === 'success'
        ? 'paid'
        : scenario === 'cancel'
          ? 'cancelled'
          : 'failed'
      : (
          await shop<{ state: string }>('pay', {
            attempt: payment?.attempt,
            reference: payment?.reference,
            scenario,
          })
        ).state;
    setOutcome(state);
    setView('done');
    if (state === 'paid' && !preview && payment?.reference && bill) update({});
  }
  const action =
    view === 'cart' && lines.length ? (
      <>
        {(preview || mock) && <Totals bill={estimate} />}
        {!preview && !mock ? (
          <p className="notice">Ordering is closed. You can still save your selections.</p>
        ) : needsAccount ? (
          login
        ) : (
          <button
            className="solid wide"
            disabled={busy || unavailable || (!preview && !address)}
            onClick={() => run(review)}
          >
            {preview ? 'Review sample order' : 'Review test order'}
          </button>
        )}
      </>
    ) : view === 'review' && bill ? (
      <>
        <Totals bill={bill} />
        <button className="solid wide" disabled={busy} onClick={() => run(place)}>
          Try test UPI
        </button>
      </>
    ) : null;
  return (
    <Sheet
      kind="cart"
      title={titles[view]}
      close={close}
      foot={
        <>
          {error && <p role="alert">{error}</p>}
          {action}
          <p className="demo">
            {preview ? 'Store preview · Sample prices' : 'Test mode'} · No money or goods will change hands
          </p>
        </>
      }
    >
      {view === 'cart' && !lines.length && (
        <div className="empty">
          <ShoppingBag />
          <h3>Your cart is empty</h3>
          <button className="solid" onClick={close}>
            Continue shopping
          </button>
        </div>
      )}
      {view === 'cart' && !!lines.length && (
        <>
          {(mock || preview) && (
            <div className="delivery">
              <Truck size={20} />
              {shipping ? 'Add ' + money(79900 - subtotal) + ' for free test delivery' : 'Free test delivery'}
              <progress max={79900} value={Math.min(subtotal, 79900)} />
            </div>
          )}
          {lines.map(({ p, a, n }) => (
            <div key={a.sku} className="cartline">
              <Picture product={p} />
              <div className="item-body">
                <b>{p.name}</b>
                <p className="subtle">
                  {a.label} {n > a.stock && '· Insufficient stock'}
                </p>
                <Quantity
                  name={p.name}
                  n={n}
                  max={a.stock}
                  set={(q) => {
                    const next = { ...cart };
                    if (q) next[a.sku] = q;
                    else delete next[a.sku];
                    update(next);
                  }}
                />
              </div>
              <b>{money(a.price * n)}</b>
            </div>
          ))}
          {(mock || preview) && (eligible || gift) && (
            <div className="wrapbox">
              <h4>
                <Gift size={18} />
                Gift options
              </h4>
              {eligible && (
                <label className="wrapcheck">
                  <input type="checkbox" checked={wrap} onChange={(e) => setWrap(e.target.checked)} />
                  Wrap eligible items <strong>+₹79</strong>
                </label>
              )}
              {(wrapping || gift) && (
                <textarea
                  aria-label="Gift message"
                  maxLength={160}
                  placeholder="A personal note…"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
              )}
            </div>
          )}
          {mock && !preview && signed && (
            <>
              <label className="fields">
                Coupon
                <input value={coupon} onChange={(e) => setCoupon(e.target.value)} maxLength={24} />
              </label>
              {addressBook}
            </>
          )}
        </>
      )}
      {view === 'review' && (
        <>
          <p className="notice">Simulated checkout only. No shipment or payment will be made.</p>
          {lines.map(({ p, a, n }) => (
            <div className="review-item" key={a.sku}>
              <Picture product={p} />
              <div>
                {p.name}
                <p>
                  {a.label} × {n}
                </p>
              </div>
              <b>{money(a.price * n)}</b>
            </div>
          ))}
          {(wrapping || gift) && note && <p className="note">{note}</p>}
          <button className="underline" onClick={() => setView('cart')}>
            Edit cart
          </button>
        </>
      )}
      {view === 'upi' && (
        <div className="empty">
          <h3>{money(payment?.total || estimate.total)}</h3>
          <p>Simulate a UPI response. No PIN, bank account or transfer is required.</p>
          {['success', 'failure', 'cancel'].map((s) => (
            <button
              disabled={busy}
              key={s}
              className={s === 'success' ? 'solid' : 'border'}
              onClick={() => run(() => pay(s))}
            >
              Simulate {s}
            </button>
          ))}
        </div>
      )}
      {view === 'done' && (
        <div className="empty">
          <h3>Test payment {outcome}</h3>
          <p>{payment?.reference || 'Preview only. Your cart is unchanged.'}</p>
          {outcome === 'failed' && (
            <button
              className="solid"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  if (!preview) setPayment(await shop<Payment>('retry', { reference: payment?.reference }));
                  setView('upi');
                })
              }
            >
              Retry test
            </button>
          )}
          {!preview && (
            <button className="border" onClick={() => setView('orders')}>
              My orders
            </button>
          )}
          <button className="underline" onClick={close}>
            Continue shopping
          </button>
        </div>
      )}
      {view === 'offers' && (
        <p className="notice">
          {preview || mock
            ? 'Try free sample delivery from ₹799. Gift sets include packaging.'
            : 'There are no active store offers.'}
        </p>
      )}
      {['orders', 'addresses'].includes(view) &&
        (preview ? (
          <p>Sample checkout keeps no addresses or orders.</p>
        ) : !signed ? (
          login
        ) : view === 'addresses' ? (
          addressBook
        ) : (
          <>
            {!busy && !orders.length && <p>No orders yet.</p>}
            {orders.map((o) => (
              <article className="wrapbox" key={o.reference}>
                <strong>
                  {o.state} · {money(o.total)}
                </strong>
                <small>
                  {o.reference} · {o.created_at}
                </small>
                {o.tracking && <p>Tracking · {o.tracking}</p>}
                {o.snapshot.lines.map((l) => (
                  <div key={l.sku}>
                    {l.name} · {l.label} × {l.qty}
                    {o.state === 'delivered' && (
                      <details>
                        <summary>Write review</summary>
                        <form
                          className="fields"
                          onSubmit={(e) => {
                            e.preventDefault();
                            const form = e.currentTarget;
                            const data = new FormData(form);
                            void run(async () => {
                              await shop('review', {
                                reference: o.reference,
                                slug: l.slug,
                                stars: Number(data.get('stars')),
                                comment: data.get('comment'),
                              });
                              form.reset();
                              setError('Review submitted for moderation.');
                            });
                          }}
                        >
                          <label>
                            Stars
                            <input required type="number" name="stars" min={1} max={5} />
                          </label>
                          <textarea required name="comment" aria-label="Review" />
                          <button>Submit</button>
                        </form>
                      </details>
                    )}
                  </div>
                ))}
                {mock && ['failed', 'pending'].includes(o.state) && (
                  <button
                    className="solid"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        setPayment(
                          o.state === 'failed' ? await shop<Payment>('retry', { reference: o.reference }) : o,
                        );
                        setView('upi');
                      })
                    }
                  >
                    Resume UPI test
                  </button>
                )}
                {['pending', 'failed', 'packed', 'paid', 'delivered'].includes(o.state) && (
                  <button
                    className="border"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await shop('cancel', { reference: o.reference });
                        await loadOrders();
                      })
                    }
                  >
                    {['failed', 'pending'].includes(o.state) ? 'Cancel order' : 'Request refund'}
                  </button>
                )}
                <button
                  className="underline"
                  onClick={() => {
                    const next = { ...cart };
                    for (const l of o.snapshot.lines)
                      if (products.some((p) => p.packs.some((a) => a.sku === l.sku && a.stock)))
                        next[l.sku] = l.qty;
                    update(next);
                    setView('cart');
                  }}
                >
                  Reorder available items
                </button>
              </article>
            ))}
          </>
        ))}
    </Sheet>
  );
}
