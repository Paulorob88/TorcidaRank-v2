// =============================================================
// Resolução do bairro_id — mesma lógica de upsert_bairro/index.ts
// (ADR-003/004), extraída para ser usada pela buscar_cep.
//
// Ordem (regra do bairro, 2026-12-04):
//   1. Nome exato normalizado (unaccent + lower + trim) no município,
//      via RPC find_bairro_by_nome. Vem primeiro porque a coordenada do
//      CEP Aberto pode cair longe do bairro certo (CEP 02752080).
//   2. Polígono: ponto dentro de geom_poly    } find_bairro_by_coords
//   3. Centroide mais próximo a menos de 1 km  }
//   4. Criação: novo bairro (precisa_revisao = true)
//
// Escritas em bairros:
//   - INSERT de bairro novo (passo 4), com o logradouro do CEP quando houver;
//   - match espacial (passos 2–3): preenche coordenadas só se o bairro não as tinha;
//   - match por NOME (passo 1): NUNCA grava a coordenada do CEP Aberto, que é
//     justamente o dado suspeito nesse caso (Vila Carbone: 16,6 km de erro).
//     Se o bairro não tem centroide, só é marcado enriquecimento_status =
//     'pendente' para o pipeline; o heatmap usa o fallback distrito/município.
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
  // Rua do CEP: âncora de geocoding do enriquecimento (só gravada em bairro novo)
  logradouro?: string
}

export type ResultadoBairro =
  | { ok: true; bairroId: number; criado: boolean; metodo: string }
  | { ok: false; motivo: 'municipio_nao_encontrado' | 'nome_invalido' | 'erro_interno' }

// Bairro achado por nome e ainda sem centroide: fila do enriquecimento.
// Não toca em quem já está em revisão manual ou esgotou as tentativas.
async function marcarPendenteSemCoords(admin: SupabaseClient, bairroId: number): Promise<void> {
  const { error } = await admin
    .from('bairros')
    .update({ enriquecimento_status: 'pendente' })
    .eq('id', bairroId)
    .is('centroid_lat', null)
    .not('enriquecimento_status', 'in', '(pendente,revisao_manual,nao_encontrado)')
  if (error) console.error('[buscar_cep] erro ao marcar bairro pendente', error)
}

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

  // 1. Nome exato normalizado no município
  const { data: idNome, error: erroNome } = await admin.rpc('find_bairro_by_nome', {
    p_nome: nome,
    p_municipio_id: municipioId,
  })
  if (erroNome) {
    console.error('[buscar_cep] erro em find_bairro_by_nome', erroNome)
    return { ok: false, motivo: 'erro_interno' }
  }
  if (idNome) {
    await marcarPendenteSemCoords(admin, idNome as number)
    return { ok: true, bairroId: idNome as number, criado: false, metodo: 'name_normalized' }
  }

  // 2 e 3. Resolução espacial: polígono, depois centroide < 1 km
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

  // 4. Criação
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
  const logradouro = entrada.logradouro?.trim()
  if (logradouro) novo.logradouro = logradouro
  const { data: inserido, error } = await admin.from('bairros').insert(novo).select('id').single()
  if (error || !inserido) {
    console.error('[buscar_cep] erro ao inserir bairro', error)
    return { ok: false, motivo: 'erro_interno' }
  }
  return { ok: true, bairroId: inserido.id as number, criado: true, metodo: 'created' }
}
