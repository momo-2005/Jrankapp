"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import type { ProgressMode } from "@/lib/chart";
import Link from "next/link";
import { formatUpdatedAt } from "@/lib/clubDetail";
import { comparePath, MAX_COMPARE_ITEMS } from "@/lib/compare";
import { useFavorites } from "@/lib/favorites";
import { downloadCsv, progressCsv, standingsCsv } from "@/lib/csv";
import { CATEGORY_LABELS } from "@/lib/config";
import { categoryPath } from "@/lib/seasons";
import { computeProgress, type StandingsTableKind } from "@/lib/standings";
import type { SeasonData } from "@/lib/types";
import { writeLastCategory } from "@/lib/lastCategory";
import { nextRound } from "@/lib/nextRound";
import { useSidebarCollapsed } from "@/lib/sidebar";
import {
  lastQueryKey,
  parseSection,
  parseViewState,
  SECTIONS,
  serializeViewState,
  type Section,
  type ViewState,
} from "@/lib/viewState";
import { AttackDefenseChart } from "./AttackDefenseChart";
import { ClubSelector } from "./ClubSelector";
import { FavoriteNextMatches } from "./FavoriteNextMatches";
import { NextRound } from "./NextRound";
import { ProgressChart } from "./ProgressChart";
import { RoundResults } from "./RoundResults";
import { SectionNav } from "./SectionNav";
import { ShareButton } from "./ShareButton";
import { StandingsTable } from "./StandingsTable";

const MODES: { mode: ProgressMode; label: string }[] = [
  { mode: "points", label: "勝ち点推移" },
  { mode: "rank", label: "順位推移" },
  { mode: "gap", label: "首位との差" },
];

/** replaceState は popstate を出さないので、自前のイベントで購読者に知らせる */
const URL_CHANGE = "jrank:urlchange";

function subscribeSearch(onChange: () => void) {
  window.addEventListener("popstate", onChange);
  window.addEventListener(URL_CHANGE, onChange);
  return () => {
    window.removeEventListener("popstate", onChange);
    window.removeEventListener(URL_CHANGE, onChange);
  };
}

