"use client";

import Link from "next/link";
import { useId, useMemo, useRef, useState, type KeyboardEvent, type Ref } from "react";
import { badgeSrc } from "@/lib/badge";
import { searchAffiliation, searchClubs, searchHref } from "@/lib/clubSearch";
import { ClubBadge } from "./ClubBadge";
import { SearchIcon } from "./NavIcons";
import { useSearchCatalog } from "./SearchCatalog";

// クラブ検索（spec 4 章「全画面共通：クラブ検索」）。サイドバーの一番上の検索窓。ARIA の combobox の形

type Props = {
  ref?: Ref<HTMLInputElement>;
  /** 候補から移ったとき（ドロワーを閉じるため） */
  onNavigate?: () => void;
};

export function ClubSearch({ ref, onNavigate }: Props) {
  const catalog = useSearchCatalog();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const results = useMemo(() => searchClubs(catalog, query), [catalog, query]);
  const shown = open && query.trim() !== "";
  const optionId = (i: number) => `${listId}-option-${i}`;
  const optionRefs = useRef<(HTMLAnchorElement | null)[]>([]);

  // 候補はリンク（Next.js の Link）なので、移るのはリンクに任せ、ここでは入力を空にして閉じる
  const reset = () => {
    setQuery("");
    setOpen(false);
    setActive(-1);
    onNavigate?.();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // 日本語入力の変換中（確定の Enter・変換候補の ↑↓）は変換に任せる。
    // Safari は確定の keydown で isComposing が false になるので keyCode 229 でも見分ける
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (results.length === 0) return;
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i === -1 ? (step === 1 ? 0 : results.length - 1) : (i + step + results.length) % results.length));
    } else if (event.key === "Enter") {
      if (!shown) return;
      event.preventDefault();
      // 何も選んでいないときは先頭の候補へ（候補が 0 件なら何もしない）
      optionRefs.current[active === -1 ? 0 : active]?.click();
    } else if (event.key === "Escape") {
      if (!shown) return;
      // 候補だけを閉じる（ドロワーの Esc まで届かせない）。入力は残す
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <div className="club-search">
      <SearchIcon />
      <input
        ref={ref}
        type="search"
        className="club-search-input"
        role="combobox"
        aria-label="クラブを検索"
        aria-expanded={shown && results.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={shown && active >= 0 ? optionId(active) : undefined}
        placeholder="クラブを検索"
        autoComplete="off"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        // 入力欄の外を押すと閉じる（候補を押したときは onMouseDown でフォーカスを保つ）
        onBlur={() => {
          setOpen(false);
          setActive(-1);
        }}
        onKeyDown={onKeyDown}
      />
      <ul id={listId} role="listbox" aria-label="クラブの候補" className="club-search-list" hidden={!shown || results.length === 0}>
        {shown
          ? results.map((club, i) => (
              <li key={club.clubId} role="presentation">
                <Link
                  ref={(el) => {
                    optionRefs.current[i] = el;
                  }}
                  href={searchHref(club) ?? "#"}
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  tabIndex={-1}
                  className="club-search-option"
                  onMouseDown={(e) => e.preventDefault()}
                  onMouseEnter={() => setActive(i)}
                  onClick={reset}
                >
                  <ClubBadge src={badgeSrc(club, "small")} color={club.color} variant="small" />
                  <span className="club-search-name">{club.name}</span>
                  <span className="club-search-affiliation">{searchAffiliation(club)}</span>
                </Link>
              </li>
            ))
          : null}
      </ul>
      {shown && results.length === 0 ? (
        <p className="club-search-empty" role="status">
          見つかりませんでした
        </p>
      ) : null}
    </div>
  );
}
