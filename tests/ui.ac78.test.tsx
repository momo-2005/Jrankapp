import { readFileSync } from "node:fs";
import path from "node:path";
import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StandingsTable } from "@/components/StandingsTable";
import { FAVORITES_KEY } from "@/lib/favorites";
import { computeProgress, type StandingsTableKind } from "@/lib/standings";
import type { Match, SeasonData } from "@/lib/types";
import { match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const ids = (n: number) => Array.from({ length: n }, (_, i) => `c${String(i + 1).padStart(2, "0")}`);

/** n クラブ。第 1 節は c01 vs c02 … の組で上のクラブが勝ち、第 2 節は下のクラブが勝つ（並びが入れ替わる） */
function data(seasonId: string, category: "j1" | "j2" | "j3", n: number): SeasonData {
  const clubIds = ids(n);
  const matches: Match[] = [];
  for (let i = 0; i < n; i += 2) {
    matches.push(match(1, clubIds[i], clubIds[i + 1], [i % 4 === 0 ? 3 : 1, 0]));
    matches.push(match(2, clubIds[i + 1], clubIds[i], [i % 4 === 0 ? 1 : 4, 0]));
  }
  return { ...season(clubIds, matches, category), season: seasonId };
}

function renderTable(d: SeasonData, round: number, table: StandingsTableKind = "all") {
  return render(
    <StandingsTable
      basePath="/j2"
      data={d}
      clubs={d.clubs}
      progress={computeProgress(d, table)}
      round={round}
      onRoundChange={() => {}}
      table={table}
      onTableChange={() => {}}
    />,
  );
}

const bodyRows = (container: HTMLElement) => [...container.querySelectorAll<HTMLTableRowElement>("tbody tr")];
const rankOf = (tr: HTMLTableRowElement) => Number(tr.querySelector("td")?.textContent);

/** 線が引かれている行の [順位, 種類]。種類の class（zone-line-{種類}）が付いていることも確かめる */
function lines(container: HTMLElement) {
  return bodyRows(container)
    .filter((tr) => tr.classList.contains("zone-line"))
    .map((tr) => {
      const kind = tr.dataset.zoneBoundary;
      expect(tr.classList.contains(`zone-line-${kind}`)).toBe(true);
      return [rankOf(tr), kind];
    });
}

/** 各順位の行の圏の背景（種類。無ければ "-"）。種類の class（zone-row-{種類}）が付いていることも確かめる */
function backgrounds(container: HTMLElement) {
  return bodyRows(container).map((tr) => {
    const kind = tr.dataset.zone;
    if (kind) expect(tr.classList.contains(`zone-row-${kind}`)).toBe(true);
    else expect(tr.classList.contains("zone-row")).toBe(false);
    return kind ?? "-";
  });
}

const legend = (container: HTMLElement) => container.querySelector(".zone-legend")?.textContent ?? null;
const css = () => readFileSync(path.join(__dirname, "../app/globals.css"), "utf8");

const J2_BACKGROUNDS = [
  ...Array(2).fill("promotion"),
  ...Array(4).fill("playoff"),
  ...Array(11).fill("-"),
  ...Array(3).fill("relegation"),
];

// AC78：順位表の境目の線と圏内の背景
describe("AC78 順位表の境目の線と圏内の背景", () => {
  afterEach(() => window.localStorage.clear());

  it("今季の J2（20 クラブ）の全体の表：2 位・6 位・17 位の下に種類ごとの線と、凡例", () => {
    const { container } = renderTable(data("2026-2027", "j2", 20), 2);
    expect(lines(container)).toEqual([
      [2, "promotion"],
      [6, "playoff"],
      [17, "relegation"],
    ]);
    expect(legend(container)).toBe("自動昇格圏：1〜2位 ／ 昇格プレーオフ圏：3〜6位 ／ 降格圏：18〜20位");
  });

  it("今季の J2：1〜2 位は自動昇格圏・3〜6 位は昇格プレーオフ圏・18〜20 位は降格圏の背景で、7〜17 位には無い", () => {
    const { container } = renderTable(data("2026-2027", "j2", 20), 2);
    expect(backgrounds(container)).toEqual(J2_BACKGROUNDS);
  });

  it("お気に入りの行は、圏の中でも圏の背景を付けず（お気に入りの背景のまま）、線は付ける", () => {
    const d = data("2026-2027", "j2", 20);
    const second = computeProgress(d)[1];
    const atRank = (rank: number) => second.find((r) => r.rank === rank)!.clubId;
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify([atRank(2), atRank(4)]));
    const { container } = renderTable(d, 2);
    const rows = bodyRows(container);
    for (const rank of [2, 4]) {
      const tr = rows[rank - 1];
      expect(tr.classList.contains("favorite")).toBe(true);
      expect(tr.dataset.zone).toBeUndefined();
      expect(tr.classList.contains("zone-row")).toBe(false);
    }
    expect(rows[1].dataset.zoneBoundary).toBe("promotion");
    expect(rows[2].dataset.zone).toBe("playoff");
  });

  it("節スライダーを動かして並びが変わっても、線と背景は同じ順位の行に残る", () => {
    const d = data("2026-2027", "j2", 20);
    const first = renderTable(d, 1);
    const clubAt2Round1 = first.container.querySelector('tr[data-zone-boundary="promotion"]')?.getAttribute("data-club-id");
    expect(lines(first.container).map((l) => l[0])).toEqual([2, 6, 17]);
    expect(backgrounds(first.container)).toEqual(J2_BACKGROUNDS);
    first.unmount();

    const second = renderTable(d, 2);
    expect(lines(second.container).map((l) => l[0])).toEqual([2, 6, 17]);
    expect(backgrounds(second.container)).toEqual(J2_BACKGROUNDS);
    const clubAt2Round2 = second.container.querySelector('tr[data-zone-boundary="promotion"]')?.getAttribute("data-club-id");
    // 前提：第 1 節と第 2 節で 2 位のクラブが違う（線と背景がクラブではなく順位に付いていることを確かめる）
    expect(clubAt2Round2).not.toBe(clubAt2Round1);
  });

  it.each(["home", "away", "form"] as const)("「%s」の表では線・背景・凡例が出ない", (table) => {
    const { container } = renderTable(data("2026-2027", "j2", 20), 2, table);
    expect(lines(container)).toEqual([]);
    expect(backgrounds(container).every((b) => b === "-")).toBe(true);
    expect(legend(container)).toBeNull();
  });

  it("2022 の J1（18 クラブ）：2 位の下に ACL本大会圏・3 位の下に ACLプレーオフ圏・15 位の下に入れ替え戦圏・16 位の下に降格圏の線、凡例は ACL の圏・入れ替え戦圏・降格圏", () => {
    const { container } = renderTable(data("2022", "j1", 18), 2);
    expect(lines(container)).toEqual([
      [2, "acl"],
      [3, "aclPlayoff"],
      [15, "playoffRelegation"],
      [16, "relegation"],
    ]);
    expect(backgrounds(container)).toEqual([
      ...Array(2).fill("acl"),
      "aclPlayoff",
      ...Array(12).fill("-"),
      "playoffRelegation",
      "relegation",
      "relegation",
    ]);
    expect(legend(container)).toBe("ACL本大会圏：1〜2位 ／ ACLプレーオフ圏：3位 ／ 入れ替え戦圏：16位 ／ 降格圏：17〜18位");
  });

  it("区切りの無いシーズン・カテゴリ（2020 の J3）では線も背景も凡例も出ない", () => {
    const { container } = renderTable(data("2020", "j3", 18), 2);
    expect(lines(container)).toEqual([]);
    expect(backgrounds(container).every((b) => b === "-")).toBe(true);
    expect(legend(container)).toBeNull();
  });

  it("凡例の横線は、その圏の種類の class", () => {
    const { container } = renderTable(data("2026-2027", "j2", 20), 2);
    const marks = [...container.querySelectorAll(".zone-legend-mark")].map((m) => m.className);
    expect(marks).toEqual([
      "zone-legend-mark zone-legend-mark-promotion",
      "zone-legend-mark zone-legend-mark-playoff",
      "zone-legend-mark zone-legend-mark-relegation",
    ]);
  });

  it.each([
    ["promotion", "--zone-promotion"],
    ["playoff", "--zone-playoff"],
    ["playoffRelegation", "--zone-playoff-relegation"],
    ["relegation", "--zone-relegation"],
  ])("「%s」の線は %s の 2px、背景はその色の 8%、凡例の横線もその色", (kind, token) => {
    const t = token.replace(/-/g, "\\-");
    expect(css()).toMatch(new RegExp(`\\.standings tr\\.zone-line-${kind} td\\s*\\{\\s*border-bottom:\\s*2px solid var\\(${t}\\);`));
    expect(css()).toMatch(
      new RegExp(`\\.standings tr\\.zone-row-${kind} td\\s*\\{\\s*background:\\s*color-mix\\(in srgb, var\\(${t}\\) 8%, var\\(--bg\\)\\);`),
    );
    expect(css()).toMatch(new RegExp(`\\.zone-legend-mark-${kind}\\s*\\{\\s*border-top-color:\\s*var\\(${t}\\);`));
  });

  it("圏の色：自動昇格は緑（--win）、プレーオフは青（ライト #1f5fa8・ダーク #6ea8e6）、入れ替え戦は --draw、降格は --loss", () => {
    const text = css();
    expect(text).toMatch(/--zone-promotion:\s*var\(--win\);/);
    expect(text).toMatch(/--zone-playoff:\s*#1f5fa8;/);
    expect(text).toMatch(/--zone-playoff:\s*#6ea8e6;/);
    expect(text).toMatch(/--zone-playoff-relegation:\s*var\(--draw\);/);
    expect(text).toMatch(/--zone-relegation:\s*var\(--loss\);/);
  });
});

describe("AC78 区切りがクラブ数を超えるとき", () => {
  it("今季の J2 の区切りで 4 クラブしかいなければ、2 位の下の線と 1〜2 位の背景だけで、凡例に表の外の範囲は出ない", () => {
    const { container } = renderTable(data("2026-2027", "j2", 4), 2);
    expect(lines(container)).toEqual([[2, "promotion"]]);
    expect(backgrounds(container)).toEqual(["promotion", "promotion", "-", "-"]);
    expect(legend(container)).toBe("自動昇格圏：1〜2位");
  });
});
