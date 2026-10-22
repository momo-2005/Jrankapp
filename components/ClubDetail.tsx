"use client";

import Link from "next/link";
import { useMemo } from "react";
import { clubMatchRows, formatKickoff, RESULT_LABELS } from "@/lib/clubDetail";
import { computeProgress } from "@/lib/standings";
import type { Club, SeasonData } from "@/lib/types";
import { ProgressChart } from "./ProgressChart";

/** クラブ詳細ページの本体（spec 4 章 画面 3） */
export function ClubDetail({ data, club }: { data: SeasonData; club: Club }) {
  const progress = useMemo(() => computeProgress(data), [data]);
  const rows = useMemo(() => clubMatchRows(data, club.clubId), [data, club.clubId]);
  const current = progress.at(-1)?.find((r) => r.clubId === club.clubId);

  return (
    <>
      <section className="club-summary" aria-label="現在の成績">
        <dl>
          <div>
            <dt>現在の順位</dt>
            <dd>{current ? `${current.rank}位` : "—"}</dd>
          </div>
          <div>
            <dt>勝ち点</dt>
            <dd>{current ? current.points : "—"}</dd>
          </div>
        </dl>
      </section>

      {progress.length > 0 ? (
        <section className="club-charts progress">
          <div>
            <h2>勝ち点推移</h2>
            <ProgressChart
              progress={progress}
              clubs={[club]}
              mode="points"
              clubCount={data.clubs.length}
              totalRounds={data.totalRounds}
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
              totalRounds={data.totalRounds}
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
                <th scope="col">節</th>
                <th scope="col">日時</th>
                <th scope="col">H/A</th>
                <th scope="col">対戦相手</th>
                <th scope="col">スコア</th>
                <th scope="col">結果</th>
                <th scope="col">勝ち点</th>
                <th scope="col">順位</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.match.matchId} data-match-id={row.match.matchId}>
                  <td className="num">{row.match.round}</td>
                  <td>{formatKickoff(row.match.kickoff)}</td>
                  <td>{row.isHome ? "ホーム" : "アウェイ"}</td>
                  <td>
                    {row.opponent ? (
                      <Link href={`/${data.category}/clubs/${row.opponent.clubId}`}>{row.opponent.name}</Link>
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
    </>
  );
}
