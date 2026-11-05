// 最終順位の範囲（spec 5.7 computeRankRange）。勝ち点だけで数えた、到達できる最高・最低の順位
import { computeStandings } from "./standings";
import type { SeasonData } from "./types";

export type RankRange = { best: number; worst: number; estimated: boolean };

export const DEFAULT_LIMIT = 1_000_000;

type Pair = { home: number; away: number };

/** 探索の上限を超えたことを知らせる */
class LimitReached extends Error {}

export function computeRankRange(data: SeasonData, clubId: string, limit = DEFAULT_LIMIT): RankRange {
  const standings = computeStandings(data, Number.POSITIVE_INFINITY);
  const own = standings.find((r) => r.clubId === clubId);
  if (!own) throw new Error(`unknown club: ${clubId}`);

  const index = new Map(data.clubs.map((c, i) => [c.clubId, i]));
  const remaining = data.matches.filter(
    (m) => m.status !== "finished" && index.has(m.homeClubId) && index.has(m.awayClubId),
  );
  // シーズンの全試合が終わっていれば、得失点差まで含めた順位そのもの
  if (remaining.length === 0) return { best: own.rank, worst: own.rank, estimated: false };

  const me = index.get(clubId)!;
  const base = new Array<number>(data.clubs.length).fill(0);
  for (const row of standings) base[index.get(row.clubId)!] = row.points;

  const mine: number[] = [];
  const others: Pair[] = [];
  for (const m of remaining) {
    const pair = { home: index.get(m.homeClubId)!, away: index.get(m.awayClubId)! };
    if (pair.home === me) mine.push(pair.away);
    else if (pair.away === me) mine.push(pair.home);
    else others.push(pair);
  }

  const best = searchBest(base, me, mine, others, limit);
  const worst = searchWorst(base, me, mine, others, limit);
  // 最高のシナリオでも、同じ勝ち点を上とみなせば最高以上の順位になるので、最低は最高を下回らない
  return {
    best: best.count + 1,
    worst: Math.max(worst.count, best.count) + 1,
    estimated: best.estimated || worst.estimated,
  };
}

/** 各クラブの、まだ結果を決めていない試合の数 */
function remainingCounts(clubCount: number, pairs: Pair[]): number[] {
  const left = new Array<number>(clubCount).fill(0);
  for (const p of pairs) {
    left[p.home] += 1;
    left[p.away] += 1;
  }
  return left;
}

/** 試合の結果（ホームの勝ち・引き分け・アウェイの勝ち）を pts に足す / 戻す */
const OUTCOMES: [number, number][] = [
  [3, 0],
  [1, 1],
  [0, 3],
];

/**
 * 最高：自クラブは残りを全勝（勝ち点 M）。ほかの試合の結果を選んで、M より多いクラブの数を最小にする。
 * M を超えたクラブは勝たせても困らない（相手は 0 点で済む）ので、そのクラブの試合は分岐させない
 */
function searchBest(base: number[], me: number, mine: number[], others: Pair[], limit: number) {
  const pts = [...base];
  pts[me] += 3 * mine.length;
  const cap = pts[me];
  const over = (c: number) => c !== me && pts[c] > cap;
  let count = pts.filter((_, c) => over(c)).length;
  const left = remainingCounts(pts.length, others);
  /** 残りを全勝しても M を超えないクラブ。勝たせても困らず、相手は 0 点で済む */
  const safe = (c: number) => pts[c] + 3 * left[c] <= cap;

  // 下限：今超えているクラブ数（勝ち点は増えるだけなので、この先減らない）
  const rootBound = count;

  const apply = (p: Pair, [h, a]: [number, number], sign: 1 | -1) => {
    left[p.home] -= sign;
    left[p.away] -= sign;
    for (const [c, add] of [
      [p.home, h],
      [p.away, a],
    ] as const) {
      const before = over(c);
      pts[c] += sign * add;
      const after = over(c);
      if (before !== after) count += after ? 1 : -1;
    }
  };

  /** 分岐させるときの試し順：超えるクラブが増えない結果 → 余裕の大きいクラブに勝ちを渡す結果 */
  const options = (p: Pair): [number, number][] => {
    if (over(p.home) || safe(p.home)) return [OUTCOMES[0]];
    if (over(p.away) || safe(p.away)) return [OUTCOMES[2]];
    const slack = (c: number) => cap - pts[c];
    const added = ([h, a]: [number, number]) => Number(h > slack(p.home)) + Number(a > slack(p.away));
    return [...OUTCOMES].sort((x, y) => added(x) - added(y) || (slack(p.away) - slack(p.home)) * (x[0] - y[0]));
  };

  return search(others, pts, apply, options, () => count, rootBound, (bound, best) => bound >= best, "min", limit);
}

