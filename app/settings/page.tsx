import type { Metadata } from "next";
import { HomeLeagueSettings } from "@/components/HomeLeagueSettings";
import { ThemeSettings } from "@/components/ThemeSettings";
import { canonicalMetadata } from "@/lib/canonical";

export const metadata: Metadata = { title: "設定｜TableTrace", ...canonicalMetadata("/settings") };

/** 設定ページ（spec 4 章「設定ページ `/settings`」）。テーマと、最初に開くリーグ（AC146） */
export default function SettingsPage() {
  return (
    <>
      <div className="settings">
        <h1>設定</h1>
        <section aria-labelledby="settings-display">
          <h2 id="settings-display">表示</h2>
          <ThemeSettings />
        </section>
        <section>
          <HomeLeagueSettings />
        </section>
      </div>
    </>
  );
}
