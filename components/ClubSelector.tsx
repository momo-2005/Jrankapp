"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { clubColorVars } from "@/lib/color";
import { useIsNarrow } from "@/lib/media";
import type { Club } from "@/lib/types";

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
  // 画面幅 760px 未満では初めは閉じておき、ボタンで開閉する（AC143）。開閉の状態は覚えない
  const narrow = useIsNarrow();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const shownCount = clubs.filter((club) => selected.has(club.clubId)).length;
  return (
    <>
      {narrow ? (
        <button
          type="button"
          className="action-button club-selector-toggle"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
        >
          表示するクラブ {shownCount}/{clubs.length}
        </button>
      ) : null}
      {/* サーバーの描画は広い画面として描く。狭い画面では、読み込んだ直後も CSS（data-open）で隠しておく */}
      <fieldset
        id={panelId}
        className="club-selector"
        data-open={open}
        hidden={narrow && !open}
      >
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
                <span
                  className="swatch"
                  style={clubColorVars(club.color)}
                  aria-hidden
                />
                {/* 色見本は線との対応を示す凡例なので残す（エンブレムは出さない。spec AC80） */}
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
    </>
  );
}
