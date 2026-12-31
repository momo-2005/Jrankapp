"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useIsNarrow } from "@/lib/media";

/** タブの種類。各欄の data-tab-group と同じ値 */
export type ClubTab = "overview" | "matches" | "data";

export const CLUB_TABS: readonly { tab: ClubTab; label: string }[] = [
  { tab: "overview", label: "概要" },
  { tab: "matches", label: "試合" },
  { tab: "data", label: "データ" },
];

const BODY_ID = "club-tab-body";

/**
 * 画面 3 の中身を「概要」「試合」「データ」のタブで分ける（spec「全画面共通：スマホの画面」のフェーズ 4。AC173）。
 * 各欄には data-tab-group を付けておき、760px 未満では選んだタブの欄だけを CSS で見せる（どの欄も HTML には残す）。
 * 初めは「概要」。状態は URL にも保存にも入れない。760px 以上はタブを CSS で隠し、すべての欄を出す
 */
export function ClubTabs({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<ClubTab>("overview");
  const narrow = useIsNarrow();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // 左右の矢印キー（端は反対の端へ回る）・Home・End で切り替え、フォーカスも移す
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = CLUB_TABS.findIndex((t) => t.tab === current);
    const last = CLUB_TABS.length - 1;
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % CLUB_TABS.length
        : event.key === "ArrowLeft"
          ? (index + last) % CLUB_TABS.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    setCurrent(CLUB_TABS[next].tab);
    tabRefs.current[next]?.focus();
  };

  return (
    <>
      <div className="tabs club-tabs" role="tablist" aria-label="表示する内容" onKeyDown={onKeyDown}>
        {CLUB_TABS.map(({ tab, label }, i) => (
          <button
            key={tab}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            id={`club-tab-${tab}`}
            type="button"
            role="tab"
            className="tab"
            aria-selected={current === tab}
            aria-controls={BODY_ID}
            tabIndex={current === tab ? 0 : -1}
            onClick={() => setCurrent(tab)}
          >
            {label}
          </button>
        ))}
      </div>
      {/* 760px 以上はタブが無いので、タブの中身としての役割（tabpanel）は 760px 未満だけ付ける */}
      <div
        id={BODY_ID}
        className="club-tab-body"
        data-tab={current}
        {...(narrow ? { role: "tabpanel", "aria-labelledby": `club-tab-${current}` } : {})}
      >
        {children}
      </div>
    </>
  );
}
