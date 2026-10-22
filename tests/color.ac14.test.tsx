import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import clubsJson from "@/data/clubs.json";
import { CategoryView } from "@/components/CategoryView";
import { DARK_SURFACE, contrastRatio, darkModeColor, hexToHsl } from "@/lib/color";
import type { Club } from "@/lib/types";
import { seasonFor } from "./uiFixture";

const clubs = clubsJson as Club[];

/** 色相の差（0〜180°）。8bit への丸めで 1° 前後ずれるのは許す */
const hueDiff = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
const HUE_TOLERANCE = 2;

const vars = (el: Element | null) => {
  const style = (el as HTMLElement | SVGElement | null)?.style;
  return { light: style?.getPropertyValue("--club"), dark: style?.getPropertyValue("--club-dark") };
};

// AC14：ダーク用の色は #18181b に対して 3:1 以上・色相は同じ・足りている色は変えない。
//       線・右端ラベル・色見本がライト用とダーク用の両方の色を持つ
describe("AC14 ダーク表示のクラブカラー", () => {
  it.each(clubs.map((c) => [c.shortName, c.color] as const))(
    "%s（%s）のダーク用の色は 3:1 以上で、色相が変わらない",
    (_, color) => {
      const dark = darkModeColor(color);
      expect(contrastRatio(dark, DARK_SURFACE)).toBeGreaterThanOrEqual(3);
      expect(hueDiff(hexToHsl(dark)[0], hexToHsl(color)[0])).toBeLessThanOrEqual(HUE_TOLERANCE);
    },
  );

  it("もともと 3:1 以上の色はそのまま", () => {
    const enough = clubs.filter((c) => contrastRatio(c.color, DARK_SURFACE) >= 3);
    expect(enough.length).toBeGreaterThan(0);
    for (const c of enough) expect(darkModeColor(c.color)).toBe(c.color);
  });

  it("足りない色は明るくなる（明度が上がる）", () => {
    // 福岡の紺（#001E62）は #18181b に対して約 1.15:1
    const dark = darkModeColor("#001E62");
    expect(dark).not.toBe("#001E62");
    expect(hexToHsl(dark)[2]).toBeGreaterThan(hexToHsl("#001E62")[2]);
  });

  it("基準の背景色が globals.css のダーク表示の --surface と同じ", () => {
    const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
    const dark = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"));
    expect(dark).toMatch(new RegExp(`--surface:\\s*${DARK_SURFACE};`, "i"));
  });

  it("線・右端ラベル・色見本がライト用とダーク用の両方の色を持つ", () => {
    const data = seasonFor("j1");
    const { container } = render(<CategoryView data={data} />);
    for (const club of data.clubs) {
      const expected = { light: club.color, dark: darkModeColor(club.color) };
      expect(vars(container.querySelector(`.club-line-${club.clubId} .recharts-line-curve`))).toEqual(expected);
      expect(vars(container.querySelector(`.end-label-${club.clubId}`))).toEqual(expected);
    }
    const swatches = [...container.querySelectorAll(".club-selector .swatch")];
    expect(swatches.map(vars)).toEqual(
      data.clubs.map((c) => ({ light: c.color, dark: darkModeColor(c.color) })),
    );
  });
});
