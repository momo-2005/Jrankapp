import { CATEGORY_LABELS, RANK_LINES, SEASON } from "@/lib/config";
import { getPastSeasonsOf } from "@/lib/data";
import { computeRankLines, referenceSeasons } from "@/lib/rankLines";
import { seasonLabel } from "@/lib/seasons";
import type { SeasonData } from "@/lib/types";
import { CategoryTabs } from "./CategoryTabs";
import { CategoryView } from "./CategoryView";
import { SeasonSelect } from "./SeasonSelect";

/** 画面 1 の中身。現行シーズン（/[category]）と過去シーズン（/seasons/...）で共通 */
export function CategoryPageBody({ data }: { data: SeasonData }) {
  // 順位ラインは現行シーズンだけ。過去シーズンのデータはサーバーで集計し、ブラウザには送らない
  const rankLines =
    data.season === SEASON
      ? computeRankLines(RANK_LINES[data.category], referenceSeasons(data, getPastSeasonsOf(data.category)))
      : [];
  return (
    <>
      <div className="page-nav">
        <SeasonSelect season={data.season} category={data.category} />
        <CategoryTabs season={data.season} current={data.category} />
      </div>
      <h1>
        {CATEGORY_LABELS[data.category]} {seasonLabel(data.season)} シーズン
      </h1>
      <CategoryView data={data} rankLines={rankLines} />
    </>
  );
}
