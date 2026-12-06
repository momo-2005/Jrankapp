import { cleanup, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SiteHeader } from "@/components/SiteHeader";
import type { CupData } from "@/lib/types";

// AC111 カップ戦の入口（spec 4 章「`/cups`」「全画面共通：ヘッダーのナビゲーション」）

const nav = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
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

const { default: nextConfig } = await import("@/next.config");

/** ヘッダーのナビゲーションのリンクの文字の並び */
const navLinks = () => [...screen.getByRole("navigation", { name: "サイトのメニュー" }).querySelectorAll("a")].map((a) => a.textContent);

describe("AC111 カップ戦の入口", () => {
  it("/cups は /cups/emperors へ一時的にリダイレクトする", async () => {
    const redirects = await nextConfig.redirects!();
    expect(redirects).toContainEqual({ source: "/cups", destination: "/cups/emperors", permanent: false });
  });

  it("ヘッダーのナビゲーションの「カップ戦」のリンク先は /cups/emperors（J3 と「データを比較」の間）", () => {
    nav.pathname = "/j1";
    render(<SiteHeader />);
    expect(navLinks()).toEqual(["日程・結果", "J1", "J2", "J3", "カップ戦", "データを比較"]);
    expect(screen.getByRole("link", { name: "カップ戦" })).toHaveAttribute("href", "/cups/emperors");
    cleanup();
  });
});
