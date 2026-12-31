import Link from "next/link";
import { formatKickoff } from "@/lib/clubDetail";
import { CUP_RESULT_LABELS, type ClubCupRow } from "@/lib/cupView";

/**
 * 画面 3「カップ戦」（spec 4 章 画面 3。対戦成績の下・過去の順位表の上）。
 * 対象の試合が 0 件なら欄ごと出さない。リーグの集計には入れない
 */
export function ClubCupMatches({ rows }: { rows: readonly ClubCupRow[] }) {
  if (rows.length === 0) return null;
  return (
    <section className="club-cups" aria-labelledby="club-cups-heading" data-tab-group="matches">
      <h2 id="club-cups-heading">カップ戦</h2>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">日時</th>
              <th scope="col">大会</th>
              <th scope="col">ラウンド</th>
              <th scope="col">H/A</th>
              <th scope="col">対戦相手</th>
              <th scope="col" className="num">スコア</th>
              <th scope="col">結果</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={`${row.cup}:${row.matchId}`} data-match-id={row.matchId} className={row.result === "none" ? "row-pending" : undefined}>
                <td>{formatKickoff(row.kickoff)}</td>
                <td>
                  <Link href={row.cupHref}>{row.cupLabel}</Link>
                </td>
                <td>{row.roundLabel}</td>
                <td>
                  <span className={row.isHome ? "ha-tag ha-home" : "ha-tag ha-away"}>{row.isHome ? "H" : "A"}</span>
                </td>
                <td>{row.opponent.href ? <Link href={row.opponent.href}>{row.opponent.name}</Link> : row.opponent.name}</td>
                <td className="num cup-score">
                  {row.scoreText}
                  {row.tag ? <span className="cup-score-tag">{row.tag}</span> : null}
                </td>
                <td className={`result-${row.result}`}>{CUP_RESULT_LABELS[row.result]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
