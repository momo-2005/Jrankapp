import { CATEGORY_LABELS } from "@/lib/config";
import type { SeasonTrend } from "@/lib/seasonTrends";
import type { SimilarPastView } from "@/lib/similarPast";
import { computeSituationalRecord } from "@/lib/situational";
import { computeLeagueAverages } from "@/lib/leagueAverage";
import { categoryRankSeries } from "@/lib/categoryHistory";
import { attackTrail } from "@/lib/attackTrail";
import { seasonLabel } from "@/lib/seasons";
import { clubStatus } from "@/lib/pageStatus";
import type { HistoryMatch } from "@/lib/headToHead";
import type { Club, SeasonData } from "@/lib/types";
import type { ClubCupRow } from "@/lib/cupView";
import { BackToCategoryLink } from "./BackToCategoryLink";
import { ClubCupMatches } from "./ClubCupMatches";
import { ClubActions } from "./ClubActions";
import { ClubDetail } from "./ClubDetail";
import { ClubTabs } from "./ClubTabs";
import { FavoriteButton } from "./FavoriteButton";
import { SeasonTrends } from "./SeasonTrends";

type Props = {
  data: SeasonData;
  club: Club;
  /** 対戦成績用の、そのクラブの全シーズン・全カテゴリの試合（lib/headToHead の clubHistory）。省略時は対戦記録なし */
  history?: readonly HistoryMatch[];
  /** 過去の順位表（lib/seasonTrends の clubSeasonTrends）。省略時は出さない */
  trends?: readonly SeasonTrend[];
  /** 過去の似た勝ち点のクラブ（lib/similarPast の similarPastView）。null・省略時は出さない */
  similar?: SimilarPastView | null;
  /** カップ戦の欄の行（lib/cupData の clubCupRowsFor）。省略・0 件なら出さない */
  cupRows?: readonly ClubCupRow[];
};

/** 画面 3 の中身。現行シーズンと過去シーズンで共通 */
export function ClubPageBody({ data, club, history, trends, similar, cupRows = [] }: Props) {
  return (
    <>
      <BackToCategoryLink category={data.category} season={data.season} />
      {/* ☆ を h1 の中に置くと、ボタンの読み上げ名が見出しの名前に混ざるので外に並べる */}
      <div className="club-heading">
        <h1>{club.name}</h1>
        <FavoriteButton clubId={club.clubId} clubName={club.name} />
      </div>
      <p className="club-season">
        {seasonLabel(data.season)} {CATEGORY_LABELS[data.category]}
      </p>
      <p className="page-status">{clubStatus(data, club.clubId)}</p>
      <ClubActions data={data} clubId={club.clubId} />
      {/* 760px 未満は「概要」「試合」「データ」のタブで欄を分ける（各欄の data-tab-group。AC173） */}
      <ClubTabs>
        <ClubDetail data={data} club={club} history={history}
          similar={similar}
          situational={computeSituationalRecord(data, club.clubId)}
          league={computeLeagueAverages(data)}
        />
        {/* 対戦成績（ClubDetail の最後）の下・過去の順位表の上（spec 4 章 画面 3） */}
        <ClubCupMatches rows={cupRows} />
        {trends ? (
          <SeasonTrends
            clubId={club.clubId}
            season={data.season}
            trends={trends}
            categoryRanks={categoryRankSeries(trends)}
            trail={attackTrail(trends, data.season)}
            color={club.color}
          />
        ) : null}
      </ClubTabs>
    </>
  );
}
