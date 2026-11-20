import { clubColorVars } from "@/lib/color";
import type { Club } from "@/lib/types";

/**
 * クラブ名の横のクラブカラーの縦棒（spec 4 章「クラブカラーの縦棒」。AC94）。
 * 行を目で探すための飾りなので読み上げない。clubs に無いクラブには出さない
 */
export function ClubBar({ club }: { club: Club | undefined }) {
  if (!club) return null;
  return <span className="club-bar" aria-hidden style={clubColorVars(club.color)} />;
}
