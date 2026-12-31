import { render, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CategoryPageBody } from "@/components/CategoryPageBody";
import { getPastSeason, getSeason } from "@/lib/data";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

const head = (container: HTMLElement) => container.querySelector<HTMLElement>(".category-page .page-top > .page-head")!;

describe("AC126 画面 1 の見出し", () => {
  it("/j1 の見出しは「J1 2026–27 勝ち点・順位推移」", () => {
    window.history.replaceState(null, "", "/j1");
    const { container } = render(<CategoryPageBody data={getSeason("j1")} />);
    expect(within(head(container)).getByRole("heading", { level: 1 }).textContent).toBe("J1 2026–27 勝ち点・順位推移");
  });

  it("/seasons/2025/j2 の見出しは「J2 2025 勝ち点・順位推移」", () => {
    window.history.replaceState(null, "", "/seasons/2025/j2");
    const { container } = render(<CategoryPageBody data={getPastSeason("2025", "j2")!} />);
    expect(within(head(container)).getByRole("heading", { level: 1 }).textContent).toBe("J2 2025 勝ち点・順位推移");
  });

  it("見出しの右のシーズン選択と共有のボタンは今までどおり", () => {
    window.history.replaceState(null, "", "/j1");
    const { container } = render(<CategoryPageBody data={getSeason("j1")} />);
    const tools = head(container).querySelector<HTMLElement>(".page-head-tools")!;
    expect(within(tools).getByRole("combobox")).toBeTruthy();
    expect(within(tools).getByRole("button", { name: "共有" })).toBeTruthy();
  });
});
