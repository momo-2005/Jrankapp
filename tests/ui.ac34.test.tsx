import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ClubDetail } from "@/components/ClubDetail";
import { club, match, season } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));

// AC34：残り日程の難しさ（削除）
describe("AC34 残り日程の難しさ（削除）", () => {
  it("残りの試合があっても、残り日程の難しさは出ない", () => {
    const data = season(["a", "b", "c"], [
      match(1, "a", "b", [2, 0]),
      match(2, "a", "c"),
      match(3, "b", "a", undefined, "postponed"),
    ]);
    const { container } = render(<ClubDetail data={data} club={club("a")} />);
    expect(screen.queryByText("残り日程の難しさ")).toBeNull();
    expect(container.textContent).not.toMatch(/相手の平均順位|番目に楽|残り試合はありません/);
  });

  it("残りの試合が 0 のクラブでも出ない", () => {
    const data = season(["a", "b"], [match(1, "a", "b", [1, 0])]);
    const { container } = render(<ClubDetail data={data} club={club("a")} />);
    expect(container.textContent).not.toMatch(/残り日程の難しさ|残り試合はありません/);
  });
});
