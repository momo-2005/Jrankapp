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
  it("「共有」の右に、読み上げ名「X でポスト」「LINE で送る」のボタンがこの順に並ぶ", () => {
    render(<ShareButton />);
    const buttons = screen.getAllByRole("button");
    expect(buttons[0]).toHaveTextContent("共有");
    expect(buttons.slice(1).map((b) => b.getAttribute("aria-label"))).toEqual(["X でポスト", "LINE で送る"]);
    expect(screen.getByRole("button", { name: "X でポスト" })).toBe(buttons[1]);
    expect(screen.getByRole("button", { name: "LINE で送る" })).toBe(buttons[2]);
  });

  it("X・LINE のボタンは文字が無く、aria-hidden の SVG のアイコンだけで、title は読み上げ名と同じ", () => {
    render(<ShareButton />);
    for (const name of ["X でポスト", "LINE で送る"]) {
      const button = screen.getByRole("button", { name });
      expect(button.textContent).toBe("");
      expect(button).toHaveAttribute("title", name);
      expect(button.children).toHaveLength(1);
      const svg = button.children[0];
      expect(svg.tagName.toLowerCase()).toBe("svg");
      expect(svg).toHaveAttribute("aria-hidden", "true");
    }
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
