// 取り込み（リーグ戦・カップ戦）で共通の部品：リクエストの間隔・429 の再試行・安全な書き込み（spec 5.1-2-2）
import { promises as fs } from "node:fs";
import { RateLimitError } from "./thesportsdb";

/** リクエストの間隔（spec 3 章：5 秒以上） */
export const REQUEST_INTERVAL_MS = 5000;

/** HTTP 429 の再試行（spec 5.1-2-2） */
export const RATE_LIMIT_MAX_RETRIES = 5;
export const RATE_LIMIT_DEFAULT_WAIT_SEC = 60;
export const RATE_LIMIT_MAX_WAIT_SEC = 300;

/** 途中で落ちても既存ファイルを壊さないよう、一時ファイルに書いてから置き換える */
export async function writeAtomic(file: string, data: object | string): Promise<void> {
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    await fs.writeFile(tmp, typeof data === "string" ? data : `${JSON.stringify(data, null, 2)}\n`, "utf8");
    await fs.rename(tmp, file);
  } catch (err) {
    await fs.rm(tmp, { force: true });
    throw err;
  }
}

/** リクエストの間を REQUEST_INTERVAL_MS あける関数を作る（最初の 1 回は待たない） */
export function createThrottle(sleep: (ms: number) => Promise<void>): () => Promise<void> {
  let first = true;
  return async () => {
    if (!first) await sleep(REQUEST_INTERVAL_MS);
    first = false;
  };
}

/** 429 なら Retry-After 秒待って同じリクエストを再試行する（spec 5.1-2-2）。what はログ用（例「[j1] 第3節」） */
export async function withRateLimitRetry<T>(
  what: string,
  request: () => Promise<T>,
  deps: { sleep: (ms: number) => Promise<void>; log?: (message: string) => void },
  throttle: () => Promise<void>,
): Promise<T> {
  const log = deps.log ?? (() => {});
  for (let attempt = 0; ; attempt++) {
    // 再試行でも 5 秒間隔を守るため、429 の待ちの後にも throttle が入る（待ちは Retry-After + 5 秒）
    await throttle();
    try {
      return await request();
    } catch (err) {
      if (!(err instanceof RateLimitError) || attempt >= RATE_LIMIT_MAX_RETRIES) throw err;
      const waitSec = Math.min(err.retryAfterSec ?? RATE_LIMIT_DEFAULT_WAIT_SEC, RATE_LIMIT_MAX_WAIT_SEC);
      log(`${what}が 429。${waitSec} 秒待って再試行します（${attempt + 1}/${RATE_LIMIT_MAX_RETRIES}）`);
      await deps.sleep(waitSec * 1000);
    }
  }
}
