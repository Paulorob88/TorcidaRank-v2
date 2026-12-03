// =============================================================
// supabase/functions/upsert_bairro/index.ts  — v6 (2026-12-04)
// =============================================================
//
// Edge Function — proxy privilegiado para inserção/atualização de bairros.
// Substitui o INSERT direto do cliente (ADR-003). O site v2 usa a buscar_cep,
// que tem a mesma regra (buscar_cep/resolver_bairro.ts); esta fica alinhada.
//
// Ordem de resolução do bairro_id (regra do bairro, aprovada em 2026-12-03):
//   1. Nome exato normalizado (unaccent + lower + trim) no município,
//      via RPC find_bairro_by_nome
//   2. Polígono: ponto dentro de geom_poly        } find_bairro_by_coords
//   3. Centroide mais próximo a menos de 1 km      }
//   4. Criação: novo bairro (precisa_revisao = true)
//
// Coordenadas do CEP Aberto podem errar muito (CEP 02752080: 16,6 km).
// Por isso, no match por NOME a coordenada do CEP nunca é gravada; se o bairro
// não tem centroide, ele só é marcado enriquecimento_status = 'pendente'.
//
// v4: armazena logradouro (rua do CEP) para uso como âncora de geocoding
// no pipeline enriquecer_bairros_pendentes.
// v6: nome normalizado primeiro; espacial volta a 1 km; match por nome não
// grava coordenadas.
//
// Input (JSON):
//   nome                 string   — nome do bairro (do CEP Aberto)
//   municipio_ibge_codigo number  — id_ibge do município
//   centroid_lat?        number   — latitude do CEP (quando disponível)
//   centroid_lon?        number   — longitude do CEP (quando disponível)
//   logradouro?          string   — nome da rua do CEP (quando disponível)
//
// Output (JSON):
//   bairro_id       number   — id do bairro (existente ou recém-criado)
//   created         boolean  — true se foi inserido agora
//   match_method    string   — 'name_normalized'|'spatial_polygon_or_centroid'|'created'
//
// Erros:
//   400 — input inválido (nome vazio, codigo IBGE ausente)
//   401 — sem JWT ou sessão inválida
//   404 — município não encontrado
//   500 — erro interno
// =============================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const PREFIXOS_ESPURIOS = [
  'Rua ', 'Avenida ', 'Av. ', 'Av ',
  'Rodovia ', 'Estrada ', 'Viaduto ', 'Via ',
  'Ramal ', 'Travessa ', 'Alameda ',
  'Córrego ', 'Corrego ', 'Rio ', 'Ribeirão ', 'Ribeirao ',
  'Riacho ', 'Autódromo ', 'Autodromo ',
]

