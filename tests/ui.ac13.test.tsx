import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { clubMatchRows, clubSummary } from "@/lib/clubDetail";
import type { SeasonData } from "@/lib/types";
import { seasonFor } from "./uiFixture";

const summaryValue = (term: string) => {
  const summary = screen.getByRole("region", { name: "現在の成績" });
  const dt = within(summary).getByText(term, { selector: "dt" });
  return dt.nextElementSibling as HTMLElement;
};

// AC13：要約に 順位（前節比）・勝ち点・試合数・勝分負・得失点差・直近 5 試合・次の試合 が出る。
//       一覧の見出しが「累積勝ち点」「節終了時の順位」、H/A は H / A、未実施の行は薄い表示
describe("AC13 クラブ詳細の要約", () => {
  const data = seasonFor("j1");
  const club = (id: string) => data.clubs.find((c) => c.clubId === id)!;

  it("CC の要約（手計算：第 3 節終了時 3 位・2 点・3 試合 0勝2分1敗・得失点差 −2、第 2 節は 4 位）", () => {
    render(<ClubDetail data={data} club={club("j1cc")} />);
    expect(summaryValue("現在の順位")).toHaveTextContent("3位↑1");
    expect(screen.getByRole("img", { name: "前節比 1つ上昇" })).toBeInTheDocument();
    expect(summaryValue("勝ち点")).toHaveTextContent("2");
    expect(summaryValue("試合")).toHaveTextContent("3");
    expect(summaryValue("成績")).toHaveTextContent("0勝2分1敗");
    expect(summaryValue("得失点差")).toHaveTextContent("-2");
    // 1-1 分・1-3 負・0-0 分（古い順）
    expect(within(summaryValue("直近5試合")).getAllByText(/^[勝分負]$/).map((el) => el.textContent)).toEqual([
      "分",
      "負",
      "分",
    ]);
    // CC には未実施の試合が無い
    expect(summaryValue("次の試合")).toHaveTextContent("—");
  });

  it("次の試合は updatedAt 以降の finished 以外の最も早い試合（AA は第 4 節の BB 戦、ホーム）", () => {
    const later: SeasonData = {
      ...data,
      updatedAt: "2026-08-20T00:00:00.000Z",
    };
    render(<ClubDetail data={later} club={club("j1aa")} />);
    const next = summaryValue("次の試合");
    expect(next).toHaveTextContent("第4節");
    expect(next).toHaveTextContent(" H ");
    expect(within(next).getByRole("link", { name: "J1BB クラブ" })).toHaveAttribute("href", "/j1/clubs/j1bb");
  });

  it("updatedAt より前の延期試合は次の試合にしない（BB の第 3 節延期は 8/21、第 4 節は 8/28）", () => {
    const rows = clubMatchRows({ ...data, updatedAt: "2026-08-25T00:00:00.000Z" }, "j1bb");
    const summary = clubSummary({ ...data, updatedAt: "2026-08-25T00:00:00.000Z" }, "j1bb", rows);
    expect(summary.next?.match.round).toBe(4);
    const earlier = clubSummary({ ...data, updatedAt: "2026-08-01T00:00:00.000Z" }, "j1bb", rows);
    expect(earlier.next?.match.round).toBe(3);
  });

  it("直近 5 試合は finished の試合の最後の 5 つ（古い順）", () => {
    const rows = clubMatchRows(data, "j1aa");
    const fake = [...rows, ...rows, ...rows].map((row, i) => ({
      ...row,
      match: { ...row.match, kickoff: `2026-09-${String(i + 1).padStart(2, "0")}T10:00:00Z` },
    }));
    // AA は 勝・勝・分・未実施 の繰り返し → finished だけで 勝勝分 勝勝分 勝勝分 → 最後の 5 つは 勝分勝勝分
    expect(clubSummary(data, "j1aa", fake).recent).toEqual(["win", "draw", "win", "win", "draw"]);
  });

  it("一覧の見出し・H/A 表記・未実施の行の薄い表示", () => {
    render(<ClubDetail data={data} club={club("j1aa")} />);
    // 未実施の行は「未実施の試合を表示」を押したあとに出る（AC69）
    fireEvent.click(screen.getByRole("button", { name: /^未実施の試合を表示/ }));
    const table = within(screen.getByRole("region", { name: "節ごとの結果" })).getByRole("table");
    const headers = within(table).getAllByRole("columnheader").map((th) => th.textContent);
    expect(headers).toEqual(["節", "日時", "H/A", "対戦相手", "スコア", "結果", "累積勝ち点", "節終了時の順位"]);

    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((tr) => tr.querySelectorAll("td")[2].textContent)).toEqual(["H", "A", "H", "H"]);
    expect(rows.map((tr) => tr.classList.contains("row-pending"))).toEqual([false, false, false, true]);
  });
});
