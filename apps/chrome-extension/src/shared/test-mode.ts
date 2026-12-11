// 测试模式的域名白名单匹配。
//
// 只匹配页面 URL 的 hostname（可带端口），不支持路径与协议：
//   - `example.com`        精确匹配该主机
//   - `*.example.com`      匹配该主机及其所有子域
//   - `localhost:8080`     端口省略时匹配任意端口，写了端口则必须一致
//
// 这里保持纯函数，不读取 chrome.storage，便于单测与在多个上下文复用。

const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/
const MAX_HOST_LENGTH = 253
const MAX_LABEL_LENGTH = 63

/**
 * 校验并规范化用户输入的域名模式。
 * 非法输入返回 null，调用方据此在表单里提示错误。
 */
export function normalizeHostPattern(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase()
  if (!trimmed) return null
  // 只接受主机名，粘贴整条 URL 或带路径的写法一律拒绝
  if (/[\s/?#@]/.test(trimmed)) return null

  let wildcard = false
  let rest = trimmed
  if (rest.startsWith('*.')) {
    wildcard = true
    rest = rest.slice(2)
  } else if (rest.includes('*')) {
    return null
  }

  let host = rest
  let port: string | undefined
  const colon = rest.lastIndexOf(':')
  if (colon >= 0) {
    host = rest.slice(0, colon)
    port = rest.slice(colon + 1)
    if (!/^\d{1,5}$/.test(port) || Number(port) > 65535) return null
  }

  if (!host || host.length > MAX_HOST_LENGTH) return null
  if (host.includes('..') || host.startsWith('.') || host.endsWith('.')) return null

  const labels = host.split('.')
  if (
    !labels.every(
      (label) => label.length > 0 && label.length <= MAX_LABEL_LENGTH && HOST_LABEL.test(label),
    )
  ) {
    return null
  }
  // 通配符至少要有一个可区分的主机名，避免 `*.localhost` 这类歧义写法
  if (wildcard && labels.length < 2) return null

  const prefix = wildcard ? '*.' : ''
  return `${prefix}${host}${port ? `:${port}` : ''}`
}

/** 页面 URL 是否落在白名单内；只接受 http(s)，其余协议一律不匹配 */
export function isHostAllowed(url: string | undefined, allowlist: readonly string[]): boolean {
  if (!url || allowlist.length === 0) return false

  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return false
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '')
  if (!host) return false

  return allowlist.some((pattern) => matchesHost(host, parsed.port, pattern))
}

function matchesHost(host: string, port: string, pattern: string): boolean {
  const normalized = pattern.trim().toLowerCase()
  if (!normalized) return false

  let wildcard = false
  let rest = normalized
  if (rest.startsWith('*.')) {
    wildcard = true
    rest = rest.slice(2)
  }

  let base = rest
  let patternPort: string | undefined
  const colon = rest.lastIndexOf(':')
  if (colon >= 0) {
    base = rest.slice(0, colon)
    patternPort = rest.slice(colon + 1)
  }
  if (patternPort !== undefined && patternPort !== port) return false

  if (wildcard) return host === base || host.endsWith(`.${base}`)
  return host === base
}
