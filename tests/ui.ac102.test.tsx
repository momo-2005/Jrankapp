import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { PageSidebarLayout } from "@/components/PageSidebarLayout";
import { THEME_KEY, THEME_SCRIPT } from "@/lib/theme";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const settingsPage = await import("@/app/settings/page");
const root = document.documentElement;

beforeEach(() => {
  window.localStorage.clear();
  root.removeAttribute("data-theme");
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  window.localStorage.clear();
  root.removeAttribute("data-theme");
});

const sidebar = () => document.querySelector<HTMLElement>(".site-sidebar-menu")!;

// AC102：設定ページとテーマ
describe("AC102 設定ページとテーマ", () => {
  it("サイドバーの「データを比較」の下に /settings への「設定」がある（画面 1・3・4・5・ホームページ）", () => {
    const views = [
      () => render(<CategoryView data={seasonFor("j1")} />),
      () => render(<PageSidebarLayout season="2026-2027" category="j1" sections={["chart"]}><p>本文</p></PageSidebarLayout>),
      () => render(<PageSidebarLayout season="2026-2027" category="j1" sections={["chart"]} resultsCurrent><p>本文</p></PageSidebarLayout>),
      () => render(<CompareSidebarLayout><p>本文</p></CompareSidebarLayout>),
      () => render(<CompareSidebarLayout compareCurrent={false} homeCurrent><p>本文</p></CompareSidebarLayout>),
    ];
    for (const view of views) {
      const { unmount } = view();
      const settings = within(sidebar()).getByRole("link", { name: "設定" });
      expect(settings).toHaveAttribute("href", "/settings");
      expect(settings).not.toHaveAttribute("aria-current");
      const compare = within(sidebar()).getByRole("link", { name: "データを比較" });
      expect(compare.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      unmount();
    }
  });

  it("設定ページ：見出し「設定」「表示」、テーマの radiogroup。「設定」が今いるページ。title は「設定｜TableTrace」", () => {
    render(settingsPage.default());
    expect(screen.getByRole("heading", { level: 1, name: "設定" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "表示" })).toBeInTheDocument();
    const group = screen.getByRole("radiogroup", { name: "テーマ" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.closest("label")!.textContent)).toEqual(["端末の設定に合わせる", "ライト", "ダーク"]);
    expect(within(group).getByRole("radio", { name: "端末の設定に合わせる" })).toBeChecked();
    expect(within(sidebar()).getByRole("link", { name: "設定" })).toHaveAttribute("aria-current", "page");
    expect(settingsPage.metadata.title).toBe("設定｜TableTrace");
  });

  it("選ぶとすぐに data-theme と jrank:theme が変わり、端末に合わせると両方消える", () => {
    render(settingsPage.default());
    fireEvent.click(screen.getByRole("radio", { name: "ダーク" }));
    expect(root).toHaveAttribute("data-theme", "dark");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("dark");
    expect(screen.getByRole("radio", { name: "ダーク" })).toBeChecked();

    fireEvent.click(screen.getByRole("radio", { name: "ライト" }));
    expect(root).toHaveAttribute("data-theme", "light");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("light");

    fireEvent.click(screen.getByRole("radio", { name: "端末の設定に合わせる" }));
    expect(root).not.toHaveAttribute("data-theme");
    expect(window.localStorage.getItem(THEME_KEY)).toBeNull();
  });

  it("jrank:theme が dark のときに開くと「ダーク」が選ばれている", () => {
    window.localStorage.setItem(THEME_KEY, "dark");
    render(settingsPage.default());
    expect(screen.getByRole("radio", { name: "ダーク" })).toBeChecked();
  });

  it("head のスクリプトは light・dark のときだけ data-theme を付ける", () => {
    for (const [stored, expected] of [["dark", "dark"], ["light", "light"], ["blue", null], [null, null]] as const) {
      root.removeAttribute("data-theme");
      window.localStorage.clear();
      if (stored) window.localStorage.setItem(THEME_KEY, stored);
      new Function(THEME_SCRIPT)();
      expect(root.getAttribute("data-theme")).toBe(expected);
    }
  });

  it("app/layout.tsx：<html> に suppressHydrationWarning、<head> にテーマのスクリプト", () => {
    const layout = readFileSync(path.join(process.cwd(), "app/layout.tsx"), "utf8");
    expect(layout).toMatch(/<html lang="ja" suppressHydrationWarning>/);
    expect(layout).toMatch(/<head>\s*<script dangerouslySetInnerHTML=\{\{ __html: THEME_SCRIPT \}\} \/>\s*<\/head>/);
  });

  it("globals.css：@media のダークの指定はどれも :root:not([data-theme=light]) で始まり、同じ中身が :root[data-theme=dark] でも書かれている", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const head = "@media (prefers-color-scheme: dark) {";
    const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2].replace(/\s+/g, " ").trim() }));
    let at = css.indexOf(head);
    let checked = 0;
    while (at >= 0) {
      let depth = 1;
      let i = at + head.length;
      for (; depth > 0; i++) depth += css[i] === "{" ? 1 : css[i] === "}" ? -1 : 0;
      const inner = css.slice(at + head.length, i - 1);
      for (const m of inner.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
        const sels = m[1].trim().split(",").map((x) => x.trim());
        for (const sel of sels) {
          expect(sel === ':root:not([data-theme="light"])' || sel.startsWith(':where(:root:not([data-theme="light"])) ')).toBe(true);
        }
        const darkSel = sels
          .map((x) => x.replace(':root:not([data-theme="light"])', ':root[data-theme="dark"]'))
          .join(",\n");
        const body = m[2].replace(/\s+/g, " ").trim();
        const twin = rules.find((r) => r.sel.split(",").map((x) => x.trim()).join(",\n") === darkSel && r.body === body);
        expect(twin, darkSel).toBeDefined();
        checked++;
      }
      at = css.indexOf(head, i);
    }
    expect(checked).toBeGreaterThan(10);
    expect(css).toMatch(/:root\[data-theme="dark"\]\s*\{[^}]*--bg: #141616;[^}]*--nav-current: #363e38;/);
    expect(css).toMatch(/:where\(:root\[data-theme="dark"\]\) \.club-bar\s*\{\s*background: var\(--club-dark\);/);
    expect(css).toMatch(/:root\[data-theme="light"\]\s*\{\s*color-scheme: light;/);
    expect(css).toMatch(/:root\[data-theme="dark"\]\s*\{\s*color-scheme: dark;/);
  });
});
