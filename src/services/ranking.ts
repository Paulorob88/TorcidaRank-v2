import { supabase } from '../lib/supabase'
import type { Sexo } from '../lib/sexo'
import { listarEstados } from './catalogo'
import { contar } from './contagem'

export type NivelRanking = 'estado' | 'municipio' | 'bairro'

export interface FiltrosRanking {
  timeId: number | null
  sexo: Sexo | null
  estadoDbId: number | null
  /** Só em bairros: escopo por cidade (paridade com a v1). */
  municipioIbgeId?: number | null
}

export interface TimeNaArea {
  timeId: number
  total: number
}

export interface EntradaRanking {
  id: number
  nome: string
  contexto: string | null
  total: number
  /** Times presentes na área, por total desc (top 10). Vazio quando filtrado por time. */
  times: TimeNaArea[]
}

export const LIMITE_RANKING = 50

const COLUNA = {
  estado: 'estado_db_id',
  municipio: 'municipio_ibge_id',
  bairro: 'bairro_id',
} as const

/**
 * Ranking territorial sobre stats_contagem (agregado por área × time no banco).
 * Em empate, a v1 exibe todos os times presentes (T-002): aqui vão os top 10.
 */
export async function buscarRanking(nivel: NivelRanking, filtros: FiltrosRanking): Promise<EntradaRanking[]> {
  const coluna = COLUNA[nivel]
  const linhas = await contar([coluna, 'time_id'], {
    timeId: filtros.timeId,
    sexo: filtros.sexo,
    estadoDbId: filtros.estadoDbId,
    municipioIbgeId: filtros.municipioIbgeId ?? null,
  })

  const areas = new Map<number, { total: number; times: TimeNaArea[] }>()
  for (const l of linhas) {
    const id = l[coluna] as number
    const area = areas.get(id) ?? { total: 0, times: [] }
    area.total += l.total
    area.times.push({ timeId: l.time_id, total: l.total })
    areas.set(id, area)
  }

  const topo = [...areas.entries()]
    .sort((a, b) => b[1].total - a[1].total || a[0] - b[0])
    .slice(0, LIMITE_RANKING)
  const nomes = await nomearAreas(nivel, topo.map(([id]) => id))

  const lista = topo.map(([id, area]) => ({
    id,
    nome: nomes.get(id)?.nome ?? '—',
    contexto: nomes.get(id)?.contexto ?? null,
    total: area.total,
    times: filtros.timeId === null ? area.times.sort((a, b) => b.total - a.total).slice(0, 10) : [],
  }))
  // Empate no total: ordem alfabética (ux-site §5.3).
  return lista.sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))
}

type Nomes = Map<number, { nome: string; contexto: string | null }>

async function nomearAreas(nivel: NivelRanking, ids: number[]): Promise<Nomes> {
  const nomes: Nomes = new Map()
  if (ids.length === 0) return nomes
  const estados = await listarEstados()
  const siglaPorIbge = new Map(estados.map((e) => [e.idIbge, e.sigla]))

  if (nivel === 'estado') {
    for (const e of estados) if (ids.includes(e.id)) nomes.set(e.id, { nome: e.nome, contexto: e.sigla })
    return nomes
  }

  if (nivel === 'municipio') {
    const { data, error } = await supabase.from('municipios_ibge').select('id, nome, estado_id_ibge').in('id', ids)
    if (error) throw new Error(`Falha ao carregar municípios: ${error.message}`)
    for (const m of data as { id: number; nome: string; estado_id_ibge: number | null }[]) {
      nomes.set(m.id, { nome: m.nome, contexto: m.estado_id_ibge ? (siglaPorIbge.get(m.estado_id_ibge) ?? null) : null })
    }
    return nomes
  }

  const { data, error } = await supabase
    .from('bairros')
    .select('id, nome, municipios_ibge(nome, estado_id_ibge)')
    .in('id', ids)
  if (error) throw new Error(`Falha ao carregar bairros: ${error.message}`)
  type LinhaBairro = { id: number; nome: string; municipios_ibge: { nome: string; estado_id_ibge: number | null } | null }
  for (const b of data as unknown as LinhaBairro[]) {
    const m = b.municipios_ibge
    const uf = m?.estado_id_ibge ? siglaPorIbge.get(m.estado_id_ibge) : null
    nomes.set(b.id, { nome: b.nome, contexto: m ? `${m.nome}${uf ? ` · ${uf}` : ''}` : null })
  }
  return nomes
}

/**
 * Indicador de frescor (RF-RANK-004): última alteração nos contadores
 * fan_count_municipio, mantidos por trigger a cada cadastro/troca.
 */
export async function ultimaAtualizacao(): Promise<Date | null> {
  const { data, error } = await supabase
    .from('fan_count_municipio')
    .select('atualizado_em')
    .order('atualizado_em', { ascending: false })
    .limit(1)
    .maybeSingle<{ atualizado_em: string }>()
  if (error) throw new Error(`Falha ao consultar atualização: ${error.message}`)
  return data ? new Date(data.atualizado_em) : null
}
