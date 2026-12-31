import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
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
/** コメントを外した globals.css（760px 以上にも効くルールを探す） */
const plain = css.replace(/\/\*[\s\S]*?\*\//g, "");

// AC172：フッターのサイトマップを折りたたむ（spec「全画面共通：スマホの画面」のフェーズ 4）
describe("AC172 フッターのサイトマップを折りたたむ", () => {
  it("ボタン「サイトマップ」は aria-expanded=false で、aria-controls がサイトマップの nav を指す。閉じていてもリンクは HTML にある", () => {
    const { container } = render(<SiteFooterNav />);
    const button = screen.getByRole("button", { name: "サイトマップ" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    const navId = button.getAttribute("aria-controls")!;
    const nav = container.querySelector<HTMLElement>(`#${navId}`)!;
    expect(nav).toHaveAttribute("aria-label", "サイトマップ");
    expect(nav.querySelectorAll(".footer-nav-group")).toHaveLength(4);
    expect(within(nav).getAllByRole("link").length).toBeGreaterThan(0);
    expect(container.querySelector(".footer-sitemap")).toHaveAttribute("data-open", "false");
  });

  it("押すと開き（aria-expanded=true）、もう一度押すと閉じる", () => {
    const { container } = render(<SiteFooterNav />);
    const button = screen.getByRole("button", { name: "サイトマップ" });
    const wrapper = container.querySelector(".footer-sitemap")!;
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(wrapper).toHaveAttribute("data-open", "true");
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(wrapper).toHaveAttribute("data-open", "false");
  });

  it("開閉の状態は覚えない（描き直すと閉じている）", () => {
    const first = render(<SiteFooterNav />);
    fireEvent.click(screen.getByRole("button", { name: "サイトマップ" }));
    first.unmount();
    render(<SiteFooterNav />);
    expect(screen.getByRole("button", { name: "サイトマップ" })).toHaveAttribute("aria-expanded", "false");
  });

  it("globals.css：760px 以上はボタンを隠し、max-width: 759px の中ではボタンを出して、閉じている間だけ nav を隠す", () => {
    expect(plain).toMatch(/(^|\})\s*\.footer-nav-toggle\s*\{\s*display:\s*none;?\s*\}/);
    const rules = narrowRules(css);
    expect(rules.get(".footer-nav-toggle")).toMatch(/display:\s*flex/);
    expect(rules.get(".footer-nav-toggle")).toMatch(/min-height:\s*44px/);
    expect(rules.get('.footer-sitemap[data-open="false"] .footer-nav')).toMatch(/display:\s*none/);
  });
});
