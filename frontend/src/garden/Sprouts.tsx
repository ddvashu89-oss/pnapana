/* The six little pots of the night garden. */
const POTS = [['#ed9b66', '#ca6648'], ['#ffda90', '#f0a150'], ['#ffc7a9', '#d88579'], ['#b6e1eb', '#73acbe'], ['#f7b783', '#c5634b'], ['#fed995', '#d3a16c']];
const GREENS = ['#67ad73', '#a6cf6b', '#428c63', '#86c977'];
const Leaf = ({ v: [x, y, r, w, h, c] }: { v: number[] }) => <g transform={`translate(${x},${y}) rotate(${r})`}><path d={`M0 0 Q${-w} ${-h * 0.45} 0 ${-h} Q${w} ${-h * 0.45} 0 0`} fill={GREENS[c % 4]} /><path d={`M0 0L0 ${-h + 3} Q${w} ${-h * 0.45} 0 0`} fill="#0f6042" opacity=".27" /></g>;
const Stem = ({ v: [x, y, X, Y] }: { v: number[] }) => <path d={`M${x} ${y}Q${x} ${Y} ${X} ${Y}`} fill="none" stroke="#519568" strokeWidth="3" />;
const Flower = ({ x, y, c }: { x: number; y: number; c: string }) => <g transform={`translate(${x},${y})`}>{[0, 72, 144, 216, 288].map(a => <ellipse key={a} cy="-7" rx="5.3" ry="7" transform={`rotate(${a})`} fill={c} />)}<circle r="5" fill="#ffd17a" /></g>;
type Shape = { stems: number[][]; leaves: number[][]; flowers?: [number, number, string][] };
const SHAPES: Shape[] = [
  { stems: [[48, 102, 54, 35], [42, 103, 24, 54]], leaves: [[46, 81, 53, 29, 52, 0], [48, 62, -43, 29, 52, 1], [45, 94, -61, 28, 41, 2], [50, 48, 29, 28, 43, 0]] },
  { stems: [[45, 104, 45, 29], [50, 104, 68, 51]], leaves: [[45, 73, -48, 25, 42, 0], [51, 93, 58, 21, 39, 3], [42, 87, -75, 16, 33, 2]], flowers: [[45, 30, '#f3948d'], [68, 53, '#fff1cd']] },
  { stems: [], leaves: [[55, 101, 23, 20, 88, 1], [45, 102, -23, 21, 76, 0], [50, 105, 0, 24, 103, 2], [54, 100, 42, 17, 57, 0], [42, 103, -38, 14, 56, 3], [50, 100, 9, 15, 73, 1]] },
  { stems: [[49, 107, 51, 32]], leaves: [[49, 60, -45, 30, 52, 0], [50, 53, 34, 29, 57, 1], [50, 83, 57, 30, 53, 0], [48, 92, -58, 32, 50, 3]] },
  { stems: [[48, 107, 48, 32], [48, 107, 22, 48]], leaves: [[46, 78, -40, 24, 39, 2], [48, 93, 54, 22, 46, 0], [48, 60, 47, 21, 43, 3]], flowers: [[48, 31, '#fff3cb'], [20, 48, '#ffaf97']] },
  { stems: [], leaves: Array.from({ length: 9 }, (_, i) => [49, 102, (i - 4) * 15, 13 + (i % 2) * 4, 52 + (i % 3) * 8, i]) },
];
/** `bare` leaves the pot empty, or with a first seedling in it. */
export default function Sprouts({ i, bare }: { i: number; bare?: 'empty' | 'seedling' }) {
  const [pot, shade] = POTS[i], s = bare ? { stems: [], leaves: [] } as Shape : SHAPES[i];
  return <svg viewBox="0 0 100 157" aria-hidden="true"><ellipse cx="50" cy="148" rx="38" ry="6" fill="#2b1721" opacity=".23" />
    {s.stems.map((v, n) => <Stem key={n} v={v} />)}{s.leaves.map((v, n) => <Leaf key={n} v={v} />)}{s.flowers?.map(([x, y, c]) => <Flower key={x} x={x} y={y} c={c} />)}
    {bare === 'seedling' && <g className="seedling"><Stem v={[50, 100, 50, 72]} /><Leaf v={[50, 76, -52, 15, 30, 1]} /><Leaf v={[50, 74, 50, 15, 32, 0]} /></g>}
    <path d="M19 100h62l-7 42q-1 7-9 7H35q-8 0-9-7Z" fill={pot} /><path d="M72 104l-6 35q-1 6-9 10h10q6 0 8-10l6-35" fill={shade} opacity=".7" /><rect x="14" y="96" width="72" height="13" rx="5" fill={shade} /><path d="M19 98h56" stroke={pot} strokeWidth="2" opacity=".45" />
    <g fill="none" stroke="#61362e" strokeWidth="2.8" strokeLinecap="round"><path className="shut" d="M34 121q4 6 8 0m16 0q4 6 8 0" /><path className="awake" d="M34 122q4-7 8 0m16 0q4-7 8 0" /><path d="M46 128q4 5 8 0" /></g>
    <g fill="#df7657" opacity=".55"><ellipse cx="34" cy="129" rx="4.2" ry="2.7" /><ellipse cx="66" cy="129" rx="4.2" ry="2.7" /></g></svg>;
}
