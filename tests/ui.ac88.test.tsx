import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import NotFound, { metadata } from "@/app/not-found";

// AC88：404 ページ（HTTP 404・ヘッダーのナビゲーション・フッターはルートの layout が出す。AC133）
describe("AC88 404 ページ", () => {
  it("見出し・説明・J1 と比較へのリンクが出る", () => {
    render(<NotFound />);

    expect(screen.getByRole("heading", { level: 1, name: "ページが見つかりません" })).toBeInTheDocument();
    expect(
      screen.getByText("URL が間違っているか、ページが移動・削除された可能性があります。"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "J1 の順位推移を見る" })).toHaveAttribute("href", "/j1");
    expect(screen.getByRole("link", { name: "データを比較" })).toHaveAttribute("href", "/compare");
  });

  it("404 の本文には検索窓を置かない（検索窓はヘッダーにある）", () => {
    render(<NotFound />);
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("<title> は「ページが見つかりません｜TableTrace」", () => {
    expect(metadata.title).toBe("ページが見つかりません｜TableTrace");
  });
});
