import type { NextConfig } from "next";
import { SEASON } from "./lib/config";
import { CUPS } from "./lib/cups";
import { CUP_IDS } from "./lib/types";

// Cache Components は使わない。ページはビルド時に data/*.json から静的生成するだけで、
// 有効にすると静的な外枠を先にストリーミングするため、存在しない URL でも
// ステータスが 200 のまま 404 ページが返ってしまう（spec AC7 は 404 を求める）
const nextConfig: NextConfig = {
  // 現行シーズンを /seasons/ の下で指定されたら、今までどおりの URL へ（spec 4 章）
  async redirects() {
    return [
      { source: `/seasons/${SEASON}/:path*`, destination: "/:path*", permanent: false },
      // 一覧のページは置かず、開いたらすぐ試合が見えるよう天皇杯の現行シーズンの画面 6 へ（spec 4 章「`/cups`」）
      { source: "/cups", destination: "/cups/emperors", permanent: false },
      // カップ戦の現行シーズンを /seasons/ の下で指定されたら /cups/{cupId} へ（spec 4 章 画面 6）
      ...CUP_IDS.map((cup) => ({
        source: `/cups/${cup}/seasons/${CUPS[cup].currentSeason}`,
        destination: `/cups/${cup}`,
        permanent: false,
      })),
    ];
  },
};

export default nextConfig;
