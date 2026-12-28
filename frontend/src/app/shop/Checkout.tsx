import { useEffect, useState } from 'react';
import { Bookmark, CheckCircle2, Clock, FileText, Gift, ShieldAlert, ShoppingBag, Trash2, Truck, XCircle } from 'lucide-react';
import {
  bulk,
  localOrders,
  money,
  ORDER_STEPS,
  RETURN_REASONS,
  saveLocalOrders,
  shop,
  testReference,
  type Address,
  type Basket,
  type Bill,
  type Coupon,
  type Order,
  type Payment,
  type Product,
  type StoreSettings,
} from '@/lib/shop';
import { Picture, Quantity, Sheet } from './Controls';

type Props = {
  start: string;
  buyNow?: boolean;
  close: () => void;
  products: Product[];
  cart: Basket['cart'];
  saved: string[];
  update: (cart: Basket['cart']) => void;
  saveForLater: (sku: string, slug: string) => void;
  moveToCart: (slug: string) => void;
  preview: boolean;
  mock: boolean;
  signed: boolean;
  settings: StoreSettings;
  coupons: Coupon[];
  testUpi: string;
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
  upi: 'Test UPI payment',
  done: 'Payment result',
  offers: 'Offers',
  invoice: 'Test invoice',
};
const stateLabel: Record<string, string> = {
  pending: 'Awaiting payment',
  paid: 'Paid',
  failed: 'Payment failed',
  cancelled: 'Cancelled',
  expired: 'Expired',
  packed: 'Packed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  'refund requested': 'Return requested',
  refunded: 'Refunded',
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
          Coupon {b.code}
          <b>−{money(b.discount)}</b>
        </div>
      )}
      <div className="row">
        Delivery<b>{b.shipping ? money(b.shipping) : 'Free'}</b>
      </div>
      <div className="row sum">
        <strong>Total payable</strong>
        <strong>{money(b.total)}</strong>
      </div>
    </div>
  );
}

function Timeline({ order }: { order: Order }) {
  const current = ORDER_STEPS.indexOf(order.state);
  if (current < 0) return <p className="subtle">Status: {stateLabel[order.state] || order.state}</p>;
  return (
    <ol className="timeline" aria-label="Order progress">
      {ORDER_STEPS.map((step, i) => (
        <li key={step} className={i <= current ? 'done' : ''} aria-current={i === current ? 'step' : undefined}>
          {stateLabel[step]}
        </li>
      ))}
    </ol>
  );
}

