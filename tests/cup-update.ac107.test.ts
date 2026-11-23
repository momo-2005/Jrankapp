import { mkdtemp, readFile, rm, writeFile, mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { CUP_ROUND_CANDIDATES } from "@/lib/cups";
import type { FetchLike, TsdbEvent } from "@/lib/ingest/thesportsdb";
import { REQUEST_INTERVAL_MS, runUpdate } from "@/lib/ingest/update";
import type { ClubEntry, CupData, CupMatch } from "@/lib/types";

// AC107 カップ戦の差分取り込み（spec 5.11）

const NOW = new Date("2026-11-20T00:00:00Z");

const clubs: ClubEntry[] = [
  { clubId: "kashiwa", sourceTeamId: "137708", category: "j1", name: "柏レイソル", shortName: "柏", color: "#E3B500" },
  { clubId: "urawa", sourceTeamId: "137716", category: "j1", name: "浦和レッズ", shortName: "浦和", color: "#E6002D" },
];

function ev(id: string, round: number, timestamp: string, status = "NS", score: [number, number] | null = null): TsdbEvent {
  return {
    idEvent: id,
    intRound: String(round),
    strTimestamp: timestamp,
    idHomeTeam: "137708",
    idAwayTeam: "137716",
    strHomeTeam: "Kashiwa Reysol",
    strAwayTeam: "Urawa Red Diamonds",
    intHomeScore: score ? String(score[0]) : null,
    intAwayScore: score ? String(score[1]) : null,
    strStatus: status,
    strPostponed: "no",
  };
}

type Reply = TsdbEvent[] | null | "fail";

/** league ID・ラウンドごとの応答を返すモック。要求された URL を記録する */
function mockApi(byLeagueRound: Record<string, Reply>) {
  const requested: { id: string; r: number; s: string }[] = [];
  const fetchImpl: FetchLike = async (url) => {
    const params = new URL(url).searchParams;
    const id = params.get("id") ?? "";
    const r = Number(params.get("r"));
    requested.push({ id, r, s: params.get("s") ?? "" });
    const value = byLeagueRound[`${id}:${r}`];
    if (value === "fail") return { ok: false, status: 500, text: async () => "error" };
    return { ok: true, status: 200, text: async () => JSON.stringify({ events: value ?? null }) };
  };
  return { fetchImpl, requested };
}

const cm = (id: string, round: number, kickoff: string, finished: boolean): CupMatch => ({
  matchId: id,
  round,
  kickoff,
  homeTeamId: "137708",
  awayTeamId: "137716",
  status: finished ? "finished" : "scheduled",
  homeScore: finished ? 1 : null,
  awayScore: finished ? 0 : null,
  decidedBy: finished ? "regular" : null,
});

const storedLevain: CupData = {
  cup: "levain",
  season: "2026-2027",
  updatedAt: "2026-11-19T00:00:00.000Z",
  teams: [
    { teamId: "137708", name: "Kashiwa Reysol", clubId: "kashiwa" },
    { teamId: "137716", name: "Urawa Red Diamonds", clubId: "urawa" },
  ],
  matches: [
    cm("L128", 128, "2026-09-02T10:00:00Z", true),
    // キックオフが現在より前で scheduled（結果待ち）
    cm("L16", 16, "2026-11-15T10:00:00Z", false),
    // 未来の試合
    cm("L0", 0, "2026-12-01T10:00:00Z", false),
  ],
};

let dataDir: string;
beforeEach(async () => {
  dataDir = await mkdtemp(path.join(tmpdir(), "cup-ac107-"));
  await mkdir(path.join(dataDir, "cups"), { recursive: true });
});
afterEach(async () => {
  await rm(dataDir, { recursive: true, force: true });
});

const cupFile = (cup: string) => path.join(dataDir, "cups", `${cup}.json`);
const readCup = async (cup: string) => JSON.parse(await readFile(cupFile(cup), "utf8")) as CupData;

function deps(fetchImpl: FetchLike, extra: Partial<Parameters<typeof runUpdate>[0]> = {}) {
  const sleeps: number[] = [];
  return {
    sleeps,
    value: {
      dataDir,
      clubs: clubs as never,
      fetchImpl,
      key: "123",
      now: () => NOW,
      sleep: async (ms: number) => {
        sleeps.push(ms);
      },
      categories: [] as const,
      ...extra,
    },
  };
}

describe("AC107 カップ戦の差分取り込み", () => {
  it("差分更新では、結果待ちのラウンド 16 と直近の未来のラウンド 0 の 2 回だけ取得する", async () => {
    await writeFile(cupFile("levain"), JSON.stringify(storedLevain));
    const { fetchImpl, requested } = mockApi({
      "5188:16": [ev("L16", 16, "2026-11-15T10:00:00", "FT", [2, 1])],
      "5188:0": [ev("L0", 0, "2026-12-01T10:00:00")],
    });

    const { exitCode, cupResults } = await runUpdate(deps(fetchImpl, { cups: ["levain"] }).value);

    expect(exitCode).toBe(0);
    expect(requested.map((q) => q.r).sort((a, b) => a - b)).toEqual([0, 16]);
    expect(requested.every((q) => q.id === "5188" && q.s === "2026-2027")).toBe(true);
    expect(cupResults).toEqual([{ cup: "levain", status: "updated", rounds: [0, 16] }]);

    const saved = await readCup("levain");
    // 取得したラウンドの試合は置き換わり、取得しなかったラウンド 128 の試合は残る
    expect(saved.matches.find((m) => m.matchId === "L16")).toMatchObject({
      status: "finished",
      homeScore: 2,
      awayScore: 1,
      decidedBy: "regular",
    });
    expect(saved.matches.find((m) => m.matchId === "L128")).toEqual(storedLevain.matches[0]);
    expect(saved.updatedAt).toBe(NOW.toISOString());
  });

  it("--discover を付けると C の 20 個すべてを取得する", async () => {
    await writeFile(cupFile("levain"), JSON.stringify(storedLevain));
    const { fetchImpl, requested } = mockApi({});

    await runUpdate(deps(fetchImpl, { cups: ["levain"], discover: true }).value);

    expect(CUP_ROUND_CANDIDATES).toHaveLength(20);
    expect(requested.map((q) => q.r)).toEqual([...CUP_ROUND_CANDIDATES]);
    // 取得結果に無かった保存済みの試合も消さない
    expect((await readCup("levain")).matches.map((m) => m.matchId).sort()).toEqual(["L0", "L128", "L16"]);
  });

  it("ファイルが無いときも C の 20 個すべてを取得する", async () => {
    const { fetchImpl, requested } = mockApi({ "5637:1": [ev("E1", 1, "2026-08-19T10:00:00", "PEN", [1, 1])] });

    const { exitCode } = await runUpdate(deps(fetchImpl, { cups: ["emperors"] }).value);

    expect(exitCode).toBe(0);
    expect(requested.map((q) => q.r)).toEqual([...CUP_ROUND_CANDIDATES]);
    expect(requested.every((q) => q.id === "5637" && q.s === "2026")).toBe(true);
    const saved = await readCup("emperors");
    expect(saved).toMatchObject({ cup: "emperors", season: "2026" });
    expect(saved.matches).toEqual([
      expect.objectContaining({ matchId: "E1", round: 1, decidedBy: "penalties", homeScore: 1, awayScore: 1 }),
    ]);
  });

  it("1 大会の取得が失敗すると、その大会のファイルは変わらず、ほかの大会は更新され、終了コード 1", async () => {
    await writeFile(cupFile("levain"), JSON.stringify(storedLevain));
    const before = await readFile(cupFile("levain"), "utf8");
    const { fetchImpl } = mockApi({
      "5188:16": "fail",
      "4719:1": [ev("A1", 1, "2026-09-15T10:00:00", "FT", [7, 1])],
    });

    const { exitCode, cupResults } = await runUpdate(deps(fetchImpl, { cups: ["levain", "acle"] }).value);

    expect(exitCode).toBe(1);
    expect(cupResults.map((r) => [r.cup, r.status])).toEqual([
      ["levain", "failed"],
      ["acle", "updated"],
    ]);
    expect(await readFile(cupFile("levain"), "utf8")).toBe(before);
    expect((await readCup("acle")).matches.map((m) => m.matchId)).toEqual(["A1"]);
  });

  it("リクエストの間は 5 秒以上あける（リーグ戦とカップ戦の間も）", async () => {
    await writeFile(cupFile("levain"), JSON.stringify(storedLevain));
    const { fetchImpl, requested } = mockApi({});
    const d = deps(fetchImpl, { cups: ["levain"] });

    await runUpdate(d.value);

    // 2 回のリクエストの間に 1 回待つ（最初の 1 回は待たない）
    expect(requested).toHaveLength(2);
    expect(d.sleeps).toEqual([REQUEST_INTERVAL_MS]);
  });

  it("cups を渡さなければカップ戦は取り込まない（今までのリーグ戦だけの呼び方は変わらない）", async () => {
    const { fetchImpl, requested } = mockApi({});
    const { cupResults } = await runUpdate(deps(fetchImpl).value);
    expect(cupResults).toEqual([]);
    expect(requested).toEqual([]);
  });

  it("定期ジョブの朝の cron（17 21 * * *）の実行にだけ --discover が付く", () => {
    const yml = readFileSync(path.join(process.cwd(), ".github/workflows/update-data.yml"), "utf8");
    const run = yml.split("\n").find((line) => line.includes("npm run update-data"));
    expect(run).toContain("github.event.schedule == '17 21 * * *' && '--discover' || ''");
    expect(yml).toContain('- cron: "17 21 * * *"');
    expect(yml).toContain('- cron: "17 6-15 * * *"');
  });
});
