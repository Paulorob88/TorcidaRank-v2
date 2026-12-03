// =============================================================
// supabase/functions/buscar_cep/index.ts
// =============================================================
//
// Consulta um CEP no CEP Aberto usando o secret CEP_ABERTO_TOKEN
// (que nunca vai para o navegador) e devolve o endereço + o
// bairro_id resolvido/criado (mesma lógica da upsert_bairro).
//
// Exige usuário autenticado (JWT do Supabase Auth).
//
// Input (JSON):  { "cep": "01310-100" }   — só o CEP
//
// Output 200:
//   { cep, logradouro, bairro, cidade, uf, cidade_ibge,
//     latitude, longitude, bairro_id, bairro_criado, match_method }
//
// Erros (JSON { erro, mensagem }):
//   400 cep_invalido       — não tem 8 dígitos
//   401 nao_autorizado     — sem sessão válida
//   404 nao_encontrado     — CEP inexistente no CEP Aberto
//   422 sem_bairro         — CEP sem bairro (geral de cidade, caixa postal…)
//   502 indisponivel       — CEP Aberto fora do ar / timeout / limite
//   500 configuracao       — CEP_ABERTO_TOKEN ausente
//   500 erro_interno
// =============================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { resolverBairro } from './resolver_bairro.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const TIMEOUT_MS = 10_000

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

function erro(status: number, codigo: string, mensagem: string): Response {
  return json({ erro: codigo, mensagem }, status)
}

interface RespostaCepAberto {
  cep?: string
  logradouro?: string
  bairro?: string
  latitude?: string | number
  longitude?: string | number
  cidade?: { nome?: string; ibge?: string }
  estado?: { sigla?: string }
}

function numeroOuNulo(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return erro(405, 'metodo', 'Use POST.')

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return erro(401, 'nao_autorizado', 'Faça login novamente.')

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const token = Deno.env.get('CEP_ABERTO_TOKEN')

    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } })
    const { data: { user }, error: authError } = await userClient.auth.getUser()
    if (authError || !user) return erro(401, 'nao_autorizado', 'Faça login novamente.')

    let body: { cep?: unknown }
    try {
      body = await req.json()
    } catch {
      return erro(400, 'cep_invalido', 'CEP inválido.')
    }
    const cep = String(body.cep ?? '').replace(/\D/g, '')
    if (cep.length !== 8) return erro(400, 'cep_invalido', 'O CEP precisa ter 8 dígitos.')

    if (!token) {
      console.error('[buscar_cep] secret CEP_ABERTO_TOKEN ausente')
      return erro(500, 'configuracao', 'Consulta de CEP indisponível no momento.')
    }

    // ── CEP Aberto ────────────────────────────────────────────
    let dados: RespostaCepAberto
    try {
      const resp = await fetch(`https://www.cepaberto.com/api/v3/cep?cep=${cep}`, {
        headers: { Authorization: `Token token=${token}` },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!resp.ok) {
        console.error(`[buscar_cep] CEP Aberto HTTP ${resp.status}`)
        return erro(502, 'indisponivel', 'Não foi possível validar o CEP agora.')
      }
      dados = (await resp.json()) as RespostaCepAberto
    } catch (e) {
      console.error('[buscar_cep] CEP Aberto falhou', e)
      return erro(502, 'indisponivel', 'Não foi possível validar o CEP agora.')
    }

    if (!dados || Object.keys(dados).length === 0) return erro(404, 'nao_encontrado', 'CEP não localizado.')

    const bairro = (dados.bairro ?? '').trim()
    if (!bairro) return erro(422, 'sem_bairro', 'Use um CEP residencial.')

    const cidadeIbge = Number(dados.cidade?.ibge)
    if (!Number.isInteger(cidadeIbge)) return erro(404, 'nao_encontrado', 'CEP não localizado.')

    const lat = numeroOuNulo(dados.latitude)
    const lon = numeroOuNulo(dados.longitude)

    // ── Bairro ────────────────────────────────────────────────
    const admin = createClient(supabaseUrl, serviceKey)
    const resultado = await resolverBairro(admin, {
      nome: bairro,
      municipioIbgeCodigo: cidadeIbge,
      lat,
      lon,
      logradouro: dados.logradouro ?? '',
    })
    if (!resultado.ok) {
      if (resultado.motivo === 'nome_invalido') return erro(422, 'sem_bairro', 'Use um CEP residencial.')
      if (resultado.motivo === 'municipio_nao_encontrado') return erro(404, 'nao_encontrado', 'CEP não localizado.')
      return erro(500, 'erro_interno', 'Erro ao validar o CEP. Tente novamente.')
    }

    console.log(`[buscar_cep] ${cep.slice(0, 5)}*** → bairro_id=${resultado.bairroId} (${resultado.metodo})`)
    return json({
      cep,
      logradouro: dados.logradouro ?? '',
      bairro,
      cidade: dados.cidade?.nome ?? '',
      uf: dados.estado?.sigla ?? '',
      cidade_ibge: cidadeIbge,
      latitude: lat,
      longitude: lon,
      bairro_id: resultado.bairroId,
      bairro_criado: resultado.criado,
      match_method: resultado.metodo,
    })
  } catch (e) {
    console.error('[buscar_cep] erro inesperado', e)
    return erro(500, 'erro_interno', 'Erro ao validar o CEP. Tente novamente.')
  }
})
