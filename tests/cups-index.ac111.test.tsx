import { cleanup, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { PageSidebarLayout } from "@/components/PageSidebarLayout";
import type { CupData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

// AC111 カップ戦の一覧とサイドバー（spec 4 章「カップ戦の一覧ページ」「全画面共通：サイドバー」）

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

const empty = (cup: CupData["cup"], season: string): CupData => ({
  cup,
  season,
  updatedAt: "2026-11-20T00:00:00.000Z",
  teams: [],
  matches: [],
});
const DATA: Record<string, CupData> = {
  "emperors:2026": empty("emperors", "2026"),
  "emperors:2025": empty("emperors", "2025"),
  "levain:2026-2027": empty("levain", "2026-2027"),
  "acle:2026-2027": empty("acle", "2026-2027"),
  "acl2:2026-2027": empty("acl2", "2026-2027"),
};
vi.mock("@/lib/cupData", () => ({
  getCupData: (cup: string, season: string) => DATA[`${cup}:${season}`],
  getClubEntries: () => [],
}));

const cupsPage = await import("@/app/cups/page");
const cupPage = await import("@/app/cups/[cupId]/page");
const settingsPage = await import("@/app/settings/page");

const params = <T extends object>(p: T) => ({ params: Promise.resolve(p) }) as never;

/** サイドバーのページへの入口（対戦表・カップ戦・データを比較・設定）の並び */
const navLinks = () => {
  const group = screen.getByRole("link", { name: "対戦表" }).closest(".nav-group")!;
  return [...group.querySelectorAll("a")].map((a) => a.textContent);
};

describe("AC111 カップ戦の一覧とサイドバー", () => {
  it("/cups に見出し「カップ戦」と 4 大会の小見出しがこの順で出て、天皇杯の下に今季・2025 のリンクがある", () => {
    render(cupsPage.default());

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("カップ戦");
    const sections = screen.getAllByRole("region");
    expect(sections.map((s) => within(s).getByRole("heading", { level: 2 }).textContent)).toEqual([
      "天皇杯",
      "ルヴァンカップ",
      "ACLE",
      "ACL2",
    ]);
    const emperors = within(sections[0]).getAllByRole("link");
    expect(emperors.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["2026（今季）", "/cups/emperors"],
      ["2025", "/cups/emperors/seasons/2025"],
    ]);
    expect(cupsPage.metadata.title).toBe("カップ戦｜TableTrace");
  });

  it("サイドバーの「対戦表」と「データを比較」の間に /cups へのリンク「カップ戦」がある", () => {
    render(cupsPage.default());
    expect(navLinks()).toEqual(["対戦表", "カップ戦", "データを比較", "設定"]);
    expect(screen.getByRole("link", { name: "カップ戦" })).toHaveAttribute("href", "/cups");
  });

  it("/cups と画面 6 では「カップ戦」に aria-current=\"page\" が付く", async () => {
    render(cupsPage.default());
    expect(screen.getByRole("link", { name: "カップ戦" })).toHaveAttribute("aria-current", "page");
    cleanup();

    render(await cupPage.default(params({ cupId: "emperors" })));
    expect(screen.getByRole("link", { name: "カップ戦" })).toHaveAttribute("aria-current", "page");
  });

  it("画面 1・3・4・5・ホームページ・設定ページでは「カップ戦」のリンクがあり、aria-current は付かない", () => {
    const pages = [
      () => render(<CategoryView data={seasonFor("j1")} />),
      () => render(<PageSidebarLayout season="2026-2027" category="j1" sections={["chart"]}><p>本文</p></PageSidebarLayout>),
      () => render(<PageSidebarLayout season="2026-2027" category="j1" sections={["chart"]} resultsCurrent><p>本文</p></PageSidebarLayout>),
      () => render(<CompareSidebarLayout><p>本文</p></CompareSidebarLayout>),
      () => render(<CompareSidebarLayout compareCurrent={false} homeCurrent><p>本文</p></CompareSidebarLayout>),
      () => render(settingsPage.default()),
    ];
    for (const open of pages) {
      open();
      const link = screen.getByRole("link", { name: "カップ戦" });
      expect(link).toHaveAttribute("href", "/cups");
      expect(link).not.toHaveAttribute("aria-current");
      cleanup();
    }
  });
});
