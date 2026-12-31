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
import Link from "next/link";
import { formatUpdatedAt } from "@/lib/clubDetail";
import { comparePath, itemKey, MAX_COMPARE_ITEMS, serializeCompareState, type CatalogEntry, type CompareItem } from "@/lib/compare";
import { parsePastItems, parsePastLines, toLineRef } from "@/lib/pastItems";
import type { PastView } from "@/lib/pastView";
import type { RankLine } from "@/lib/rankLines";
import { useFavorites } from "@/lib/favorites";
import { useIsNarrow, useNarrowAtLoad } from "@/lib/media";
import { mobileDefaultClubs } from "@/lib/mobileClubs";
import { downloadCsv, progressCsv, standingsCsv } from "@/lib/csv";
import { CATEGORY_LABELS } from "@/lib/config";
import { categoryPath } from "@/lib/seasons";
import { computeProgress, type StandingsTableKind } from "@/lib/standings";
import type { SeasonData } from "@/lib/types";
import { finalRound, nextRound } from "@/lib/nextRound";
import { getSearch, getServerSearch, subscribeSearch, URL_CHANGE } from "@/lib/urlSearch";
import {
  chartModeOf,
  lastQueryKey,
  parseViewState,
  serializeViewState,
  type GraphView,
  type Section,
  type ViewState,
} from "@/lib/viewState";
import { AttackDefenseChart } from "./AttackDefenseChart";
import type { PreviousAttackDefense } from "@/lib/attackDefense";
import { ClubSelector } from "./ClubSelector";
import { ClubSheet } from "./ClubSheet";
import { PageCsvContext, type PageCsv } from "./pageCsv";
import { FavoriteNextMatches } from "./FavoriteNextMatches";
import { PastCompare } from "./PastCompare";
import { ProgressChart } from "./ProgressChart";
import { RoundResults } from "./RoundResults";
import { StandingsTable } from "./StandingsTable";

const ALL_MODES: { mode: GraphView; label: string }[] = [
  { mode: "points", label: "勝ち点推移" },
  { mode: "rank", label: "順位推移" },
  { mode: "gap", label: "首位との差" },
  { mode: "past", label: "過去と比較" },
];

/** 推移グラフの「過去と比較」に要るもの（サーバー側で用意する。AC148・AC149） */
export type PastCompareProps = {
  pastView: PastView;
  /** 項目の追加のプルダウンの候補 */
  catalog: CatalogEntry[];
  /** URL の items のうち、このページに無いシーズン・カテゴリのデータ（キーは datasetKey） */
  datasets: Record<string, SeasonData>;
  /** URL の lines のライン（サーバーで集計した値。初めのラインに無いものを足すため。AC156） */
  lines: RankLine[];
};

/**
 * そのページで使わないクエリを省略時の値に戻す（spec 4 章「画面 1：セクションのページ」）。
 * 推移グラフのページは table を、ほかのページは view・clubs・focus を使わない（順位表のページだけ table を使う）
 */
function pageViewState(state: ViewState, section: Section, clubIds: readonly string[]): ViewState {
  if (section === "chart") return { ...state, table: "all" };
  return { mode: "points", selected: new Set(clubIds), pinned: null, table: section === "standings" ? state.table : "all" };
}

/** 1 つのシーズン・カテゴリのページの本体（spec 4 章 画面 1・2「画面 1：セクションのページ」） */
type Props = {
  data: SeasonData;
  /** このページで出すセクション（推移グラフ・順位表・節ごとの試合・攻撃と守備）。省略時は推移グラフ */
  section?: Section;
  /** 本文の上の部分（見出し・シーズン選択・カテゴリタブなど）。本文と一緒に出す */
  intro?: ReactNode;
  /** 中身の下のいちばん後ろ（過去シーズンの推移グラフのページのシーズンの振り返り） */
  outro?: ReactNode;
  /** 散布図の「前季と比べる」に使う前季の点（サーバー側で計算。spec AC96）。null・省略時はボタンを出さない */
  previousScatter?: PreviousAttackDefense | null;
  /** 推移グラフの「過去と比較」。null・省略時はタブを出さない（現行シーズンで、出せるラインがあるときだけ渡す） */
  past?: PastCompareProps | null;
};

