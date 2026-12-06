import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { ClubPageBody } from "@/components/ClubPageBody";
import { standingsCsv } from "@/lib/csv";
import { FAVORITES_KEY } from "@/lib/favorites";
import { computeProgress } from "@/lib/standings";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const data = seasonFor("j1");
const club = (id: string) => data.clubs.find((c) => c.clubId === id)!;
const stored = () => JSON.parse(window.localStorage.getItem(FAVORITES_KEY) ?? "null");
const star = (id: string) => screen.getByRole("button", { name: `${club(id).name}をお気に入り` });

/** 順位表の、そのクラブの行 */
const row = (clubId: string) =>
  within(screen.getByRole("region", { name: /節終了時点/ }))
    .getAllByRole("row")
    .find((r) => r.getAttribute("data-club-id") === clubId)!;

const curve = (container: HTMLElement, clubId: string) =>
  container.querySelector(`.club-line-${clubId} .recharts-line-curve`)!;

beforeEach(() => {
  window.localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

// AC24：お気に入りクラブ
describe("AC24 お気に入りクラブ", () => {
  it("画面 3 の ☆ を押すと jrank:favorites に入って ★ になり、もう一度押すと外れる", () => {
    render(<ClubPageBody data={data} club={club("j1aa")} />);
    expect(star("j1aa")).toHaveAttribute("aria-pressed", "false");
    expect(star("j1aa")).toHaveTextContent("☆");

    fireEvent.click(star("j1aa"));
    expect(stored()).toEqual(["j1aa"]);
    expect(star("j1aa")).toHaveAttribute("aria-pressed", "true");
    expect(star("j1aa")).toHaveTextContent("★");

    fireEvent.click(star("j1aa"));
    expect(stored()).toEqual([]);
    expect(star("j1aa")).toHaveAttribute("aria-pressed", "false");
  });

  it("☆ は見出しの名前に混ざらない", () => {
    render(<ClubPageBody data={data} club={club("j1aa")} />);
    expect(screen.getByRole("heading", { level: 1, name: "J1AA クラブ" })).toBeInTheDocument();
  });

  it("別のクラブも続けて登録でき、両方が残る", () => {
    render(<ClubPageBody data={data} club={club("j1aa")} />);
    fireEvent.click(star("j1aa"));
    cleanup();
    render(<ClubPageBody data={data} club={club("j1cc")} />);
    fireEvent.click(star("j1cc"));
    expect(stored()).toEqual(["j1aa", "j1cc"]);
  });

  it("お気に入りの行は目立つ表示で「（お気に入り）」が読み上げられ、ほかの行は変わらない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1bb"]));
    render(<CategoryView data={data} section="standings" />);

    expect(row("j1bb")).toHaveClass("favorite");
    expect(within(row("j1bb")).getByText("（お気に入り）")).toHaveClass("visually-hidden");
    for (const id of ["j1aa", "j1cc", "j1dd"]) {
      expect(row(id)).not.toHaveClass("favorite");
      expect(within(row(id)).queryByText("（お気に入り）")).toBeNull();
    }
  });

  it("お気に入りの線は 3px で、ほかの線は 2px のまま薄くならない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1bb"]));
    const { container } = render(<CategoryView data={data} />);

    expect(curve(container, "j1bb")).toHaveAttribute("stroke-width", "3");
    for (const id of ["j1aa", "j1cc", "j1dd"]) {
      expect(curve(container, id)).toHaveAttribute("stroke-width", "2");
      expect(curve(container, id)).toHaveAttribute("stroke-opacity", "1");
    }
  });

  it("強調の固定中は強調を優先し、お気に入りでも強調中でなければ薄くなる", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1bb"]));
    window.history.replaceState(null, "", "/j1?focus=j1aa");
    const { container } = render(<CategoryView data={data} />);

    expect(curve(container, "j1aa")).toHaveAttribute("stroke-width", "3");
    expect(curve(container, "j1bb")).toHaveAttribute("stroke-opacity", "0.15");
  });

  it("別のタブで変わったら（storage イベント）反映する", () => {
    render(<CategoryView data={data} section="standings" />);
    expect(row("j1cc")).not.toHaveClass("favorite");

    act(() => {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1cc"]));
      window.dispatchEvent(new StorageEvent("storage", { key: FAVORITES_KEY }));
    });
    expect(row("j1cc")).toHaveClass("favorite");
  });

  it.each([["{壊れた"], ['{"a":1}'], ['["J1AA", 3, "../x"]']])("壊れた値 %j ならお気に入りなしで表示する", (raw) => {
    window.localStorage.setItem(FAVORITES_KEY, raw);
    render(<CategoryView data={data} section="standings" />);
    expect(document.querySelectorAll("tr[data-club-id]").length).toBeGreaterThan(0);
    expect(document.querySelectorAll("tr.favorite")).toHaveLength(0);
  });

  it("localStorage が例外を投げても、お気に入りなしで表示し、☆ を押してもエラーにならない", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<CategoryView data={data} section="standings" />);
    expect(document.querySelectorAll("tr[data-club-id]").length).toBeGreaterThan(0);
    expect(document.querySelectorAll("tr.favorite")).toHaveLength(0);
    cleanup();

    render(<ClubPageBody data={data} club={club("j1aa")} />);
    expect(() => fireEvent.click(star("j1aa"))).not.toThrow();
    expect(star("j1aa")).toHaveAttribute("aria-pressed", "false");
  });

  it("共有する URL と CSV にはお気に入りが入らない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1aa"]));
    window.history.replaceState(null, "", "/j1");
    render(<CategoryView data={data} />);
    fireEvent.click(screen.getByRole("tab", { name: "順位推移" }));

    expect(window.location.search).toBe("?view=rank");
    expect(standingsCsv(data, computeProgress(data), 3).text).not.toContain("お気に入り");
  });
});
