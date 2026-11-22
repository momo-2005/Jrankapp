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

/** 共有のボタンで一覧を開く */
const openMenu = () => fireEvent.click(screen.getByRole("button", { name: "共有" }));

// AC87：共有の一覧の X・LINE
describe("AC87 共有の一覧の X・LINE", () => {
  it("文字の無い共有のボタンが 1 つだけあり、X・LINE は一覧を開くまで無い", () => {
    render(<ShareButton />);
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);
    const toggle = buttons[0];
    expect(toggle).toHaveAccessibleName("共有");
    expect(toggle).toHaveAttribute("title", "共有");
    expect(toggle.textContent).toBe("");
    expect(toggle.children).toHaveLength(1);
    expect(toggle.children[0].tagName.toLowerCase()).toBe("svg");
    expect(toggle.children[0]).toHaveAttribute("aria-hidden", "true");
    expect(screen.queryByRole("button", { name: "X でポスト" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "LINE で送る" })).not.toBeInTheDocument();
  });

  it("一覧には「X でポスト」「LINE で送る」「リンクをコピー」がこの順に並び、アイコンは aria-hidden", () => {
    render(<ShareButton />);
    openMenu();
    const list = screen.getByRole("list", { name: "共有の方法" });
    const items = [...list.querySelectorAll("button")];
    expect(items.map((b) => b.textContent)).toEqual(["X でポスト", "LINE で送る", "リンクをコピー"]);
    for (const item of items) expect(item.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("「X でポスト」はタイトルと今の URL を符号化した投稿画面を新しいタブで開く", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    render(<ShareButton />);
    openMenu();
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
    openMenu();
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
    openMenu();
    fireEvent.click(screen.getByRole("button", { name: "LINE で送る" }));

    expect(open).toHaveBeenCalledWith(
      `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent("http://localhost:3000/j2?view=gap&clubs=j2cc")}`,
      "_blank",
      "noopener,noreferrer",
    );
  });
});
