import { badgeSrc } from "@/lib/badge";
import { CATEGORY_LABELS } from "@/lib/config";
import { seasonLabel } from "@/lib/seasons";
import type { Club, SeasonData } from "@/lib/types";
import { BackToCategoryLink } from "./BackToCategoryLink";
import { ClubBadge } from "./ClubBadge";
import { ClubActions } from "./ClubActions";
import { ClubDetail } from "./ClubDetail";
import { FavoriteButton } from "./FavoriteButton";

/** 画面 3 の中身。現行シーズンと過去シーズンで共通 */
export function ClubPageBody({ data, club }: { data: SeasonData; club: Club }) {
  return (
    <>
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
      <ClubDetail data={data} club={club} />
    </>
  );
}
