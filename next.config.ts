import type { NextConfig } from "next";
import { SEASON } from "./lib/config";

// Cache Components は使わない。ページはビルド時に data/*.json から静的生成するだけで、
// 有効にすると静的な外枠を先にストリーミングするため、存在しない URL でも
// ステータスが 200 のまま 404 ページが返ってしまう（spec AC7 は 404 を求める）
const nextConfig: NextConfig = {
  // 現行シーズンを /seasons/ の下で指定されたら、今までどおりの URL へ（spec 4 章）
  async redirects() {
    return [{ source: `/seasons/${SEASON}/:path*`, destination: "/:path*", permanent: false }];
  },
};

export default nextConfig;
