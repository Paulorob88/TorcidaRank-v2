import { calcularPeso } from '../lib/heatmapPeso'
import { supabase } from '../lib/supabase'
import { listarEstados } from './catalogo'
import { contar } from './contagem'

/** Quantas cidades entram no calor do hero (as de mais torcedores). */
export const LIMITE_CIDADES_HERO = 300

export interface PontoCalor {
  id: number
  lon: number
  lat: number
  uf: string | null
  total: number
  /** 0–1, escala log + p90 do ux-site §8 sobre as cidades do hero. */
  peso: number
}

/** Percentil simples (nearest-rank) de uma lista já em ordem crescente. */
export function percentil(ordenados: number[], p: number): number {
  if (ordenados.length === 0) return 0
  const i = Math.min(ordenados.length - 1, Math.max(0, Math.ceil((p / 100) * ordenados.length) - 1))
  return ordenados[i]
}

/** Peso de cada cidade na escala adaptativa (max visível, 2 × p90, piso K). */
export function pesarCidades<T extends { total: number }>(cidades: T[]): (T & { peso: number })[] {
  const totais = cidades.map((c) => c.total).sort((a, b) => a - b)
  const escala = { maxVisivel: totais[totais.length - 1] ?? 0, p90: percentil(totais, 90) }
  return cidades.map((c) => ({ ...c, peso: calcularPeso(c.total, escala) }))
}

/**
 * Calor do hero: torcedores por cidade (stats_contagem, agregado e com
 * k-anonimato), as 300 maiores, com o centroide de cada uma. Nada por usuário.
 */
export async function buscarCalorHero(): Promise<PontoCalor[]> {
  const linhas = await contar(['municipio_ibge_id'])
  const topo = linhas
    .filter((l) => l.total > 0 && l.municipio_ibge_id != null)
    .sort((a, b) => b.total - a.total || a.municipio_ibge_id - b.municipio_ibge_id)
    .slice(0, LIMITE_CIDADES_HERO)
  if (topo.length === 0) return []
  const [estados, { data, error }] = await Promise.all([
    listarEstados(),
    supabase
      .from('municipios_ibge')
      .select('id, estado_id_ibge, centroid_lat, centroid_lon')
      .in(
        'id',
        topo.map((l) => l.municipio_ibge_id),
      ),
  ])
  if (error) throw new Error(`Falha ao carregar cidades: ${error.message}`)
  const sigla = new Map(estados.map((e) => [e.idIbge, e.sigla]))
  const porId = new Map(
    (data as { id: number; estado_id_ibge: number | null; centroid_lat: number | null; centroid_lon: number | null }[]).map((m) => [m.id, m]),
  )
  const cidades = topo.flatMap((l) => {
    const m = porId.get(l.municipio_ibge_id)
    if (!m || m.centroid_lat == null || m.centroid_lon == null) return []
    return [{ id: m.id, lon: m.centroid_lon, lat: m.centroid_lat, uf: m.estado_id_ibge ? (sigla.get(m.estado_id_ibge) ?? null) : null, total: l.total }]
  })
  return pesarCidades(cidades)
}
