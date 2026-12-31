import { SEASON } from "@/lib/config";
import { previousAttackDefense } from "@/lib/attackDefense";
import { buildCatalog } from "@/lib/compareData";
import { getAnySeason } from "@/lib/data";
import { categorySwitchHrefs, seasonSwitchHrefs } from "@/lib/pageLinks";
import { categoryRaceStatus, categoryStatus } from "@/lib/pageStatus";
import { pastViewOf } from "@/lib/pastView";
import type { RankLine } from "@/lib/rankLines";
import { pageHeading, SECTION_PAGES } from "@/lib/sections";
import { previousSeasonOf } from "@/lib/seasons";
import type { SeasonData } from "@/lib/types";
import type { Section } from "@/lib/viewState";
import { CategoryTabs } from "./CategoryTabs";
import { CategoryView } from "./CategoryView";
import { SeasonReview } from "./SeasonReview";
import { SeasonSelect } from "./SeasonSelect";
import { SectionTabs } from "./SectionTabs";
import { ShareButton } from "./ShareButton";

/**
 * 推移グラフ・順位表・節ごとの試合・攻撃と守備のページの中身（spec 4 章「画面 1：セクションのページ」）。
 * 現行シーズン（/[category]/…）と過去シーズン（/seasons/…）で共通
 */
export function CategoryPageBody({
  data,
  section = "chart",
  pastDatasets = {},
  pastLines = [],
}: {
  data: SeasonData;
  section?: Section;
  /** 推移グラフの「過去と比較」の項目（URL の items）が使う、このページに無いデータ（AC149） */
  pastDatasets?: Record<string, SeasonData>;
  /** 推移グラフの「過去と比較」の URL の lines のライン（サーバーで集計した値。AC156） */
  pastLines?: RankLine[];
}) {
  const page = SECTION_PAGES[section];
  // 推移グラフの「過去と比較」。過去シーズンのデータはブラウザに送らず、ラインの値だけを渡す（AC148）
  const pastView = section === "chart" ? pastViewOf(data) : null;
  // 散布図の「前季と比べる」（spec AC96）。前季の試合データはブラウザに送らず、点だけを渡す
  const previousSeason = previousSeasonOf(data.season);
  const previousScatter =
    section === "scatter"
      ? previousAttackDefense(data, previousSeason ? getAnySeason(previousSeason, data.category) : undefined)
      : null;
  return (
    <CategoryView
      data={data}
      section={section}
      previousScatter={previousScatter}
      past={pastView ? { pastView, catalog: buildCatalog(), datasets: pastDatasets, lines: pastLines } : null}
      intro={
        <>
          {/* どのページにも共通の上の部分：見出しの行・状況の文・カテゴリタブ・セクションタブ（AC135）。
              760px 未満は .page-top のグリッドで並べ替えて見せる（HTML の順は変えない。AC160） */}
          <div className="page-top">
            <div className="page-head">
              <h1>{pageHeading(page, data.season, data.category)}</h1>
              <div className="page-head-tools">
                <SeasonSelect season={data.season} category={data.category} page={page} hrefs={seasonSwitchHrefs(page, data.category)} />
                <ShareButton moreOnNarrow />
              </div>
            </div>
            {/* 状況の文のすぐ後ろに境目の文を続ける（spec 画面 1「境目の文」。AC157） */}
            <p className="page-status">{categoryStatus(data) + categoryRaceStatus(data)}</p>
            <CategoryTabs current={data.category} links={categorySwitchHrefs(page, data.season)} page={page} />
            <SectionTabs data={data} current={page} />
          </div>
        </>
      }
      // 振り返りは過去シーズンの推移グラフのページだけで、中身の下のいちばん後ろ（spec「画面 1：セクションのページ」。AC139）
      outro={section === "chart" && data.season !== SEASON ? <SeasonReview data={data} /> : null}
    />
  );
}
