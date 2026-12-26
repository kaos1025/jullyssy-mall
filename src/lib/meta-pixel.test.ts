import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

describe("meta-pixel", () => {
  const appendedScripts: { src?: string }[] = []

  beforeEach(() => {
    vi.resetModules()
    appendedScripts.length = 0
    vi.stubGlobal("window", {})
    vi.stubGlobal("document", {
      createElement: () => ({}),
      head: {
        appendChild: (el: { src?: string }) => appendedScripts.push(el),
      },
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it("픽셀 ID 미설정 시 스크립트 로드·전송 모두 하지 않는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "")
    const { trackMetaEvent, ensureMetaPixel } = await import("./meta-pixel")

    expect(ensureMetaPixel()).toBe(false)
    trackMetaEvent("PageView")

    expect(appendedScripts).toHaveLength(0)
    expect((window as { fbq?: unknown }).fbq).toBeUndefined()
  })

  it("픽셀 ID 설정 시 fbevents.js를 심고 init 후 이벤트를 큐에 쌓는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "1234567890")
    const { trackMetaEvent } = await import("./meta-pixel")

    trackMetaEvent("ViewContent", {
      content_ids: ["p1"],
      value: 45900,
      currency: "KRW",
    })
    trackMetaEvent("PageView")

    expect(appendedScripts).toHaveLength(1)
    expect(appendedScripts[0].src).toBe(
      "https://connect.facebook.net/en_US/fbevents.js"
    )
    const fbq = (window as { fbq?: { queue: unknown[][] } }).fbq
    expect(fbq?.queue).toEqual([
      ["init", "1234567890"],
      [
        "track",
        "ViewContent",
        { content_ids: ["p1"], value: 45900, currency: "KRW" },
      ],
      ["track", "PageView"],
    ])
  })
})
