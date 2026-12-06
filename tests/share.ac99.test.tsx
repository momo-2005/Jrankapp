import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { ShareButton } from "@/components/ShareButton";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
// 散布図の「前季と比べる」（AC96）の前季のデータは無いものとする
vi.mock("@/lib/data", () => ({ getAnySeason: () => undefined, getPastSeasonsOf: () => [] }));

const toggle = () => screen.getByRole("button", { name: "共有" });
const list = () => screen.queryByRole("list", { name: "共有の方法" });

afterEach(() => {
  vi.restoreAllMocks();
});

// AC99：共有の一覧の開閉
describe("AC99 共有の一覧の開閉", () => {
  it("画面 1 の共有のボタンは aria-haspopup=true・aria-expanded=false で、一覧は出ていない。押すと開く", () => {
    window.history.replaceState(null, "", "/j1");
    render(<CategoryPageBody data={seasonFor("j1")} />);
    expect(toggle()).toHaveAttribute("aria-haspopup", "true");
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(list()).toBeNull();
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(list()).toBeInTheDocument();
    expect(toggle()).toHaveAttribute("aria-controls", list()!.id);
  });

  it("もう一度押すと閉じる", () => {
    render(<ShareButton />);
    fireEvent.click(toggle());
    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(list()).toBeNull();
  });

  it("一覧の外を押すと閉じ、一覧の中を押しても閉じない", () => {
    render(
      <div>
        <p>外</p>
        <ShareButton />
      </div>,
    );
    fireEvent.click(toggle());
    fireEvent.pointerDown(list()!);
    expect(list()).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByText("外"));
    expect(list()).toBeNull();
  });

  it("Esc キーで閉じ、ボタンにフォーカスが戻る", () => {
    render(<ShareButton />);
    fireEvent.click(toggle());
    screen.getByRole("button", { name: "リンクをコピー" }).focus();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(list()).toBeNull();
    expect(toggle()).toHaveFocus();
  });

  it("項目を選ぶと閉じ、ボタンにフォーカスが戻る", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    render(<ShareButton />);
    fireEvent.click(toggle());
    fireEvent.click(screen.getByRole("button", { name: "LINE で送る" }));
    expect(list()).toBeNull();
    expect(toggle()).toHaveFocus();
  });

  it("CSS で .share-menu は position: absolute（下の本文を動かさない）", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    expect(css.match(/\n\.share-menu\s*\{([^}]*)\}/)?.[1]).toMatch(/position:\s*absolute;/);
  });
});
