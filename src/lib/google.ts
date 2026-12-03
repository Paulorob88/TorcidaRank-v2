import { mensagemAuth } from '../auth/mensagens'
import { SITE_URL } from './site'
import { supabase } from './supabase'

/**
 * Login e cadastro só com Google (decisão de 2026-12-04): não gasta e-mail da
 * cota do Resend e o Google já entrega o e-mail confirmado. A volta é para
 * /entrar, cuja guarda leva à página guardada, à etapa que falta ou à home.
 * Devolve a mensagem de erro, ou null quando o navegador já está indo ao Google.
 */
export async function entrarComGoogle(): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${SITE_URL}/entrar` } })
  return error ? mensagemAuth(error) : null
}
