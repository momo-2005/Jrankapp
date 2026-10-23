import type { Category } from "./types";

export const SEASON = "2026-2027";

/** 過去シーズンと、そのシーズンにあるカテゴリ（spec 2 章。J3 は 2021 から） */
export const PAST_SEASONS: Readonly<Record<string, readonly Category[]>> = {
  "2025": ["j1", "j2", "j3"],
  "2024": ["j1", "j2", "j3"],
  "2023": ["j1", "j2", "j3"],
  "2022": ["j1", "j2", "j3"],
  "2021": ["j1", "j2", "j3"],
  "2020": ["j1", "j2"],
};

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

/** 画面 1 の勝ち点推移グラフに引く順位ライン（spec 4 章 画面 1。今季の昇格・降格の枠に合わせる） */
export const RANK_LINES: Record<Category, readonly { label: string; rank: number }[]> = {
  j1: [
    { label: "優勝ライン", rank: 1 },
    { label: "残留ライン", rank: 17 },
  ],
  j2: [
    { label: "自動昇格ライン", rank: 2 },
    { label: "プレーオフライン", rank: 6 },
    { label: "残留ライン", rank: 17 },
  ],
  j3: [
    { label: "自動昇格ライン", rank: 2 },
    { label: "プレーオフライン", rank: 6 },
  ],
};
