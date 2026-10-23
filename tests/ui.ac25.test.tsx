import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { seasonFor } from "./uiFixture";

const data = seasonFor("j1");
const club = (id: string) => data.clubs.find((c) => c.clubId === id)!;

const recent = () => {
  const summary = screen.getByRole("region", { name: "現在の成績" });
  const dt = within(summary).getByText("直近5試合", { selector: "dt" });
  return dt.nextElementSibling as HTMLElement;
};
const badges = () => within(recent()).getAllByRole("button");
const tooltip = () => screen.queryByRole("tooltip");

// AC25：直近 5 試合の各丸にホバー・フォーカスで「第{節}節 {H/A} {相手} {自得点}–{相手得点}」。
//       タップで開き、もう一度タップ・ほかの場所のタップ・Esc で閉じる。読み上げ名は「{吹き出しの文} {勝/分/負}」
describe("AC25 直近 5 試合の吹き出し", () => {
  it("各丸の読み上げ名は「{吹き出しの文} {勝/分/負}」（CC：1-1 H 分・1-3 A 負・0-0 A 分）", () => {
    render(<ClubDetail data={data} club={club("j1cc")} />);
    expect(badges().map((b) => b.getAttribute("aria-label"))).toEqual([
      "第1節 H J1DD クラブ 1–1 分",
      "第2節 A J1BB クラブ 1–3 負",
      "第3節 A J1AA クラブ 0–0 分",
    ]);
  });

  it("ホームの勝ちは自クラブの得点が先、アウェイの負けも自クラブの得点が先", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ClubDetail data={data} club={club("j1aa")} />);
    await user.hover(badges()[0]);
    expect(tooltip()).toHaveTextContent("第1節 H J1BB クラブ 2–0");
    unmount();

    render(<ClubDetail data={data} club={club("j1bb")} />);
    await user.hover(badges()[0]);
    expect(tooltip()).toHaveTextContent("第1節 A J1AA クラブ 0–2");
  });

  it("ホバーしている間だけ出る", async () => {
    const user = userEvent.setup();
    render(<ClubDetail data={data} club={club("j1cc")} />);
    expect(tooltip()).toBeNull();
    await user.hover(badges()[1]);
    expect(tooltip()).toHaveTextContent("第2節 A J1BB クラブ 1–3");
    await user.unhover(badges()[1]);
    expect(tooltip()).toBeNull();
  });

  it("キーボードでフォーカスすると出て、フォーカスが外れると消える", async () => {
    const user = userEvent.setup();
    render(<ClubDetail data={data} club={club("j1cc")} />);
    // 直接の focus()/blur() は React の act の外なので、描き直しを待つため act で包む
    act(() => badges()[0].focus());
    expect(tooltip()).toHaveTextContent("第1節 H J1DD クラブ 1–1");
    await user.tab();
    expect(tooltip()).toHaveTextContent("第2節 A J1BB クラブ 1–3");
    act(() => badges()[1].blur());
    expect(tooltip()).toBeNull();
  });

  it("フォーカスしたままマウスを乗せて外しても、フォーカスがある間は消えない", async () => {
    const user = userEvent.setup();
    render(<ClubDetail data={data} club={club("j1cc")} />);
    act(() => badges()[0].focus());
    await user.hover(badges()[0]);
    await user.unhover(badges()[0]);
    expect(tooltip()).toHaveTextContent("第1節 H J1DD クラブ 1–1");
  });

  it("タップで開き、もう一度タップで閉じる（タッチ端末のイベント順：mouseenter → focus → click）", () => {
    render(<ClubDetail data={data} club={club("j1cc")} />);
    const b = badges()[2];
    fireEvent.mouseEnter(b);
    fireEvent.focus(b);
    fireEvent.click(b);
    expect(tooltip()).toHaveTextContent("第3節 A J1AA クラブ 0–0");
    fireEvent.click(b);
    expect(tooltip()).toBeNull();
  });

  it("タップで開いた吹き出しは、ほかの場所のタップで閉じる（フォーカスが移らない iOS Safari 相当）", () => {
    render(<ClubDetail data={data} club={club("j1cc")} />);
    fireEvent.mouseEnter(badges()[0]);
    fireEvent.click(badges()[0]);
    fireEvent.mouseLeave(badges()[0]);
    expect(tooltip()).not.toBeNull();
    fireEvent.pointerDown(document.body);
    expect(tooltip()).toBeNull();
  });

  it("Esc で閉じる", async () => {
    const user = userEvent.setup();
    render(<ClubDetail data={data} club={club("j1cc")} />);
    await user.click(badges()[0]);
    expect(tooltip()).not.toBeNull();
    await user.keyboard("{Escape}");
    expect(tooltip()).toBeNull();
  });
});
