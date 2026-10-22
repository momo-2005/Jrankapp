"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toChartRows, type ChartMode } from "@/lib/chart";
import type { Club, StandingRow } from "@/lib/types";

type Props = {
  progress: StandingRow[][];
  clubs: Club[];
  mode: ChartMode;
  /** 順位軸の下端（カテゴリのクラブ数） */
  clubCount: number;
  /** 横軸の右端（最終節。spec 4 章「横軸＝節（1〜最終節）」） */
  totalRounds: number;
  highlightedClubId?: string | null;
  onHighlight?: (clubId: string | null) => void;
  height?: number;
};

export function ProgressChart({
  progress,
  clubs,
  mode,
  clubCount,
  totalRounds,
  highlightedClubId = null,
  onHighlight,
  height = 380,
}: Props) {
  const rows = toChartRows(progress, mode);
  const clubsById = new Map(clubs.map((c) => [c.clubId, c]));
  const label = mode === "points" ? "勝ち点推移" : "順位推移";

  return (
    <figure className="chart" aria-label={label}>
      <ResponsiveContainer width="100%" height={height} initialDimension={{ width: 720, height }}>
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="var(--grid)" vertical={false} />
          <XAxis
            dataKey="round"
            type="number"
            domain={[1, Math.max(totalRounds, 1)]}
            ticks={roundTicks(totalRounds)}
            allowDecimals={false}
            stroke="var(--axis)"
            tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
            label={{ value: "節", position: "insideBottomRight", offset: -4, fill: "var(--ink-muted)", fontSize: 12 }}
          />
          <YAxis
            stroke="var(--axis)"
            tick={{ fill: "var(--ink-muted)", fontSize: 12 }}
            width={40}
            allowDecimals={false}
            {...(mode === "rank"
              ? { reversed: true, domain: [1, Math.max(clubCount, 1)], ticks: rankTicks(clubCount) }
              : { domain: [0, "auto"] as [number, "auto"] })}
          />
          <Tooltip
            content={({ active, label, payload }) => (
              <ChartTooltip
                active={active}
                label={label}
                payload={payload}
                progress={progress}
                clubsById={clubsById}
              />
            )}
            cursor={{ stroke: "var(--axis)", strokeWidth: 1 }}
          />
          {clubs.map((club) => {
            const dimmed = highlightedClubId !== null && highlightedClubId !== club.clubId;
            return (
              <Line
                key={club.clubId}
                className={`club-line club-line-${club.clubId}`}
                dataKey={club.clubId}
                name={club.shortName}
                type="linear"
                stroke={club.color}
                strokeWidth={highlightedClubId === club.clubId ? 3 : 2}
                strokeOpacity={dimmed ? 0.15 : 1}
                dot={false}
                activeDot={dimmed ? false : { r: 4 }}
                isAnimationActive={false}
                onMouseEnter={() => onHighlight?.(club.clubId)}
                onMouseLeave={() => onHighlight?.(null)}
              />
            );
          })}
        </LineChart>
      </ResponsiveContainer>
    </figure>
  );
}

function roundTicks(totalRounds: number): number[] {
  const ticks = [1];
  for (let round = 5; round < totalRounds; round += 5) ticks.push(round);
  if (totalRounds > 1) ticks.push(totalRounds);
  return ticks;
}

function rankTicks(clubCount: number): number[] {
  const ticks = [1];
  for (let rank = 5; rank < clubCount; rank += 5) ticks.push(rank);
  if (clubCount > 1) ticks.push(clubCount);
  return ticks;
}

type TooltipProps = {
  active?: boolean;
  label?: unknown;
  payload?: ReadonlyArray<{ dataKey?: unknown }>;
  progress: StandingRow[][];
  clubsById: Map<string, Club>;
};

/** その節の、表示中クラブの順位・勝ち点（順位順） */
function ChartTooltip({ active, label, payload, progress, clubsById }: TooltipProps) {
  if (!active || !payload?.length || typeof label !== "number") return null;
  const shown = new Set(payload.map((p) => String(p.dataKey)));
  const standings = (progress[label - 1] ?? []).filter((r) => shown.has(r.clubId));

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-title">第{label}節</p>
      <table>
        <tbody>
          {standings.map((row) => {
            const club = clubsById.get(row.clubId);
            return (
              <tr key={row.clubId}>
                <td>
                  <span className="swatch" style={{ background: club?.color }} aria-hidden />
                  {club?.shortName ?? row.clubId}
                </td>
                <td className="num">{row.rank}位</td>
                <td className="num">{row.points}点</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
