import { cleanup, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { PageSidebarLayout } from "@/components/PageSidebarLayout";
import type { CupData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

// AC111 カップ戦の入口とサイドバー（spec 4 章「`/cups`」「全画面共通：サイドバー」）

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
  "acle:2024-2025": empty("acle", "2024-2025"),
  "levain:2026-2027": empty("levain", "2026-2027"),
  "acle:2026-2027": empty("acle", "2026-2027"),
  "acl2:2026-2027": empty("acl2", "2026-2027"),
};
vi.mock("@/lib/cupData", () => ({
  getCupData: (cup: string, season: string) => DATA[`${cup}:${season}`],
  getClubEntries: () => [],
}));

const cupPage = await import("@/app/cups/[cupId]/page");
const pastCupPage = await import("@/app/cups/[cupId]/seasons/[season]/page");
const { default: nextConfig } = await import("@/next.config");
const settingsPage = await import("@/app/settings/page");

const params = <T extends object>(p: T) => ({ params: Promise.resolve(p) }) as never;

/** サイドバーのページへの入口（対戦表・カップ戦・データを比較・設定）の並び */
const navLinks = () => {
  const group = screen.getByRole("link", { name: "対戦表" }).closest(".nav-group")!;
  return [...group.querySelectorAll("a")].map((a) => a.textContent);
};

describe("AC111 カップ戦の入口とサイドバー", () => {
  it("/cups は /cups/emperors へ一時的にリダイレクトする", async () => {
    const redirects = await nextConfig.redirects!();
    expect(redirects).toContainEqual({ source: "/cups", destination: "/cups/emperors", permanent: false });
  });

  it("サイドバーの「対戦表」と「データを比較」の間に /cups/emperors へのリンク「カップ戦」がある", async () => {
    render(await cupPage.default(params({ cupId: "emperors" })));
    expect(navLinks()).toEqual(["対戦表", "カップ戦", "データを比較", "設定"]);
    expect(screen.getByRole("link", { name: "カップ戦" })).toHaveAttribute("href", "/cups/emperors");
  });

  it("画面 6 では、現行シーズンでも過去シーズンでも「カップ戦」に aria-current=\"page\" が付く", async () => {
    render(await cupPage.default(params({ cupId: "emperors" })));
    expect(screen.getByRole("link", { name: "カップ戦" })).toHaveAttribute("aria-current", "page");
    cleanup();

    render(await pastCupPage.default(params({ cupId: "acle", season: "2024-2025" })));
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
      expect(link).toHaveAttribute("href", "/cups/emperors");
      expect(link).not.toHaveAttribute("aria-current");
      cleanup();
    }
  });
});
