import { describe, expect, it } from "vitest";
import { computeSituationalRecord } from "@/lib/situational";
import type { Match } from "@/lib/types";
import { match, season } from "./helpers";

/** キックオフ（UTC の ISO）を指定した試合。x がホーム */
function at(kickoffUtc: string, score?: [number, number], status?: Match["status"]): Match {
  return { ...match(1, "x", "p", score, status), kickoff: kickoffUtc };
}

const rec = (played: number, won: number, drawn: number, lost: number) => ({
  played,
  won,
  drawn,
  lost,
  points: won * 3 + drawn,
});
const none = rec(0, 0, 0, 0);

describe("AC56 条件別の成績（計算）", () => {
  it("AC56 の例：間隔・曜日・時間帯の内訳（日本時間で判定。1 試合目は間隔に数えない）", () => {
    // 2026-08-01 は土曜。カッコ内は日本時間
    const data = season(["x", "p"], [
      at("2026-08-29T04:00:00Z", [3, 0]), // 土 13:00 勝（中12日）
      at("2026-08-01T05:00:00Z", [1, 0]), // 土 14:00 勝（1 試合目）
      at("2026-08-05T10:00:00Z", [0, 2]), // 水 19:00 負（中3日）
      at("2026-08-12T10:00:00Z", undefined, "postponed"), // 水 延期：数えず、直前の試合にもならない
      at("2026-08-09T06:00:00Z", [1, 1]), // 日 15:00 分（中3日）
      at("2026-08-16T09:00:00Z", [2, 1]), // 日 18:00 勝（中6日）
      at("2026-08-22T09:00:00Z"), // 土 未実施：数えない
    ]);
    expect(computeSituationalRecord(data, "x")).toEqual({
      rest: { short: rec(2, 0, 1, 1), mid: rec(1, 1, 0, 0), long: rec(1, 1, 0, 0) },
      day: { weekday: rec(1, 0, 0, 1), weekend: rec(4, 3, 1, 0) },
      time: { day: rec(3, 2, 1, 0), night: rec(2, 1, 0, 1) },
    });
  });

  it("アウェイの試合は自クラブから見て数える", () => {
    const away: Match = { ...match(1, "p", "x", [2, 0]), kickoff: "2026-08-01T05:00:00Z" };
    const r = computeSituationalRecord(season(["x", "p"], [away]), "x")!;
    expect(r.day.weekend).toEqual(rec(1, 0, 0, 1));
    expect(computeSituationalRecord(season(["x", "p"], [away]), "p")!.day.weekend).toEqual(rec(1, 1, 0, 0));
  });

  it("UTC 土 15:00（日本時間 日 0:00）は土日・デーゲーム、UTC 金 15:00（日本時間 土 0:00）は土日", () => {
    const sunMidnight = computeSituationalRecord(season(["x", "p"], [at("2026-08-01T15:00:00Z", [1, 0])]), "x")!;
    expect(sunMidnight.day).toEqual({ weekday: none, weekend: rec(1, 1, 0, 0) });
    expect(sunMidnight.time).toEqual({ day: rec(1, 1, 0, 0), night: none });
    const satMidnight = computeSituationalRecord(season(["x", "p"], [at("2026-07-31T15:00:00Z", [1, 0])]), "x")!;
    expect(satMidnight.day).toEqual({ weekday: none, weekend: rec(1, 1, 0, 0) });
  });

  it("17:00 ちょうどはナイトゲーム、16:59 はデーゲーム", () => {
    const r = computeSituationalRecord(
      season(["x", "p"], [at("2026-08-01T07:59:00Z", [1, 0]), at("2026-08-08T08:00:00Z", [0, 1])]),
      "x",
    )!;
    expect(r.time).toEqual({ day: rec(1, 1, 0, 0), night: rec(1, 0, 0, 1) });
  });

  it("間隔の境目：中3日→中3日以下、中4日→中4〜6日、中7日→中7日以上（日本時間の暦日で数える）", () => {
    const r = computeSituationalRecord(
      season(["x", "p"], [
        at("2026-08-01T14:30:00Z", [1, 0]), // 日本時間 8/1 23:30
        at("2026-08-04T15:30:00Z", [1, 0]), // 日本時間 8/5 0:30 → 暦日差 4＝中3日（UTC の日付差 3 では中2日になる）
        at("2026-08-10T05:00:00Z", [1, 1]), // 8/10 → 中4日
        at("2026-08-18T05:00:00Z", [0, 1]), // 8/18 → 中7日
      ]),
      "x",
    )!;
    expect(r.rest).toEqual({ short: rec(1, 1, 0, 0), mid: rec(1, 0, 1, 0), long: rec(1, 0, 0, 1) });
  });

  it("finished の試合が無ければ null", () => {
    expect(computeSituationalRecord(season(["x", "p"], [at("2026-08-01T05:00:00Z")]), "x")).toBeNull();
  });
});
