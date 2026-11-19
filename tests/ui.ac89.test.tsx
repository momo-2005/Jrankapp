import { fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ErrorPage from "@/app/error";
import GlobalError from "@/app/global-error";

const SECRET = "secret-detail";

beforeEach(() => {
  // エラーをコンソールに残すのは仕様どおり。テストの出力を汚さないように黙らせる
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

// AC89：エラーページ
describe("AC89 エラーページ", () => {
  it("見出し・説明・ボタン・J1 へのリンクが出て、エラーの中身は出ない", () => {
    const { container } = render(<ErrorPage error={new Error(SECRET)} retry={() => {}} />);

    expect(screen.getByRole("heading", { level: 1, name: "エラーが発生しました" })).toBeInTheDocument();
    expect(screen.getByText("時間をおいて、もう一度お試しください。")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "もう一度読み込む" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "J1 の順位推移を見る" })).toHaveAttribute("href", "/j1");
    expect(container.textContent).not.toContain(SECRET);
    expect(document.body.textContent).not.toContain(SECRET);
  });

  it("<title> は「エラーが発生しました｜TableTrace」", () => {
    render(<ErrorPage error={new Error(SECRET)} retry={() => {}} />);
    expect(document.title).toBe("エラーが発生しました｜TableTrace");
  });

  it("「もう一度読み込む」を押すと retry が 1 回呼ばれる", () => {
    const retry = vi.fn();
    render(<ErrorPage error={new Error(SECRET)} retry={retry} />);

    fireEvent.click(screen.getByRole("button", { name: "もう一度読み込む" }));

    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("global-error も <html lang=\"ja\"> の中に同じ見出し・説明・ボタン・リンクを出す", () => {
    const html = renderToStaticMarkup(<GlobalError error={new Error(SECRET)} retry={() => {}} />);

    expect(html).toMatch(/^<html lang="ja">/);
    expect(html).toContain("<title>エラーが発生しました｜TableTrace</title>");
    expect(html).toContain("<h1>エラーが発生しました</h1>");
    expect(html).toContain("時間をおいて、もう一度お試しください。");
    expect(html).toContain("もう一度読み込む</button>");
    expect(html).toMatch(/<a href="\/j1"[^>]*>J1 の順位推移を見る<\/a>/);
    expect(html).not.toContain(SECRET);
  });
});
