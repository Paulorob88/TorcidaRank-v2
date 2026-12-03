// Validadores e máscaras dos campos de cadastro (porte de utils/validators.dart da v1).

export function apenasDigitos(valor: string): string {
  return valor.replace(/\D/g, '')
}

/**
 * CPF: 11 dígitos, rejeita sequências repetidas e valida os 2 dígitos
 * verificadores pelo algoritmo padrão (módulo 11).
 */
export function cpfValido(entrada: string): boolean {
  const cpf = apenasDigitos(entrada)
  if (cpf.length !== 11) return false
  if (/^(\d)\1{10}$/.test(cpf)) return false
  const d = cpf.split('').map(Number)
  const digito = (tamanho: number) => {
    let soma = 0
    for (let i = 0; i < tamanho; i++) soma += d[i] * (tamanho + 1 - i)
    const resto = soma % 11
    return resto < 2 ? 0 : 11 - resto
  }
  return digito(9) === d[9] && digito(10) === d[10]
}

/** Celular brasileiro: DDD (11–99) + 9 + 8 dígitos = 11 dígitos. */
export function celularValido(entrada: string): boolean {
  const n = apenasDigitos(entrada)
  if (n.length !== 11) return false
  const ddd = Number(n.slice(0, 2))
  if (ddd < 11 || ddd > 99) return false
  return n[2] === '9'
}

export const IDADE_MINIMA = 13

/**
 * Data de nascimento (AAAA-MM-DD): data real, não futura e com pelo menos
 * IDADE_MINIMA anos completos em `hoje`.
 */
export function nascimentoValido(iso: string, hoje: Date = new Date(), idadeMinima = IDADE_MINIMA): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return false
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const data = new Date(ano, mes - 1, dia)
  if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia) return false
  if (ano < hoje.getFullYear() - 120) return false
  const corte = new Date(hoje.getFullYear() - idadeMinima, hoje.getMonth(), hoje.getDate())
  return data.getTime() <= corte.getTime()
}

/** Idade em anos completos na data `hoje`. */
export function idadeEm(iso: string, hoje: Date = new Date()): number {
  const [ano, mes, dia] = iso.split('-').map(Number)
  let idade = hoje.getFullYear() - ano
  if (hoje.getMonth() + 1 < mes || (hoje.getMonth() + 1 === mes && hoje.getDate() < dia)) idade--
  return idade
}

/** Data local → "AAAA-MM-DD" (valor do <input type="date">). */
export function dataIsoLocal(data: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${data.getFullYear()}-${p(data.getMonth() + 1)}-${p(data.getDate())}`
}

export function mascararCep(valor: string): string {
  const d = apenasDigitos(valor).slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

export function mascararCpf(valor: string): string {
  const d = apenasDigitos(valor).slice(0, 11)
  let r = d.slice(0, 3)
  if (d.length > 3) r += `.${d.slice(3, 6)}`
  if (d.length > 6) r += `.${d.slice(6, 9)}`
  if (d.length > 9) r += `-${d.slice(9)}`
  return r
}

export function mascararCelular(valor: string): string {
  const d = apenasDigitos(valor).slice(0, 11)
  if (d.length === 0) return ''
  let r = `(${d.slice(0, 2)}`
  if (d.length >= 2) r += ') '
  r += d.slice(2, 7)
  if (d.length > 7) r += `-${d.slice(7)}`
  return r
}

/** Telefone gravado como "+55DDDNNNNNNNNN" (formato da v1) → "(DD) NNNNN-NNNN". */
export function exibirTelefone(gravado: string | null): string {
  if (!gravado) return ''
  return mascararCelular(gravado.replace(/^\+55/, ''))
}

/** CPF parcialmente oculto para exibição: "***.456.789-**". */
export function ocultarCpf(cpf: string | null): string {
  if (!cpf || cpf.length !== 11) return ''
  return `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`
}
