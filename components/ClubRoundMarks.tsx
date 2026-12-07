import type { ReactNode } from "react";
import {
  roundMatchLabel,
  roundResult,
  type RoundMatches,
} from "@/lib/clubDetail";

// クラブ詳細の 3 枚のグラフの点とツールチップ（spec 4 章 画面 3「3 枚のグラフの点と線」。AC151）

/** 点の半径 */
export const RESULT_DOT_RADIUS = 4;

const RESULT_FILL = {
  win: "var(--win)",
  draw: "var(--draw)",
  loss: "var(--loss)",
} as const;

type DotProps = {
  cx?: number;
  cy?: number;
  index?: number;
  payload?: { round?: number };
};

/** Recharts の dot に渡す描画関数。試合がある節にだけ、結果の色の点を打つ */
export function resultDot(matches: RoundMatches, keyPrefix: string) {
  function ResultDot(props: DotProps) {
    const key = `${keyPrefix}-${props.index}`;
    const round = props.payload?.round;
    const result = round === undefined ? null : roundResult(matches, round);
    if (props.cx == null || props.cy == null || result === null)
      return <g key={key} />;
    return (
      <circle
        key={key}
        className={`result-dot result-dot-${result}`}
        data-round={round}
        cx={props.cx}
        cy={props.cy}
        r={RESULT_DOT_RADIUS}
        fill={RESULT_FILL[result]}
        stroke="var(--surface)"
        strokeWidth={1}
      />
    );
  }
  return ResultDot;
}

/** ツールチップ：「第{N}節」・その節の試合・最後の行（順位と勝ち点など）。試合が無い節は出さない */
export function ClubRoundTooltip({
  matches,
  round,
  footer,
}: {
  matches: RoundMatches;
  round: unknown;
  footer: ReactNode;
}) {
  if (typeof round !== "number") return null;
  const list = matches.get(round);
  if (!list?.length) return null;
  return (
    <div className="chart-tooltip club-round-tooltip">
      <p className="chart-tooltip-title">第{round}節</p>
      <ul className="club-round-tooltip-matches">
        {list.map((row) => (
          <li key={row.match.matchId} className={`result-${row.result}`}>
            {roundMatchLabel(row)}
          </li>
        ))}
      </ul>
      <p className="club-round-tooltip-footer">{footer}</p>
    </div>
  );
}
