'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowUpRight, LoaderCircle, Send, ShoppingBag, Sparkles } from 'lucide-react';
import { authFetch } from '@/lib/api';
import { categories } from '@/lib/shop';
import { useWeather } from '@/lib/hooks/useWeather';
import { getWeatherSnapshot } from '@/lib/weatherStore';
import styles from './GardenAssistant.module.css';

type Props = {
  product?: string;
  premium?: boolean;
  onCategory?: (category: string) => void;
  available?: string[];
};
type Reply = { answer: string; category: string | null; revision: number };
const examples = [
  'Which plants need attention today?',
  'How do I check soil moisture?',
  'What do I need to repot a plant?',
];

export default function GardenAssistant({ product, premium, onCategory, available }: Props) {
  const { revision } = useWeather();
  const [question, setQuestion] = useState(
    product ? `Would ${product} be useful for my plants? What should I check first?` : '',
  );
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
        setAccess(
          data.status === 'success' && typeof data.ai_chat_allowed === 'boolean'
            ? data.ai_chat_allowed
            : 'error',
        );
      })
      .catch(() => {
        if (!controller.signal.aborted) setAccess('error');
      });
    return () => controller.abort();
  }, [premium]);
  const current = reply?.revision === revision ? reply : undefined;
  const category = current?.category;
  const offer =
    category && Object.hasOwn(categories, category) && (!available || available.includes(category));

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (access !== true || asking || !question.trim()) return;
    const location = getWeatherSnapshot();
    setAsking(true);
    setReply(undefined);
    setError('');
    try {
      const response = await authFetch('garden_manager.php', {
        method: 'POST',
        body: JSON.stringify({
          question: question.trim(),
          weather_location: location.selectedLocation,
          include_supplies: true,
        }),
      });
      const data = await response.json();
      if (location.revision !== getWeatherSnapshot().revision) return;
      if (data.code === 'PLAN_REQUIRED') setAccess(false);
      else if (data.status === 'success')
        setReply({ answer: data.answer, category: data.category, revision: location.revision });
      else setError(data.message || 'Please try again.');
    } catch {
      if (location.revision === getWeatherSnapshot().revision)
        setError('Garden AI could not connect. Please try again.');
    } finally {
      setAsking(false);
    }
  }
  const action = (
    <>
      <ShoppingBag size={17} /> Browse {category && categories[category]?.toLowerCase()}{' '}
      <ArrowUpRight size={16} />
    </>
  );
  return (
    <section className={styles.assistant} aria-label="Ask Garden AI">
      <div className={styles.heading}>
        <span>
          <Sparkles size={22} />
        </span>
        <div>
          <h2>{product ? 'Ask about this product' : 'Ask Garden AI'}</h2>
          <p>Get advice based on your saved plants and local weather when available.</p>
        </div>
      </div>
      {access === undefined ? (
        <p role="status" className={styles.premium}>
          Checking Garden AI access…
        </p>
      ) : access === 'error' ? (
        <p role="alert">Could not check your plan. Reopen Garden AI to try again.</p>
      ) : !access ? (
        <p className={styles.premium}>
          Personal AI chat is part of Premium. <Link href="/subscription/">See plans ↗</Link>
        </p>
      ) : (
        <>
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
              aria-label="Ask your plant manager"
              placeholder="Ask a question about your plants…"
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
                  Ask AI
                </>
              )}
            </button>
          </form>
          {error && <p role="alert">{error}</p>}
          {current && (
            <div className={styles.answer} role="status">
              <p>{current.answer}</p>
              {offer &&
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
