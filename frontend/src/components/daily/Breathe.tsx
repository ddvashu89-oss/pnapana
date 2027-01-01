'use client';
import { useEffect, useRef, useState } from 'react';
import styles from './daily.module.css';

export default function Breathe({ hi, onDone }: { hi: boolean; onDone: (seconds: number) => void }) {
  const tr = (en: string, hindi: string) => (hi ? hindi : en);
  const [duration, setDuration] = useState(60);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const passed = (now - last) / 1000;
      last = now;
      setElapsed(value => value + passed);
    }, 90);
    return () => window.clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (running && elapsed >= duration) { setRunning(false); done.current(duration); }
  }, [elapsed, duration, running]);

  const phase = elapsed % 10;
  const scale = elapsed ? 0.68 + 0.32 * (phase < 4 ? phase / 4 : (10 - phase) / 6) : 0.68;
  const cue = running ? (phase < 4 ? tr('Breathe in', 'साँस लें') : tr('Breathe out', 'साँस छोड़ें')) : elapsed ? tr('Paused', 'रुके हैं') : tr('Ready?', 'तैयार?');

  return (
    <div className={styles.breathing}>
      <div className={styles.durations}>
        {[30, 60, 120].map(t => <button key={t} type="button" aria-pressed={t === duration} onClick={() => { setDuration(t); setElapsed(0); setRunning(false); }}>{t} {tr('sec', 'सेकंड')}</button>)}
      </div>
      <div className={styles.ball}><div className={styles.orb} style={{ transform: `scale(${scale})` }} /><strong>{cue}</strong></div>
      <div>{Math.max(0, Math.ceil(duration - elapsed))}s</div>
      <p className={styles.minor}>{tr('Follow at your own pace. Breathe normally whenever you like.', 'अपनी सहज गति से साँस लें। जब चाहें रुकें।')}</p>
      <button type="button" className={styles.primary} onClick={() => setRunning(v => !v)}>{running ? tr('Pause', 'रोकें') : elapsed ? tr('Resume', 'जारी रखें') : tr('Begin', 'शुरू करें')}</button>
    </div>
  );
}
