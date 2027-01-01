'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Droplets, HeartPulse, Plus } from 'lucide-react';
import type { HealthCategory } from '@/app/dashboard/dashboardHealth';
import styles from './LivingGarden.module.css';

export type GardenPlant = {
  id: number;
  name: string;
  species: string;
  image: string;
  mood: HealthCategory;
  moodLabel: string;
  message: string;
  canWater: boolean;
  needsAttention: boolean;
};

type Props = {
  plants: GardenPlant[];
  loading: boolean;
  unavailable: boolean;
  hi: boolean;
  /** Resolves true only when the watering was saved. */
  onWater: (id: number) => Promise<boolean>;
  onScan: () => void;
};

type Period = 'morning' | 'day' | 'evening' | 'night';

function periodFor(hour: number): Period {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

const GREETING: Record<Period, [string, string]> = {
  morning: ['Morning light in your garden', 'आपके बगीचे में सुबह की रोशनी'],
  day: ['Your garden under the sun', 'धूप में आपका बगीचा'],
  evening: ['Evening settles over your garden', 'बगीचे में शाम ढल रही है'],
  night: ['Your garden is resting', 'आपका बगीचा आराम कर रहा है'],
};

/** One of three leaf shapes, so neighbouring pots do not look identical. */
function Foliage({ shape }: { shape: number }) {
  if (shape === 1) {
    return (
      <g>
        <path className={styles.leaf} d="M50 88 C38 60 30 40 34 14 C46 32 52 58 50 88Z" />
        <path className={styles.leafDark} d="M50 88 C50 56 56 30 68 8 C72 36 64 66 50 88Z" />
        <path className={styles.leaf} d="M50 88 C62 68 74 56 86 40 C84 62 70 82 50 88Z" />
        <path className={styles.leafDark} d="M50 88 C36 76 22 66 14 48 C32 56 46 70 50 88Z" />
      </g>
    );
  }
  if (shape === 2) {
    return (
      <g>
        <path className={styles.stem} d="M50 88 L50 30 M50 62 L32 46 M50 54 L70 36" />
        <circle className={styles.leaf} cx="50" cy="26" r="15" />
        <circle className={styles.leafDark} cx="30" cy="44" r="12" />
        <circle className={styles.leaf} cx="71" cy="34" r="13" />
        <circle className={styles.leafDark} cx="60" cy="60" r="9" />
        <circle className={styles.leaf} cx="40" cy="70" r="8" />
      </g>
    );
  }
  return (
    <g>
      <path className={styles.stem} d="M50 88 C50 70 50 55 50 34" />
      <path className={styles.leafDark} d="M50 66 C30 68 16 56 14 38 C34 36 48 46 50 66Z" />
      <path className={styles.leaf} d="M50 56 C68 58 84 46 86 26 C66 26 52 36 50 56Z" />
      <path className={styles.leaf} d="M50 40 C38 34 34 20 40 6 C52 14 58 26 50 40Z" />
    </g>
  );
}

function PlantArt({ plant }: { plant: GardenPlant }) {
  return (
    <svg className={styles.art} viewBox="0 0 100 140" aria-hidden="true">
      <g className={styles.foliage}>
        <Foliage shape={Math.abs(plant.id) % 3} />
        {plant.mood === 'clear' && (
          <g className={styles.bloom}>
            <circle cx="50" cy="24" r="6" />
            <circle cx="50" cy="24" r="2.4" className={styles.bloomCentre} />
          </g>
        )}
      </g>
      <path className={styles.potRim} d="M22 86 h56 a4 4 0 0 1 4 4 v6 a3 3 0 0 1 -3 3 H21 a3 3 0 0 1 -3 -3 v-6 a4 4 0 0 1 4 -4Z" />
      <path className={styles.pot} d="M24 99 h52 l-6 33 a5 5 0 0 1 -5 4 H35 a5 5 0 0 1 -5 -4Z" />
      <g className={styles.face}>
        {plant.mood === 'unknown' ? (
          <path d="M37 113 h8 M55 113 h8" />
        ) : (
          <>
            <circle cx="41" cy="112" r="2.4" />
            <circle cx="59" cy="112" r="2.4" />
          </>
        )}
        <path
          className={styles.mouth}
          d={plant.mood === 'clear' ? 'M43 119 q7 7 14 0' : plant.mood === 'unknown' ? 'M46 121 h8' : 'M43 123 q7 -6 14 0'}
        />
      </g>
    </svg>
  );
}

export default function LivingGarden({ plants, loading, unavailable, hi, onWater, onScan }: Props) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [wateringId, setWateringId] = useState<number | null>(null);
  const [reply, setReply] = useState<{ id: number; saved: boolean } | null>(null);
  const [period, setPeriod] = useState<Period>(() => periodFor(new Date().getHours()));
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    const tick = window.setInterval(() => setPeriod(periodFor(new Date().getHours())), 60000);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(timer.current);
    };
  }, []);

  const copy = (english: string, hindi: string) => (hi ? hindi : english);
  const selected =
    plants.find((plant) => plant.id === selectedId) ||
    plants.find((plant) => plant.mood === 'attention') ||
    plants.find((plant) => plant.mood === 'care') ||
    plants[0] ||
    null;
  const waiting = plants.filter((plant) => plant.mood === 'care' || plant.mood === 'attention').length;

  const water = async (id: number) => {
    // Stay on this plant once it no longer counts as waiting.
    setSelectedId(id);
    setWateringId(id);
    setReply(null);
    const started = Date.now();
    setReply({ id, saved: await onWater(id) });
    // Let the drops finish falling even when the server answers at once.
    timer.current = window.setTimeout(() => setWateringId(null), Math.max(0, 1600 - (Date.now() - started)));
  };

  return (
    <section className={styles.garden} data-period={period} aria-labelledby="living-garden-title">
      <div className={styles.sky}>
        <span className={styles.orb} aria-hidden="true" />
        <span className={styles.cloudOne} aria-hidden="true" />
        <span className={styles.cloudTwo} aria-hidden="true" />
        {period === 'night' && <span className={styles.stars} aria-hidden="true" />}
        <div className={styles.heading}>
          <h2 id="living-garden-title">{GREETING[period][hi ? 1 : 0]}</h2>
          <p>
            {loading
              ? copy('Waking your plants…', 'पौधे जाग रहे हैं…')
              : unavailable
                ? copy('Your plants could not be loaded.', 'पौधे लोड नहीं हो सके।')
                : !plants.length
                  ? copy('One empty pot. Who will live in it?', 'एक खाली गमला। इसमें कौन रहेगा?')
                  : waiting
                    ? copy(`${waiting} ${waiting === 1 ? 'plant is' : 'plants are'} waiting for you. Tap one.`, `${waiting} पौधे आपका इंतज़ार कर रहे हैं। किसी को छुएँ।`)
                    : copy('Tap a plant to say hello.', 'नमस्ते कहने के लिए पौधे को छुएँ।')}
          </p>
        </div>

        <div className={styles.shelf}>
          {plants.map((plant) => (
            <button
              key={plant.id}
              type="button"
              className={styles.spot}
              data-mood={plant.mood}
              data-watering={wateringId === plant.id}
              aria-pressed={selected?.id === plant.id}
              aria-label={`${plant.name}: ${plant.moodLabel}`}
              onClick={() => setSelectedId(plant.id)}
            >
              {(plant.mood === 'care' || plant.mood === 'attention') && (
                <span className={styles.bubble} aria-hidden="true">
                  {plant.needsAttention ? <HeartPulse size={15} /> : <Droplets size={15} />}
                </span>
              )}
              {wateringId === plant.id && (
                <span className={styles.drops} aria-hidden="true">
                  <i /><i /><i /><i /><i />
                </span>
              )}
              <PlantArt plant={plant} />
              <span className={styles.nameTag}>{plant.name}</span>
            </button>
          ))}
          {!loading && !unavailable && (
            <button type="button" className={`${styles.spot} ${styles.empty}`} onClick={onScan}>
              <svg className={styles.art} viewBox="0 0 100 140" aria-hidden="true">
                <text x="50" y="68" className={styles.mystery}>?</text>
                <path className={styles.ghostPot} d="M20 88 h60 v11 h-4 l-6 33 a5 5 0 0 1 -5 4 H35 a5 5 0 0 1 -5 -4 l-6 -33 h-4Z" />
              </svg>
              <span className={styles.nameTag}>
                <Plus size={13} /> {plants.length ? copy('New friend', 'नया साथी') : copy('Scan a plant', 'पौधा स्कैन करें')}
              </span>
            </button>
          )}
        </div>
      </div>

      {selected && (
        <div className={styles.speech} key={selected.id} data-mood={selected.mood}>
          {selected.image ? <img src={selected.image} alt="" /> : null}
          <div className={styles.speechText} role="status">
            <strong>{selected.name}</strong>
            <span>{selected.species}</span>
            <p>
              {reply?.id !== selected.id
                ? selected.message
                : reply.saved
                  ? copy('Ahh, thank you!', 'आह, धन्यवाद!')
                  : copy('That was not saved. Please try again.', 'यह सेव नहीं हुआ। फिर से कोशिश करें।')}
            </p>
          </div>
          <div className={styles.speechActions}>
            {selected.canWater && (
              <button type="button" className={styles.primary} disabled={wateringId !== null} onClick={() => water(selected.id)}>
                <Droplets size={16} /> {copy('I watered it', 'पानी दे दिया')}
              </button>
            )}
            <Link className={styles.secondary} href={`/plant?id=${selected.id}${selected.needsAttention ? '&tab=scan' : ''}`}>
              {selected.needsAttention ? copy('Check health', 'सेहत जाँचें') : copy('Visit', 'देखें')} <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
