// ホームページ（spec 4 章「トップページ `/`（ホームページ）」）の中身を作る純粋関数
import { computeStandings, lastPlayedRound } from "./standings";
import type { Category, Match, SeasonData } from "./types";

const jstDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** 日本時間の日付（`2026-11-20`） */
export function jstDateKey(date: Date): string {
  return jstDate.format(date);
}

const headingDate = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
  weekday: "short",
});

/** 見出しの日付（`11/20(金)`） */
export function formatTodayLabel(now: Date): string {
  const parts = Object.fromEntries(headingDate.formatToParts(now).map((p) => [p.type, p.value]));
  return `${parts.month}/${parts.day}(${parts.weekday})`;
}

const kickoffTime = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** 今日の試合の日時の列（`19:00`） */
export function formatKickoffTime(kickoff: string): string {
  return kickoffTime.format(new Date(kickoff));
}

export type TodayGroup = { category: Category; matches: Match[] };

/** キックオフが今日（JST）の、延期でない試合。カテゴリは渡した順、中はキックオフ順（同じならホームの clubId 順） */
export function todayMatches(seasons: readonly SeasonData[], now: Date): TodayGroup[] {
  const today = jstDateKey(now);
  return seasons.flatMap((data) => {
    const matches = data.matches
      .filter((m) => m.status !== "postponed" && jstDateKey(new Date(m.kickoff)) === today)
      .sort(
        (a, b) =>
          Date.parse(a.kickoff) - Date.parse(b.kickoff) ||
          (a.homeClubId < b.homeClubId ? -1 : a.homeClubId > b.homeClubId ? 1 : 0),
      );
    return matches.length > 0 ? [{ category: data.category, matches }] : [];
  });
}

/** 今日の試合のスコア欄：`finished` はスコア、それ以外は「vs」 */
export function todayScoreLabel(match: Match): string {
  return match.status === "finished" ? `${match.homeScore}–${match.awayScore}` : "vs";
}

export type HomeNextMatch = {
  round: number;
  kickoff: string;
  isHome: boolean;
  opponentId: string;
  /** clubs に無い相手なら null */
  opponentName: string | null;
};

/** お気に入りのカードに出す、現行シーズンの 1 クラブの要約（ページに埋め込むのはこれだけ） */
export type HomeClubSummary = {
  clubId: string;
  category: Category;
  name: string;
  rank: number;
  points: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalDiff: number;
  next: HomeNextMatch | null;
};

/** updatedAt 以降にキックオフする finished 以外の最も早い試合（画面 3 の要約の次の試合と同じ決め方） */
function nextMatchOf(data: SeasonData, clubId: string): Match | null {
  const asOf = Date.parse(data.updatedAt);
  let best: Match | null = null;
  for (const m of data.matches) {
    if (m.homeClubId !== clubId && m.awayClubId !== clubId) continue;
    if (m.status === "finished" || Date.parse(m.kickoff) < asOf) continue;
    if (!best || Date.parse(m.kickoff) < Date.parse(best.kickoff)) best = m;
  }
  return best;
}

/** 現行シーズンの各クラブの要約。順位などは消化済みの最大節の終了時点 */
export function homeClubSummaries(seasons: readonly SeasonData[]): HomeClubSummary[] {
  return seasons.flatMap((data) => {
    const names = new Map(data.clubs.map((c) => [c.clubId, c.name]));
    const standings = new Map(computeStandings(data, lastPlayedRound(data)).map((r) => [r.clubId, r]));
    return data.clubs.flatMap((club) => {
      const row = standings.get(club.clubId);
      if (!row) return [];
      const next = nextMatchOf(data, club.clubId);
      const isHome = next?.homeClubId === club.clubId;
      const opponentId = next ? (isHome ? next.awayClubId : next.homeClubId) : "";
      return [
        {
          clubId: club.clubId,
          category: data.category,
          name: club.name,
          rank: row.rank,
          points: row.points,
          played: row.played,
          won: row.won,
          drawn: row.drawn,
          lost: row.lost,
          goalDiff: row.goalDiff,
          next: next
            ? {
                round: next.round,
                kickoff: next.kickoff,
                isHome,
                opponentId,
                opponentName: names.get(opponentId) ?? null,
              }
            : null,
        },
      ];
    });
  });
}

/** 得失点差（0 より大きければ `+` を付ける） */
export function goalDiffLabel(goalDiff: number): string {
  return goalDiff > 0 ? `+${goalDiff}` : String(goalDiff);
}

/** お気に入り（登録順）のうち、現行シーズンにいるクラブの要約 */
export function favoriteSummaries(
  favorites: Iterable<string>,
  summaries: readonly HomeClubSummary[],
): HomeClubSummary[] {
  const byId = new Map(summaries.map((s) => [s.clubId, s]));
  return [...favorites].flatMap((id) => {
    const summary = byId.get(id);
    return summary ? [summary] : [];
  });
}
