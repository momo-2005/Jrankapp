import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { FetchLike, TsdbEvent } from "@/lib/ingest/thesportsdb";
import { REQUEST_INTERVAL_MS, runUpdate, selectRounds } from "@/lib/ingest/update";
import type { Club, Match, SeasonData } from "@/lib/types";

const clubs: Club[] = ["a", "b", "c", "d"].map((id) => ({
  clubId: id,
  sourceTeamId: `t-${id}`,
  category: "j1",
  name: `${id} FC`,
  shortName: id,
  color: "#336699",
}));

const NOW = new Date("2026-10-22T00:00:00Z");

/** TheSportsDB 形式の 1 試合 */
function ev(
  id: string,
  round: number,
  home: string,
  away: string,
  timestamp: string,
  status = "NS",
  score: [number, number] | null = null,
): TsdbEvent {
  return {
    idEvent: id,
    intRound: String(round),
    strTimestamp: timestamp,
    idHomeTeam: `t-${home}`,
    idAwayTeam: `t-${away}`,
    intHomeScore: score ? String(score[0]) : null,
    intAwayScore: score ? String(score[1]) : null,
    strStatus: status,
    strPostponed: "no",
  };
}

/** 節ごとの応答を返すモック。どの節が要求されたかを記録する */
function mockApi(byRound: Record<number, TsdbEvent[] | null | "fail" | "blocked">) {
  const requested: number[] = [];
  const fetchImpl: FetchLike = async (url) => {
    const round = Number(new URL(url).searchParams.get("r"));
    requested.push(round);
    const value = byRound[round];
    if (value === "fail") return { ok: false, status: 500, text: async () => "error" };
    if (value === "blocked") return { ok: true, status: 200, text: async () => "error code: 1015" };
    return { ok: true, status: 200, text: async () => JSON.stringify({ events: value ?? null }) };
  };
  return { fetchImpl, requested };
}

function stored(matches: Match[]): SeasonData {
  return {
    season: "2026-2027",
    category: "j1",
    totalRounds: 38,
    updatedAt: "2026-10-20T21:00:00.000Z",
    clubs,
    matches,
  };
}

const m = (
  id: string,
  round: number,
  home: string,
  away: string,
  kickoff: string,
  score: [number, number] | null = null,
): Match => ({
  matchId: id,
  round,
  kickoff,
  homeClubId: home,
  awayClubId: away,
  status: score ? "finished" : "scheduled",
  homeScore: score ? score[0] : null,
  awayScore: score ? score[1] : null,
});

/** 第 1〜38 節すべてに 2 試合ずつある保存済みデータ（第 1 節のみ終了、第 2 節は過去で未反映） */
function seasonFixture(): Match[] {
  const matches: Match[] = [];
  for (let r = 1; r <= 38; r++) {
    const day = new Date(Date.UTC(2026, 9, 21 + (r - 2) * 7, 10)).toISOString();
    const score: [number, number] | null = r === 1 ? [1, 0] : null;
    matches.push(m(`e${r}a`, r, "a", "b", day, score), m(`e${r}b`, r, "c", "d", day, score));
  }
  return matches;
}

