import { CATEGORY_LABELS, SEASON } from "@/lib/config";
import { previousAttackDefense } from "@/lib/attackDefense";
import { getAnySeason } from "@/lib/data";
import { previousSeasonOf, seasonLabel } from "@/lib/seasons";
import type { SeasonData } from "@/lib/types";
import { CategoryTabs } from "./CategoryTabs";
import { CategoryView } from "./CategoryView";
import { SeasonReview } from "./SeasonReview";
import { SeasonSelect } from "./SeasonSelect";
import { ShareButton } from "./ShareButton";
import { categoryStatus } from "@/lib/pageStatus";

/** 画面 1 の中身。現行シーズン（/[category]）と過去シーズン（/seasons/...）で共通 */
export function CategoryPageBody({ data }: { data: SeasonData }) {
  // 散布図の「前季と比べる」（spec AC96）。前季の試合データはブラウザに送らず、点だけを渡す
  const previousSeason = previousSeasonOf(data.season);
  const previousScatter = previousAttackDefense(data, previousSeason ? getAnySeason(previousSeason, data.category) : undefined);
  return (
    <CategoryView
      data={data}
      previousScatter={previousScatter}
      intro={
        <>
          {/* 見出しの右にシーズン選択と共有のボタン（AC103）、その下にカテゴリタブ（Figma 01 カテゴリトップ / Overview） */}
          <div className="page-head">
            <h1>
              {CATEGORY_LABELS[data.category]} {seasonLabel(data.season)} 勝ち点・順位推移
            </h1>
            <div className="page-head-tools">
              <SeasonSelect season={data.season} category={data.category} />
              <ShareButton />
            </div>
          </div>
          <p className="page-status">{categoryStatus(data)}</p>
          <CategoryTabs season={data.season} current={data.category} />
          {/* 対戦表（画面 5）への入口はサイドバー（spec 4 章「全画面共通：サイドバー」） */}
          {/* 振り返りは過去シーズンだけ（spec 4 章 画面 1） */}
          {data.season !== SEASON ? <SeasonReview data={data} /> : null}
        </>
      }
    />
  );
}
