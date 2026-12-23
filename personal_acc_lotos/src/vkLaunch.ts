let cachedLaunch: Record<string, string> | null = null

function shouldAttachLaunchParams(): boolean {
  if (import.meta.env.VITE_SKIP_VK_BRIDGE === 'true') {
    return false
  }
  return true
}

function readRawLaunchParams(): Record<string, string> {
  const result: Record<string, string> = {}
  const sources = [window.location.search]

  // Некоторые клиенты VK кладут launch params в hash.
  const hash = window.location.hash.replace(/^#/, '')
  if (hash.includes('vk_') || hash.includes('sign=')) {
    sources.push(hash.startsWith('?') ? hash : `?${hash}`)
  }

  for (const source of sources) {
    const parsed = new URLSearchParams(source.startsWith('?') ? source.slice(1) : source)
    parsed.forEach((value, key) => {
      if (!(key in result)) {
        result[key] = value
      }
    })
  }
  return result
}

export function getVkLaunchParams(): Record<string, string> {
  if (!shouldAttachLaunchParams()) {
    return {}
  }

  // Исходные query-параметры нужны целиком: VK подписывает весь список vk_*.
  if (!cachedLaunch?.sign) {
    cachedLaunch = readRawLaunchParams()
  }
  return cachedLaunch
}

export function vkLaunchHeaders(): Record<string, string> {
  const params = getVkLaunchParams()
  if (!params.sign) {
    return {}
  }
  return { 'X-VK-Launch-Params': btoa(JSON.stringify(params)) }
}
