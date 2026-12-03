import type { Territorio } from '../services/territorio'

/** Link do ranking do nível abaixo do território (fluxo "Exploração", ux-site §6). */
export function linkRanking(t: Territorio): { para: string; rotulo: string } {
  if (t.nivel === 'brasil') return { para: '/ranking?nivel=estado', rotulo: 'Ver ranking de estados' }
  if (t.nivel === 'estado' && t.estado) return { para: `/ranking?nivel=municipio&uf=${t.estado.sigla}`, rotulo: `Ver ranking de cidades de ${t.estado.sigla}` }
  const uf = t.estado ? `&uf=${t.estado.sigla}` : ''
  if (t.municipio) return { para: `/ranking?nivel=bairro${uf}&cidade=${t.municipio.id}`, rotulo: `Ver ranking de bairros de ${t.municipio.nome}` }
  return { para: '/ranking', rotulo: 'Ver ranking' }
}