export function CategoryView({ data, section = "chart", intro, outro, previousScatter = null, past = null }: Props) {
  const progress = useMemo(() => computeProgress(data), [data]);
  const clubIds = useMemo(() => data.clubs.map((c) => c.clubId), [data]);
  const basePath = categoryPath(data.season, data.category);
  const pastAllowed = past !== null;
  const MODES = pastAllowed ? ALL_MODES : ALL_MODES.filter((m) => m.mode !== "past");
  // グラフの種類・クラブ選択・強調の固定は URL のクエリが正（spec 4 章 画面 1）。
  // 事前描画（サーバー）ではクエリが分からないので省略時の状態で描き、ブラウザで読み直す
  const search = useSyncExternalStore(subscribeSearch, getSearch, getServerSearch);
  const { favorites } = useFavorites();
  // 760px 未満の推移グラフは、clubs が無いときお気に入りを含む最大 6 クラブ（無ければ上位 6 クラブ）を選ぶ（AC165・AC166）。
  // 幅は読み込んだ時点で決め、あとで変わっても選択は変えない。並びは消化済みの最大節の順位表の順（試合が無ければ clubId の昇順）
  const narrowAtLoad = useNarrowAtLoad();
  const rankOrder = useMemo(() => {
    const latest = progress.at(-1);
    return latest ? [...latest].sort((a, b) => a.rank - b.rank).map((r) => r.clubId) : [...clubIds].sort();
  }, [progress, clubIds]);
  const initialSelected = useMemo(
    () => (narrowAtLoad && section === "chart" ? mobileDefaultClubs(rankOrder, favorites) : clubIds),
    [narrowAtLoad, section, rankOrder, clubIds, favorites],
  );
  // そのページで使うクエリだけを読む（推移グラフは view・clubs・focus、順位表は table。spec「画面 1：セクションのページ」）
  const { mode, selected, pinned, table } = useMemo(
    () => pageViewState(parseViewState(search, clubIds, pastAllowed, initialSelected), section, clubIds),
    [search, clubIds, section, pastAllowed, initialSelected],
  );
  // 画面 2 の順位表は、選んでいる種類で数える（全体のときはグラフと同じものを使う）
  const tableProgress = useMemo(
    () => (table === "all" ? progress : computeProgress(data, table)),
    [data, progress, table],
  );
  const [hovered, setHovered] = useState<string | null>(null);
  // 760px 未満では、選んでいないクラブの線を灰色で後ろに描く（今の幅で決める。AC166）
  const narrow = useIsNarrow();
  // 初期値は消化済みの最大節（spec 4 章 画面 2）
  const [round, setRound] = useState(progress.length);
  // 節ごとの試合で、消化済みの最大節より先の節を見ているときだけその節（spec 4 章「画面 1：節ごとの試合」）。
  // その間も順位表のスライダーとグラフの補助線は消化済みの最大節のまま。消化済みの試合が無ければ次節（無ければ第 1 節）から
  const [futureRound, setFutureRound] = useState<number | null>(() =>
    progress.length === 0 ? (nextRound(data)?.round ?? 1) : null,
  );
  const matchRound = futureRound ?? round;
  const lastMatchRound = useMemo(() => finalRound(data), [data]);
  /** 順位表のスライダー：節ごとの試合もその節に戻す */
  const changeStandingsRound = (next: number) => {
    setRound(next);
    setFutureRound(null);
  };
  /** 節ごとの試合の前後ボタン：消化済みの最大節までは順位表と共有し、その先はこの欄だけで進む */
  const changeMatchRound = (next: number) => {
    if (next >= 1 && next <= progress.length) changeStandingsRound(next);
    else setFutureRound(next);
  };
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // ホバー中のクラブを固定より優先する。非表示のクラブは強調しない
  const highlighted = [hovered, pinned].find((id) => id !== null && selected.has(id)) ?? null;

  const writeState = (patch: Partial<ViewState>) => {
    // 描画時点ではなく今の URL を土台にし、続けて呼ばれても前の変更を消さない
    const next = {
      ...pageViewState(parseViewState(window.location.search, clubIds, pastAllowed, initialSelected), section, clubIds),
      ...patch,
    };
    // 固定中のクラブの線が消えたら固定を解除する（spec 4 章 画面 1）
    if (next.pinned !== null && !next.selected.has(next.pinned)) next.pinned = null;
    const query = serializeViewState(next, clubIds, initialSelected);
    // 操作のたびに履歴を増やさない
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query}`);
    window.dispatchEvent(new Event(URL_CHANGE));
  };

  // クラブ詳細の「一覧へ戻る」で今の状態に戻れるよう、推移グラフのページの状態（view・clubs・focus）を覚えておく（spec 4 章 画面 3）
  const currentQuery = serializeViewState({ mode, selected, pinned, table }, clubIds, initialSelected);
  useEffect(() => {
    if (section !== "chart") return;
    try {
      window.sessionStorage.setItem(lastQueryKey(data.category, data.season), currentQuery);
    } catch {
      // 保存できなくても、戻ったときに省略時の状態になるだけ
    }
  }, [data.category, data.season, currentQuery, section]);

  // 「過去と比較」との切り替えでは items が消え、クラブの選択は全クラブ・項目は首位だけに戻る（serializeViewState。AC149）
  const setMode = (next: GraphView) => writeState({ mode: next });
  const setTable = (next: StandingsTableKind) => writeState({ table: next });

  /** このページのセクションのときだけ中身を描く（ほかのセクションは別のページ。HTML にも入れない） */
  const panel = (id: Section, children: ReactNode) => (section === id ? children : null);
  const updateSelected = (next: ReadonlySet<string>) => writeState({ selected: next });

  const toggle = (clubId: string) => {
    const next = new Set(selected);
    if (next.has(clubId)) next.delete(clubId);
    else next.add(clubId);
    updateSelected(next);
  };

  const selectAll = () => updateSelected(new Set(clubIds));
  const clearAll = () => updateSelected(new Set());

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
  // 「クラブを選ぶ」のパネルの並びは順位表の順（AC167）
  const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
  const rankedClubs = rankOrder.flatMap((id) => clubsById.get(id) ?? []);
  const mutedClubs = narrow ? data.clubs.filter((c) => !selected.has(c.clubId)) : [];
  // 「選択中のクラブを比較」：順位表の今の順位順（spec 4 章 画面 1）
  const compareItems = (progress[round - 1] ?? [])
    .filter((row) => selected.has(row.clubId))
    .map((row) => ({ season: data.season, category: data.category, clubId: row.clubId }));
  // 「過去と比較」の項目（URL の items が正。無ければ今季のこのカテゴリの首位だけ。AC149）
  const pastInitial = useMemo<CompareItem | null>(
    () => (past ? { season: data.season, category: data.category, clubId: past.pastView.leaderId } : null),
    [past, data.season, data.category],
  );
  const pastItems = useMemo(() => {
    if (!past || !pastInitial || mode !== "past") return [];
    const known = new Set(past.catalog.flatMap((e) => e.clubs.map((c) => `${e.season}:${e.category}:${c.clubId}`)));
    return parsePastItems(search, pastInitial, (item) => known.has(itemKey(item)));
  }, [past, pastInitial, mode, search]);
  // 表示中のライン（URL の lines が正。無ければすべて。AC150）
  const pastLines = useMemo(
    () => (past && mode === "past" ? parsePastLines(search, past.pastView.lines, past.lines) : []),
    [past, mode, search],
  );
  const isPast = mode === "past" && past !== null && pastInitial !== null;
  const canCompare = isPast
    ? pastItems.length >= 1
    : compareItems.length >= 1 && compareItems.length <= MAX_COMPARE_ITEMS;
  // 「過去と比較」のときは、項目とラインを比較ページに入れる（AC148・AC149）
  const compareHref = isPast
    ? `/compare${serializeCompareState(
        pastItems,
        "points",
        pastLines.map(toLineRef),
      )}`
    : comparePath(compareItems);

  // そのページの CSV。中身の下のボタンと、760px 未満の見出しの行の「…」の一覧で同じものを使う（AC171）
  const pageCsv: PageCsv | null =
    section === "standings"
      ? {
          label: "順位表 CSV",
          disabled: progress.length === 0,
          download: () => downloadCsv(standingsCsv(data, tableProgress, round, table)),
        }
      : section === "chart"
        ? {
            label: "推移 CSV",
            disabled: progress.length === 0 || selected.size === 0,
            download: () => downloadCsv(progressCsv(data, progress, selected)),
          }
        : null;

  return (
    <PageCsvContext.Provider value={pageCsv}>
      {/* 上の部分（intro）→ セクションの中身 → 中身の下、の順。どの画面幅でも同じ HTML の順（spec「画面 1：セクションのページ」。AC139） */}
      <div className="category-page">
        {intro}
        <div className="section-body">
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
                {/* 760px 未満はタブの代わりにこのプルダウンを出す（CSS でどちらか一方だけ。状態は同じ view。AC162） */}
                <div className="progress-controls">
                  <select
                    className="progress-mode-select"
                    aria-label="グラフの種類"
                    value={mode}
                    onChange={(event) => setMode(event.target.value as GraphView)}
                  >
                    {MODES.map(({ mode: m, label }) => (
                      <option key={m} value={m}>
                        {label}
                      </option>
                    ))}
                  </select>
                  {/* 「クラブを選ぶ」と下から出るパネル（AC167）。この行ごと 760px 以上では隠れる。「過去と比較」では出さない */}
                  {isPast ? null : (
                    <ClubSheet
                      // 開いたまま 760px 以上に広げたら閉じる（幅が変わると作り直す）
                      key={narrow ? "narrow" : "wide"}
                      clubs={rankedClubs}
                      selected={selected}
                      onToggle={toggle}
                      onSelectAll={selectAll}
                      onClearAll={clearAll}
                    />
                  )}
                </div>
                {isPast ? (
                  <div className="progress-past" id="progress-panel" role="tabpanel" aria-labelledby="tab-past">
                    <PastCompare
                      data={data}
                      basePath={basePath}
                      pastView={past.pastView}
                      catalog={past.catalog}
                      items={pastItems}
                      lines={pastLines}
                      initial={pastInitial}
                      datasets={past.datasets}
                      compareHref={compareHref}
                    />
                  </div>
                ) : (
                <div
                  className="progress-body"
                  id="progress-panel"
                  role="tabpanel"
                  aria-labelledby={`tab-${mode}`}
                >
                  <ProgressChart
                    progress={progress}
                    clubs={shownClubs}
                    mode={chartModeOf(mode)}
                    clubCount={data.clubs.length}
                    highlightedClubId={highlighted}
                    onHighlight={setHovered}
                    onSelectClub={togglePin}
                    favoriteClubIds={favorites}
                    mutedClubs={mutedClubs}
                  />
                  {/* 760px 未満では「クラブを選ぶ」のパネルに置きかえる（AC167。以前の AC143 の折りたたみ） */}
                  {narrow ? null : (
                    <ClubSelector
                      basePath={basePath}
                      clubs={data.clubs}
                      selected={selected}
                      onToggle={toggle}
                      onSelectAll={selectAll}
                      onClearAll={clearAll}
                      onHighlight={setHovered}
                    />
                  )}
                </div>
                )}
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
              onRoundChange={changeStandingsRound}
              table={table}
              onTableChange={setTable}
            />,
          )}
          {panel(
            "results",
            <RoundResults
              data={data}
              basePath={basePath}
              round={matchRound}
              onRoundChange={changeMatchRound}
              finalRound={lastMatchRound}
              latest={progress.at(-1) ?? []}
            />,
          )}
          {panel("scatter", <AttackDefenseChart key={`${data.season}/${data.category}`} data={data} basePath={basePath} previous={previousScatter} />)}
        </div>

        {/* 中身の下：お気に入りの次の試合（推移グラフのページだけ）→ 最終更新 → ダウンロードの行 → 振り返り（AC139） */}
        {section === "chart" ? <FavoriteNextMatches data={data} basePath={basePath} /> : null}
        {data.updatedAt ? <p className="updated-at">最終更新：{formatUpdatedAt(data.updatedAt)}</p> : null}

        {/* ダウンロードと比較。推移グラフのページは推移 CSV と比較、順位表のページは順位表 CSV。ほかのページには行ごと無い */}
        {/* 760px 未満では CSV のボタン（.page-csv）を隠し、見出しの行の「…」の一覧に出す（AC171） */}
        {section === "standings" && pageCsv ? (
          <div className="page-actions page-actions-csv-only">
            <button type="button" className="action-button page-csv" disabled={pageCsv.disabled} onClick={pageCsv.download}>
              {pageCsv.label}
            </button>
          </div>
        ) : null}
        {section === "chart" && pageCsv ? (
          <div className="page-actions">
            <button type="button" className="action-button page-csv" disabled={pageCsv.disabled} onClick={pageCsv.download}>
              {pageCsv.label}
            </button>
            {progress.length > 0 ? (
              canCompare ? (
                <Link href={compareHref}>選択中のクラブを比較</Link>
              ) : (
                <>
                  <span className="link-disabled" aria-disabled="true">
                    選択中のクラブを比較
                  </span>
                  {/* 「過去と比較」で押せないのは項目が 0 のときなので、上限の説明は出さない */}
                  {isPast ? null : <span className="hint">比較できるのは {MAX_COMPARE_ITEMS} クラブまでです</span>}
                </>
              )
            ) : null}
          </div>
        ) : null}
        {outro}
      </div>
    </PageCsvContext.Provider>
  );
}
