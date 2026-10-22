"use client";

import Link from "next/link";
import type { Category, Club } from "@/lib/types";

type Props = {
  category: Category;
  clubs: Club[];
  selected: ReadonlySet<string>;
  onToggle: (clubId: string) => void;
  onSelectAll: () => void;
  onClearAll: () => void;
  onHighlight: (clubId: string | null) => void;
};

/** クラブ選択パネル。グラフの凡例を兼ねる（色だけでクラブを見分けさせないため） */
export function ClubSelector({
  category,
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
            <input
              type="checkbox"
              checked={selected.has(club.clubId)}
              onChange={() => onToggle(club.clubId)}
              aria-label={`${club.name}を表示`}
            />
            <span className="swatch" style={{ background: club.color }} aria-hidden />
            <Link href={`/${category}/clubs/${club.clubId}`}>{club.shortName}</Link>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
