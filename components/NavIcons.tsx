// サイドバーのアイコン（spec 4 章「全画面共通：サイドバー」）。24px・currentColor の線画。飾りなので読み上げない
import type { ReactNode } from "react";
import type { Section } from "@/lib/viewState";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      className="nav-icon"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function SearchIcon() {
  return (
    <Icon>
      <circle cx="11" cy="11" r="6.5" />
      <line x1="16" y1="16" x2="20.5" y2="20.5" />
    </Icon>
  );
}

export function MenuIcon() {
  return (
    <Icon>
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
    </Icon>
  );
}

export function SectionIcon({ section }: { section: Section }) {
  switch (section) {
    case "chart":
      return (
        <Icon>
          <polyline points="3.5,17 9,11 13,14.5 20.5,6.5" />
          <line x1="3.5" y1="20.5" x2="20.5" y2="20.5" />
        </Icon>
      );
    case "standings":
      return (
        <Icon>
          <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
          <line x1="3.5" y1="9.5" x2="20.5" y2="9.5" />
          <line x1="3.5" y1="14.5" x2="20.5" y2="14.5" />
          <line x1="9" y1="4.5" x2="9" y2="19.5" />
        </Icon>
      );
    case "results":
      return (
        <Icon>
          <circle cx="12" cy="12" r="8.5" />
          <polygon points="12,8.5 15.3,10.9 14,14.8 10,14.8 8.7,10.9" />
        </Icon>
      );
    case "scatter":
      return (
        <Icon>
          <line x1="3.5" y1="20.5" x2="20.5" y2="20.5" />
          <line x1="3.5" y1="3.5" x2="3.5" y2="20.5" />
          <circle cx="8.5" cy="15" r="1.4" fill="currentColor" />
          <circle cx="13" cy="9" r="1.4" fill="currentColor" />
          <circle cx="17.5" cy="13" r="1.4" fill="currentColor" />
          <circle cx="11" cy="17" r="1.4" fill="currentColor" />
        </Icon>
      );
  }
}

/** 対戦表：格子（3×3 のマス） */
export function ResultsIcon() {
  return (
    <Icon>
      <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />
      <line x1="9.17" y1="3.5" x2="9.17" y2="20.5" />
      <line x1="14.83" y1="3.5" x2="14.83" y2="20.5" />
      <line x1="3.5" y1="9.17" x2="20.5" y2="9.17" />
      <line x1="3.5" y1="14.83" x2="20.5" y2="14.83" />
    </Icon>
  );
}

/** カップ戦：トロフィー（spec 4 章「全画面共通：サイドバー」） */
export function CupsIcon() {
  return (
    <Icon>
      <path d="M7 4.5h10v4a5 5 0 0 1-10 0Z" />
      <path d="M7 6.5H4.5a2.5 2.5 0 0 0 2.6 3.4" />
      <path d="M17 6.5h2.5a2.5 2.5 0 0 1-2.6 3.4" />
      <line x1="12" y1="13.5" x2="12" y2="17" />
      <path d="M8.5 20.5h7l-.8-3.5h-5.4Z" />
    </Icon>
  );
}

/** データを比較：左右の矢印 */
export function CompareIcon() {
  return (
    <Icon>
      <polyline points="16,4 20,8 16,12" />
      <line x1="20" y1="8" x2="6" y2="8" />
      <polyline points="8,12 4,16 8,20" />
      <line x1="4" y1="16" x2="18" y2="16" />
    </Icon>
  );
}

/** カレンダーの枠と日付の点（ホームページ「日程・結果」の入口と、カレンダーのボタン） */
export function CalendarIcon() {
  return (
    <Icon>
      <rect x="3.5" y="5.5" width="17" height="15" rx="1.5" />
      <line x1="3.5" y1="10" x2="20.5" y2="10" />
      <line x1="8" y1="3.5" x2="8" y2="7" />
      <line x1="16" y1="3.5" x2="16" y2="7" />
      <circle cx="8.5" cy="14" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12" cy="14" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="15.5" cy="14" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="8.5" cy="17.2" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="12" cy="17.2" r="0.9" fill="currentColor" stroke="none" />
    </Icon>
  );
}

/** 設定＝歯車 */
export function SettingsIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
    </Icon>
  );
}
