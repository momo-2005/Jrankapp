import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { computeRankRange } from "@/lib/rankRange";
import type { Match } from "@/lib/types";
import { club, match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

const pad = (n: number) => `c${String(n).padStart(2, "0")}`;
const ids = Array.from({ length: 20 }, (_, i) => pad(i + 1));

/**
 * 20 クラブ。第 1 節で c01〜c10 が c20〜c11 に勝ち、点差で c01〜c10 が 1〜10 位、続いて c11〜c20。
 * 1 試合だけ未実施を残す（シーズンが終わっていない）
 */
function pending(): ReturnType<typeof season> {
  const ms: Match[] = Array.from({ length: 10 }, (_, i) => match(1, pad(i + 1), pad(20 - i), [10 - i, 0]));
  return season(ids, [...ms, match(2, "c01", "c02")]);
}

const item = () => screen.getByText("順位の見通し").parentElement!;
const forbidden = /昇格|降格|残留|優勝/;

describe("AC62 順位の見通し", () => {
  it("20 クラブで最高 2・最低 12・今 5 位：文章 4 つとバー（塗り 5.26%・52.63%、丸 21.05%、両端 1位・20位）", () => {
    // c05 は第 1 節の結果で 5 位
    render(<ClubDetail data={pending()} club={club("c05")} rankRange={{ best: 2, worst: 12, estimated: false }} />);
    const dd = within(item()).getByRole("definition");
    const lines = [...dd.querySelectorAll("p")].map((p) => p.textContent);
    expect(lines).toEqual([
      "最終順位は 2〜12位のどこか（今は 5位）",
      "最高 2位：残りを全勝し、ほかの試合の結果も味方したとき",
      "最低 12位：残りを全敗し、ほかの試合の結果も向かい風だったとき",
      "勝ち点だけで数えた範囲です。同じ勝ち点のときの順位（得失点差など）は数えていません",
    ]);
    const bar = dd.querySelector(".rank-bar") as HTMLElement;
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    const fill = bar.querySelector(".rank-bar-fill") as HTMLElement;
    expect(fill.style.left).toBe("5.26%");
    expect(fill.style.width).toBe("52.63%");
    expect((bar.querySelector(".rank-bar-dot") as HTMLElement).style.left).toBe("21.05%");
    expect([...bar.querySelectorAll(".rank-bar-ends span")].map((s) => s.textContent)).toEqual(["1位", "20位"]);
    expect(document.body.textContent).not.toMatch(forbidden);
  });

  it("最高・最低が同じなら「最終順位は 3位で決まり（今は 3位）」で、最高・最低の 2 行と塗りは出ない", () => {
    render(<ClubDetail data={pending()} club={club("c03")} rankRange={{ best: 3, worst: 3, estimated: false }} />);
    const dd = within(item()).getByRole("definition");
    expect([...dd.querySelectorAll("p")].map((p) => p.textContent)).toEqual([
      "最終順位は 3位で決まり（今は 3位）",
      "勝ち点だけで数えた範囲です。同じ勝ち点のときの順位（得失点差など）は数えていません",
    ]);
    expect(dd.querySelector(".rank-bar-fill")).toBeNull();
    expect(dd.querySelector(".rank-bar-dot")).not.toBeNull();
  });

  it("打ち切ったときは「（目安）最終順位は…」", () => {
    render(<ClubDetail data={pending()} club={club("c05")} rankRange={{ best: 1, worst: 14, estimated: true }} />);
    expect(within(item()).getByRole("definition").querySelector("p")!.textContent).toBe(
      "（目安）最終順位は 1〜14位のどこか（今は 5位）",
    );
  });

  it("全試合が終わったシーズンでは「最終順位 2位」と丸だけ", () => {
    const done = season(["a", "b", "c"], [match(1, "a", "c", [3, 0]), match(2, "b", "c", [1, 0])]);
    render(<ClubDetail data={done} club={club("b")} rankRange={computeRankRange(done, "b")} />);
    const dd = within(item()).getByRole("definition");
    expect([...dd.querySelectorAll("p")].map((p) => p.textContent)).toEqual(["最終順位 2位"]);
    expect(dd.querySelector(".rank-bar-fill")).toBeNull();
    // 3 クラブの 2 位 → (2-1)/(3-1) = 50%
    expect((dd.querySelector(".rank-bar-dot") as HTMLElement).style.left).toBe("50%");
    expect(document.body.textContent).not.toMatch(forbidden);
  });

  it("消化済みの試合が無いときは丸と「（今は…）」を出さない", () => {
    const empty = season(["a", "b", "c"], [match(1, "a", "b"), match(1, "b", "c")]);
    render(<ClubDetail data={empty} club={club("a")} rankRange={{ best: 1, worst: 3, estimated: false }} />);
    const dd = within(item()).getByRole("definition");
    expect(dd.querySelector("p")!.textContent).toBe("最終順位は 1〜3位のどこか");
    expect(dd.querySelector(".rank-bar-dot")).toBeNull();
  });
});
