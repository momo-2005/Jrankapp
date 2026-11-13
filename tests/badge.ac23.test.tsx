import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

const R2 = "https://r2.thesportsdb.com/images/media/team/badge";

// aa は r2 のエンブレムあり、bb は r2 以外、cc・dd はエンブレム無し
const base = seasonFor("j1");
const data: SeasonData = {
  ...base,
  clubs: base.clubs.map((c) =>
    c.clubId === "j1aa"
      ? { ...c, badgeUrl: `${R2}/aa.png` }
      : c.clubId === "j1bb"
        ? { ...c, badgeUrl: "https://example.com/bb.png" }
        : c,
  ),
};

/** 順位表の、そのクラブの行のクラブ名のセル */
function nameCell(container: HTMLElement, clubId: string) {
  const row = within(screen.getByRole("region", { name: /節終了時点/ })).getAllByRole("row");
  const tr = row.find((r) => r.getAttribute("data-club-id") === clubId)!;
  expect(tr).toBeDefined();
  return tr.querySelector("td.club-name")!;
}

// AC23：順位表のエンブレム
describe("AC23 順位表のエンブレム", () => {
  it("badgeUrl のあるクラブは、クラブ名の左に {badgeUrl}/tiny の画像（20px 四方・alt=\"\"）が出る", () => {
    const { container } = render(<CategoryView data={data} />);
    const cell = nameCell(container, "j1aa");
    const img = cell.querySelector("img")!;

    expect(img).toHaveAttribute("src", `${R2}/aa.png/tiny`);
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("width", "20");
    expect(img).toHaveAttribute("height", "20");
    // クラブ名より前（左）にある
    expect(cell.firstElementChild).toBe(img);
    expect(cell.querySelector(".swatch")).toBeNull();
  });

  it("badgeUrl が無い・r2 で始まらないクラブは色見本", () => {
    const { container } = render(<CategoryView data={data} />);
    for (const clubId of ["j1bb", "j1cc"]) {
      const cell = nameCell(container, clubId);
      expect(cell.querySelector("img")).toBeNull();
      expect(cell.querySelector(".swatch")).not.toBeNull();
    }
  });

  it("画像の読み込みに失敗したら色見本に変わる", () => {
    const { container } = render(<CategoryView data={data} />);
    fireEvent.error(nameCell(container, "j1aa").querySelector("img")!);
    const cell = nameCell(container, "j1aa");
    expect(cell.querySelector("img")).toBeNull();
    expect(cell.querySelector(".swatch")).not.toBeNull();
  });

  // 色見本（線の凡例）は残り、その右にエンブレムが足される（AC46）
  it("クラブ選択パネルは色見本を残したまま、エンブレムが足される", () => {
    render(<CategoryView data={data} />);
    const panel = screen.getByRole("group", { name: "表示するクラブ" });
    expect(panel.querySelectorAll(".swatch")).toHaveLength(data.clubs.length);
    // エンブレムがあるのは aa だけ（bb は r2 以外、cc・dd は無し）
    const imgs = panel.querySelectorAll("img");
    expect(imgs).toHaveLength(1);
    expect(imgs[0].getAttribute("src")).toBe(`${R2}/aa.png/tiny`);
  });
});
