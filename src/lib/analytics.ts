/**
 * Cloudflare Web Analytics (sem cookies, sem dados pessoais): só liga com o
 * token em VITE_CF_ANALYTICS_TOKEN (público por natureza: vai no HTML de
 * qualquer site que usa o beacon). Vazio = desligado (dev, preview).
 */
export function ligarAnalytics(token: string | undefined = import.meta.env.VITE_CF_ANALYTICS_TOKEN): boolean {
  const valor = token?.trim()
  if (!valor || typeof document === 'undefined') return false
  if (document.querySelector('script[data-cf-beacon]')) return true
  const script = document.createElement('script')
  script.defer = true
  script.src = 'https://static.cloudflareinsights.com/beacon.min.js'
  script.setAttribute('data-cf-beacon', JSON.stringify({ token: valor }))
  document.head.appendChild(script)
  return true
}
