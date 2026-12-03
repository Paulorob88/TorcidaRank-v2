import { supabase } from '../lib/supabase'

export interface Time {
  id: number
  slug: string
  sigla: string
  nome: string
  nomeCompleto: string
  corPrimaria: string
  corSecundaria: string
  uf: string
  cidade: string | null
  serie: string | null
  escudoUrl: string | null
}

export interface Estado {
  id: number
  idIbge: number
  nome: string
  sigla: string
  regiaoIdIbge: number | null
  lat: number
  lon: number
}

interface LinhaTime {
  id: number
  slug: string
  sigla: string
  nome: string
  nome_completo: string
  primary_color: string
  secondary_color: string
  uf: string
  cidade: string | null
  serie: string | null
  crest_url: string | null
}

interface LinhaEstado {
  id: number
  id_ibge: number
  nome: string
  sigla: string
  regiao_id_ibge: number | null
  centroid_lat: number
  centroid_lon: number
}

// Catálogos mudam raramente: uma busca por sessão do navegador.
let timesEmCache: Promise<Time[]> | null = null
let estadosEmCache: Promise<Estado[]> | null = null

export function listarTimes(): Promise<Time[]> {
  timesEmCache ??= (async () => {
    const { data, error } = await supabase
      .from('times')
      .select('id, slug, sigla, nome, nome_completo, primary_color, secondary_color, uf, cidade, serie, crest_url')
      .eq('ativo', true)
      .order('nome')
    if (error) throw new Error(`Falha ao carregar times: ${error.message}`)
    return (data as LinhaTime[]).map((t) => ({
      id: t.id,
      slug: t.slug,
      sigla: t.sigla.trim(),
      nome: t.nome,
      nomeCompleto: t.nome_completo,
      corPrimaria: t.primary_color,
      corSecundaria: t.secondary_color,
      uf: t.uf.trim(),
      cidade: t.cidade,
      serie: t.serie?.trim() || null,
      escudoUrl: t.crest_url,
    }))
  })()
  timesEmCache.catch(() => {
    timesEmCache = null
  })
  return timesEmCache
}

export function listarEstados(): Promise<Estado[]> {
  estadosEmCache ??= (async () => {
    const { data, error } = await supabase
      .from('estados_ibge')
      .select('id, id_ibge, nome, sigla, regiao_id_ibge, centroid_lat, centroid_lon')
      .not('centroid_lat', 'is', null)
      .order('nome')
    if (error) throw new Error(`Falha ao carregar estados: ${error.message}`)
    return (data as LinhaEstado[]).map((e) => ({
      id: e.id,
      idIbge: e.id_ibge,
      nome: e.nome,
      sigla: e.sigla,
      regiaoIdIbge: e.regiao_id_ibge,
      lat: e.centroid_lat,
      lon: e.centroid_lon,
    }))
  })()
  estadosEmCache.catch(() => {
    estadosEmCache = null
  })
  return estadosEmCache
}
