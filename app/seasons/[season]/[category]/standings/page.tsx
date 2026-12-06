import { pastSectionRoute } from "@/components/sectionRoute";

// spec 4 章「画面 1：セクションのページ」（過去シーズン）。データが無い・置く条件を満たさないものは 404。
// 現行シーズンの /seasons/{SEASON}/... は next.config.ts のリダイレクトで /[category]/... へ送る
const route = pastSectionRoute("standings");
export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
