import { computeProgress, computeStandings, lastPlayedRound } from "./standings";
import type { Club, Match, SeasonData, StandingRow } from "./types";

export type MatchResult = "win" | "draw" | "loss" | "none";

export const RESULT_LABELS: Record<MatchResult, string> = {
  win: "勝",
  draw: "分",
  loss: "負",
  none: "未実施",
};

export type ClubMatchRow = {
  match: Match;
  isHome: boolean;
  opponent: Club | undefined;
  goalsFor: number | null;
  goalsAgainst: number | null;
  result: MatchResult;
  /** その節終了時点の累積勝ち点・順位。まだ消化していない節は null */
  points: number | null;
  rank: number | null;
};

/** クラブの全試合を節の順に並べ、結果と節終了時点の勝ち点・順位を付ける（spec 4 章 画面 3） */
export function clubMatchRows(data: SeasonData, clubId: string): ClubMatchRow[] {
  const progress = computeProgress(data);
  const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));

  return data.matches
    .filter((m) => m.homeClubId === clubId || m.awayClubId === clubId)
    .sort((a, b) => a.round - b.round || a.kickoff.localeCompare(b.kickoff))
    .map((match) => {
      const isHome = match.homeClubId === clubId;
      const finished = match.status === "finished";
      const goalsFor = finished ? (isHome ? match.homeScore : match.awayScore) : null;
      const goalsAgainst = finished ? (isHome ? match.awayScore : match.homeScore) : null;
      const standing = progress[match.round - 1]?.find((r) => r.clubId === clubId);
      return {
        match,
        isHome,
        opponent: clubsById.get(isHome ? match.awayClubId : match.homeClubId),
        goalsFor,
        goalsAgainst,
        result: toResult(goalsFor, goalsAgainst),
        points: standing?.points ?? null,
        rank: standing?.rank ?? null,
      };
    });
}

function toResult(goalsFor: number | null, goalsAgainst: number | null): MatchResult {
  if (goalsFor === null || goalsAgainst === null) return "none";
  if (goalsFor > goalsAgainst) return "win";
  return goalsFor === goalsAgainst ? "draw" : "loss";
}

const kickoffFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
});

/** キックオフ（UTC）を JST で表示する */
export function formatKickoff(kickoff: string): string {
  return kickoffFormat.format(new Date(kickoff));
}

const updatedAtFormat = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatUpdatedAt(updatedAt: string): string {
  return updatedAtFormat.format(new Date(updatedAt));
}

export type ClubSummary = {
  /** 消化済みの最大節の終了時点の成績。まだ 1 試合も無ければ null */
  standing: StandingRow | null;
  /** 1 節前の順位（前節比用）。第 1 節までしか無ければ undefined */
  previousRank: number | undefined;
  /** 直近 5 試合の結果（古い順。finished の試合のみ） */
  recent: Exclude<MatchResult, "none">[];
  /** recent と同じ 5 試合の行（吹き出し用） */
  recentMatches: ClubMatchRow[];
  /** updatedAt 以降にキックオフする finished 以外の最も早い試合 */
  next: ClubMatchRow | null;
};

/** クラブ詳細の要約（spec 4 章 画面 3） */
export function clubSummary(data: SeasonData, clubId: string, rows: ClubMatchRow[]): ClubSummary {
  const progress = computeProgress(data);
  const standing = progress.at(-1)?.find((r) => r.clubId === clubId) ?? null;
  const previousRank = progress.at(-2)?.find((r) => r.clubId === clubId)?.rank;

  const kickoffOf = (row: ClubMatchRow) => new Date(row.match.kickoff).getTime();
  const played = rows.filter((row) => row.match.status === "finished").sort((a, b) => kickoffOf(a) - kickoffOf(b));
  const recentMatches = played.slice(-5);
  const recent = recentMatches.map((row) => row.result as Exclude<MatchResult, "none">);

  return { standing, previousRank, recent, recentMatches, next: nextMatchRow(rows, data.updatedAt) };
}

/** updatedAt 以降にキックオフする finished 以外の最も早い試合（画面 3 の要約・画面 1 のお気に入りの次の試合） */
export function nextMatchRow(rows: ClubMatchRow[], updatedAt: string): ClubMatchRow | null {
  const kickoffOf = (row: ClubMatchRow) => new Date(row.match.kickoff).getTime();
  const asOf = new Date(updatedAt).getTime();
  return (
    rows
      .filter((row) => row.match.status !== "finished" && kickoffOf(row) >= asOf)
      .sort((a, b) => kickoffOf(a) - kickoffOf(b))[0] ?? null
  );
}

/** 直近 5 試合の吹き出しの文（例「第12節 H 鹿島アントラーズ 2–1」。spec 4 章 画面 3） */
export function recentMatchLabel(row: ClubMatchRow): string {
  return `第${row.match.round}節 ${row.isHome ? "H" : "A"} ${row.opponent?.name ?? "—"} ${row.goalsFor}–${row.goalsAgainst}`;
}

export type PointsOutlook = {
  /** 勝ち点 ÷ 試合数 × 全試合数 の四捨五入。試合数 0 なら null */
  pace: number | null;
  /** 残り全勝したときの勝ち点 */
  max: number;
};

