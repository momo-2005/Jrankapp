import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BackToCategoryLink } from "@/components/BackToCategoryLink";
import { CategoryView } from "@/components/CategoryView";
import { lastQueryKey, parseViewState, serializeViewState } from "@/lib/viewState";
import { seasonFor } from "./uiFixture";

const linesIn = (container: HTMLElement) =>
  [...container.querySelectorAll(".club-line")]
    .map((el) => [...el.classList].find((c) => c.startsWith("club-line-"))!.replace("club-line-", ""))
    .sort();
const lineOpacity = (container: HTMLElement, clubId: string) =>
  container.querySelector(`.club-line-${clubId} path, path.club-line-${clubId}`)?.getAttribute("stroke-opacity");
const openAt = (query: string) => window.history.replaceState(null, "", `/j1${query}`);

// AC11：?view=rank&clubs=a,b&focus=a で開くと、順位推移・a と b の線だけ・a の強調固定で表示される。
//       操作すると URL のクエリが書き換わり（省略時の値は省く）、知らない値は無視。戻るリンクは最後のクエリへ
describe("AC11 状態の URL 保持", () => {
  const data = seasonFor("j1");
  const ids = data.clubs.map((c) => c.clubId);

  it("クエリどおりの状態で表示される", () => {
    openAt("?view=rank&clubs=j1aa,j1cc&focus=j1aa");
    const { container } = render(<CategoryView data={data} />);
    expect(screen.getByRole("tab", { name: "順位推移" })).toHaveAttribute("aria-selected", "true");
    expect(linesIn(container)).toEqual(["j1aa", "j1cc"]);
    expect(screen.getByRole("checkbox", { name: "J1BB クラブを表示" })).not.toBeChecked();
    expect(lineOpacity(container, "j1aa")).toBe("1");
    expect(lineOpacity(container, "j1cc")).toBe("0.15");
  });

  it("操作するとクエリが書き換わり、省略時の値に戻るとクエリが消える。履歴は増えない", () => {
    openAt("");
    const historyLength = window.history.length;
    const { container } = render(<CategoryView data={data} />);

    fireEvent.click(screen.getByRole("tab", { name: "順位推移" }));
    expect(window.location.search).toBe("?view=rank");

    fireEvent.click(screen.getByRole("checkbox", { name: "J1BB クラブを表示" }));
    expect(window.location.search).toBe("?view=rank&clubs=j1aa,j1cc,j1dd");

    fireEvent.click(container.querySelector(".end-label-j1cc")!);
    expect(window.location.search).toBe("?view=rank&clubs=j1aa,j1cc,j1dd&focus=j1cc");

    fireEvent.click(screen.getByRole("button", { name: "全解除" }));
    expect(window.location.search).toBe("?view=rank&clubs=");

    fireEvent.click(screen.getByRole("button", { name: "全選択" }));
    fireEvent.click(screen.getByRole("tab", { name: "勝ち点推移" }));
    expect(window.location.search).toBe("");
    expect(window.location.pathname).toBe("/j1");
    expect(window.history.length).toBe(historyLength);
  });

  it("知らない値は無視する", () => {
    expect(parseViewState("?view=bar&clubs=j1aa,nope,j2aa&focus=nope", ids)).toEqual({
      mode: "points",
      selected: new Set(["j1aa"]),
      pinned: null,
      table: "all",
    });
    // 非表示のクラブの固定は無視
    expect(parseViewState("?clubs=j1aa&focus=j1bb", ids).pinned).toBeNull();
    // clubs が無ければ全選択、空なら全解除
    expect(parseViewState("", ids).selected).toEqual(new Set(ids));
    expect(parseViewState("?clubs=", ids).selected).toEqual(new Set());
  });

  it("読み込んだ状態を書き戻すと同じクエリになる（全選択・勝ち点推移・固定なしは省略）", () => {
    const query = "?view=rank&clubs=j1aa,j1cc&focus=j1aa";
    expect(serializeViewState(parseViewState(query, ids), ids)).toBe(query);
    expect(serializeViewState(parseViewState("", ids), ids)).toBe("");
  });

  it("画面 1 を開くと、そのクエリを「一覧へ戻る」用に覚える", () => {
    openAt("?view=rank");
    render(<CategoryView data={data} />);
    expect(window.sessionStorage.getItem(lastQueryKey("j1"))).toBe("?view=rank");
  });

  it("「一覧へ戻る」は最後のクエリへリンクし、覚えていなければクエリ無し", () => {
    const { unmount } = render(<BackToCategoryLink category="j1" />);
    expect(screen.getByRole("link", { name: /一覧へ戻る/ })).toHaveAttribute("href", "/j1");
    unmount();

    window.sessionStorage.setItem(lastQueryKey("j1"), "?view=rank&clubs=j1aa");
    render(<BackToCategoryLink category="j1" />);
    expect(screen.getByRole("link", { name: /一覧へ戻る/ })).toHaveAttribute("href", "/j1?view=rank&clubs=j1aa");
  });

  it("覚えている値が想定外の形なら使わない", () => {
    window.sessionStorage.setItem(lastQueryKey("j1"), "//evil.example.com");
    render(<BackToCategoryLink category="j1" />);
    expect(screen.getByRole("link", { name: /一覧へ戻る/ })).toHaveAttribute("href", "/j1");
  });
});
