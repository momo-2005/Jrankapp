"use client";

import Link from "next/link";
import { badgeSrc } from "@/lib/badge";
import { clubColorVars } from "@/lib/color";
import type { Club } from "@/lib/types";
import { ClubBadge } from "./ClubBadge";

type Props = {
  /** 画面 1 の URL（例 `/j1`、`/seasons/2025/j2`）。詳細ページへのリンクの土台 */
  basePath: string;
  clubs: Club[];
  selected: ReadonlySet<string>;
  onToggle: (clubId: string) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  onHighlight: (clubId: string | null) => void;
};

/** クラブ選択パネル。グラフの凡例を兼ねる（色だけでクラブを見分けさせないため） */
export function ClubSelector({
  basePath,
  clubs,
  selected,
  onToggle,
  onSelectAll,
  onClearAll,
  onHighlight,
}: Props) {
  return (
    <fieldset className="club-selector">
      <legend>表示するクラブ</legend>
      <div className="club-selector-actions">
        <button type="button" onClick={onSelectAll}>
          全選択
        </button>
        <button type="button" onClick={onClearAll}>
          全解除
        </button>
      </div>
      <ul>
        {clubs.map((club) => (
          <li
            key={club.clubId}
            onMouseEnter={() => onHighlight(club.clubId)}
            onMouseLeave={() => onHighlight(null)}
            onFocus={() => onHighlight(club.clubId)}
            onBlur={() => onHighlight(null)}
          >
            {/* 略称を押してもチェックが切り替わるよう、1 つのラベルにまとめる（spec 4 章 画面 1） */}
            <label className="club-toggle">
              <input
                type="checkbox"
                checked={selected.has(club.clubId)}
                onChange={() => onToggle(club.clubId)}
                aria-label={`${club.name}を表示`}
              />
              <span className="swatch" style={clubColorVars(club.color)} aria-hidden />
              {/* 色見本は線との対応を示す凡例なので残し、その右にエンブレムを足す（spec 4 章 画面 2） */}
              <ClubBadge src={badgeSrc(club, "small")} color={club.color} variant="small" fallback="none" />
              <span className="club-toggle-name">{club.shortName}</span>
            </label>
            <Link
              href={`${basePath}/clubs/${club.clubId}`}
              className="club-detail-link"
              aria-label={`${club.name}の詳細`}
            >
              →
            </Link>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
