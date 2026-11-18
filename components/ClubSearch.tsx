"use client";

import { forwardRef } from "react";
import { SearchIcon } from "./NavIcons";

// クラブ検索（spec 4 章「全画面共通：クラブ検索」）。サイドバーの一番上の検索窓

type Props = {
  /** 候補から移ったとき（ドロワーを閉じるため） */
  onNavigate?: () => void;
};

export const ClubSearch = forwardRef<HTMLInputElement, Props>(function ClubSearch(_props, ref) {
  return (
    <div className="club-search">
      <SearchIcon />
      <input
        ref={ref}
        type="search"
        className="club-search-input"
        role="combobox"
        aria-label="クラブを検索"
        aria-expanded={false}
        aria-autocomplete="list"
        placeholder="クラブを検索"
        autoComplete="off"
      />
    </div>
  );
});
