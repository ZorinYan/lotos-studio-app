const PROD_API_BASE = 'https://lotos-studio-api-fra.onrender.com'
const DEAD_API_HOSTS = ['lotos-studio-mgn.ru']

/** Базовый URL API: в проде не ходим на снятый VDS-домен. */
export function resolveApiBase(): string {
  const fromEnv = (import.meta.env.VITE_API_BASE ?? '').trim().replace(/\/$/, '')
  const dead = DEAD_API_HOSTS.some((host) => fromEnv.includes(host))
  if (fromEnv && !dead) {
    return fromEnv
  }
  if (import.meta.env.PROD) {
    return PROD_API_BASE
  }
  return ''
}
