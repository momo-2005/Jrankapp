// 画面 1 で出せるセクション（spec 4 章「画面 1：セクションタブ」の「タブを出す条件」）。
// 画面 1 のタブと、画面 3・5 のサイドバーのリンクで同じ決め方を使う
import { nextRound } from "./nextRound";
import { lastPlayedRound } from "./standings";
import type { SeasonData } from "./types";
import { SECTIONS, type Section } from "./viewState";

export const SECTION_LABELS: Record<Section, string> = {
  chart: "推移グラフ",
  standings: "順位表",
  results: "試合結果",
  next: "次節",
  scatter: "攻撃と守備",
};

/** chart はいつも、next は次節があるとき、ほかは消化済みの試合があるとき */
export function availableSections(data: SeasonData): Section[] {
  const played = lastPlayedRound(data) > 0;
  const hasNext = nextRound(data) !== null;
  return SECTIONS.filter((s) => s === "chart" || (s === "next" ? hasNext : played));
}
