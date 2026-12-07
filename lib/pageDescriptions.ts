import type { Metadata } from "next";
import { CATEGORY_LABELS } from "./config";
import { seasonLabel } from "./seasons";
import type { Category } from "./types";

/**
 * ページごとの説明文（spec 4 章「全画面共通：検索エンジン向けの情報」。AC120）。
 * シーズン表記・カテゴリ名・クラブ名・大会の画面の名前は画面と同じものを使う
 */

/** ルートの layout の既定（ホームページ・設定など、下に無いページ） */
export const DEFAULT_DESCRIPTION =
  "J1・J2・J3 の勝ち点と順位の推移を、節ごとのグラフで見られる非公式サイト。日程・結果、節ごとの順位表、クラブごとの記録、過去シーズンとの比較も見られます。";

export const COMPARE_DESCRIPTION =
  "シーズン・カテゴリをまたいで、最大 6 クラブの勝ち点・順位の推移を重ねて比べられます。過去の優勝・昇格・残留ラインとも比べられます。";

export const PRIVACY_DESCRIPTION =
  "TableTrace のプライバシーポリシー。アクセス解析とブラウザへの保存について説明します。";

/** 画面 1 */
export function categoryDescription(season: string, category: Category): string {
  return `${CATEGORY_LABELS[category]} ${seasonLabel(season)} シーズンの勝ち点推移・順位推移を、節ごとのグラフで。節ごとの順位表と試合結果、攻撃と守備の散布図も見られます。`;
}

/** 順位表・節ごとの試合・攻撃と守備のページ（状況の文のあとに続く文。AC136） */
export function sectionDescription(page: "standings" | "matches" | "attack-defense", season: string, category: Category): string {
  const base = `${CATEGORY_LABELS[category]} ${seasonLabel(season)} シーズン`;
  if (page === "standings") return `${base}の節ごとの順位表。ホーム・アウェイ・直近 5 試合の順位表も見られます。`;
  if (page === "matches") return `${base}の節ごとの試合結果と日程。`;
  return `${base}の全クラブの得点と失点を、散布図で比べられます。`;
}

/** 画面 3 */
export function clubDescription(clubName: string, season: string, category: Category): string {
  return `${clubName}（${CATEGORY_LABELS[category]}）の ${seasonLabel(season)} シーズンの勝ち点・順位の推移、試合結果、記録、対戦成績。`;
}

/** 画面 5 */
export function resultsDescription(season: string, category: Category): string {
  return `${CATEGORY_LABELS[category]} ${seasonLabel(season)} シーズンの対戦表（星取表）。全クラブどうしの結果を一覧で見られます。`;
}

/** 画面 6 */
export function cupDescription(cupLabel: string, season: string): string {
  return `${cupLabel} ${seasonLabel(season)} のラウンドごとの試合と結果。`;
}

/** 日程・結果 `/schedule` の説明文（spec「全画面共通：検索エンジン向けの情報」。AC145） */
export const SCHEDULE_DESCRIPTION = "J1・J2・J3 とカップ戦の、日ごとの試合の予定と結果。お気に入りクラブの試合を一番上に出します。";

/** `<meta name="description">`・`og:description`・`twitter:description` に同じ文を入れる */
export function descriptionMetadata(description: string): Pick<Metadata, "description" | "openGraph" | "twitter"> {
  return { description, openGraph: { description }, twitter: { description } };
}
