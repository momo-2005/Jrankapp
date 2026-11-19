// リーグ平均（spec 5.10 / 4 章 画面 3「リーグ平均との比較」）
import { clubMatchRows, clubRecords, clubSummary, type ClubMatchRow } from "./clubDetail";
import { opponentSplit } from "./opponentSplit";
import { computeSituationalRecord } from "./situational";
import { computeStandings, lastPlayedRound } from "./standings";
import type { SeasonData } from "./types";

type Tally = { played: number; points: number };

export type LeagueAverages = {
  /** 要約の勝ち点：全クラブの勝ち点の合計 ÷ 試合数の合計 */
  pointsPerGame: number | null;
  /** 要約の得失点差：消化済みの試合があるクラブの単純平均 */
  goalDiff: number | null;
  /** 要約の直近 5 試合の勝ち点の合計：同上 */
  recentPoints: number | null;
  records: {
    winStreak: number | null;
    lossStreak: number | null;
    unbeatenStreak: number | null;
    winlessStreak: number | null;
    cleanSheets: number | null;
    scoreless: number | null;
  };
  /** 上位・下位との相性：1 試合平均勝ち点 */
  split: { upper: number | null; lower: number | null };
  /** 条件別の成績：1 試合平均勝ち点 */
  situational: {
    rest: { short: number | null; mid: number | null; long: number | null };
    day: { weekday: number | null; weekend: number | null };
    time: { day: number | null; night: number | null };
  };
};

export type LeagueComparison = "better" | "worse" | "even";

const ratio = (t: Tally) => (t.played === 0 ? null : t.points / t.played);
const mean = (values: number[]) => (values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length);
const resultPoints = (row: ClubMatchRow) => (row.result === "win" ? 3 : row.result === "draw" ? 1 : 0);

/** 同じシーズンのデータなら結果も同じなので、画面 3 を全クラブ分作るときに計算し直さないよう覚えておく */
const cache = new WeakMap<SeasonData, LeagueAverages>();

export function computeLeagueAverages(data: SeasonData): LeagueAverages {
  const hit = cache.get(data);
  if (hit) return hit;
  const result = computeUncached(data);
  cache.set(data, result);
  return result;
}

function computeUncached(data: SeasonData): LeagueAverages {
  const standings = computeStandings(data, lastPlayedRound(data));
  const all: Tally = { played: 0, points: 0 };
  const goalDiffs: number[] = [];
  const recent: number[] = [];
  const rec = {
    winStreak: [] as number[],
    lossStreak: [] as number[],
    unbeatenStreak: [] as number[],
    winlessStreak: [] as number[],
    cleanSheets: [] as number[],
    scoreless: [] as number[],
  };
  const t = () => ({ played: 0, points: 0 });
  const split = { upper: t(), lower: t() };
  const sit = {
    rest: { short: t(), mid: t(), long: t() },
    day: { weekday: t(), weekend: t() },
    time: { day: t(), night: t() },
  };
  const add = (to: Tally, from: Tally) => {
    to.played += from.played;
    to.points += from.points;
  };

  for (const row of standings) {
    add(all, row);
    if (row.played === 0) continue;
    goalDiffs.push(row.goalDiff);
    const rows = clubMatchRows(data, row.clubId);
    recent.push(clubSummary(data, row.clubId, rows).recentMatches.reduce((sum, r) => sum + resultPoints(r), 0));
    const r = clubRecords(rows);
    rec.winStreak.push(r.winStreak.length);
    rec.lossStreak.push(r.lossStreak.length);
    rec.unbeatenStreak.push(r.unbeatenStreak.length);
    rec.winlessStreak.push(r.winlessStreak.length);
    rec.cleanSheets.push(r.cleanSheets);
    rec.scoreless.push(r.scoreless);

    const s = opponentSplit(data, row.clubId);
    if (s) {
      add(split.upper, s.upper);
      add(split.lower, s.lower);
    }
    const c = computeSituationalRecord(data, row.clubId);
    if (c) {
      add(sit.rest.short, c.rest.short);
      add(sit.rest.mid, c.rest.mid);
      add(sit.rest.long, c.rest.long);
      add(sit.day.weekday, c.day.weekday);
      add(sit.day.weekend, c.day.weekend);
      add(sit.time.day, c.time.day);
      add(sit.time.night, c.time.night);
    }
  }

  return {
    pointsPerGame: ratio(all),
    goalDiff: mean(goalDiffs),
    recentPoints: mean(recent),
    records: {
      winStreak: mean(rec.winStreak),
      lossStreak: mean(rec.lossStreak),
      unbeatenStreak: mean(rec.unbeatenStreak),
      winlessStreak: mean(rec.winlessStreak),
      cleanSheets: mean(rec.cleanSheets),
      scoreless: mean(rec.scoreless),
    },
    split: { upper: ratio(split.upper), lower: ratio(split.lower) },
    situational: {
      rest: { short: ratio(sit.rest.short), mid: ratio(sit.rest.mid), long: ratio(sit.rest.long) },
      day: { weekday: ratio(sit.day.weekday), weekend: ratio(sit.day.weekend) },
      time: { day: ratio(sit.time.day), night: ratio(sit.time.night) },
    },
  };
}

/** 小数 digits 桁に四捨五入した値（画面に出す桁） */
export const roundTo = (value: number, digits: number) => {
  const f = 10 ** digits;
  return Math.round(value * f) / f;
};

/** 画面に出す桁に四捨五入してから比べる（spec 5.10-4）。どちらかが null なら null */
export function compareToLeague(
  value: number | null,
  average: number | null,
  digits: number,
  higherIsBetter: boolean,
): LeagueComparison | null {
  if (value === null || average === null) return null;
  const v = roundTo(value, digits);
  const a = roundTo(average, digits);
  if (v === a) return "even";
  return v > a === higherIsBetter ? "better" : "worse";
}
