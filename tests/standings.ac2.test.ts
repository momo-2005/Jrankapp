import { describe, expect, it } from "vitest";
import { computeStandings } from "@/lib/standings";
import { match, season } from "./helpers";

const order = (rows: { clubId: string }[]) => rows.map((r) => r.clubId);

// AC2：勝ち点が同じなら得失点差が大きい方が上。勝ち点・得失点差・総得点が同じなら clubId の昇順
describe("AC2 順位の並び", () => {
  it("勝ち点の多い順に並び、1 位から連番が付く", () => {
    const rows = computeStandings(
      season(["a", "b", "c"], [match(1, "c", "a", [2, 0]), match(2, "c", "b", [0, 0])]),
      2,
    );
    expect(order(rows)).toEqual(["c", "b", "a"]);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it("勝ち点が同じなら得失点差が大きい方が上になる", () => {
    // x: 3-0 勝（+3, 勝点3） / y: 1-0 勝（+1, 勝点3）
    const rows = computeStandings(
      season(["x", "y", "p", "q"], [match(1, "x", "p", [3, 0]), match(1, "y", "q", [1, 0])]),
      1,
    );
    expect(order(rows).slice(0, 2)).toEqual(["x", "y"]);
  });

  it("勝ち点・得失点差が同じなら総得点が多い方が上になる", () => {
    // m: 3-2 勝（+1, 得点3） / n: 1-0 勝（+1, 得点1）
    const rows = computeStandings(
      season(["n", "m", "p", "q"], [match(1, "n", "p", [1, 0]), match(1, "m", "q", [3, 2])]),
      1,
    );
    expect(order(rows).slice(0, 2)).toEqual(["m", "n"]);
  });

  it("勝ち点・得失点差・総得点がすべて同じなら clubId の昇順になる", () => {
    // kobe と gamba は同じ 2-1 勝。並びは clubId 昇順（gamba < kobe）
    const rows = computeStandings(
      season(
        ["kobe", "gamba", "p", "q"],
        [match(1, "kobe", "p", [2, 1]), match(1, "gamba", "q", [2, 1])],
      ),
      1,
    );
    expect(order(rows)).toEqual(["gamba", "kobe", "p", "q"]);
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4]);
  });

  it("入力の並び順に関係なく同じ結果になる", () => {
    const matches = [match(1, "a", "b", [1, 1]), match(1, "c", "d", [0, 0])];
    const forward = computeStandings(season(["a", "b", "c", "d"], matches), 1);
    const reversed = computeStandings(season(["d", "c", "b", "a"], [...matches].reverse()), 1);
    expect(order(forward)).toEqual(order(reversed));
    expect(order(forward)).toEqual(["a", "b", "c", "d"]);
  });
});
