import Link from "next/link";
import { CATEGORY_LABELS } from "@/lib/config";
import { resultsPath, seasonLabel } from "@/lib/seasons";
import type { SeasonData } from "@/lib/types";
import { CategoryTabs } from "./CategoryTabs";
import { CategoryView } from "./CategoryView";
import { SeasonSelect } from "./SeasonSelect";

/** 画面 1 の中身。現行シーズン（/[category]）と過去シーズン（/seasons/...）で共通 */
export function CategoryPageBody({ data }: { data: SeasonData }) {
  return (
    <>
      <div className="page-nav">
        <SeasonSelect season={data.season} category={data.category} />
        <CategoryTabs season={data.season} current={data.category} />
      </div>
      <h1>
        {CATEGORY_LABELS[data.category]} {seasonLabel(data.season)} シーズン
      </h1>
      <p className="page-links">
        <Link href={resultsPath(data.season, data.category)}>対戦表</Link>
      </p>
      <CategoryView data={data} />
    </>
  );
}
