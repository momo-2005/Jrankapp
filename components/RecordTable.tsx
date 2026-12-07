import type { LeagueComparison } from "@/lib/leagueAverage";
import { formatAverage, perGame, toneClass, VsLeague } from "./VsLeague";

// 成績の表（spec 4 章 画面 3「成績の表」。AC153）。上位・下位との相性と条件別の成績で共通

export type RecordTableRow = {
  label: string;
  record: { played: number; won: number; drawn: number; lost: number; points: number };
  /** リーグ平均との比較。比較しないときは cmp が null */
  vs: { cmp: LeagueComparison | null; average: number | null };
};

export type RecordTableGroup = {
  /** まとまりの名前（条件別の成績の「間隔」など）。無ければまとまりの行を出さない */
  name?: string;
  rows: readonly RecordTableRow[];
};

type Props = {
  caption: string;
  /** 1 列目の列見出し（「相手」「条件」） */
  headLabel: string;
  groups: readonly RecordTableGroup[];
};

const percent = (n: number, total: number) => `${(n / total) * 100}%`;

export function RecordTable({ caption, headLabel, groups }: Props) {
  return (
    <table className="record-table">
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">{headLabel}</th>
          <th scope="col" className="num">試合</th>
          <th scope="col">勝分負</th>
          <th scope="col" className="num">1試合平均</th>
        </tr>
      </thead>
      {groups.map((group, i) => (
        <tbody key={group.name ?? i}>
          {group.name ? (
            <tr className="record-group">
              <th scope="rowgroup" colSpan={4}>
                {group.name}
              </th>
            </tr>
          ) : null}
          {group.rows.map(({ label, record, vs }) => {
            const average = perGame(record);
            return (
              <tr key={label}>
                <th scope="row">{label}</th>
                {average === null ? (
                  <td colSpan={3} className="record-none">
                    試合なし
                  </td>
                ) : (
                  <>
                    <td className="num">{record.played}</td>
                    <td className="record-wdl">
                      <span className="wdl-bar" aria-hidden="true">
                        <span className="wdl-win" style={{ width: percent(record.won, record.played) }} />
                        <span className="wdl-draw" style={{ width: percent(record.drawn, record.played) }} />
                        <span className="wdl-loss" style={{ width: percent(record.lost, record.played) }} />
                      </span>
                      <span className="wdl-text">
                        {record.won}勝{record.drawn}分{record.lost}敗
                      </span>
                    </td>
                    <td className="num record-average">
                      <span className={["record-average-value", toneClass(vs.cmp)].filter(Boolean).join(" ")}>
                        {formatAverage(average, 2)}
                      </span>
                      <VsLeague cmp={vs.cmp} average={vs.average} digits={2} as="span">
                        {vs.average !== null ? `平均 ${formatAverage(vs.average, 2)}` : null}
                      </VsLeague>
                    </td>
                  </>
                )}
              </tr>
            );
          })}
        </tbody>
      ))}
    </table>
  );
}
