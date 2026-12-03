import { SENHA_MINIMA } from '../auth/mensagens'

export type NivelSenha = 'vazia' | 'curta' | 'fraca' | 'media' | 'forte'

/**
 * Medidor simples (ux-site §5.6). A única regra obrigatória é a da v1:
 * no mínimo 8 caracteres. O resto só orienta.
 */
export function forcaSenha(senha: string): NivelSenha {
  if (senha.length === 0) return 'vazia'
  if (senha.length < SENHA_MINIMA) return 'curta'
  const pontos =
    Number(senha.length >= 12) + Number(/[a-z]/.test(senha) && /[A-Z]/.test(senha)) + Number(/\d/.test(senha)) + Number(/[^A-Za-z0-9]/.test(senha))
  return pontos <= 1 ? 'fraca' : pontos === 2 ? 'media' : 'forte'
}
