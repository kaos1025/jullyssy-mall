// 상세설명 HTML sanitize — 렌더 출력 경계 방어(XSS 하드닝).
//
// products.description은 네이버 SmartEditor ONE(se-*) HTML이라 dangerouslySetInnerHTML로
// 렌더된다. 외부(준신뢰) HTML이므로 script/이벤트핸들러/위험 URL을 제거한다.
//
// 원칙: 방금 머지한 se-* 스코프 CSS 렌더를 깨지 않도록 "위험한 것만 제거, 표현은 최대 보존".
//   - 보존: se-* 클래스(class), 인라인 스타일(색/배경/정렬/줄높이), 이미지, font color, 표/리스트 구조
//   - 제거: <script>/<iframe>/<object>/<embed>/<form> 등 + on* 핸들러 + javascript: URL
//
// DB는 불변 — 저장 원본(description/description_raw)은 그대로 두고 읽기 시에만 정화한다.

import sanitizeHtml from "sanitize-html"
import { parse, type HTMLElement } from "node-html-parser"

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "div", "span", "p", "br", "hr", "a", "img", "font",
    "strong", "b", "em", "i", "u", "s", "del", "mark", "small", "sub", "sup",
    "ul", "ol", "li", "dl", "dt", "dd",
    "table", "thead", "tbody", "tfoot", "tr", "td", "th", "caption", "colgroup", "col",
    "h1", "h2", "h3", "h4", "h5", "h6",
    "blockquote", "figure", "figcaption", "section", "article",
  ],
  allowedAttributes: {
    "*": ["class", "style", "id", "align"],
    a: ["href", "target", "rel", "name"],
    img: ["src", "alt", "title", "width", "height", "loading"],
    font: ["color", "face", "size"],
    td: ["colspan", "rowspan", "width", "height"],
    th: ["colspan", "rowspan", "width", "height"],
    col: ["span", "width"],
  },
  // se-* 클래스/인라인 스타일은 값 제한 없이 보존(allowedClasses/allowedStyles 미설정).
  allowedSchemes: ["http", "https", "data", "mailto"],
  allowedSchemesByTag: { img: ["http", "https", "data"] },
  // 비허용 태그는 제거하되 텍스트 자식은 보존(unwrap) — <font> 등 텍스트 손실 방지.
  disallowedTagsMode: "discard",
}

// 스마트스토어 복사본 상세에 섞인 네이버 전용 안내/링크 제거.
// 자사몰에는 없는 혜택(알림받기 쿠폰·스토어찜 등)과 스마트스토어로 빠져나가는
// 링크를 렌더 시점에 걷어낸다. DB 원본은 건드리지 않는다.
const NAVER_ONLY_PATTERNS: RegExp[] = [
  /알림\s*받기/,
  /스토어\s*찜/,
  /네이버\s*플러스\s*멤버십/,
  /네이버페이[^<]{0,30}(포인트|적립)/,
  /톡톡\s*(문의|상담)/,
  // 오프라인 매장 안내 블록 (스마트스토어 상세 하단에 섞여 들어온 것).
  // 온라인 자사몰 상품 상세에서는 지도·영업시간·주차 안내가 구매 정보가 아니다.
  /영업\s*시간\s*안내/,
  /지하\s*주차장/,
  /주차장\s*이용\s*가능/,
  /^(평일|토요일|일요일|공휴일)\s*.{0,30}(am|pm|오전|오후)\s*\d/i,
  /일요일은.{0,20}(쉽니다|휴무)/,
]

// 무료배송 상품의 FAQ 배송비 문구 정정.
// 임포트 후 붙인 FAQ 템플릿은 기본 정책(3,500원·4만원 이상 무료)이라,
// 이미 무료배송인 상품에서는 상단 "무료배송" 안내와 어긋나 보인다.
const GENERIC_SHIPPING_FEE_SENTENCE =
  "배송비는 기본 3,500원이며 4만원 이상 구매 시 무료입니다."
const FREE_SHIPPING_SENTENCE = "이 상품은 무료배송입니다."

const NAVER_STORE_HOSTS = [
  "smartstore.naver.com",
  "brand.naver.com",
  "shopping.naver.com",
]

const isNaverStoreHref = (href: string): boolean => {
  try {
    const url = new URL(href, "https://jullyssy.shop")
    return NAVER_STORE_HOSTS.some(
      (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
    )
  } catch {
    return false
  }
}

const elementDepth = (el: HTMLElement): number => {
  let depth = 0
  let current: HTMLElement | null = el
  while (current?.parentNode) {
    depth += 1
    current = current.parentNode as HTMLElement
  }
  return depth
}

export interface StripNaverOnlyOptions {
  /** 이 상품 자체가 무료배송인지 (free_shipping 플래그 또는 4만원 이상). */
  freeShipping?: boolean
}

export const stripNaverOnlyContent = (
  html: string,
  options?: StripNaverOnlyOptions,
): string => {
  const source = options?.freeShipping
    ? html.replaceAll(GENERIC_SHIPPING_FEE_SENTENCE, FREE_SHIPPING_SENTENCE)
    : html
  const root = parse(source)

  // 1) 스마트스토어 링크는 배너 이미지 포함 통째로 제거 (트래픽 유출 차단)
  for (const anchor of root.querySelectorAll("a")) {
    const href = anchor.getAttribute("href") ?? ""
    if (isNaverStoreHref(href)) anchor.remove()
  }

  // 1-1) 네이버 지도 이미지(오프라인 매장 위치) 제거
  for (const img of root.querySelectorAll("img")) {
    const src = img.getAttribute("src") ?? ""
    if (src.includes("simg.pstatic.net/static.map")) img.remove()
  }

  // 2) 네이버 전용 혜택 문구는 가장 안쪽 블록부터 제거.
  //    이미지가 든 큰 컨테이너는 건드리지 않아 상세 본문을 깨지 않는다.
  const candidates = root
    .querySelectorAll("p, div, span, li, td, th, a, font, strong, b")
    .sort((a, b) => elementDepth(b) - elementDepth(a))
  for (const el of candidates) {
    if (!el.parentNode) continue // 이미 제거된 서브트리
    const text = el.text.replace(/\s+/g, " ").trim()
    if (!text || text.length > 200) continue
    if (el.querySelector("img")) continue
    if (NAVER_ONLY_PATTERNS.some((pattern) => pattern.test(text))) {
      el.remove()
    }
  }

  return root.toString()
}

/**
 * 상세설명 HTML을 렌더 직전 정화. null/빈 문자열은 그대로 통과(no-op).
 * 정보 손실 최소화 — 위험 태그/속성만 제거하고 se-* 표현은 보존한다.
 */
export function sanitizeDescriptionHtml(
  html: string | null | undefined,
  options?: StripNaverOnlyOptions,
): string | null {
  if (html === null || html === undefined) return null
  if (html === "") return ""
  return sanitizeHtml(stripNaverOnlyContent(html, options), OPTIONS)
}
