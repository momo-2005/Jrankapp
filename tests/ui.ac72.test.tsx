import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { SeasonTrends } from "@/components/SeasonTrends";
import { attackTrail } from "@/lib/attackTrail";
import { clubSeasonTrends } from "@/lib/seasonTrends";
import { computeSituationalRecord } from "@/lib/situational";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const data = () => {
  const d = season(["x", "p", "q"], [match(1, "x", "p", [1, 0]), match(2, "q", "x", [0, 0]), match(3, "x", "q")]);
  return d;
};

const css = () => readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

// AC72：詳細ページの並べ方
describe("AC72 詳細ページの並べ方", () => {
  it("記録・上位・下位との相性・条件別の成績が .club-panels の中にこの順に並ぶ", () => {
    const d = data();
    render(<ClubDetail data={d} club={d.clubs[0]} situational={computeSituationalRecord(d, "x")} />);
    const panels = document.querySelector(".club-panels")!;
    const names = [...panels.children].map((el) => el.querySelector("h2")?.textContent);
    expect(names).toEqual(["記録", "上位・下位との相性", "条件別の成績"]);
  });

  it("勝ち点推移・順位推移・調子の推移が .club-charts の中にこの順に並び、どれも高さ 200px", () => {
    const d = data();
    const { container } = render(<ClubDetail data={d} club={d.clubs[0]} />);
    const charts = container.querySelector(".club-charts")!;
    expect([...charts.querySelectorAll("h2")].map((h) => h.textContent)).toEqual(["勝ち点推移", "順位推移", "調子の推移"]);
    expect(screen.getAllByRole("figure")).toHaveLength(3);
    for (const wrapper of charts.querySelectorAll<HTMLElement>(".recharts-responsive-container")) {
      expect(wrapper.style.height).toBe("200px");
    }
  });

  it("過去の順位表では、表の後ろに 2 枚のグラフが .season-trends-charts に並ぶ", () => {
    const d = data();
    const past = { ...d, season: "2025", matches: [match(1, "x", "p", [2, 0])] };
    const trends = clubSeasonTrends([d, past], "x");
    render(<SeasonTrends clubId="x" season="2026-2027" trends={trends} trail={attackTrail(trends, d.season)} categoryRanks={undefined} />);
    const box = document.querySelector(".season-trends-charts")!;
    expect(box).not.toBeNull();
    expect(screen.getByRole("table").compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(box.querySelector("figure[aria-label='攻撃と守備の推移']")).not.toBeNull();
  });

  it("CSS：.club-panels は 240px 以上・.club-charts は 260px 以上・.season-trends-charts は 300px 以上で横に並べ、760px 未満は 1 列", () => {
    const text = css();
    expect(text).toMatch(/\.club-panels\s*\{[^}]*repeat\(auto-fit,\s*minmax\(240px,\s*1fr\)\)/);
    expect(text).toMatch(/\.club-charts\s*\{[^}]*repeat\(auto-fit,\s*minmax\(260px,\s*1fr\)\)/);
    expect(text).toMatch(/\.season-trends-charts\s*\{[^}]*repeat\(auto-fit,\s*minmax\(300px,\s*1fr\)\)/);
    expect(text).toMatch(/@media \(max-width: 759px\)\s*\{\s*\.club-panels,\s*\.club-charts\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  });
});
