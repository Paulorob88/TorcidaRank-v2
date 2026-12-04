import { useState } from 'react'
import { corDoAnel, EMPATE } from '../../lib/coresComparacao'
import { formatarInteiro } from '../../lib/formatar'
import { CAIXA_BRASIL, CAMINHO_CONTORNO, CAMINHO_ESTADOS } from '../../lib/geoBrasil'
import { enquadrar, matrizCamera, naTela, projetar } from '../../lib/projecaoBrasil'
import type { Duelo } from '../../services/duelo'
import { PontoLado, type LadosDuelo } from '../mapa/PontoLado'

/** Tamanho de referência do desenho (o SVG escala com o cartão). */
const LARGURA = 640
const ALTURA = 560
const MARGEM = 24

interface Circulo {
  id: number
  x: number
  y: number
  r: number
  lado: 'a' | 'b' | 'empate'
  a: number
  b: number
  cidade: string
}

/**
 * "Quem lidera onde" na home, sem MapLibre nem tiles (2026-12-04): o Brasil em
 * SVG e um círculo por cidade na cor do time que lidera (cinza no empate), com
 * anel de 2 px; o raio cresce com o total (log). Passar o mouse ou tocar mostra
 * a cidade e o placar; a legenda e o placar ao lado trazem os mesmos dados.
 */
export function MapaDueloSvg({ duelo, lados, rotulo, className }: { duelo: Duelo; lados: LadosDuelo; rotulo: string; className?: string }) {
  const [dica, setDica] = useState<Circulo | null>(null)
  const camera = enquadrar(CAIXA_BRASIL, LARGURA, ALTURA, { top: MARGEM, right: MARGEM, bottom: MARGEM, left: MARGEM })
  const circulos: Circulo[] = duelo.areas
    .flatMap((x) => {
      const c = duelo.cidades.get(x.areaId)
      if (!c || c.lat === null || c.lon === null) return []
      const [px, py] = naTela(projetar(c.lon, c.lat), camera, LARGURA, ALTURA)
      const total = x.a + x.b
      return [{ id: x.areaId, x: px, y: py, r: 5 + (13 * Math.min(Math.log1p(total), 7)) / 7, lado: x.lado, a: x.a, b: x.b, cidade: c.uf ? `${c.nome} · ${c.uf}` : c.nome }]
    })
    // Os maiores embaixo, para os pequenos continuarem visíveis.
    .sort((p, q) => q.r - p.r)
  const cor = (l: Circulo['lado']) => (l === 'a' ? lados.a.cor : l === 'b' ? lados.b.cor : EMPATE)
  const lider = dica ? (dica.lado === 'a' ? lados.a : dica.lado === 'b' ? lados.b : null) : null

  return (
    <div className={`s-mapa mapa-duelo-svg${className ? ` ${className}` : ''}`} role="region" aria-label={rotulo} onMouseLeave={() => setDica(null)}>
      <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} className="mapa-duelo-svg__svg" aria-hidden="true" focusable="false">
        <g transform={`matrix(${matrizCamera(camera, LARGURA, ALTURA).join(' ')})`}>
          <path className="mapa-duelo-svg__estados" d={CAMINHO_ESTADOS} vectorEffect="non-scaling-stroke" />
          <path className="mapa-duelo-svg__contorno" d={CAMINHO_CONTORNO} vectorEffect="non-scaling-stroke" />
        </g>
        {circulos.map((c) => (
          <circle
            key={c.id}
            cx={c.x}
            cy={c.y}
            r={c.r}
            fill={cor(c.lado)}
            fillOpacity={0.9}
            stroke={corDoAnel(cor(c.lado))}
            strokeWidth={2}
            onMouseEnter={() => setDica(c)}
            onClick={() => setDica(c)}
          />
        ))}
      </svg>
      {dica && (
        <div className="s-dica-mapa" style={{ left: `${(dica.x / LARGURA) * 100}%`, top: `${(dica.y / ALTURA) * 100}%` }} aria-hidden="true">
          <strong>{dica.cidade}</strong>
          <span className="s-dica-mapa__lider">
            <PontoLado cor={lider?.cor ?? EMPATE} />
            {lider ? `${lider.nome} na frente` : 'Empate'}
          </span>
          <span className="s-dica-mapa__placar">
            {lados.a.nome} {formatarInteiro(dica.a)} × {formatarInteiro(dica.b)} {lados.b.nome}
          </span>
        </div>
      )}
    </div>
  )
}
