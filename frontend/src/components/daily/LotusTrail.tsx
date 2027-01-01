'use client';
import { useRef, useState } from 'react';
import { Lightbulb, RotateCcw, Undo2 } from 'lucide-react';
import { near, puzzle, solve, validPath } from '@/lib/trail';
import { dayNumber } from '@/lib/daily';
import styles from './daily.module.css';

export default function LotusTrail({ date, saved, hi, help = false, onPath, onSolved }: { help?: boolean; date: string; saved?: number[]; hi: boolean; onPath: (path: number[]) => void; onSolved: (path: number[]) => void }) {
  const tr = (en: string, hindi: string) => (hi ? hindi : en);
  const [board] = useState(() => puzzle(dayNumber(date)));
  const [path, setPath] = useState<number[]>(() => (validPath(board, saved) ? [...saved!] : [board.start]));
  const [advice, setAdvice] = useState('');
  const [hint, setHint] = useState(-1);
  const [rules, setRules] = useState(help);
  const drag = useRef({ on: false, previous: -1 });

  const apply = (next: number[]) => {
    setPath(next); setAdvice(''); setHint(-1);
    if (next.length === board.length) onSolved(next); else onPath(next);
  };
  const move = (i: number) => {
    const tip = path[path.length - 1];
    if (i === tip || path.length === board.length) return;
    if (path.includes(i)) return apply(path.slice(0, path.indexOf(i) + 1));
    if (!near[tip].includes(i)) return setAdvice(tr('Pick a neighbouring pad. No diagonal moves.', 'पास वाला पत्ता चुनें। तिरछा नहीं चल सकते।'));
    if (i === board.end && path.length < board.length - 1) return setAdvice(tr('Leave the lotus for your last step.', 'कमल पर सबसे आखिर में जाएँ।'));
    apply([...path, i]);
  };
  const touch = (x: number, y: number) => {
    const pad = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>('[data-pad]');
    if (!pad || Number(pad.dataset.pad) === drag.current.previous) return;
    drag.current.previous = Number(pad.dataset.pad);
    move(drag.current.previous);
  };
  const showHint = () => {
    const partial = [...path];
    let answer = solve(board, partial);
    while (!answer && partial.length > 1) { partial.pop(); answer = solve(board, partial); }
    const back = partial.length < path.length;
    setHint(back ? partial[partial.length - 1] : answer?.[path.length] ?? -1);
    setAdvice(back ? tr('Rewind to the glowing pad to open a route.', 'चमकते पत्ते तक वापस जाएँ।') : tr('Try the highlighted pad next.', 'अब चमकता पत्ता चुनें।'));
  };

  return (
    <>
      <div className={styles.playTop}>
        <span>{path.length} / {board.length} {tr('pads', 'पत्ते')}</span>
        <button type="button" className={styles.link} aria-expanded={rules} onClick={() => setRules(v => !v)}>{tr('How to play', 'कैसे खेलें')}</button>
      </div>
      {rules && <ol className={styles.rules}>
        <li>{tr('Begin on the highlighted pad. Tap or drag to a neighbouring pad: up, down, left or right.', 'हरे पत्ते से शुरू करें। ऊपर, नीचे, दाएँ या बाएँ वाले पत्ते को छुएँ या उँगली से रास्ता बनाएँ।')}</li>
        <li>{tr('Visit every lily pad exactly once. Skip the water and save the lotus for last.', 'हर पत्ते पर एक ही बार जाएँ। पानी से बचें और अंत में कमल तक पहुँचें।')}</li>
        <li>{tr('Tap an earlier pad to rewind. A new trail appears at midnight IST.', 'पीछे जाने के लिए पुराने पत्ते पर टैप करें। रोज़ रात बारह बजे नई पहेली आती है।')}</li>
      </ol>}
      <div className={styles.board}
        onPointerDown={e => { if (e.button !== 0) return; drag.current = { on: true, previous: -1 }; touch(e.clientX, e.clientY); }}
        onPointerMove={e => { if (drag.current.on) touch(e.clientX, e.clientY); }}
        onPointerUp={() => { drag.current.on = false; }}
        onPointerCancel={() => { drag.current.on = false; }}
        onPointerLeave={() => { drag.current.on = false; }}>
        <svg className={styles.trailLine} viewBox="0 0 100 100" aria-hidden="true">
          <polyline points={path.map(i => `${(i % 5) * 20 + 10},${Math.floor(i / 5) * 20 + 10}`).join(' ')} stroke="#236247" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.6" />
        </svg>
        {near.map((_, i) => {
          if (!board.route.includes(i)) return <div key={i} className={styles.water} aria-hidden="true" />;
          const order = path.indexOf(i), end = i === board.end;
          return (
            <button key={i} type="button" data-pad={i} aria-pressed={order >= 0}
              aria-label={`${end ? tr('Lotus', 'कमल') : i === board.start ? tr('Start', 'शुरू') : tr('Lily pad', 'पत्ता')} ${Math.floor(i / 5) + 1}, ${(i % 5) + 1}`}
              className={`${styles.pad} ${order >= 0 ? styles.used : ''} ${i === path[path.length - 1] ? styles.tip : ''} ${i === hint ? styles.hint : ''} ${end ? styles.end : ''}`}
              onClick={e => { if (e.detail === 0) move(i); }}>
              <span>{end ? '✿' : order >= 0 ? order + 1 : ''}</span>
            </button>
          );
        })}
      </div>
      <p className={styles.advice} aria-live="polite">{advice || tr('Visit each pad once. Finish on the lotus.', 'हर पत्ते पर एक बार चलें। कमल पर खत्म करें।')}</p>
      <div className={styles.controls}>
        <button type="button" disabled={path.length < 2} onClick={() => apply(path.slice(0, -1))}><Undo2 size={16} aria-hidden="true" />{tr('Undo', 'पीछे')}</button>
        <button type="button" onClick={() => apply([board.start])}><RotateCcw size={16} aria-hidden="true" />{tr('Restart', 'फिर से')}</button>
        <button type="button" onClick={showHint}><Lightbulb size={16} aria-hidden="true" />{tr('Hint', 'संकेत')}</button>
      </div>
    </>
  );
}
