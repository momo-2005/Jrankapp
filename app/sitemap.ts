import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
import { listSitemapEntries } from "@/lib/sitePaths";

/** `/sitemap.xml`（spec 4 章「全画面共通：検索エンジン向けの情報」。AC119・AC158） */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return listSitemapEntries().map(({ path, lastModified }) =>
    lastModified === undefined ? { url: `${base}${path}` } : { url: `${base}${path}`, lastModified },
  );
}
