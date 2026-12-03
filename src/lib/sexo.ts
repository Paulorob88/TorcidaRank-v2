/** Valores aceitos pela constraint check_sexo_valido de user_profiles. */
export const SEXOS = ['masculino', 'feminino', 'outro', 'prefiro_nao_informar'] as const

export type Sexo = (typeof SEXOS)[number]

export const ROTULO_SEXO: Record<Sexo, string> = {
  masculino: 'Masculino',
  feminino: 'Feminino',
  outro: 'Outro',
  prefiro_nao_informar: 'Prefiro não informar',
}

export const ICONE_SEXO: Record<Sexo, string> = {
  masculino: 'male',
  feminino: 'female',
  outro: 'transgender',
  prefiro_nao_informar: 'visibility_off',
}

export function ehSexo(valor: unknown): valor is Sexo {
  return typeof valor === 'string' && (SEXOS as readonly string[]).includes(valor)
}
