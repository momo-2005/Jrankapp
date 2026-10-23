import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CategoryView } from "@/components/CategoryView";
import { seasonFor } from "./uiFixture";

const linesIn = (container: HTMLElement) =>
  [...container.querySelectorAll(".club-line")]
    .map((el) => [...el.classList].find((c) => c.startsWith("club-line-"))!.replace("club-line-", ""))
    .sort();

// AC12：略称を押すとチェックが切り替わり、詳細ページへは「→」（読み上げ名「{クラブ名}の詳細」）から遷移する
describe("AC12 クラブ選択パネル", () => {
  const data = seasonFor("j1");

  it("略称を押すとチェックが切り替わり、線が消える・戻る", () => {
    const { container } = render(<CategoryView data={data} />);
    const panel = screen.getByRole("group", { name: "表示するクラブ" });
    const checkbox = within(panel).getByRole("checkbox", { name: "J1BB クラブを表示" });

    fireEvent.click(within(panel).getByText("J1BB"));
    expect(checkbox).not.toBeChecked();
    expect(linesIn(container)).not.toContain("j1bb");

    fireEvent.click(within(panel).getByText("J1BB"));
    expect(checkbox).toBeChecked();
    expect(linesIn(container)).toContain("j1bb");
  });

  it("略称はリンクではなく、詳細ページへは「→」のリンクから行く", () => {
    render(<CategoryView data={data} />);
    const panel = screen.getByRole("group", { name: "表示するクラブ" });
    expect(within(panel).getByText("J1BB").closest("a")).toBeNull();

    const link = within(panel).getByRole("link", { name: "J1BB クラブの詳細" });
    expect(link).toHaveAttribute("href", "/j1/clubs/j1bb");
    expect(link).toHaveTextContent("→");
    expect(within(panel).getAllByRole("link")).toHaveLength(data.clubs.length);
  });
});
