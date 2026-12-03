import { ehSexo, type Sexo } from './sexo'

/** Níveis aceitos em ?sel=nivel:id */
export const NIVEIS_SELECAO = ['municipio', 'distrito', 'bairro'] as const
export type NivelSelecao = (typeof NIVEIS_SELECAO)[number]

/** Estado do explorador na URL (ux-site §3): /mapa?time=palmeiras&uf=SP&sexo=feminino&z=6.2&c=-46.6,-23.5&sel=municipio:3280 */
export interface EstadoMapaUrl {
  time: string | null
  uf: string | null
  sexo: Sexo | null
  zoom: number | null
  centro: [number, number] | null
  selecao: { nivel: NivelSelecao; id: number } | null
}

function numero(valor: string | null): number | null {
  if (valor === null || valor.trim() === '') return null
  const n = Number(valor)
  return Number.isFinite(n) ? n : null
}

export function lerEstadoMapa(p: URLSearchParams): EstadoMapaUrl {
  const zoom = numero(p.get('z'))
  const [lon, lat] = (p.get('c') ?? '').split(',').map((v) => numero(v))
  const centro = lon !== null && lat !== null && lon !== undefined && lat !== undefined && Math.abs(lon) <= 180 && Math.abs(lat) <= 90 ? ([lon, lat] as [number, number]) : null
  const [nivel, idTexto] = (p.get('sel') ?? '').split(':')
  const id = numero(idTexto ?? null)
  const sexo = p.get('sexo')
  const uf = p.get('uf')
  return {
    time: p.get('time')?.trim() || null,
    uf: uf && /^[A-Za-z]{2}$/.test(uf) ? uf.toUpperCase() : null,
    sexo: ehSexo(sexo) ? sexo : null,
    zoom: zoom !== null && zoom >= 2 && zoom <= 16 ? zoom : null,
    centro,
    selecao: (NIVEIS_SELECAO as readonly string[]).includes(nivel) && id !== null && Number.isInteger(id) ? { nivel: nivel as NivelSelecao, id } : null,
  }
}

/** Grava o estado na URL mantendo só os parâmetros com valor. */
export function escreverEstadoMapa(e: EstadoMapaUrl): URLSearchParams {
  const p = new URLSearchParams()
  if (e.time) p.set('time', e.time)
  if (e.uf) p.set('uf', e.uf)
  if (e.sexo) p.set('sexo', e.sexo)
  if (e.selecao) p.set('sel', `${e.selecao.nivel}:${e.selecao.id}`)
  if (e.zoom !== null) p.set('z', e.zoom.toFixed(2))
  if (e.centro) p.set('c', `${e.centro[0].toFixed(4)},${e.centro[1].toFixed(4)}`)
  return p
}
