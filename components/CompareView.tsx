"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import type { ChartMode } from "@/lib/chart";
import {
  assignDashes,
  initialCompareRound,
  itemKey,
  MAX_COMPARE_ITEMS,
  serializeCompareState,
  seriesName,
  standingAt,
  type CatalogEntry,
  type CompareItem,
  type CompareSeries,
  datasetKey,
} from "@/lib/compare";
import { CATEGORY_LABELS, SEASON } from "@/lib/config";
import type { CompareExample } from "@/lib/compareData";
import { compareCsv, downloadCsv } from "@/lib/csv";
import {
  formatLineValue,
  lineRefKey,
  MAX_RANK_LINES,
  RANK_LINE_OPTIONS,
  type RankLine,
  type RankLineRef,
} from "@/lib/rankLines";
import { categoriesOf, clubPath, SEASONS, seasonLabel } from "@/lib/seasons";
import { computeProgress } from "@/lib/standings";
import type { Category, SeasonData } from "@/lib/types";
import { CompareChart, LineSample, RankLineSample } from "./CompareChart";
import { ShareButton } from "./ShareButton";

type Props = {
  items: CompareItem[];
  mode: ChartMode;
  /** 項目が使うシーズンのデータ。キーは datasetKey */
  datasets: Record<string, SeasonData>;
  /** URL の lines。追加の上限・重複の判定に使う */
  lineRefs: RankLineRef[];
  /** 値を集計できた順位ライン（参考シーズンの無いラインは入らない） */
  rankLines: RankLine[];
  catalog: CatalogEntry[];
  /** はじめての人向けの案内の例（クラブの項目が 0 のときだけ出す） */
  examples: CompareExample[];
};

const MODES: { mode: ChartMode; label: string }[] = [
  { mode: "points", label: "勝ち点推移" },
  { mode: "rank", label: "順位推移" },
];

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

