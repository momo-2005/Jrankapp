import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { computeRankRange } from "@/lib/rankRange";
import { computeStandings } from "@/lib/standings";
import type { Match, SeasonData } from "@/lib/types";
import { club, match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

/** 相手役 d に wins 勝・draws 分して勝ち点を作る（d は勝ち点が低く、残り試合も無い） */
const vsD = (id: string, wins: number, draws: number): Match[] => [
  ...Array.from({ length: wins }, () => match(1, id, "d", [1, 0])),
  ...Array.from({ length: draws }, () => match(1, id, "d", [0, 0])),
];

/** 総当たり：残り試合の結果を全通り調べて、最高（自分より多い数＋1）・最低（自分以上の数＋1）を出す */
function brute(data: SeasonData, clubId: string) {
  const ids = data.clubs.map((c) => c.clubId);
  const base = new Map(computeStandings(data, Infinity).map((r) => [r.clubId, r.points]));
  const remaining = data.matches.filter((m) => m.status !== "finished");
  const above = new Set<number>();
  const atLeast = new Set<number>();
  for (let k = 0; k < 3 ** remaining.length; k++) {
    const pts = new Map(base);
    let x = k;
    let mineAllWon = true;
    let mineAllLost = true;
    for (const m of remaining) {
      const [h, a] = [[3, 0], [1, 1], [0, 3]][x % 3];
      x = Math.floor(x / 3);
      pts.set(m.homeClubId, pts.get(m.homeClubId)! + h);
      pts.set(m.awayClubId, pts.get(m.awayClubId)! + a);
      if (m.homeClubId === clubId) [mineAllWon, mineAllLost] = [mineAllWon && h === 3, mineAllLost && h === 0];
      if (m.awayClubId === clubId) [mineAllWon, mineAllLost] = [mineAllWon && a === 3, mineAllLost && a === 0];
    }
    const me = pts.get(clubId)!;
    const others = ids.filter((id) => id !== clubId).map((id) => pts.get(id)!);
    // 最高は自分が全勝したとき、最低は全敗したときの組み合わせだけで十分（5.7-2-3・4）
    if (mineAllWon) above.add(others.filter((p) => p > me).length + 1);
    if (mineAllLost) atLeast.add(others.filter((p) => p >= me).length + 1);
  }
  return { best: Math.min(...above), worst: Math.max(...atLeast), bestValues: above, worstValues: atLeast };
}

/** 決まった種から作る小さなシーズン（3〜6 クラブ、残り試合 9 以下） */
function randomSeasons(count: number): SeasonData[] {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  const out: SeasonData[] = [];
  while (out.length < count) {
    const ids = Array.from({ length: 3 + Math.floor(rnd() * 4) }, (_, i) => `c${i}`);
    const matches: Match[] = [];
    for (const h of ids)
      for (const a of ids)
        if (h !== a && rnd() < 0.6) {
          matches.push(rnd() < 0.55 ? match(1, h, a, [Math.floor(rnd() * 3), Math.floor(rnd() * 3)]) : match(1, h, a));
        }
    const left = matches.filter((m) => m.status !== "finished").length;
    if (left > 0 && left <= 9) out.push(season(ids, matches));
  }
  return out;
}

const rangeText = () => {
  const item = screen.getByText("順位の見通し").parentElement!;
  return within(item).getByRole("definition").textContent;
};

// AC39：最終順位の範囲
describe("AC39 最終順位の範囲", () => {
  it("(a) 勝ち点 10・10・10 で残りが B 対 C だけなら、A の最高は 2（単純に「ほかが全敗」なら 1 になる例）", () => {
    const data = season(["a", "b", "c", "d"], [...vsD("a", 3, 1), ...vsD("b", 3, 1), ...vsD("c", 3, 1), match(2, "b", "c")]);
    expect(computeStandings(data, Infinity).filter((r) => r.clubId !== "d").map((r) => r.points)).toEqual([10, 10, 10]);
    expect(computeRankRange(data, "a")).toMatchObject({ best: 2, estimated: false });
  });

  it("(b) 勝ち点 10・8・8 で残りが B 対 C だけなら、A の最低は 2（単純に「ほかが全勝」なら 3 になる例）", () => {
    const data = season(["a", "b", "c", "d"], [...vsD("a", 3, 1), ...vsD("b", 2, 2), ...vsD("c", 2, 2), match(2, "b", "c")]);
    expect(computeRankRange(data, "a")).toMatchObject({ best: 1, worst: 2, estimated: false });
  });

  it("小さなシーズンでは、全通りを調べた総当たりと同じ値（厳密）になる", () => {
    for (const data of randomSeasons(60)) {
      for (const c of data.clubs) {
        const got = computeRankRange(data, c.clubId);
        const expected = brute(data, c.clubId);
        expect({ best: got.best, worst: got.worst, estimated: got.estimated }, `${c.clubId}`).toEqual({
          best: expected.best,
          worst: expected.worst,
          estimated: false,
        });
      }
    }
  });

  it("シーズンの全試合が finished なら best＝worst＝順位表（得失点差まで含めた）の順位", () => {
    // a と b は勝ち点 3 で並び、得失点差で a が上
    const data = season(["a", "b", "c"], [match(1, "a", "c", [3, 0]), match(2, "b", "c", [1, 0])]);
    expect(computeRankRange(data, "b")).toEqual({ best: 2, worst: 2, estimated: false });
  });

  it("limit を超えたら estimated: true で、そのときの値も実際にありうる組み合わせから求めた値", () => {
    let checked = 0;
    for (const data of randomSeasons(60)) {
      for (const c of data.clubs) {
        const got = computeRankRange(data, c.clubId, 1);
        if (!got.estimated) continue;
        checked += 1;
        const { bestValues, worstValues, best, worst } = brute(data, c.clubId);
        // 最高（の目安）は実際にありうる値で、本当の最高以上。最低（の目安）は本当の最低以下
        expect(bestValues.has(got.best)).toBe(true);
        expect(got.best).toBeGreaterThanOrEqual(best);
        expect(got.worst).toBeLessThanOrEqual(worst);
        expect(got.best).toBeLessThanOrEqual(got.worst);
        expect(worstValues.has(got.worst) || got.worst === got.best).toBe(true);
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  describe("画面 3 の表示", () => {
    const pending = season(["a", "b", "c", "d"], [...vsD("a", 3, 1), ...vsD("b", 3, 1), ...vsD("c", 3, 1), match(2, "b", "c")]);
    const forbidden = /昇格|降格|残留|優勝/;

    it("「最終順位の範囲 {最高}〜{最低}位」と注記", () => {
      render(<ClubDetail data={pending} club={club("a")} rankRange={{ best: 2, worst: 3, estimated: false }} />);
      expect(rangeText()).toBe(
        "最終順位の範囲 2〜3位勝ち点だけで数えた範囲です。同じ勝ち点のときの順位（得失点差など）は数えていません",
      );
      expect(document.body.textContent).not.toMatch(forbidden);
    });

    it("最高と最低が同じなら「最終順位の範囲 {最高}位」、打ち切ったときは「（目安）」", () => {
      const { unmount } = render(<ClubDetail data={pending} club={club("a")} rankRange={{ best: 2, worst: 2, estimated: false }} />);
      expect(rangeText()).toMatch(/^最終順位の範囲 2位勝ち点だけで/);
      unmount();
      render(<ClubDetail data={pending} club={club("a")} rankRange={{ best: 1, worst: 4, estimated: true }} />);
      expect(rangeText()).toMatch(/^最終順位の範囲（目安）1〜4位勝ち点だけで/);
      expect(document.body.textContent).not.toMatch(forbidden);
    });

    it("全試合が終わったシーズンでは「最終順位 {順位}位」", () => {
      const done = season(["a", "b", "c"], [match(1, "a", "c", [3, 0]), match(2, "b", "c", [1, 0])]);
      render(<ClubDetail data={done} club={club("b")} rankRange={computeRankRange(done, "b")} />);
      expect(rangeText()).toBe("最終順位 2位");
      expect(document.body.textContent).not.toMatch(forbidden);
    });
  });
});
