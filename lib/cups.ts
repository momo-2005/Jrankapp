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

/** 1〜10 の名前（大会ごと。spec 4 章「ラウンド」の表） */
const NUMBERED_ROUND: Readonly<Record<CupId, (n: number) => string>> = {
  emperors: (n) => `${n}回戦`,
  // ※要確認（spec）：年によって意味が違う。取り込み後に公式の大会の形と見比べて直す
  levain: (n) => `グループステージ 第${n}節`,
  acle: (n) => `リーグステージ 第${n}節`,
  acl2: (n) => `グループステージ 第${n}節`,
};

/** 1〜10 以外の round の名前。大会に無い（表の「—」）ものは undefined */
const NAMED_ROUND: Readonly<Record<number, Partial<Record<CupId, string>>>> = {
  400: { acle: "予選", acl2: "予選" },
  160: { levain: "プレーオフ", acle: "プレーオフ", acl2: "プレーオフ" },
  128: { levain: "1回戦" },
  64: { levain: "2回戦" },
  32: { emperors: "3回戦", levain: "3回戦" },
  16: { emperors: "ラウンド16", levain: "ラウンド16", acle: "ラウンド16", acl2: "ラウンド16" },
  125: { emperors: "準々決勝", levain: "準々決勝", acle: "準々決勝", acl2: "準々決勝" },
  150: { emperors: "準決勝", levain: "準決勝", acle: "準決勝", acl2: "準決勝" },
  200: { emperors: "決勝", levain: "決勝", acle: "決勝", acl2: "決勝" },
  0: { emperors: "その他の試合", levain: "その他の試合", acle: "その他の試合", acl2: "その他の試合" },
};

const isNumbered = (round: number) => Number.isInteger(round) && round >= 1 && round <= 10;

/** ラウンドの画面の名前（spec 4 章「カップ戦の共通の決まり」のラウンドの表） */
export function cupRoundLabel(cup: CupId, round: number): string {
  if (isNumbered(round)) return NUMBERED_ROUND[cup](round);
  return NAMED_ROUND[round]?.[cup] ?? `ラウンド ${round}`;
}

/** ラウンドの並び：400 → 160 → 1〜10 → 128 → 64 → 32 → 16 → 125 → 150 → 200 → 0 → 表に無い値（小さい順） */
const ROUND_ORDER: readonly number[] = [400, 160, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 128, 64, 32, 16, 125, 150, 200, 0];

export function compareCupRounds(a: number, b: number): number {
  const ia = ROUND_ORDER.indexOf(a);
  const ib = ROUND_ORDER.indexOf(b);
  if (ia !== -1 && ib !== -1) return ia - ib;
  if (ia !== -1) return -1;
  if (ib !== -1) return 1;
  // round は取り込みで 0 以上の整数に限っている。NaN が来てもソートの比較が NaN を返さないようにする
  return a - b || 0;
}
