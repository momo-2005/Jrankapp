import type { NextConfig } from "next";

// Cache Components は使わない。ページはビルド時に data/*.json から静的生成するだけで、
// 有効にすると静的な外枠を先にストリーミングするため、存在しない URL でも
// ステータスが 200 のまま 404 ページが返ってしまう（spec AC7 は 404 を求める）
const nextConfig: NextConfig = {};

export default nextConfig;
