import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

vi.mock("@/lib/api-helpers/withRateLimit", () => ({
  withRateLimit: (_limiter: unknown, handler: unknown) => handler,
}))
vi.mock("@/lib/rate-limit/limiters", () => ({ authLimiter: null }))

import { GET } from "./route"

const makeRequest = (authorization?: string) =>
  new Request("https://jullyssy.shop/api/auth/naver/userinfo", {
    headers: authorization ? { authorization } : {},
  })

const naverOk = (response: Record<string, unknown>) => ({
  ok: true,
  status: 200,
  json: async () => ({ resultcode: "00", message: "success", response }),
})

describe("GET /api/auth/naver/userinfo", () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal("fetch", fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("토큰이 없으면 401을 반환하고 네이버를 호출하지 않는다", async () => {
    const res = await GET(makeRequest())
    expect(res.status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("Bearer 형식이 아니면 401을 반환한다", async () => {
    const res = await GET(makeRequest("Token abc"))
    expect(res.status).toBe(401)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("네이버 프로필을 표준 userinfo 형태로 변환한다", async () => {
    fetchMock.mockResolvedValue(
      naverOk({
        id: "naver-user-1",
        email: "user@example.com",
        name: "홍길동",
        profile_image: "https://example.com/p.jpg",
      }),
    )

    const res = await GET(makeRequest("Bearer naver-token"))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      sub: "naver-user-1",
      email: "user@example.com",
      email_verified: true,
      name: "홍길동",
      picture: "https://example.com/p.jpg",
    })
    expect(fetchMock).toHaveBeenCalledWith(
      "https://openapi.naver.com/v1/nid/me",
      expect.objectContaining({
        headers: { Authorization: "Bearer naver-token" },
      }),
    )
  })

  it("이름·프로필 사진이 없으면 해당 필드를 생략한다", async () => {
    fetchMock.mockResolvedValue(
      naverOk({ id: "naver-user-2", email: "user2@example.com" }),
    )

    const res = await GET(makeRequest("Bearer naver-token"))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      sub: "naver-user-2",
      email: "user2@example.com",
      email_verified: true,
    })
  })

  it("이메일이 없으면 403으로 가입을 막는다", async () => {
    fetchMock.mockResolvedValue(naverOk({ id: "naver-user-3", name: "홍길동" }))

    const res = await GET(makeRequest("Bearer naver-token"))
    expect(res.status).toBe(403)
    expect((await res.json()).error).toBe("email_required")
  })

  it("네이버가 토큰을 거부하면 401을 반환한다", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401, json: async () => ({}) })

    const res = await GET(makeRequest("Bearer bad-token"))
    expect(res.status).toBe(401)
  })

  it("네이버 resultcode가 성공이 아니면 502를 반환한다", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ resultcode: "024", message: "Authentication failed" }),
    })

    const res = await GET(makeRequest("Bearer naver-token"))
    expect(res.status).toBe(502)
  })

  it("네이버 호출이 실패하면 502를 반환한다", async () => {
    fetchMock.mockRejectedValue(new Error("network"))

    const res = await GET(makeRequest("Bearer naver-token"))
    expect(res.status).toBe(502)
  })
})
