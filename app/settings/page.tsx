import type { Metadata } from "next";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { ThemeSettings } from "@/components/ThemeSettings";

export const metadata: Metadata = { title: "設定｜TableTrace" };

/** 設定ページ（spec 4 章「設定ページ `/settings`」）。最初はテーマだけ */
export default function SettingsPage() {
  return (
    <CompareSidebarLayout compareCurrent={false} settingsCurrent>
      <div className="settings">
        <h1>設定</h1>
        <section aria-labelledby="settings-display">
          <h2 id="settings-display">表示</h2>
          <ThemeSettings />
        </section>
      </div>
    </CompareSidebarLayout>
  );
}