/** 最終勝ち点の見込み（spec 4 章 画面 3）。全試合数は、そのクラブの未実施・延期も含めた全試合の数 */
export function pointsOutlook(data: SeasonData, clubId: string, standing: StandingRow | null): PointsOutlook {
  const total = data.matches.filter((m) => m.homeClubId === clubId || m.awayClubId === clubId).length;
  const points = standing?.points ?? 0;
  const played = standing?.played ?? 0;
  return {
    pace: played === 0 ? null : Math.round((points * total) / played),
    max: points + 3 * (total - played),
  };
}

export type Streak = {
  length: number;
  /** 記録の最初と最後の試合の節。length が 0 なら null */
  fromRound: number | null;
  toRound: number | null;
};

export type ClubRecords = {
  winStreak: Streak;
  lossStreak: Streak;
  unbeatenStreak: Streak;
  winlessStreak: Streak;
  cleanSheets: number;
  scoreless: number;
};

/** 条件を満たす試合が最も長く続いたところ。同じ長さなら早い方（spec 4 章 画面 3「記録」） */
function longestStreak(rows: ClubMatchRow[], matches: (row: ClubMatchRow) => boolean): Streak {
  let best: Streak = { length: 0, fromRound: null, toRound: null };
  let start = 0;
  rows.forEach((row, i) => {
    if (!matches(row)) {
      start = i + 1;
      return;
    }
    const length = i - start + 1;
    if (length > best.length) best = { length, fromRound: rows[start].match.round, toRound: row.match.round };
  });
  return best;
}

/** シーズンの記録。finished の試合をキックオフの早い順（同じなら matchId の昇順）に並べて数える */
export function clubRecords(rows: ClubMatchRow[]): ClubRecords {
  const played = rows
    .filter((row) => row.result !== "none")
    .sort(
      (a, b) =>
        Date.parse(a.match.kickoff) - Date.parse(b.match.kickoff) ||
        (a.match.matchId < b.match.matchId ? -1 : a.match.matchId > b.match.matchId ? 1 : 0),
    );
  return {
    winStreak: longestStreak(played, (row) => row.result === "win"),
    lossStreak: longestStreak(played, (row) => row.result === "loss"),
    unbeatenStreak: longestStreak(played, (row) => row.result !== "loss"),
    winlessStreak: longestStreak(played, (row) => row.result !== "win"),
    cleanSheets: played.filter((row) => row.goalsAgainst === 0).length,
    scoreless: played.filter((row) => row.goalsFor === 0).length,
  };
}

/** 「3試合（第1節〜第3節）」「1試合（第4節）」「0試合」 */
export function streakLabel(streak: Streak): string {
  if (streak.length === 0) return "0試合";
  if (streak.length === 1) return `1試合（第${streak.fromRound}節）`;
  return `${streak.length}試合（第${streak.fromRound}節〜第${streak.toRound}節）`;
}

export type RemainingSchedule =
  /** 消化済みの試合が無いシーズン：行ごと出さない */
  | { kind: "hidden" }
  /** 残りの試合が 0 */
  | { kind: "none" }
  | {
      kind: "some";
      count: number;
      /** 相手の順位の平均（四捨五入する前） */
      average: number;
      /** カテゴリ内で何番目に楽か（同じ値は同じ番号、次は飛ばす） */
      easeRank: number;
    };

/** 残りの試合（finished 以外。延期も含む）の相手の順位の平均（spec 4 章 画面 3「残り日程の難しさ」） */
function remainingAverages(data: SeasonData): Map<string, { count: number; average: number }> {
  const last = lastPlayedRound(data);
  const rankOf = new Map(computeStandings(data, last).map((r) => [r.clubId, r.rank]));
  const sums = new Map<string, { count: number; total: number }>();
  const add = (clubId: string, opponentId: string) => {
    const rank = rankOf.get(opponentId);
    if (rank === undefined || !rankOf.has(clubId)) return;
    const entry = sums.get(clubId) ?? { count: 0, total: 0 };
    entry.count += 1;
    entry.total += rank;
    sums.set(clubId, entry);
  };
  for (const m of data.matches) {
    if (m.status === "finished") continue;
    add(m.homeClubId, m.awayClubId);
    add(m.awayClubId, m.homeClubId);
  }
  return new Map([...sums].map(([id, { count, total }]) => [id, { count, average: total / count }]));
}

export function remainingSchedule(data: SeasonData, clubId: string): RemainingSchedule {
  if (lastPlayedRound(data) === 0) return { kind: "hidden" };
  const averages = remainingAverages(data);
  const own = averages.get(clubId);
  if (!own) return { kind: "none" };
  // 平均の大きい順（＝相手の順位が低い＝楽な順）。自分より大きいクラブの数 + 1
  const easeRank = [...averages.values()].filter((v) => v.average > own.average).length + 1;
  return { kind: "some", count: own.count, average: own.average, easeRank };
}

/** 「残り 3 試合の相手の平均順位 5.3 位（J1で 2 番目に楽）」 */
export function remainingScheduleLabel(schedule: RemainingSchedule, categoryLabel: string): string | null {
  if (schedule.kind === "hidden") return null;
  if (schedule.kind === "none") return "残り試合はありません";
  const average = (Math.round(schedule.average * 10) / 10).toFixed(1);
  return `残り ${schedule.count} 試合の相手の平均順位 ${average} 位（${categoryLabel}で ${schedule.easeRank} 番目に楽）`;
}