/** 比較ページの本体（spec 4 章 画面 4）。項目とグラフの種類は URL のクエリが正で、サーバーから受け取る */
export function CompareView({ items, mode, datasets, lineRefs, rankLines, catalog, examples }: Props) {
  const router = useRouter();
  // 描き直しの途中に次の操作をすると、古い items から URL を作って前の操作を上書きするので、終わるまで押せなくする
  const [pending, startTransition] = useTransition();
  // 操作のたびに履歴を増やさない。項目が変わるとサーバーが新しい項目のデータを渡し直す
  const navigate = (
    nextItems: readonly CompareItem[],
    nextMode: ChartMode,
    nextLines: readonly RankLineRef[] = lineRefs,
  ) =>
    startTransition(() =>
      router.replace(`/compare${serializeCompareState(nextItems, nextMode, nextLines)}`, { scroll: false }),
    );

  const progressByDataset = useMemo(
    () => new Map(Object.entries(datasets).map(([key, data]) => [key, computeProgress(data)])),
    [datasets],
  );
  const series = useMemo<CompareSeries[]>(() => {
    const resolved = items.flatMap((item) => {
      const data = datasets[datasetKey(item.season, item.category)];
      const club = data?.clubs.find((c) => c.clubId === item.clubId);
      return data && club ? [{ item, club, data }] : [];
    });
    const dashes = assignDashes(resolved.map((r) => r.club.color));
    return resolved.map(({ item, club, data }, i) => ({
      id: `s${i}`,
      item,
      club,
      progress: progressByDataset.get(datasetKey(item.season, item.category)) ?? [],
      clubCount: data.clubs.length,
      dash: dashes[i],
    }));
  }, [items, datasets, progressByDataset]);

  const keys = new Set(items.map(itemKey));
  const add = (item: CompareItem) => navigate([...items, item], mode);
  const remove = (key: string) => navigate(items.filter((i) => itemKey(i) !== key), mode);
  const lineKeys = new Set(lineRefs.map(lineRefKey));
  const addLine = (ref: RankLineRef) => navigate(items, mode, [...lineRefs, ref]);
  const removeLine = (key: string) => navigate(items, mode, lineRefs.filter((r) => lineRefKey(r) !== key));

  return (
    <>
      <div className="page-actions">
        <ShareButton />
        <button
          type="button"
          className="action-button"
          disabled={series.length === 0}
          onClick={() => downloadCsv(compareCsv(series))}
        >
          比較 CSV
        </button>
      </div>
      {items.length === 0 ? <CompareIntro examples={examples} /> : null}
      <AddItemForm
        catalog={catalog}
        canAdd={(item) => !pending && items.length < MAX_COMPARE_ITEMS && !keys.has(itemKey(item))}
        onAdd={add}
      />
      <AddLineForm
        catalog={catalog}
        canAdd={(ref) => !pending && lineRefs.length < MAX_RANK_LINES && !lineKeys.has(lineRefKey(ref))}
        onAdd={addLine}
      />

      {series.length > 0 || rankLines.length > 0 ? (
        <ul className="compare-items" aria-label="比較する項目">
          {series.map((s) => (
            <li key={s.id}>
              <LineSample color={s.club.color} dash={s.dash} />
              <Link href={clubPath(s.item.season, s.item.category, s.club.clubId)}>
                {seriesName(s)} {CATEGORY_LABELS[s.item.category]}
              </Link>
              <button
                type="button"
                className="remove"
                aria-label={`${seriesName(s)}を削除`}
                disabled={pending}
                onClick={() => remove(itemKey(s.item))}
              >
                ×
              </button>
            </li>
          ))}
          {rankLines.map((line) => (
            <li key={line.key}>
              <RankLineSample />
              <span>{line.name}</span>
              <button
                type="button"
                className="remove"
                aria-label={`${line.name}を削除`}
                disabled={pending}
                onClick={() => removeLine(lineRefKey(line))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {rankLines.some((line) => line.clubCountNote) ? (
        <ul className="line-notes">
          {rankLines.map((line) =>
            line.clubCountNote && line.season ? (
              <li key={line.key}>
                {seasonLabel(line.season)} は {line.clubCountNote.clubs} クラブ（今季は {line.clubCountNote.current}{" "}
                クラブ）のため、順位の意味が今季と違います
              </li>
            ) : null,
          )}
        </ul>
      ) : null}

      {series.length === 0 ? (
        <p className="empty">比較するクラブを追加してください</p>
      ) : (
        <>
          {/* 項目が変わったら比較節を初期値に戻す（spec 4 章 画面 4） */}
          <CompareBody
            key={items.map(itemKey).join(",")}
            series={series}
            rankLines={rankLines}
            mode={mode}
            pending={pending}
            onMode={(m) => navigate(items, m)}
          />
        </>
      )}
    </>
  );
}

function CompareBody({
  series,
  rankLines,
  mode,
  pending,
  onMode,
}: {
  series: CompareSeries[];
  rankLines: RankLine[];
  mode: ChartMode;
  pending: boolean;
  onMode: (mode: ChartMode) => void;
}) {
  const lastRound = Math.max(2, ...series.map((s) => s.progress.length));
  const [round, setRound] = useState(() => initialCompareRound(series));

  return (
    <>
      <section className="progress" aria-label="比較の推移">
        <div className="tabs" role="tablist" aria-label="グラフの種類">
          {MODES.map(({ mode: m, label }) => (
            <button
              key={m}
              type="button"
              role="tab"
              className="tab"
              aria-selected={mode === m}
              tabIndex={mode === m ? 0 : -1}
              disabled={pending}
              onClick={() => onMode(m)}
            >
              {label}
            </button>
          ))}
        </div>
        {/* 順位推移では横一直線になって意味が無いので引かない（spec 4 章 画面 4） */}
        <CompareChart series={series} rankLines={mode === "points" ? rankLines : []} mode={mode} markerRound={round} />
      </section>

      <section className="standings" aria-labelledby="compare-heading">
        <h2 id="compare-heading">第{round}節終了時点</h2>
        <div className="round-slider">
          <button type="button" onClick={() => setRound(round - 1)} disabled={round <= 1} aria-label="前の節">
            ‹
          </button>
          <input
            type="range"
            min={1}
            max={lastRound}
            value={round}
            onChange={(e) => setRound(Number(e.target.value))}
            aria-label="比較する節"
          />
          <button type="button" onClick={() => setRound(round + 1)} disabled={round >= lastRound} aria-label="次の節">
            ›
          </button>
          <output>第{round}節</output>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col">項目</th>
                <th scope="col" className="num">順位</th>
                <th scope="col" className="num">勝ち点</th>
                <th scope="col" className="num">試合</th>
                <th scope="col" className="num">勝分負</th>
                <th scope="col" className="num">得失点差</th>
                <th scope="col" className="num">最終</th>
              </tr>
            </thead>
            <tbody>
              {series.map((s) => {
                const at = standingAt(s, round);
                const final = standingAt(s, s.progress.length);
                return (
                  <tr key={s.id}>
                    <th scope="row">
                      <LineSample color={s.club.color} dash={s.dash} />
                      {seriesName(s)} {CATEGORY_LABELS[s.item.category]}
                    </th>
                    <td className="num">{at ? `${at.rank}位` : "—"}</td>
                    <td className="num">{at ? at.points : "—"}</td>
                    <td className="num">{at ? at.played : "—"}</td>
                    <td className="num">{at ? `${at.won}勝${at.drawn}分${at.lost}敗` : "—"}</td>
                    <td className="num">{at ? signed(at.goalDiff) : "—"}</td>
                    <td className="num">
                      {final ? `${final.rank}位・勝ち点 ${final.points}（第 ${s.progress.length} 節）` : "—"}
                    </td>
                  </tr>
                );
              })}
              {rankLines.map((line) => {
                const at = line.values[round - 1];
                const last = line.values.findLastIndex((v) => v !== null);
                return (
                  <tr key={line.key}>
                    <th scope="row">
                      <RankLineSample />
                      {line.name}
                    </th>
                    <td className="num">—</td>
                    <td className="num">{at !== null && at !== undefined ? formatLineValue(at) : "—"}</td>
                    <td className="num">—</td>
                    <td className="num">—</td>
                    <td className="num">—</td>
                    <td className="num">
                      {last >= 0 ? `勝ち点 ${formatLineValue(line.values[last]!)}（第 ${last + 1} 節）` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}

/** 項目の追加：シーズン → カテゴリ → クラブ（順位順）→「追加」 */
function AddItemForm({
  catalog,
  canAdd,
  onAdd,
}: {
  catalog: CatalogEntry[];
  canAdd: (item: CompareItem) => boolean;
  onAdd: (item: CompareItem) => void;
}) {
  const [season, setSeason] = useState(SEASON);
  const [category, setCategory] = useState<Category>("j1");
  const entry = catalog.find((e) => e.season === season && e.category === category);
  const [clubId, setClubId] = useState(entry?.clubs[0]?.clubId ?? "");
  const item: CompareItem = { season, category, clubId };

  const pickEntry = (nextSeason: string, nextCategory: Category) => {
    const categories = categoriesOf(nextSeason);
    const cat = categories.includes(nextCategory) ? nextCategory : categories[0];
    setSeason(nextSeason);
    setCategory(cat);
    setClubId(catalog.find((e) => e.season === nextSeason && e.category === cat)?.clubs[0]?.clubId ?? "");
  };

  return (
    <form
      className="compare-add"
      aria-label="比較するクラブを追加"
      onSubmit={(e) => {
        e.preventDefault();
        if (clubId && canAdd(item)) onAdd(item);
      }}
    >
      <label>
        シーズン
        <select value={season} onChange={(e) => pickEntry(e.target.value, category)}>
          {SEASONS.map((s) => (
            <option key={s} value={s}>
              {s === SEASON ? `${seasonLabel(s)}（今季）` : seasonLabel(s)}
            </option>
          ))}
        </select>
      </label>
      <label>
        カテゴリ
        <select value={category} onChange={(e) => pickEntry(season, e.target.value as Category)}>
          {categoriesOf(season).map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
      </label>
      <label>
        クラブ
        <select value={clubId} onChange={(e) => setClubId(e.target.value)}>
          {(entry?.clubs ?? []).map((c) => (
            <option key={c.clubId} value={c.clubId}>
              {c.rank}位 {c.name}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={!clubId || !canAdd(item)}>
        追加
      </button>
    </form>
  );
}

/** はじめての人向けの案内：何ができるかの説明と、押すとすぐ比較が出る例（spec 4 章 画面 4） */
function CompareIntro({ examples }: { examples: CompareExample[] }) {
  return (
    <section className="compare-intro" aria-label="比較ページの使い方">
      <p className="compare-intro-lead">
        {`シーズンやカテゴリをまたいで、最大 ${MAX_COMPARE_ITEMS} クラブの勝ち点・順位の推移を 1 つのグラフに重ねて比べられます。今季と過去のシーズンや、過去の昇格・優勝ラインとも比べられます。`}
      </p>
      {examples.length > 0 ? (
        <>
          <h2>例（押すとすぐ比較できます）</h2>
          <ul className="compare-examples">
            {examples.map((example) => (
              <li key={example.href}>
                {/* 他の操作と同じく履歴を増やさない */}
                <Link href={example.href} replace scroll={false}>
                  {example.label}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

/** 順位ラインの追加：ライン（全カテゴリ）→ シーズン（平均か、データのある過去シーズン）→「追加」 */
function AddLineForm({
  catalog,
  canAdd,
  onAdd,
}: {
  catalog: CatalogEntry[];
  canAdd: (ref: RankLineRef) => boolean;
  onAdd: (ref: RankLineRef) => void;
}) {
  const [key, setKey] = useState(lineRefKey(RANK_LINE_OPTIONS[0]));
  // 空文字は「平均」
  const [season, setSeason] = useState("");
  const option = RANK_LINE_OPTIONS.find((o) => lineRefKey(o) === key) ?? RANK_LINE_OPTIONS[0];
  const ref: RankLineRef = { category: option.category, rank: option.rank, ...(season ? { season } : {}) };
  // catalog は新しい順。クラブ数が今季と違うシーズンはクラブ数を添える（spec 4 章 画面 4）
  const currentCount = catalog.find((e) => e.season === SEASON && e.category === option.category)?.clubs.length;
  const pastSeasons = catalog.filter((e) => e.season !== SEASON && e.category === option.category);

  return (
    <form
      className="compare-add"
      aria-label="順位ラインを追加"
      onSubmit={(e) => {
        e.preventDefault();
        if (canAdd(ref)) onAdd(ref);
      }}
    >
      <label>
        ライン
        <select
          value={key}
          onChange={(e) => {
            setKey(e.target.value);
            setSeason("");
          }}
        >
          {RANK_LINE_OPTIONS.map((o) => (
            <option key={lineRefKey(o)} value={lineRefKey(o)}>
              {o.name}（{o.rank}位）
            </option>
          ))}
        </select>
      </label>
      <label>
        シーズン
        <select value={season} onChange={(e) => setSeason(e.target.value)}>
          <option value="">平均</option>
          {pastSeasons.map((e) => (
            <option key={e.season} value={e.season}>
              {e.clubs.length === currentCount ? seasonLabel(e.season) : `${seasonLabel(e.season)}（${e.clubs.length}クラブ）`}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" disabled={!canAdd(ref)}>
        追加
      </button>
    </form>
  );
}
