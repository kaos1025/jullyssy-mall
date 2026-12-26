// 메타 픽셀(Meta Pixel) 이벤트 전송 헬퍼.
// - 픽셀 ID는 NEXT_PUBLIC_META_PIXEL_ID 환경변수로 받는다(클라이언트 노출).
// - 미설정 시 스크립트 로드·이벤트 전송 모두 하지 않는다(no-op).
// - fbq 스텁 큐를 먼저 심어 fbevents.js 로드 전 호출도 순서대로 전송되게 한다.

export type MetaPixelEvent =
  | "PageView"
  | "ViewContent"
  | "AddToCart"
  | "InitiateCheckout"
  | "Purchase"
  | "CompleteRegistration"

export interface MetaPixelParams {
  content_ids?: string[]
  content_name?: string
  content_type?: string
  value?: number
  currency?: string
  num_items?: number
}

type FbqFunction = {
  (...args: unknown[]): void
  callMethod?: (...args: unknown[]) => void
  queue: unknown[][]
  loaded?: boolean
  version?: string
  push?: FbqFunction
}

declare global {
  interface Window {
    fbq?: FbqFunction
    _fbq?: FbqFunction
  }
}

// 모듈 레벨에서 직접 접근해야 Next.js가 빌드 시점에 번들로 인라인한다
// (NaverAnalytics의 NEXT_PUBLIC_NAVER_ANALYTICS_ID 패턴과 동일).
const META_PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID || undefined

const getPixelId = (): string | undefined => META_PIXEL_ID

let initializedPixelId: string | null = null

/**
 * fbq 스텁과 fbevents.js를 심고 픽셀을 초기화한다.
 * ID 미설정·서버 환경이면 false를 반환하고 아무것도 하지 않는다.
 */
export const ensureMetaPixel = (): boolean => {
  const pixelId = getPixelId()
  if (!pixelId || typeof window === "undefined") return false

  if (!window.fbq) {
    const fbq = ((...args: unknown[]) => {
      if (fbq.callMethod) {
        fbq.callMethod(...args)
      } else {
        fbq.queue.push(args)
      }
    }) as FbqFunction
    fbq.queue = []
    fbq.loaded = true
    fbq.version = "2.0"
    fbq.push = fbq
    window.fbq = fbq
    window._fbq = fbq

    const script = document.createElement("script")
    script.async = true
    script.src = "https://connect.facebook.net/en_US/fbevents.js"
    document.head.appendChild(script)
  }

  if (initializedPixelId !== pixelId) {
    window.fbq("init", pixelId)
    initializedPixelId = pixelId
  }
  return true
}

/** 표준 이벤트 전송. 픽셀 ID 미설정 시 no-op. */
export const trackMetaEvent = (
  event: MetaPixelEvent,
  params?: MetaPixelParams
): void => {
  if (!ensureMetaPixel() || typeof window === "undefined" || !window.fbq) {
    return
  }
  if (params) {
    window.fbq("track", event, params)
  } else {
    window.fbq("track", event)
  }
}
