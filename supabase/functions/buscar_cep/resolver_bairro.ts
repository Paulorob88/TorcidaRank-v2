// =============================================================
// Resolução do bairro_id — mesma lógica de upsert_bairro/index.ts
// (ADR-003/004), extraída para ser usada pela buscar_cep.
//
// Ordem:
//   1. Espacial: ponto dentro de geom_poly / centroide < 1 km
//   2. Nome: ilike no município
//   3. Criação: novo bairro (precisa_revisao = true)
//
// Escritas em bairros: só INSERT de bairro novo e preenchimento de
// coordenadas quando o bairro ainda não as tinha (mesmo comportamento
// da upsert_bairro em produção desde a v1).
// =============================================================

import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

const PREFIXOS_ESPURIOS = [
  'Rua ', 'Avenida ', 'Av. ', 'Av ',
  'Rodovia ', 'Estrada ', 'Viaduto ', 'Via ',
  'Ramal ', 'Travessa ', 'Alameda ',
  'Córrego ', 'Corrego ', 'Rio ', 'Ribeirão ', 'Ribeirao ',
  'Riacho ', 'Autódromo ', 'Autodromo ',
]

export function nomeSuspeito(nome: string): boolean {
  return PREFIXOS_ESPURIOS.some((p) => nome.startsWith(p))
}

export interface EntradaBairro {
  nome: string
  municipioIbgeCodigo: number
  lat: number | null
  lon: number | null
}

export type ResultadoBairro =
  | { ok: true; bairroId: number; criado: boolean; metodo: string }
  | { ok: false; motivo: 'municipio_nao_encontrado' | 'nome_invalido' | 'erro_interno' }

export async function resolverBairro(admin: SupabaseClient, entrada: EntradaBairro): Promise<ResultadoBairro> {
  const nome = entrada.nome.trim()
  if (nome.length < 2 || nomeSuspeito(nome)) return { ok: false, motivo: 'nome_invalido' }
  const temCoords = entrada.lat !== null && entrada.lon !== null

  const { data: municipio } = await admin
    .from('municipios_ibge')
    .select('id')
    .eq('id_ibge', entrada.municipioIbgeCodigo)
    .maybeSingle()
  if (!municipio) return { ok: false, motivo: 'municipio_nao_encontrado' }
  const municipioId = municipio.id as number

  const coordsNovas = {
    centroid_lat: entrada.lat,
    centroid_lon: entrada.lon,
    fonte_coords: 'cep_aberto',
    coords_atualizadas_em: new Date().toISOString(),
    enriquecimento_status: 'coords_ok',
    precisa_revisao: false,
  }

  // 1. Resolução espacial
  if (temCoords) {
    const { data: idEspacial } = await admin.rpc('find_bairro_by_coords', {
      p_lat: entrada.lat,
      p_lon: entrada.lon,
      p_municipio_id: municipioId,
      p_max_dist_metros: 1000,
    })
    if (idEspacial) {
      await admin.from('bairros').update(coordsNovas).eq('id', idEspacial).is('centroid_lat', null)
      return { ok: true, bairroId: idEspacial as number, criado: false, metodo: 'spatial_polygon_or_centroid' }
    }
  }

  // 2. Nome no município
  const { data: existente } = await admin
    .from('bairros')
    .select('id, centroid_lat')
    .ilike('nome', nome)
    .eq('municipio_id', municipioId)
    .limit(1)
    .maybeSingle()
  if (existente) {
    if (existente.centroid_lat === null && temCoords) {
      await admin.from('bairros').update(coordsNovas).eq('id', existente.id)
    }
    return { ok: true, bairroId: existente.id as number, criado: false, metodo: 'name' }
  }

  // 3. Criação
  const novo: Record<string, unknown> = {
    nome,
    municipio_id: municipioId,
    fonte_coords: temCoords ? 'cep_aberto' : 'pendente',
    coords_atualizadas_em: new Date().toISOString(),
    enriquecimento_status: temCoords ? 'coords_ok' : 'pendente',
    enriquecimento_tentativas: 0,
    precisa_revisao: true,
  }
  if (temCoords) {
    novo.centroid_lat = entrada.lat
    novo.centroid_lon = entrada.lon
  }
  const { data: inserido, error } = await admin.from('bairros').insert(novo).select('id').single()
  if (error || !inserido) {
    console.error('[buscar_cep] erro ao inserir bairro', error)
    return { ok: false, motivo: 'erro_interno' }
  }
  return { ok: true, bairroId: inserido.id as number, criado: true, metodo: 'created' }
}
