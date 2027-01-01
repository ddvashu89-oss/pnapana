'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Gift, Sprout, X } from 'lucide-react';
import { authFetch } from '@/lib/api';
import { useLanguage } from '@/lib/i18n/LanguageContext';
import { isAppShellRoute } from '@/lib/routePolicy';
import styles from './ScratchCards.module.css';

type Card = { id: number; activity: string };

const ACTIVITIES: Record<string, [string, string]> = {
  add_plant: ['adding a plant', 'पौधा जोड़ने'],
  water_plant: ['watering your plant', 'पौधे को पानी देने'],
  fertilizer: ['feeding your plant', 'खाद डालने'],
  health_scan: ['a health scan', 'हेल्थ स्कैन'],
  diagnosis: ['a Plant Doctor check', 'प्लांट डॉक्टर जाँच'],
  identify: ['identifying a plant', 'पौधा पहचानने'],
  journal: ['a journal entry', 'जर्नल लिखने'],
  post: ['sharing with the community', 'कम्युनिटी में शेयर करने'],
};

// Share of the foil that has to be cleared before the rest falls away.
const REVEAL_AT = 0.45;

export default function ScratchCards() {
  const pathname = usePathname();
  const { language } = useLanguage();
  const hi = language === 'hi';
  const inApp = isAppShellRoute(pathname);
  const [cards, setCards] = useState<Card[]>([]);
  const [active, setActive] = useState<Card | null>(null);
  const known = useRef(new Set<number>());

  const refresh = useCallback(async (popUp: boolean) => {
    if (!localStorage.getItem('user')) { setCards([]); return; }
    try {
      const data = await (await authFetch('scratch_cards.php')).json();
      if (data.status !== 'success') return;
      const next: Card[] = data.cards.map((c: Card) => ({ id: Number(c.id), activity: c.activity }));
      const fresh = next.find(c => !known.current.has(c.id));
      next.forEach(c => known.current.add(c.id));
      setCards(next);
      // Identification happens mid-wizard, so it only shows the gift button.
      // Watering has its own animation; let it play before the card covers it.
      if (popUp && fresh && fresh.activity !== 'identify') {
        window.setTimeout(() => setActive(current => current ?? fresh), fresh.activity === 'water_plant' ? 1800 : 0);
      }
    } catch { /* Rewards must never get in the way of the page. */ }
  }, []);

  useEffect(() => { if (inApp) void refresh(false); }, [inApp, pathname, refresh]);
  useEffect(() => {
    const onActivity = () => void refresh(true);
    window.addEventListener('pnapana:activity', onActivity);
    return () => window.removeEventListener('pnapana:activity', onActivity);
  }, [refresh]);

  if (!inApp) return null;

  return (
    <>
      {!active && cards.length > 0 && (
        <button type="button" className={styles.gift} onClick={() => setActive(cards[0])}
          aria-label={hi ? `${cards.length} स्क्रैच कार्ड खोलें` : `Open scratch cards, ${cards.length} waiting`}>
          <Gift size={24} aria-hidden="true" />
          <b>{cards.length}</b>
        </button>
      )}
      {active && (
        <ScratchDialog key={active.id} card={active} hi={hi}
          onClaimed={() => setCards(list => list.filter(c => c.id !== active.id))}
          onClose={() => setActive(null)} />
      )}
    </>
  );
}

function ScratchDialog({ card, hi, onClaimed, onClose }: { card: Card; hi: boolean; onClaimed: () => void; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const claiming = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [coins, setCoins] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const foil = ctx.createLinearGradient(0, 0, el.width, el.height);
    foil.addColorStop(0, '#b9c4b8');
    foil.addColorStop(0.5, '#e8ede6');
    foil.addColorStop(1, '#9fae9f');
    ctx.fillStyle = foil;
    ctx.fillRect(0, 0, el.width, el.height);
    ctx.fillStyle = '#4c5f4e';
    ctx.font = '600 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(hi ? 'यहाँ स्क्रैच करें' : 'Scratch here', el.width / 2, el.height / 2 + 12);
  }, [hi]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // The first touch claims the card, so the coins are there under the foil.
  async function claim(): Promise<boolean> {
    if (claiming.current) return false;
    claiming.current = true;
    setError('');
    try {
      const response = await authFetch('scratch_cards.php', { method: 'POST', body: JSON.stringify({ id: card.id }) });
      const data = await response.json();
      if (data.status !== 'success') throw new Error(data.message);
      setCoins(Number(data.coins));
      onClaimed();
      window.dispatchEvent(new Event('pnapana:rewards'));
      return true;
    } catch {
      claiming.current = false;
      setError(hi ? 'कार्ड नहीं खुल पाया। फिर कोशिश करें।' : 'The card could not be opened. Please try again.');
      return false;
    }
  }

  function scratch(event: React.PointerEvent<HTMLCanvasElement>) {
    const el = event.currentTarget;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const box = el.getBoundingClientRect();
    const point = { x: (event.clientX - box.left) * el.width / box.width, y: (event.clientY - box.top) * el.height / box.height };
    const from = last.current ?? point;
    last.current = point;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = 56;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(point.x + 0.1, point.y);
    ctx.stroke();
  }

  function finishStroke() {
    last.current = null;
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const pixels = ctx.getImageData(0, 0, el.width, el.height).data;
    let clear = 0, total = 0;
    // Sampling every 16th pixel is plenty to estimate the cleared area.
    for (let i = 3; i < pixels.length; i += 64) { total += 1; if (pixels[i] === 0) clear += 1; }
    if (clear / total >= REVEAL_AT) setRevealed(true);
  }

  const [en, hindi] = ACTIVITIES[card.activity] ?? ['caring for your plants', 'पौधों की देखभाल'];

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-labelledby="scratch-title">
      <div className={styles.dialog}>
        <button type="button" className={styles.close} onClick={onClose} aria-label={hi ? 'बंद करें' : 'Close'}><X size={20} /></button>
        <h2 id="scratch-title">{hi ? 'आपको स्क्रैच कार्ड मिला!' : 'You won a scratch card!'}</h2>
        <p>{hi ? `${hindi} के लिए इनाम` : `Your reward for ${en}`}</p>
        <div className={styles.card}>
          <div className={styles.prize} aria-live="polite">
            <Sprout size={34} aria-hidden="true" />
            {coins === null ? <span>…</span> : <><strong>+{coins}</strong><span>{hi ? 'कॉइन्स' : 'coins'}</span></>}
          </div>
          <canvas ref={canvas} width={520} height={320} aria-hidden="true"
            className={`${styles.foil} ${revealed && coins !== null ? styles.gone : ''}`}
            onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); void claim(); scratch(event); }}
            onPointerMove={event => { if (last.current) scratch(event); }}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke} />
        </div>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {revealed && coins !== null ? (
          <button type="button" className={styles.action} onClick={onClose}>{hi ? 'बढ़िया!' : 'Great!'}</button>
        ) : (
          // Keyboard and screen reader users can open the card without dragging.
          <button type="button" className={styles.link} onClick={async () => { if (coins !== null || await claim()) setRevealed(true); }}>
            {hi ? 'बिना स्क्रैच किए देखें' : 'Reveal without scratching'}
          </button>
        )}
      </div>
    </div>
  );
}
