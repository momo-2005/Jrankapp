import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { SeasonData } from "@/lib/types";
import { narrowRules } from "./mobileCss";
import { FIXTURES } from "./uiFixture";

vi.mock("@/lib/data", () => {
  const CURRENT: Record<string, SeasonData> = { j1: FIXTURES.j1, j2: FIXTURES.j2, j3: FIXTURES.j3 };
  return { getSeason: (c: string) => CURRENT[c], getPastSeason: () => undefined };
});

const { SiteFooterNav } = await import("@/components/SiteFooterNav");
const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
/** コメントを外した globals.css */
const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");

// AC172：フッターのサイトマップはいつも開いている（spec「全画面共通：スマホの画面」のフェーズ 4。2026-12-31 に改訂）
describe("AC172 フッターのサイトマップはいつも開いている", () => {
  it("開閉のボタン「サイトマップ」は無く、サイトマップの nav に 4 つのまとまりとリンクがある", () => {
    const { container } = render(<SiteFooterNav />);
    expect(screen.queryByRole("button", { name: "サイトマップ" })).toBeNull();
    const nav = screen.getByRole("navigation", { name: "サイトマップ" });
    expect(nav.querySelectorAll(".footer-nav-group")).toHaveLength(4);
    expect(within(nav).getAllByRole("link").length).toBeGreaterThan(0);
    expect(container.querySelector(".footer-sitemap, .footer-nav-toggle, [aria-expanded]")).toBeNull();
  });

  it("globals.css：サイトマップを隠すルールは無く、760px 未満では 2 列", () => {
    expect(plain).not.toMatch(/footer-nav-toggle|footer-sitemap/);
    expect(narrowRules(css).get(".footer-nav")).toMatch(/grid-template-columns:\s*repeat\(2,/);
    for (const [selector, body] of narrowRules(css)) {
      if (selector.includes("footer-nav")) expect(body).not.toMatch(/display:\s*none/);
    }
  });
});
