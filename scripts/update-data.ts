// 使い方: npm run update-data [-- --full] [--discover]（--discover は朝の起動だけ。spec 5.11-2）
import { readFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_KEY } from "../lib/ingest/thesportsdb";
import { runUpdate } from "../lib/ingest/update";
import { CUP_IDS, type Club } from "../lib/types";

async function main(): Promise<number> {
  const dataDir = path.join(process.cwd(), "data");
  const clubs = JSON.parse(readFileSync(path.join(dataDir, "clubs.json"), "utf8")) as Club[];

  const { exitCode } = await runUpdate({
    dataDir,
    clubs,
    fetchImpl: (url) => fetch(url, { signal: AbortSignal.timeout(30_000) }),
    key: process.env.THESPORTSDB_KEY || DEFAULT_KEY,
    now: () => new Date(),
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    full: process.argv.includes("--full"),
    cups: CUP_IDS,
    discover: process.argv.includes("--discover"),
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
