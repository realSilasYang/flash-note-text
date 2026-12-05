const SAFE_EXTERNAL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:'])
const ASCII_CONTROL_PATTERN = /[\u0000-\u001f\u007f]/

/**
 * 校验并规范化可交给外部打开的安全 URL，拦截空白、相对路径及危险协议。
 */
export function resolveSafeExternalUrl (rawUrl) {
  if (typeof rawUrl !== 'string') return ''
  const trimmed = rawUrl.trim()
  if (!trimmed || ASCII_CONTROL_PATTERN.test(trimmed)) return ''

  try {
    const parsed = new URL(trimmed)
    if (!SAFE_EXTERNAL_PROTOCOLS.has(parsed.protocol)) return ''
    if ((parsed.protocol === 'http:' || parsed.protocol === 'https:') && !parsed.hostname) return ''
    if ((parsed.protocol === 'mailto:' || parsed.protocol === 'tel:') && !parsed.pathname) return ''
    return parsed.href
  } catch {
    return ''
  }
}

/**
 * 在 uTools 中优先通过 shellOpenExternal 唤起默认浏览器，普通浏览器环境回退到 window.open。
 */
export function openExternalUrl (rawUrl) {
  const url = resolveSafeExternalUrl(rawUrl)
  if (!url || typeof window === 'undefined') return false

  if (typeof window.utools?.shellOpenExternal === 'function') {
    try {
      window.utools.shellOpenExternal(url)
      return true
    } catch (error) {
      console.error('打开外部链接失败', error)
      return false
    }
  }

  window.open(url, '_blank', 'noopener,noreferrer')
  return true
}
