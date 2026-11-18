"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  clubMatchRows,
  clubRecords,
  clubSummary,
  formatKickoff,
  pointsOutlook,
  RESULT_LABELS,
  streakLabel,
} from "@/lib/clubDetail";
import { clubPath } from "@/lib/seasons";
import { computeProgress } from "@/lib/standings";
import type { HistoryMatch } from "@/lib/headToHead";
import { compareToLeague, type LeagueAverages } from "@/lib/leagueAverage";
import { opponentSplit, splitLabel } from "@/lib/opponentSplit";
import type { RankRange } from "@/lib/rankRange";
import type { SimilarPastView } from "@/lib/similarPast";
import type { SituationalRecord } from "@/lib/situational";
import type { Club, SeasonData } from "@/lib/types";
import { HeadToHead } from "./HeadToHead";
import { SimilarPastClubs } from "./SimilarPastClubs";
import { ProgressChart } from "./ProgressChart";
import { RecentForm } from "./RecentForm";
import { rankChangeLabel, rankChangeSpoken } from "./StandingsTable";
import { formatAverage, perGame, toneClass, VsLeague } from "./VsLeague";

type Props = {
  data: SeasonData;
  club: Club;
  /** 対戦成績用の、そのクラブの全シーズン・全カテゴリの試合。省略時は対戦記録なし */
  history?: readonly HistoryMatch[];
  /** 最終順位の範囲（spec 5.7。サーバー側で計算して渡す）。省略時は出さない */
  rankRange?: RankRange;
  /** 過去の似た勝ち点のクラブ（spec 5.8。サーバー側で計算して渡す）。null・省略時は出さない */
  similar?: SimilarPastView | null;
  /** 条件別の成績（spec 5.9。サーバー側で計算して渡す）。null・省略時は出さない */
  situational?: SituationalRecord | null;
  /** リーグ平均（spec 5.10。サーバー側で計算して渡す）。省略時は比較を出さない */
  league?: LeagueAverages;
};

const NO_HISTORY: readonly HistoryMatch[] = [];

