// カップ戦の画面のための計算（spec 4 章「カップ戦の共通の決まり」・画面 6）。データの読み込みは cupData.ts
import { SEASON } from "./config";
import { compareCupRounds, cupRoundLabel, CUPS } from "./cups";
import { clubPath } from "./seasons";
import { CUP_IDS, type ClubEntry, type Club, type CupData, type CupId, type CupMatch, type CupTeam } from "./types";

export function isCupId(value: string): value is CupId {
  return (CUP_IDS as readonly string[]).includes(value);
}

/** 画面 6 の URL。現行シーズンは `/cups/{cupId}` */
export function cupPath(cup: CupId, season: string): string {
  return season === CUPS[cup].currentSeason ? `/cups/${cup}` : `/cups/${cup}/seasons/${season}`;
}

/** その大会のシーズン（新しい順。現行シーズンが先頭） */
export function cupSeasons(cup: CupId): string[] {
  return [CUPS[cup].currentSeason, ...[...CUPS[cup].pastSeasons].reverse()];
}

/** シーズンの始まりの年（`"2025"`・`"2025-2026"` → 2025） */
export function seasonStartYear(season: string): number {
  return Number(season.slice(0, 4));
}

/**
 * そのシーズン（リーグ・カップ戦どちらの形でもよい）と始まりの年が同じ、その大会のシーズン。無ければ undefined
 * （spec 4 章「リーグのシーズンとの対応」）
 */
export function cupSeasonForYear(cup: CupId, season: string): string | undefined {
  const year = seasonStartYear(season);
  return cupSeasons(cup).find((s) => seasonStartYear(s) === year);
}

/** 大会のタブのリンク先：同じリーグのシーズンに対応するシーズン（無ければ現行シーズン）の画面 6 */
export function cupTabHref(target: CupId, currentSeason: string): string {
  return cupPath(target, cupSeasonForYear(target, currentSeason) ?? CUPS[target].currentSeason);
}

/** 画面に出すチーム：J クラブは clubs.json の名前・色、それ以外はデータ元の英語名（spec 4 章「チームの名前」） */
export type CupTeamView = {
  teamId: string;
  name: string;
  /** J クラブだけ（縦棒・お気に入りに使う） */
  club?: Club;
  /** 現行シーズンの J リーグにいる J クラブだけ、その画面 3。ほかはリンクにしない */
  href: string | null;
};

export function cupTeamView(team: CupTeam | undefined, teamId: string, clubs: ReadonlyMap<string, ClubEntry>): CupTeamView {
  const entry = team?.clubId ? clubs.get(team.clubId) : undefined;
  if (!entry) return { teamId, name: team?.name || teamId, href: null };
  return {
    teamId,
    name: entry.name,
    // ClubBar は色だけを使う。category は現行シーズンの所属（無ければリンクにしない）
    club: { ...entry, category: entry.category ?? "j1" },
    // clubPath は現行シーズン（SEASON）なら `/{category}/clubs/{clubId}` を返す
    href: entry.category ? clubPath(SEASON, entry.category, entry.clubId) : null,
  };
}

/** スコアの欄（spec 4 章「スコア」）：text はスコア・「延期」・「vs」、tag は「延長」「PK」 */
export function cupScore(match: Pick<CupMatch, "status" | "homeScore" | "awayScore" | "decidedBy">): {
  text: string;
  tag: "延長" | "PK" | null;
} {
  if (match.status === "postponed") return { text: "延期", tag: null };
  if (match.status !== "finished") return { text: "vs", tag: null };
  const tag = match.decidedBy === "extraTime" ? "延長" : match.decidedBy === "penalties" ? "PK" : null;
  return { text: `${match.homeScore}–${match.awayScore}`, tag };
}

const byKickoff = (a: CupMatch, b: CupMatch) =>
  Date.parse(a.kickoff) - Date.parse(b.kickoff) || a.matchId.localeCompare(b.matchId);

/** ラウンドのまとまり：試合のあるラウンドだけを並び順に、中はキックオフの早い順（spec 4 章 画面 6） */
export function cupRounds(data: CupData): { round: number; label: string; matches: CupMatch[] }[] {
  const byRound = new Map<number, CupMatch[]>();
  for (const match of data.matches) {
    const list = byRound.get(match.round) ?? [];
    list.push(match);
    byRound.set(match.round, list);
  }
  return [...byRound.keys()].sort(compareCupRounds).map((round) => ({
    round,
    label: cupRoundLabel(data.cup, round),
    matches: [...(byRound.get(round) ?? [])].sort(byKickoff),
  }));
}

