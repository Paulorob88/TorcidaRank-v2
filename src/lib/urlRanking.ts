import { ehSexo, type Sexo } from './sexo'

export type NivelUrl = 'estado' | 'municipio' | 'bairro'

/** /ranking?nivel=bairro&uf=SP&cidade=3280&time=palmeiras&sexo=feminino */
export interface EstadoRankingUrl {
  nivel: NivelUrl
  uf: string | null
  cidade: number | null
  time: string | null
  sexo: Sexo | null
}

export function lerEstadoRanking(p: URLSearchParams): EstadoRankingUrl {
  const n = p.get('nivel')
  const nivel: NivelUrl = n === 'estado' || n === 'bairro' ? n : 'municipio'
  const uf = p.get('uf')
  const ufValida = nivel !== 'estado' && uf && /^[A-Za-z]{2}$/.test(uf) ? uf.toUpperCase() : null
  const cidade = Number(p.get('cidade'))
  const sexo = p.get('sexo')
  return {
    nivel,
    uf: ufValida,
    // Escopo por cidade só existe em bairros e depende da UF.
    cidade: nivel === 'bairro' && ufValida && Number.isInteger(cidade) && cidade > 0 ? cidade : null,
    time: p.get('time')?.trim() || null,
    sexo: ehSexo(sexo) ? sexo : null,
  }
}

export function escreverEstadoRanking(e: EstadoRankingUrl): URLSearchParams {
  const p = new URLSearchParams()
  p.set('nivel', e.nivel)
  if (e.uf && e.nivel !== 'estado') p.set('uf', e.uf)
  if (e.cidade && e.nivel === 'bairro' && e.uf) p.set('cidade', String(e.cidade))
  if (e.time) p.set('time', e.time)
  if (e.sexo) p.set('sexo', e.sexo)
  return p
}
