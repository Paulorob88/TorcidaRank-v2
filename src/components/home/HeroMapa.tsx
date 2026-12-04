import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link } from 'react-router-dom'
import { paddingHeroBrasil } from '../../lib/focoBrasil'
import { CAIXA_BRASIL, CAIXA_UF, CAMINHO_CONTORNO, CAMINHO_ESTADOS } from '../../lib/geoBrasil'
import { corCalor } from '../../lib/paletaCalor'
import {
  cameraNoTempo,
  enquadrar,
  matrizCamera,
  naTela,
  paradaNoTempo,
  paradasComTorcida,
  projetar,
  ROTEIRO_HERO,
  type Area,
  type Camera,
  type Parada,
  type Ponto,
} from '../../lib/projecaoBrasil'
import type { PontoCalor } from '../../services/heroCalor'

/** Brasil com ~85% da altura do hero (desktop), encostado no painel; o oeste passa sob o degradê do texto. */
const FRACAO_BRASIL = 0.85
const FOLGA = 24
const QUADRO_MS = 1000 / 30
const PULSO_MS = 4000
const PULSO = 0.08
const DPR_MAXIMO = 2

interface Tamanho {
  largura: number
  altura: number
  /** Largura do painel do ranking (desktop) ou 0. */
  painel: number
  desktop: boolean
}

function areaBrasil(t: Tamanho): Area {
  if (t.desktop) return paddingHeroBrasil({ largura: t.largura, altura: t.altura, direita: t.painel || 400, topo: 64, fracao: FRACAO_BRASIL, folga: FOLGA })
  // Celular: o país nos ~55% de cima, atrás do texto (como antes).
  return { top: 72, left: 16, right: 16, bottom: Math.round(t.altura * 0.06) }
}

/**
 * Câmera de um estado: no desktop, o vão visível entre o fim do degradê do texto
 * (~46% da largura) e o painel; no celular, a área do Brasil. Com folga, para o
 * estado não encostar nas bordas.
 */
function areaEstado(a: Area, t: Tamanho): Area {
  const base = t.desktop ? { ...a, left: Math.max(a.left, Math.round(t.largura * 0.46)), right: a.right + 32 } : a
  const livreL = t.largura - base.left - base.right
  const livreA = t.altura - base.top - base.bottom
  return { top: base.top + livreA * 0.1, bottom: base.bottom + livreA * 0.1, left: base.left + livreL * 0.08, right: base.right + livreL * 0.08 }
}

/** Fase do pulso de cada cidade: espalhada e estável entre renderizações. */
function fase(id: number): number {
  return ((id * 2654435761) % 1000) / 1000 * Math.PI * 2
}

interface PontoProjetado {
  p: Ponto
  peso: number
  fase: number
}

function desenharCalor(ctx: CanvasRenderingContext2D, pontos: PontoProjetado[], c: Camera, base: Camera, t: Tamanho, tempo: number, animar: boolean) {
  ctx.clearRect(0, 0, t.largura, t.altura)
  if (pontos.length === 0) return
  ctx.globalCompositeOperation = 'lighter'
  // Aproximar aumenta a mancha, mas menos que o zoom (a cidade não vira o estado).
  const ampliacao = Math.min(1.8, Math.max(1, Math.pow(c.escala / base.escala, 0.35)))
  const tamanhoBase = Math.min(t.largura, t.altura) / 900
  for (const ponto of pontos) {
    const [x, y] = naTela(ponto.p, c, t.largura, t.altura)
    const pulso = animar ? 1 + PULSO * Math.sin((2 * Math.PI * tempo) / PULSO_MS + ponto.fase) : 1
    const r = (10 + 26 * ponto.peso) * tamanhoBase * ampliacao * pulso
    if (x < -r || y < -r || x > t.largura + r || y > t.altura + r) continue
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, corCalor(ponto.peso, 0.85))
    g.addColorStop(0.3, corCalor(ponto.peso * 0.7, 0.55))
    g.addColorStop(0.65, corCalor(ponto.peso * 0.4, 0.25))
    g.addColorStop(1, corCalor(0))
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  ctx.globalCompositeOperation = 'source-over'
}

/**
 * Mapa do hero (2026-12-04), sem MapLibre nem tiles: estados em SVG, contorno
 * dourado e o calor das cidades em canvas, com pulso lento e um passeio de
 * câmera pelos estados com torcida. Sem torcedores: só o Brasil, parado.
 * Clique ou toque abre o mapa completo.
 */
