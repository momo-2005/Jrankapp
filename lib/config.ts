import type { Category } from "./types";

export const SEASON = "2026-2027";

/** 各カテゴリ 20 クラブのホーム＆アウェイ 2 回戦総当たり */
export const TOTAL_ROUNDS = 38;

/** TheSportsDB の league ID（spec 3 章） */
export const LEAGUE_IDS: Record<Category, string> = {
  j1: "4633",
  j2: "4824",
  j3: "4967",
};

export const CATEGORY_LABELS: Record<Category, string> = {
  j1: "J1",
  j2: "J2",
  j3: "J3",
};
