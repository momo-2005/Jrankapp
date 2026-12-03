import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import clubsJson from "@/data/clubs.json";
import { CategoryView } from "@/components/CategoryView";
import { ClubBar } from "@/components/ClubBar";
import { DARK_SURFACE, LIGHT_BG, contrastRatio, hexToHsl, lightModeColor } from "@/lib/color";
import type { Club } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const clubs = clubsJson as Club[];
const hueDiff = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
const css = readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
const rootBlock = css.slice(css.indexOf(":root {"), css.indexOf("}", css.indexOf(":root {")));
const darkMedia = css.slice(css.indexOf("@media (prefers-color-scheme: dark)"));
const darkTheme = css.slice(css.indexOf(':root[data-theme="dark"] {'));
const value = (block: string, name: string) => block.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6});`, "i"))?.[1];

// AC116：ライト用の色は #fafaf8 に対して 3:1 以上・色相は同じ。軸の線も 3:1 以上
describe("AC116 グラフの色のコントラスト", () => {
  it.each(clubs.map((c) => [c.shortName, c.color] as const))(
    "%s（%s）のライト用の色は #fafaf8 に対して 3:1 以上で、色相が変わらない",
    (_, color) => {
      const light = lightModeColor(color);
      expect(contrastRatio(light, LIGHT_BG)).toBeGreaterThanOrEqual(3);
      expect(hueDiff(hexToHsl(light)[0], hexToHsl(color)[0])).toBeLessThanOrEqual(2);
    },
  );

  it("もともと 3:1 以上の色はそのまま、柏 #E3B500 は暗くなる", () => {
    for (const c of clubs.filter((c) => contrastRatio(c.color, LIGHT_BG) >= 3)) {
      expect(lightModeColor(c.color)).toBe(c.color);
    }
    const kashiwa = lightModeColor("#E3B500");
    expect(kashiwa).not.toBe("#E3B500");
    expect(hexToHsl(kashiwa)[2]).toBeLessThan(hexToHsl("#E3B500")[2]);
  });

  it("基準の背景色が globals.css のライトの --bg と同じ", () => {
    expect(value(rootBlock, "--bg")?.toLowerCase()).toBe(LIGHT_BG);
  });

  it("線・右端ラベル・色見本がライト表示でライト用の色を使う", () => {
    const data = seasonFor("j1");
    const { container } = render(<CategoryView data={data} />);
    for (const club of data.clubs) {
      const light = lightModeColor(club.color);
      expect(container.querySelector(`.club-line-${club.clubId} .recharts-line-curve`)).toHaveAttribute("stroke", light);
      expect(container.querySelector(`.end-label-${club.clubId}`)).toHaveAttribute("fill", light);
    }
    const swatch = container.querySelector<HTMLElement>(".club-selector .swatch")!;
    expect(swatch.style.getPropertyValue("--club-light")).toBe(lightModeColor(data.clubs[0].color));
    expect(css).toMatch(/\.swatch \{[^}]*background: var\(--club-light, var\(--club\)\);/);
  });

  it(".club-bar はライト表示で color のまま", () => {
    const { container } = render(<ClubBar club={{ ...seasonFor("j1").clubs[0], color: "#E3B500" }} />);
    expect((container.querySelector(".club-bar") as HTMLElement).style.getPropertyValue("--club")).toBe("#E3B500");
    expect(css).toMatch(/\.club-bar \{[^}]*background: var\(--club\);/);
  });

  it("--axis はライト #868d87・ダーク #737b75 で、3:1 以上", () => {
    expect(value(rootBlock, "--axis")).toBe("#868d87");
    expect(value(darkMedia, "--axis")).toBe("#737b75");
    expect(value(darkTheme, "--axis")).toBe("#737b75");
    expect(contrastRatio("#868d87", LIGHT_BG)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio("#737b75", DARK_SURFACE)).toBeGreaterThanOrEqual(3);
  });
});
