import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// ── Constantes ────────────────────────────────────────────────────────────────
const BATCH_SIZE    = 50
const MAIN_SLOTS    = 45
const RETRY_SLOTS   = 5
const DELAY_MS      = 1200  // 1 req/s ToS Nominatim + margem
const MAX_TENT      = 5
const VIEWBOX_DELTA = 0.05  // ~5km de raio para bounded search
const UA            = 'TorcidaRank/1.0 (paulo.robertosil88@gmail.com)'

// ── Tipos ─────────────────────────────────────────────────────────────────────
interface Bairro {
  id: number
  nome: string
  centroid_lat: number
  centroid_lon: number
  enriquecimento_tentativas: number
  logradouro: string | null
  municipios_ibge: { nome: string } | null
}

interface OsmResult {
  osm_id: number | null
  osm_type: string | null
  corrected_lat?: number   // coords corrigidas pelo Nominatim
  corrected_lon?: number
  only_coords?: boolean    // true quando só corrigimos coords, sem OSM ID
}

// ── Helpers ───────────────────────────────────────────────────────────────────
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const STOPWORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'e'])

function palavrasSignificativas(s: string): string[] {
  return normalize(s).split(' ').filter(w => w.length > 2 && !STOPWORDS.has(w))
}

// TODAS as palavras significativas do nome do bairro precisam aparecer no
// nome candidato — evita falso positivo por overlap de uma única palavra
// genérica (ex: "Parque Peruche" batia com "Praça Francisco de Paula Peruche"
// só por causa de "peruche", apontando para um lugar a 25km de distância
// em outro município). Com a checagem completa, "parque" precisa bater
// também — e só candidatos como "CEI Parque Peruche" passam.
function nomesBatem(nomeBairro: string, nomeCandidato: string): boolean {
  const palavrasBairro = palavrasSignificativas(nomeBairro)
  const palavrasCandidato = new Set(palavrasSignificativas(nomeCandidato))
  if (palavrasBairro.length === 0) return false
  return palavrasBairro.every(w => palavrasCandidato.has(w))
}

function normOsmType(t: string): string {
  const m: Record<string, string> = { N: 'node', W: 'way', R: 'relation' }
  return m[t] ?? t.toLowerCase()
}

let lastCall = 0
async function nominatimGet(url: string): Promise<unknown> {
  const gap = Date.now() - lastCall
  if (gap < DELAY_MS) await sleep(DELAY_MS - gap)
  lastCall = Date.now()

  const res = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)

  if (!res || !res.ok) return null
  return res.json().catch(() => null)
}

