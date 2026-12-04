import { CATEGORY_LABELS, SEASON } from "./config";
import { seasonLabel } from "./seasons";
import { computeStandings, lastPlayedRound } from "./standings";
import type { SeasonData, StandingRow } from "./types";

/**
 * 状況の文（spec 5.15。AC127・AC128）。画面 1・3 の `p.page-status` と、説明文（description）の先頭に使う。
 * L＝消化済みの最大節。過去シーズンは L の終了時点を最終順位とする
 */

const clubName = (data: SeasonData, clubId: string) => data.clubs.find((c) => c.clubId === clubId)?.name ?? clubId;

/** 画面 1：首位から 3 行目までの順位と勝ち点 */
export function categoryStatus(data: SeasonData): string {
  const round = lastPlayedRound(data);
  if (round === 0) return `${CATEGORY_LABELS[data.category]} ${seasonLabel(data.season)} シーズンは開幕前です。`;
  const [first, ...rest] = computeStandings(data, round).slice(0, 3);
  const pts = (row: StandingRow) => `（勝ち点${row.points}）`;
  if (data.season === SEASON) {
    const others = rest.map((row) => `、${row.rank}位は${clubName(data, row.clubId)}${pts(row)}`).join("");
    return `第${round}節終了時点の首位は${clubName(data, first.clubId)}${pts(first)}${others}。`;
  }
  const rows = [first, ...rest].map((row) => `${row.rank}位が${clubName(data, row.clubId)}${pts(row)}`);
  return `最終順位は${rows.join("、")}。`;
}

/** 画面 3：そのクラブの順位・勝ち点・勝敗 */
export function clubStatus(data: SeasonData, clubId: string): string {
  const name = clubName(data, clubId);
  const round = lastPlayedRound(data);
  if (round === 0) return `${name}の ${seasonLabel(data.season)} シーズンは開幕前です。`;
  // computeStandings は data.clubs の全クラブの行を返す
  const row = computeStandings(data, round).find((r) => r.clubId === clubId)!;
  const record = `（勝ち点${row.points}・${row.won}勝${row.drawn}分${row.lost}敗）`;
  return data.season === SEASON
    ? `${name}は、第${round}節終了時点で${row.rank}位${record}。`
    : `${name}の最終順位は${row.rank}位${record}。`;
}
