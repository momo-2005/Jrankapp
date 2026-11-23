import type { Metadata } from "next";
import Link from "next/link";
import { CompareSidebarLayout } from "@/components/CompareSidebarLayout";
import { getCupData } from "@/lib/cupData";
import { CUPS } from "@/lib/cups";
import { cupPath, cupSeasons } from "@/lib/cupView";
import { seasonLabel } from "@/lib/seasons";
import { CUP_IDS } from "@/lib/types";

export const metadata: Metadata = { title: "カップ戦｜TableTrace" };

/** カップ戦の一覧ページ（spec 4 章「カップ戦の一覧ページ `/cups`」） */
export default function CupsPage() {
  return (
    <CompareSidebarLayout compareCurrent={false} cupsCurrent>
      <div className="page-head">
        <h1>カップ戦</h1>
      </div>
      {CUP_IDS.map((cup) => (
        <section key={cup} className="cups-index-item" aria-labelledby={`cups-${cup}`}>
          <h2 id={`cups-${cup}`}>{CUPS[cup].label}</h2>
          <ul className="cups-index-seasons">
            {/* データのあるシーズンだけ（取り込みに失敗したシーズンへの 404 のリンクを出さない） */}
            {cupSeasons(cup)
              .filter((season) => getCupData(cup, season))
              .map((season) => (
                <li key={season}>
                  <Link href={cupPath(cup, season)}>
                    {season === CUPS[cup].currentSeason ? `${seasonLabel(season)}（今季）` : seasonLabel(season)}
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </CompareSidebarLayout>
  );
}
