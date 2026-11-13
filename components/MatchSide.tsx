import Link from "next/link";
import type { ReactNode } from "react";
import { badgeSrc } from "@/lib/badge";
import { clubColorVars } from "@/lib/color";
import type { Club } from "@/lib/types";
import { ClubBadge } from "./ClubBadge";

type Props = {
  clubId: string;
  /** clubs に無いクラブなら undefined（名前の代わりに clubId を出す） */
  club: Club | undefined;
  /** home はクラブ名 → エンブレム（右寄せ）、away はエンブレム → クラブ名（左寄せ） */
  side: "home" | "away";
  /** 画面 1 の URL。詳細ページへのリンクの土台 */
  basePath: string;
  favorite?: boolean;
  /** クラブ名の下に小さく出す文（次節の「{順位}位・{勝ち点}点」） */
  note?: ReactNode;
};

/** 試合の行のホーム・アウェイの欄（spec 4 章「試合の行の見た目」） */
export function MatchSide({ clubId, club, side, basePath, favorite = false, note }: Props) {
  const badge = club ? (
    <ClubBadge src={badgeSrc(club, "small")} color={club.color} variant="small" />
  ) : null;
  const text = (
    <span className="match-side-text">
      <Link href={`${basePath}/clubs/${clubId}`}>{club?.name ?? clubId}</Link>
      {favorite ? <span className="visually-hidden">（お気に入り）</span> : null}
      {note ? <span className="next-round-standing">{note}</span> : null}
    </span>
  );

  const classes = ["next-round-club", "match-side", `match-${side}`];
  if (favorite) classes.push("favorite-club");

  return (
    <span
      className={classes.join(" ")}
      data-club-id={clubId}
      style={favorite && club ? clubColorVars(club.color) : undefined}
    >
      {side === "home" ? (
        <>
          {text}
          {badge}
        </>
      ) : (
        <>
          {badge}
          {text}
        </>
      )}
    </span>
  );
}
