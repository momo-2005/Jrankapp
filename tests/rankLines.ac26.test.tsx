import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { ChartTooltip } from "@/components/ProgressChart";
import { RANK_LINES } from "@/lib/config";
import { computeRankLines, referenceSeasons, type RankLine } from "@/lib/rankLines";
import { computeProgress } from "@/lib/standings";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

/**
 * uiFixture の J1（第 3 節まで消化）。最終順位は AA 7 点 / BB 3 点 / CC 2 点 / DD 1 点。
 * 最終 2 位の BB の節ごとの勝ち点は 0 → 3 → 3
 */
const ref1: SeasonData = { ...seasonFor("j1"), season: "2025" };

/**
 * 第 2 節の BB 3-1 CC を 1-1 にしたもの。最終順位は AA 7 / CC 3 / DD 1（得失点差 −1）/ BB 1（−2）。
 * 最終 2 位の CC の節ごとの勝ち点は 1 → 2 → 3
 */
const ref2: SeasonData = {
  ...ref1,
  season: "2024",
  matches: ref1.matches.map((m) => (m.matchId === "j1-2a" ? { ...m, homeScore: 1, awayScore: 1 } : m)),
};

/** 第 1 節だけのシーズン。第 1 節終了時は AA 3 / CC 1 / DD 1 / BB 0 → 2 位は（勝ち点・得失点差・得点が同じなので clubId 順で）CC の 1 点 */
const shortRef: SeasonData = {
  ...ref1,
  season: "2023",
  matches: ref1.matches.filter((m) => m.round === 1),
};

const line2 = (refs: SeasonData[]) => computeRankLines([{ label: "自動昇格ライン", rank: 2 }], refs)[0];

// AC26：第 N 節の値は、参考シーズンそれぞれの「最終 R 位のクラブの第 N 節終了時点の勝ち点」の平均。
//       クラブ数が違う過去シーズンは使わず、参考シーズンが無ければラインは出ない
describe("AC26 順位ラインの値", () => {
  it("参考シーズンごとの最終 2 位のクラブの勝ち点を節ごとに平均する（BB 0,3,3 と CC 1,2,3 → 0.5, 2.5, 3）", () => {
    expect(line2([ref1, ref2]).values).toEqual([0.5, 2.5, 3]);
  });

  it("第 N 節の無いシーズンは、その節の平均から外す（第 1 節だけのシーズンは第 2・3 節に入らない）", () => {
    expect(line2([ref1, shortRef]).values).toEqual([0.5, 3, 3]);
  });

  it("参考シーズンが無ければラインは出ない", () => {
    expect(computeRankLines(RANK_LINES.j2, [])).toEqual([]);
  });

  it("参考シーズンは、同じカテゴリでクラブ数が現行シーズンと同じ過去シーズンだけ", () => {
    const current = seasonFor("j2");
    const sameSize = { ...seasonFor("j2"), season: "2025" };
    const otherCategory = { ...seasonFor("j1"), season: "2025" };
    const bigger: SeasonData = {
      ...seasonFor("j2"),
      season: "2023",
      clubs: [...current.clubs, { ...current.clubs[0], clubId: "j2ee" }],
    };
    expect(referenceSeasons(current, [sameSize, otherCategory, bigger])).toEqual([sameSize]);
  });

  it("J2 のラインは 自動昇格（2位）・プレーオフ（6位）・残留（17位）", () => {
    expect(RANK_LINES.j2).toEqual([
      { label: "自動昇格ライン", rank: 2 },
      { label: "プレーオフライン", rank: 6 },
      { label: "残留ライン", rank: 17 },
    ]);
  });
});

describe("AC26 順位ラインの表示", () => {
  const data = seasonFor("j2");
  const lines: RankLine[] = [
    { key: "__line_2", label: "自動昇格ライン", rank: 2, values: [2, 4.5, 6] },
    { key: "__line_6", label: "プレーオフライン", rank: 6, values: [1, 2, 3] },
    { key: "__line_17", label: "残留ライン", rank: 17, values: [0, 1, 1.5] },
  ];

  it("勝ち点推移グラフに灰色の点線 3 本と右端ラベルが出て、順位推移グラフには出ない", async () => {
    const user = userEvent.setup();
    const { container } = render(<CategoryView data={data} rankLines={lines} />);
    const labels = () => [...container.querySelectorAll(".rank-line-label")].map((el) => el.textContent);
    expect(labels()).toEqual(["自動昇格ライン", "プレーオフライン", "残留ライン"]);
    const curves = container.querySelectorAll(".rank-line .recharts-line-curve");
    expect(curves).toHaveLength(3);
    for (const curve of curves) {
      expect(curve).toHaveAttribute("stroke", "var(--ink-muted)");
      expect(curve).toHaveAttribute("stroke-dasharray", "3 3");
    }

    await user.click(screen.getByRole("tab", { name: "順位推移" }));
    expect(labels()).toEqual([]);
    expect(container.querySelectorAll(".rank-line")).toHaveLength(0);
  });

  it("右端ラベルはクラブのラベルと 12px 以上離れる", () => {
    // 自動昇格ライン（6 点）と BB（3 点）・プレーオフ（3 点）が近い
    const { container } = render(<CategoryView data={data} rankLines={lines} />);
    const ys = [...container.querySelectorAll(".end-label, .rank-line-label")]
      .map((el) => Number(el.getAttribute("y")))
      .sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(12);
  });

  it("勝ち点軸の上端はラインの値も含める（クラブの最大 7 点 → 10、ラインが 12 点なら 15）", () => {
    const high: RankLine[] = [{ key: "__line_1", label: "優勝ライン", rank: 1, values: [3, 8, 12] }];
    const { container } = render(<CategoryView data={data} rankLines={high} />);
    const ticks = [...container.querySelectorAll(".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value")].map(
      (el) => el.textContent,
    );
    expect(ticks.at(-1)).toBe("15");
  });

  it("ツールチップの最後に「{ライン名} {値（小数 1 桁）}」が、強調中でも出る", () => {
    const progress = computeProgress(data);
    const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
    const payload = [...data.clubs.map((c) => ({ dataKey: c.clubId })), ...lines.map((l) => ({ dataKey: l.key }))];
    const { container, rerender } = render(
      <ChartTooltip active label={2} payload={payload} progress={progress} clubsById={clubsById} highlightedClubId={null} rankLines={lines} />,
    );
    const lineItems = () => [...container.querySelectorAll(".chart-tooltip-lines li")].map((li) => li.textContent);
    expect(lineItems()).toEqual(["自動昇格ライン4.5", "プレーオフライン2.0", "残留ライン1.0"]);
    // ラインの dataKey はクラブの一覧に混ざらない
    expect(container.querySelectorAll(".chart-tooltip-list li")).toHaveLength(4);

    rerender(
      <ChartTooltip active label={2} payload={payload} progress={progress} clubsById={clubsById} highlightedClubId="j2aa" rankLines={lines} />,
    );
    expect(container.querySelectorAll(".chart-tooltip-list li")).toHaveLength(1);
    expect(lineItems()).toHaveLength(3);
  });
});