/** そのリーグのシーズンに対応する、各大会のカップ戦のシーズン（spec 4 章「リーグのシーズンとの対応」） */
export function cupSeasonsForLeague(leagueSeason: string): { cup: CupId; season: string }[] {
  return CUP_IDS.flatMap((cup) => {
    const season = cupSeasonForYear(cup, leagueSeason);
    return season ? [{ cup, season }] : [];
  });
}

/** 画面 3「カップ戦」の結果：勝・分・負・PK（同点で PK 戦）・未実施 */
export type CupResult = "win" | "draw" | "loss" | "pk" | "none";

export const CUP_RESULT_LABELS: Record<CupResult, string> = {
  win: "勝",
  draw: "分",
  loss: "負",
  pk: "PK",
  none: "未実施",
};

export type ClubCupRow = {
  matchId: string;
  kickoff: string;
  cup: CupId;
  cupLabel: string;
  cupHref: string;
  roundLabel: string;
  isHome: boolean;
  opponent: { name: string; href: string | null };
  /** 自クラブの得点–相手の得点。finished 以外は「延期」か「—」 */
  scoreText: string;
  tag: "延長" | "PK" | null;
  result: CupResult;
};

/**
 * 画面 3「カップ戦」の行（spec 4 章 画面 3）。対象は cups（見ているリーグのシーズンに対応するカップ戦のデータ）のうち、
 * ホームかアウェイがこのクラブの試合。leagueClubs は同じリーグのシーズンにいるクラブ（clubId → 画面 3 の URL）
 */
export function clubCupRows(
  cups: readonly CupData[],
  clubId: string,
  clubs: ReadonlyMap<string, ClubEntry>,
  leagueClubs: ReadonlyMap<string, string>,
): ClubCupRow[] {
  const rows: (ClubCupRow & { sortKey: number })[] = [];
  for (const data of cups) {
    const teams = new Map(data.teams.map((t) => [t.teamId, t]));
    for (const m of data.matches) {
      const home = teams.get(m.homeTeamId);
      const away = teams.get(m.awayTeamId);
      const isHome = home?.clubId === clubId;
      if (!isHome && away?.clubId !== clubId) continue;

      const opponentTeam = isHome ? away : home;
      const opponentId = isHome ? m.awayTeamId : m.homeTeamId;
      const entry = opponentTeam?.clubId ? clubs.get(opponentTeam.clubId) : undefined;
      const opponent = {
        name: entry?.name ?? (opponentTeam?.name || opponentId),
        href: opponentTeam?.clubId ? (leagueClubs.get(opponentTeam.clubId) ?? null) : null,
      };

      const own = isHome ? m.homeScore : m.awayScore;
      const other = isHome ? m.awayScore : m.homeScore;
      const finished = m.status === "finished" && own !== null && other !== null;
      let result: CupResult = "none";
      if (finished) {
        if (own > other) result = "win";
        else if (own < other) result = "loss";
        else result = m.decidedBy === "penalties" ? "pk" : "draw";
      }

      rows.push({
        matchId: m.matchId,
        kickoff: m.kickoff,
        cup: data.cup,
        cupLabel: CUPS[data.cup].label,
        cupHref: cupPath(data.cup, data.season),
        roundLabel: cupRoundLabel(data.cup, m.round),
        isHome,
        opponent,
        scoreText: finished ? `${own}–${other}` : m.status === "postponed" ? "延期" : "—",
        tag: finished ? cupScore(m).tag : null,
        result,
        sortKey: Date.parse(m.kickoff),
      });
    }
  }
  return rows
    .sort((a, b) => a.sortKey - b.sortKey || a.matchId.localeCompare(b.matchId))
    .map(({ sortKey: _sortKey, ...row }) => row);
}

/**
 * 画面 6 で初めに表示するラウンドの位置（rounds は cupRounds の並び）。
 * finished の試合のうちキックオフが最も遅い試合（同じなら matchId の大きい方）のラウンド。無ければ 0（最初のラウンド）
 */
export function initialCupRoundIndex(rounds: readonly { matches: readonly CupMatch[] }[]): number {
  let bestIndex = 0;
  let best: CupMatch | undefined;
  for (const [index, { matches }] of rounds.entries()) {
    for (const match of matches) {
      if (match.status === "finished" && (!best || byKickoff(match, best) > 0)) {
        best = match;
        bestIndex = index;
      }
    }
  }
  return bestIndex;
}
