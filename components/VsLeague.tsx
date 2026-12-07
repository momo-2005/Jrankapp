import type { ReactNode } from "react";
import { roundTo, type LeagueComparison } from "@/lib/leagueAverage";

// リーグ平均との比較（spec 4 章 画面 3「リーグ平均との比較」）

const SYMBOL: Record<LeagueComparison, string> = { better: "▲", worse: "▼", even: "＝" };
const SPOKEN: Record<LeagueComparison, string> = {
  better: "リーグ平均より良い",
  worse: "リーグ平均より悪い",
  even: "リーグ平均並み",
};

/** 自クラブの値に付ける文字色のクラス。平均並み・比較なしは付けない */
export const toneClass = (cmp: LeagueComparison | null) =>
  cmp === "better" ? "tone-better" : cmp === "worse" ? "tone-worse" : undefined;

/** 平均の表示。判定（compareToLeague）と同じ丸めをしてから桁数どおりに出す */
export const formatAverage = (average: number, digits: number) => roundTo(average, digits).toFixed(digits);

/** 1 試合平均勝ち点。試合が無ければ null */
export const perGame = (r: { played: number; points: number }) => (r.played === 0 ? null : r.points / r.played);

/**
 * 値の次の行に出す小さな比較「▲ リーグ平均 1.38点」。cmp が null なら何も出さない。
 * children を渡すと「▲ 」の後ろをその中身にする（要約の勝ち点・直近5試合）
 */
export function VsLeague({
  cmp,
  average,
  digits,
  unit = "",
  as: Tag = "dd",
  children,
}: {
  cmp: LeagueComparison | null;
  average: number | null;
  digits: number;
  unit?: string;
  /** 外側の要素。表のセルの中では span（spec 4 章 画面 3「成績の表」） */
  as?: "dd" | "span";
  children?: ReactNode;
}) {
  if (cmp === null || average === null) return null;
  return (
    <Tag className={`vs-league vs-${cmp}`}>
      <span aria-hidden="true">{SYMBOL[cmp]} </span>
      {children ?? `リーグ平均 ${formatAverage(average, digits)}${unit}`}
      <span className="visually-hidden">（{SPOKEN[cmp]}）</span>
    </Tag>
  );
}
