"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { ChartMode } from "@/lib/chart";
import { formatUpdatedAt } from "@/lib/clubDetail";
import { CATEGORY_LABELS } from "@/lib/config";
import { computeProgress } from "@/lib/standings";
import type { SeasonData } from "@/lib/types";
import { ClubSelector } from "./ClubSelector";
import { ProgressChart } from "./ProgressChart";
import { StandingsTable } from "./StandingsTable";

const MODES: { mode: ChartMode; label: string }[] = [
  { mode: "points", label: "勝ち点推移" },
  { mode: "rank", label: "順位推移" },
];

/** カテゴリ推移ページの本体（spec 4 章 画面 1・2） */
export function CategoryView({ data }: { data: SeasonData }) {
  const progress = useMemo(() => computeProgress(data), [data]);
  const [mode, setMode] = useState<ChartMode>("points");
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set(data.clubs.map((c) => c.clubId)),
  );
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  // 初期値は消化済みの最大節（spec 4 章 画面 2）
  const [round, setRound] = useState(progress.length);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // ホバー中のクラブを固定より優先する。非表示のクラブは強調しない
  const highlighted = [hovered, pinned].find((id) => id !== null && selected.has(id)) ?? null;

  const updateSelected = (next: ReadonlySet<string>) => {
    setSelected(next);
    // 固定中のクラブの線が消えたら固定を解除する（spec 4 章 画面 1）
    if (pinned !== null && !next.has(pinned)) setPinned(null);
  };

  const toggle = (clubId: string) => {
    const next = new Set(selected);
    if (next.has(clubId)) next.delete(clubId);
    else next.add(clubId);
    updateSelected(next);
  };

  const togglePin = (clubId: string) => setPinned((prev) => (prev === clubId ? null : clubId));

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = MODES.findIndex((m) => m.mode === mode);
    const next = (index + (event.key === "ArrowRight" ? 1 : MODES.length - 1)) % MODES.length;
    setMode(MODES[next].mode);
    tabRefs.current[next]?.focus();
  };

  const shownClubs = data.clubs.filter((c) => selected.has(c.clubId));

  return (
    <>
      {data.updatedAt ? <p className="updated-at">最終更新：{formatUpdatedAt(data.updatedAt)}</p> : null}

      {progress.length === 0 ? (
        <p className="empty">まだ試合結果がありません</p>
      ) : (
        <section className="progress" aria-label={`${CATEGORY_LABELS[data.category]} の推移`}>
          <div className="tabs" role="tablist" aria-label="グラフの種類" onKeyDown={onTabKeyDown}>
            {MODES.map(({ mode: m, label }, i) => (
              <button
                key={m}
                ref={(el) => {
                  tabRefs.current[i] = el;
                }}
                id={`tab-${m}`}
                type="button"
                role="tab"
                className="tab"
                aria-selected={mode === m}
                aria-controls="progress-panel"
                tabIndex={mode === m ? 0 : -1}
                onClick={() => setMode(m)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="progress-body" id="progress-panel" role="tabpanel" aria-labelledby={`tab-${mode}`}>
            <ProgressChart
              progress={progress}
              clubs={shownClubs}
              mode={mode}
              clubCount={data.clubs.length}
              highlightedClubId={highlighted}
              onHighlight={setHovered}
              onSelectClub={togglePin}
              markerRound={round}
            />
            <ClubSelector
              category={data.category}
              clubs={data.clubs}
              selected={selected}
              onToggle={toggle}
              onSelectAll={() => updateSelected(new Set(data.clubs.map((c) => c.clubId)))}
              onClearAll={() => updateSelected(new Set())}
              onHighlight={setHovered}
            />
          </div>
        </section>
      )}

      <StandingsTable
        category={data.category}
        clubs={data.clubs}
        progress={progress}
        round={round}
        onRoundChange={setRound}
      />
    </>
  );
}