/** カテゴリ推移ページの本体（spec 4 章 画面 1・2） */
export function CategoryView({ data }: { data: SeasonData }) {
  const progress = useMemo(() => computeProgress(data), [data]);
  const clubIds = useMemo(() => data.clubs.map((c) => c.clubId), [data]);
  const basePath = categoryPath(data.season, data.category);
  // グラフの種類・クラブ選択・強調の固定は URL のクエリが正（spec 4 章 画面 1）。
  // 事前描画（サーバー）ではクエリが分からないので省略時の状態で描き、ブラウザで読み直す
  const search = useSyncExternalStore(
    subscribeSearch,
    () => window.location.search,
    () => "",
  );
  const { mode, selected, pinned, table } = useMemo(() => parseViewState(search, clubIds), [search, clubIds]);
  // 出せるセクション（spec 4 章「画面 1：セクションタブ」）。次節・消化済みの試合の有無で決まる
  const hasNext = useMemo(() => nextRound(data) !== null, [data]);
  const sections = useMemo(
    () => SECTIONS.filter((s) => s === "chart" || (s === "next" ? hasNext : progress.length > 0)),
    [hasNext, progress.length],
  );
  const available = useMemo(() => new Set<Section>(sections), [sections]);
  const section = parseSection(search, available);
  const { collapsed, toggle: toggleSidebar } = useSidebarCollapsed();
  // 画面 2 の順位表は、選んでいる種類で数える（全体のときはグラフと同じものを使う）
  const tableProgress = useMemo(
    () => (table === "all" ? progress : computeProgress(data, table)),
    [data, progress, table],
  );
  const [hovered, setHovered] = useState<string | null>(null);
  const { favorites } = useFavorites();
  // 初期値は消化済みの最大節（spec 4 章 画面 2）
  const [round, setRound] = useState(progress.length);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // ホバー中のクラブを固定より優先する。非表示のクラブは強調しない
  const highlighted = [hovered, pinned].find((id) => id !== null && selected.has(id)) ?? null;

  const writeState = (patch: Partial<ViewState>, nextSection?: Section) => {
    // 描画時点ではなく今の URL を土台にし、続けて呼ばれても前の変更を消さない
    const next = { ...parseViewState(window.location.search, clubIds), ...patch };
    // 固定中のクラブの線が消えたら固定を解除する（spec 4 章 画面 1）
    if (next.pinned !== null && !next.selected.has(next.pinned)) next.pinned = null;
    const query = serializeViewState(
      next,
      clubIds,
      nextSection ?? parseSection(window.location.search, available),
    );
    // 操作のたびに履歴を増やさない
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query}`);
    window.dispatchEvent(new Event(URL_CHANGE));
  };

  // クラブ詳細の「一覧へ戻る」で今の状態に戻れるよう、表示中の状態を覚えておく（spec 4 章 画面 3）
  const currentQuery = serializeViewState({ mode, selected, pinned, table }, clubIds, section);
  useEffect(() => {
    try {
      window.sessionStorage.setItem(lastQueryKey(data.category, data.season), currentQuery);
    } catch {
      // 保存できなくても、戻ったときに省略時の状態になるだけ
    }
  }, [data.category, data.season, currentQuery]);
  // 画面 4 のサイドバーから戻ってこられるよう、最後に開いた画面 1 と出せるセクションを覚える
  useEffect(() => {
    writeLastCategory({ season: data.season, category: data.category, sections: [...sections] });
  }, [data.season, data.category, sections]);

  const setMode = (next: ProgressMode) => writeState({ mode: next });
  const setTable = (next: StandingsTableKind) => writeState({ table: next });
  const setSection = (next: Section) => writeState({}, next);

  /** セクションの入れ物。選んでいないものは CSS で隠す（.section-panel[data-active="false"]） */
  const panel = (id: Section, children: ReactNode) =>
    available.has(id) ? (
      <div
        className="section-panel"
        id={`section-panel-${id}`}
        role="tabpanel"
        aria-labelledby={`section-tab-${id}`}
        data-active={section === id}
      >
        {children}
      </div>
    ) : null;
  const updateSelected = (next: ReadonlySet<string>) => writeState({ selected: next });

  const toggle = (clubId: string) => {
    const next = new Set(selected);
    if (next.has(clubId)) next.delete(clubId);
    else next.add(clubId);
    updateSelected(next);
  };

  const togglePin = (clubId: string) => writeState({ pinned: pinned === clubId ? null : clubId });

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = MODES.findIndex((m) => m.mode === mode);
    const next = (index + (event.key === "ArrowRight" ? 1 : MODES.length - 1)) % MODES.length;
    setMode(MODES[next].mode);
    tabRefs.current[next]?.focus();
  };

  const shownClubs = data.clubs.filter((c) => selected.has(c.clubId));
  // 「選択中のクラブを比較」：順位表の今の順位順（spec 4 章 画面 1）
  const compareItems = (progress[round - 1] ?? [])
    .filter((row) => selected.has(row.clubId))
    .map((row) => ({ season: data.season, category: data.category, clubId: row.clubId }));
  const canCompare = compareItems.length >= 1 && compareItems.length <= MAX_COMPARE_ITEMS;

  return (
    <>
      <FavoriteNextMatches data={data} basePath={basePath} />
      {data.updatedAt ? <p className="updated-at">最終更新：{formatUpdatedAt(data.updatedAt)}</p> : null}

      <div className="page-actions">
        <ShareButton />
        <button
          type="button"
          className="action-button"
          disabled={progress.length === 0}
          onClick={() => downloadCsv(standingsCsv(data, tableProgress, round, table))}
        >
          順位表 CSV
        </button>
        <button
          type="button"
          className="action-button"
          disabled={progress.length === 0 || selected.size === 0}
          onClick={() => downloadCsv(progressCsv(data, progress, selected))}
        >
          推移 CSV
        </button>
        {progress.length > 0 ? (
          canCompare ? (
            <Link href={comparePath(compareItems)}>選択中のクラブを比較</Link>
          ) : (
            <>
              <span className="link-disabled" aria-disabled="true">
                選択中のクラブを比較
              </span>
              <span className="hint">比較できるのは {MAX_COMPARE_ITEMS} クラブまでです</span>
            </>
          )
        ) : null}
      </div>

      <div className="section-layout" data-collapsed={collapsed}>
        <SectionNav
          sections={sections}
          current={section}
          onChange={setSection}
          collapsed={collapsed}
          onToggleCollapsed={toggleSidebar}
        />
        <div className="section-panels">
          {panel(
            "chart",
            progress.length === 0 ? (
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
                <div
                  className="progress-body"
                  id="progress-panel"
                  role="tabpanel"
                  aria-labelledby={`tab-${mode}`}
                >
                  <ProgressChart
                    progress={progress}
                    clubs={shownClubs}
                    mode={mode}
                    clubCount={data.clubs.length}
                    highlightedClubId={highlighted}
                    onHighlight={setHovered}
                    onSelectClub={togglePin}
                    markerRound={round}
                    favoriteClubIds={favorites}
                  />
                  <ClubSelector
                    basePath={basePath}
                    clubs={data.clubs}
                    selected={selected}
                    onToggle={toggle}
                    onSelectAll={() => updateSelected(new Set(data.clubs.map((c) => c.clubId)))}
                    onClearAll={() => updateSelected(new Set())}
                    onHighlight={setHovered}
                  />
                </div>
              </section>
            ),
          )}
          {panel(
            "standings",
            <StandingsTable
              basePath={basePath}
              data={data}
              clubs={data.clubs}
              progress={tableProgress}
              round={round}
              onRoundChange={setRound}
              table={table}
              onTableChange={setTable}
            />,
          )}
          {panel(
            "results",
            <RoundResults
              data={data}
              basePath={basePath}
              round={round}
              onRoundChange={setRound}
              lastRound={progress.length}
            />,
          )}
          {panel("next", <NextRound data={data} basePath={basePath} latest={progress.at(-1) ?? []} />)}
          {panel("scatter", <AttackDefenseChart data={data} basePath={basePath} />)}
        </div>
      </div>
    </>
  );
}
