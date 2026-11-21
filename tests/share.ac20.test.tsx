import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SHARE_STATUS_MS, ShareButton } from "@/components/ShareButton";

const setNavigator = (key: "share" | "clipboard", value: unknown) =>
  Object.defineProperty(window.navigator, key, { value, configurable: true, writable: true });

const URL_NOW = "http://localhost:3000/j2?view=rank&clubs=j2aa,j2bb";

/** 共有のボタンで一覧を開き、項目を押す */
const choose = async (name: string) => {
  fireEvent.click(screen.getByRole("button", { name: "共有" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
};

beforeEach(() => {
  window.history.replaceState(null, "", "/j2?view=rank&clubs=j2aa,j2bb");
  document.title = "J2 勝ち点・順位推移｜TableTrace";
});
afterEach(() => {
  setNavigator("share", undefined);
  setNavigator("clipboard", undefined);
  vi.useRealTimers();
});

// AC20：共有の一覧のリンクのコピーと OS の共有メニュー
describe("AC20 共有の一覧のリンクのコピーと OS の共有メニュー", () => {
  it("「リンクをコピー」で今の URL をコピーし、「リンクをコピーしました」を 3 秒出して、一覧を閉じる", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator("clipboard", { writeText });
    render(<ShareButton />);

    await choose("リンクをコピー");

    expect(writeText).toHaveBeenCalledWith(URL_NOW);
    expect(screen.getByRole("status")).toHaveTextContent("リンクをコピーしました");
    expect(screen.queryByRole("list", { name: "共有の方法" })).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(SHARE_STATUS_MS);
    });
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("コピーに失敗したら「コピーできませんでした」", async () => {
    setNavigator("clipboard", { writeText: vi.fn().mockRejectedValue(new Error("denied")) });
    render(<ShareButton />);

    await choose("リンクをコピー");

    expect(screen.getByRole("status")).toHaveTextContent("コピーできませんでした");
  });

  it("navigator.share があれば「その他の方法で共有」があり、今の URL（クエリ込み）とページのタイトルで呼ぶ", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    setNavigator("share", share);
    setNavigator("clipboard", { writeText });
    render(<ShareButton />);

    await choose("その他の方法で共有");

    expect(share).toHaveBeenCalledWith({ title: "J2 勝ち点・順位推移｜TableTrace", url: URL_NOW });
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("navigator.share が無ければ「その他の方法で共有」は無い", () => {
    render(<ShareButton />);
    fireEvent.click(screen.getByRole("button", { name: "共有" }));
    expect(screen.getByRole("list", { name: "共有の方法" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "その他の方法で共有" })).not.toBeInTheDocument();
  });

  it("navigator.share が AbortError で終わったら何も出さず、コピーもしない", async () => {
    const writeText = vi.fn();
    setNavigator("share", vi.fn().mockRejectedValue(new DOMException("closed", "AbortError")));
    setNavigator("clipboard", { writeText });
    render(<ShareButton />);

    await choose("その他の方法で共有");

    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("navigator.share が AbortError 以外で終わったら URL をコピーする", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator("share", vi.fn().mockRejectedValue(new DOMException("no", "NotAllowedError")));
    setNavigator("clipboard", { writeText });
    render(<ShareButton />);

    await choose("その他の方法で共有");

    expect(writeText).toHaveBeenCalledWith(URL_NOW);
    expect(screen.getByRole("status")).toHaveTextContent("リンクをコピーしました");
  });
});
