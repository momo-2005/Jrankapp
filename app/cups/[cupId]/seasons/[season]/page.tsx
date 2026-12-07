import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CupPageBody } from "@/components/CupPageBody";
import { getClubEntries, getCupData } from "@/lib/cupData";
import { CUPS } from "@/lib/cups";
import { cupDescription, descriptionMetadata } from "@/lib/pageDescriptions";
import { isCupId } from "@/lib/cupView";
import { seasonLabel } from "@/lib/seasons";
import { CUP_IDS } from "@/lib/types";
import { canonicalMetadata } from "@/lib/canonical";

type Props = PageProps<"/cups/[cupId]/seasons/[season]">;

// 画面 6：大会ページの過去シーズン（spec 4 章）。データの無いシーズンは 404。
// 現行シーズンの /cups/{cupId}/seasons/{現行} は next.config.ts のリダイレクトで /cups/{cupId} へ送る
export const dynamicParams = false;

export function generateStaticParams() {
  return CUP_IDS.flatMap((cupId) =>
    CUPS[cupId].pastSeasons.filter((season) => getCupData(cupId, season)).map((season) => ({ cupId, season })),
  );
}

/** 過去シーズンのデータ。現行シーズン・表に無いシーズンは undefined */
function pastData(cupId: string, season: string) {
  if (!isCupId(cupId) || !CUPS[cupId].pastSeasons.includes(season)) return undefined;
  return getCupData(cupId, season);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cupId, season } = await params;
  const data = pastData(cupId, season);
  if (!data) return {};
  return {
    title: `${CUPS[data.cup].label} ${seasonLabel(season)}｜TableTrace`,
    ...descriptionMetadata(cupDescription(CUPS[data.cup].label, season)),
    ...canonicalMetadata(`/cups/${data.cup}/seasons/${season}`),
  };
}

export default async function PastCupPage({ params }: Props) {
  const { cupId, season } = await params;
  const data = pastData(cupId, season);
  if (!data) notFound();
  return <CupPageBody data={data} clubs={getClubEntries()} />;
}
