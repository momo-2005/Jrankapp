import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ClubBadge } from "@/components/ClubBadge";
import { badgeSrc } from "@/lib/badge";
import { formatClubs, runUpdateBadges } from "@/lib/ingest/badges";
import type { FetchLike } from "@/lib/ingest/thesportsdb";
import type { Club, SeasonData } from "@/lib/types";

const R2 = "https://r2.thesportsdb.com/images/media/team/badge";

// AC15：badgeUrl のあるクラブは {badgeUrl}/small の画像（48px 四方・alt=""）、
//       無い・r2 以外・読み込み失敗なら色見本
describe("AC15 クラブ詳細のエンブレム", () => {
  it("badgeUrl のあるクラブは {badgeUrl}/small を 48px 四方・alt=\"\" で出す", () => {
    const src = badgeSrc({ badgeUrl: `${R2}/abc.png` });
    expect(src).toBe(`${R2}/abc.png/small`);
    const { container } = render(<ClubBadge src={src} color="#B71940" />);
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("src", `${R2}/abc.png/small`);
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("width", "48");
    expect(img).toHaveAttribute("height", "48");
    expect(container.querySelector(".swatch")).toBeNull();
  });

  it("badgeUrl が無い・r2.thesportsdb.com 以外なら使わない", () => {
    expect(badgeSrc({})).toBeNull();
    expect(badgeSrc({ badgeUrl: "https://example.com/abc.png" })).toBeNull();
    expect(badgeSrc({ badgeUrl: "http://r2.thesportsdb.com/abc.png" })).toBeNull();
    expect(badgeSrc({ badgeUrl: "https://r2.thesportsdb.com.evil.example/abc.png" })).toBeNull();
    expect(badgeSrc({ badgeUrl: "https://r2.thesportsdb.com/" })).toBeNull();
  });

  it("エンブレムが無いときは色見本を出す", () => {
    const { container } = render(<ClubBadge src={null} color="#B71940" />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".swatch")).toHaveStyle({ "--club": "#B71940" });
  });

  it("画像の読み込みに失敗したら色見本に切り替える", () => {
    const { container } = render(<ClubBadge src={`${R2}/abc.png/small`} color="#B71940" />);
    fireEvent.error(container.querySelector("img")!);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".swatch")).not.toBeNull();
  });
});

