// 使い方: npm run fetch-season -- {season} [category...]（例: npm run fetch-season -- 2025 j2）
import { readFileSync } from "node:fs";
import path from "node:path";
import { runFetchSeason } from "../lib/ingest/season";
import { DEFAULT_KEY } from "../lib/ingest/thesportsdb";
import type { ClubEntry } from "../lib/types";

async function main(): Promise<number> {
  const [season = "", ...categories] = process.argv.slice(2);
  const dataDir = path.join(process.cwd(), "data");
  const clubs = JSON.parse(readFileSync(path.join(dataDir, "clubs.json"), "utf8")) as ClubEntry[];

  const { exitCode } = await runFetchSeason(season, categories, {
    dataDir,
    clubs,
    fetchImpl: (url) => fetch(url, { signal: AbortSignal.timeout(30_000) }),
    key: process.env.THESPORTSDB_KEY || DEFAULT_KEY,
    now: () => new Date(),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    log: (message) => console.log(message),
  });
  return exitCode;
}

main().then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    console.error(err);
    process.exitCode = 1;
  },
);
