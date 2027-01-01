const COLORS = ['#ed876f', '#e7ad38', '#aa98cd', '#df94a4', '#8db9aa', '#f6c450', '#d47756'];

export default function Bloom({ seed = 0, size = 29 }: { seed?: number; size?: number }) {
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <g fill={COLORS[Math.abs(seed) % 7]}>{Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx="24" cy="13" rx="6.4" ry="11" transform={`rotate(${i * 45} 24 24)`} />)}</g>
      <circle cx="24" cy="24" r="7" fill="#ffdf84" /><circle cx="24" cy="24" r="4" fill="#96532c" />
    </svg>
  );
}
