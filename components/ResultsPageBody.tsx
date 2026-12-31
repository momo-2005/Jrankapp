import Link from "next/link";
import { categorySwitchHrefs, seasonSwitchHrefs } from "@/lib/pageLinks";
import { categoryStatus } from "@/lib/pageStatus";
import { cellKey, cellLabel, homeResult, resultsGrid } from "@/lib/results";
import { clubPath } from "@/lib/seasons";
import type { SeasonData } from "@/lib/types";
import { pageHeading } from "@/lib/sections";
import { CategoryTabs } from "./CategoryTabs";
import { SeasonSelect } from "./SeasonSelect";
import { ScrollHint } from "./ScrollHint";
import { SectionTabs } from "./SectionTabs";
import { ShareButton } from "./ShareButton";

/** 画面 5：対戦表（星取表）。現行シーズンと過去シーズンで共通 */
export function ResultsPageBody({ data }: { data: SeasonData }) {
  const { clubs, cells } = resultsGrid(data);

  return (
    <>
      {/* 画面 1 のほかのページと同じ上の部分：見出しの行・状況の文・カテゴリタブ・セクションタブ（spec 4 章 画面 5。AC135） */}
      {/* 760px 未満は .page-top のグリッドで画面 1 と同じ並びにする（AC160） */}
      <div className="page-top">
        <div className="page-head">
          <h1>{pageHeading("results", data.season, data.category)}</h1>
          <div className="page-head-tools">
            <SeasonSelect season={data.season} category={data.category} page="results" hrefs={seasonSwitchHrefs("results", data.category)} />
            <ShareButton moreOnNarrow />
          </div>
        </div>
        <p className="page-status">{categoryStatus(data)}</p>
        <CategoryTabs current={data.category} links={categorySwitchHrefs("results", data.season)} page="results" />
        <SectionTabs data={data} current="results" />
      </div>
      <section className="results-grid" aria-labelledby="results-caption">
        <p id="results-caption" className="results-note">
          行がホーム、列がアウェイ。色はホームから見た結果です
        </p>
        <ul className="results-legend" aria-hidden>
          <li><span className="results-swatch result-cell-win" />勝</li>
          <li><span className="results-swatch result-cell-draw" />分</li>
          <li><span className="results-swatch result-cell-loss" />負</li>
        </ul>
        {/* 右に続きがある間は影と「横にスクロールできます →」を出す（760px 未満だけ。AC170） */}
        <ScrollHint labelledBy="results-caption">
          <table aria-labelledby="results-caption">
            <thead>
              <tr>
                <td className="results-corner" />
                {clubs.map(({ club }) => (
                  <th key={club.clubId} scope="col" aria-label={club.name}>
                    {club.shortName}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {clubs.map(({ club: home, rank }) => (
                <tr key={home.clubId} data-club-id={home.clubId}>
                  <th scope="row" className="results-row-head">
                    <span className="results-rank">{rank}</span>
                    <Link href={clubPath(data.season, data.category, home.clubId)} aria-label={home.name}>
                      {home.shortName}
                    </Link>
                  </th>
                  {clubs.map(({ club: away }) => {
                    if (away.clubId === home.clubId) {
                      return <td key={away.clubId} className="results-cell results-self" aria-label="同じクラブ" />;
                    }
                    const matches = cells.get(cellKey(home.clubId, away.clubId)) ?? [];
                    return (
                      <td key={away.clubId} className="results-cell" data-away={away.clubId}>
                        {matches.map((match) => {
                          const result = homeResult(match);
                          return (
                            <span
                              key={match.matchId}
                              className={result ? `results-score result-cell-${result}` : "results-score pending"}
                              role="img"
                              aria-label={cellLabel(match, home.name, away.name)}
                            >
                              {result ? `${match.homeScore}–${match.awayScore}` : "—"}
                            </span>
                          );
                        })}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollHint>
      </section>
    </>
  );
}
