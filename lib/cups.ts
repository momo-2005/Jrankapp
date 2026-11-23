// カップ戦の設定（spec 4 章「カップ戦の共通の決まり」）
import type { CupId } from "./types";

export type CupConfig = {
  /** 画面の名前 */
  label: string;
  /** 正式名（ページの説明にだけ使う） */
  fullName: string;
  /** TheSportsDB の league ID */
  leagueId: string;
  /** 現行シーズン（データ元の s と同じ形） */
  currentSeason: string;
  /** 過去シーズン（古い順） */
  pastSeasons: readonly string[];
};

/** 並び順もこのとおり（天皇杯 → ルヴァン → ACLE → ACL2） */
export const CUPS: Readonly<Record<CupId, CupConfig>> = {
  emperors: {
    label: "天皇杯",
    fullName: "天皇杯 JFA 全日本サッカー選手権大会",
    leagueId: "5637",
    currentSeason: "2026",
    pastSeasons: ["2025"],
  },
  levain: {
    label: "ルヴァンカップ",
    fullName: "JリーグYBCルヴァンカップ",
    leagueId: "5188",
    currentSeason: "2026-2027",
    pastSeasons: ["2022", "2023", "2024", "2025"],
  },
  acle: {
    label: "ACLE",
    fullName: "AFCチャンピオンズリーグエリート",
    leagueId: "4719",
    currentSeason: "2026-2027",
    pastSeasons: ["2024-2025", "2025-2026"],
  },
  acl2: {
    label: "ACL2",
    fullName: "AFCチャンピオンズリーグ2",
    leagueId: "4804",
    currentSeason: "2026-2027",
    pastSeasons: ["2024-2025", "2025-2026"],
  },
};

/** 取り込みで試す候補のラウンド C（spec 5.11-1。20 個） */
export const CUP_ROUND_CANDIDATES: readonly number[] = [
  400, 160, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 16, 32, 64, 128, 125, 150, 200,
];
