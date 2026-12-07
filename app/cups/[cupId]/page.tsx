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

type Props = PageProps<"/cups/[cupId]">;

// 画面 6：大会ページの現行シーズン（spec 4 章）。表に無い cupId は 404
export const dynamicParams = false;

export function generateStaticParams() {
  return CUP_IDS.map((cupId) => ({ cupId }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cupId } = await params;
  if (!isCupId(cupId)) return {};
  const cup = CUPS[cupId];
  return {
    title: `${cup.label} ${seasonLabel(cup.currentSeason)}｜TableTrace`,
    ...descriptionMetadata(cupDescription(cup.label, cup.currentSeason)),
    ...canonicalMetadata(`/cups/${cupId}`),
  };
}

export default async function CupPage({ params }: Props) {
  const { cupId } = await params;
  if (!isCupId(cupId)) notFound();
  const data = getCupData(cupId, CUPS[cupId].currentSeason);
  if (!data) notFound();
  return <CupPageBody data={data} clubs={getClubEntries()} />;
}
