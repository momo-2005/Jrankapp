"use client";

import { useMemo, useState } from "react";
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
  const [highlighted, setHighlighted] = useState<string | null>(null);

  const toggle = (clubId: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(clubId)) next.delete(clubId);
      else next.add(clubId);
      return next;
    });

  const shownClubs = data.clubs.filter((c) => selected.has(c.clubId));

  return (
    <>
      {data.updatedAt ? <p className="updated-at">最終更新：{formatUpdatedAt(data.updatedAt)}</p> : null}

      {progress.length === 0 ? (
        <p className="empty">まだ試合結果がありません</p>
      ) : (
        <section className="progress" aria-label={`${CATEGORY_LABELS[data.category]} の推移`}>
          <div className="tabs" role="tablist" aria-label="グラフの種類">
            {MODES.map(({ mode: m, label }) => (
              <button
                key={m}
                type="button"
                role="tab"
                className="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="progress-body">
            <ProgressChart
              progress={progress}
              clubs={shownClubs}
              mode={mode}
              clubCount={data.clubs.length}
              totalRounds={data.totalRounds}
              highlightedClubId={highlighted}
              onHighlight={setHighlighted}
            />
            <ClubSelector
              category={data.category}
              clubs={data.clubs}
              selected={selected}
              onToggle={toggle}
              onSelectAll={() => setSelected(new Set(data.clubs.map((c) => c.clubId)))}
              onClearAll={() => setSelected(new Set())}
              onHighlight={setHighlighted}
            />
          </div>
        </section>
      )}

      <StandingsTable category={data.category} clubs={data.clubs} progress={progress} />
    </>
  );
}
