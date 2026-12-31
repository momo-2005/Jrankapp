"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { clubColorVars } from "@/lib/color";
import { useFavorites } from "@/lib/favorites";
import {
  pointsPerGameLabel,
  rankChangeLabel,
  recentMatchesByClub,
  type StandingsTableKind,
} from "@/lib/standings";
import { standingsZones, zoneOfRank } from "@/lib/standingsZones";
import type { Club, SeasonData, StandingRow } from "@/lib/types";
import { RESULT_LABELS, type ClubMatchRow } from "@/lib/clubDetail";
import { ClubBar } from "./ClubBar";
import { RecentForm } from "./RecentForm";

// CSV（lib/csv.ts）と同じ表記にするため lib/standings に置き、ここからも使えるようにしておく
export { rankChangeLabel };

type Props = {
  /** 画面 1 の URL（例 `/j1`、`/seasons/2025/j2`）。詳細ページへのリンクの土台 */
  basePath: string;
  /** 直近 5 試合の列を数えるための試合データ */
  data: SeasonData;
  clubs: Club[];
  /** computeProgress の結果。index 0 が第 1 節 */
  progress: StandingRow[][];
  /** 表示する節（1〜消化済みの最大節）。グラフの補助線と共有するため親が持つ */
  round: number;
  onRoundChange: (round: number) => void;
  /** 順位表の種類。URL のクエリに保つため親が持つ */
  table: StandingsTableKind;
  onTableChange: (table: StandingsTableKind) => void;
};

const TABLES: { table: StandingsTableKind; label: string }[] = [
  { table: "all", label: "全体" },
  { table: "home", label: "ホーム" },
  { table: "away", label: "アウェイ" },
  { table: "form", label: "直近 5 試合" },
];

