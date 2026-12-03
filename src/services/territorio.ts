import { supabase } from '../lib/supabase'
import { normalizarBusca } from '../lib/busca'
import type { Sexo } from '../lib/sexo'
import { listarEstados, type Estado } from './catalogo'
import { contar } from './contagem'

export type NivelTerritorio = 'brasil' | 'estado' | 'municipio' | 'distrito' | 'bairro'

export interface Lugar {
  id: number
  nome: string
  lat: number | null
  lon: number | null
}

/** Território selecionado no explorador, com a cadeia para o breadcrumb. */
export interface Territorio {
  nivel: NivelTerritorio
  estado: Estado | null
  municipio: Lugar | null
  distrito: Lugar | null
  bairro: Lugar | null
}

export const BRASIL: Territorio = { nivel: 'brasil', estado: null, municipio: null, distrito: null, bairro: null }

export function territorioDoEstado(estado: Estado): Territorio {
  return { ...BRASIL, nivel: 'estado', estado }
}

/** Lugar mais específico do território (o que o painel descreve). */
export function lugarAtual(t: Territorio): { nome: string; lat: number | null; lon: number | null } | null {
  if (t.bairro) return t.bairro
  if (t.distrito) return t.distrito
  if (t.municipio) return t.municipio
  if (t.estado) return { nome: t.estado.nome, lat: t.estado.lat, lon: t.estado.lon }
  return null
}

/** "Vila Carbone · São Paulo · SP" */
export function rotuloTerritorio(t: Territorio): string {
  if (t.nivel === 'brasil') return 'Brasil'
  const partes = [t.bairro?.nome ?? t.distrito?.nome, t.municipio?.nome, t.estado?.sigla].filter(Boolean)
  return partes.join(' · ')
}

interface LinhaMunicipio {
  id: number
  nome: string
  estado_id_ibge: number | null
  centroid_lat: number | null
  centroid_lon: number | null
}

export interface ResultadoMunicipio extends Lugar {
  estado: Estado | null
}

interface MunicipioIndice {
  id: number
  nome: string
  chave: string
  estadoIdIbge: number | null
}

let indiceMunicipios: Promise<MunicipioIndice[]> | null = null

/** Lista enxuta (id, nome, UF) dos 5.570 municípios, carregada uma vez e só quando a busca é usada. */
function carregarIndiceMunicipios(): Promise<MunicipioIndice[]> {
  indiceMunicipios ??= (async () => {
    const PAGINA = 1000
    const paginas = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        supabase.from('municipios_ibge').select('id, nome, estado_id_ibge').order('id').range(i * PAGINA, i * PAGINA + PAGINA - 1),
      ),
    )
    const linhas: { id: number; nome: string; estado_id_ibge: number | null }[] = []
    for (const { data, error } of paginas) {
      if (error) throw new Error(`Falha ao carregar municípios: ${error.message}`)
      linhas.push(...(data as typeof linhas))
    }
    return linhas.map((m) => ({ id: m.id, nome: m.nome, chave: normalizarBusca(m.nome), estadoIdIbge: m.estado_id_ibge }))
  })()
  indiceMunicipios.catch(() => {
    indiceMunicipios = null
  })
  return indiceMunicipios
}

/**
 * Busca de municípios por nome (ux-site §5.2): mínimo 3 letras, sem diferenciar
 * acento; quem começa com o termo vem primeiro.
 */
export async function buscarMunicipios(termo: string, limite = 8): Promise<ResultadoMunicipio[]> {
  const q = normalizarBusca(termo.trim())
  if (q.length < 3) return []
  const [indice, estados] = await Promise.all([carregarIndiceMunicipios(), listarEstados()])
  const porIbge = new Map(estados.map((e) => [e.idIbge, e]))
  return indice
    .filter((m) => m.chave.includes(q))
    .sort((a, b) => Number(b.chave.startsWith(q)) - Number(a.chave.startsWith(q)) || a.chave.length - b.chave.length || a.chave.localeCompare(b.chave))
    .slice(0, limite)
    .map((m) => ({ id: m.id, nome: m.nome, lat: null, lon: null, estado: m.estadoIdIbge ? (porIbge.get(m.estadoIdIbge) ?? null) : null }))
}

