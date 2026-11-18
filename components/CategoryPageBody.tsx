import Link from "next/link";
import { CATEGORY_LABELS, SEASON } from "@/lib/config";
import { resultsPath, seasonLabel } from "@/lib/seasons";
import type { SeasonData } from "@/lib/types";
import { CategoryTabs } from "./CategoryTabs";
import { CategoryView } from "./CategoryView";
import { SeasonReview } from "./SeasonReview";
import { SeasonSelect } from "./SeasonSelect";

/** 画面 1 の中身。現行シーズン（/[category]）と過去シーズン（/seasons/...）で共通 */
export function CategoryPageBody({ data }: { data: SeasonData }) {
  return (
    <CategoryView
      data={data}
      intro={
        <>
          {/* 見出しの右にシーズン選択、その下にカテゴリタブ（Figma 01 カテゴリトップ / Overview） */}
          <div className="page-head">
            <h1>
              {CATEGORY_LABELS[data.category]} {seasonLabel(data.season)} シーズン
            </h1>
            <SeasonSelect season={data.season} category={data.category} />
          </div>
          <CategoryTabs season={data.season} current={data.category} />
          <p className="page-links">
            <Link href={resultsPath(data.season, data.category)}>対戦表</Link>
          </p>
          {/* 振り返りは過去シーズンだけ（spec 4 章 画面 1） */}
          {data.season !== SEASON ? <SeasonReview data={data} /> : null}
        </>
      }
    />
  );
}
