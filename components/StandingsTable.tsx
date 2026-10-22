"use client";

import Link from "next/link";
import { useState } from "react";
import type { Category, Club, StandingRow } from "@/lib/types";

type Props = {
  category: Category;
  clubs: Club[];
  /** computeProgress の結果。index 0 が第 1 節 */
  progress: StandingRow[][];
};

/** 節別順位表（spec 4 章 画面 2）。初期値は消化済みの最大節 */
export function StandingsTable({ category, clubs, progress }: Props) {
  const lastRound = progress.length;
  const [round, setRound] = useState(lastRound);
  const clubsById = new Map(clubs.map((c) => [c.clubId, c]));
  const rows = progress[round - 1] ?? [];

  if (lastRound === 0) return null;

  return (
    <section className="standings" aria-labelledby="standings-heading">
      <h2 id="standings-heading">第{round}節終了時点</h2>
      <label className="round-slider">
        <span>節</span>
        <input
          type="range"
          min={1}
          max={lastRound}
          value={round}
          onChange={(e) => setRound(Number(e.target.value))}
          aria-label="表示する節"
        />
        <output>{round}</output>
      </label>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">順位</th>
              <th scope="col">クラブ</th>
              <th scope="col">試合</th>
              <th scope="col">勝</th>
              <th scope="col">分</th>
              <th scope="col">負</th>
              <th scope="col">得点</th>
              <th scope="col">失点</th>
              <th scope="col">得失点差</th>
              <th scope="col">勝ち点</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const club = clubsById.get(row.clubId);
              return (
                <tr key={row.clubId} data-club-id={row.clubId}>
                  <td className="num">{row.rank}</td>
                  <td>
                    <span className="swatch" style={{ background: club?.color }} aria-hidden />
                    <Link href={`/${category}/clubs/${row.clubId}`}>{club?.name ?? row.clubId}</Link>
                  </td>
                  <td className="num">{row.played}</td>
                  <td className="num">{row.won}</td>
                  <td className="num">{row.drawn}</td>
                  <td className="num">{row.lost}</td>
                  <td className="num">{row.goalsFor}</td>
                  <td className="num">{row.goalsAgainst}</td>
                  <td className="num">{row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}</td>
                  <td className="num strong">{row.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
