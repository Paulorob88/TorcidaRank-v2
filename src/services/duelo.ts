import { cruzarDuelo, type AreaDuelo, type ResumoDuelo } from '../lib/duelo'
import { supabase } from '../lib/supabase'
import { listarEstados } from './catalogo'
import { contar } from './contagem'

export interface CidadeDuelo {
  id: number
  nome: string
  uf: string | null
  lat: number | null
  lon: number | null
}

/** Estado no Time × Time: totais de cada lado e quem lidera. */
export interface EstadoDuelo extends AreaDuelo {
  nome: string
  sigla: string
}

export interface Duelo extends ResumoDuelo {
  /** Estados com torcedores de pelo menos um dos dois, do maior total para o menor. */
  estados: EstadoDuelo[]
  cidades: Map<number, CidadeDuelo>
  /** Estados em que cada lado tem mais torcedores que o outro. */
  estadosA: number
  estadosB: number
}

async function porCidade(timeId: number) {
  const linhas = await contar(['municipio_ibge_id'], { timeId })
  return linhas.map((l) => ({ areaId: l.municipio_ibge_id, total: l.total }))
}

async function porEstado(timeId: number) {
  const linhas = await contar(['estado_db_id'], { timeId })
  return linhas.map((l) => ({ areaId: l.estado_db_id, total: l.total }))
}

/** Time × Time por cidade (ux-site §5.5): totais, cidades lideradas e coordenadas para o mapa. */
export async function buscarDuelo(timeA: number, timeB: number): Promise<Duelo> {
  const [a, b, ufA, ufB, estados] = await Promise.all([porCidade(timeA), porCidade(timeB), porEstado(timeA), porEstado(timeB), listarEstados()])
  const resumo = cruzarDuelo(a, b)
  const porUf = cruzarDuelo(ufA, ufB)
  const ids = resumo.areas.map((x) => x.areaId)
  const cidades = new Map<number, CidadeDuelo>()
  const sigla = new Map(estados.map((e) => [e.idIbge, e.sigla]))
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await supabase
      .from('municipios_ibge')
      .select('id, nome, estado_id_ibge, centroid_lat, centroid_lon')
      .in('id', ids.slice(i, i + 200))
    if (error) throw new Error(`Falha ao carregar cidades: ${error.message}`)
    for (const m of data as { id: number; nome: string; estado_id_ibge: number | null; centroid_lat: number | null; centroid_lon: number | null }[]) {
      cidades.set(m.id, { id: m.id, nome: m.nome, uf: m.estado_id_ibge ? (sigla.get(m.estado_id_ibge) ?? null) : null, lat: m.centroid_lat, lon: m.centroid_lon })
    }
  }
  const porId = new Map(estados.map((e) => [e.id, e]))
  const estadosDuelo = porUf.areas
    .flatMap((x) => {
      const e = porId.get(x.areaId)
      return e ? [{ ...x, nome: e.nome, sigla: e.sigla }] : []
    })
    .sort((x, y) => y.a + y.b - (x.a + x.b) || x.nome.localeCompare(y.nome, 'pt-BR'))
  return { ...resumo, cidades, estados: estadosDuelo, estadosA: porUf.cidadesA, estadosB: porUf.cidadesB }
}

/** Os dois times com mais torcedores (dado real; menos de 2 com torcida → lista menor). */
export async function timesMaisTorcedores(limite = 2): Promise<{ timeId: number; total: number }[]> {
  const linhas = await contar(['time_id'])
  return linhas
    .filter((l) => l.total > 0)
    .sort((x, y) => y.total - x.total || x.time_id - y.time_id)
    .slice(0, limite)
    .map((l) => ({ timeId: l.time_id, total: l.total }))
}
