// 使い方: npm run update-badges
import path from "node:path";
import { runUpdateBadges } from "../lib/ingest/badges";

runUpdateBadges({
  dataDir: path.join(process.cwd(), "data"),
  fetchImpl: (url) => fetch(url, { signal: AbortSignal.timeout(30_000) }),
  key: process.env.THESPORTSDB_KEY,
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  log: (message) => console.log(message),
}).then(
  ({ exitCode }) => {
    process.exitCode = exitCode;
  },
  (err) => {
    console.error(err);
    process.exitCode = 1;
  },
);
