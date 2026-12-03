import { apenasDigitos } from './validadores'

const CHAVE = 'torcidarank:cep'

/** CEP digitado na home, levado ao cadastro (ux-site §5.1). Fica só nesta aba. */
export function guardarCepPendente(cep: string): void {
  try {
    sessionStorage.setItem(CHAVE, apenasDigitos(cep))
  } catch {
    // sessionStorage bloqueado (modo privado restrito): o cadastro só não vem pré-preenchido.
  }
}

export function lerCepPendente(): string | null {
  try {
    const v = sessionStorage.getItem(CHAVE)
    return v && /^\d{8}$/.test(v) ? v : null
  } catch {
    return null
  }
}

export function limparCepPendente(): void {
  try {
    sessionStorage.removeItem(CHAVE)
  } catch {
    // idem
  }
}
