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

/** 画面 1 の「過去と比較」で重ねる昇格・優勝ラインの順位（RANK_LINES のうち。spec 4 章 画面 1。AC148） */
export const PAST_VIEW_LINES: Record<Category, readonly number[]> = {
  j1: [1],
  j2: [2, 6],
  j3: [2, 6],
};

/**
 * 画面 2 の順位表の境目の線（spec 4 章 画面 2「境目の線」）。シーズンごとの規定の区切り。
 * promotion＝自動昇格圏の最後の順位 a、playoff＝昇格プレーオフ圏の最後の順位 b、
 * playoffRelegation＝入れ替え戦圏の最初の順位 c、relegation＝降格圏の最初の順位 d。
 * 2020〜2025 は各年の規定と、データの翌シーズンの所属で確かめた値。
 * J3 の下位（JFL との入れ替え）は順位だけでは決まらないため入れない（決定事項）
 */
export type StandingsZoneConfig = {
  /** ACL本大会圏（2020〜2022。翌年の ACL の本大会に直接出る枠の基本の規定）の最後の順位 */
  acl?: number;
  /** ACLプレーオフ圏（ACL のプレーオフから出る）の最後の順位 */
  aclPlayoff?: number;
  /** ACLE本大会圏（2023〜。ACLE のリーグステージに直接出る）の最後の順位 */
  acle?: number;
  /** ACLEプレーオフ圏（ACLE のプレーオフ・プレリミナリーステージから出る）の最後の順位 */
  aclePlayoff?: number;
  /** ACL2圏の最後の順位（直前の ACL の圏の次の順位から） */
  acl2?: number;
  promotion?: number;
  playoff?: number;
  playoffRelegation?: number;
  relegation?: number;
};

export const STANDINGS_ZONES: Readonly<
  Record<string, Partial<Record<Category, StandingsZoneConfig>>>
> = {
  "2020": { j1: { acl: 2, aclPlayoff: 3 }, j2: { promotion: 2 } },
  "2021": { j1: { acl: 2, aclPlayoff: 3, relegation: 17 }, j2: { promotion: 2, relegation: 19 }, j3: { promotion: 2 } },
  "2022": {
    j1: { acl: 2, aclPlayoff: 3, playoffRelegation: 16, relegation: 17 },
    j2: { promotion: 2, playoff: 6, relegation: 21 },
    j3: { promotion: 2 },
  },
  "2023": {
    j1: { acle: 2, acl2: 3, relegation: 18 },
    j2: { promotion: 2, playoff: 6, relegation: 21 },
    j3: { promotion: 2 },
  },
  "2024": {
    j1: { acle: 3, relegation: 18 },
    j2: { promotion: 2, playoff: 6, relegation: 18 },
    j3: { promotion: 2, playoff: 6 },
  },
  "2025": {
    j1: { acle: 2, aclePlayoff: 3, relegation: 18 },
    j2: { promotion: 2, playoff: 6, relegation: 18 },
    j3: { promotion: 2, playoff: 6 },
  },
  // ※要確認：2026/27 試合実施要項で降格の枠を確かめる（spec 4 章 画面 2）
  "2026-2027": {
    j1: { acle: 2, aclePlayoff: 5, relegation: 18 },
    j2: { promotion: 2, playoff: 6, relegation: 18 },
    j3: { promotion: 2, playoff: 6 },
  },
};
