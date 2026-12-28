import { useState, type CSSProperties } from 'react';
import { Bell, BellRing, Check, GitCompare, Leaf, Plus, ShieldCheck, Sparkles, Truck, Zap } from 'lucide-react';
import { categories, getEstimate, money, type Estimate, type Pack, type Product } from '@/lib/shop';
import { Picture, Quantity } from './Controls';

type Props = {
  product: Product;
  pack: Pack;
  products: Product[];
  cart: Record<string, number>;
  sample: boolean;
  lowStock: number;
  comparing: boolean;
  alerted: boolean;
  fav: React.ReactNode;
  choose: (sku: string) => void;
  open: (p: Product) => void;
  add: (pack: Pack, qty: number) => void;
  addPair: (packs: Pack[]) => void;
  buy: (pack: Pack, qty: number) => void;
  toggleCompare: () => void;
  toggleAlert: (pack: Pack) => void;
  askAi: () => void;
};

export function stockNote(pack: Pack, low: number) {
  if (!pack.stock) return <span className="stock out">Out of stock</span>;
  if (pack.stock <= low) return <span className="stock low">Only {pack.stock} left</span>;
  return <span className="stock in">In stock</span>;
}

export default function ProductDetail(props: Props) {
  const { product: p, pack, products, cart, sample, lowStock } = props;
  const [qty, setQty] = useState(1);
  const [view, setView] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [origin, setOrigin] = useState('50% 50%');
  const [pin, setPin] = useState('');
  const [estimate, setEstimate] = useState<Estimate | string>();
  const [shared, setShared] = useState(false);
  const pictures: (number | string)[] = [p.image, ...(p.gallery || [])];
  const inCart = cart[pack.sku] || 0;
  const room = Math.min(pack.stock, 99) - inCart;
  const pairs = (p.pairs || [])
    .map((slug) => products.find((x) => x.slug === slug))
    .filter((x): x is Product => !!x && x.packs.some((a) => a.stock > 0))
    .slice(0, 2);
  const pairPacks = [pack, ...pairs.map((x) => x.packs.find((a) => a.stock > 0)!)];
  const pairTotal = pairPacks.reduce((n, a) => n + a.price, 0);
  const related = products
    .filter((x) => x.slug !== p.slug && x.category === p.category && !pairs.includes(x))
    .slice(0, 4);
  const reviews = p.reviews || [];
  const average = reviews.length ? reviews.reduce((n, r) => n + r.stars, 0) / reviews.length : 0;

  async function check() {
    setEstimate('loading');
    try {
      setEstimate(await getEstimate(pin));
    } catch (e) {
      setEstimate(e instanceof Error ? e.message : 'Could not check this PIN code.');
    }
  }

  return (
    <div className="product-view">
      <div className="gallery-col">
        <div
          className={'face ' + (zoom ? 'zoomed' : '')}
          style={{ '--origin': origin } as CSSProperties}
          onMouseMove={(e) => {
            if (!zoom) return;
            const box = e.currentTarget.getBoundingClientRect();
            setOrigin(`${((e.clientX - box.left) / box.width) * 100}% ${((e.clientY - box.top) / box.height) * 100}%`);
          }}
        >
          <Picture product={p} image={pictures[view]} open={() => setZoom(!zoom)} />
          {props.fav}
          <span className="zoom-hint">{zoom ? 'Click to zoom out' : 'Click to zoom'}</span>
        </div>
        {pictures.length > 1 && (
          <div className="thumbs" role="group" aria-label="Product photos">
            {pictures.map((image, i) => (
              <button
                key={i}
                className={view === i ? 'on' : ''}
                aria-label={`Photo ${i + 1} of ${pictures.length}`}
                aria-pressed={view === i}
                onClick={() => {
                  setView(i);
                  setZoom(false);
                }}
              >
                <Picture product={p} image={image} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="product-copy">
        <p className="eyebrow">
          <Leaf size={16} />
          {categories[p.category]} · {p.space === 'both' ? 'Indoor & outdoor' : p.space}
        </p>
        <h3>{p.name}</h3>
        {!!reviews.length && (
          <p className="rating" aria-label={`Rated ${average.toFixed(1)} out of 5 from ${reviews.length} verified reviews`}>
            {'★'.repeat(Math.round(average))}
            {'☆'.repeat(5 - Math.round(average))} <span>{reviews.length} verified</span>
          </p>
        )}
        <div className="detail-cost">
          <strong>{money(pack.price)}</strong>
          <span>{pack.label}</span>
          {sample && <span className="sampleTag">Sample price</span>}
        </div>
        {stockNote(pack, lowStock)}
        <p>{p.description}</p>
        {p.packs.length > 1 && (
          <div className="section-block">
            <h4>Choose size</h4>
            <div className="choices">
              {p.packs.map((a) => (
                <button
                  key={a.sku}
                  className={'choice ' + (pack.sku === a.sku ? 'selected' : '')}
                  aria-pressed={pack.sku === a.sku}
                  onClick={() => {
                    props.choose(a.sku);
                    setQty(1);
                  }}
                >
                  {a.label} · {money(a.price)}
                </button>
              ))}
            </div>
          </div>
        )}
        {pack.stock > 0 ? (
          <div className="buy-row">
            <Quantity n={qty} set={setQty} min={1} max={Math.max(1, room)} name={p.name} />
            <button className="border" disabled={qty > room} onClick={() => props.add(pack, qty)}>
              <Plus size={17} />
              {inCart ? `Add more (${inCart} in cart)` : 'Add to cart'}
            </button>
            <button className="solid" disabled={qty > room} onClick={() => props.buy(pack, qty)}>
              <Zap size={17} />
              Buy now
            </button>
          </div>
        ) : (
          <button className="soft" onClick={() => props.toggleAlert(pack)} aria-pressed={props.alerted}>
            {props.alerted ? <BellRing size={17} /> : <Bell size={17} />}
            {props.alerted ? 'We will show you when it is back' : 'Notify me when back in stock'}
          </button>
        )}
        <div className="detail-actions">
          <button className="soft" onClick={props.askAi}>
            <Sparkles size={17} />
            Do I need this? Ask AI
          </button>
          <button className="border" onClick={props.toggleCompare} aria-pressed={props.comparing}>
            {props.comparing ? <Check size={17} /> : <GitCompare size={17} />}
            {props.comparing ? 'In comparison' : 'Compare'}
          </button>
        </div>
        <form
          className="estimate"
          onSubmit={(e) => {
            e.preventDefault();
            void check();
          }}
        >
          <label>
            <Truck size={17} /> Delivery estimate
            <input
              inputMode="numeric"
              maxLength={6}
              pattern="[1-9][0-9]{5}"
              placeholder="PIN code"
              aria-label="Delivery PIN code"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <button className="border" disabled={pin.length !== 6 || estimate === 'loading'}>
            Check
          </button>
          {estimate && estimate !== 'loading' && (
            <p role="status">
              {typeof estimate === 'string'
                ? estimate
                : `${estimate.zone}: about ${estimate.min}–${estimate.max} days after dispatch. Estimate only; no shipping in test mode.`}
            </p>
          )}
        </form>
        {p.contents && (
          <div className="section-block">
            <h4>In the box</h4>
            <ul className="contents">
              {p.contents.split('|').map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}
        {p.care && (
          <div className="section-block care-note">
            <h4>
              <ShieldCheck size={17} /> Use with care
            </h4>
            <p>{p.care}</p>
          </div>
        )}
        {pairs.length > 0 && pack.stock > 0 && (
          <div className="section-block together">
            <h4>Frequently bought together</h4>
            <div className="together-row">
              {[p, ...pairs].map((x, i) => (
                <button key={x.slug} className="together-item" onClick={() => i && props.open(x)}>
                  <Picture product={x} />
                  <span>{x.name}</span>
                </button>
              ))}
            </div>
            <button className="border" onClick={() => props.addPair(pairPacks)}>
              <Plus size={17} />
              Add all {pairPacks.length} · {money(pairTotal)}
            </button>
          </div>
        )}
        <div className="section-block">
          <h4>Reviews</h4>
          {reviews.length ? (
            reviews.map((r, i) => (
              <p key={i} className="review">
                <b>{r.stars}/5</b> {r.comment} <span className="verified">Verified purchase</span>
              </p>
            ))
          ) : (
            <p className="subtle">No reviews yet. Reviews open to customers after delivery.</p>
          )}
        </div>
        {!!related.length && (
          <div className="hints">
            <h4>Related supplies</h4>
            {related.map((x) => (
              <span key={x.slug}>
                <button onClick={() => props.open(x)}>{x.name}</button>
              </span>
            ))}
          </div>
        )}
        <button
          className="underline"
          onClick={async () => {
            const url = location.origin + (sample ? '/shop/?product=' + p.slug : '/shop/product/' + p.slug + '/');
            try {
              await navigator.clipboard.writeText(url);
              setShared(true);
            } catch {
              window.prompt('Product link', url);
            }
          }}
        >
          {shared ? 'Link copied' : 'Copy product link'}
        </button>
      </div>
    </div>
  );
}