// ── Enriquecimento por bairro — 4 estratégias em cascata ─────────────────────
//
// Estratégia 1: Reverse geocode nas coords atuais (zoom=14 suburb)
//   → valida que as coords apontam para o bairro correto
//   → sucesso: retorna OSM ID
//
// Estratégia 2: Forward search bounded 5km ao redor das coords atuais
//   → busca bairro por nome dentro de área conhecida
//   → sucesso: retorna OSM ID
//
// Estratégia 3: Forward search UNBOUNDED por nome + cidade
//   → detecta e corrige coords erradas do CEP Aberto
//   → sucesso: retorna OSM ID + novas coords (nominatim_corrigido)
//   → coords atualizadas + tentativas reset = pipeline retenta com coords certas
//
// Estratégia 4: Forward search por logradouro (rua) + cidade
//   → quando bairro não está indexado no Nominatim mas a rua está
//   → a rua é a âncora de coordenadas: encontra-se a rua e usa o ponto
//     do centroide da rua como nova coordenada do bairro
//   → sucesso: apenas corrige coords (nominatim_corrigido), sem OSM ID
//   → coords atualizadas + tentativas reset = próximo ciclo tenta reverse novamente
//
async function enriquecerBairro(b: Bairro): Promise<OsmResult | null | 'api_error'> {
  const { centroid_lat: lat, centroid_lon: lon, nome, logradouro } = b
  const municipioNome = b.municipios_ibge?.nome ?? ''

  // ── Estratégia 1: Reverse geocode ─────────────────────────────────────
  const rev = await nominatimGet(
    `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&zoom=14&format=json`,
  ) as any
  if (rev === null) return 'api_error'

  if (!rev.error) {
    const revNome = rev.name ?? rev.address?.suburb ?? rev.address?.neighbourhood ?? ''
    if (revNome && nomesBatem(nome, revNome)) {
      return { osm_id: rev.osm_id, osm_type: normOsmType(rev.osm_type) }
    }
  }

  // ── Estratégia 2: Forward bounded 5km ─────────────────────────────────
  const vb = `${lon - VIEWBOX_DELTA},${lat - VIEWBOX_DELTA},${lon + VIEWBOX_DELTA},${lat + VIEWBOX_DELTA}`
  const fwdBounded = await nominatimGet(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(nome)}&viewbox=${vb}&bounded=1&format=json&limit=1&accept-language=pt`,
  ) as any[] | null
  if (fwdBounded === null) return 'api_error'

  if (Array.isArray(fwdBounded) && fwdBounded.length > 0) {
    const fwdNome = fwdBounded[0].name ?? fwdBounded[0].display_name?.split(',')[0] ?? ''
    if (fwdNome && nomesBatem(nome, fwdNome)) {
      return { osm_id: fwdBounded[0].osm_id, osm_type: normOsmType(fwdBounded[0].osm_type) }
    }
  }

  // ── Estratégia 3: Forward UNBOUNDED por nome + cidade ─────────────────
  // Detecta e corrige coords erradas do CEP Aberto.
  // Se o bairro estiver indexado em qualquer lugar da cidade,
  // retorna o OSM ID E as coords corretas.
  if (municipioNome) {
    const fwdUnbounded = await nominatimGet(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(nome + ', ' + municipioNome)}&format=json&limit=3&countrycodes=br&accept-language=pt`,
    ) as any[] | null
    if (fwdUnbounded === null) return 'api_error'

    if (Array.isArray(fwdUnbounded)) {
      for (const r of fwdUnbounded) {
        const rNome = r.name ?? r.display_name?.split(',')[0] ?? ''
        if (!rNome || !nomesBatem(nome, rNome)) continue
        return {
          osm_id:        r.osm_id ? Number(r.osm_id) : null,
          osm_type:      r.osm_type ? normOsmType(r.osm_type) : null,
          corrected_lat: parseFloat(r.lat),
          corrected_lon: parseFloat(r.lon),
        }
      }
    }
  }

  // ── Estratégia 4: Forward por logradouro (rua) ────────────────────────
  // Quando o bairro não está indexado no Nominatim mas a rua está.
  // Usa o centroide da rua como nova coordenada do bairro.
  // Não retorna OSM ID — o próximo ciclo vai tentar o reverse
  // com as coords corrigidas e terá alta chance de sucesso.
  if (logradouro && municipioNome) {
    const fwdRua = await nominatimGet(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(logradouro + ', ' + municipioNome)}&format=json&limit=1&countrycodes=br&accept-language=pt`,
    ) as any[] | null
    if (fwdRua === null) return 'api_error'

    if (Array.isArray(fwdRua) && fwdRua.length > 0) {
      console.log(`[enriquecer] bairro id=${b.id} coords corrigidas via logradouro "${logradouro}"`)
      return {
        osm_id:        null,
        osm_type:      null,
        corrected_lat: parseFloat(fwdRua[0].lat),
        corrected_lon: parseFloat(fwdRua[0].lon),
        only_coords:   true,
      }
    }
  }

  return null
}

// ── Handler principal ─────────────────────────────────────────────────────────
Deno.serve(async (req: Request) => {
  const cronSecret = Deno.env.get('CRON_SECRET') ?? ''
  if (cronSecret && req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response('Unauthorized', { status: 401 })
  }

  const db = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  // Anti-starvation: 45 slots virgens + 5 slots de retry por invocação.
  const baseQuery = () =>
    db.from('bairros')
      .select('id, nome, centroid_lat, centroid_lon, enriquecimento_tentativas, logradouro, municipios_ibge!municipio_id(nome)')
      .eq('enriquecimento_status', 'coords_ok')
      .lt('enriquecimento_tentativas', MAX_TENT)
      .not('centroid_lat', 'is', null)
      .not('centroid_lon', 'is', null)
      .order('id', { ascending: true })

  const [{ data: mainData, error: e1 }, { data: retryData, error: e2 }] = await Promise.all([
    baseQuery().eq('enriquecimento_tentativas', 0).limit(MAIN_SLOTS),
    baseQuery().gt('enriquecimento_tentativas', 0).limit(RETRY_SLOTS),
  ])

  if (e1 ?? e2) return Response.json({ error: (e1 ?? e2)?.message }, { status: 500 })

  const bairros = [...(mainData ?? []), ...(retryData ?? [])] as Bairro[]
  let processados = 0, encontrados = 0, esgotados = 0, apiErrors = 0, corrigidos = 0

  for (const b of bairros) {
    const resultado = await enriquecerBairro(b)
    const agora = new Date().toISOString()

    if (resultado === 'api_error') {
      // Falha de API: registra timestamp, não penaliza tentativas
      await db.from('bairros').update({
        enriquecimento_ultima_tentativa: agora,
      }).eq('id', b.id)
      apiErrors++

    } else if (resultado && resultado.only_coords && resultado.corrected_lat != null) {
      // Estratégia 4 ativada: coords corrigidas via logradouro, sem OSM ID.
      // Reset tentativas para que o reverse geocode seja tentado novamente
      // na próxima invoção com as coordenadas corretas.
      await db.from('bairros').update({
        centroid_lat:                    resultado.corrected_lat,
        centroid_lon:                    resultado.corrected_lon,
        fonte_coords:                    'nominatim_corrigido',
        coords_atualizadas_em:           agora,
        enriquecimento_tentativas:       0,
        enriquecimento_ultima_tentativa: agora,
        precisa_revisao:                 false,
      }).eq('id', b.id)
      corrigidos++

    } else if (resultado && resultado.osm_id != null) {
      // Estratégias 1, 2 ou 3: OSM ID encontrado.
      const isNode = resultado.osm_type === 'node'
      const update: Record<string, unknown> = {
        osm_element_id:                  resultado.osm_id,
        osm_element_type:                resultado.osm_type,
        enriquecimento_status:           isNode ? 'completo' : 'osm_ok',
        enriquecimento_ultima_tentativa: agora,
      }
      // Estratégia 3 também retorna coords corrigidas — aplicar junto
      if (resultado.corrected_lat != null) {
        update.centroid_lat          = resultado.corrected_lat
        update.centroid_lon          = resultado.corrected_lon
        update.fonte_coords          = 'nominatim_corrigido'
        update.coords_atualizadas_em = agora
        update.precisa_revisao       = false
      }
      await db.from('bairros').update(update).eq('id', b.id)
      encontrados++

    } else {
      // Nenhuma estratégia funcionou: incrementa tentativas
      const novas = b.enriquecimento_tentativas + 1
      await db.from('bairros').update({
        enriquecimento_tentativas:       novas,
        enriquecimento_ultima_tentativa: agora,
        enriquecimento_status:           novas >= MAX_TENT ? 'nao_encontrado' : 'coords_ok',
      }).eq('id', b.id)
      if (novas >= MAX_TENT) esgotados++
    }
    processados++
  }

  return Response.json({ processados, encontrados, esgotados, apiErrors, corrigidos })
})
