import { AVISO_SO_GMAIL } from '../lib/gmail'

/** Traduz erros do Supabase Auth no login com Google. */
export function mensagemAuth(erro: unknown): string {
  const msg = erro instanceof Error ? erro.message : String(erro)
  const m = msg.toLowerCase()
  if (m.includes('gmail')) return AVISO_SO_GMAIL
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
  if (m.includes('fetch') || m.includes('network')) return 'Sem conexão. Verifique sua internet.'
  return 'Não foi possível entrar com o Google. Tente de novo.'
}

/**
 * Erro devolvido pelo Supabase na volta do Google (?error=…&error_description=…,
 * na busca ou no hash). O hook e o trigger do servidor recusam e-mail que não é
 * @gmail.com; com o trigger a descrição é genérica ("Database error saving new
 * user"), então qualquer erro de criação de usuário também cai no aviso do Gmail.
 */
export function erroDaVoltaDoGoogle(busca: string, hash: string): string | null {
  const params = new URLSearchParams(busca.replace(/^\?/, '') + '&' + hash.replace(/^#/, ''))
  if (!params.get('error')) return null
  const descricao = (params.get('error_description') ?? '').toLowerCase()
  if (descricao.includes('gmail') || descricao.includes('saving new user')) return AVISO_SO_GMAIL
  return 'Não foi possível entrar com o Google. Tente de novo.'
}