async function municipioPorId(id: number): Promise<{ lugar: Lugar; estado: Estado | null }> {
  const [{ data, error }, estados] = await Promise.all([
    supabase.from('municipios_ibge').select('id, nome, estado_id_ibge, centroid_lat, centroid_lon').eq('id', id).maybeSingle<LinhaMunicipio>(),
    listarEstados(),
  ])
  if (error) throw new Error(`Falha ao carregar município: ${error.message}`)
  if (!data) throw new Error('Município não encontrado')
  return {
    lugar: { id: data.id, nome: data.nome, lat: data.centroid_lat, lon: data.centroid_lon },
    estado: estados.find((e) => e.idIbge === data.estado_id_ibge) ?? null,
  }
}

/** Monta a cadeia Brasil › UF › Cidade › (Distrito) › Bairro de um ponto do mapa ou da URL. */
export async function resolverTerritorio(nivel: NivelTerritorio, id: number): Promise<Territorio> {
  if (nivel === 'estado') {
    const estado = (await listarEstados()).find((e) => e.id === id)
    if (!estado) throw new Error('Estado não encontrado')
    return territorioDoEstado(estado)
  }
  if (nivel === 'municipio') {
    const { lugar, estado } = await municipioPorId(id)
    return { ...BRASIL, nivel, estado, municipio: lugar }
  }
  if (nivel === 'bairro') {
    const { data, error } = await supabase
      .from('bairros')
      .select('id, nome, centroid_lat, centroid_lon, municipio_id')
      .eq('id', id)
      .maybeSingle<{ id: number; nome: string; centroid_lat: number | null; centroid_lon: number | null; municipio_id: number }>()
    if (error) throw new Error(`Falha ao carregar bairro: ${error.message}`)
    if (!data) throw new Error('Bairro não encontrado')
    const { lugar, estado } = await municipioPorId(data.municipio_id)
    return { ...BRASIL, nivel, estado, municipio: lugar, bairro: { id: data.id, nome: data.nome, lat: data.centroid_lat, lon: data.centroid_lon } }
  }
  if (nivel === 'distrito') {
    const { data, error } = await supabase
      .from('distritos_ibge')
      .select('id, nome, centroid_lat, centroid_lon, municipio_id_ibge')
      .eq('id', id)
      .maybeSingle<{ id: number; nome: string; centroid_lat: number | null; centroid_lon: number | null; municipio_id_ibge: number }>()
    if (error) throw new Error(`Falha ao carregar distrito: ${error.message}`)
    if (!data) throw new Error('Distrito não encontrado')
    const { data: mun, error: erroMun } = await supabase
      .from('municipios_ibge')
      .select('id')
      .eq('id_ibge', data.municipio_id_ibge)
      .maybeSingle<{ id: number }>()
    if (erroMun) throw new Error(`Falha ao carregar município: ${erroMun.message}`)
    const base = mun ? await municipioPorId(mun.id) : { lugar: null, estado: null }
    return {
      ...BRASIL,
      nivel,
      estado: base.estado,
      municipio: base.lugar,
      distrito: { id: data.id, nome: data.nome, lat: data.centroid_lat, lon: data.centroid_lon },
    }
  }
  return BRASIL
}

export interface ResumoTerritorio {
  total: number
  /** Times por total desc. */
  times: { timeId: number; total: number }[]
  /** O recorte por sexo não existe neste nível (contadores de distrito não têm sexo). */
  semRecorteSexo: boolean
}

function ordenar(linhas: { time_id: number; total: number }[]): ResumoTerritorio['times'] {
  return linhas.map((l) => ({ timeId: l.time_id, total: l.total })).sort((a, b) => b.total - a.total || a.timeId - b.timeId)
}

/**
 * Painel do território (RF-CTX-001): total e times. Tudo agregado no banco;
 * com filtro de sexo, o k-anonimato (K = 5) do stats_contagem se aplica.
 */
