import type { MetadataRoute } from "next"

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"

const DISALLOW = ["/admin", "/api", "/checkout", "/mypage", "/cart"]

// AI 검색/답변 크롤러 명시 허용 (GEO/AEO). 보호 경로는 일반 크롤러와 동일하게 차단.
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "CCBot",
]

const robots = (): MetadataRoute.Robots => ({
  rules: [
    {
      userAgent: "*",
      allow: "/",
      disallow: DISALLOW,
    },
    {
      userAgent: AI_CRAWLERS,
      allow: "/",
      disallow: DISALLOW,
    },
  ],
  sitemap: `${SITE_URL}/sitemap.xml`,
})

export default robots