describe("AC15 npm run update-badges（spec 5.3）", () => {
  let dataDir: string;
  const sleeps: number[] = [];

  const clubs: Club[] = [
    { clubId: "a", sourceTeamId: "1", category: "j1", name: "A FC", shortName: "A", color: "#336699" },
    { clubId: "b", sourceTeamId: "2", category: "j1", name: "B FC", shortName: "B", color: "#336699", badgeUrl: `${R2}/old-b.png` },
    { clubId: "c", sourceTeamId: "3", category: "j2", name: "C FC", shortName: "C", color: "#336699", badgeUrl: `${R2}/old-c.png` },
  ];
  const season = (category: "j1" | "j2", ids: string[]): SeasonData => ({
    season: "2026-2027",
    category,
    totalRounds: 38,
    updatedAt: "2026-10-01T00:00:00.000Z",
    clubs: clubs.filter((c) => ids.includes(c.clubId)),
    matches: [
      {
        matchId: `m-${category}`,
        round: 1,
        kickoff: "2026-08-01T10:00:00Z",
        homeClubId: ids[0],
        awayClubId: ids[ids.length - 1],
        status: "scheduled",
        homeScore: null,
        awayScore: null,
      },
    ],
  });

  /** sourceTeamId → strBadge。Error を入れると HTTP 500 を返す */
  function api(badges: Record<string, string | null | Error>, opts: { idOverride?: string } = {}): FetchLike {
    return async (url) => {
      const id = new URL(url).searchParams.get("id")!;
      expect(url).toContain("/lookupteam.php?");
      const badge = badges[id];
      if (badge instanceof Error) return { ok: false, status: 500, text: async () => "" };
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ teams: [{ idTeam: opts.idOverride ?? id, strBadge: badge }] }),
      };
    };
  }

  const files = () => ["clubs.json", "j1.json", "j2.json"].map((f) => path.join(dataDir, f));
  const readAll = () => Promise.all(files().map((f) => readFile(f, "utf8")));
  const run = (fetchImpl: FetchLike) =>
    runUpdateBadges({
      dataDir,
      fetchImpl,
      key: "123",
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });

  beforeEach(async () => {
    dataDir = await mkdtemp(path.join(tmpdir(), "jrank-ac15-"));
    sleeps.length = 0;
    await writeFile(path.join(dataDir, "clubs.json"), formatClubs(clubs));
    await writeFile(path.join(dataDir, "j1.json"), JSON.stringify(season("j1", ["a", "b"]), null, 2));
    await writeFile(path.join(dataDir, "j2.json"), JSON.stringify(season("j2", ["c"]), null, 2));
  });
  afterEach(async () => {
    await rm(dataDir, { recursive: true, force: true });
  });

  it("成功すると clubs.json と data/{category}.json の clubs の badgeUrl だけが書き換わる", async () => {
    const { exitCode } = await run(api({ "1": `${R2}/new-a.png`, "2": null, "3": "https://example.com/c.png" }));
    expect(exitCode).toBe(0);

    const [clubsText, j1Text, j2Text] = await readAll();
    const updated = JSON.parse(clubsText) as Club[];
    // a は新しく付き、b は strBadge が null なので消え、c は r2 以外なので消える。ほかの項目は元のまま
    expect(updated).toEqual([
      { ...clubs[0], badgeUrl: `${R2}/new-a.png` },
      { clubId: "b", sourceTeamId: "2", category: "j1", name: "B FC", shortName: "B", color: "#336699" },
      { clubId: "c", sourceTeamId: "3", category: "j2", name: "C FC", shortName: "C", color: "#336699" },
    ]);
    expect(Object.keys(updated[0])).toEqual(["clubId", "sourceTeamId", "category", "name", "shortName", "color", "badgeUrl"]);

    const j1 = JSON.parse(j1Text) as SeasonData;
    const before = season("j1", ["a", "b"]);
    expect(j1.clubs).toEqual(updated.slice(0, 2));
    expect(j1.matches).toEqual(before.matches);
    expect(j1.updatedAt).toBe(before.updatedAt);
    expect((JSON.parse(j2Text) as SeasonData).clubs).toEqual([updated[2]]);

    // リクエストの間は 5 秒以上あける
    expect(sleeps).toEqual([5000, 5000]);
  });

  it("過去シーズンの data/seasons/{season}/{category}.json も badgeUrl だけを揃え、category はそのシーズンのまま（spec 5.3-3）", async () => {
    const pastFile = path.join(dataDir, "seasons", "2025", "j2.json");
    await mkdir(path.dirname(pastFile), { recursive: true });
    // a は現行 j1 だが 2025 は j2
    const base = season("j2", ["a", "c"]);
    const past: SeasonData = { ...base, season: "2025", clubs: base.clubs.map((c) => ({ ...c, category: "j2" })) };
    await writeFile(pastFile, JSON.stringify(past, null, 2));

    const { exitCode } = await run(api({ "1": `${R2}/new-a.png`, "2": null, "3": null }));
    expect(exitCode).toBe(0);

    const after = JSON.parse(await readFile(pastFile, "utf8")) as SeasonData;
    expect(after.clubs).toEqual([
      { ...past.clubs[0], badgeUrl: `${R2}/new-a.png` },
      { clubId: "c", sourceTeamId: "3", category: "j2", name: "C FC", shortName: "C", color: "#336699" },
    ]);
    expect(after.clubs[0].category).toBe("j2");
    expect(after.matches).toEqual(past.matches);
    expect(after.updatedAt).toBe(past.updatedAt);
  });

  it("1 クラブでも取得に失敗すると、どの JSON も変えず終了コード 1", async () => {
    const before = await readAll();
    const { exitCode } = await run(api({ "1": `${R2}/new-a.png`, "2": `${R2}/new-b.png`, "3": new Error() }));
    expect(exitCode).toBe(1);
    expect(await readAll()).toEqual(before);
  });

  it("別のクラブの情報が返ってきたら取得の失敗にする", async () => {
    const before = await readAll();
    const { exitCode } = await run(api({ "1": `${R2}/x.png`, "2": `${R2}/x.png`, "3": `${R2}/x.png` }, { idOverride: "999" }));
    expect(exitCode).toBe(1);
    expect(await readAll()).toEqual(before);
  });

  it("429 は Retry-After 秒待って同じクラブを再試行する", async () => {
    const ok = api({ "1": `${R2}/a.png`, "2": `${R2}/b.png`, "3": `${R2}/c.png` });
    let limited = false;
    const fetchImpl: FetchLike = async (url) => {
      if (!limited && new URL(url).searchParams.get("id") === "2") {
        limited = true;
        return { ok: false, status: 429, headers: { get: () => "79" }, text: async () => "" };
      }
      return ok(url);
    };
    const { exitCode } = await run(fetchImpl);
    expect(exitCode).toBe(0);
    expect(sleeps).toContain(79_000);
    expect((JSON.parse((await readAll())[0]) as Club[])[1].badgeUrl).toBe(`${R2}/b.png`);
  });

  it("formatClubs は data/clubs.json と同じ書き方で書き戻す（差分を badgeUrl だけにするため）", async () => {
    const real = await readFile(path.join(process.cwd(), "data", "clubs.json"), "utf8");
    expect(formatClubs(JSON.parse(real) as Club[])).toBe(real);
  });
});
