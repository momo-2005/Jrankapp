// CSV の書き出し（spec 5.5）。ブラウザ内で作ってダウンロードさせる
import { clubMatchRows, RESULT_LABELS } from "./clubDetail";
import { standingAt, type CompareSeries } from "./compare";
import { CATEGORY_LABELS } from "./config";
import { seasonLabel } from "./seasons";
import { rankChangeLabel, type StandingsTableKind } from "./standings";
import type { SeasonData, StandingRow } from "./types";

type Cell = string | number | null;

/** Excel で文字化けさせないための BOM */
const BOM = "﻿";

const quote = (cell: Cell) => {
  // 画面で「—」の値は空にする
  const text = cell === null ? "" : String(cell);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** 1 行目が見出し。CRLF 区切り・UTF-8 の BOM つき */
export function toCsv(rows: readonly (readonly Cell[])[]): string {
  return BOM + rows.map((row) => row.map(quote).join(",")).join("\r\n") + "\r\n";
}

const kickoffFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** 日本時間の `2025-02-15 14:00`。ロケールの区切り文字に頼らず、部品から組み立てる */
export function formatCsvDateTime(iso: string): string {
  const part = Object.fromEntries(kickoffFormat.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${part.year}-${part.month}-${part.day} ${part.hour}:${part.minute}`;
}

const nameOf = (data: SeasonData) => {
  const names = new Map(data.clubs.map((c) => [c.clubId, c.name]));
  return (clubId: string) => names.get(clubId) ?? clubId;
};

/** 順位表 CSV（画面 1）：第 round 節終了時点の全クラブ。progress は画面 2 で選んでいる種類の表 */
export function standingsCsv(
  data: SeasonData,
  progress: StandingRow[][],
  round: number,
  table: StandingsTableKind = "all",
) {
  const name = nameOf(data);
  const previous = new Map((progress[round - 2] ?? []).map((r) => [r.clubId, r.rank]));
  const rows = (progress[round - 1] ?? []).map((r) => [
    r.rank,
    rankChangeLabel(previous.get(r.clubId), r.rank),
    name(r.clubId),
    r.points,
    r.played,
    r.won,
    r.drawn,
    r.lost,
    r.goalsFor,
    r.goalsAgainst,
    r.goalDiff,
  ]);
  return {
    filename: `tabletrace_${data.season}_${data.category}_${table === "all" ? "" : `${table}_`}r${round}.csv`,
    text: toCsv([["順位", "前節比", "クラブ", "勝ち点", "試合数", "勝", "分", "負", "得点", "失点", "得失点差"], ...rows]),
  };
}

/** 推移 CSV（画面 1）：選択中のクラブ × 第 1 節〜消化済みの最大節。同じ節の中は順位順 */
export function progressCsv(data: SeasonData, progress: StandingRow[][], selected: ReadonlySet<string>) {
  const name = nameOf(data);
  const rows = progress.flatMap((standings, i) =>
    standings.filter((r) => selected.has(r.clubId)).map((r) => [i + 1, name(r.clubId), r.points, r.rank]),
  );
  return {
    filename: `tabletrace_${data.season}_${data.category}_progress.csv`,
    text: toCsv([["節", "クラブ", "勝ち点", "順位"], ...rows]),
  };
}

/** 試合一覧 CSV（画面 3）：節ごとの一覧と同じ行・同じ値 */
export function matchesCsv(data: SeasonData, clubId: string) {
  const rows = clubMatchRows(data, clubId).map((row) => [
    row.match.round,
    formatCsvDateTime(row.match.kickoff),
    row.isHome ? "H" : "A",
    row.opponent?.name ?? null,
    row.goalsFor,
    row.goalsAgainst,
    RESULT_LABELS[row.result],
    row.points,
    row.rank,
  ]);
  return {
    filename: `tabletrace_${data.season}_${data.category}_${clubId}.csv`,
    text: toCsv([
      ["節", "日時", "H/A", "対戦相手", "得点", "失点", "結果", "累積勝ち点", "節終了時の順位"],
      ...rows,
    ]),
  };
}

/** 比較 CSV（画面 4）：項目 × 第 1 節〜その項目の消化済みの最大節 */
export function compareCsv(series: readonly CompareSeries[]) {
  const rows = series.flatMap((s) =>
    s.progress.map((_, i) => {
      const standing = standingAt(s, i + 1);
      return [
        i + 1,
        seasonLabel(s.item.season),
        CATEGORY_LABELS[s.item.category],
        s.club.name,
        standing?.points ?? null,
        standing?.rank ?? null,
      ];
    }),
  );
  return { filename: "tabletrace_compare.csv", text: toCsv([["節", "シーズン", "カテゴリ", "クラブ", "勝ち点", "順位"], ...rows]) };
}

/** ブラウザで CSV をダウンロードさせる */
export function downloadCsv({ filename, text }: { filename: string; text: string }) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  // click 直後に破棄すると、一部のブラウザでダウンロードが始まる前に URL が消える
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
