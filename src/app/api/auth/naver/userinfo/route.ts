import { NextResponse } from "next/server"
import { withRateLimit } from "@/lib/api-helpers/withRateLimit"
import { authLimiter } from "@/lib/rate-limit/limiters"

/**
 * 네이버 userinfo 변환 프록시.
 *
 * GoTrue 커스텀 OAuth2 provider(`custom:naver`)의 userinfo_url로 등록된다.
 * 네이버 프로필 API 응답은 `{ resultcode, message, response: {...} }`로
 * 감싸져 있고 최상위 `sub`가 없어 GoTrue가 그대로는 식별하지 못하므로,
 * Bearer 토큰을 네이버에 그대로 전달해 검증받고 표준 형태
 * (`sub`/`email`/`name`/`picture`)로 바꿔 돌려준다.
 *
 * - 토큰·프로필은 로그에 남기지 않는다.
 * - 이메일이 없으면 가입을 진행하지 않는다 (profiles.email NOT NULL).
 * - email_verified: true — 같은 이메일 기존 회원(카카오/이메일)과
 *   자동 병합을 허용하는 정책 (설계 문서 참조).
 */

const NAVER_PROFILE_URL = "https://openapi.naver.com/v1/nid/me"

interface NaverProfileResponse {
  resultcode?: string
  message?: string
  response?: {
    id?: string
    email?: string
    name?: string
    profile_image?: string
  }
}

const errorResponse = (status: number, error: string, description: string) =>
  NextResponse.json(
    { error, error_description: description },
    { status, headers: { "Cache-Control": "no-store" } },
  )

const getHandler = async (request: Request) => {
  const authorization = request.headers.get("authorization")
  const token = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length).trim()
    : ""

  if (!token) {
    return errorResponse(401, "unauthorized", "Bearer token is required")
  }

  let naverResponse: Response
  try {
    naverResponse = await fetch(NAVER_PROFILE_URL, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
  } catch {
    return errorResponse(502, "naver_unreachable", "Failed to reach Naver")
  }

  if (!naverResponse.ok) {
    // 네이버가 토큰을 거부한 경우(401)는 그대로, 그 외는 게이트웨이 오류로.
    const status = naverResponse.status === 401 ? 401 : 502
    return errorResponse(status, "naver_profile_failed", "Naver profile request failed")
  }

  let data: NaverProfileResponse
  try {
    data = (await naverResponse.json()) as NaverProfileResponse
  } catch {
    return errorResponse(502, "naver_profile_failed", "Invalid Naver profile response")
  }

  const profile = data.response
  if (data.resultcode !== "00" || !profile?.id) {
    return errorResponse(502, "naver_profile_failed", "Naver profile request failed")
  }

  if (!profile.email) {
    return errorResponse(
      403,
      "email_required",
      "Email consent is required to sign up",
    )
  }

  return NextResponse.json(
    {
      sub: profile.id,
      email: profile.email,
      email_verified: true,
      ...(profile.name ? { name: profile.name } : {}),
      ...(profile.profile_image ? { picture: profile.profile_image } : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}

export const GET = withRateLimit(authLimiter, getHandler)
