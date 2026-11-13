import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { computeStandings } from "@/lib/standings";
import type { Match, SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const R2 = "https://r2.thesportsdb.com/images/media/team/badge";

const upcoming = (id: string, home: string, away: string, kickoff: string): Match => ({
  matchId: id,
  round: 4,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status: "scheduled",
  homeScore: null,
  awayScore: null,
});

/**
 * uiFixture の j1（第 1〜3 節消化）。aa・dd は r2 のエンブレムあり、bb は r2 以外、cc は無し。
 *   第 3 節：aa 0-0 cc / bb 延期 dd
 *   第 4 節（次節）：cc-dd 10/25 / aa-bb 10/26（どちらも updatedAt より後）
 */
function season(): SeasonData {
  const base = seasonFor("j1");
  return {
    ...base,
    clubs: base.clubs.map((c) =>
      c.clubId === "j1aa" || c.clubId === "j1dd"
        ? { ...c, badgeUrl: `${R2}/${c.clubId}.png` }
        : c.clubId === "j1bb"
          ? { ...c, badgeUrl: "https://example.com/bb.png" }
          : c,
    ),
    matches: [
      ...base.matches.filter((m) => m.round <= 3),
      upcoming("r4-cd", "j1cc", "j1dd", "2026-10-25T05:00:00Z"),
      upcoming("r4-ab", "j1aa", "j1bb", "2026-10-26T05:00:00Z"),
    ],
  };
}

const resultsSection = () => screen.getByRole("region", { name: /節の試合結果$/ });
const nextSection = () => screen.getByRole("region", { name: /^次節/ });
const row = (section: HTMLElement, matchId: string) => section.querySelector<HTMLElement>(`[data-match-id="${matchId}"]`)!;
const side = (li: HTMLElement, clubId: string) => li.querySelector<HTMLElement>(`[data-club-id="${clubId}"]`)!;

/** 欄の中の、エンブレム（img）・色見本（.swatch）・クラブ名のリンク の並び順 */
const order = (el: HTMLElement) =>
  [...el.querySelectorAll("img, .swatch, a")].map((x) => (x.tagName === "A" ? "name" : x.tagName === "IMG" ? "badge" : "swatch"));

beforeEach(() => {
  window.localStorage.clear();
});

// AC43：試合の行のエンブレムと揃え
describe("AC43 試合の行のエンブレムと揃え", () => {
  const sections = [
    ["節の試合結果", resultsSection],
    ["次節の対戦カード", nextSection],
  ] as const;

  it.each(sections)("%s：各行は 日時 / ホーム / スコア・vs / アウェイ の 4 つの子要素がこの順に並ぶ", (_, section) => {
    render(<CategoryView data={season()} />);
    const items = within(section()).getAllByRole("listitem");
    expect(items.length).toBeGreaterThan(0);
    for (const li of items) {
      const children = [...li.children];
      expect(children).toHaveLength(4);
      expect(children[0]).toHaveClass("next-round-time");
      expect(children[1]).toHaveClass("match-home");
      expect(children[2].className).toMatch(/round-score|next-round-vs/);
      expect(children[3]).toHaveClass("match-away");
    }
  });

  it("節の試合結果：r2 の badgeUrl のあるクラブは {badgeUrl}/tiny の画像（20px 四方・alt=\"\"）が出る", () => {
    render(<CategoryView data={season()} />);
    const img = side(row(resultsSection(), "j1-3a"), "j1aa").querySelector("img")!;
    expect(img).toHaveAttribute("src", `${R2}/j1aa.png/tiny`);
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("width", "20");
    expect(img).toHaveAttribute("height", "20");
  });

  it("節の試合結果：ホームは クラブ名 → エンブレム、アウェイは エンブレム → クラブ名 の順", () => {
    render(<CategoryView data={season()} />);
    const li = row(resultsSection(), "j1-3b");
    expect(order(side(li, "j1bb"))).toEqual(["name", "swatch"]);
    expect(order(side(li, "j1dd"))).toEqual(["badge", "name"]);
    const li2 = row(resultsSection(), "j1-3a");
    expect(order(side(li2, "j1aa"))).toEqual(["name", "badge"]);
    expect(order(side(li2, "j1cc"))).toEqual(["swatch", "name"]);
  });

  it("badgeUrl が無い・r2 で始まらないクラブは色見本が出る（両方の欄）", () => {
    render(<CategoryView data={season()} />);
    for (const [li, clubId] of [
      [row(resultsSection(), "j1-3a"), "j1cc"],
      [row(resultsSection(), "j1-3b"), "j1bb"],
      [row(nextSection(), "r4-cd"), "j1cc"],
      [row(nextSection(), "r4-ab"), "j1bb"],
    ] as const) {
      const el = side(li, clubId);
      expect(el.querySelector("img")).toBeNull();
      expect(el.querySelector(".swatch")).not.toBeNull();
    }
  });

  it("画像の読み込みに失敗したら色見本に変わる", () => {
    render(<CategoryView data={season()} />);
    fireEvent.error(side(row(nextSection(), "r4-ab"), "j1aa").querySelector("img")!);
    const el = side(row(nextSection(), "r4-ab"), "j1aa");
    expect(el.querySelector("img")).toBeNull();
    expect(el.querySelector(".swatch")).not.toBeNull();
  });

  it("次節の対戦カード：エンブレムが vs の両側に来て、「{順位}位・{勝ち点}点」はクラブ名と同じ欄の中に出る", () => {
    const data = season();
    render(<CategoryView data={data} />);
    const latest = new Map(computeStandings(data, 3).map((r) => [r.clubId, r]));
    const li = row(nextSection(), "r4-ab");

    const home = side(li, "j1aa");
    const away = side(li, "j1bb");
    expect(order(home)).toEqual(["name", "badge"]);
    expect(order(away)).toEqual(["swatch", "name"]);
    expect(home.querySelector("img")).toHaveAttribute("src", `${R2}/j1aa.png/tiny`);

    for (const [el, id] of [
      [home, "j1aa"],
      [away, "j1bb"],
    ] as const) {
      const r = latest.get(id)!;
      expect(el).toHaveTextContent(`${r.rank}位・${r.points}点`);
    }
  });
});