/**
 * 最低：自クラブは残りを全敗（勝ち点 m＝今の勝ち点）。ほかの試合の結果を選んで、m 以上のクラブの数を最大にする。
 * m に届いたクラブの試合は相手を勝たせる（届いたクラブは困らず、相手には得しかない）
 */
function searchWorst(base: number[], me: number, mine: number[], others: Pair[], limit: number) {
  const pts = [...base];
  for (const c of mine) pts[c] += 3;
  const floor = pts[me];
  const reached = (c: number) => c !== me && pts[c] >= floor;
  let count = pts.filter((_, c) => reached(c)).length;

  // 各クラブの、まだ結果を決めていない試合の数（上限の見積もり用）
  const left = remainingCounts(pts.length, others);
  /** 残りを全勝しても m に届かないクラブ。相手を勝たせても困らない */
  const hopeless = (c: number) => pts[c] + 3 * left[c] < floor;
  /** 上限：届いたクラブ ＋ 残りを全勝すれば届くクラブ */
  const upperBound = () => {
    let bound = count;
    for (let c = 0; c < pts.length; c++) if (c !== me && !reached(c) && pts[c] + 3 * left[c] >= floor) bound += 1;
    return bound;
  };

  const apply = (p: Pair, [h, a]: [number, number], sign: 1 | -1) => {
    left[p.home] -= sign;
    left[p.away] -= sign;
    for (const [c, add] of [
      [p.home, h],
      [p.away, a],
    ] as const) {
      const before = reached(c);
      pts[c] += sign * add;
      const after = reached(c);
      if (before !== after) count += after ? 1 : -1;
    }
  };

  /** 試し順：届くクラブが増える結果 → 届くまでの差が小さいクラブに勝ちを渡す結果 */
  const options = (p: Pair): [number, number][] => {
    if (reached(p.home) || hopeless(p.home)) return [OUTCOMES[2]];
    if (reached(p.away) || hopeless(p.away)) return [OUTCOMES[0]];
    const need = (c: number) => floor - pts[c];
    const gained = ([h, a]: [number, number]) => Number(h >= need(p.home)) + Number(a >= need(p.away));
    return [...OUTCOMES].sort((x, y) => gained(y) - gained(x) || (need(p.home) - need(p.away)) * (x[0] - y[0]));
  };

  return search(others, pts, apply, options, upperBound, upperBound(), (bound, best) => bound <= best, "max", limit);
}

/**
 * 試合を 1 つずつ決める深さ優先の探索。結果を 1 つ決めるたびを 1 手と数え、limit を超えたら打ち切って
 * そこまでの最良（実際にありうる結果の組み合わせから求めた値）を返す（spec 5.7-2-5）
 */
function search(
  pairs: Pair[],
  pts: readonly number[],
  apply: (p: Pair, outcome: [number, number], sign: 1 | -1) => void,
  options: (p: Pair) => [number, number][],
  bound: () => number,
  rootBound: number,
  prune: (bound: number, best: number) => boolean,
  goal: "min" | "max",
  limit: number,
): { count: number; estimated: boolean } {
  // 打ち切っても値を返せるよう、先に 1 通り（各試合で最初の試し順）を決めて最良の初期値にする
  const path: [number, number][] = [];
  for (const p of pairs) {
    const o = options(p)[0];
    apply(p, o, 1);
    path.push(o);
  }
  let best = bound();
  for (let i = pairs.length - 1; i >= 0; i--) apply(pairs[i], path[i], -1);
  // 根の見積もりに届いていれば、それ以上は良くならない
  if (best === rootBound) return { count: best, estimated: false };

  let steps = 0;
  // 同じ試合位置・同じ勝ち点の局面は、その先の答えも同じなので二度調べない。
  // best は良くなる一方なので、前に調べ終えた（または枝刈りした）局面を飛ばしても答えは変わらない
  const seen = new Set<string>();
  const visit = (i: number) => {
    const key = `${i}:${pts.join(",")}`;
    if (seen.has(key)) return;
    if (seen.size < limit) seen.add(key);
    if (i === pairs.length) {
      const value = bound();
      if (goal === "min" ? value < best : value > best) best = value;
      return;
    }
    if (prune(bound(), best)) return;
    for (const o of options(pairs[i])) {
      steps += 1;
      if (steps > limit) throw new LimitReached();
      apply(pairs[i], o, 1);
      try {
        visit(i + 1);
      } finally {
        apply(pairs[i], o, -1);
      }
      if (best === rootBound) return;
    }
  };

  try {
    visit(0);
    return { count: best, estimated: false };
  } catch (error) {
    if (error instanceof LimitReached) return { count: best, estimated: true };
    throw error;
  }
}
