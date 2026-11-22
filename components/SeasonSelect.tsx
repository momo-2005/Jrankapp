"use client";

import { SEASON } from "@/lib/config";
import { categoriesOf, pagePath, SEASONS, seasonLabel, type CategoryPage } from "@/lib/seasons";
import type { Category } from "@/lib/types";

/** 選んだシーズンの画面 1（または画面 5）の URL。そのシーズンに今のカテゴリが無ければ J1（spec 4 章 画面 1・画面 5） */
export function seasonSwitchPath(season: string, category: Category, page: CategoryPage = "category"): string {
  return pagePath(page, season, categoriesOf(season).includes(category) ? category : "j1");
}

/** シーズン選択。クエリは引き継がない（クラブがシーズンごとに違うため） */
export function SeasonSelect({
  season,
  category,
  page = "category",
}: {
  season: string;
  category: Category;
  page?: CategoryPage;
}) {
  return (
    <label className="season-select">
      {/* 狭い画面の画面 1 では文字を隠す（読み上げ名には残す。AC103） */}
      <span className="season-select-label">シーズン</span>
      <select value={season} onChange={(e) => window.location.assign(seasonSwitchPath(e.target.value, category, page))}>
        {SEASONS.map((s) => (
          <option key={s} value={s}>
            {s === SEASON ? `${seasonLabel(s)}（今季）` : seasonLabel(s)}
          </option>
        ))}
      </select>
    </label>
  );
}