/** 節別順位表（spec 4 章 画面 2） */
export function StandingsTable({
  basePath,
  data,
  clubs,
  progress,
  round,
  onRoundChange,
  table,
  onTableChange,
}: Props) {
  const lastRound = progress.length;
  const clubsById = new Map(clubs.map((c) => [c.clubId, c]));
  const rows = progress[round - 1] ?? [];
  const previousRanks = new Map((progress[round - 2] ?? []).map((r) => [r.clubId, r.rank]));
  const { favorites } = useFavorites();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  // 760px 未満は初めは 5 列（順位・クラブ・勝ち点・試合・得失点差）で、「詳細」ですべての列を出す（AC168）。
  // 列は CSS（.col-extra）で隠す。状態は URL にも保存にも入れない
  const [detailed, setDetailed] = useState(false);
  const forms = useMemo(() => recentMatchesByClub(data, round, table), [data, round, table]);
  // 境目の線は「全体」の表だけ（spec 4 章 画面 2「境目の線」）
  const zones = table === "all" ? standingsZones(data.season, data.category, rows.length) : [];
  const zoneAfterRank = new Map(zones.map((z) => [z.lineAfterRank, z]));

  if (lastRound === 0) return null;

  const onTabKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = TABLES.findIndex((t) => t.table === table);
    const next = (index + (event.key === "ArrowRight" ? 1 : TABLES.length - 1)) % TABLES.length;
    onTableChange(TABLES[next].table);
    tabRefs.current[next]?.focus();
  };

  return (
    <section className={detailed ? "standings is-detailed" : "standings"} aria-labelledby="standings-heading">
      <h2 id="standings-heading">第{round}節終了時点</h2>
      <div className="round-slider">
        <button
          type="button"
          onClick={() => onRoundChange(round - 1)}
          disabled={round <= 1}
          aria-label="前の節"
        >
          ‹
        </button>
        <input
          type="range"
          min={1}
          max={lastRound}
          value={round}
          onChange={(e) => onRoundChange(Number(e.target.value))}
          aria-label="表示する節"
        />
        <button
          type="button"
          onClick={() => onRoundChange(round + 1)}
          disabled={round >= lastRound}
          aria-label="次の節"
        >
          ›
        </button>
        <output>第{round}節</output>
      </div>
      <div className="tabs" role="tablist" aria-label="順位表の種類" onKeyDown={onTabKeyDown}>
        {TABLES.map(({ table: t, label }, i) => (
          <button
            key={t}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            id={`table-tab-${t}`}
            type="button"
            role="tab"
            className="tab"
            aria-selected={table === t}
            aria-controls="standings-panel"
            tabIndex={table === t ? 0 : -1}
            onClick={() => onTableChange(t)}
          >
            {label}
          </button>
        ))}
      </div>
      {/* 「詳細」ボタンは 760px 未満だけ（760px 以上は CSS で隠し、いつもすべての列。AC168） */}
      <div className="standings-tools">
        <button
          type="button"
          className="action-button standings-detail-toggle"
          aria-pressed={detailed}
          onClick={() => setDetailed(!detailed)}
        >
          詳細
        </button>
      </div>
      <div
        className="table-scroll"
        id="standings-panel"
        role="tabpanel"
        aria-labelledby={`table-tab-${table}`}
      >
        <table>
          <thead>
            <tr>
              <th scope="col" className="num sticky-rank">順位</th>
              <th scope="col" className="num col-extra">前節比</th>
              <th scope="col" className="sticky-club">クラブ</th>
              <th scope="col" className="num">勝ち点</th>
              <th scope="col" className="num">試合</th>
              <th scope="col" className="num col-extra">勝</th>
              <th scope="col" className="num col-extra">分</th>
              <th scope="col" className="num col-extra">負</th>
              <th scope="col" className="num col-extra">得点</th>
              <th scope="col" className="num col-extra">失点</th>
              {/* 760px 未満は ::after で「得失差」と出す（AC168） */}
              <th scope="col" className="num" data-short="得失差">
                <span className="th-label">得失点差</span>
              </th>
              <th scope="col" className="num col-extra">平均勝ち点</th>
              <th scope="col" className="col-extra">直近 5 試合</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const club = clubsById.get(row.clubId);
              const favorite = favorites.has(row.clubId);
              const line = zoneAfterRank.get(row.rank);
              // お気に入りの行は、お気に入りの背景を優先して圏の背景を付けない（線は付ける）
              const inZone = favorite ? undefined : zoneOfRank(zones, row.rank);
              const className =
                [
                  favorite ? "favorite" : "",
                  line ? `zone-line zone-line-${line.kind}` : "",
                  inZone ? `zone-row zone-row-${inZone.kind}` : "",
                ]
                  .filter(Boolean)
                  .join(" ") || undefined;
              return (
                <tr
                  key={row.clubId}
                  data-club-id={row.clubId}
                  data-zone-boundary={line?.kind}
                  data-zone={inZone?.kind}
                  className={className}
                  style={favorite && club ? clubColorVars(club.color) : undefined}
                >
                  <td className="num sticky-rank">{row.rank}</td>
                  <RankChange previous={previousRanks.get(row.clubId)} current={row.rank} />
                  <td className="club-name sticky-club">
                    <ClubBar club={club} />
                    {/* 760px 未満は ::after で略称（data-short）を出す（AC169） */}
                    <Link href={`${basePath}/clubs/${row.clubId}`} data-short={club?.shortName ?? row.clubId}>
                      <span className="club-name-long">{club?.name ?? row.clubId}</span>
                    </Link>
                    {favorite ? <span className="visually-hidden">（お気に入り）</span> : null}
                  </td>
                  <td className="num strong">{row.points}</td>
                  <td className="num">{row.played}</td>
                  <td className="num col-extra">{row.won}</td>
                  <td className="num col-extra">{row.drawn}</td>
                  <td className="num col-extra">{row.lost}</td>
                  <td className="num col-extra">{row.goalsFor}</td>
                  <td className="num col-extra">{row.goalsAgainst}</td>
                  <td className="num">{row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}</td>
                  <td className="num col-extra">{pointsPerGameLabel(row)}</td>
                  <FormCell form={forms.get(row.clubId) ?? []} />
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {zones.length > 0 ? (
        <p className="zone-legend">
          {zones.map((zone, i) => (
            <span key={zone.kind} className="zone-legend-item" data-zone={zone.kind}>
              {i > 0 ? <span className="zone-legend-sep"> ／ </span> : null}
              <span className={`zone-legend-mark zone-legend-mark-${zone.kind}`} aria-hidden />
              {zone.label}
            </span>
          ))}
        </p>
      ) : null}
    </section>
  );
}

/** 直近 5 試合の札（古い順に左から）。各札にホバーで試合を出し、並び全体で結果を読み上げる（AC154） */
function FormCell({ form }: { form: ClubMatchRow[] }) {
  if (form.length === 0) return <td className="col-extra">—</td>;
  const labels = form.map((row) => RESULT_LABELS[row.result]);
  return (
    <td className="col-extra">
      <RecentForm matches={form} compact groupLabel={`直近${form.length}試合 ${labels.join(" ")}`} />
    </td>
  );
}

/** 前節比の読み上げ文：2つ上昇 / 1つ下降 / 変化なし */
export function rankChangeSpoken(previous: number | undefined, current: number): string {
  const diff = previous === undefined ? 0 : previous - current;
  return diff > 0 ? `${diff}つ上昇` : diff < 0 ? `${-diff}つ下降` : "変化なし";
}

function RankChange({ previous, current }: { previous: number | undefined; current: number }) {
  const diff = previous === undefined ? 0 : previous - current;
  const tone = diff > 0 ? "rank-up" : diff < 0 ? "rank-down" : "rank-same";
  return (
    <td className={`num col-extra ${tone}`}>
      {/* 矢印の記号は読み上げが不確かなので、文章で読ませる */}
      <span role="img" aria-label={rankChangeSpoken(previous, current)}>
        {rankChangeLabel(previous, current)}
      </span>
    </td>
  );
}
