'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Check, LoaderCircle, Plus, Send, ShoppingBag, Sparkles } from 'lucide-react';
import { authFetch } from '@/lib/api';
import { categories, money, queueAdd, recommend, type Card } from '@/lib/shop';
import { useWeather } from '@/lib/hooks/useWeather';
import { getWeatherSnapshot } from '@/lib/weatherStore';
import ProductImage from './ProductImage';
import styles from './GardenAssistant.module.css';

type Props = {
  product?: string;
  premium?: boolean;
  /** "shop" asks shopping questions; the default is plant-care questions. */
  mode?: 'care' | 'shop';
  onCategory?: (category: string) => void;
  /** Inside the shop, open and add products in place instead of linking. */
  onOpen?: (slug: string) => void;
  onAdd?: (sku: string) => void;
  available?: string[];
};
type Reply = { answer: string; category: string | null; products: Card[]; revision: number; free?: boolean };
const careExamples = [
  'My money plant leaves are turning yellow',
  'Which plants need attention today?',
  'How do I check soil moisture?',
];
const shopExamples = [
  'Which fertiliser suits my indoor plants?',
  'What tools do I need for balcony gardening?',
  'Suggest a gardening kit under ₹1000',
  'Which potting mix suits my snake plant?',
];

export function ProductReplies({
  items,
  onOpen,
  onAdd,
}: {
  items: Card[];
  onOpen?: (slug: string) => void;
  onAdd?: (sku: string) => void;
}) {
  const [added, setAdded] = useState<string[]>([]);
  if (!items.length) return null;
  return (
    <div className={styles.products} aria-label="Suggested supplies">
      <p className={styles.productsNote}>Only if it fits your situation. Prices and stock from the store.</p>
      {items.map((c) => (
        <article key={c.slug} className={styles.product}>
          <div className={styles.thumb}>
            <ProductImage image={c.image} name={c.name} className={styles.thumbImage} />
          </div>
          <div className={styles.productBody}>
            <b>{c.name}</b>
            <span>
              {money(c.price)} · {c.label}
            </span>
            <div className={styles.productActions}>
              {onOpen ? (
                <button type="button" onClick={() => onOpen(c.slug)}>
                  View product
                </button>
              ) : (
                <Link href={'/shop/?product=' + c.slug}>View product</Link>
              )}
              <button
                type="button"
                className={styles.addButton}
                disabled={!c.stock || added.includes(c.sku)}
                onClick={() => {
                  if (onAdd) onAdd(c.sku);
                  else if (!queueAdd(c.sku)) return;
                  setAdded((old) => [...old, c.sku]);
                }}
              >
                {added.includes(c.sku) ? <Check size={15} /> : <Plus size={15} />}
                {added.includes(c.sku) ? 'Added' : 'Add to cart'}
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

export default function GardenAssistant({ product, premium, mode = 'care', onCategory, onOpen, onAdd, available }: Props) {
  const { revision } = useWeather();
  const shopping = mode === 'shop';
  const [question, setQuestion] = useState(product ? `Do I actually need ${product}? What should I check first?` : '');
  const [reply, setReply] = useState<Reply>();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const [access, setAccess] = useState<boolean | 'error' | undefined>(premium);
  useEffect(() => {
    if (premium !== undefined) return;
    const controller = new AbortController();
    authFetch('garden_manager.php?view=access', { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (controller.signal.aborted) return;
        setAccess(data.status === 'success' && typeof data.ai_chat_allowed === 'boolean' ? data.ai_chat_allowed : 'error');
      })
      .catch(() => {
        if (!controller.signal.aborted) setAccess('error');
      });
    return () => controller.abort();
  }, [premium]);
  const current = reply && (reply.free || reply.revision === revision) ? reply : undefined;
  const category = current?.category;
  const offer = category && Object.hasOwn(categories, category) && (!available || available.includes(category));

  /** Free, rule-based Care Finder for accounts without AI chat. */
  async function findFree() {
    const data = await recommend({ q: question.trim(), limit: 3 });
    setReply({
      answer: data.products.length
        ? 'Care Finder matched these supplies to the words in your question. It does not diagnose plants: check watering, light and drainage first.'
        : 'Care Finder could not match supplies to that question. Try naming the problem, such as “yellow leaves”, “repotting” or “pests”.',
      category: null,
      products: data.products,
      revision,
      free: true,
    });
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (access === undefined || asking || !question.trim()) return;
    setAsking(true);
    setReply(undefined);
    setError('');
    if (access !== true) {
      try {
        await findFree();
      } catch {
        setError('Care Finder could not connect. Please try again.');
      } finally {
        setAsking(false);
      }
      return;
    }
    const location = getWeatherSnapshot();
    try {
      const response = await authFetch('garden_manager.php', {
        method: 'POST',
        body: JSON.stringify({
          question: question.trim(),
          weather_location: location.selectedLocation,
          include_supplies: true,
          mode: shopping ? 'shop' : 'care',
        }),
      });
      const data = await response.json();
      if (location.revision !== getWeatherSnapshot().revision) return;
      if (data.code === 'PLAN_REQUIRED') {
        setAccess(false);
        await findFree();
      } else if (data.status === 'success')
        setReply({ answer: data.answer, category: data.category, products: data.products || [], revision: location.revision });
      else setError(data.message || 'Please try again.');
    } catch {
      if (location.revision === getWeatherSnapshot().revision) setError('Garden AI could not connect. Please try again.');
    } finally {
      setAsking(false);
    }
  }
  const action = (
    <>
      <ShoppingBag size={17} /> Browse {category && categories[category]?.toLowerCase()} <ArrowUpRight size={16} />
    </>
  );
  const examples = shopping ? shopExamples : careExamples;
  return (
    <section className={styles.assistant} aria-label={shopping ? 'Shopping assistant' : 'Ask Garden AI'}>
      <div className={styles.heading}>
        <span>
          <Sparkles size={22} />
        </span>
        <div>
          <h2>{product ? 'Ask about this product' : shopping ? 'Shopping assistant' : 'Ask Garden AI'}</h2>
          <p>
            {shopping
              ? 'Tell it about your plants and budget. It recommends only products in this store, and says when you need nothing.'
              : 'Advice based on your saved plants, care history and local weather when available.'}
          </p>
        </div>
      </div>
      {access === undefined ? (
        <p role="status" className={styles.premium}>
          Checking Garden AI access…
        </p>
      ) : (
        <>
          {access === 'error' && <p role="alert">Could not check your plan. Care Finder suggestions still work.</p>}
          {access === false && (
            <p className={styles.premium}>
              You are using the free Care Finder. Personal AI answers are part of Premium. <Link href="/subscription/">See plans ↗</Link>
            </p>
          )}
          {!product && (
            <div className={styles.examples}>
              {examples.map((q) => (
                <button key={q} disabled={asking} onClick={() => setQuestion(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}
          <form className={styles.form} onSubmit={ask}>
            <textarea
              rows={2}
              aria-label={shopping ? 'Ask what to buy' : 'Ask your plant manager'}
              placeholder={shopping ? 'What are you looking for, and for which plants?' : 'Ask a question about your plants…'}
              maxLength={500}
              value={question}
              disabled={asking}
              onChange={(e) => setQuestion(e.target.value)}
            />
            <button type="submit" disabled={asking || !question.trim()}>
              {asking ? (
                <>
                  <LoaderCircle size={18} />
                  Thinking…
                </>
              ) : (
                <>
                  <Send size={17} />
                  {access === true ? 'Ask AI' : 'Find supplies'}
                </>
              )}
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
          {current && (
            <div className={styles.answer} role="status">
              <p>{current.answer}</p>
              <ProductReplies items={current.products} onOpen={onOpen} onAdd={onAdd} />
              {offer &&
                !current.products.length &&
                (onCategory ? (
                  <button onClick={() => onCategory(category)}>{action}</button>
                ) : (
                  <Link href={'/shop/?category=' + category}>{action}</Link>
                ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
