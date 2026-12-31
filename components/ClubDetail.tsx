"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  clubMatchRows,
  clubRecords,
  clubRoundMatches,
  clubSummary,
  formatKickoff,
  pointsOutlook,
  RESULT_LABELS,
  streakRange,
} from "@/lib/clubDetail";
import { clubPath } from "@/lib/seasons";
import { computeProgress } from "@/lib/standings";
import { clubFormSeries } from "@/lib/form";
import type { HistoryMatch } from "@/lib/headToHead";
import { compareToLeague, type LeagueAverages } from "@/lib/leagueAverage";
import { opponentSplit } from "@/lib/opponentSplit";
import type { SimilarPastView } from "@/lib/similarPast";
import type { SituationalRecord } from "@/lib/situational";
import type { Club, SeasonData } from "@/lib/types";
import { FormChart } from "./FormChart";
import { HeadToHead } from "./HeadToHead";
import { SimilarPastClubs } from "./SimilarPastClubs";
import { ProgressChart } from "./ProgressChart";
import { RecentForm } from "./RecentForm";
import { RecordTable, type RecordTableRow } from "./RecordTable";
import { rankChangeLabel, rankChangeSpoken } from "./StandingsTable";
import { formatAverage, perGame, toneClass, VsLeague } from "./VsLeague";

type Props = {
  data: SeasonData;
  club: Club;
  /** 対戦成績用の、そのクラブの全シーズン・全カテゴリの試合。省略時は対戦記録なし */
  history?: readonly HistoryMatch[];
  /** 過去の似た勝ち点のクラブ（spec 5.8。サーバー側で計算して渡す）。null・省略時は出さない */
  similar?: SimilarPastView | null;
  /** 条件別の成績（spec 5.9。サーバー側で計算して渡す）。null・省略時は出さない */
  situational?: SituationalRecord | null;
  /** リーグ平均（spec 5.10。サーバー側で計算して渡す）。省略時は比較を出さない */
  league?: LeagueAverages;
};

const NO_HISTORY: readonly HistoryMatch[] = [];

