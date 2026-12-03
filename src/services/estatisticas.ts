import { supabase } from '../lib/supabase'
import { ehSexo, type Sexo } from '../lib/sexo'
import { listarEstados } from './catalogo'
import { contar } from './contagem'

export interface FiltrosStats {
  timeId: number | null
  sexo: Sexo | null
}

export interface Fatia {
  rotulo: string
  total: number
}

export interface Estatisticas {
  torcedores: number
  times: number
  municipios: number
  bairros: number
  estados: number
  totalEstados: number
  porSexo: { sexo: Sexo; total: number }[]
  porFaixa: Fatia[]
  porRegiao: Fatia[]
  porEstado: Fatia[]
  porTime: { timeId: number; total: number }[]
}

const ORDEM_REGIAO = ['Sudeste', 'Nordeste', 'Sul', 'Norte', 'Centro-Oeste']

function ordemFaixa(rotulo: string): number {
  if (rotulo === '<10') return -1
  return Number.parseInt(rotulo, 10)
}

async function nomesRegioes(): Promise<Map<number, string>> {
  const { data, error } = await supabase.from('regioes_ibge').select('id_ibge, nome')
  if (error) throw new Error(`Falha ao carregar regiões: ${error.message}`)
  return new Map((data as { id_ibge: number; nome: string }[]).map((r) => [r.id_ibge, r.nome]))
}

/** Todas as estatísticas da tela Stats, só com contagens agregadas (stats_contagem). */
export async function buscarEstatisticas(filtros: FiltrosStats): Promise<Estatisticas> {
  const f = { timeId: filtros.timeId, sexo: filtros.sexo }
  const [porTime, porMunicipio, porBairro, porEstadoBruto, porSexoBruto, porFaixaBruto, porRegiaoBruto, estados, regioes] =
    await Promise.all([
      contar(['time_id'], f),
      contar(['municipio_ibge_id'], f),
      contar(['bairro_id'], f),
      contar(['estado_db_id'], f),
      contar(['sexo'], f),
      contar(['faixa_etaria'], f),
      contar(['regiao_id_ibge'], f),
      listarEstados(),
      nomesRegioes(),
    ])

  const nomeEstado = new Map(estados.map((e) => [e.id, e.sigla]))
  return {
    torcedores: porTime.reduce((s, l) => s + l.total, 0),
    times: porTime.length,
    municipios: porMunicipio.length,
    bairros: porBairro.length,
    estados: porEstadoBruto.length,
    totalEstados: estados.length,
    porSexo: porSexoBruto.filter((l) => ehSexo(l.sexo)).map((l) => ({ sexo: l.sexo as Sexo, total: l.total })),
    porFaixa: porFaixaBruto
      .map((l) => ({ rotulo: l.faixa_etaria, total: l.total }))
      .sort((a, b) => ordemFaixa(a.rotulo) - ordemFaixa(b.rotulo)),
    porRegiao: porRegiaoBruto
      .map((l) => ({ rotulo: regioes.get(l.regiao_id_ibge) ?? '—', total: l.total }))
      .sort((a, b) => b.total - a.total || ORDEM_REGIAO.indexOf(a.rotulo) - ORDEM_REGIAO.indexOf(b.rotulo)),
    porEstado: porEstadoBruto
      .map((l) => ({ rotulo: nomeEstado.get(l.estado_db_id) ?? '—', total: l.total }))
      .sort((a, b) => b.total - a.total),
    porTime: porTime.map((l) => ({ timeId: l.time_id, total: l.total })).sort((a, b) => b.total - a.total),
  }
}
