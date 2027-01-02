/** The margin of today's page. One stretch of the vine comes into leaf with each job that is finished. */
const SPOTS = 12;
const STEM = 'M30 398C10 350 50 310 30 262S10 180 30 134 48 50 30 4';
export default function Vine({ done, total }: { done: number; total: number }) {
  const open = total ? Math.round((done / total) * SPOTS) : 0;
  return <svg className="vine" viewBox="0 0 60 400" preserveAspectRatio="none" aria-hidden="true"><path d={STEM} fill="none" stroke="#5f8f3e" strokeWidth="2.5" />
    {Array.from({ length: SPOTS }, (_, i) => {
      const y = 378 - i * 32, right = i % 2 === 1, d = right ? 1 : -1, x = Math.round(30 + Math.sin(y / 21) * 3);
      const style = { transformOrigin: `${x}px ${y}px`, transitionDelay: `${(i % 4) * 90}ms` };
      return <g key={i} className={`sprig${i < open ? ' on' : ''}`} style={style}>{i % 4 === 3
        ? <g transform={`translate(${x + d * 9} ${y - 8})`}>{[0, 72, 144, 216, 288].map(a => <ellipse key={a} cy="-8" rx="4.6" ry="8" fill="#d9626f" transform={`rotate(${a})`} />)}<circle r="3.6" fill="#e9a22c" /></g>
        : <path d={`M${x} ${y}C${x + d * 6} ${y - 20} ${x + d * 24} ${y - 20} ${x + d * 27} ${y - 15}C${x + d * 22} ${y} ${x + d * 10} ${y + 4} ${x} ${y}Z`} fill={i % 3 ? '#5f8f3e' : '#1c6259'} />}</g>;
    })}</svg>;
}
