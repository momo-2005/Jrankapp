import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClubPageBody } from "@/components/ClubPageBody";
import { findClub, getAllSeasons, getSeason, isCategory } from "@/lib/data";
import { clubCupRowsFor } from "@/lib/cupData";
import { clubHistory } from "@/lib/headToHead";
import { clubSeasonTrends } from "@/lib/seasonTrends";
import { similarPastView } from "@/lib/similarPast";
import { clubOgPath, ogMetadata } from "@/lib/og";
import { clubDescription } from "@/lib/pageDescriptions";
import { clubStatus } from "@/lib/pageStatus";
import { clubTitle } from "@/lib/pageTitles";
import { CATEGORIES } from "@/lib/types";
import { canonicalMetadata } from "@/lib/canonical";
import { clubPath } from "@/lib/seasons";

type Props = PageProps<"/[category]/clubs/[clubId]">;

// generateStaticParams に無いクラブ・カテゴリは、描画せずに 404 を返す
export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.flatMap((category) =>
    getSeason(category).clubs.map((club) => ({ category, clubId: club.clubId })),
  );
}

async function resolve(params: Props["params"]) {
  const { category, clubId } = await params;
  if (!isCategory(category)) return null;
  const data = getSeason(category);
  const club = findClub(data, clubId);
  return club ? { category, data, club } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await resolve(params);
  if (!found) return {};
  return {
    ...ogMetadata(
      clubTitle(found.club.name, found.data.season, found.category),
      clubOgPath(found.data, found.club.clubId),
      clubStatus(found.data, found.club.clubId) + clubDescription(found.club.name, found.data.season, found.category),
    ),
    ...canonicalMetadata(clubPath(found.data.season, found.category, found.club.clubId)),
  };
}

export default async function ClubPage({ params }: Props) {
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
