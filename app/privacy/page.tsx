import type { Metadata } from "next";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { descriptionMetadata, PRIVACY_DESCRIPTION } from "@/lib/pageDescriptions";
import { REPORT_FORM_URL } from "@/lib/site";
import { canonicalMetadata } from "@/lib/canonical";

export const metadata: Metadata = {
  title: "プライバシーポリシー｜TableTrace",
  ...descriptionMetadata(PRIVACY_DESCRIPTION),
  ...canonicalMetadata("/privacy"),
};

/** プライバシーポリシー（spec 4 章「プライバシーポリシー `/privacy`」。AC123） */
export default function PrivacyPage() {
  return (
    // サイドバーは画面 4 と同じ中身で、どの項目も今いるページにはしない
    <CompareSidebarLayout compareCurrent={false}>
      <div className="privacy">
        <h1>プライバシーポリシー</h1>
        <h2>運営者</h2>
        <p>TableTrace 運営</p>
        <h2>アクセス解析</h2>
        <p>
          サイトの改善のため、Vercel Web Analytics
          を使って、見られたページ・参照元・国・端末の種類・ブラウザなどを、個人を特定しない形で集計します。Cookie
          は使いません。
        </p>
        <h2>ブラウザへの保存</h2>
        <p>
          お気に入りクラブとテーマ（ライト /
          ダーク）の設定を、お使いのブラウザの中（localStorage）に保存します。また、最後に開いたカテゴリと表示の条件を、そのタブを閉じるまでの間だけ（sessionStorage）保存します。どちらもサーバーには送りません。ブラウザのサイトデータを削除すると消えます。
        </p>
        <h2>個人情報</h2>
        <p>
          会員登録やログインは無く、名前やメールアドレスなどを集めることはありません。誤りの報告・お問い合わせのフォームに書かれた内容は、データの確認と修正、お問い合わせへの対応にだけ使います。
        </p>
        <h2>外部のサービス</h2>
        <p>
          試合のデータは TheSportsDB、サイトの公開は Vercel、誤りの報告・お問い合わせは Google フォームを使っています。
        </p>
        <h2>お問い合わせ</h2>
        <p>
          「
          <a href={REPORT_FORM_URL} target="_blank" rel="noopener noreferrer">
            誤りの報告・お問い合わせ
          </a>
          」のフォームからお送りください。
        </p>
        <h2>改定</h2>
        <p>内容を変えるときは、このページを更新します。</p>
        <p className="privacy-date">制定日：2026年12月3日</p>
      </div>
    </CompareSidebarLayout>
  );
}
