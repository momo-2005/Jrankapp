import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

/** `/robots.txt`（spec 4 章「全画面共通：検索エンジン向けの情報」。AC118） */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