export function HeroMapa({ pontos, painelRef, destino }: { pontos: PontoCalor[] | null; painelRef: RefObject<HTMLElement | null>; destino: string }) {
  const raizRef = useRef<HTMLAnchorElement>(null)
  const grupoRef = useRef<SVGGElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [tamanho, setTamanho] = useState<Tamanho | null>(null)

  // Tamanho do hero e do painel (o enquadramento depende dos dois).
  useEffect(() => {
    const raiz = raizRef.current
    if (!raiz) return
    const medir = () => {
      const desktop = window.matchMedia('(min-width: 1024px)').matches
      const painel = desktop ? Math.round(painelRef.current?.getBoundingClientRect().width ?? 0) : 0
      const largura = raiz.clientWidth
      const altura = raiz.clientHeight
      setTamanho((atual) => (atual && atual.largura === largura && atual.altura === altura && atual.painel === painel && atual.desktop === desktop ? atual : { largura, altura, painel, desktop }))
    }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(raiz)
    if (painelRef.current) observador.observe(painelRef.current)
    return () => observador.disconnect()
  }, [painelRef])

  useEffect(() => {
    const grupo = grupoRef.current
    const canvas = canvasRef.current
    const raiz = raizRef.current
    if (!tamanho || !grupo || !canvas || !raiz || tamanho.largura === 0 || tamanho.altura === 0) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_MAXIMO)
    canvas.width = Math.round(tamanho.largura * dpr)
    canvas.height = Math.round(tamanho.altura * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

    const area = areaBrasil(tamanho)
    const brasil = enquadrar(CAIXA_BRASIL, tamanho.largura, tamanho.altura, area)
    const calor = pontos ?? []
    const projetados: PontoProjetado[] = calor.map((c) => ({ p: projetar(c.lon, c.lat), peso: c.peso, fase: fase(c.id) }))
    const ufs = new Set(calor.flatMap((c) => (c.uf ? [c.uf] : [])))
    const paradas: Parada[] = calor.length === 0 ? [ROTEIRO_HERO[0]] : paradasComTorcida(ROTEIRO_HERO, ufs)
    const cameras = paradas.map((p) => {
      const caixa = p.uf ? CAIXA_UF.get(p.uf) : null
      return caixa ? enquadrar(caixa, tamanho.largura, tamanho.altura, areaEstado(area, tamanho)) : brasil
    })

    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const animar = !reduzido && calor.length > 0
    const quadro = (tempo: number) => {
      const c = animar ? cameraNoTempo(paradas, cameras, tempo) : brasil
      grupo.setAttribute('transform', `matrix(${matrizCamera(c, tamanho.largura, tamanho.altura).join(' ')})`)
      desenharCalor(ctx, projetados, c, brasil, tamanho, tempo, animar)
      // Parada atual (UF ou BR; vazio durante a viagem): marca para o QA capturar cada uma.
      const i = animar ? paradaNoTempo(paradas, tempo) : 0
      raiz.dataset.parada = i === null ? '' : (paradas[i].uf ?? 'BR')
    }
    quadro(0)
    if (!animar) return

    // Laço a 30 fps que só anda com a aba visível e o hero na tela; o tempo
    // pausado não conta, e a animação continua de onde parou.
    let tempo = 0
    let ultimo: number | null = null
    let acumulado = 0
    let pedido = 0
    let naTelaAgora = true
    const passo = (agora: number) => {
      pedido = requestAnimationFrame(passo)
      if (ultimo === null) ultimo = agora
      const delta = Math.min(agora - ultimo, 100)
      ultimo = agora
      acumulado += delta
      if (acumulado < QUADRO_MS) return
      tempo += acumulado
      acumulado = 0
      quadro(tempo)
    }
    const ligar = () => {
      if (pedido || document.hidden || !naTelaAgora) return
      ultimo = null
      pedido = requestAnimationFrame(passo)
    }
    const desligar = () => {
      cancelAnimationFrame(pedido)
      pedido = 0
    }
    const aoMudarVisibilidade = () => (document.hidden ? desligar() : ligar())
    const observador = new IntersectionObserver(([e]) => {
      naTelaAgora = e.isIntersecting
      if (naTelaAgora) ligar()
      else desligar()
    })
    observador.observe(raiz)
    document.addEventListener('visibilitychange', aoMudarVisibilidade)
    ligar()
    return () => {
      desligar()
      observador.disconnect()
      document.removeEventListener('visibilitychange', aoMudarVisibilidade)
    }
  }, [tamanho, pontos])

  return (
    <Link ref={raizRef} to={destino} className="hero-mapa" aria-label="Ver o mapa completo das torcidas" data-pontos={pontos?.length ?? 0}>
      <svg className="hero-mapa__svg" width="100%" height="100%" aria-hidden="true" focusable="false">
        <g ref={grupoRef}>
          <path className="hero-mapa__estados" d={CAMINHO_ESTADOS} vectorEffect="non-scaling-stroke" />
          <path className="hero-mapa__contorno" d={CAMINHO_CONTORNO} vectorEffect="non-scaling-stroke" />
        </g>
      </svg>
      <canvas ref={canvasRef} className="hero-mapa__calor" aria-hidden="true" />
    </Link>
  )
}
