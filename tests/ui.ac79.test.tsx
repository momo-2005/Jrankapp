import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { FAVORITES_KEY } from "@/lib/favorites";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

// AC79：トップページの行き先
describe("AC79 トップページの行き先", () => {
  beforeEach(() => {
    replace.mockClear();
    window.localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("過去シーズンにだけいるクラブは飛ばし、現行シーズンの J2 にいる sendai のカテゴリへ router.replace で移る", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["old-club", "sendai", "kashima"]));
    render(<Home />);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(replace).toHaveBeenCalledWith("/j2");
  });

  it("登録順で最初のクラブのカテゴリへ移る（kashima が先なら J1）", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["kashima", "sendai"]));
    render(<Home />);
    expect(replace).toHaveBeenCalledWith("/j1");
  });

  it("J3 のクラブなら /j3 へ移る", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["matsumoto"]));
    render(<Home />);
    expect(replace).toHaveBeenCalledWith("/j3");
  });

  it("オブジェクトの組み込みの名前（constructor）の clubId は現行シーズンのクラブとして拾わない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["constructor", "sendai"]));
    render(<Home />);
    expect(replace).toHaveBeenCalledWith("/j2");
  });

  it("お気に入りが無いときは /j1 へ移る", () => {
    render(<Home />);
    expect(replace).toHaveBeenCalledWith("/j1");
  });

  it("JSON として読めないときは /j1 へ移る", () => {
    window.localStorage.setItem(FAVORITES_KEY, "{not json");
    render(<Home />);
    expect(replace).toHaveBeenCalledWith("/j1");
  });

  it("localStorage が読めない（例外）ときは /j1 へ移り、エラーにしない", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(() => render(<Home />)).not.toThrow();
    expect(replace).toHaveBeenCalledWith("/j1");
  });

  it("移るまでのあいだ「読み込み中…」と /j1 へのリンク「J1 の順位推移を見る」が出る", () => {
    render(<Home />);
    expect(screen.getByText("読み込み中…")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "J1 の順位推移を見る" })).toHaveAttribute("href", "/j1");
  });
});
