import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ShareButton } from "@/components/ShareButton";

const TITLE = "J2 勝ち点・順位推移｜TableTrace";

beforeEach(() => {
  window.history.replaceState(null, "", "/j2?view=rank&clubs=j2aa,j2bb");
  document.title = TITLE;
});
afterEach(() => {
  vi.restoreAllMocks();
});

// AC87：X・LINE で共有
describe("AC87 X・LINE で共有", () => {
  it("「共有」の右に「X でポスト」「LINE で送る」がこの順に並ぶ", () => {
    render(<ShareButton />);
    const names = screen.getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["共有", "X でポスト", "LINE で送る"]);
  });

  it("「X でポスト」はタイトルと今の URL を符号化した投稿画面を新しいタブで開く", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<ShareButton />);

    fireEvent.click(screen.getByRole("button", { name: "X でポスト" }));

    const url = "http://localhost:3000/j2?view=rank&clubs=j2aa,j2bb";
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(
      `https://x.com/intent/post?text=${encodeURIComponent(TITLE)}&url=${encodeURIComponent(url)}`,
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("「LINE で送る」は今の URL を符号化した共有画面を新しいタブで開く", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<ShareButton />);

    fireEvent.click(screen.getByRole("button", { name: "LINE で送る" }));

    expect(open).toHaveBeenCalledWith(
      `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent("http://localhost:3000/j2?view=rank&clubs=j2aa,j2bb")}`,
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("画面を開いたあとに URL が変わっていたら、押したときの URL を使う", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<ShareButton />);
    window.history.replaceState(null, "", "/j2?view=gap&clubs=j2cc");

    fireEvent.click(screen.getByRole("button", { name: "LINE で送る" }));

    expect(open).toHaveBeenCalledWith(
      `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent("http://localhost:3000/j2?view=gap&clubs=j2cc")}`,
      "_blank",
      "noopener,noreferrer",
    );
  });
});
