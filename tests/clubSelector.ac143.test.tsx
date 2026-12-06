import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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

const toggle = () => screen.getByRole("button", { name: /^表示するクラブ / });
const checkboxes = () => screen.queryAllByRole("checkbox", { name: /を表示$/ });

beforeEach(() => {
  window.history.replaceState(null, "", "/j1");
});
afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

// AC143：狭い画面のクラブ選択パネルを折りたたむ
describe("AC143 狭い画面のクラブ選択パネルを折りたたむ", () => {
  it("760px 未満：グラフの下に「表示するクラブ 20/20」（閉じている）があり、チェックボックスと全選択・全解除は出ていない", () => {
    expect(data.clubs).toHaveLength(20);
    setWidth(true);
    const { container } = render(<CategoryView data={data} />);
    expect(toggle()).toHaveTextContent("表示するクラブ 20/20");
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(toggle()).toHaveAttribute("aria-controls", container.querySelector(".club-selector")!.id);
    const chart = container.querySelector(".chart")!;
    expect(chart.compareDocumentPosition(toggle()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // hidden の中の要素は、役割で探しても見つからない（表示されていない）
    expect(checkboxes()).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "全選択" })).toBeNull();
    expect(screen.queryByRole("button", { name: "全解除" })).toBeNull();
  });

  it("押すと開き、1 クラブ外すと「19/20」、もう一度押すと閉じる", () => {
    setWidth(true);
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(checkboxes()).toHaveLength(20);
    expect(screen.getByRole("button", { name: "全選択" })).toBeVisible();
    fireEvent.click(checkboxes()[0]);
    expect(toggle()).toHaveTextContent("表示するクラブ 19/20");
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(checkboxes()).toHaveLength(0);
  });

  it("ページを開き直すと閉じた状態に戻る", () => {
    setWidth(true);
    render(<CategoryView data={data} />);
    fireEvent.click(toggle());
    cleanup();
    render(<CategoryView data={data} />);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(checkboxes()).toHaveLength(0);
  });

  it("760px 以上ではボタンが無く、パネルがいつも出ている", () => {
    setWidth(false);
    render(<CategoryView data={data} />);
    expect(screen.queryByRole("button", { name: /^表示するクラブ / })).toBeNull();
    expect(checkboxes()).toHaveLength(20);
    expect(screen.getByRole("button", { name: "全解除" })).toBeVisible();
  });

  it("globals.css：759px 以下では、開いていないパネルを CSS でも隠す（読み込んだ直後のちらつき防止）", () => {
    expect(css).toMatch(/@media \(max-width: 759px\) \{\s*\.club-selector:not\(\[data-open="true"\]\) \{\s*display: none;/);
  });
});
