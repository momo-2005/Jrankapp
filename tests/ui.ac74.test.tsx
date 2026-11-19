import { readFileSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubSelector } from "@/components/ClubSelector";
import { club } from "./helpers";

const css = () => readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");
/** セレクタ（完全一致）の宣言ブロックを 1 つ取り出す */
const rule = (selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const m = css().match(new RegExp(`(^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  expect(m, selector).not.toBeNull();
  return m![2];
};

const clubs = [{ ...club("yokohama-fm"), name: "横浜F・マリノス", shortName: "横浜FM" }, club("b")];

function show(onToggle = vi.fn()) {
  render(
    <ClubSelector
      clubs={clubs}
      selected={new Set(clubs.map((c) => c.clubId))}
      onToggle={onToggle}
      onSelectAll={vi.fn()}
      onClearAll={vi.fn()}
      onHighlight={vi.fn()}
      basePath="/j1"
    />,
  );
  return onToggle;
}

// AC74：クラブ選択パネルの略称と「→」が重ならない
describe("AC74 クラブ選択パネルの略称と「→」が重ならない", () => {
  it("略称は「→」と別の要素 .club-toggle-name に入り、ラベルの中にある", () => {
    show();
    const link = screen.getByRole("link", { name: "横浜F・マリノスの詳細" });
    const name = link.closest("li")!.querySelector(".club-toggle-name")!;
    expect(name.textContent).toBe("横浜FM");
    expect(name.closest("label")).not.toBeNull();
    expect(link.contains(name)).toBe(false);
  });

  it("略称を押すとチェックが切り替わり、「→」の読み上げ名は「{クラブ名}の詳細」のまま（AC12）", () => {
    const onToggle = show();
    fireEvent.click(within(screen.getByRole("group", { name: "表示するクラブ" })).getByText("横浜FM"));
    expect(onToggle).toHaveBeenCalledWith("yokohama-fm");
    expect(screen.getByRole("link", { name: "横浜F・マリノスの詳細" })).toHaveAttribute("href", "/j1/clubs/yokohama-fm");
  });

  it("CSS：略称ははみ出しを隠して「…」で切り、「→」は縮まない。パネルの列は 264px", () => {
    const name = rule(".club-toggle-name");
    expect(name).toMatch(/overflow:\s*hidden/);
    expect(name).toMatch(/text-overflow:\s*ellipsis/);
    expect(name).toMatch(/white-space:\s*nowrap/);
    expect(name).toMatch(/min-width:\s*0/);
    expect(rule(".club-detail-link")).toMatch(/flex-shrink:\s*0/);
    expect(rule(".progress-body")).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s+264px/);
  });
});
