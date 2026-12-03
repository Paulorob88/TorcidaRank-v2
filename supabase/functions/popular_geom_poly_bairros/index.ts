import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// ── Constantes ────────────────────────────────────────────────────────────────
const WAY_BATCH      = 50   // IDs de ways por request Overpass
const REL_BATCH      = 10   // IDs de relations por request (geometrias maiores)
const PAUSE_MS       = 2000 // pausa entre requests Overpass (ToS)
const OVP_TIMEOUT    = 60_000 // ms — fetch timeout
const OVP_QL_TIMEOUT = 50    // s  — timeout declarado no QL do Overpass
const UA             = 'TorcidaRank/1.0 (paulo.robertosil88@gmail.com)'

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]

// ── Tipos ─────────────────────────────────────────────────────────────────────
interface BairroRow {
  id: number
  nome: string
  osm_element_id: number
  osm_element_type: 'way' | 'relation'
}

interface OvpElement {
  id: number
  type: 'way' | 'relation'
  geometry?: Array<{ lat: number; lon: number }>
  members?: Array<{
    type: string
    role: string
    geometry?: Array<{ lat: number; lon: number }>
  }>
}

type Coord = [number, number]

// ── Helpers ───────────────────────────────────────────────────────────────────
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

function ptEq(a: Coord, b: Coord): boolean {
  return Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7
}

// Monta anéis fechados a partir de segmentos de way desconexos (mesmo algoritmo do script Dart).
function assemblarAneis(ways: Coord[][]): Coord[][] {
  if (ways.length === 0) return []
  const aneis: Coord[][] = []
  const restantes = ways.map(w => [...w])

  while (restantes.length > 0) {
    const anel: Coord[] = [...restantes.shift()!]
    let mudou = true

    while (mudou && !ptEq(anel[0], anel[anel.length - 1])) {
      mudou = false
      for (let i = 0; i < restantes.length; i++) {
        const w = restantes[i]
        if (ptEq(w[0], anel[anel.length - 1])) {
          anel.push(...w.slice(1)); restantes.splice(i, 1); mudou = true; break
        }
        if (ptEq(w[w.length - 1], anel[anel.length - 1])) {
          anel.push(...[...w].reverse().slice(1)); restantes.splice(i, 1); mudou = true; break
        }
      }
    }

    if (!ptEq(anel[0], anel[anel.length - 1])) anel.push(anel[0])
    if (anel.length >= 4) aneis.push(anel)
  }

  return aneis
}

function geojsonDeWay(el: OvpElement): object | null {
  const geom = el.geometry ?? []
  if (geom.length < 3) return null
  const ring: Coord[] = geom.map(p => [p.lon, p.lat])
  if (!ptEq(ring[0], ring[ring.length - 1])) ring.push(ring[0])
  if (ring.length < 4) return null
  return { type: 'MultiPolygon', coordinates: [[ring]] }
}

function geojsonDeRelation(el: OvpElement): object | null {
  const outerWays: Coord[][] = []
  for (const m of (el.members ?? [])) {
    if (m.type !== 'way') continue
    const role = (m.role ?? '').toLowerCase()
    if (role !== 'outer' && role !== '') continue
    const geom = m.geometry ?? []
    if (geom.length < 2) continue
    outerWays.push(geom.map(p => [p.lon, p.lat]))
  }
  if (outerWays.length === 0) return null
  const aneis = assemblarAneis(outerWays)
  if (aneis.length === 0) return null
  return { type: 'MultiPolygon', coordinates: aneis.map(a => [a]) }
}

// ── Overpass ──────────────────────────────────────────────────────────────────
async function overpassBatch(
  wayIds: number[],
  relIds: number[],
): Promise<Map<number, OvpElement>> {
  if (wayIds.length + relIds.length === 0) return new Map()

  const partes: string[] = []
  if (wayIds.length > 0) partes.push(`  way(id:${wayIds.join(',')});`)
  if (relIds.length > 0)  partes.push(`  relation(id:${relIds.join(',')});`)

  const query  = `[out:json][timeout:${OVP_QL_TIMEOUT}];\n(\n${partes.join('\n')}\n);\nout geom;`
  const params = new URLSearchParams({ data: query })

  for (const ep of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(`${ep}?${params}`, {
        headers: { 'User-Agent': UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(OVP_TIMEOUT),
      })
      if (!res.ok) {
        if (res.status === 429) await sleep(60_000)
        continue
      }
      await sleep(PAUSE_MS)
      const body = await res.json() as { elements: OvpElement[] }
      const mapa = new Map<number, OvpElement>()
      for (const el of body.elements) mapa.set(el.id, el)
      return mapa
    } catch {
      continue
    }
  }

  throw new Error('Overpass falhou em todos os endpoints')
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

  // Duas queries paralelas: 50 ways + 10 relations → 1 request Overpass combinado.
  const base = () =>
    db.from('bairros')
      .select('id, nome, osm_element_id, osm_element_type')
      .eq('enriquecimento_status', 'osm_ok')
      .is('geom_poly', null)
      .not('osm_element_id', 'is', null)
      .order('id', { ascending: true })

  const [{ data: wayData, error: e1 }, { data: relData, error: e2 }] = await Promise.all([
    base().eq('osm_element_type', 'way').limit(WAY_BATCH),
    base().eq('osm_element_type', 'relation').limit(REL_BATCH),
  ])

  if (e1 ?? e2) {
    return Response.json({ error: (e1 ?? e2)?.message }, { status: 500 })
  }

  const ways      = (wayData ?? []) as BairroRow[]
  const relations = (relData ?? []) as BairroRow[]
  const total     = ways.length + relations.length

  if (total === 0) {
    return Response.json({ processados: 0, gravados: 0, semGeom: 0, timeouts: 0 })
  }

  let elementos: Map<number, OvpElement>
  try {
    elementos = await overpassBatch(
      ways.map(b => b.osm_element_id),
      relations.map(b => b.osm_element_id),
    )
  } catch {
    return Response.json({ processados: 0, gravados: 0, semGeom: 0, timeouts: total })
  }

  let gravados = 0, semGeom = 0

  for (const b of ways) {
    const el      = elementos.get(b.osm_element_id)
    const geojson = el ? geojsonDeWay(el) : null
    if (geojson) {
      await db.rpc('set_bairro_geom_poly', { p_id: b.id, p_geojson: JSON.stringify(geojson) })
      gravados++
    } else {
      await db.from('bairros').update({
        enriquecimento_status: 'completo',
        enriquecimento_ultima_tentativa: new Date().toISOString(),
      }).eq('id', b.id)
      semGeom++
    }
  }

  for (const b of relations) {
    const el      = elementos.get(b.osm_element_id)
    const geojson = el ? geojsonDeRelation(el) : null
    if (geojson) {
      await db.rpc('set_bairro_geom_poly', { p_id: b.id, p_geojson: JSON.stringify(geojson) })
      gravados++
    } else {
      await db.from('bairros').update({
        enriquecimento_status: 'completo',
        enriquecimento_ultima_tentativa: new Date().toISOString(),
      }).eq('id', b.id)
      semGeom++
    }
  }

  return Response.json({ processados: total, gravados, semGeom, timeouts: 0 })
})
