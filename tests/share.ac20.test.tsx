import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SHARE_STATUS_MS, ShareButton } from "@/components/ShareButton";

const setNavigator = (key: "share" | "clipboard", value: unknown) =>
  Object.defineProperty(window.navigator, key, { value, configurable: true, writable: true });

const click = async () => {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "共有" }));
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

// AC20：共有ボタン
describe("AC20 共有ボタン", () => {
  it("navigator.share があれば、今の URL（クエリ込み）とページのタイトルで呼ぶ", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    setNavigator("share", share);
    setNavigator("clipboard", { writeText });
    render(<ShareButton />);

    await click();

    expect(share).toHaveBeenCalledWith({
      title: "J2 勝ち点・順位推移｜TableTrace",
      url: "http://localhost:3000/j2?view=rank&clubs=j2aa,j2bb",
    });
    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("navigator.share が無ければ URL をコピーし、「リンクをコピーしました」を 3 秒出す", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator("clipboard", { writeText });
    render(<ShareButton />);

    await click();

    expect(writeText).toHaveBeenCalledWith("http://localhost:3000/j2?view=rank&clubs=j2aa,j2bb");
    expect(screen.getByRole("status")).toHaveTextContent("リンクをコピーしました");
    act(() => {
      vi.advanceTimersByTime(SHARE_STATUS_MS);
    });
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("コピーに失敗したら「コピーできませんでした」", async () => {
    setNavigator("clipboard", { writeText: vi.fn().mockRejectedValue(new Error("denied")) });
    render(<ShareButton />);

    await click();

    expect(screen.getByRole("status")).toHaveTextContent("コピーできませんでした");
  });

  it("navigator.share が AbortError で終わったら何も出さず、コピーもしない", async () => {
    const writeText = vi.fn();
    setNavigator("share", vi.fn().mockRejectedValue(new DOMException("closed", "AbortError")));
    setNavigator("clipboard", { writeText });
    render(<ShareButton />);

    await click();

    expect(writeText).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("");
  });

  it("navigator.share が AbortError 以外で終わったら URL をコピーする", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator("share", vi.fn().mockRejectedValue(new DOMException("no", "NotAllowedError")));
    setNavigator("clipboard", { writeText });
    render(<ShareButton />);

    await click();

    expect(writeText).toHaveBeenCalledWith("http://localhost:3000/j2?view=rank&clubs=j2aa,j2bb");
    expect(screen.getByRole("status")).toHaveTextContent("リンクをコピーしました");
  });
});
