'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Plus, ShoppingBag } from 'lucide-react';
import { money, queueAdd, recommend, type Card } from '@/lib/shop';
import ProductImage from './ProductImage';
import styles from './ShopPicks.module.css';

/** Product cards with View and Add to cart. Prices and stock come from the server. */
export function PickCards({ items, sample, compact }: { items: Card[]; sample?: boolean; compact?: boolean }) {
  const [added, setAdded] = useState<Record<string, boolean>>({});
  if (!items.length) return null;
  return (
    <div className={`${styles.cards} ${compact ? styles.compact : ''}`}>
      {items.map((c) => (
        <article key={c.slug} className={styles.card}>
          <Link href={'/shop/?product=' + c.slug} className={styles.photo} aria-label={'View ' + c.name}>
            <ProductImage image={c.image} name={c.name} className={styles.image} />
          </Link>
          <div className={styles.body}>
            <h4>{c.name}</h4>
            <p className={styles.meta}>
              <strong>{money(c.price)}</strong> · {c.label}
              {sample && <span className={styles.sample}>Sample price</span>}
            </p>
            <div className={styles.actions}>
              <Link href={'/shop/?product=' + c.slug} className={styles.view}>
                View product
              </Link>
              <button
                type="button"
                className={styles.add}
                disabled={!c.stock || added[c.slug]}
                onClick={() => {
                  if (queueAdd(c.sku)) setAdded((old) => ({ ...old, [c.slug]: true }));
                }}
                aria-label={'Add ' + c.name + ' to cart'}
              >
                {added[c.slug] ? <Check size={16} /> : <Plus size={16} />}
                {!c.stock ? 'Sold out' : added[c.slug] ? 'Added' : 'Add to cart'}
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

type Props = {
  title: string;
  note?: string;
  tags?: string[];
  q?: string;
  season?: boolean;
  limit?: number;
  compact?: boolean;
  /** Shop link for the "See more" action. */
  more?: string;
};

/**
 * A rail of supplies matched by rules on the server. Used beside plant care, never
 * instead of it: the caller decides whether a rail is useful in context.
 */
export default function ShopPicks({ title, note, tags, q, season, limit = 3, compact, more = '/shop/' }: Props) {
  const [state, setState] = useState<{ items: Card[]; sample: boolean } | 'loading' | 'error'>('loading');
  const key = JSON.stringify([tags, q, season, limit]);
  useEffect(() => {
    const controller = new AbortController();
    recommend({ tags, q, season, limit, signal: controller.signal })
      .then((data) => setState({ items: data.products, sample: data.sample }))
      .catch(() => {
        if (!controller.signal.aborted) setState('error');
      });
    return () => controller.abort();
    // The serialised key captures every input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (state === 'error' || (state !== 'loading' && !state.items.length)) return null;
  return (
    <section className={styles.rail} aria-label={title}>
      <div className={styles.head}>
        <div>
          <h3>
            <ShoppingBag size={18} aria-hidden="true" /> {title}
          </h3>
          {note && <p>{note}</p>}
        </div>
        <Link href={more} className={styles.more}>
          Visit shop
        </Link>
      </div>
      {state === 'loading' ? (
        <div className={`${styles.cards} ${compact ? styles.compact : ''}`} aria-busy="true">
          {Array.from({ length: limit }, (_, i) => (
            <div key={i} className={styles.skeleton} />
          ))}
        </div>
      ) : (
        <PickCards items={state.items} sample={state.sample} compact={compact} />
      )}
    </section>
  );
}
