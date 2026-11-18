// サイドバーのアイコン（spec 4 章「全画面共通：サイドバー」）。24px・currentColor の線画。飾りなので読み上げない
import type { ReactNode } from "react";
import type { Category } from "@/lib/types";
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

/** J1・J2・J3：数字を入れた盾の形 */
export function CategoryIcon({ category }: { category: Category }) {
  return (
    <Icon>
      <path d="M12 3 L19.5 5.5 V11.5 C19.5 16 16.2 19.4 12 21 C7.8 19.4 4.5 16 4.5 11.5 V5.5 Z" />
      <text
        x="12"
        y="15.5"
        textAnchor="middle"
        fontSize="9"
        fontWeight="700"
        fill="currentColor"
        stroke="none"
      >
        {category.slice(1)}
      </text>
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
    case "next":
      return (
        <Icon>
          <rect x="3.5" y="5.5" width="17" height="15" rx="1.5" />
          <line x1="3.5" y1="10" x2="20.5" y2="10" />
          <line x1="8" y1="3.5" x2="8" y2="7" />
          <line x1="16" y1="3.5" x2="16" y2="7" />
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
