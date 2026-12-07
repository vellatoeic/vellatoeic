import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/config";
import { PUBLIC_PATHS } from "@/lib/seo";
import { TOUR_OPEN, TOUR_PATHS } from "@/lib/tourOpen";

// 검색에 알려 줄 공개 페이지 목록
export default function sitemap(): MetadataRoute.Sitemap {
  // 벨라토익 둘러보기는 도입 스위치를 켠 뒤에만 알려요
  return [...PUBLIC_PATHS, ...(TOUR_OPEN ? TOUR_PATHS : [])].map((path) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    changeFrequency: path === "/" || path === "/about" ? "weekly" : "monthly",
    priority: path === "/" ? 1 : path === "/about" ? 0.9 : 0.7,
  }));
}
