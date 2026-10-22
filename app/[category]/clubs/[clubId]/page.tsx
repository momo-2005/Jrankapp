import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClubDetail } from "@/components/ClubDetail";
import { CATEGORY_LABELS } from "@/lib/config";
import { findClub, getSeason, isCategory } from "@/lib/data";
import { CATEGORIES } from "@/lib/types";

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
  return found ? { title: `${found.club.name}（${CATEGORY_LABELS[found.category]}）｜Jrank` } : {};
}

export default async function ClubPage({ params }: Props) {
  const found = await resolve(params);
  if (!found) notFound();
  const { category, data, club } = found;

  return (
    <>
      <Link href={`/${category}`} className="back-link">
        ← {CATEGORY_LABELS[category]} 一覧へ戻る
      </Link>
      <h1>
        <span className="swatch" style={{ background: club.color }} aria-hidden />
        {club.name}
      </h1>
      <ClubDetail data={data} club={club} />
    </>
  );
}
