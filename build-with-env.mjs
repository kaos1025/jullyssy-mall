// .env.app 을 셸로 source 하지 않고 KEY=VALUE 로 직접 파싱해 next build 를 실행한다.
// 셸 source 방식은 값에 공백·특수문자가 있는 줄에서 중단돼, 그 아래 줄의
// 환경변수(예: 파일 끝에 추가한 NEXT_PUBLIC_META_PIXEL_ID)가 빌드에
// 전달되지 않는 문제가 있었다. 파싱 방식은 줄 단위로 독립 처리한다.
import { readFileSync } from "node:fs"
import { spawnSync } from "node:child_process"

const envPath = process.env.ENV_APP_PATH || "/run/secrets/env_app"
const lines = readFileSync(envPath, "utf8").split(/\r?\n/)

for (const line of lines) {
  const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/)
  if (!match) continue
  let value = match[2].trim()
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1)
  }
  process.env[match[1]] = value
}

const result = spawnSync("npm", ["run", "build"], {
  stdio: "inherit",
  env: process.env,
})
process.exit(result.status ?? 1)
