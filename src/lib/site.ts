/**
 * URL pública do site, usada como destino dos redirects do Supabase Auth.
 * Dev: http://localhost:5173 (.env.local) · Produção: https://torcidarank.com.br (.env.production).
 */
export const SITE_URL = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, '')

export const EMAIL_CONTATO = 'noreply@torcidarank.com.br'

/** Botão do Google: implementado e escondido até VITE_GOOGLE_OAUTH=true (ux-site §12). */
export const GOOGLE_ATIVO = import.meta.env.VITE_GOOGLE_OAUTH === 'true'
