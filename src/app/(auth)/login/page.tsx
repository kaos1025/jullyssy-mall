"use client"

import { Suspense, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { useToast } from "@/hooks/use-toast"

/**
 * 네이버 로그인 버튼 노출 플래그.
 * 네이버 앱 검수 통과 + GoTrue 커스텀 provider(`custom:naver`) 등록이
 * 끝나면 true로 바꿔 배포한다. 그전에는 버튼을 숨긴다
 * (검수 전에는 테스터 계정 외 로그인 불가).
 */
const NAVER_LOGIN_ENABLED = true

const LoginForm = () => {
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirect = searchParams.get("redirect") || "/"
  const { toast } = useToast()

  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      toast({
        variant: "destructive",
        title: "로그인 실패",
        description: error.message,
      })
      setLoading(false)
      return
    }

    router.push(redirect)
    router.refresh()
  }

  const handleSocialLogin = async (
    provider: "kakao" | "google" | "custom:naver",
  ) => {
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      // supabase-js Provider 타입에 커스텀 provider가 없을 수 있어 캐스팅
      provider: provider as "kakao",
      options: {
        redirectTo: `${window.location.origin}/api/auth/callback?redirect=${encodeURIComponent(redirect)}`,
      },
    })

    if (error) {
      toast({
        variant: "destructive",
        title: "소셜 로그인 실패",
        description: error.message,
      })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-center">로그인</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <form onSubmit={handleEmailLogin} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">이메일</Label>
            <Input
              id="email"
              type="email"
              placeholder="이메일을 입력하세요"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">비밀번호</Label>
            <Input
              id="password"
              type="password"
              placeholder="비밀번호를 입력하세요"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "로그인 중..." : "로그인"}
          </Button>
        </form>

        <div className="relative">
          <Separator />
          <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-card px-2 text-xs text-muted-foreground">
            또는
          </span>
        </div>

        <p className="text-center text-sm font-medium text-primary">
          지금 가입하면 5,000원 쿠폰 즉시 지급
        </p>

        <div className="space-y-2">
          <Button
            variant="outline"
            className="w-full bg-[#FEE500] text-[#191919] hover:bg-[#FEE500]/90 border-[#FEE500]"
            onClick={() => handleSocialLogin("kakao")}
          >
            카카오로 시작하기
          </Button>
          {NAVER_LOGIN_ENABLED && (
            <Button
              variant="outline"
              className="w-full bg-[#03C75A] text-white hover:bg-[#03C75A]/90 border-[#03C75A]"
              onClick={() => handleSocialLogin("custom:naver")}
            >
              네이버로 시작하기
            </Button>
          )}
          <Button
            variant="outline"
            className="w-full bg-white text-[#1f1f1f] hover:bg-gray-50 border-gray-300"
            disabled
            aria-describedby="google-unavailable-note"
          >
            <span aria-hidden="true" className="mr-2 font-bold">
              G
            </span>
            Google 로그인 이용 불가
          </Button>
          <p id="google-unavailable-note" className="text-sm text-muted-foreground">
            현재 Google 로그인을 이용할 수 없습니다.
          </p>
        </div>

        <p className="text-center text-sm text-muted-foreground">
          아직 회원이 아니신가요?{" "}
          <Link href="/signup" className="text-primary hover:underline">
            회원가입
          </Link>
        </p>
      </CardContent>
    </Card>
  )
}

const LoginPage = () => {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}

export default LoginPage
