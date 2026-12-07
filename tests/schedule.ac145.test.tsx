import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SeasonData } from "@/lib/types";
import { FIXTURES } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/schedule" }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

const data = vi.hoisted(() => ({ current: {} as Record<string, SeasonData> }));
vi.mock("@/lib/data", () => ({
  getSeason: (c: string) => data.current[c],
  getAllSeasons: () => Object.values(data.current),
  getPastSeason: () => undefined,
}));
data.current = { j1: FIXTURES.j1, j2: FIXTURES.j2, j3: FIXTURES.j3 };

const { default: SchedulePage, metadata } = await import("@/app/schedule/page");
const { SiteHeader } = await import("@/components/SiteHeader");
const { footerGroups } = await import("@/lib/footerNav");

const open = async () => render(await SchedulePage({ searchParams: Promise.resolve({}) } as never));

// AC145：日程・結果のページ
describe("AC145 日程・結果のページ", () => {
  it("h1 は「日程・結果」の 1 つだけで、見出しの行の中にカレンダーと並ぶ。その後ろに日付の切り替え・試合の一覧", async () => {
    const { container } = await open();
    expect(screen.getAllByRole("heading", { level: 1 }).map((h) => h.textContent)).toEqual(["日程・結果"]);
    const head = container.querySelector<HTMLElement>(".home-head")!;
    expect(within(head).getByRole("heading", { level: 1 })).toHaveTextContent("日程・結果");
    expect(within(head).getByRole("button", { name: "カレンダー" })).toBeInTheDocument();
    const order = [head, screen.getByRole("navigation", { name: "日付の切り替え" }), screen.getByRole("heading", { level: 2, name: /の試合$/ })];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(container.querySelector(".home-categories")).toBeNull();
  });

  it("title・description・正規の URL", () => {
    expect(metadata.title).toBe("日程・結果｜TableTrace");
    expect(metadata.description).toBe("J1・J2・J3 とカップ戦の、日ごとの試合の予定と結果。お気に入りクラブの試合を一番上に出します。");
    expect(metadata.alternates?.canonical).toBe("/schedule");
  });

  it("ヘッダーのナビゲーションとフッターのサイトマップの「日程・結果」は /schedule", () => {
    render(<SiteHeader />);
    const link = within(screen.getByRole("navigation", { name: "サイトのメニュー" })).getByRole("link", { name: "日程・結果" });
    expect(link).toHaveAttribute("href", "/schedule");
    expect(link).toHaveAttribute("aria-current", "page");
    const others = footerGroups().find((g) => g.title === "ほかのページ")!;
    expect(others.links.find((l) => l.label === "日程・結果")?.href).toBe("/schedule");
  });
});
