import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ClubEntry, CupData, CupMatch } from "@/lib/types";

// AC110 大会ページ（spec 4 章 画面 6）

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
  redirect: vi.fn(),
  usePathname: () => "/cups/emperors",
}));

const match = (
  id: string,
  round: number,
  kickoff: string,
  home: string,
  away: string,
  status: "FT" | "AET" | "PEN" | "NS",
  score: [number, number] | null,
): CupMatch => ({
  matchId: id,
  round,
  kickoff,
  homeTeamId: home,
  awayTeamId: away,
  status: status === "NS" ? "scheduled" : "finished",
  homeScore: score ? score[0] : null,
  awayScore: score ? score[1] : null,
  decidedBy: status === "NS" ? null : status === "AET" ? "extraTime" : status === "PEN" ? "penalties" : "regular",
});

const EMPERORS_2026: CupData = {
  cup: "emperors",
  season: "2026",
  updatedAt: "2026-11-20T00:00:00.000Z",
  teams: [
    { teamId: "137708", name: "Kashiwa Reysol", clubId: "kashiwa" },
    { teamId: "137716", name: "Urawa Red Diamonds", clubId: "urawa" },
    { teamId: "999001", name: "Kyoto Sangyo University" },
  ],
  matches: [
    // 並びを崩して渡す（ラウンドの並び・キックオフの順は画面で決める）
    match("S1", 150, "2026-11-16T05:00:00Z", "137708", "137716", "AET", [2, 1]),
    match("R32b", 32, "2026-09-23T10:00:00Z", "137716", "999001", "PEN", [1, 1]),
    match("R32a", 32, "2026-09-23T05:00:00Z", "999001", "137708", "FT", [0, 3]),
    match("R1", 1, "2026-08-19T10:00:00Z", "137708", "999001", "NS", null),
  ],
};

const ACLE_2024: CupData = {
  cup: "acle",
  season: "2024-2025",
  updatedAt: "2025-05-04T00:00:00.000Z",
  teams: [],
  matches: [],
};

const ACLE_2026: CupData = { ...ACLE_2024, season: "2026-2027", updatedAt: "2026-11-20T00:00:00.000Z" };

const CLUBS: ClubEntry[] = [
  { clubId: "kashiwa", sourceTeamId: "137708", category: "j1", name: "柏レイソル", shortName: "柏", color: "#E3B500" },
  { clubId: "urawa", sourceTeamId: "137716", category: "j1", name: "浦和レッズ", shortName: "浦和", color: "#E6002D" },
];

vi.mock("@/lib/cupData", () => ({
  getCupData: (cup: string, season: string) =>
    (
      {
        "emperors:2026": EMPERORS_2026,
        "acle:2024-2025": ACLE_2024,
        "acle:2026-2027": ACLE_2026,
      } as Record<string, CupData | undefined>
    )[`${cup}:${season}`],
  getClubEntries: () => CLUBS,
}));

const current = await import("@/app/cups/[cupId]/page");
const past = await import("@/app/cups/[cupId]/seasons/[season]/page");
const { default: nextConfig } = await import("@/next.config");

const params = <T extends object>(p: T) => ({ params: Promise.resolve(p) }) as never;

/** 表示中のラウンドの名前（ラウンドの切り替えの真ん中） */
const shownRound = () => screen.getByRole("heading", { level: 2 }).textContent;
/** 左の矢印（前のラウンド）を押して、そのラウンドまで戻る */
const goBackTo = (label: string) => {
  while (shownRound() !== label) fireEvent.click(screen.getByRole("button", { name: /^前のラウンド / }));
};
const matchRow = (id: string) => document.querySelector<HTMLElement>(`li[data-match-id="${id}"]`)!;

