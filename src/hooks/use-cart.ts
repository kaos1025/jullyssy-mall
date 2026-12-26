import { create } from "zustand"
import type { CartItem } from "@/types"
import { trackMetaEvent } from "@/lib/meta-pixel"

interface CartState {
  items: CartItem[]
  isLoading: boolean

  fetchCart: () => Promise<void>
  addItem: (item: CartItem) => Promise<boolean>
  removeItem: (productOptionId: string) => Promise<void>
  updateQuantity: (productOptionId: string, quantity: number) => Promise<void>
  clearCart: () => void
  getTotal: () => number
  getItemCount: () => number
}

// 비회원 장바구니: 로그인 전에는 localStorage에 보관하고, 로그인 후
// fetchCart가 DB 장바구니로 병합(POST)한 뒤 로컬 사본을 지운다.
// 결제(/checkout)는 미들웨어가 로그인을 요구하므로 비회원 결제는 열리지 않는다.
const GUEST_CART_KEY = "jullyssy-guest-cart"

const loadGuestCart = (): CartItem[] => {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is CartItem =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as CartItem).product_option_id === "string" &&
        typeof (item as CartItem).quantity === "number" &&
        (item as CartItem).quantity > 0,
    )
  } catch {
    return []
  }
}

const saveGuestCart = (items: CartItem[]) => {
  if (typeof window === "undefined") return
  try {
    if (items.length === 0) {
      localStorage.removeItem(GUEST_CART_KEY)
    } else {
      localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items))
    }
  } catch {
    // 저장 공간 부족 등은 무시 — 화면 상태는 유지된다.
  }
}

// fetchCart single-flight 가드: 다중 useUser mount(Header·MobileNav 등)이 동시에
// fetchCart를 호출해도 진행 중인 요청 1건을 공유하도록 in-flight Promise를 보관.
// 완료/실패 모두 finally에서 클리어(영구 잠김 방지). store 모듈 싱글턴 스코프.
let inflightFetch: Promise<void> | null = null

const trackAddToCart = (item: CartItem) => {
  trackMetaEvent("AddToCart", {
    content_ids: [item.product_id],
    content_name: item.product_name,
    content_type: "product",
    value: (item.price + item.extra_price) * item.quantity,
    currency: "KRW",
  })
}

export const useCart = create<CartState>()((set, get) => ({
  items: [],
  isLoading: false,

  fetchCart: async () => {
    // 진행 중 요청이 있으면 그것을 공유 (중복 /api/cart 호출 제거)
    if (inflightFetch) return inflightFetch

    set({ isLoading: true })
    inflightFetch = (async () => {
      try {
        const res = await fetch("/api/cart")
        if (res.status === 401) {
          // 비회원: localStorage 장바구니를 그대로 보여준다.
          set({ items: loadGuestCart(), isLoading: false })
          return
        }
        if (!res.ok) {
          set({ isLoading: false })
          return
        }
        let items = (await res.json()) as CartItem[]

        // 로그인 상태: 비회원 때 담은 상품을 DB 장바구니로 병합한다.
        const guestItems = loadGuestCart()
        if (guestItems.length > 0) {
          const failed: CartItem[] = []
          for (const guestItem of guestItems) {
            try {
              const mergeRes = await fetch("/api/cart", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  product_option_id: guestItem.product_option_id,
                  quantity: guestItem.quantity,
                }),
              })
              if (!mergeRes.ok) failed.push(guestItem)
            } catch {
              failed.push(guestItem)
            }
          }
          saveGuestCart(failed)
          const refetchRes = await fetch("/api/cart")
          if (refetchRes.ok) {
            items = (await refetchRes.json()) as CartItem[]
          }
        }

        set({ items, isLoading: false })
      } catch {
        set({ isLoading: false })
      } finally {
        inflightFetch = null
      }
    })()
    return inflightFetch
  },

  addItem: async (item) => {
    const prev = get().items

    // 낙관적 업데이트
    set((state) => {
      const existing = state.items.find(
        (i) => i.product_option_id === item.product_option_id
      )
      if (existing) {
        return {
          items: state.items.map((i) =>
            i.product_option_id === item.product_option_id
              ? {
                  ...i,
                  quantity: Math.min(
                    i.quantity + item.quantity,
                    item.stock
                  ),
                }
              : i
          ),
        }
      }
      return { items: [...state.items, item] }
    })

    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_option_id: item.product_option_id,
          quantity: item.quantity,
        }),
      })
      if (res.status === 401) {
        // 비회원: localStorage에 보관하고 성공으로 처리한다.
        saveGuestCart(get().items)
        trackAddToCart(item)
        return true
      }
      if (!res.ok) {
        set({ items: prev })
        return false
      }
      trackAddToCart(item)
      return true
    } catch {
      set({ items: prev })
      return false
    }
  },

  removeItem: async (productOptionId) => {
    const prev = get().items

    set((state) => ({
      items: state.items.filter(
        (i) => i.product_option_id !== productOptionId
      ),
    }))

    try {
      const res = await fetch("/api/cart", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_option_id: productOptionId }),
      })
      if (res.status === 401) {
        saveGuestCart(get().items)
        return
      }
      if (!res.ok) set({ items: prev })
    } catch {
      set({ items: prev })
    }
  },

  updateQuantity: async (productOptionId, quantity) => {
    const prev = get().items

    set((state) => ({
      items: state.items.map((i) =>
        i.product_option_id === productOptionId
          ? { ...i, quantity: Math.max(1, Math.min(quantity, i.stock)) }
          : i
      ),
    }))

    try {
      const res = await fetch("/api/cart", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_option_id: productOptionId,
          quantity,
        }),
      })
      if (res.status === 401) {
        saveGuestCart(get().items)
        return
      }
      if (!res.ok) set({ items: prev })
    } catch {
      set({ items: prev })
    }
  },

  clearCart: () => {
    saveGuestCart([])
    set({ items: [] })
  },

  getTotal: () => {
    const { items } = get()
    return items
      .filter((item) => !item.soldout)
      .reduce(
        (sum, item) => sum + (item.price + item.extra_price) * item.quantity,
        0
      )
  },

  getItemCount: () => {
    const { items } = get()
    return items.reduce((sum, item) => sum + item.quantity, 0)
  },
}))

// 구버전 localStorage 키 정리
if (typeof window !== "undefined") {
  localStorage.removeItem("julie-cart")
}
