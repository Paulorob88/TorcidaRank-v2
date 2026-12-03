/** Rota de cada etapa do gate de cadastro. */
export const ROTA_ETAPA = {
  endereco: '/cadastro/endereco',
  time: '/cadastro/time',
  completo: '/',
} as const

const CHAVE_VOLTA = 'tr:voltar'

/**
 * Página protegida que o visitante tentou abrir, para voltar a ela depois do
 * login. Fica no sessionStorage porque a volta do Google recarrega o site e
 * perde o state da navegação. Só aceita caminhos internos.
 */
export function guardarVolta(caminho: string) {
  try {
    sessionStorage.setItem(CHAVE_VOLTA, caminho)
  } catch {
    // sessionStorage indisponível (modo restrito): volta para a home.
  }
}

export function lerVolta(): string | null {
  try {
    const caminho = sessionStorage.getItem(CHAVE_VOLTA)
    return caminho && caminho.startsWith('/') && !caminho.startsWith('//') ? caminho : null
  } catch {
    return null
  }
}

export function limparVolta() {
  try {
    sessionStorage.removeItem(CHAVE_VOLTA)
  } catch {
    // nada a limpar
  }
}
