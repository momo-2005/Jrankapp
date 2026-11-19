import { badgeSrc } from "@/lib/badge";
import { CATEGORY_LABELS } from "@/lib/config";
import { computeRankRange } from "@/lib/rankRange";
import type { SeasonTrend } from "@/lib/seasonTrends";
import type { SimilarPastView } from "@/lib/similarPast";
import { computeSituationalRecord } from "@/lib/situational";
import { computeLeagueAverages } from "@/lib/leagueAverage";
import { categoryRankSeries } from "@/lib/categoryHistory";
import { availableSections } from "@/lib/sections";
import { seasonLabel } from "@/lib/seasons";
import type { HistoryMatch } from "@/lib/headToHead";
import type { Club, SeasonData } from "@/lib/types";
import { BackToCategoryLink } from "./BackToCategoryLink";
import { ClubBadge } from "./ClubBadge";
import { ClubActions } from "./ClubActions";
import { ClubDetail } from "./ClubDetail";
import { FavoriteButton } from "./FavoriteButton";
import { PageSidebarLayout } from "./PageSidebarLayout";
import { SeasonTrends } from "./SeasonTrends";

type Props = {
  data: SeasonData;
  club: Club;
  /** 対戦成績用の、そのクラブの全シーズン・全カテゴリの試合（lib/headToHead の clubHistory）。省略時は対戦記録なし */
  history?: readonly HistoryMatch[];
  /** 年ごとの特徴（lib/seasonTrends の clubSeasonTrends）。省略時は出さない */
  trends?: readonly SeasonTrend[];
  /** 過去の似た勝ち点のクラブ（lib/similarPast の similarPastView）。null・省略時は出さない */
  similar?: SimilarPastView | null;
};

/** 画面 3 の中身。現行シーズンと過去シーズンで共通 */
export function ClubPageBody({ data, club, history, trends, similar }: Props) {
  return (
    // 全画面共通のサイドバー（spec 4 章「全画面共通：サイドバー」）
    <PageSidebarLayout season={data.season} category={data.category} sections={availableSections(data)}>
      <BackToCategoryLink category={data.category} season={data.season} />
      {/* ☆ を h1 の中に置くと、ボタンの読み上げ名が見出しの名前に混ざるので外に並べる */}
      <div className="club-heading">
        <h1>
          <ClubBadge src={badgeSrc(club)} color={club.color} />
          {club.name}
        </h1>
        <FavoriteButton clubId={club.clubId} clubName={club.name} />
      </div>
      <p className="club-season">
        {seasonLabel(data.season)} {CATEGORY_LABELS[data.category]}
      </p>
      <ClubActions data={data} clubId={club.clubId} />
      {/* 最終順位の範囲はサーバー側（ページを作るとき）で計算する（spec 5.7） */}
      <ClubDetail data={data} club={club} history={history} rankRange={computeRankRange(data, club.clubId)}
        similar={similar}
        situational={computeSituationalRecord(data, club.clubId)}
        league={computeLeagueAverages(data)}
      />
      {trends ? (
        <SeasonTrends
          clubId={club.clubId}
          season={data.season}
          trends={trends}
          categoryRanks={categoryRankSeries(trends)}
        />
      ) : null}
    </PageSidebarLayout>
  );
}
