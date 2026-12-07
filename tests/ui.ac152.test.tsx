import { readFileSync } from "node:fs";
import path from "node:path";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { club, match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

/** x：キックオフ順に 勝・勝・勝・分・負・負・勝（AC32 と同じ） */
const data = () =>
  season(
    ["x", "p"],
    [
      match(1, "x", "p", [1, 0]),
      match(2, "p", "x", [0, 2]),
      match(3, "x", "p", [3, 0]),
      match(4, "p", "x", [1, 1]),
      match(5, "x", "p", [0, 1]),
      match(6, "p", "x", [2, 0]),
      match(7, "x", "p", [1, 0]),
    ],
  );

const css = () => readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

// AC152：記録のタイル
describe("AC152 記録のタイル", () => {
  it("6 項目がこの順にあり、値の文は AC32 のまま", () => {
    const d = data();
    render(<ClubDetail data={d} club={club("x")} />);
    const region = screen.getByRole("region", { name: "記録" });
    const items = within(region)
      .getAllByRole("term")
      .map((dt) => [dt.textContent, dt.nextElementSibling!.textContent]);
    expect(items).toEqual([
      ["最長連勝", "3試合（第1節〜第3節）"],
      ["最長連敗", "2試合（第5節〜第6節）"],
      ["最長無敗", "4試合（第1節〜第4節）"],
      ["最長未勝利", "3試合（第4節〜第6節）"],
      ["クリーンシート", "4試合"],
      ["無得点", "2試合"],
    ]);
  });

  it("値の中で、数字・「試合」・節の範囲が別の要素になっている", () => {
    const d = data();
    render(<ClubDetail data={d} club={club("x")} />);
    const region = screen.getByRole("region", { name: "記録" });
    const value = within(region).getByText("最長連勝", { selector: "dt" }).nextElementSibling!;
    expect(value.querySelector(".record-count")!.textContent).toBe("3");
    expect(value.querySelector(".record-unit")!.textContent).toBe("試合");
    expect(value.querySelector(".record-range")!.textContent).toBe("（第1節〜第3節）");
    // 範囲の無い項目（クリーンシート）は .record-range が無い
    const clean = within(region).getByText("クリーンシート", { selector: "dt" }).nextElementSibling!;
    expect(clean.querySelector(".record-range")).toBeNull();
  });

  it("CSS：記録の dl は 140px 以上のタイルで並び、記録の欄は .club-panels の横幅いっぱい", () => {
    const text = css();
    expect(text).toMatch(/dl\.record-tiles\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fill,\s*minmax\(140px,\s*1fr\)\)/);
    expect(text).toMatch(/\.club-panels > \.club-records\s*\{[^}]*grid-column:\s*1 \/ -1/);
  });
});