export default function Checkout(props: Props) {
  const { start, close, cart, products, update, preview, mock, signed, settings, coupons } = props;
  const [view, setView] = useState(start);
  const [wrap, setWrap] = useState(false);
  const [note, setNote] = useState('');
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState<Coupon>();
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [address, setAddress] = useState('');
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [bill, setBill] = useState<Bill>();
  const [key, setKey] = useState('');
  const [payment, setPayment] = useState<Payment>();
  const [outcome, setOutcome] = useState('');
  const [invoice, setInvoice] = useState<Order>();
  const lines = products.flatMap((p) => p.packs.filter((a) => cart[a.sku]).map((a) => ({ p, a, n: cart[a.sku] })));
  const later = props.saved.map((slug) => products.find((p) => p.slug === slug)).filter((p): p is Product => !!p);
  const subtotal = lines.reduce((n, l) => n + l.n * l.a.price, 0);
  const gift = lines.some(({ p }) => p.category === 'gifts');
  const eligible = lines.some(({ p, a }) => p.category !== 'gifts' && !bulk(a));
  const wrapping = eligible && wrap ? settings.wrap_fee : 0;
  const shipping = subtotal >= settings.free_from ? 0 : settings.delivery_fee;
  const discount = applied && subtotal >= (applied.min || 0) ? Math.floor((subtotal * applied.percent) / 100) : 0;
  const estimate: Bill = {
    subtotal,
    shipping,
    wrap: wrapping,
    discount,
    code: applied?.code,
    total: subtotal + shipping + wrapping - discount,
    quoteId: '',
  };
  const payload = { cart, wrap: !!wrapping, note, coupon, address };
  const unavailable = lines.some((l) => l.n > l.a.stock);
  // Without the server sandbox, every step runs in this browser and nothing is sent or stored remotely.
  const simulateLocally = preview || !mock;
  const needsAccount = !signed && !simulateLocally;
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
    setOrders(simulateLocally ? localOrders() : (await shop<{ orders: Order[] }>('orders')).orders);
  }
  useEffect(() => {
    if (view === 'orders') void run(loadOrders);
    if (simulateLocally || !signed) return;
    if (view === 'addresses' || (view === 'cart' && mock)) void run(loadAddresses);
    // Fetch once per screen transition. Form edits do not reload account data.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, signed, preview, mock]);

  function applyCoupon() {
    const code = coupon.trim().toUpperCase();
    setError('');
    if (!simulateLocally) return; // Server mode validates the code during the quote.
    const found = coupons.find((c) => c.code === code);
    if (!found) return setError('That code is not valid in test mode.');
    if (subtotal < (found.min || 0)) return setError(`${found.code} needs a subtotal of ${money(found.min || 0)}.`);
    setApplied(found);
  }

  const addressBook = (
    <div className="wrapbox">
      <h4>Delivery address</h4>
      {addresses.map((a) => (
        <div className="row" key={a.id}>
          <label>
            <input type="radio" name="address" checked={address === String(a.id)} onChange={() => setAddress(String(a.id))} />{' '}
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
                inputMode={id === 'pin' || id === 'phone' ? 'numeric' : undefined}
                autoComplete={{ name: 'name', street: 'street-address', city: 'address-level2', state: 'address-level1', pin: 'postal-code', phone: 'tel' }[id]}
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
    setBill(simulateLocally ? estimate : await shop<Bill>('quote', payload));
    setKey(crypto.randomUUID());
    setView('review');
  }
  useEffect(() => {
    // Buy now skips the cart when nothing else needs choosing in this browser.
    if (props.buyNow && simulateLocally && lines.length) void run(review);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function localOrder(state: string): Order {
    const id = testReference('TXN');
    return {
      reference: testReference('ORDER'),
      attempt: id,
      state,
      total: estimate.total,
      tracking: '',
      created_at: new Date().toISOString(),
      is_test: true,
      local: true,
      payments: [{ id, state: 'pending', at: new Date().toISOString() }],
      snapshot: { ...estimate, note, lines: lines.map(({ p, a, n }) => ({ slug: p.slug, sku: a.sku, name: p.name, label: a.label, qty: n, price: a.price })) },
    };
  }
  function storeLocal(order: Order) {
    saveLocalOrders([order, ...localOrders().filter((o) => o.reference !== order.reference)]);
  }
  async function place() {
    if (simulateLocally) {
      const order = localOrder('pending');
      storeLocal(order);
      setPayment(order);
      setInvoice(order);
    } else setPayment(await shop<Payment>('checkout', { ...payload, key, quoteId: bill?.quoteId }));
    setView('upi');
  }
  async function pay(scenario: string) {
    let state: string;
    if (simulateLocally) {
      state = { success: 'paid', cancel: 'cancelled', failure: 'failed', pending: 'pending' }[scenario] || 'failed';
      const order = localOrders().find((o) => o.reference === payment?.reference) || invoice;
      if (order) {
        const at = new Date().toISOString();
        const payments = [...(order.payments || [])];
        if (payments.length) payments[payments.length - 1] = { ...payments[payments.length - 1], state, at };
        const next = { ...order, state, payments };
        storeLocal(next);
        setInvoice(next);
      }
    } else {
      state = (await shop<{ state: string }>('pay', { attempt: payment?.attempt, reference: payment?.reference, scenario })).state;
    }
    setOutcome(state);
    setView(state === 'pending' ? 'upi' : 'done');
    // A successful test payment empties the cart so the flow can be repeated.
    if (state === 'paid') update({});
  }
  async function retry(order?: Order) {
    if (simulateLocally) {
      const current = order || localOrders().find((o) => o.reference === payment?.reference);
      if (!current) return;
      const id = testReference('TXN');
      const next = { ...current, state: 'pending', attempt: id, payments: [...(current.payments || []), { id, state: 'pending', at: new Date().toISOString() }] };
      storeLocal(next);
      setPayment(next);
      setInvoice(next);
    } else setPayment(await shop<Payment>('retry', { reference: (order || payment)?.reference }));
    setOutcome('');
    setView('upi');
  }
  async function cancel(o: Order) {
    if (o.local) {
      storeLocal({ ...o, state: ['pending', 'failed'].includes(o.state) ? 'cancelled' : 'refund requested' });
      return loadOrders();
    }
    await shop('cancel', { reference: o.reference });
    await loadOrders();
  }

  const action =
    view === 'cart' && lines.length ? (
      <>
        <Totals bill={estimate} />
        {needsAccount ? (
          login
        ) : (
          <button className="solid wide" disabled={busy || unavailable || (!simulateLocally && !address)} onClick={() => run(review)}>
            Proceed to test checkout
          </button>
        )}
      </>
    ) : view === 'review' && bill ? (
      <>
        <Totals bill={bill} />
        <button className="solid wide" disabled={busy} onClick={() => run(place)}>
          Pay {money(bill.total)} with test UPI
        </button>
      </>
    ) : null;
  const testNotice = (
    <p className="test-strip" role="note">
      <ShieldAlert size={16} /> <strong>TEST MODE — No real money will be transferred.</strong>
    </p>
  );
  return (
    <Sheet
      kind="cart"
      title={titles[view]}
      close={close}
      foot={
        <>
          {error && <p role="alert">{error}</p>}
          {action}
          <p className="demo">{preview ? 'Sample catalogue · Sample prices' : 'Test mode'} · No money or goods will change hands</p>
        </>
      }
    >
      {['cart', 'review', 'upi', 'done', 'invoice'].includes(view) && testNotice}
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
          <div className="delivery">
            <Truck size={20} />
            {shipping ? 'Add ' + money(settings.free_from - subtotal) + ' for free delivery' : 'Free delivery'}
            <progress max={settings.free_from} value={Math.min(subtotal, settings.free_from)} />
          </div>
          {lines.map(({ p, a, n }) => (
            <div key={a.sku} className="cartline">
              <Picture product={p} />
              <div className="item-body">
                <b>{p.name}</b>
                <p className="subtle">
                  {a.label} · {money(a.price)} each {n > a.stock && '· Not enough stock'}
                </p>
                <div className="line-actions">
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
                  <button className="underline" onClick={() => props.saveForLater(a.sku, p.slug)}>
                    <Bookmark size={14} /> Save for later
                  </button>
                </div>
              </div>
              <b>{money(a.price * n)}</b>
            </div>
          ))}
          {(eligible || gift) && (
            <div className="wrapbox">
              <h4>
                <Gift size={18} />
                Gift options
              </h4>
              {eligible && (
                <label className="wrapcheck">
                  <input type="checkbox" checked={wrap} onChange={(e) => setWrap(e.target.checked)} />
                  Wrap eligible items <strong>+{money(settings.wrap_fee)}</strong>
                </label>
              )}
              {(wrapping || gift) && (
                <textarea aria-label="Gift message" maxLength={160} placeholder="A personal note…" value={note} onChange={(e) => setNote(e.target.value)} />
              )}
            </div>
          )}
          {(simulateLocally || (mock && signed)) && (
            <div className="coupon">
              <label className="fields">
                Coupon code
                <span className="coupon-row">
                  <input value={coupon} onChange={(e) => setCoupon(e.target.value)} maxLength={24} placeholder={coupons[0]?.code || 'Code'} />
                  {simulateLocally && (
                    <button className="border" type="button" onClick={applyCoupon}>
                      Apply
                    </button>
                  )}
                </span>
              </label>
              {applied && (
                <p className="subtle">
                  {applied.code} applied · {applied.note}{' '}
                  <button
                    className="underline"
                    onClick={() => {
                      setApplied(undefined);
                      setCoupon('');
                    }}
                  >
                    Remove
                  </button>
                </p>
              )}
              {simulateLocally && !!coupons.length && !applied && (
                <p className="subtle">Test codes: {coupons.map((c) => `${c.code} (${c.note})`).join(' · ')}</p>
              )}
            </div>
          )}
          {mock && !preview && signed && addressBook}
        </>
      )}
      {view === 'cart' && !!later.length && (
        <div className="wrapbox later">
          <h4>Saved for later ({later.length})</h4>
          {later.map((p) => (
            <div className="row" key={p.slug}>
              <span>{p.name}</span>
              <button className="underline" onClick={() => props.moveToCart(p.slug)}>
                Move to cart
              </button>
            </div>
          ))}
        </div>
      )}
      {view === 'review' && (
        <>
          <p className="notice">Simulated checkout. No shipment or payment will be made, and no UPI PIN or bank details are needed.</p>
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
        <div className="upi">
          <p className="upi-amount">{money(payment?.total || estimate.total)}</p>
          <dl className="upi-details">
            <div>
              <dt>Pay to (test)</dt>
              <dd>
                <code>{props.testUpi}</code>
              </dd>
            </div>
            <div>
              <dt>Order</dt>
              <dd>{payment?.reference}</dd>
            </div>
            <div>
              <dt>Transaction</dt>
              <dd>{payment?.attempt}</dd>
            </div>
          </dl>
          <p className="subtle">This test ID cannot receive money and no QR code is shown. Choose the bank response to simulate:</p>
          {outcome === 'pending' && (
            <p className="notice" role="status">
              <Clock size={16} /> The bank response is pending. Simulate the final result, or cancel the payment.
            </p>
          )}
          <div className="upi-actions">
            <button disabled={busy} className="solid" onClick={() => run(() => pay('success'))}>
              <CheckCircle2 size={17} /> Simulate success
            </button>
            <button disabled={busy} className="border" onClick={() => run(() => pay('failure'))}>
              <XCircle size={17} /> Simulate failure
            </button>
            {outcome !== 'pending' && (
              <button disabled={busy} className="border" onClick={() => run(() => pay('pending'))}>
                <Clock size={17} /> Simulate pending
              </button>
            )}
            <button disabled={busy} className="underline" onClick={() => run(() => pay('cancel'))}>
              Cancel payment
            </button>
          </div>
        </div>
      )}
      {view === 'done' && (
        <div className="empty result">
          {outcome === 'paid' ? <CheckCircle2 className="ok" /> : <XCircle className="bad" />}
          <h3>{outcome === 'paid' ? 'Test order confirmed' : outcome === 'cancelled' ? 'Test payment cancelled' : 'Test payment failed'}</h3>
          <p>
            Order {payment?.reference}
            <br />
            Transaction {payment?.attempt}
          </p>
          {outcome === 'paid' && <p className="subtle">This confirmation is simulated. Nothing will be shipped.</p>}
          {outcome === 'failed' && (
            <button className="solid" disabled={busy} onClick={() => run(() => retry())}>
              Retry test payment
            </button>
          )}
          {outcome === 'paid' && simulateLocally && invoice && (
            <button className="border" onClick={() => setView('invoice')}>
              <FileText size={16} /> View test invoice
            </button>
          )}
          <button className="border" onClick={() => setView('orders')}>
            My orders
          </button>
          <button className="underline" onClick={close}>
            Continue shopping
          </button>
        </div>
      )}
      {view === 'invoice' && invoice && (
        <article className="invoice" aria-label="Test invoice">
          <header>
            <h3>Pnapana · Test invoice</h3>
            <p className="watermark">TEST — NOT A TAX INVOICE — NO PAYMENT TAKEN</p>
          </header>
          <p>
            Order {invoice.reference}
            <br />
            Date {new Date(invoice.created_at).toLocaleString('en-IN')}
            <br />
            Status {stateLabel[invoice.state] || invoice.state}
          </p>
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Qty</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {invoice.snapshot.lines.map((l) => (
                <tr key={l.sku}>
                  <td>
                    {l.name} · {l.label}
                  </td>
                  <td>{l.qty}</td>
                  <td>{l.price ? money(l.price * l.qty) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Totals bill={invoice.snapshot} />
          <h4>Payment history</h4>
          <ul className="payments">
            {(invoice.payments || []).map((p) => (
              <li key={p.id}>
                {p.id} · {stateLabel[p.state] || p.state} · {new Date(p.at).toLocaleString('en-IN')}
              </li>
            ))}
            {(invoice.events || []).map((e, i) => (
              <li key={i}>
                {stateLabel[e.event] || e.event} · {e.created_at}
              </li>
            ))}
          </ul>
          <div className="choices">
            <button className="solid" onClick={() => window.print()}>
              Print or save as PDF
            </button>
            <button className="underline" onClick={() => setView('orders')}>
              Back to orders
            </button>
          </div>
        </article>
      )}
      {view === 'offers' && (
        <div className="info-list">
          <p>Free delivery on orders from {money(settings.free_from)}.</p>
          {coupons.map((c) => (
            <p key={c.code}>
              <code>{c.code}</code> · {c.note}
            </p>
          ))}
        </div>
      )}
      {view === 'addresses' &&
        (simulateLocally ? (
          <p>Test checkout in this browser does not collect or store addresses.</p>
        ) : !signed ? (
          login
        ) : (
          addressBook
        ))}
      {view === 'orders' &&
        (!simulateLocally && !signed ? (
          login
        ) : (
          <>
            {simulateLocally && <p className="subtle">Test orders below are kept only in this browser.</p>}
            {!busy && !orders.length && (
              <div className="empty">
                <ShoppingBag />
                <h3>No orders yet</h3>
                <button className="solid" onClick={close}>
                  Start shopping
                </button>
              </div>
            )}
            {orders.map((o) => (
              <OrderCard
                key={o.reference}
                order={o}
                busy={busy}
                mock={mock || !!o.local}
                products={products}
                run={run}
                onPay={(order) =>
                  run(async () => {
                    if (order.state === 'failed') await retry(order);
                    else {
                      setPayment(order);
                      setInvoice(order);
                      setOutcome('');
                      setView('upi');
                    }
                  })
                }
                onCancel={(order) => run(() => cancel(order))}
                onInvoice={(order) => {
                  setInvoice(order);
                  setView('invoice');
                }}
                onReorder={(order) => {
                  const next = { ...cart };
                  for (const l of order.snapshot.lines)
                    if (products.some((p) => p.packs.some((a) => a.sku === l.sku && a.stock))) next[l.sku] = l.qty;
                  update(next);
                  setView('cart');
                }}
                reload={loadOrders}
                setError={setError}
              />
            ))}
          </>
        ))}
    </Sheet>
  );
}

function OrderCard({
  order: o,
  busy,
  mock,
  run,
  onPay,
  onCancel,
  onInvoice,
  onReorder,
  reload,
  setError,
}: {
  order: Order;
  busy: boolean;
  mock: boolean;
  products: Product[];
  run: (fn: () => Promise<void>) => Promise<void>;
  onPay: (o: Order) => void;
  onCancel: (o: Order) => void;
  onInvoice: (o: Order) => void;
  onReorder: (o: Order) => void;
  reload: () => Promise<void>;
  setError: (s: string) => void;
}) {
  return (
    <article className="wrapbox order">
      <div className="order-head">
        <strong>
          {stateLabel[o.state] || o.state} · {money(o.total)}
        </strong>
        {o.is_test !== false && <span className="test-pill">Test</span>}
      </div>
      <small>
        {o.reference} · {new Date(o.created_at.replace(' ', 'T')).toLocaleString('en-IN')}
      </small>
      <Timeline order={o} />
      {o.tracking && <p>Tracking · {o.tracking}</p>}
      {o.snapshot.delivery && (
        <p className="subtle">
          Estimated delivery {o.snapshot.delivery.min}–{o.snapshot.delivery.max} days after dispatch
        </p>
      )}
      {o.return_state && <p className="subtle">Return {o.return_state}</p>}
      {o.snapshot.lines.map((l) => (
        <div key={l.sku}>
          {l.name} · {l.label} × {l.qty}
          {o.state === 'delivered' && !o.local && (
            <details>
              <summary>Write a review</summary>
              <form
                className="fields"
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const data = new FormData(form);
                  void run(async () => {
                    await shop('review', { reference: o.reference, slug: l.slug, stars: Number(data.get('stars')), comment: data.get('comment') });
                    form.reset();
                    setError('Thanks. Your review will appear after moderation.');
                  });
                }}
              >
                <label>
                  Rating (1–5)
                  <input required type="number" name="stars" min={1} max={5} />
                </label>
                <textarea required name="comment" maxLength={500} aria-label="Your review" />
                <button className="border">Submit review</button>
              </form>
            </details>
          )}
        </div>
      ))}
      <div className="order-actions">
        {mock && ['failed', 'pending'].includes(o.state) && (
          <button className="solid" disabled={busy} onClick={() => onPay(o)}>
            Resume test payment
          </button>
        )}
        {['pending', 'failed', 'paid', 'packed'].includes(o.state) && (
          <button className="border" disabled={busy} onClick={() => onCancel(o)}>
            {['failed', 'pending'].includes(o.state) ? 'Cancel order' : 'Cancel and refund'}
          </button>
        )}
        <button className="border" onClick={() => onInvoice(o)}>
          <FileText size={15} /> Invoice
        </button>
        <button className="underline" onClick={() => onReorder(o)}>
          Buy again
        </button>
      </div>
      {o.state === 'delivered' && !o.local && !o.return_state && (
        <details>
          <summary>Request a return</summary>
          <form
            className="fields"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              void run(async () => {
                await shop('return', { reference: o.reference, reason: data.get('reason'), details: data.get('details') || '' });
                await reload();
              });
            }}
          >
            <label>
              Reason
              <select name="reason" required defaultValue="">
                <option value="" disabled>
                  Choose a reason
                </option>
                {Object.entries(RETURN_REASONS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <textarea name="details" maxLength={500} placeholder="Anything we should know? (optional)" aria-label="Return details" />
            <button className="border">Submit return request</button>
          </form>
        </details>
      )}
    </article>
  );
}
