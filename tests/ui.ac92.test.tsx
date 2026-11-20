import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen } from "@testing-library/react";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { ResultsPageBody } from "@/components/ResultsPageBody";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/j1",
}));

const j1 = seasonFor("j1");
const sidebar = () => screen.getByRole("navigation", { name: "サイトのメニュー" });
/** サイドバーで「選んでいる項目」になっているものの文字 */
const currentItems = () =>
  [...sidebar().querySelectorAll('.nav-item[aria-current="page"], .nav-item[aria-selected="true"]')].map((el) =>
    el.textContent?.trim(),
  );

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rule = (body: string, selector: string) =>
  [...body.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => m[1].split(",").map((x) => x.trim()).includes(selector))
    .map((m) => m[2])
    .join("\n");

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
});

// AC92：サイドバーの選んでいる項目の背景
describe("AC92 サイドバーの選んでいる項目の背景", () => {
  const pages: [string, string, () => ReactElement][] = [
    ["画面 1（?section=standings）", "順位表", () => <CategoryView data={j1} />],
    ["画面 5", "対戦表", () => <ResultsPageBody data={j1} />],
    [
      "画面 4",
      "データを比較",
      () => (
        <CompareSidebarLayout>
          <p>比較</p>
        </CompareSidebarLayout>
      ),
    ],
    [
      "ホームページ",
      "日程・結果",
      () => (
        <CompareSidebarLayout compareCurrent={false} homeCurrent>
          <p>日程・結果</p>
        </CompareSidebarLayout>
      ),
    ],
  ];

  it.each(pages)("%s：選んでいる項目は「%s」だけ", (_name, label, page) => {
    window.history.replaceState(null, "", "/j1?section=standings");
    render(page());
    expect(currentItems()).toEqual([label]);
  });

  it("--nav-current はライト #e2e5de・ダーク #363e38", () => {
    const root = rule(css, ":root");
    expect(root).toMatch(/--nav-current:\s*#e2e5de;/);
    const dark = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"));
    expect(dark).toMatch(/--nav-current:\s*#363e38;/);
  });

  it("選んでいる項目（aria-current=page・aria-selected=true）は --nav-current の背景で太字", () => {
    for (const selector of ['.nav-item[aria-current="page"]', '.nav-item[aria-selected="true"]']) {
      const body = rule(css, selector);
      expect(body).toMatch(/background:\s*var\(--nav-current\);/);
      expect(body).toMatch(/font-weight:\s*700;/);
    }
  });

  it("ホバーの背景は選んでいる項目には当たらない", () => {
    expect(css).toMatch(
      /\.nav-item:not\(\[aria-current="page"\]\):not\(\[aria-selected="true"\]\):hover\s*\{\s*background:\s*var\(--surface-muted\);/,
    );
    expect(css).not.toMatch(/\.nav-item:hover\s*\{/);
  });
});
