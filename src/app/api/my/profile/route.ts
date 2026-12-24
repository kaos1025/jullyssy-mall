import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

const PROFILE_FIELDS = "email, name, phone, grade, point, created_at"

export const GET = async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "로그인이 필요합니다" }, { status: 401 })
  }

  const { data, error } = await supabase
    .from("profiles")
    .select(PROFILE_FIELDS)
    .eq("id", user.id)
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data)
}

export const PATCH = async (request: NextRequest) => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "로그인이 필요합니다" }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "잘못된 요청입니다" }, { status: 400 })
  }

  // 이름·연락처만 수정 허용 (point/grade 등 임의 필드 차단)
  const updates: { name?: string | null; phone?: string | null } = {}
  if ("name" in body) {
    const name = typeof body.name === "string" ? body.name.trim() : ""
    if (!name || name.length > 50) {
      return NextResponse.json(
        { error: "이름은 1~50자로 입력해주세요" },
        { status: 400 }
      )
    }
    updates.name = name
  }
  if ("phone" in body) {
    const phone =
      typeof body.phone === "string" ? body.phone.trim() : ""
    if (phone && !/^[0-9-]{9,15}$/.test(phone)) {
      return NextResponse.json(
        { error: "연락처 형식이 올바르지 않습니다" },
        { status: 400 }
      )
    }
    updates.phone = phone || null
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { error: "수정할 항목이 없습니다" },
      { status: 400 }
    )
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(updates)
    .eq("id", user.id)
    .select(PROFILE_FIELDS)
    .single()

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data)
}
