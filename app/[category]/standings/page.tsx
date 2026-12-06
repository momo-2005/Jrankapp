import { currentSectionRoute } from "@/components/sectionRoute";

// spec 4 章「画面 1：セクションのページ」。置く条件を満たさないカテゴリは 404
const route = currentSectionRoute("standings");
export const dynamicParams = false;
export const generateStaticParams = route.generateStaticParams;
export const generateMetadata = route.generateMetadata;
export default route.Page;