/** クラブ詳細ページの本体（spec 4 章 画面 3） */
export function ClubDetail({ data, club, history = NO_HISTORY, similar, situational, league }: Props) {
  const progress = useMemo(() => computeProgress(data), [data]);
  const form = useMemo(() => clubFormSeries(data, club.clubId), [data, club.clubId]);
  const rows = useMemo(() => clubMatchRows(data, club.clubId), [data, club.clubId]);
  const roundMatches = useMemo(() => clubRoundMatches(rows), [rows]);
  const summary = useMemo(() => clubSummary(data, club.clubId, rows), [data, club.clubId, rows]);
  const current = summary.standing;
  const next = summary.next;
  const outlook = pointsOutlook(data, club.clubId, current);
  const records = useMemo(() => clubRecords(rows), [rows]);
  const split = useMemo(() => opponentSplit(data, club.clubId), [data, club.clubId]);
  /** 未実施の行の折りたたみ（spec 4 章 画面 3）。終わった試合が無ければ初めから全試合を出す */
  const [showPending, setShowPending] = useState(false);
  const pendingCount = rows.filter((row) => row.result === "none").length;
  const canFold = pendingCount > 0 && pendingCount < rows.length;
  const shownRows = canFold && !showPending ? rows.filter((row) => row.result !== "none") : rows;

  /** リーグ平均との比較（spec 5.10）。league が無い・自クラブの消化済みの試合が 0 なら比較なし */
  const compares = league !== undefined && current !== null && current.played > 0;
  const vs = (value: number | null, average: number | null | undefined, digits: number, higherIsBetter = true) => {
    const avg = average ?? null;
    return { cmp: compares ? compareToLeague(value, avg, digits, higherIsBetter) : null, average: avg, digits };
  };
  const ppg = current ? perGame(current) : null;
  const vsPoints = vs(ppg, league?.pointsPerGame, 2);
  const vsGoalDiff = vs(current ? current.goalDiff : null, league?.goalDiff, 1);
  const recentPoints =
    summary.recentMatches.length === 0
      ? null
      : summary.recentMatches.reduce((sum, r) => sum + (r.result === "win" ? 3 : r.result === "draw" ? 1 : 0), 0);
  const vsRecent = vs(recentPoints, league?.recentPoints, 1);
  /** [項目名, 試合数, 節の範囲, 比較]。値の文（AC32）を数字・「試合」・節の範囲に分けて出す（AC152） */
  const recordItems = [
    ["最長連勝", records.winStreak.length, streakRange(records.winStreak), vs(records.winStreak.length, league?.records.winStreak, 1)],
    ["最長連敗", records.lossStreak.length, streakRange(records.lossStreak), vs(records.lossStreak.length, league?.records.lossStreak, 1, false)],
    ["最長無敗", records.unbeatenStreak.length, streakRange(records.unbeatenStreak), vs(records.unbeatenStreak.length, league?.records.unbeatenStreak, 1)],
    ["最長未勝利", records.winlessStreak.length, streakRange(records.winlessStreak), vs(records.winlessStreak.length, league?.records.winlessStreak, 1, false)],
    ["クリーンシート", records.cleanSheets, "", vs(records.cleanSheets, league?.records.cleanSheets, 1)],
    ["無得点", records.scoreless, "", vs(records.scoreless, league?.records.scoreless, 1, false)],
  ] as const;
  /** 成績の表の行（AC153） */
  const tableRow = (label: string, record: RecordTableRow["record"], average: number | null | undefined): RecordTableRow => {
    const v = vs(perGame(record), average, 2);
    return { label, record, vs: { cmp: v.cmp, average: v.average } };
  };

  return (
    <>
      <section className="club-summary" aria-label="現在の成績" data-tab-group="overview">
        <dl>
          <div>
            <dt>現在の順位</dt>
            <dd>
              <span>{current ? `${current.rank}位` : "—"}</span>
              {current ? (
                <span
                  className="summary-sub"
                  role="img"
                  aria-label={`前節比 ${rankChangeSpoken(summary.previousRank, current.rank)}`}
                >
                  {rankChangeLabel(summary.previousRank, current.rank)}
                </span>
              ) : null}
            </dd>
          </div>
          <div>
            <dt>勝ち点</dt>
            <dd className={toneClass(vsPoints.cmp)}>{current ? current.points : "—"}</dd>
            <VsLeague {...vsPoints}>
              {ppg !== null && vsPoints.average !== null
                ? `1試合平均 ${formatAverage(ppg, 2)}点（リーグ平均 ${formatAverage(vsPoints.average, 2)}点）`
                : null}
            </VsLeague>
          </div>
          <div>
            <dt>試合</dt>
            <dd>{current ? current.played : "—"}</dd>
          </div>
          <div>
            <dt>成績</dt>
            <dd>{current ? `${current.won}勝${current.drawn}分${current.lost}敗` : "—"}</dd>
          </div>
          <div>
            <dt>得失点差</dt>
            <dd className={toneClass(vsGoalDiff.cmp)}>
              {current ? (current.goalDiff > 0 ? `+${current.goalDiff}` : current.goalDiff) : "—"}
            </dd>
            <VsLeague {...vsGoalDiff} />
          </div>
          <div className="summary-outlook">
            <dt>最終勝ち点の見込み</dt>
            <dd>
              <span>このペースなら {outlook.pace ?? "—"} 点</span>
              <span className="summary-sub">最大 {outlook.max} 点</span>
            </dd>
          </div>
          <div className="summary-recent">
            <dt>直近5試合</dt>
            <dd
              aria-label={
                summary.recent.length > 0
                  ? `古い順に ${summary.recent.map((r) => RESULT_LABELS[r]).join("・")}`
                  : undefined
              }
            >
              <RecentForm matches={summary.recentMatches} />
            </dd>
            <VsLeague {...vsRecent}>
              {recentPoints !== null && vsRecent.average !== null ? (
                <>
                  <span className={toneClass(vsRecent.cmp)}>勝ち点 {recentPoints}</span>（リーグ平均{" "}
                  {formatAverage(vsRecent.average, 1)}）
                </>
              ) : null}
            </VsLeague>
          </div>
          <div className="summary-next">
            <dt>次の試合</dt>
            <dd>
              {next ? (
                <>
                  第{next.match.round}節 {formatKickoff(next.match.kickoff)} {next.isHome ? "H" : "A"}{" "}
                  {next.opponent ? (
                    <Link href={clubPath(data.season, data.category, next.opponent.clubId)}>{next.opponent.name}</Link>
                  ) : (
                    "—"
                  )}
                </>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* 要約の下 */}
      {similar ? <SimilarPastClubs similar={similar} category={data.category} clubCount={data.clubs.length} /> : null}

      {/* 記録・上位・下位との相性・条件別の成績を横に並べる（spec 4 章 画面 3「欄の並べ方」） */}
      <div className="club-panels" data-tab-group="data">
        <section className="club-summary club-records" aria-labelledby="club-records-heading">
          <h2 id="club-records-heading">記録</h2>
          <dl className="record-tiles">
            {recordItems.map(([label, count, range, v]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className={toneClass(v.cmp)}>
                  <span className="record-count">{count}</span>
                  <span className="record-unit">試合</span>
                  {range ? <span className="record-range">{range}</span> : null}
                </dd>
                <VsLeague {...v} />
              </div>
            ))}
          </dl>
        </section>

        {split ? (
          <section className="club-summary club-table-panel club-split" aria-labelledby="club-split-heading">
            <h2 id="club-split-heading">上位・下位との相性</h2>
            <RecordTable
              caption="上位・下位との相性"
              headLabel="相手"
              groups={[
                {
                  rows: [
                    tableRow(`上位（${split.upper.fromRank}〜${split.upper.toRank}位）`, split.upper, league?.split.upper),
                    tableRow(`下位（${split.lower.fromRank}〜${split.lower.toRank}位）`, split.lower, league?.split.lower),
                  ],
                },
              ]}
            />
          </section>
        ) : null}

        {situational ? (
          <section className="club-summary club-table-panel club-situational" aria-labelledby="club-situational-heading">
            <h2 id="club-situational-heading">条件別の成績</h2>
            <RecordTable
              caption="条件別の成績"
              headLabel="条件"
              groups={[
                {
                  name: "間隔",
                  rows: [
                    tableRow("中3日以下", situational.rest.short, league?.situational.rest.short),
                    tableRow("中4〜6日", situational.rest.mid, league?.situational.rest.mid),
                    tableRow("中7日以上", situational.rest.long, league?.situational.rest.long),
                  ],
                },
                {
                  name: "曜日",
                  rows: [
                    tableRow("平日", situational.day.weekday, league?.situational.day.weekday),
                    tableRow("土日", situational.day.weekend, league?.situational.day.weekend),
                  ],
                },
                {
                  name: "時間帯",
                  rows: [
                    tableRow("デーゲーム（17時より前）", situational.time.day, league?.situational.time.day),
                    tableRow("ナイトゲーム（17時以降）", situational.time.night, league?.situational.time.night),
                  ],
                },
              ]}
            />
            <p className="summary-note">間隔はシーズン最初の試合を数えていません</p>
          </section>
        ) : null}
      </div>

      {progress.length > 0 ? (
        <section className="club-charts progress" data-tab-group="overview">
          <div>
            <h2>勝ち点推移</h2>
            <ProgressChart
              progress={progress}
              clubs={[club]}
              mode="points"
              clubCount={data.clubs.length}
              height={200}
              clubMatches={roundMatches}
            />
          </div>
          <div>
            <h2>順位推移</h2>
            <ProgressChart
              progress={progress}
              clubs={[club]}
              mode="rank"
              clubCount={data.clubs.length}
              height={200}
              clubMatches={roundMatches}
            />
          </div>
          <div>
            <h2>調子の推移</h2>
            <p className="summary-note">各節の終了時点の、直近5試合の1試合平均勝ち点</p>
            <FormChart series={form} club={club} height={200} clubMatches={roundMatches} />
          </div>
        </section>
      ) : (
        <p className="empty" data-tab-group="overview">
          まだ試合結果がありません
        </p>
      )}

      <section className="club-matches" aria-labelledby="club-matches-heading" data-tab-group="matches">
        <h2 id="club-matches-heading">節ごとの結果</h2>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th scope="col" className="num">節</th>
                <th scope="col">日時</th>
                <th scope="col">H/A</th>
                <th scope="col">対戦相手</th>
                <th scope="col" className="num">スコア</th>
                <th scope="col">結果</th>
                <th scope="col" className="num">累積勝ち点</th>
                <th scope="col" className="num">節終了時の順位</th>
              </tr>
            </thead>
            <tbody>
              {shownRows.map((row) => (
                <tr
                  key={row.match.matchId}
                  data-match-id={row.match.matchId}
                  className={row.result === "none" ? "row-pending" : undefined}
                >
                  <td className="num">{row.match.round}</td>
                  <td>{formatKickoff(row.match.kickoff)}</td>
                  <td>{row.isHome ? "H" : "A"}</td>
                  <td className="club-name">
                    {row.opponent ? (
                      <Link href={clubPath(data.season, data.category, row.opponent.clubId)}>{row.opponent.name}</Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="num">
                    {row.goalsFor !== null ? `${row.goalsFor} - ${row.goalsAgainst}` : "—"}
                  </td>
                  <td className={`result-${row.result}`}>{RESULT_LABELS[row.result]}</td>
                  <td className="num">{row.points ?? "—"}</td>
                  <td className="num">{row.rank ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {canFold ? (
          <button
            type="button"
            className="more-toggle"
            aria-expanded={showPending}
            onClick={() => setShowPending((v) => !v)}
          >
            {showPending ? "未実施の試合を隠す" : `未実施の試合を表示（${pendingCount}試合）`}
          </button>
        ) : null}
      </section>

      <HeadToHead data={data} club={club} history={history} initialOpponentId={next?.opponent?.clubId ?? null} />
    </>
  );
}
