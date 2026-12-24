"use client"

import { useState, useEffect } from "react"
import { Loader2, Coins } from "lucide-react"

const MyPointsPage = () => {
  const [point, setPoint] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchPoint = async () => {
      const res = await fetch("/api/my/profile")
      const data = await res.json()
      if (!data.error) setPoint(data.point ?? 0)
      setLoading(false)
    }
    fetchPoint()
  }, [])

  return (
    <div className="space-y-6">
      <h2 className="text-lg font-bold">포인트</h2>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-4 max-w-md">
          <div className="rounded-lg border p-6 flex items-center gap-4">
            <Coins className="h-8 w-8 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">보유 포인트</p>
              <p className="text-2xl font-bold">
                {(point ?? 0).toLocaleString()}P
              </p>
            </div>
          </div>
          <ul className="text-sm text-muted-foreground space-y-1 list-disc pl-5">
            <li>포인트는 1,000P 이상부터 사용할 수 있습니다.</li>
            <li>주문 금액의 최대 50%까지 사용할 수 있습니다.</li>
            <li>구매 확정 시 포인트가 적립됩니다.</li>
          </ul>
        </div>
      )}
    </div>
  )
}

export default MyPointsPage
