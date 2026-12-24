import { describe, it, expect, vi, beforeEach } from "vitest"
import { NextRequest } from "next/server"

const getUser = vi.fn()
const single = vi.fn()
const updateEq = vi.fn()
const update = vi.fn()

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser },
    from: () => ({
      select: () => ({ eq: () => ({ single }) }),
      update: (values: unknown) => {
        update(values)
        return { eq: updateEq }
      },
    }),
  }),
}))

import { GET, PATCH } from "./route"

const profile = {
  email: "user@example.com",
  name: "홍길동",
  phone: "010-1234-5678",
  grade: "NORMAL",
  point: 1500,
  created_at: "2026-01-01T00:00:00Z",
}

const patchRequest = (body: unknown) =>
  new NextRequest("https://jullyssy.shop/api/my/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })

describe("/api/my/profile", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getUser.mockResolvedValue({ data: { user: { id: "user-1" } } })
    single.mockResolvedValue({ data: profile, error: null })
    updateEq.mockReturnValue({
      select: () => ({ single }),
    })
  })

  it("비로그인 GET은 401", async () => {
    getUser.mockResolvedValue({ data: { user: null } })
    const res = await GET()
    expect(res.status).toBe(401)
  })

  it("로그인 GET은 프로필을 반환한다", async () => {
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual(profile)
  })

  it("PATCH는 이름·연락처만 업데이트한다", async () => {
    const res = await PATCH(
      patchRequest({ name: "김철수", phone: "010-9999-8888", point: 999999 })
    )
    expect(res.status).toBe(200)
    expect(update).toHaveBeenCalledWith({
      name: "김철수",
      phone: "010-9999-8888",
    })
  })

  it("PATCH 빈 이름은 400", async () => {
    const res = await PATCH(patchRequest({ name: "  " }))
    expect(res.status).toBe(400)
    expect(update).not.toHaveBeenCalled()
  })

  it("PATCH 잘못된 연락처는 400", async () => {
    const res = await PATCH(patchRequest({ phone: "abc" }))
    expect(res.status).toBe(400)
    expect(update).not.toHaveBeenCalled()
  })
})