describe("AC8 自動取り込み", () => {
  let dataDir: string;
  const sleeps: number[] = [];
  const deps = (fetchImpl: FetchLike, extra: { full?: boolean } = {}) => ({
    dataDir,
    clubs,
    fetchImpl,
    key: "123",
    now: () => NOW,
    sleep: async (ms: number) => {
      sleeps.push(ms);
    },
    categories: ["j1"] as const,
    ...extra,
  });
  const file = () => path.join(dataDir, "j1.json");
  const readData = async () => JSON.parse(await readFile(file(), "utf8")) as SeasonData;

  beforeEach(async () => {
    dataDir = await mkdtemp(path.join(tmpdir(), "jrank-ac8-"));
    sleeps.length = 0;
  });
  afterEach(async () => {
    await rm(dataDir, { recursive: true, force: true });
  });

  it("新しく finished になった試合が反映され、updatedAt が更新される", async () => {
    await writeFile(file(), JSON.stringify(stored(seasonFixture())));
    // 第 2 節（2026-10-21、現在より前）が終わった
    const { fetchImpl } = mockApi({
      2: [
        ev("e2a", 2, "a", "b", "2026-10-21T10:00:00", "FT", [2, 2]),
        ev("e2b", 2, "c", "d", "2026-10-21T10:00:00", "FT", [0, 1]),
      ],
      3: [
        ev("e3a", 3, "a", "b", "2026-10-28T10:00:00"),
        ev("e3b", 3, "c", "d", "2026-10-28T10:00:00"),
      ],
    });

    const { exitCode, results } = await runUpdate(deps(fetchImpl));

    expect(exitCode).toBe(0);
    expect(results[0].status).toBe("updated");
    const data = await readData();
    expect(data.updatedAt).toBe(NOW.toISOString());
    expect(data.matches.find((x) => x.matchId === "e2a")).toMatchObject({
      status: "finished",
      homeScore: 2,
      awayScore: 2,
      kickoff: "2026-10-21T10:00:00Z",
    });
  });

  it("差分更新では規則で選んだ節だけを取得し、取得しなかった節の試合はそのまま残る", async () => {
    const before = stored(seasonFixture());
    await writeFile(file(), JSON.stringify(before));
    // 取得されるべきでない節（1, 4）には、もし取得されたら書き換わってしまう値を用意しておく
    const { fetchImpl, requested } = mockApi({
      1: [ev("e1a", 1, "a", "b", "2026-10-14T10:00:00", "FT", [9, 9])],
      2: [ev("e2a", 2, "a", "b", "2026-10-21T10:00:00", "FT", [2, 0])],
      3: [ev("e3a", 3, "a", "b", "2026-10-28T10:00:00")],
      4: [ev("e4a", 4, "a", "b", "2026-11-04T10:00:00", "FT", [9, 9])],
    });

    await runUpdate(deps(fetchImpl));

    // 第 2 節：未終了かつキックオフが過去 / 第 3 節：直近の未来の節
    expect(requested).toEqual([2, 3]);
    const data = await readData();
    const untouched = (id: string) => before.matches.find((x) => x.matchId === id);
    for (const id of ["e1a", "e1b", "e4a", "e4b", "e38a"]) {
      expect(data.matches.find((x) => x.matchId === id)).toEqual(untouched(id));
    }
    // 取得した節でも、応答に無かった試合（e2b）は保存済みのまま残る
    expect(data.matches.find((x) => x.matchId === "e2b")).toEqual(untouched("e2b"));
    expect(data.matches).toHaveLength(before.matches.length);
  });

  it("リクエストの間は 5 秒以上あける", async () => {
    await writeFile(file(), JSON.stringify(stored(seasonFixture())));
    const { fetchImpl, requested } = mockApi({});
    await runUpdate(deps(fetchImpl));
    expect(sleeps).toHaveLength(requested.length - 1);
    expect(sleeps.every((ms) => ms >= 5000)).toBe(true);
    expect(REQUEST_INTERVAL_MS).toBeGreaterThanOrEqual(5000);
  });

  it("ファイルが無い（初回）ときは全節を取得して作る", async () => {
    const { fetchImpl, requested } = mockApi({
      1: [ev("e1a", 1, "a", "b", "2026-08-07T10:00:00", "FT", [1, 0])],
    });
    const { exitCode } = await runUpdate(deps(fetchImpl));
    expect(exitCode).toBe(0);
    expect(requested).toEqual(Array.from({ length: 38 }, (_, i) => i + 1));
    expect((await readData()).matches).toHaveLength(1);
  });

  it("内容に変化が無ければファイルを書き換えない（updatedAt も変わらない）", async () => {
    const text = JSON.stringify(stored(seasonFixture()));
    await writeFile(file(), text);
    const { fetchImpl } = mockApi({}); // どの節も events: null
    const { exitCode, results } = await runUpdate(deps(fetchImpl));
    expect(exitCode).toBe(0);
    expect(results[0].status).toBe("unchanged");
    expect(await readFile(file(), "utf8")).toBe(text);
  });

  it("--full でも内容に変化が無ければファイルを書き換えない", async () => {
    const matches = [m("e1a", 1, "a", "b", "2026-08-07T10:00:00Z", [1, 0])];
    const text = JSON.stringify(stored(matches));
    await writeFile(file(), text);
    const { fetchImpl, requested } = mockApi({
      1: [ev("e1a", 1, "a", "b", "2026-08-07T10:00:00", "FT", [1, 0])],
    });
    const { exitCode, results } = await runUpdate(deps(fetchImpl, { full: true }));
    expect(exitCode).toBe(0);
    expect(requested).toHaveLength(38);
    expect(results[0].status).toBe("unchanged");
    expect(await readFile(file(), "utf8")).toBe(text);
  });

  it("要求した節と違う節の試合が返ってきたら失敗にし、既存の JSON は変わらない", async () => {
    const text = JSON.stringify(stored(seasonFixture()));
    await writeFile(file(), text);
    const { fetchImpl } = mockApi({
      2: [ev("e5a", 5, "a", "b", "2026-11-11T10:00:00", "FT", [3, 0])],
    });
    const { exitCode } = await runUpdate(deps(fetchImpl));
    expect(exitCode).toBe(1);
    expect(await readFile(file(), "utf8")).toBe(text);
  });

  it.each([
    ["HTTP エラー", "fail"],
    ["JSON でない応答（一時ブロック）", "blocked"],
  ] as const)("取得に失敗したとき（%s）は既存の JSON が変わらず、終了コード 1", async (_, kind) => {
    const text = JSON.stringify(stored(seasonFixture()));
    await writeFile(file(), text);
    const { fetchImpl } = mockApi({
      2: [ev("e2a", 2, "a", "b", "2026-10-21T10:00:00", "FT", [2, 0])],
      3: kind,
    });
    const { exitCode } = await runUpdate(deps(fetchImpl));
    expect(exitCode).toBe(1);
    expect(await readFile(file(), "utf8")).toBe(text);
  });

  it.each([
    ["clubs.json に無いクラブ", ev("e2a", 2, "a", "zzz", "2026-10-21T10:00:00", "FT", [1, 0])],
    ["finished なのにスコアが無い", ev("e2a", 2, "a", "b", "2026-10-21T10:00:00", "FT", null)],
  ])("バリデーションに失敗したとき（%s）は既存の JSON が変わらず、終了コード 1", async (_, bad) => {
    const text = JSON.stringify(stored(seasonFixture()));
    await writeFile(file(), text);
    const { fetchImpl } = mockApi({ 2: [bad] });
    const { exitCode } = await runUpdate(deps(fetchImpl));
    expect(exitCode).toBe(1);
    expect(await readFile(file(), "utf8")).toBe(text);
  });

  it("1 カテゴリが失敗しても、ほかのカテゴリの更新は続ける", async () => {
    const fetchImpl: FetchLike = async (url) => {
      const league = new URL(url).searchParams.get("id");
      if (league === "4633") return { ok: false, status: 500, text: async () => "" };
      return { ok: true, status: 200, text: async () => JSON.stringify({ events: null }) };
    };
    const j2Clubs = clubs.map((c) => ({ ...c, category: "j2" as const }));
    const { exitCode, results } = await runUpdate({
      ...deps(fetchImpl),
      clubs: [...clubs, ...j2Clubs.map((c) => ({ ...c, clubId: `j2-${c.clubId}`, sourceTeamId: `j2-${c.sourceTeamId}` }))],
      categories: ["j1", "j2"],
    });
    expect(exitCode).toBe(1);
    expect(results.map((r) => r.status)).toEqual(["failed", "updated"]);
    expect((await readFile(path.join(dataDir, "j2.json"), "utf8")).length).toBeGreaterThan(0);
  });
});

