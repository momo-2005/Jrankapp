import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HomeCalendar } from "@/components/HomeCalendar";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/" }));

const TODAY = "2026-11-20";
const DATES = ["2020-02-21", "2026-11-21", "2027-06-06"];

const toggle = () => screen.getByRole("button", { name: "カレンダー" });
const openCalendar = (selected = TODAY, dates = DATES) => {
  render(<HomeCalendar selected={selected} today={TODAY} matchDates={dates} />);
  fireEvent.click(toggle());
};
const day = (key: string) => document.querySelector<HTMLAnchorElement>(`a[data-date="${key}"]`)!;
const heading = () => screen.getByRole("heading", { level: 3 });

// AC91：ホームページのカレンダー
describe("AC91 ホームページのカレンダー", () => {
  it("初めは閉じていて、押すと開いて 2026年11月 の 1〜30 日と曜日の見出しが出る", () => {
    render(<HomeCalendar selected={TODAY} today={TODAY} matchDates={DATES} />);
    expect(toggle()).toHaveAttribute("aria-expanded", "false");
    expect(document.querySelector(".home-calendar-grid")).toBeNull();

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-expanded", "true");
    expect(heading()).toHaveTextContent("2026年11月");
    const grid = document.querySelector<HTMLElement>(".home-calendar-grid")!;
    expect(Array.from(grid.querySelectorAll(".home-calendar-weekday")).map((w) => w.textContent)).toEqual([
      "日",
      "月",
      "火",
      "水",
      "木",
      "金",
      "土",
    ]);
    expect(within(grid).getAllByRole("link")).toHaveLength(30);
  });

  it("今日（11/20）は / で aria-current=date、11/19 は /?date=2026-11-19", () => {
    openCalendar();
    expect(day("2026-11-20")).toHaveAttribute("href", "/");
    expect(day("2026-11-20")).toHaveAttribute("aria-current", "date");
    expect(day("2026-11-19")).toHaveAttribute("href", "/?date=2026-11-19");
    expect(day("2026-11-19")).not.toHaveAttribute("aria-current");
  });

  it("試合のある日の読み上げ名は「11月21日 試合あり」、無い日は「11月19日」", () => {
    openCalendar();
    expect(screen.getByRole("link", { name: "11月21日 試合あり" })).toBe(day("2026-11-21"));
    expect(screen.getByRole("link", { name: "11月19日" })).toBe(day("2026-11-19"));
  });

  it("「次の月」で 2026年12月 になり、12/1 は火曜日の列に来る", () => {
    openCalendar();
    fireEvent.click(screen.getByRole("button", { name: "次の月" }));
    expect(heading()).toHaveTextContent("2026年12月");
    const cells = Array.from(document.querySelector(".home-calendar-grid")!.children).filter(
      (el) => !el.classList.contains("home-calendar-weekday"),
    );
    // 日曜始まりなので、火曜日は 3 つめ（先頭の空きが 2 つ）
    expect(cells.indexOf(day("2026-12-01"))).toBe(2);
  });

  it("最後の試合の月（2027年6月）では「次の月」が押せない", () => {
    openCalendar("2027-06-01");
    expect(heading()).toHaveTextContent("2027年6月");
    expect(screen.getByRole("button", { name: "次の月" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "前の月" })).toBeEnabled();
  });

  it("最初の試合の月（2020年2月）では「前の月」が押せない", () => {
    openCalendar("2020-02-10");
    expect(heading()).toHaveTextContent("2020年2月");
    expect(screen.getByRole("button", { name: "前の月" })).toBeDisabled();
  });

  it("/?date=2025-03-15 で開くと、カレンダーの見出しは 2025年3月", () => {
    openCalendar("2025-03-15");
    expect(heading()).toHaveTextContent("2025年3月");
    expect(day("2025-03-15")).toHaveAttribute("aria-current", "date");
  });
});
