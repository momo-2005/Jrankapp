import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
import { listSitePaths } from "@/lib/sitePaths";

/** `/sitemap.xml`（spec 4 章「全画面共通：検索エンジン向けの情報」。AC119） */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return listSitePaths().map((path) => ({ url: `${base}${path}` }));
}
