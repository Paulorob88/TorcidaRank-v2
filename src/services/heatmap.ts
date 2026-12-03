import type { Feature, FeatureCollection, Point } from 'geojson'
import { supabase } from '../lib/supabase'
import { calcularPeso, type EscalaHeatmap } from '../lib/heatmapPeso'
import type { Sexo } from '../lib/sexo'

export interface HeatmapViewport {
  zoom: number
  minLon: number
  minLat: number
  maxLon: number
  maxLat: number
}

export interface HeatmapFiltros {
  timeId: number | null
  estadoUf: string | null
  sexo: Sexo | null
}

export interface HeatmapStats {
  totalGlobal: number
  maxVisible: number
  p50: number
  p90: number
}

export interface HeatmapPropriedades {
  id: number
  nome: string
  nivel: string
  total: number
  weight: number
}

export interface HeatmapResultado {
  geojson: FeatureCollection<Point, HeatmapPropriedades>
  stats: HeatmapStats
  nivel: string
}

interface RespostaRpc {
  type: 'FeatureCollection'
  nivel?: string
  features?: Feature<Point, Omit<HeatmapPropriedades, 'weight'>>[] | null
  stats?: { total_global?: number; max_visible?: number; p50?: number; p90?: number } | null
}

export async function buscarHeatmap(
  viewport: HeatmapViewport,
  filtros: HeatmapFiltros,
): Promise<HeatmapResultado> {
  const { data, error } = await supabase.rpc('heatmap_por_viewport', {
    p_zoom: viewport.zoom,
    p_min_lon: viewport.minLon,
    p_min_lat: viewport.minLat,
    p_max_lon: viewport.maxLon,
    p_max_lat: viewport.maxLat,
    p_time_id: filtros.timeId,
    p_estado_uf: filtros.estadoUf,
    p_sexo: filtros.sexo,
  })
  if (error) {
    throw new Error(`heatmap_por_viewport falhou: ${error.message}`)
  }
  if (data === null || typeof data !== 'object') {
    throw new Error('heatmap_por_viewport retornou resposta vazia')
  }

  const resposta = data as RespostaRpc
  const stats: HeatmapStats = {
    totalGlobal: resposta.stats?.total_global ?? 0,
    maxVisible: resposta.stats?.max_visible ?? 0,
    p50: resposta.stats?.p50 ?? 0,
    p90: resposta.stats?.p90 ?? 0,
  }

  const features = (resposta.features ?? []).map((f) => ({
    ...f,
    properties: {
      ...f.properties,
      weight: calcularPeso(f.properties.total ?? 0, { maxVisivel: stats.maxVisible, p90: stats.p90 }),
    },
  }))

  return {
    geojson: { type: 'FeatureCollection', features },
    stats,
    nivel: resposta.nivel ?? '',
  }
}

/** Os mesmos pontos com o peso recalculado numa escala dada (Time × Time usa a escala comum aos dois). */
export function pesarComEscala(geojson: HeatmapResultado['geojson'], escala: EscalaHeatmap): HeatmapResultado['geojson'] {
  return {
    type: 'FeatureCollection',
    features: geojson.features.map((f) => ({ ...f, properties: { ...f.properties, weight: calcularPeso(f.properties.total ?? 0, escala) } })),
  }
}
