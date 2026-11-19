import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render } from "@testing-library/react";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { AttackDefenseChart } from "@/components/AttackDefenseChart";
import { CompareChart } from "@/components/CompareChart";
import { ProgressChart } from "@/components/ProgressChart";
import { SeasonTrends } from "@/components/SeasonTrends";
import { FormChart } from "@/components/FormChart";
import { clubFormSeries } from "@/lib/form";
import { attackTrail } from "@/lib/attackTrail";
import type { CompareSeries } from "@/lib/compare";
import type { SeasonTrend } from "@/lib/seasonTrends";
import { computeProgress } from "@/lib/standings";
import { seasonFor } from "./uiFixture";

const data = seasonFor("j1");
const progress = computeProgress(data);

const series: CompareSeries[] = [
  {
    id: "s0",
    item: { season: data.season, category: "j1", clubId: "j1aa" },
    club: data.clubs[0],
    progress,
    clubCount: data.clubs.length,
    dash: "",
  },
];

const trend = (season: string, rank: number): SeasonTrend => ({
  season,
  category: "j1",
  played: 10,
  scored: 1.5,
  conceded: 1,
  won: 0,
  drawn: 0,
  lost: 0,
  goalDiff: 0,
  points: 0,
  rank,
  round: 10,
  settled: true,
});

const CHARTS: [string, string, ReactElement][] = [
  [
    "画面 1 の推移グラフ",
    ".chart",
    <ProgressChart key="p" progress={progress} clubs={data.clubs} mode="points" clubCount={data.clubs.length} />,
  ],
  ["画面 1 の散布図", ".attack-defense-chart", <AttackDefenseChart key="a" data={data} basePath="/j1" />],
  [
    "画面 3 の調子の推移",
    ".chart",
    <FormChart key="f" series={clubFormSeries(data, data.clubs[0].clubId)} club={data.clubs[0]} />,
  ],
  [
    "画面 3 の過去の順位表",
    ".season-trends-chart",
    <SeasonTrends
      key="t"
      clubId="j1aa"
      season="2025"
      trends={[trend("2024", 3), trend("2025", 1)]}
      trail={attackTrail([trend("2024", 3), trend("2025", 1)], "2025")}
    />,
  ],
  ["画面 4 の比較グラフ", ".chart", <CompareChart key="c" series={series} mode="points" />],
];

// AC48：グラフはスワイプ・長押しに反応しない（タッチのイベントがグラフの外枠より内側に届かない）
describe("AC48 グラフはスワイプ・長押しに反応しない", () => {
  it.each(CHARTS)("%s：タッチのイベントは外枠で止まり、マウスのイベントは届く", (_, frame, chart) => {
    // 外枠より外の要素に届くか＝外枠を通り抜けて伝わったかで確かめる（Recharts の受け口は外枠の内側）
    const outside = {
      onTouchStart: vi.fn(),
      onTouchMove: vi.fn(),
      onTouchEnd: vi.fn(),
      onMouseMove: vi.fn(),
    };
    const { container } = render(<div {...outside}>{chart}</div>);
    const inner = container.querySelector(`${frame} .recharts-wrapper`);
    expect(inner).not.toBeNull();

    fireEvent.touchStart(inner!, { touches: [{ clientX: 10, clientY: 10 }] });
    fireEvent.touchMove(inner!, { touches: [{ clientX: 10, clientY: 60 }] });
    fireEvent.touchEnd(inner!);
    expect(outside.onTouchStart).not.toHaveBeenCalled();
    expect(outside.onTouchMove).not.toHaveBeenCalled();
    expect(outside.onTouchEnd).not.toHaveBeenCalled();

    fireEvent.mouseMove(inner!, { clientX: 10, clientY: 10 });
    expect(outside.onMouseMove).toHaveBeenCalledTimes(1);
  });

  it("グラフの外枠に、長押しで文字選択・メニューを出さない指定がある", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    const rule = css.match(/\.chart,\s*\.attack-defense-chart,\s*\.season-trends-chart\s*\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    expect(rule![1]).toMatch(/(^|[^-])user-select:\s*none/);
    expect(rule![1]).toMatch(/-webkit-touch-callout:\s*none/);
  });
});
