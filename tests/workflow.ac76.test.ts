import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const yml = () => readFileSync(path.join(process.cwd(), ".github/workflows/update-data.yml"), "utf8");

/** schedule の下に並ぶ cron の値 */
const crons = (text: string) => [...text.matchAll(/^\s*-\s*cron:\s*"([^"]+)"/gm)].map((m) => m[1]);

// AC76：自動更新の頻度（試合の時間帯 JST 15:17〜24:17 は毎時、ほかは朝 1 回）
describe("AC76 自動更新の頻度", () => {
  it("schedule は 17 6-15 * * * と 17 21 * * * の 2 つだけで、毎時 0 分の起動は無い", () => {
    const list = crons(yml());
    expect(list).toEqual(["17 6-15 * * *", "17 21 * * *"]);
    expect(list.some((c) => c.startsWith("0 "))).toBe(false);
  });

  it("cron を日本時間に直すと JST 15〜24 時台の毎時 17 分と、朝 6:17", () => {
    // 「分 時」の時を展開して +9 時間（24 時を越えたら翌日）
    const hours = (field: string) =>
      field.split(",").flatMap((part) => {
        const [a, b] = part.split("-").map(Number);
        return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i);
      });
    const jst = crons(yml()).flatMap((c) => {
      const [minute, hour] = c.split(" ");
      return hours(hour).map((h) => `${(h + 9) % 24}:${minute}`);
    });
    expect(jst.sort()).toEqual(["0:17", "15:17", "16:17", "17:17", "18:17", "19:17", "20:17", "21:17", "22:17", "23:17", "6:17"].sort());
  });

  it("取り込みの段階の制限時間は 20 分（--full は 50 分、朝の cron の起動は 35 分）。push は pull --rebase して最大 3 回やり直す", () => {
    const text = yml();
    expect(text).toMatch(
      /- name: Fetch results\s*\n(?:\s*#.*\n)*\s*timeout-minutes: \$\{\{ inputs\.full && 50 \|\| \(github\.event\.schedule == '17 21 \* \* \*' && 35 \|\| 20\) \}\}/,
    );
    expect(text).toMatch(/for i in 1 2 3; do\s*\n\s*git push && exit 0\s*\n\s*git pull --rebase/);
  });

  it("手動実行ができ、前の実行を打ち切らずに待たせる", () => {
    const text = yml();
    expect(text).toMatch(/^\s*workflow_dispatch:/m);
    expect(text).toMatch(/concurrency:\s*\n\s*group:\s*update-data\s*\n\s*cancel-in-progress:\s*false/);
  });
});
