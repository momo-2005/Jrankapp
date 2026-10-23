import type { Category, Club, Match, SeasonData } from "@/lib/types";

const COLORS = ["#B71940", "#0F4FA8", "#00A040", "#F39800"];

function clubs(category: Category, ids: string[]): Club[] {
  return ids.map((id, i) => ({
    clubId: id,
    sourceTeamId: `src-${id}`,
    category,
    name: `${id.toUpperCase()} クラブ`,
    shortName: id.toUpperCase(),
    color: COLORS[i % COLORS.length],
  }));
}

const finished = (id: string, round: number, home: string, away: string, h: number, a: number): Match => ({
  matchId: id,
  round,
  kickoff: `2026-08-${String(round * 7).padStart(2, "0")}T10:00:00Z`,
  homeClubId: home,
  awayClubId: away,
  status: "finished",
  homeScore: h,
  awayScore: a,
});

const pending = (id: string, round: number, home: string, away: string, status: "scheduled" | "postponed"): Match => ({
  matchId: id,
  round,
  kickoff: `2026-08-${String(round * 7).padStart(2, "0")}T10:00:00Z`,
  homeClubId: home,
  awayClubId: away,
  status,
  homeScore: null,
  awayScore: null,
});

/**
 * 4 クラブ・3 節消化（第 4 節は未実施）。
 *   第1節 aa 2-0 bb / cc 1-1 dd
 *   第2節 bb 3-1 cc / dd 0-1 aa
 *   第3節 aa 0-0 cc / bb 延期 dd
 *   第4節 aa - bb（未実施）
 */
export function seasonFor(category: Category): SeasonData {
  const p = category; // matchId をカテゴリごとに一意にする
  return {
    season: "2026-2027",
    category,
    totalRounds: 6,
    updatedAt: "2026-10-21T21:00:00.000Z",
    clubs: clubs(category, [`${p}aa`, `${p}bb`, `${p}cc`, `${p}dd`]),
    matches: [
      finished(`${p}-1a`, 1, `${p}aa`, `${p}bb`, 2, 0),
      finished(`${p}-1b`, 1, `${p}cc`, `${p}dd`, 1, 1),
      finished(`${p}-2a`, 2, `${p}bb`, `${p}cc`, 3, 1),
      finished(`${p}-2b`, 2, `${p}dd`, `${p}aa`, 0, 1),
      finished(`${p}-3a`, 3, `${p}aa`, `${p}cc`, 0, 0),
      pending(`${p}-3b`, 3, `${p}bb`, `${p}dd`, "postponed"),
      pending(`${p}-4a`, 4, `${p}aa`, `${p}bb`, "scheduled"),
    ],
  };
}

export const FIXTURES: Record<Category, SeasonData> = {
  j1: seasonFor("j1"),
  j2: seasonFor("j2"),
  j3: seasonFor("j3"),
};
