import { readdirSync, readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { ClubPageBody } from "@/components/ClubPageBody";
import { ClubSearch } from "@/components/ClubSearch";
import { SearchCatalogProvider } from "@/components/SearchCatalog";
import { buildSearchCatalog } from "@/lib/clubSearch";
import { FAVORITES_KEY } from "@/lib/favorites";
import { clubHistory } from "@/lib/headToHead";
import type { Club, ClubEntry, Match, SeasonData } from "@/lib/types";
import { club } from "./helpers";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }), usePathname: () => "/j1" }));

const R2 = "https://r2.thesportsdb.com/images/media/team/badge";

/** 以前のデータのように badgeUrl が付いたクラブ（型にはもう無いので付け足す） */
const withBadge = <T extends { clubId: string }>(c: T): T => ({ ...c, badgeUrl: `${R2}/${c.clubId}.png` }) as T;

const upcoming = (id: string, round: number, home: string, away: string, kickoff: string): Match => ({
  matchId: id,
  round,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status: "scheduled",
  homeScore: null,
  awayScore: null,
});

/** uiFixture の j1（第 1〜3 節消化）に、次節（第 4 節）を足し、全クラブに badgeUrl を付ける */
function categoryData(): SeasonData {
  const base = seasonFor("j1");
  return {
    ...base,
    updatedAt: "2026-08-22T00:00:00.000Z",
    clubs: base.clubs.map(withBadge),
    matches: [
      ...base.matches.filter((m) => m.round <= 3),
      upcoming("r4-cd", 4, "j1cc", "j1dd", "2026-10-25T05:00:00Z"),
      upcoming("r4-ab", 4, "j1aa", "j1bb", "2026-10-26T05:00:00Z"),
    ],
  };
}

const finished = (id: string, round: number, home: string, away: string, kickoff: string, score: [number, number]): Match => ({
  matchId: id,
  round,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status: "finished",
  homeScore: score[0],
  awayScore: score[1],
});

const clubSeason = (s: string, matches: Match[]): SeasonData => ({
  season: s,
  category: "j1",
  totalRounds: 38,
  updatedAt: `${s}-12-31T00:00:00.000Z`,
  clubs: [withBadge(club("aa")), withBadge(club("bb"))],
  matches,
});

beforeEach(() => window.localStorage.clear());

