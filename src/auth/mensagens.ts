/** Traduz mensagens do Supabase Auth para português (equivalente ao _authMsg da v1). */
export function mensagemAuth(erro: unknown): string {
  const msg = erro instanceof Error ? erro.message : String(erro)
  const m = msg.toLowerCase()
  if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos.'
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar.'
  if (m.includes('expired') || (m.includes('invalid') && m.includes('token'))) return 'Código inválido ou expirado. Verifique e tente novamente.'
  if (m.includes('signups not allowed') || m.includes('user not found')) return 'Não encontramos uma conta com este e-mail.'
  if (m.includes('rate limit') || m.includes('security purposes') || m.includes('too many'))
    return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
  if (m.includes('password') && (m.includes('short') || m.includes('characters') || m.includes('weak')))
    return 'A senha precisa ter pelo menos 8 caracteres.'
  if (m.includes('same password') || m.includes('different from the old'))
    return 'A nova senha precisa ser diferente da anterior.'
  if (m.includes('unable to validate email') || m.includes('invalid format') || m.includes('email address'))
    return 'E-mail inválido.'
  if (m.includes('fetch') || m.includes('network')) return 'Sem conexão. Verifique sua internet.'
  return 'Erro inesperado. Tente novamente.'
}

export const SENHA_MINIMA = 8
