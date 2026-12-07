import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { ClubActions } from "@/components/ClubActions";
import { assignDashes, type CompareSeries } from "@/lib/compare";
import { compareCsv, matchesCsv, progressCsv, standingsCsv, toCsv } from "@/lib/csv";
import { computeProgress, computeStandings } from "@/lib/standings";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const BOM = "﻿";
/** BOM を外して行・列に分ける（テストのデータは , " を含まない） */
const parse = (text: string) =>
  text
    .replace(BOM, "")
    .split("\r\n")
    .filter((line) => line !== "")
    .map((line) => line.split(","));

const data: SeasonData = seasonFor("j2");

/** Blob の中身のバイト列（Blob.text() は先頭の BOM を取り除いてしまうので、バイトで比べる） */
const bytes = async (blob: Blob) => [...new Uint8Array(await blob.arrayBuffer())];
const encoded = (text: string) => [...new TextEncoder().encode(text)];
const progress = computeProgress(data);

// AC22：CSV
describe("AC22 CSV", () => {
  it("先頭が BOM、改行が CRLF で、, や \" や改行を含む値は \" で囲み \" を \"\" にする", () => {
    const text = toCsv([
      ["a", "b"],
      ['FC "X", Y', "1\n2"],
      [null, 3],
    ]);
    expect(text.startsWith(BOM)).toBe(true);
    expect(text).toBe(`${BOM}a,b\r\n"FC ""X"", Y","1\n2"\r\n,3\r\n`);
  });

  it("順位表 CSV は 5.5 の列・順位順で、computeStandings(データ, N) と同じ値。ファイル名は tabletrace_{season}_{category}_r{N}.csv", () => {
    const { filename, text } = standingsCsv(data, progress, 2);
    expect(filename).toBe("tabletrace_2026-2027_j2_r2.csv");

    const [header, ...rows] = parse(text);
    expect(header).toEqual(["順位", "前節比", "クラブ", "勝ち点", "試合数", "勝", "分", "負", "得点", "失点", "得失点差"]);
    const previous = new Map(computeStandings(data, 1).map((r) => [r.clubId, r.rank]));
    const expected = computeStandings(data, 2).map((r) => {
      const before = previous.get(r.clubId)!;
      const change = before === r.rank ? "–" : before > r.rank ? `↑${before - r.rank}` : `↓${r.rank - before}`;
      const name = data.clubs.find((c) => c.clubId === r.clubId)!.name;
      return [r.rank, change, name, r.points, r.played, r.won, r.drawn, r.lost, r.goalsFor, r.goalsAgainst, r.goalDiff].map(
        String,
      );
    });
    expect(rows).toEqual(expected);
  });

  it("推移 CSV は選択中のクラブだけを、節の順・同じ節の中は順位順で出す", () => {
    const selected = new Set(["j2aa", "j2cc"]);
    const { filename, text } = progressCsv(data, progress, selected);
    expect(filename).toBe("tabletrace_2026-2027_j2_progress.csv");

    const [header, ...rows] = parse(text);
    expect(header).toEqual(["節", "クラブ", "勝ち点", "順位"]);
    const expected = progress.flatMap((standings, i) =>
      standings
        .filter((r) => selected.has(r.clubId))
        .map((r) => [String(i + 1), data.clubs.find((c) => c.clubId === r.clubId)!.name, String(r.points), String(r.rank)]),
    );
    expect(rows).toEqual(expected);
    expect(rows.every((r) => r[1] === "J2AA クラブ" || r[1] === "J2CC クラブ")).toBe(true);
  });

  it("試合一覧 CSV は画面 3 と同じ行。日時は日本時間、得点・失点は別の列、未実施の得点・失点などは空", () => {
    const { filename, text } = matchesCsv(data, "j2aa");
    expect(filename).toBe("tabletrace_2026-2027_j2_j2aa.csv");

    const [header, ...rows] = parse(text);
    expect(header).toEqual(["節", "日時", "H/A", "対戦相手", "得点", "失点", "結果", "累積勝ち点", "節終了時の順位"]);
    // 第1節 aa 2-0 bb（2026-08-07T10:00Z ＝ 日本時間 19:00）
    expect(rows[0]).toEqual(["1", "2026-08-07 19:00", "H", "J2BB クラブ", "2", "0", "勝", "3", "1"]);
    // 第4節 aa - bb は未実施
    expect(rows.at(-1)).toEqual(["4", "2026-08-28 19:00", "H", "J2BB クラブ", "", "", "未実施", "", ""]);
  });

  it("比較 CSV は 項目 × 第 1 節〜その項目の消化済みの最大節、シーズン・カテゴリは画面の表記", () => {
    const past: SeasonData = { ...seasonFor("j1"), season: "2025" };
    const make = (d: SeasonData, clubId: string, i: number): CompareSeries => ({
      id: `s${i}`,
      item: { season: d.season, category: d.category, clubId },
      club: d.clubs.find((c) => c.clubId === clubId)!,
      progress: computeProgress(d),
      clubCount: d.clubs.length,
      dash: assignDashes([])[0] ?? "",
    });
    const { filename, text } = compareCsv([make(data, "j2aa", 0), make(past, "j1bb", 1)]);
    expect(filename).toBe("tabletrace_compare.csv");

    const [header, ...rows] = parse(text);
    expect(header).toEqual(["節", "シーズン", "カテゴリ", "クラブ", "勝ち点", "順位"]);
    expect(rows).toHaveLength(6);
    const aa3 = computeStandings(data, 3).find((r) => r.clubId === "j2aa")!;
    expect(rows[2]).toEqual(["3", "2026–27", "J2", "J2AA クラブ", String(aa3.points), String(aa3.rank)]);
    expect(rows[3].slice(0, 4)).toEqual(["1", "2025", "J1", "J1BB クラブ"]);
  });
});

