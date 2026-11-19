import { describe, expect, it } from "vitest";
import { computeStandings } from "@/lib/standings";
import { match, season } from "./helpers";

const order = (rows: { clubId: string }[]) => rows.map((r) => r.clubId);
const before = (rows: { clubId: string }[], a: string, b: string) =>
  order(rows).indexOf(a) < order(rows).indexOf(b);

// AC77：勝ち点・得失点差・総得点が同じなら、当該クラブ間の対戦成績で並べる（全体の表だけ）
describe("AC77 当該クラブ間の対戦成績で並べる", () => {
  // 第 1 節 zz（ホーム）1–0 aa、第 2 節 aa（ホーム）1–0 p・q（ホーム）1–0 zz
  // → aa・zz とも 3 点・得失点差 0・総得点 1。直接の試合は zz の 1 勝
  const twoClubs = season(
    ["aa", "zz", "p", "q"],
    [match(1, "zz", "aa", [1, 0]), match(2, "aa", "p", [1, 0]), match(2, "q", "zz", [1, 0])],
  );

  it("全体の表では、直接の試合に勝った zz が aa より上になる", () => {
    const rows = computeStandings(twoClubs, 2);
    const aa = rows.find((r) => r.clubId === "aa")!;
    const zz = rows.find((r) => r.clubId === "zz")!;
    // 前提：①〜③が同じ
    expect([aa.points, aa.goalDiff, aa.goalsFor]).toEqual([zz.points, zz.goalDiff, zz.goalsFor]);
    expect(before(rows, "zz", "aa")).toBe(true);
    expect(zz.rank).toBe(aa.rank - 1);
  });

  it.each(["home", "away", "form"] as const)(
    "「%s」の表では①〜③が同じなら clubId の昇順（aa が上）のまま",
    (table) => {
      const rows = computeStandings(twoClubs, 2, table);
      const aa = rows.find((r) => r.clubId === "aa")!;
      const zz = rows.find((r) => r.clubId === "zz")!;
      expect([aa.points, aa.goalDiff, aa.goalsFor]).toEqual([zz.points, zz.goalDiff, zz.goalsFor]);
      expect(before(rows, "aa", "zz")).toBe(true);
    },
  );

  it("3 クラブが①〜③すべて同じとき、3 クラブどうしの試合の勝ち点（cc 6・aa 3・bb 0）で並ぶ", () => {
    // 3 クラブどうし：cc 1–0 aa、cc 1–0 bb、aa 1–0 bb
    // 外のクラブとの試合で、3 クラブとも 9 点・6 得点・4 失点にそろえる
    const data = season(
      ["aa", "bb", "cc", "o1", "o2", "o3", "o4", "o5", "o6", "o7"],
      [
        match(1, "cc", "aa", [1, 0]),
        match(2, "cc", "bb", [1, 0]),
        match(3, "aa", "bb", [1, 0]),
        // cc：4–1 勝・0–3 負
        match(4, "cc", "o1", [4, 1]),
        match(5, "cc", "o2", [0, 3]),
        // aa：3–2 勝・2–1 勝
        match(4, "aa", "o3", [3, 2]),
        match(5, "aa", "o4", [2, 1]),
        // bb：2–0 勝・2–1 勝・2–1 勝
        match(4, "bb", "o5", [2, 0]),
        match(5, "bb", "o6", [2, 1]),
        match(6, "bb", "o7", [2, 1]),
      ],
    );
    const rows = computeStandings(data, 6);
    const group = rows.filter((r) => ["aa", "bb", "cc"].includes(r.clubId));
    for (const row of group) {
      expect([row.points, row.goalsFor, row.goalsAgainst]).toEqual([9, 6, 4]);
    }
    expect(order(rows).slice(0, 3)).toEqual(["cc", "aa", "bb"]);
    expect(rows.slice(0, 3).map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it("当該クラブ間の勝ち点が同じなら、当該クラブ間の得失点差で並ぶ", () => {
    // 直接：zz 3–0 aa、aa 1–0 zz → 直接の勝ち点は 3 対 3、得失点差は zz +2
    // 外：zz 3–2 q、aa 5–0 p → 全体は両方 6 点・6 得点・3 失点
    const rows = computeStandings(
      season(
        ["aa", "zz", "p", "q"],
        [
          match(1, "zz", "aa", [3, 0]),
          match(2, "aa", "zz", [1, 0]),
          match(3, "zz", "q", [3, 2]),
          match(3, "aa", "p", [5, 0]),
        ],
      ),
      3,
    );
    const aa = rows.find((r) => r.clubId === "aa")!;
    const zz = rows.find((r) => r.clubId === "zz")!;
    expect([aa.points, aa.goalsFor, aa.goalsAgainst]).toEqual([6, 6, 3]);
    expect([zz.points, zz.goalsFor, zz.goalsAgainst]).toEqual([6, 6, 3]);
    expect(before(rows, "zz", "aa")).toBe(true);
  });

  it("3 クラブの当該クラブ間の成績が全員同じ（1–0 の三すくみ）なら clubId の昇順になる", () => {
    // cc 1–0 aa、aa 1–0 bb、bb 1–0 cc → 3 クラブとも 3 点・1 得点・1 失点
    const rows = computeStandings(
      season(
        ["cc", "bb", "aa"],
        [match(1, "cc", "aa", [1, 0]), match(2, "aa", "bb", [1, 0]), match(3, "bb", "cc", [1, 0])],
      ),
      3,
    );
    expect(order(rows)).toEqual(["aa", "bb", "cc"]);
  });

  it("当該クラブ間の試合が 1 つも無ければ clubId の昇順になる", () => {
    // zz・aa とも外のクラブに 2–1 で勝っただけ
    const rows = computeStandings(
      season(["zz", "aa", "p", "q"], [match(1, "zz", "p", [2, 1]), match(1, "aa", "q", [2, 1])]),
      1,
    );
    expect(order(rows).slice(0, 2)).toEqual(["aa", "zz"]);
  });

  it("当該クラブ間の試合が引き分けだけ（成績が同じ）なら clubId の昇順になる", () => {
    // zz 1–1 aa、そのあと両方とも外のクラブに 1–0 勝
    const rows = computeStandings(
      season(
        ["zz", "aa", "p", "q"],
        [match(1, "zz", "aa", [1, 1]), match(2, "zz", "p", [1, 0]), match(2, "aa", "q", [1, 0])],
      ),
      2,
    );
    expect(order(rows).slice(0, 2)).toEqual(["aa", "zz"]);
  });

  it("第 N 節より後の当該クラブ間の試合は数えない", () => {
    // 第 3 節の zz 1–0 aa は N＝2 では数えない（第 1・2 節で aa・zz は同じ成績）
    const rows = computeStandings(
      season(
        ["aa", "zz", "p", "q"],
        [
          match(1, "aa", "p", [1, 0]),
          match(2, "zz", "q", [1, 0]),
          match(3, "zz", "aa", [1, 0]),
        ],
      ),
      2,
    );
    expect(order(rows).slice(0, 2)).toEqual(["aa", "zz"]);
  });
});