// AC80：エンブレムを出さない
describe("AC80 エンブレムを出さない", () => {
  it("画面 1・2：クラブ選択パネル・お気に入りの次の試合・順位表・節ごとの試合に画像が出ない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1aa"]));
    // セクションはそれぞれ別のページ（spec「画面 1：セクションのページ」）なので、ページごとに確かめる
    const chart = render(<CategoryView data={categoryData()} />);
    // 確かめる欄がちゃんと描画されていること
    expect(screen.getByRole("list", { name: "お気に入りクラブの次の試合" })).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox", { name: /クラブを表示$/ }).length).toBe(4);
    expect(chart.container.querySelectorAll("img")).toHaveLength(0);
    chart.unmount();

    const standings = render(<CategoryView data={categoryData()} section="standings" />);
    expect(screen.getAllByRole("table").length).toBeGreaterThan(0);
    expect(standings.container.querySelectorAll("img")).toHaveLength(0);
    standings.unmount();

    const matches = render(<CategoryView data={categoryData()} section="results" />);
    expect(screen.getByRole("region", { name: /^第\d+節の試合$/ })).toBeInTheDocument();
    expect(matches.container.querySelectorAll("img")).toHaveLength(0);
  });

  it("画面 1・2：色見本はクラブ選択パネルの凡例にだけ残り、ほかの欄（順位表・試合の行・お気に入り）には出ない", () => {
    window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(["j1aa"]));
    const { container, unmount } = render(<CategoryView data={categoryData()} />);

    const swatches = [...container.querySelectorAll(".swatch")];
    // クラブ選択パネルの各クラブに 1 つずつ（線との対応を示す凡例）
    for (const name of ["J1AA", "J1BB", "J1CC", "J1DD"]) {
      const label = screen.getByRole("checkbox", { name: `${name} クラブを表示` }).closest("label")!;
      expect(label.querySelectorAll(".swatch")).toHaveLength(1);
    }
    for (const s of swatches) expect(s.closest("label")).not.toBeNull();
    unmount();

    // 順位表（別のページ）にも節ごとの試合にも色見本は無く、順位表のクラブ名の欄はクラブ名のリンクだけ
    const standings = render(<CategoryView data={categoryData()} section="standings" />);
    expect(standings.container.querySelectorAll(".swatch")).toHaveLength(0);
    const table = screen.getAllByRole("table")[0];
    for (const td of table.querySelectorAll("td.club-name")) {
      expect(td.querySelector(".swatch, img")).toBeNull();
      expect(td.querySelector("a")).not.toBeNull();
    }
  });

  it("画面 3：見出し・節ごとの一覧・対戦成績に画像も色見本も出ず、クラブ名・略称だけ", () => {
    const s2024 = clubSeason("2024", [finished("x1", 5, "aa", "bb", "2024-04-01T10:00:00Z", [2, 1])]);
    const s2025 = clubSeason("2025", [finished("x2", 9, "bb", "aa", "2025-05-01T10:00:00Z", [0, 0])]);
    const { container } = render(
      <ClubPageBody data={s2025} club={s2025.clubs[0]} history={clubHistory([s2024, s2025], "aa")} />,
    );

    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.textContent).toBe("aa FC");
    expect(h1.children).toHaveLength(0);

    // 節ごとの一覧・対戦成績が描画されていること
    expect(screen.getByRole("region", { name: "節ごとの結果" })).toBeInTheDocument();
    const h2h = screen.getByRole("region", { name: "対戦成績" });
    expect(h2h.querySelector(".h2h-home")!.textContent).toBe("bb");

    expect(container.querySelectorAll("img")).toHaveLength(0);
    expect(container.querySelectorAll(".swatch")).toHaveLength(0);
  });

  it("サイドバーのクラブ検索：候補の行はクラブ名と所属だけで、画像も色見本も出ない", () => {
    const plain: ClubEntry[] = [
      { clubId: "kashima", sourceTeamId: "1", category: "j1", name: "鹿島アントラーズ", shortName: "鹿島", color: "#B71940" },
      { clubId: "kashiwa", sourceTeamId: "2", category: "j1", name: "柏レイソル", shortName: "柏", color: "#E3B500" },
    ];
    const entries = plain.map(withBadge);
    const catalog = buildSearchCatalog(entries, []);
    for (const c of catalog) expect(c).not.toHaveProperty("badgeUrl");

    render(
      <SearchCatalogProvider catalog={catalog}>
        <ClubSearch onNavigate={vi.fn()} />
      </SearchCatalogProvider>,
    );
    fireEvent.change(screen.getByRole("combobox", { name: "クラブを検索" }), { target: { value: "か" } });
    const options = screen.getAllByRole("option");
    expect(options.length).toBe(2);
    for (const o of options) {
      expect(o.querySelector("img, .swatch")).toBeNull();
    }
    expect(options[0]).toHaveTextContent("鹿島アントラーズ");
  });

  it("data/ のどの JSON のクラブにも badgeUrl が無い", () => {
    const dataDir = path.join(process.cwd(), "data");
    const files = [
      "clubs.json",
      ...readdirSync(dataDir).filter((f) => /^j[123]\.json$/.test(f)),
      ...readdirSync(path.join(dataDir, "seasons")).flatMap((s) =>
        readdirSync(path.join(dataDir, "seasons", s)).map((f) => path.join("seasons", s, f)),
      ),
    ];
    expect(files.length).toBeGreaterThan(4);
    for (const f of files) {
      const json = JSON.parse(readFileSync(path.join(dataDir, f), "utf8")) as Club[] | SeasonData;
      const clubs = Array.isArray(json) ? json : json.clubs;
      expect(clubs.length, f).toBeGreaterThan(0);
      for (const c of clubs) expect(c, `${f} ${c.clubId}`).not.toHaveProperty("badgeUrl");
    }
  });
});

// AC15（削除）：エンブレムの取得スクリプトは無い
describe("AC15 クラブのエンブレム（削除）", () => {
  it("npm run update-badges と scripts/update-badges.ts が無い", () => {
    const pkg = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8")) as { scripts: Record<string, string> };
    expect(pkg.scripts).not.toHaveProperty("update-badges");
    expect(existsSync(path.join(process.cwd(), "scripts", "update-badges.ts"))).toBe(false);
  });
});
