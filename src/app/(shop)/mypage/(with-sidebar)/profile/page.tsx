"use client"

import { useState, useEffect } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import dayjs from "dayjs"

interface MyProfile {
  email: string
  name: string | null
  phone: string | null
  grade: string
  point: number
  created_at: string
}

const MyProfilePage = () => {
  const { toast } = useToast()
  const [profile, setProfile] = useState<MyProfile | null>(null)
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const fetchProfile = async () => {
      const res = await fetch("/api/my/profile")
      const data = await res.json()
      if (!data.error) {
        setProfile(data)
        setName(data.name ?? "")
        setPhone(data.phone ?? "")
      }
      setLoading(false)
    }
    fetchProfile()
  }, [])

  const handleSave = async () => {
    setSaving(true)
    const res = await fetch("/api/my/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone }),
    })
    const data = await res.json()
    if (data.error) {
      toast({
        variant: "destructive",
        title: "회원정보 수정 실패",
        description: data.error,
      })
    } else {
      setProfile(data)
      toast({ title: "회원정보가 수정되었습니다" })
    }
    setSaving(false)
  }

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="space-y-6">
        <h2 className="text-lg font-bold">회원정보</h2>
        <p className="text-sm text-muted-foreground">
          회원정보를 불러오지 못했습니다.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold">회원정보</h2>

      <div className="space-y-4 max-w-md">
        <div className="space-y-2">
          <Label htmlFor="profile-email">이메일</Label>
          <Input id="profile-email" value={profile.email} disabled />
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-name">이름</Label>
          <Input
            id="profile-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="이름을 입력해주세요"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-phone">연락처</Label>
          <Input
            id="profile-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="010-0000-0000"
          />
        </div>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground">회원등급</p>
            <p className="font-medium mt-1">{profile.grade}</p>
          </div>
          <div>
            <p className="text-muted-foreground">가입일</p>
            <p className="font-medium mt-1">
              {dayjs(profile.created_at).format("YYYY-MM-DD")}
            </p>
          </div>
        </div>
        <Button onClick={handleSave} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
          저장
        </Button>
      </div>
    </div>
  )
}

export default MyProfilePage
