"use client"

import { usePathname } from "next/navigation"
import { useEffect, useRef } from "react"
import {
  trackMetaEvent,
  type MetaPixelEvent,
  type MetaPixelParams,
} from "@/lib/meta-pixel"

/**
 * 메타 픽셀 PageView 수집.
 * - NEXT_PUBLIC_META_PIXEL_ID 미설정 시 아무것도 로드/전송하지 않는다.
 * - App Router SPA → pathname 전환마다 PageView 재전송, 같은 경로 중복 방지.
 */
export const MetaPixel = () => {
  const pathname = usePathname()
  const sentPathRef = useRef<string | null>(null)

  useEffect(() => {
    if (sentPathRef.current === pathname) return
    sentPathRef.current = pathname
    trackMetaEvent("PageView")
  }, [pathname])

  return null
}

interface MetaPixelEventTrackerProps {
  event: MetaPixelEvent
  params?: MetaPixelParams
  /** 같은 키로는 한 번만 전송(예: 상품 ID, 주문 ID). */
  dedupeKey: string
  /** true면 sessionStorage에도 기록해 새로고침 시 재전송을 막는다(Purchase용). */
  persistDedupe?: boolean
}

/**
 * 서버 컴포넌트 페이지(상품 상세·주문 완료 등)에서 표준 이벤트를 1회 전송하는 트래커.
 * 픽셀 ID 미설정 시 trackMetaEvent가 no-op이라 그대로 둬도 안전하다.
 */
export const MetaPixelEventTracker = ({
  event,
  params,
  dedupeKey,
  persistDedupe = false,
}: MetaPixelEventTrackerProps) => {
  const sentKeyRef = useRef<string | null>(null)
  // params 객체 identity가 렌더마다 바뀌어도 재전송하지 않도록 ref로 고정
  const paramsRef = useRef(params)
  paramsRef.current = params

  useEffect(() => {
    const key = `${event}:${dedupeKey}`
    if (sentKeyRef.current === key) return
    if (persistDedupe) {
      try {
        if (sessionStorage.getItem(`meta-pixel:${key}`)) return
        sessionStorage.setItem(`meta-pixel:${key}`, "1")
      } catch {
        // 저장 불가 환경이면 ref 가드만으로 진행
      }
    }
    sentKeyRef.current = key
    trackMetaEvent(event, paramsRef.current)
  }, [event, dedupeKey, persistDedupe])

  return null
}