function nomeSuspeito(nome: string): boolean {
  return PREFIXOS_ESPURIOS.some((p) => nome.startsWith(p))
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // ── Autenticação ──────────────────────────────────────────
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Não autorizado' }, 401)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey     = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceKey  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) return json({ error: 'Sessão inválida' }, 401)

    // ── Validação do input ────────────────────────────────────
    const body = await req.json()
    const { municipio_ibge_codigo, centroid_lat, centroid_lon } = body
    const nome       = (body.nome       as string | undefined)?.trim() ?? ''
    const logradouro = (body.logradouro as string | undefined)?.trim() ?? ''

    if (!nome || nome.length < 2) {
      return json({ error: 'Nome do bairro inválido ou ausente' }, 400)
    }
    if (nomeSuspeito(nome)) {
      return json({ error: 'Nome parece ser logradouro, não bairro' }, 400)
    }
    if (!municipio_ibge_codigo || typeof municipio_ibge_codigo !== 'number') {
      return json({ error: 'municipio_ibge_codigo inválido' }, 400)
    }

    const hasCoords = typeof centroid_lat === 'number' && typeof centroid_lon === 'number'

    // ── Cliente com service_role (escritas privilegiadas) ─────
    const admin = createClient(supabaseUrl, serviceKey)

    // ── Município pelo código IBGE ────────────────────────────
    const { data: municipio } = await admin
      .from('municipios_ibge')
      .select('id')
      .eq('id_ibge', municipio_ibge_codigo)
      .single()

    if (!municipio) return json({ error: 'Município não encontrado' }, 404)
    const municipioId = municipio.id as number

    // ── 1. Nome exato normalizado no município ────────────────
    const { data: idNome, error: erroNome } = await admin.rpc('find_bairro_by_nome', {
      p_nome:         nome,
      p_municipio_id: municipioId,
    })
    if (erroNome) {
      console.error('Erro em find_bairro_by_nome:', erroNome)
      return json({ error: 'Erro interno' }, 500)
    }

    if (idNome) {
      // Não grava nada vindo do CEP (a coordenada é o dado suspeito aqui).
      // Única escrita possível: bairro sem centroide entra na fila do enriquecimento.
      const { error: erroPendente } = await admin.from('bairros')
        .update({ enriquecimento_status: 'pendente' })
        .eq('id', idNome)
        .is('centroid_lat', null)
        .not('enriquecimento_status', 'in', '(pendente,revisao_manual,nao_encontrado)')
      if (erroPendente) console.error('Erro ao marcar bairro pendente:', erroPendente)

      console.log(`[upsert_bairro] match name_normalized: "${nome}" → bairro_id=${idNome}`)
      return json({ bairro_id: idNome, created: false, match_method: 'name_normalized' })
    }

    // ── 2 e 3. Polígono, depois centroide < 1 km ──────────────
    if (hasCoords) {
      const { data: spatialId } = await admin.rpc('find_bairro_by_coords', {
        p_lat:             centroid_lat,
        p_lon:             centroid_lon,
        p_municipio_id:    municipioId,
        p_max_dist_metros: 1000,
      })

      if (spatialId) {
        // Preenche coordenadas só se o bairro ainda não as tinha
        await admin.from('bairros').update({
          centroid_lat:          centroid_lat,
          centroid_lon:          centroid_lon,
          fonte_coords:          'cep_aberto',
          coords_atualizadas_em: new Date().toISOString(),
          enriquecimento_status: 'coords_ok',
          precisa_revisao:       false,
        })
          .eq('id', spatialId)
          .is('centroid_lat', null)

        console.log(`[upsert_bairro] match spatial_polygon_or_centroid: "${nome}" → bairro_id=${spatialId}`)
        return json({ bairro_id: spatialId, created: false, match_method: 'spatial_polygon_or_centroid' })
      }
    }

    // ── 4. Último recurso: cria bairro novo ───────────────────
    const agora = new Date().toISOString()
    const novoRegistro: Record<string, unknown> = {
      nome,
      municipio_id:              municipioId,
      fonte_coords:              hasCoords ? 'cep_aberto' : 'pendente',
      coords_atualizadas_em:     agora,
      enriquecimento_status:     hasCoords ? 'coords_ok' : 'pendente',
      enriquecimento_tentativas: 0,
      precisa_revisao:           true,
    }
    if (hasCoords) {
      novoRegistro.centroid_lat = centroid_lat
      novoRegistro.centroid_lon = centroid_lon
    }
    if (logradouro) {
      novoRegistro.logradouro = logradouro
    }

    const { data: inserted, error: insertError } = await admin
      .from('bairros')
      .insert(novoRegistro)
      .select('id')
      .single()

    if (insertError || !inserted) {
      console.error('Erro ao inserir bairro:', insertError)
      return json({ error: 'Erro ao cadastrar bairro' }, 500)
    }

    console.log(`[upsert_bairro] created: "${nome}" (logradouro="${logradouro}") → bairro_id=${inserted.id}`)
    return json({ bairro_id: inserted.id, created: true, match_method: 'created' }, 201)

  } catch (err) {
    console.error('Erro inesperado em upsert_bairro:', err)
    return json({ error: 'Erro interno' }, 500)
  }
})