export async function resumoTerritorio(t: Territorio, filtros: { timeId: number | null; sexo: Sexo | null }): Promise<ResumoTerritorio> {
  const base = { timeId: filtros.timeId, sexo: filtros.sexo }
  let linhas: { time_id: number; total: number }[]
  if (t.nivel === 'bairro' && t.bairro && t.municipio) {
    const porBairro = await contar(['bairro_id', 'time_id'], { ...base, municipioIbgeId: t.municipio.id })
    linhas = porBairro.filter((l) => l.bairro_id === t.bairro?.id)
  } else if (t.nivel === 'distrito' && t.distrito) {
    if (filtros.sexo) return { total: 0, times: [], semRecorteSexo: true }
    let consulta = supabase
      .from('fan_count_distrito')
      .select('time_id, total_torcedores')
      .eq('distrito_ibge_id', t.distrito.id)
      .gt('total_torcedores', 0)
    if (filtros.timeId) consulta = consulta.eq('time_id', filtros.timeId)
    const { data, error } = await consulta
    if (error) throw new Error(`Falha ao carregar distrito: ${error.message}`)
    linhas = (data as { time_id: number; total_torcedores: number }[]).map((l) => ({ time_id: l.time_id, total: l.total_torcedores }))
  } else if (t.nivel === 'municipio' && t.municipio) {
    linhas = await contar(['time_id'], { ...base, municipioIbgeId: t.municipio.id })
  } else if (t.nivel === 'estado' && t.estado) {
    linhas = await contar(['time_id'], { ...base, estadoDbId: t.estado.id })
  } else {
    linhas = await contar(['time_id'], base)
  }
  const times = ordenar(linhas)
  return { total: times.reduce((s, l) => s + l.total, 0), times, semRecorteSexo: false }
}

/** Centroide do bairro (para "meu território" e o voo do fim do cadastro). */
export async function centroBairro(bairroId: number): Promise<[number, number] | null> {
  const { data, error } = await supabase
    .from('bairros')
    .select('centroid_lat, centroid_lon')
    .eq('id', bairroId)
    .maybeSingle<{ centroid_lat: number | null; centroid_lon: number | null }>()
  if (error) throw new Error(`Falha ao carregar bairro: ${error.message}`)
  if (!data || data.centroid_lat === null || data.centroid_lon === null) return null
  return [data.centroid_lon, data.centroid_lat]
}

export interface MeuTerritorio {
  territorio: Territorio
  centro: [number, number] | null
  /** Times por total em cada nível, para a posição do meu time. */
  bairro: { timeId: number; total: number }[]
  cidade: { timeId: number; total: number }[]
  estado: { timeId: number; total: number }[]
}

/** "Meu território" do perfil (ux-site §5.7): cadeia do bairro e os times de cada nível. */
export async function buscarMeuTerritorio(bairroId: number): Promise<MeuTerritorio> {
  const t = await resolverTerritorio('bairro', bairroId)
  const municipioId = t.municipio?.id ?? null
  const [porBairro, porCidade, porEstado] = await Promise.all([
    municipioId ? contar(['bairro_id', 'time_id'], { municipioIbgeId: municipioId }) : Promise.resolve([]),
    municipioId ? contar(['time_id'], { municipioIbgeId: municipioId }) : Promise.resolve([]),
    t.estado ? contar(['time_id'], { estadoDbId: t.estado.id }) : Promise.resolve([]),
  ])
  const centro =
    t.bairro && t.bairro.lat !== null && t.bairro.lon !== null
      ? ([t.bairro.lon, t.bairro.lat] as [number, number])
      : t.municipio && t.municipio.lat !== null && t.municipio.lon !== null
        ? ([t.municipio.lon, t.municipio.lat] as [number, number])
        : null
  const mapear = (l: { time_id: number; total: number }) => ({ timeId: l.time_id, total: l.total })
  return {
    territorio: t,
    centro,
    bairro: porBairro.filter((l) => l.bairro_id === bairroId).map(mapear),
    cidade: porCidade.map(mapear),
    estado: porEstado.map(mapear),
  }
}
