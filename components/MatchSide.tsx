import Link from "next/link";
import type { ReactNode } from "react";
import { clubColorVars } from "@/lib/color";
import type { Club } from "@/lib/types";
import { ClubBar } from "./ClubBar";

type Props = {
  clubId: string;
  /** clubs に無いクラブなら undefined（名前の代わりに clubId を出す） */
  club: Club | undefined;
  /** home は右寄せ、away は左寄せ */
  side: "home" | "away";
  /** 画面 1 の URL。詳細ページへのリンクの土台（href を渡すときは不要） */
  basePath?: string;
  /** リンク先。null ならリンクにしない（カップ戦の J クラブ以外など）。省略時は {basePath}/clubs/{clubId} */
  href?: string | null;
  /** 出す名前。省略時は club.name（無ければ clubId） */
  name?: string;
  favorite?: boolean;
  /** クラブ名の下に小さく出す文（次節の「{順位}位・{勝ち点}点」） */
  note?: ReactNode;
  /**
   * 760px 未満で出す短い名前（節ごとの試合だけ。リンクの data-short に入れ、CSS の ::after で出す。AC169）。
   * 省略時は今までどおり（日程・結果やカップ戦の行は変えない）
   */
  shortName?: string;
};

/** 試合の行のホーム・アウェイの欄（spec 4 章「試合の行の見た目」） */
export function MatchSide({ clubId, club, side, basePath = "", href, name, favorite = false, note, shortName }: Props) {
  const label = name ?? club?.name ?? clubId;
  const target = href === undefined ? `${basePath}/clubs/${clubId}` : href;
  const text = (
    <span className="match-side-text">
      {target === null ? (
        <span>{label}</span>
      ) : shortName ? (
        <Link href={target} data-short={shortName}>
          <span className="club-name-long">{label}</span>
        </Link>
      ) : (
        <Link href={target}>{label}</Link>
      )}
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
      {/* 縦棒はスコア側（ホームは名前の右、アウェイは名前の左）。AC94 */}
      {side === "away" ? <ClubBar club={club} /> : null}
      {text}
      {side === "home" ? <ClubBar club={club} /> : null}
    </span>
  );
}
