import { describe, expect, it } from "vitest";
import { compareCupRounds, cupRoundLabel } from "@/lib/cups";

// AC109 ラウンドの名前と並び（spec 4 章「カップ戦の共通の決まり」）
describe("AC109 ラウンドの名前と並び", () => {
  it.each([
    ["emperors", 32, "3回戦"],
    ["emperors", 16, "ラウンド16"],
    ["emperors", 2, "2回戦"],
    ["levain", 128, "1回戦"],
    ["acle", 3, "リーグステージ 第3節"],
    ["acle", 400, "予選"],
    ["acl2", 2, "グループステージ 第2節"],
  ] as const)("%s の round %i は「%s」", (cup, round, label) => {
    expect(cupRoundLabel(cup, round)).toBe(label);
  });

  it.each(["emperors", "levain", "acle", "acl2"] as const)("%s：125・150・200・0 と表に無い値", (cup) => {
    expect(cupRoundLabel(cup, 125)).toBe("準々決勝");
    expect(cupRoundLabel(cup, 150)).toBe("準決勝");
    expect(cupRoundLabel(cup, 200)).toBe("決勝");
    expect(cupRoundLabel(cup, 0)).toBe("その他の試合");
    expect(cupRoundLabel(cup, 999)).toBe("ラウンド 999");
  });

  it("表の「—」の欄（例：天皇杯の 400）も「ラウンド {round}」", () => {
    expect(cupRoundLabel("emperors", 400)).toBe("ラウンド 400");
    expect(cupRoundLabel("acle", 128)).toBe("ラウンド 128");
  });

  it("並びは 400 → 160 → 1〜10 → 128 → 64 → 32 → 16 → 125 → 150 → 200 → 0 → 表に無い値（小さい順）", () => {
    const shuffled = [0, 999, 200, 16, 1, 400, 128, 10, 150, 32, 500, 160, 64, 125, 5];
    expect([...shuffled].sort(compareCupRounds)).toEqual([
      400, 160, 1, 5, 10, 128, 64, 32, 16, 125, 150, 200, 0, 500, 999,
    ]);
  });
});
