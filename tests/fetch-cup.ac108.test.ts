import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CUP_ROUND_CANDIDATES } from "@/lib/cups";
import { runFetchCup } from "@/lib/ingest/cupSeason";
import type { FetchLike, TsdbEvent } from "@/lib/ingest/thesportsdb";
import type { ClubEntry, CupData } from "@/lib/types";

// AC108 過去のカップ戦の取り込み（spec 5.12）

const clubs: ClubEntry[] = [
  { clubId: "kawasaki", sourceTeamId: "137709", category: "j1", name: "川崎フロンターレ", shortName: "川崎F", color: "#1E9BD7" },
];

function ev(
  id: string,
  round: number,
  home: string,
  away: string,
  homeName: string,
  awayName: string,
  timestamp: string,
): TsdbEvent {
  return {
    idEvent: id,
    intRound: String(round),
    strTimestamp: timestamp,
    idHomeTeam: home,
    idAwayTeam: away,
    strHomeTeam: homeName,
    strAwayTeam: awayName,
    intHomeScore: "2",
    intAwayScore: "3",
    strStatus: "FT",
    strPostponed: "no",
  };
}

function mockApi(byRound: Record<number, TsdbEvent[]>) {
  const requested: { id: string; r: number; s: string }[] = [];
  const fetchImpl: FetchLike = async (url) => {
    const p = new URL(url).searchParams;
    const r = Number(p.get("r"));
    requested.push({ id: p.get("id") ?? "", r, s: p.get("s") ?? "" });
    return { ok: true, status: 200, text: async () => JSON.stringify({ events: byRound[r] ?? null }) };
  };
  return { fetchImpl, requested };
}

let dataDir: string;
beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "cup-ac108-"));
});
afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

const NOW = new Date("2026-11-23T00:00:00Z");
const deps = (fetchImpl: FetchLike) => ({
  dataDir,
  clubs,
  fetchImpl,
  key: "123",
  now: () => NOW,
  sleep: async () => {},
});
const exists = (file: string) => stat(file).then(() => true, () => false);

describe("AC108 過去のカップ戦の取り込み", () => {
  it("acle 2024-2025 は C の 20 個を id=4719・s=2024-2025 で取得し、data/cups/seasons/2024-2025/acle.json に書き出す", async () => {
    const { fetchImpl, requested } = mockApi({
      150: [ev("S1", 150, "135000", "137709", "Al Nassr FC", "Kawasaki Frontale", "2025-04-30T10:00:00")],
      200: [ev("F1", 200, "136000", "137709", "Al-Ahli Saudi FC", "Kawasaki Frontale", "2025-05-03T10:00:00")],
    });

    const { exitCode } = await runFetchCup("acle", "2024-2025", deps(fetchImpl));

    expect(exitCode).toBe(0);
    expect(requested.map((q) => q.r)).toEqual([...CUP_ROUND_CANDIDATES]);
    expect(requested.every((q) => q.id === "4719" && q.s === "2024-2025")).toBe(true);

    const file = path.join(dataDir, "cups", "seasons", "2024-2025", "acle.json");
    const data = JSON.parse(await readFile(file, "utf8")) as CupData;
    expect(data).toMatchObject({ cup: "acle", season: "2024-2025", updatedAt: NOW.toISOString() });
    expect(data.matches.map((m) => [m.matchId, m.round])).toEqual([
      ["S1", 150],
      ["F1", 200],
    ]);
    expect(data.teams).toEqual([
      { teamId: "135000", name: "Al Nassr FC" },
      { teamId: "136000", name: "Al-Ahli Saudi FC" },
      { teamId: "137709", name: "Kawasaki Frontale", clubId: "kawasaki" },
    ]);
  });

  it.each([
    ["emperors", "2024"],
    ["acle", "2026-2027"],
    ["foo", "2025"],
  ])("%s %s は何も取得せず終了コード 1", async (cup, season) => {
    const { fetchImpl, requested } = mockApi({});
    const { exitCode } = await runFetchCup(cup, season, deps(fetchImpl));
    expect(exitCode).toBe(1);
    expect(requested).toEqual([]);
  });

  it("全ラウンドが 0 試合なら、ファイルを書かず終了コード 1", async () => {
    const { fetchImpl, requested } = mockApi({});
    const { exitCode } = await runFetchCup("levain", "2025", deps(fetchImpl));
    expect(exitCode).toBe(1);
    expect(requested).toHaveLength(20);
    expect(await exists(path.join(dataDir, "cups", "seasons", "2025", "levain.json"))).toBe(false);
  });

  it("npm run fetch-cup でスクリプトを呼べる", () => {
    const pkg = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8"));
    expect(pkg.scripts["fetch-cup"]).toBe("tsx scripts/fetch-cup.ts");
  });
});
