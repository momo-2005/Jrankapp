import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MAX_ROUNDS, runFetchSeason, seasonFilePath } from "@/lib/ingest/season";
import type { FetchLike, TsdbEvent } from "@/lib/ingest/thesportsdb";
import type { ClubEntry, SeasonData } from "@/lib/types";

// clubs.json の並び：x（現行シーズンにいない）→ a → b → c（試合に出てこない）
const clubs: ClubEntry[] = [
  { clubId: "x", sourceTeamId: "t-x", name: "x FC", shortName: "x", color: "#111111" },
  { clubId: "a", sourceTeamId: "t-a", category: "j1", name: "a FC", shortName: "a", color: "#222222" },
  { clubId: "b", sourceTeamId: "t-b", category: "j1", name: "b FC", shortName: "b", color: "#333333" },
  { clubId: "c", sourceTeamId: "t-c", category: "j3", name: "c FC", shortName: "c", color: "#444444" },
];

const NOW = new Date("2026-10-23T00:00:00Z");

function ev(id: string, round: number, home: string, away: string, score: [number, number] = [1, 0]): TsdbEvent {
  return {
    idEvent: id,
    intRound: String(round),
    strTimestamp: `2025-03-0${round}T05:00:00`,
    idHomeTeam: `t-${home}`,
    idAwayTeam: `t-${away}`,
    strHomeTeam: `${home} Team`,
    strAwayTeam: `${away} Team`,
    intHomeScore: String(score[0]),
    intAwayScore: String(score[1]),
    strStatus: "FT",
    strPostponed: "no",
  };
}

/** 節ごとの応答を返すモック。要求された URL を記録する */
function mockApi(byRound: (round: number) => TsdbEvent[] | null) {
  const requested: URL[] = [];
  const fetchImpl: FetchLike = async (url) => {
    const u = new URL(url);
    requested.push(u);
    const events = byRound(Number(u.searchParams.get("r")));
    return { ok: true, status: 200, text: async () => JSON.stringify({ events }) };
  };
  return { fetchImpl, requested };
}

let dataDir: string;
let logs: string[];

beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "jrank-ac16-"));
  logs = [];
});
afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

const deps = (fetchImpl: FetchLike) => ({
  dataDir,
  clubs,
  fetchImpl,
  key: "123",
  now: () => NOW,
  sleep: async () => {},
  log: (message: string) => logs.push(message),
});

const exists = (file: string) =>
  readFile(file).then(
    () => true,
    () => false,
  );

describe("AC16 過去シーズンの取り込み", () => {
  it("試合のある節のあとに初めて 0 試合の節が来たら止め、その直前の節を totalRounds にして書き出す", async () => {
    const api = mockApi((r) => (r === 1 ? [ev("e1", 1, "a", "x")] : r === 2 ? [ev("e2", 2, "x", "a", [2, 2])] : null));

    const { exitCode } = await runFetchSeason("2025", ["j2"], deps(api.fetchImpl));

    expect(exitCode).toBe(0);
    expect(api.requested.map((u) => u.searchParams.get("r"))).toEqual(["1", "2", "3"]);
    expect(api.requested.every((u) => u.searchParams.get("s") === "2025" && u.searchParams.get("id") === "4824")).toBe(
      true,
    );

    const data = JSON.parse(await readFile(seasonFilePath(dataDir, "2025", "j2"), "utf8")) as SeasonData;
    expect(data.season).toBe("2025");
    expect(data.category).toBe("j2");
    expect(data.totalRounds).toBe(2);
    expect(data.updatedAt).toBe(NOW.toISOString());
    // 試合に出てくるクラブだけを clubs.json の並び順で。category はそのシーズンのカテゴリ
    expect(data.clubs.map((c) => [c.clubId, c.category])).toEqual([
      ["x", "j2"],
      ["a", "j2"],
    ]);
    expect(data.matches.map((m) => [m.matchId, m.round, m.homeClubId, m.awayClubId, m.status])).toEqual([
      ["e1", 1, "a", "x", "finished"],
      ["e2", 2, "x", "a", "finished"],
    ]);
  });

  it("clubs.json に無いチームがあれば idTeam と strTeam をログに出し、ファイルを書かずに終了コード 1", async () => {
    const api = mockApi((r) => (r === 1 ? [ev("e1", 1, "a", "zz")] : r === 2 ? [ev("e2", 2, "yy", "a")] : null));

    const { exitCode } = await runFetchSeason("2025", ["j2"], deps(api.fetchImpl));

    expect(exitCode).toBe(1);
    const log = logs.join("\n");
    expect(log).toContain("idTeam=t-zz strTeam=zz Team");
    expect(log).toContain("idTeam=t-yy strTeam=yy Team");
    expect(await exists(seasonFilePath(dataDir, "2025", "j2"))).toBe(false);
  });

  it.each([["2019"], ["2026-2027"], [""]])("対象外の season %j では何も取得せず終了コード 1", async (season) => {
    const api = mockApi(() => [ev("e1", 1, "a", "b")]);

    const { exitCode } = await runFetchSeason(season, [], deps(api.fetchImpl));

    expect(exitCode).toBe(1);
    expect(api.requested).toEqual([]);
    expect(await readdir(dataDir)).toEqual([]);
  });

  it("そのシーズンに無いカテゴリ（2020 の J3）では何も取得せず終了コード 1", async () => {
    const api = mockApi(() => [ev("e1", 1, "a", "b")]);

    const { exitCode } = await runFetchSeason("2020", ["j3"], deps(api.fetchImpl));

    expect(exitCode).toBe(1);
    expect(api.requested).toEqual([]);
  });

  it("category を省略したらそのシーズンの全カテゴリを取得する（2020 は J1・J2）", async () => {
    const api = mockApi((r) => (r === 1 ? [ev("e1", 1, "a", "b")] : null));

    const { exitCode } = await runFetchSeason("2020", [], deps(api.fetchImpl));

    expect(exitCode).toBe(0);
    expect([...new Set(api.requested.map((u) => u.searchParams.get("id")))]).toEqual(["4633", "4824"]);
    expect(await exists(seasonFilePath(dataDir, "2020", "j1"))).toBe(true);
    expect(await exists(seasonFilePath(dataDir, "2020", "j2"))).toBe(true);
  });

  it("第 1 節が 0 試合なら失敗にしてファイルを書かない", async () => {
    const api = mockApi(() => null);

    const { exitCode } = await runFetchSeason("2025", ["j1"], deps(api.fetchImpl));

    expect(exitCode).toBe(1);
    expect(await exists(seasonFilePath(dataDir, "2025", "j1"))).toBe(false);
  });

  it(`第 ${MAX_ROUNDS} 節まで取っても止まらなければ失敗にする`, async () => {
    const api = mockApi((r) => [ev(`e${r}`, r, "a", "b")]);

    const { exitCode } = await runFetchSeason("2025", ["j1"], deps(api.fetchImpl));

    expect(exitCode).toBe(1);
    expect(api.requested).toHaveLength(MAX_ROUNDS);
    expect(await exists(seasonFilePath(dataDir, "2025", "j1"))).toBe(false);
  });
});
