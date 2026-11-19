// 調子の推移（spec 4 章 画面 3「調子の推移グラフ」）。各節の終了時点の、直近 5 試合の 1 試合平均勝ち点
import { lastPlayedRound, recentFormByClub } from "./standings";
import type { SeasonData } from "./types";

export type FormPoint = {
  round: number;
  /** その時点で数える試合が 0 なら null（点を打たない） */
  value: number | null;
  /** 数えた試合の数（5 試合に満たなければあるだけ） */
  matches: number;
  won: number;
  drawn: number;
  lost: number;
};

const POINTS = { win: 3, draw: 1, loss: 0 } as const;

/** 第 1〜消化済みの最大節の各節について、画面 2 の「直近 5 試合」と同じ選び方の試合で数える */
export function clubFormSeries(data: SeasonData, clubId: string): FormPoint[] {
  const last = lastPlayedRound(data);
  return Array.from({ length: last }, (_, i) => {
    const round = i + 1;
    const form = recentFormByClub(data, round).get(clubId) ?? [];
    const won = form.filter((r) => r === "win").length;
    const drawn = form.filter((r) => r === "draw").length;
    const total = form.reduce((sum, r) => sum + POINTS[r], 0);
    return {
      round,
      value: form.length === 0 ? null : total / form.length,
      matches: form.length,
      won,
      drawn,
      lost: form.length - won - drawn,
    };
  });
}

/** ツールチップの文（spec 4 章 画面 3） */
export function formTooltip(p: FormPoint): string {
  if (p.value === null) return "";
  return `第${p.round}節終了時点 直近${p.matches}試合 ${p.won}勝${p.drawn}分${p.lost}敗 1試合平均 ${p.value.toFixed(2)}点`;
}
