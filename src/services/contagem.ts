import { supabase } from '../lib/supabase'
import type { Sexo } from '../lib/sexo'

/** Colunas aceitas pela whitelist de public.stats_contagem. */
export type ColunaContagem =
  | 'sexo'
  | 'faixa_etaria'
  | 'time_id'
  | 'bairro_id'
  | 'municipio_ibge_id'
  | 'estado_db_id'
  | 'regiao_id_ibge'

export interface FiltrosContagem {
  timeId?: number | null
  sexo?: Sexo | null
  estadoDbId?: number | null
  municipioIbgeId?: number | null
}

export type LinhaContagem<C extends ColunaContagem> = { [K in C]: K extends 'sexo' | 'faixa_etaria' ? string : number } & {
  total: number
}

/**
 * Contagens agregadas de torcedores via RPC stats_contagem (nunca linha por
 * usuário — as views stats_demographics* estão fechadas desde 2026-12-01).
 */
export async function contar<C extends ColunaContagem>(
  agrupar: readonly C[],
  filtros: FiltrosContagem = {},
): Promise<LinhaContagem<C>[]> {
  const { data, error } = await supabase.rpc('stats_contagem', {
    p_agrupar: agrupar,
    p_time_id: filtros.timeId ?? null,
    p_sexo: filtros.sexo ?? null,
    p_estado_db_id: filtros.estadoDbId ?? null,
    p_municipio_ibge_id: filtros.municipioIbgeId ?? null,
  })
  if (error) throw new Error(`stats_contagem falhou: ${error.message}`)
  return (data ?? []) as LinhaContagem<C>[]
}