describe("AC8 HTTP 429 の再試行（spec 5.1-2-2）", () => {
  let dataDir: string;
  const sleeps: number[] = [];

  beforeEach(async () => {
    dataDir = await mkdtemp(path.join(tmpdir(), "jrank-ac8-429-"));
    sleeps.length = 0;
  });
  afterEach(async () => {
    await rm(dataDir, { recursive: true, force: true });
  });

  /** 第 2 節を 429 で failures 回断ってから返すモック */
  function flaky(failures: number, retryAfter: string | null) {
    let calls = 0;
    const fetchImpl: FetchLike = async (url) => {
      const round = Number(new URL(url).searchParams.get("r"));
      if (round === 2 && calls++ < failures) {
        return {
          ok: false,
          status: 429,
          headers: { get: (name: string) => (name.toLowerCase() === "retry-after" ? retryAfter : null) },
          text: async () => "",
        };
      }
      const events = round === 2 ? [ev("e2a", 2, "a", "b", "2026-10-21T10:00:00", "FT", [2, 1])] : null;
      return { ok: true, status: 200, text: async () => JSON.stringify({ events }) };
    };
    return fetchImpl;
  }

  async function run(fetchImpl: FetchLike) {
    const file = path.join(dataDir, "j1.json");
    const text = JSON.stringify(stored(seasonFixture()));
    await writeFile(file, text);
    const result = await runUpdate({
      dataDir,
      clubs,
      fetchImpl,
      key: "123",
      now: () => NOW,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
      categories: ["j1"],
    });
    return { ...result, before: text, after: await readFile(file, "utf8") };
  }

  it("429 のあと成功したら、Retry-After 秒待って同じ節を取り込む", async () => {
    const { exitCode, after } = await run(flaky(1, "79"));
    expect(exitCode).toBe(0);
    expect(sleeps).toContain(79_000);
    const match = (JSON.parse(after) as SeasonData).matches.find((x) => x.matchId === "e2a");
    expect(match).toMatchObject({ status: "finished", homeScore: 2, awayScore: 1 });
  });

  it("再試行 5 回でも 429 なら取得の失敗とし、既存の JSON は変わらず終了コード 1", async () => {
    const { exitCode, before, after } = await run(flaky(6, "1"));
    expect(exitCode).toBe(1);
    expect(after).toBe(before);
    expect(sleeps.filter((ms) => ms === 1000)).toHaveLength(5);
  });

  it("Retry-After が無ければ 60 秒、300 秒を超える値は 300 秒に抑える", async () => {
    await run(flaky(1, null));
    expect(sleeps).toContain(60_000);
    sleeps.length = 0;
    await run(flaky(1, "1000"));
    expect(sleeps).toContain(300_000);
    expect(sleeps.some((ms) => ms > 300_000)).toBe(false);
  });
});

describe("AC8 取得する節の選び方（spec 5.1-2-1）", () => {
  it("試合が 1 件も無い節は取得対象になる", () => {
    const data = stored([m("x1", 1, "a", "b", "2026-08-07T10:00:00Z", [1, 0])]);
    const rounds = selectRounds(data, 3, NOW);
    expect(rounds).toEqual([2, 3]);
  });

  it("延期されてキックオフが過去のままの試合がある節は取得対象になる", () => {
    const matches = seasonFixture().filter((x) => x.round <= 5);
    matches[0] = { ...matches[0], status: "postponed", homeScore: null, awayScore: null };
    const rounds = selectRounds(stored(matches), 5, NOW);
    expect(rounds).toEqual([1, 2, 3]);
  });

  it("--full のときは全節", () => {
    expect(selectRounds(stored(seasonFixture()), 38, NOW, true)).toHaveLength(38);
  });
});
