import { render, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { metadata as layoutMetadata } from "@/app/layout";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { getSeason } from "@/lib/data";
import { footerGroups } from "@/lib/footerNav";
import { categoryTitle, clubTitle, sectionPageTitle } from "@/lib/pageTitles";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

describe("AC159 タイトルに「勝ち点推移グラフ」", () => {
  it("画面 1 のタイトル（現行・過去）", () => {
    expect(categoryTitle("2026-2027", "j1")).toBe("J1 勝ち点推移グラフ・順位推移 2026–27｜Jリーグ｜TableTrace");
    expect(categoryTitle("2025", "j2")).toBe("J2 勝ち点推移グラフ・順位推移 2025｜Jリーグ｜TableTrace");
  });

  it("画面 3 のタイトル", () => {
    expect(clubTitle("浦和レッズ", "2026-2027", "j1")).toBe("浦和レッズ 勝ち点推移グラフ・順位推移 2026–27（J1）｜TableTrace");
  });

  it("ルートの layout の既定の title", () => {
    expect(layoutMetadata.title).toBe("TableTrace｜Jリーグ 勝ち点推移グラフ・順位推移");
  });

  it("セクションのページのタイトルは変わらない", () => {
    expect(sectionPageTitle("standings", "2026-2027", "j3")).toBe("J3 順位表 2026–27｜Jリーグ｜TableTrace");
  });

  it("画面 1 の見出し（h1）は変わらない", () => {
    window.history.replaceState(null, "", "/j1");
    const { container } = render(<CategoryPageBody data={getSeason("j1")} />);
    const head = container.querySelector<HTMLElement>(".category-page .page-top > .page-head")!;
    expect(within(head).getByRole("heading", { level: 1 }).textContent).toBe("J1 2026–27 勝ち点・順位推移");
  });

  it("フッターのサイトマップのリンク文字は変わらない", () => {
    const labels = footerGroups().flatMap((g) => g.links.map((l) => l.label));
    expect(labels).toContain("J1 勝ち点・順位推移");
    expect(labels.some((l) => l.includes("グラフ"))).toBe(false);
  });
});