describe("AC22 ダウンロードのボタン", () => {
  let blobs: Blob[];
  let downloads: string[];

  beforeEach(() => {
    blobs = [];
    downloads = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return "blob:test";
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      downloads.push(this.download);
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("画面 1 の「順位表 CSV」はスライダーの節、「推移 CSV」は選択中のクラブで書き出す", async () => {
    // 順位表 CSV は順位表のページ、推移 CSV は推移グラフのページにある（AC135）
    render(<CategoryView data={data} section="standings" />);
    fireEvent.click(screen.getByRole("button", { name: "順位表 CSV" }));
    expect(downloads).toEqual(["tabletrace_2026-2027_j2_r3.csv"]);
    expect(await bytes(blobs[0])).toEqual(encoded(standingsCsv(data, progress, 3).text));
    expect((await bytes(blobs[0])).slice(0, 3)).toEqual([0xef, 0xbb, 0xbf]);
    cleanup();

    render(<CategoryView data={data} />);
    fireEvent.click(screen.getByRole("checkbox", { name: /J2AA/ }));
    fireEvent.click(screen.getByRole("button", { name: "推移 CSV" }));
    expect(downloads[1]).toBe("tabletrace_2026-2027_j2_progress.csv");
    expect(await bytes(blobs[1])).toEqual(encoded(progressCsv(data, progress, new Set(["j2bb", "j2cc", "j2dd"])).text));
  });

  it("選択が 0 クラブなら「推移 CSV」は押せない", () => {
    render(<CategoryView data={data} />);
    fireEvent.click(screen.getByRole("button", { name: "全解除" }));
    expect(screen.getByRole("button", { name: "推移 CSV" })).toBeDisabled();
  });

  it("画面 3 の「試合一覧 CSV」", async () => {
    render(<ClubActions data={data} clubId="j2aa" />);
    fireEvent.click(screen.getByRole("button", { name: "試合一覧 CSV" }));
    expect(downloads).toEqual(["tabletrace_2026-2027_j2_j2aa.csv"]);
    expect(await bytes(blobs[0])).toEqual(encoded(matchesCsv(data, "j2aa").text));
  });
});