describe("AC110 大会ページ", () => {
  it("/cups/emperors の見出し・大会のタブ・シーズン選択", async () => {
    render(await current.default(params({ cupId: "emperors" })));

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("天皇杯 2026");
    const tabs = within(screen.getByRole("navigation", { name: "大会" })).getAllByRole("link");
    expect(tabs.map((t) => t.textContent)).toEqual(["天皇杯", "ルヴァンカップ", "ACLE", "ACL2"]);
    expect(tabs[0]).toHaveAttribute("aria-current", "page");
    expect(tabs.slice(1).every((t) => !t.hasAttribute("aria-current"))).toBe(true);

    const options = within(screen.getByRole("combobox", { name: "シーズン" })).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["2026（今季）", "2025"]);
  });

  it("切り替えるラウンドは「1回戦」「3回戦」「準決勝」の順で、各ラウンドの試合はキックオフの早い順", async () => {
    render(await current.default(params({ cupId: "emperors" })));

    // 準決勝から左の矢印で戻ると 3回戦 → 1回戦
    const seen = [shownRound()];
    while (screen.queryByRole("button", { name: /^前のラウンド / })) {
      fireEvent.click(screen.getByRole("button", { name: /^前のラウンド / }));
      seen.push(shownRound());
    }
    expect(seen.reverse()).toEqual(["1回戦", "3回戦", "準決勝"]);

    goBackTo("1回戦");
    fireEvent.click(screen.getByRole("button", { name: "次のラウンド 3回戦" }));
    expect([...document.querySelectorAll<HTMLElement>("li[data-match-id]")].map((li) => li.dataset.matchId)).toEqual([
      "R32a",
      "R32b",
    ]);
  });

  it("AET の 2–1 は「2–1」と「延長」、PEN の 1–1 は「1–1」と「PK」の札が付く", async () => {
    render(await current.default(params({ cupId: "emperors" })));

    // 初めは準決勝（最後に終わった試合のラウンド）
    const aet = matchRow("S1").querySelector(".round-score")!;
    expect(aet).toHaveTextContent("2–1");
    expect(aet.querySelector(".cup-score-tag")).toHaveTextContent("延長");

    goBackTo("3回戦");
    const pen = matchRow("R32b").querySelector(".round-score")!;
    expect(pen).toHaveTextContent("1–1");
    expect(pen.querySelector(".cup-score-tag")).toHaveTextContent("PK");

    // 90 分で決まった試合・未実施の試合には札が無い
    expect(matchRow("R32a").querySelector(".cup-score-tag")).toBeNull();
    goBackTo("1回戦");
    expect(matchRow("R1").querySelector(".round-score")).toHaveTextContent("vs");
  });

  it("柏は「柏レイソル」で /j1/clubs/kashiwa へのリンクと縦棒、京都産業大学はリンクも縦棒も無い", async () => {
    render(await current.default(params({ cupId: "emperors" })));
    goBackTo("1回戦");

    const row = within(matchRow("R1"));
    expect(row.getByRole("link", { name: "柏レイソル" })).toHaveAttribute("href", "/j1/clubs/kashiwa");
    expect(matchRow("R1").querySelector(".match-home .club-bar")).not.toBeNull();

    expect(row.getByText("Kyoto Sangyo University").closest("a")).toBeNull();
    expect(matchRow("R1").querySelector(".match-away .club-bar")).toBeNull();
  });

  it("<title> は「天皇杯 2026｜TableTrace」", async () => {
    const meta = await current.generateMetadata(params({ cupId: "emperors" }));
    expect(meta.title).toBe("天皇杯 2026｜TableTrace");
  });

  it("/cups/acle/seasons/2024-2025 の見出しは「ACLE 2024–25」、試合が無ければ「まだ試合がありません」", async () => {
    render(await past.default(params({ cupId: "acle", season: "2024-2025" })));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("ACLE 2024–25");
    expect(screen.getByText("まだ試合がありません")).toBeInTheDocument();
  });

  it("/cups/acle で「天皇杯」のタブを押すと /cups/emperors へ移る", async () => {
    render(await current.default(params({ cupId: "acle" })));
    const tabs = within(screen.getByRole("navigation", { name: "大会" }));
    expect(tabs.getByRole("link", { name: "天皇杯" })).toHaveAttribute("href", "/cups/emperors");
  });

  it("/cups/emperors/seasons/2026（現行シーズン）は /cups/emperors へリダイレクトする", async () => {
    const redirects = await nextConfig.redirects!();
    expect(redirects).toContainEqual({
      source: "/cups/emperors/seasons/2026",
      destination: "/cups/emperors",
      permanent: false,
    });
  });

  it("/cups/foo・/cups/emperors/seasons/2024 は 404", async () => {
    await expect(current.default(params({ cupId: "foo" }))).rejects.toThrow("NOT_FOUND");
    await expect(past.default(params({ cupId: "emperors", season: "2024" }))).rejects.toThrow("NOT_FOUND");
    // HTTP でも 404 になるよう、生成した URL 以外は描かない
    expect(current.dynamicParams).toBe(false);
    expect(past.dynamicParams).toBe(false);
    expect(current.generateStaticParams()).toEqual([
      { cupId: "emperors" },
      { cupId: "levain" },
      { cupId: "acle" },
      { cupId: "acl2" },
    ]);
    expect(past.generateStaticParams()).toEqual([{ cupId: "acle", season: "2024-2025" }]);
  });
});
