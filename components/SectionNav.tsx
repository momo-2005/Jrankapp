"use client";

import { useRef, type KeyboardEvent } from "react";
import type { Section } from "@/lib/viewState";

export const SECTION_LABELS: Record<Section, string> = {
  chart: "推移グラフ",
  standings: "順位表",
  results: "試合結果",
  next: "次節",
  scatter: "攻撃と守備",
};

type Props = {
  /** 出せるセクション（並び順どおり） */
  sections: readonly Section[];
  current: Section;
  onChange: (section: Section) => void;
  /** 幅が広いときにサイドバーを畳んでいるか */
  collapsed: boolean;
  onToggleCollapsed: () => void;
};

const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"]);
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp"]);

/**
 * 画面 1 のセクションタブ（spec 4 章「画面 1：セクションタブ」）。
 * 幅が広いときは左のサイドバー（畳める）、狭いときは画面の下端のタブバーとして出す（出し分けは CSS）
 */
export function SectionNav({ sections, current, onChange, collapsed, onToggleCollapsed }: Props) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = NEXT_KEYS.has(event.key) ? 1 : PREV_KEYS.has(event.key) ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const index = sections.indexOf(current);
    const next = (index + step + sections.length) % sections.length;
    onChange(sections[next]);
    tabRefs.current[next]?.focus();
  };

  return (
    <nav className="section-nav" aria-label="画面の内容">
      <button
        type="button"
        className="section-nav-toggle"
        aria-expanded={!collapsed}
        aria-controls="section-tablist"
        onClick={onToggleCollapsed}
      >
        {collapsed ? "メニューを表示" : "メニューを隠す"}
      </button>
      <div
        id="section-tablist"
        className="section-tabs"
        role="tablist"
        aria-label="表示する内容"
        onKeyDown={onKeyDown}
      >
        {sections.map((section, i) => (
          <button
            key={section}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            id={`section-tab-${section}`}
            type="button"
            role="tab"
            className="section-tab"
            aria-selected={current === section}
            aria-controls={`section-panel-${section}`}
            tabIndex={current === section ? 0 : -1}
            onClick={() => onChange(section)}
          >
            {SECTION_LABELS[section]}
          </button>
        ))}
      </div>
    </nav>
  );
}
