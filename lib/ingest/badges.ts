// エンブレム URL の取得（spec 5.3）
import { promises as fs } from "node:fs";
import path from "node:path";
import { isBadgeUrl } from "../badge";
import { CATEGORIES, type Club, type SeasonData } from "../types";
import { DEFAULT_KEY, fetchTeamBadge, type FetchLike } from "./thesportsdb";
import { createThrottle, dataFilePath, readExisting, withRateLimitRetry, writeAtomic } from "./update";

export type BadgeDeps = {
  dataDir: string;
  fetchImpl: FetchLike;
  key?: string;
  sleep: (ms: number) => Promise<void>;
  log?: (message: string) => void;
};

/** clubs.json と同じ「1 クラブ 1 行、カテゴリの境目に空行」の書き方 */
export function formatClubs(clubs: Club[]): string {
  const line = (club: Club, i: number) =>
    `${i > 0 && club.category !== clubs[i - 1].category ? "\n" : ""}  { ${Object.entries(club)
      .map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`)
      .join(", ")} }`;
  return `[\n${clubs.map(line).join(",\n")}\n]\n`;
}

/** badgeUrl だけを差し替える（ほかの項目と並び順は変えない） */
function withBadge(club: Club, badgeUrl: string | null): Club {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { badgeUrl: _old, ...rest } = club;
  return badgeUrl ? { ...rest, badgeUrl } : rest;
}

/** 全クラブのエンブレム URL を取得して書き込む。1 クラブでも失敗したら何も書かず exitCode 1 */
export async function runUpdateBadges(deps: BadgeDeps): Promise<{ exitCode: 0 | 1 }> {
  const log = deps.log ?? (() => {});
  const key = deps.key || DEFAULT_KEY;
  const clubsFile = path.join(deps.dataDir, "clubs.json");

  try {
    // 書き込みの前に全ファイルを読んでおき、壊れたファイルがあれば何も書かずに止める
    const clubs = JSON.parse(await fs.readFile(clubsFile, "utf8")) as Club[];
    const seasons = new Map<string, SeasonData>();
    for (const category of CATEGORIES) {
      const data = await readExisting(dataFilePath(deps.dataDir, category));
      if (data) seasons.set(category, data);
    }

    const throttle = createThrottle(deps.sleep);
    const updated: Club[] = [];
    for (const club of clubs) {
      const raw = await withRateLimitRetry(
        `[${club.clubId}] エンブレム`,
        () => fetchTeamBadge(deps.fetchImpl, key, club.sourceTeamId),
        deps,
        throttle,
      );
      const badgeUrl = isBadgeUrl(raw) ? raw : null;
      if (!badgeUrl) log(`[${club.clubId}] 警告: 使えるエンブレムがありません (strBadge=${String(raw)})`);
      updated.push(withBadge(club, badgeUrl));
    }

    // 途中で書き込みに失敗しても、元データの clubs.json は最後に書くので再実行で揃え直せる
    for (const [category, data] of seasons) {
      await writeAtomic(dataFilePath(deps.dataDir, category as SeasonData["category"]), {
        ...data,
        clubs: data.clubs.map((c) => updated.find((u) => u.clubId === c.clubId) ?? c),
      });
    }
    await writeAtomic(clubsFile, formatClubs(updated));
    log(`エンブレムを更新しました（${updated.filter((c) => c.badgeUrl).length}/${updated.length} クラブ）`);
    return { exitCode: 0 };
  } catch (err) {
    log(`失敗: ${err instanceof Error ? err.message : String(err)}`);
    return { exitCode: 1 };
  }
}
