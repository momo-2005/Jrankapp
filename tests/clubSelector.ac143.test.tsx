import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { getSeason } from "@/lib/data";
import { NARROW_QUERY } from "@/lib/media";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/j1" }));

const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** 実データの J1（20 クラブ） */
const data = getSeason("j1");

function setWidth(narrow: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({ matches: narrow && query === NARROW_QUERY, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

const checkboxes = () => screen.queryAllByRole("checkbox", { name: /を表示$/ });

beforeEach(() => {
  window.history.replaceState(null, "", "/j1");
});
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

// AC143：狭い画面のクラブ選択パネルを折りたたむ（AC167 に置きかわった。760px 未満は tests/mobile.ac167.test.tsx）
describe("AC143 狭い画面のクラブ選択パネルを折りたたむ（残る部分）", () => {
  it("760px 以上ではボタンが無く、パネルがいつも出ている", () => {
    setWidth(false);
    render(<CategoryView data={data} />);
    expect(screen.queryByRole("button", { name: /^表示するクラブ / })).toBeNull();
    expect(checkboxes()).toHaveLength(20);
    expect(screen.getByRole("button", { name: "全解除" })).toBeVisible();
  });

  it("globals.css：759px 以下では、グラフの横のパネルを CSS でも隠す（読み込んだ直後のちらつき防止。AC167）", () => {
    expect(css).toMatch(/@media \(max-width: 759px\) \{\s*\.club-selector \{\s*display: none;/);
  });
});
