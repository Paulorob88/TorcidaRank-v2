import { areasLideradas } from '../lib/lideranca'
import { supabase } from '../lib/supabase'
import { listarEstados } from './catalogo'
import { contar } from './contagem'
import { buscarRanking, type EntradaRanking } from './ranking'

/** Total de torcedores por time (só times com torcida). */
export async function totaisPorTime(): Promise<Map<number, number>> {
  const linhas = await contar(['time_id'])
  return new Map(linhas.map((l) => [l.time_id, l.total]))
}

export interface CidadeLiderada {
  id: number
  nome: string
  uf: string | null
}

export interface PerfilTime {
  total: number
  estados: number
  cidades: number
  topEstados: EntradaRanking[]
  topCidades: EntradaRanking[]
  topBairros: EntradaRanking[]
  lideradas: CidadeLiderada[]
}

/** Página do time (ux-site §5.4), só com contagens agregadas. */
export async function buscarPerfilTime(timeId: number): Promise<PerfilTime> {
  const filtros = { timeId, sexo: null, estadoDbId: null }
  const [porEstado, porCidade, todasCidades, topEstados, topCidades, topBairros, estados] = await Promise.all([
    contar(['estado_db_id'], { timeId }),
    contar(['municipio_ibge_id'], { timeId }),
    contar(['municipio_ibge_id', 'time_id']),
    buscarRanking('estado', filtros),
    buscarRanking('municipio', filtros),
    buscarRanking('bairro', filtros),
    listarEstados(),
  ])

  const ids = areasLideradas(
    todasCidades.map((l) => ({ areaId: l.municipio_ibge_id, timeId: l.time_id, total: l.total })),
    timeId,
  )
  const sigla = new Map(estados.map((e) => [e.idIbge, e.sigla]))
  const lideradas: CidadeLiderada[] = []
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase.from('municipios_ibge').select('id, nome, estado_id_ibge').in('id', ids.slice(i, i + 200))
    if (error) throw new Error(`Falha ao carregar cidades: ${error.message}`)
    for (const m of data as { id: number; nome: string; estado_id_ibge: number | null }[]) {
      lideradas.push({ id: m.id, nome: m.nome, uf: m.estado_id_ibge ? (sigla.get(m.estado_id_ibge) ?? null) : null })
    }
  }
  lideradas.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

  return {
    total: porCidade.reduce((s, l) => s + l.total, 0),
    estados: porEstado.length,
    cidades: porCidade.length,
    topEstados: topEstados.slice(0, 10),
    topCidades: topCidades.slice(0, 10),
    topBairros: topBairros.slice(0, 10),
    lideradas,
  }
}
