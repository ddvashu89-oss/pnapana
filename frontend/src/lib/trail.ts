/* Lotus Trail daily board. A seeded walk gives every arrangement a known solution. */
const side = 5, cells = side ** 2;
export const near: number[][] = Array.from({ length: cells }, (_, n) =>
  [n - side, n + side, n - 1, n + 1].filter(k => k >= 0 && k < cells &&
    (Math.abs(k - n) === side || Math.floor(k / side) === Math.floor(n / side))));

export type Board = { route: number[]; start: number; end: number; length: number };

export function puzzle(day: number): Board {
  let seed = (day + 37001) >>> 0;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const length = 18 + (day % 5 + 5) % 5;
  const route: number[] = [];
  const build = (n: number): boolean => {
    route.push(n);
    if (route.length === length) return true;
    const options = near[n].filter(x => !route.includes(x));
    while (options.length) {
      const [next] = options.splice(Math.floor(random() * options.length), 1);
      if (build(next)) return true;
    }
    route.pop();
    return false;
  };
  build(Math.floor(random() * cells));
  return { route, start: route[0], end: route[route.length - 1], length };
}

export const validPath = (board: Board, path?: number[]) =>
  Array.isArray(path) && path[0] === board.start && new Set(path).size === path.length &&
  path.every((n, i) => board.route.includes(n) && (!i || near[path[i - 1]].includes(n)) && (n !== board.end || i === board.length - 1));

export function solve(board: Board, path: number[]): number[] | null {
  const seen = new Set(path);
  const answer = [...path];
  const visit = (last: number): boolean => {
    if (answer.length === board.length) return true;
    for (const next of near[last]) {
      if (seen.has(next) || !board.route.includes(next)) continue;
      if (next === board.end && answer.length + 1 !== board.length) continue;
      seen.add(next);
      answer.push(next);
      if (visit(next)) return true;
      answer.pop();
      seen.delete(next);
    }
    return false;
  };
  return visit(path[path.length - 1]) ? answer : null;
}
