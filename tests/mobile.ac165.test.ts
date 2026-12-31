import { describe, expect, it } from "vitest";
import { MOBILE_DEFAULT_CLUBS, mobileDefaultClubs } from "@/lib/mobileClubs";

const ORDER = ["a", "b", "c", "d", "e", "f", "g", "h"];

// AC165：スマホの初めの選択（関数）（spec「全画面共通：スマホの画面」のフェーズ 2）
describe("AC165 スマホの初めの選択（関数）", () => {
  it("お気に入りが無ければ上位 6 クラブ", () => {
    expect(mobileDefaultClubs(ORDER, [], 6)).toEqual(["a", "b", "c", "d", "e", "f"]);
  });

  it("お気に入り h を含めて 6 クラブ（このカテゴリにいない x は無視）。並びは順位表の順", () => {
    expect(mobileDefaultClubs(ORDER, ["h", "x"], 6)).toEqual(["a", "b", "c", "d", "e", "h"]);
  });

  it("お気に入りが 7 つなら登録順の先頭 6 つを、順位表の順で返す", () => {
    expect(mobileDefaultClubs(ORDER, ["h", "g", "f", "e", "d", "c", "b"], 6)).toEqual(["c", "d", "e", "f", "g", "h"]);
  });

  it("クラブが 4 つならその 4 つすべて", () => {
    expect(mobileDefaultClubs(["a", "b", "c", "d"], [], 6)).toEqual(["a", "b", "c", "d"]);
  });

  it("お気に入りが Set（登録順）でもよく、上限の既定は 6", () => {
    expect(MOBILE_DEFAULT_CLUBS).toBe(6);
    expect(mobileDefaultClubs(ORDER, new Set(["g"]))).toEqual(["a", "b", "c", "d", "e", "g"]);
  });
});
