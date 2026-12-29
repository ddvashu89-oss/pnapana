'use client';
import styles from './Loader.module.css';

type LoaderProps = {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  fullScreen?: boolean;
};

const DIMENSIONS: Record<NonNullable<LoaderProps['size']>, number> = {
  sm: 32,
  md: 84,
  lg: 120,
};

// One loop tells Pnapana's story: a drop waters the pot, the stem climbs,
// leaves unfurl and a flower opens while the sun circles overhead.
export default function Loader({ size = 'md', label, fullScreen = false }: LoaderProps) {
  const dimension = DIMENSIONS[size];

  const content = (
    <div className={styles.wrap} role="status">
      <svg className={styles.scene} width={dimension} height={dimension} viewBox="0 0 80 80" aria-hidden="true" focusable="false">
        <circle className={styles.sky} cx="40" cy="40" r="37" />
        <g className={styles.sun}>
          <circle cx="40" cy="3.5" r="3.5" fill="#e3a83b" />
        </g>
        <path className={styles.stem} d="M40 51 C40 43 37 38 40 25" pathLength="1" />
        <path className={`${styles.leaf} ${styles.leafLeft}`} d="M39.3 42 C30 44 23 39 21 31 C31 29 39 34 39.3 42 Z" />
        <path className={`${styles.leaf} ${styles.leafRight}`} d="M39.3 35 C49 37 57 32 59 23 C48 22 40 27 39.3 35 Z" />
        <g className={styles.flower}>
          {[0, 72, 144, 216, 288].map(angle => (
            <ellipse key={angle} cx="40" cy="19.5" rx="3.4" ry="5.2" fill="#f08aa4" transform={`rotate(${angle} 40 24)`} />
          ))}
          <circle cx="40" cy="24" r="3.2" fill="#f6c453" />
        </g>
        <path className={styles.drop} d="M40 9 C43 14 45 16.5 45 19 A5 5 0 0 1 35 19 C35 16.5 37 14 40 9 Z" />
        <path d="M27 55 H53 L49.5 70 Q49 72 47 72 H33 Q31 72 30.5 70 Z" fill="#c4764f" />
        <rect x="24" y="50" width="32" height="6.5" rx="2.5" fill="#d98a61" />
        <ellipse className={styles.ripple} cx="40" cy="51" rx="11" ry="2.6" />
      </svg>
      {label && <p className={styles.label}>{label}</p>}
    </div>
  );

  if (fullScreen) {
    return <div className={styles.fullScreen}>{content}</div>;
  }

  return content;
}