/** クラブ詳細ページの本体（spec 4 章 画面 3） */
export function ClubDetail({ data, club, history = NO_HISTORY, rankRange, similar, situational, league }: Props) {
  const progress = useMemo(() => computeProgress(data), [data]);
  const rows = useMemo(() => clubMatchRows(data, club.clubId), [data, club.clubId]);
  const summary = useMemo(() => clubSummary(data, club.clubId, rows), [data, club.clubId, rows]);
  const current = summary.standing;
  const next = summary.next;
  const outlook = pointsOutlook(data, club.clubId, current);
  const records = useMemo(() => clubRecords(rows), [rows]);
  const split = useMemo(() => opponentSplit(data, club.clubId), [data, club.clubId]);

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
  const recordItems = [
    ["最長連勝", streakLabel(records.winStreak), vs(records.winStreak.length, league?.records.winStreak, 1)],
    ["最長連敗", streakLabel(records.lossStreak), vs(records.lossStreak.length, league?.records.lossStreak, 1, false)],
    ["最長無敗", streakLabel(records.unbeatenStreak), vs(records.unbeatenStreak.length, league?.records.unbeatenStreak, 1)],
    ["最長未勝利", streakLabel(records.winlessStreak), vs(records.winlessStreak.length, league?.records.winlessStreak, 1, false)],
    ["クリーンシート", `${records.cleanSheets}試合`, vs(records.cleanSheets, league?.records.cleanSheets, 1)],
    ["無得点", `${records.scoreless}試合`, vs(records.scoreless, league?.records.scoreless, 1, false)],
  ] as const;

  return (
    <>
      <section className="club-summary" aria-label="現在の成績">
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
          {rankRange ? (
            <div className="summary-range">
              <dt>順位の見通し</dt>
              <dd>
                <RankOutlook
                  range={rankRange}
                  settled={data.matches.every((m) => m.status === "finished")}
                  current={current ? current.rank : null}
                  clubCount={data.clubs.length}
                />
              </dd>
            </div>
          ) : null}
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

      {/* 最終順位の範囲（要約）の下 */}
      {similar ? <SimilarPastClubs similar={similar} category={data.category} clubCount={data.clubs.length} /> : null}

      <section className="club-summary club-records" aria-labelledby="club-records-heading">
        <h2 id="club-records-heading">記録</h2>
        <dl>
          {recordItems.map(([label, text, v]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd className={toneClass(v.cmp)}>{text}</dd>
              <VsLeague {...v} />
            </div>
          ))}
        </dl>
      </section>

      {split ? (
        <section className="club-summary club-records club-split" aria-labelledby="club-split-heading">
          <h2 id="club-split-heading">上位・下位との相性</h2>
          <dl>
            {[split.upper, split.lower].map((side, i) => {
              const v = vs(perGame(side), i === 0 ? league?.split.upper : league?.split.lower, 2);
              return (
                <div key={i}>
                  <dt>
                    {i === 0 ? "上位" : "下位"}（{side.fromRank}〜{side.toRank}位）との試合
                  </dt>
                  <dd className={toneClass(v.cmp)}>{splitLabel(side)}</dd>
                  <VsLeague {...v} unit="点" />
                </div>
              );
            })}
          </dl>
        </section>
      ) : null}

      {situational ? (
        <section className="club-summary club-records club-situational" aria-labelledby="club-situational-heading">
          <h2 id="club-situational-heading">条件別の成績</h2>
          {/* 間隔・曜日・時間帯の 3 つのまとまり。間隔の下に小さく注記（spec 4 章 画面 3） */}
          {(
            [
              {
                name: "間隔",
                rows: [
                  ["中3日以下", situational.rest.short, league?.situational.rest.short],
                  ["中4〜6日", situational.rest.mid, league?.situational.rest.mid],
                  ["中7日以上", situational.rest.long, league?.situational.rest.long],
                ],
                note: "シーズン最初の試合は数えていません",
              },
              {
                name: "曜日",
                rows: [
                  ["平日", situational.day.weekday, league?.situational.day.weekday],
                  ["土日", situational.day.weekend, league?.situational.day.weekend],
                ],
              },
              {
                name: "時間帯",
                rows: [
                  ["デーゲーム（17時より前）", situational.time.day, league?.situational.time.day],
                  ["ナイトゲーム（17時以降）", situational.time.night, league?.situational.time.night],
                ],
              },
            ] as const
          ).map((group) => (
            <div key={group.name} className="situational-group">
              <dl aria-label={group.name}>
                {group.rows.map(([label, record, average]) => {
                  const v = vs(perGame(record), average, 2);
                  return (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd className={toneClass(v.cmp)}>{splitLabel(record)}</dd>
                      <VsLeague {...v} unit="点" />
                    </div>
                  );
                })}
              </dl>
              {"note" in group ? <p className="summary-note">{group.note}</p> : null}
            </div>
          ))}
        </section>
      ) : null}

      {progress.length > 0 ? (
        <section className="club-charts progress">
          <div>
            <h2>勝ち点推移</h2>
            <ProgressChart
              progress={progress}
              clubs={[club]}
              mode="points"
              clubCount={data.clubs.length}
              height={260}
            />
          </div>
          <div>
            <h2>順位推移</h2>
            <ProgressChart
              progress={progress}
              clubs={[club]}
              mode="rank"
              clubCount={data.clubs.length}
              height={260}
            />
          </div>
        </section>
      ) : (
        <p className="empty">まだ試合結果がありません</p>
      )}

      <section className="club-matches" aria-labelledby="club-matches-heading">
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
              {rows.map((row) => (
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
      </section>

      <HeadToHead data={data} club={club} history={history} initialOpponentId={next?.opponent?.clubId ?? null} />
    </>
  );
}

/** 順位 r の、バーの左端からの割合（spec 4 章 画面 3「順位の見通し」）。「5.26%」の形 */
const barPosition = (r: number, n: number) => `${(n <= 1 ? 0 : ((r - 1) / (n - 1)) * 100).toFixed(2)}%`;

/** 順位の見通し：順位のバーと文章（spec 4 章 画面 3）。「昇格」「降格」などの言葉は出さない */
function RankOutlook({
  range,
  settled,
  current,
  clubCount,
}: {
  range: RankRange;
  settled: boolean;
  /** 今の順位。消化済みの試合が無ければ null */
  current: number | null;
  clubCount: number;
}) {
  const fixed = range.best === range.worst;
  const now = current === null ? "" : `（今は ${current}位）`;
  return (
    <>
      <div className="rank-bar" aria-hidden="true">
        <div className="rank-bar-track">
          {!settled && !fixed ? (
            <span
              className="rank-bar-fill"
              style={{
                left: barPosition(range.best, clubCount),
                width: `${(clubCount <= 1 ? 0 : ((range.worst - range.best) / (clubCount - 1)) * 100).toFixed(2)}%`,
              }}
            />
          ) : null}
          {current !== null ? <span className="rank-bar-dot" style={{ left: barPosition(current, clubCount) }} /> : null}
        </div>
        <div className="rank-bar-ends">
          <span>1位</span>
          <span>{clubCount}位</span>
        </div>
      </div>
      {settled ? (
        <p className="rank-outlook-main">最終順位 {range.best}位</p>
      ) : (
        <>
          <p className="rank-outlook-main">
            {range.estimated ? "（目安）" : ""}
            {fixed ? `最終順位は ${range.best}位で決まり${now}` : `最終順位は ${range.best}〜${range.worst}位のどこか${now}`}
          </p>
          {!fixed ? (
            <>
              <p className="summary-note">最高 {range.best}位：残りを全勝し、ほかの試合の結果も味方したとき</p>
              <p className="summary-note">最低 {range.worst}位：残りを全敗し、ほかの試合の結果も向かい風だったとき</p>
            </>
          ) : null}
          <p className="summary-note">勝ち点だけで数えた範囲です。同じ勝ち点のときの順位（得失点差など）は数えていません</p>
        </>
      )}
    </>
  );
}
