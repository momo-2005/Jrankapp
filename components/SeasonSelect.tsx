"use client";

import { SEASON } from "@/lib/config";
import { categoriesOf, categoryPath, SEASONS, seasonLabel } from "@/lib/seasons";
import type { Category } from "@/lib/types";

/** 選んだシーズンの画面 1 の URL。そのシーズンに今のカテゴリが無ければ J1（spec 4 章 画面 1） */
export function seasonSwitchPath(season: string, category: Category): string {
  return categoryPath(season, categoriesOf(season).includes(category) ? category : "j1");
}

/** シーズン選択。クエリは引き継がない（クラブがシーズンごとに違うため） */
export function SeasonSelect({ season, category }: { season: string; category: Category }) {
  return (
    <label className="season-select">
      シーズン
      <select value={season} onChange={(e) => window.location.assign(seasonSwitchPath(e.target.value, category))}>
        {SEASONS.map((s) => (
          <option key={s} value={s}>
            {s === SEASON ? `${seasonLabel(s)}（今季）` : seasonLabel(s)}
          </option>
        ))}
      </select>
    </label>
  );
}
