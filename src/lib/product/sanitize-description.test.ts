import { describe, it, expect } from "vitest"
import {
  sanitizeDescriptionHtml,
  stripNaverOnlyContent,
} from "@/lib/product/sanitize-description"

describe("stripNaverOnlyContent", () => {
  it("스마트스토어 링크를 배너 이미지째 제거한다", () => {
    const html =
      '<div><a href="https://smartstore.naver.com/jullyssy/products/123">' +
      '<img src="https://example.com/banner.jpg" alt="배너"></a>' +
      '<p>상품 설명 본문</p></div>'
    const result = stripNaverOnlyContent(html)
    expect(result).not.toContain("smartstore.naver.com")
    expect(result).not.toContain("banner.jpg")
    expect(result).toContain("상품 설명 본문")
  })

  it("알림받기 쿠폰·스토어찜 문구 블록을 제거한다", () => {
    const html =
      "<div><p>알림 받기 1,000원 할인쿠폰 받아가세요</p>" +
      "<p>스토어찜하고 소식 받아보세요</p>" +
      "<p>소재: 폴리에스터 100%</p></div>"
    const result = stripNaverOnlyContent(html)
    expect(result).not.toContain("알림 받기")
    expect(result).not.toContain("스토어찜")
    expect(result).toContain("소재: 폴리에스터 100%")
  })

  it("네이버페이 적립·톡톡 문의 문구를 제거한다", () => {
    const html =
      "<div><p>리뷰 작성 시 네이버페이 포인트 적립</p>" +
      "<p>궁금한 점은 톡톡 문의 주세요</p><p>사이즈 안내</p></div>"
    const result = stripNaverOnlyContent(html)
    expect(result).not.toContain("네이버페이")
    expect(result).not.toContain("톡톡")
    expect(result).toContain("사이즈 안내")
  })

  it("이미지가 든 큰 컨테이너는 문구가 섞여 있어도 깨지 않는다", () => {
    const html =
      '<div class="se-component"><img src="https://example.com/a.jpg">' +
      "<p>착용 컷입니다. 스토어찜 안내가 같은 컨테이너에 있어도 이미지는 보존</p></div>"
    const result = stripNaverOnlyContent(html)
    expect(result).toContain("a.jpg")
  })

  it("일반 링크와 본문은 보존한다", () => {
    const html =
      '<p><a href="https://jullyssy.shop/guide">쇼핑가이드</a>를 확인하세요</p>'
    const result = stripNaverOnlyContent(html)
    expect(result).toContain("https://jullyssy.shop/guide")
    expect(result).toContain("쇼핑가이드")
  })

  it("오프라인 매장 안내(지도·영업시간·주차)를 제거한다", () => {
    const html =
      "<div><p>착용 컷 설명</p>" +
      "<p>상가 건물 내에 지하주차장 이용 가능합니다.</p>" +
      '<img src="https://simg.pstatic.net/static.map/image?center=1,2">' +
      "<p>영업 시간 안내</p>" +
      "<p>평일 pm 12: 00 ~ pm 07</p>" +
      "<p>토요일 am 11 ~ pm 06</p>" +
      "<p>일요일은 랜덤으로 쉽니다.</p></div>"
    const result = stripNaverOnlyContent(html)
    expect(result).toContain("착용 컷 설명")
    expect(result).not.toContain("지하주차장")
    expect(result).not.toContain("static.map")
    expect(result).not.toContain("영업 시간")
    expect(result).not.toContain("pm 12")
    expect(result).not.toContain("랜덤으로 쉽니다")
  })

  it("무료배송 상품은 FAQ 배송비 문구를 무료배송으로 정정한다", () => {
    const html =
      "<p>A. 통상 영업일 1~3일 이내 출고됩니다. " +
      "배송비는 기본 3,500원이며 4만원 이상 구매 시 무료입니다. " +
      "제주·도서산간 지역은 추가 배송비 6,000원이 부과됩니다.</p>"
    const free = stripNaverOnlyContent(html, { freeShipping: true })
    expect(free).toContain("이 상품은 무료배송입니다.")
    expect(free).not.toContain("기본 3,500원")
    expect(free).toContain("추가 배송비 6,000원")

    const paid = stripNaverOnlyContent(html)
    expect(paid).toContain("기본 3,500원이며 4만원 이상 구매 시 무료입니다.")
  })
})

describe("sanitizeDescriptionHtml", () => {
  it("null/빈 문자열은 그대로 통과한다", () => {
    expect(sanitizeDescriptionHtml(null)).toBeNull()
    expect(sanitizeDescriptionHtml(undefined)).toBeNull()
    expect(sanitizeDescriptionHtml("")).toBe("")
  })

  it("script와 이벤트 핸들러를 제거하고 se-* 표현은 보존한다", () => {
    const html =
      '<div class="se-text" style="color:red" onclick="alert(1)">' +
      "<script>alert(1)</script><p>본문</p></div>"
    const result = sanitizeDescriptionHtml(html) ?? ""
    expect(result).not.toContain("<script")
    expect(result).not.toContain("onclick")
    expect(result).toContain("se-text")
    expect(result).toContain("본문")
  })

  it("정제와 sanitize를 함께 적용한다", () => {
    const html =
      '<div><a href="https://m.smartstore.naver.com/jullyssy">스토어찜</a>' +
      "<p>정상 본문</p></div>"
    const result = sanitizeDescriptionHtml(html) ?? ""
    expect(result).not.toContain("smartstore")
    expect(result).not.toContain("스토어찜")
    expect(result).toContain("정상 본문")
  })
})
