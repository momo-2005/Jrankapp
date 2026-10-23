"use client";

import { useId, useMemo, useState } from "react";
import { RESULT_LABELS } from "@/lib/clubDetail";
import { CATEGORY_LABELS } from "@/lib/config";
import { headToHead, type HistoryMatch } from "@/lib/headToHead";
import { seasonLabel } from "@/lib/seasons";
import { computeStandings, lastPlayedRound } from "@/lib/standings";
import type { Club, SeasonData } from "@/lib/types";

type Props = {
  data: SeasonData;
  club: Club;
  /** そのクラブの全シーズン・全カテゴリの試合 */
  history: readonly HistoryMatch[];
  /** 相手の初期値（次の試合の相手）。無ければ候補の先頭 */
  initialOpponentId: string | null;
};

const resultOf = (m: HistoryMatch) =>
  m.goalsFor > m.goalsAgainst ? RESULT_LABELS.win : m.goalsFor === m.goalsAgainst ? RESULT_LABELS.draw : RESULT_LABELS.loss;

/** 対戦成績（spec 4 章 画面 3「対戦成績」） */
export function HeadToHead({ data, club, history, initialOpponentId }: Props) {
  // 候補：このシーズン・カテゴリの自クラブ以外を、消化済みの最大節の終了時点の順位順に
  const opponents = useMemo(() => {
    const clubsById = new Map(data.clubs.map((c) => [c.clubId, c]));
    return computeStandings(data, lastPlayedRound(data))
      .filter((row) => row.clubId !== club.clubId)
      .flatMap((row) => clubsById.get(row.clubId) ?? []);
  }, [data, club.clubId]);
  const [opponentId, setOpponentId] = useState(
    () => opponents.find((c) => c.clubId === initialOpponentId)?.clubId ?? opponents[0]?.clubId ?? null,
  );
  const result = useMemo(
    () => (opponentId === null ? null : headToHead(history, opponentId)),
    [history, opponentId],
  );
  const selectId = useId();

  if (opponentId === null || result === null) return null;

  return (
    <section className="head-to-head" aria-labelledby="head-to-head-heading">
      <h2 id="head-to-head-heading">対戦成績</h2>
      <p className="head-to-head-pick">
        <label htmlFor={selectId}>相手</label>
        <select id={selectId} value={opponentId} onChange={(e) => setOpponentId(e.target.value)}>
          {opponents.map((c) => (
            <option key={c.clubId} value={c.clubId}>
              {c.name}
            </option>
          ))}
        </select>
      </p>
      {result.played === 0 ? (
        <p className="head-to-head-empty">対戦記録がありません</p>
      ) : (
        <>
          <p className="head-to-head-total">
            通算 {result.played}試合 {result.won}勝{result.drawn}分{result.lost}敗 {result.goalsFor}得点{" "}
            {result.goalsAgainst}失点
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">シーズン</th>
                  <th scope="col">カテゴリ</th>
                  <th scope="col" className="num">節</th>
                  <th scope="col">H/A</th>
                  <th scope="col" className="num">スコア</th>
                  <th scope="col">結果</th>
                </tr>
              </thead>
              <tbody>
                {result.matches.map((m) => (
                  <tr key={`${m.season}:${m.matchId}`} data-match-id={m.matchId}>
                    <td>{seasonLabel(m.season)}</td>
                    <td>{CATEGORY_LABELS[m.category]}</td>
                    <td className="num">{m.round}</td>
                    <td>{m.isHome ? "H" : "A"}</td>
                    <td className="num">
                      {m.goalsFor}–{m.goalsAgainst}
                    </td>
                    <td>{resultOf(m)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
