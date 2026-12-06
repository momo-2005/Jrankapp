import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { isKnownPath } from "@/lib/sitePaths";
import { REPORT_FORM_URL } from "@/lib/site";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => "/privacy" }));

const privacyPage = await import("@/app/privacy/page");
const { SiteHeader } = await import("@/components/SiteHeader");

/** h2 の次の段落の文 */
const bodyOf = (heading: string) => screen.getByRole("heading", { level: 2, name: heading }).nextElementSibling!;

describe("AC123 プライバシーポリシーのページ", () => {
  it("見出しと、小見出しがこの順で出る", () => {
    render(privacyPage.default());
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("プライバシーポリシー");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "運営者",
      "アクセス解析",
      "ブラウザへの保存",
      "個人情報",
      "外部のサービス",
      "お問い合わせ",
      "改定",
    ]);
  });

  it("本文：アクセス解析は Vercel Web Analytics で Cookie を使わない。保存場所は localStorage と sessionStorage", () => {
    render(privacyPage.default());
    expect(bodyOf("アクセス解析").textContent).toContain("Vercel Web Analytics");
    expect(bodyOf("アクセス解析").textContent).toContain("Cookie は使いません");
    expect(bodyOf("ブラウザへの保存").textContent).toContain("localStorage");
    expect(bodyOf("ブラウザへの保存").textContent).toContain("sessionStorage");
    expect(bodyOf("ブラウザへの保存").textContent).toContain("Cookie（jrank_home_league）");
  });

  it.each([
    ["運営者", "TableTrace 運営"],
    [
      "アクセス解析",
      "サイトの改善のため、Vercel Web Analytics を使って、見られたページ・参照元・国・端末の種類・ブラウザなどを、個人を特定しない形で集計します。Cookie は使いません。",
    ],
    [
      "ブラウザへの保存",
      "お気に入りクラブとテーマ（ライト / ダーク）の設定を、お使いのブラウザの中（localStorage）に保存します。また、最後に開いたカテゴリと表示の条件を、そのタブを閉じるまでの間だけ（sessionStorage）保存します。どちらもサーバーには送りません。ブラウザのサイトデータを削除すると消えます。最初に開くリーグの設定は Cookie（jrank_home_league）に保存し、トップページを開いたときの行き先を決めるためだけにサーバーで読みます。",
    ],
    [
      "個人情報",
      "会員登録やログインは無く、名前やメールアドレスなどを集めることはありません。誤りの報告・お問い合わせのフォームに書かれた内容は、データの確認と修正、お問い合わせへの対応にだけ使います。",
    ],
    ["外部のサービス", "試合のデータは TheSportsDB、サイトの公開は Vercel、誤りの報告・お問い合わせは Google フォームを使っています。"],
    ["お問い合わせ", "「誤りの報告・お問い合わせ」のフォームからお送りください。"],
    ["改定", "内容を変えるときは、このページを更新します。"],
  ])("「%s」の本文は仕様の文と一字一句同じ", (heading, text) => {
    render(privacyPage.default());
    expect(bodyOf(heading).textContent).toBe(text);
  });

  it("お問い合わせに REPORT_FORM_URL へのリンク（新しいタブ）があり、制定日が出る", () => {
    render(privacyPage.default());
    const link = bodyOf("お問い合わせ").querySelector("a")!;
    expect(link.getAttribute("href")).toBe(REPORT_FORM_URL);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(screen.getByText("制定日：2026年12月3日")).toBeTruthy();
  });

  it("ヘッダーに検索窓があり、ナビゲーションに aria-current の付いた項目は無い", () => {
    const { container } = render(
      <>
        <SiteHeader />
        {privacyPage.default()}
      </>,
    );
    expect(container.querySelector('.site-header input[type="search"]')).not.toBeNull();
    expect(screen.getByRole("navigation", { name: "サイトのメニュー" }).querySelector("[aria-current]")).toBeNull();
  });

  it("<title> と説明文、知っている URL", () => {
    expect(privacyPage.metadata.title).toBe("プライバシーポリシー｜TableTrace");
    expect(privacyPage.metadata.description).toBe(
      "TableTrace のプライバシーポリシー。アクセス解析とブラウザへの保存について説明します。",
    );
    expect(isKnownPath("/privacy")).toBe(true);
  });
});
