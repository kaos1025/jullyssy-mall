import { BUSINESS_INFO } from "@/constants/business"
import { RETURN_CONFIG, SHIPPING_CONFIG } from "@/constants/shipping"

// llms.txt — AI 검색/답변 엔진이 사이트 구조와 핵심 정책을 빠르게 파악하도록 돕는 안내.
// 상품 전체 목록은 넣지 않는다(가격·재고는 상품 페이지가 기준). 구조 안내 위주.
export const revalidate = 86400

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || BUSINESS_INFO.siteUrl

const CATEGORIES = [
  { name: "상의", slug: "top" },
  { name: "하의", slug: "bottom" },
  { name: "아우터", slug: "outer" },
  { name: "원피스/세트", slug: "dress" },
  { name: "가방/악세서리", slug: "acc" },
]

export const GET = () => {
  const categoryLines = CATEGORIES.map(
    (cat) => `- [${cat.name}](${SITE_URL}/products?category=${cat.slug})`,
  ).join("\n")

  const body = `# ${BUSINESS_INFO.companyName} (Jullyssy)

> 트렌디한 여성의류를 판매하는 온라인 스토어입니다. 상의, 하의, 아우터, 원피스/세트, 가방/악세서리를 취급합니다.

## 주요 페이지

- [홈](${SITE_URL}/)
- [전체 상품](${SITE_URL}/products)
- [상품 검색](${SITE_URL}/search?q=검색어)
- [쇼핑가이드 (배송·교환·반품 안내)](${SITE_URL}/guide)
- [이용약관](${SITE_URL}/terms)
- [개인정보처리방침](${SITE_URL}/privacy)
- [사이트맵](${SITE_URL}/sitemap.xml)

## 카테고리

${categoryLines}

## 배송 정책

- 배송업체: ${SHIPPING_CONFIG.courier}
- 기본 배송비: ${SHIPPING_CONFIG.baseFee.toLocaleString()}원, ${SHIPPING_CONFIG.freeShippingThreshold.toLocaleString()}원 이상 구매 시 무료배송
- 예상 배송기간: ${SHIPPING_CONFIG.estimatedDays}
- 제주·도서산간 추가 배송비: ${SHIPPING_CONFIG.jejuExtraFee.toLocaleString()}원

## 교환·반품 정책

- 신청 기한: 상품 수령 후 ${RETURN_CONFIG.windowDays}일 이내
- 단순 변심 반품 배송비: ${RETURN_CONFIG.returnShippingFee.toLocaleString()}원 (초도 무료배송 주문은 왕복 ${RETURN_CONFIG.roundTripShippingFee.toLocaleString()}원)
- 상품 하자·오배송의 경우 배송비는 판매자가 부담합니다.

## 고객센터

- 전화: ${BUSINESS_INFO.customerCenter.phoneDisplay} (${BUSINESS_INFO.customerCenter.hours}, ${BUSINESS_INFO.customerCenter.lunch})
- 이메일: ${BUSINESS_INFO.customerCenter.email}

## 참고

- 상품 가격, 재고, 옵션은 수시로 바뀌므로 정확한 정보는 각 상품 페이지에서 확인하세요.
- 네이버 스마트스토어에서도 운영 중입니다: https://smartstore.naver.com/jullyssy
`

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  })
}
