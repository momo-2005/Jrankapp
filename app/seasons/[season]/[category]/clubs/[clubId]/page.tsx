import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClubPageBody } from "@/components/ClubPageBody";
import { PAST_SEASONS } from "@/lib/config";
import { findClub, getAllSeasons, getPastSeason } from "@/lib/data";
import { clubCupRowsFor } from "@/lib/cupData";
import { clubHistory } from "@/lib/headToHead";
import { clubSeasonTrends } from "@/lib/seasonTrends";
import { similarPastView } from "@/lib/similarPast";
import { clubOgPath, ogMetadata } from "@/lib/og";
import { clubDescription } from "@/lib/pageDescriptions";
import { clubStatus } from "@/lib/pageStatus";
import { clubTitle } from "@/lib/pageTitles";
import { canonicalMetadata } from "@/lib/canonical";
import { clubPath } from "@/lib/seasons";

type Props = PageProps<"/seasons/[season]/[category]/clubs/[clubId]">;

// 過去シーズンの画面 3（spec 4 章）。データの無いシーズン・カテゴリ・クラブは 404
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.entries(PAST_SEASONS).flatMap(([season, categories]) =>
    categories.flatMap((category) =>
      (getPastSeason(season, category)?.clubs ?? []).map((club) => ({ season, category, clubId: club.clubId })),
    ),
  );
}

async function resolve(params: Props["params"]) {
  const { season, category, clubId } = await params;
  const data = getPastSeason(season, category);
  const club = data && findClub(data, clubId);
  return data && club ? { data, club } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await resolve(params);
  if (!found) return {};
  const { data, club } = found;
  return {
    ...ogMetadata(
      clubTitle(club.name, data.season, data.category),
      clubOgPath(data, club.clubId),
      clubStatus(data, club.clubId) + clubDescription(club.name, data.season, data.category),
    ),
    ...canonicalMetadata(clubPath(data.season, data.category, club.clubId)),
  };
}

export default async function PastClubPage({ params }: Props) {
  const found = await resolve(params);
  if (!found) notFound();
  return (
    <ClubPageBody
      data={found.data}
      club={found.club}
      history={clubHistory(getAllSeasons(), found.club.clubId)}
      trends={clubSeasonTrends(getAllSeasons(), found.club.clubId)}
      similar={similarPastView(found.data, found.club.clubId, getAllSeasons())}
      cupRows={clubCupRowsFor(found.data.season, found.club.clubId, getAllSeasons())}
    />
  );
}
