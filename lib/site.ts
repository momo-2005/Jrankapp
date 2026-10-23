/**
 * サイトの絶対 URL（spec 4 章「全画面共通：共有」）。
 * NEXT_PUBLIC_SITE_URL → Vercel の本番ドメイン → ローカル の順
 */
export function siteUrl(env: Record<string, string | undefined> = process.env): string {
  if (env.NEXT_PUBLIC_SITE_URL) return env.NEXT_PUBLIC_SITE_URL;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://localhost:3000";
}
