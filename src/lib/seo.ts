import { useEffect } from 'react'
import { SLOGAN } from './site'

export const TITULO_SITE = 'O Brasil é de qual torcida? · TorcidaRank'
export const DESCRICAO_SITE = `${SLOGAN}. O mapa de calor das torcidas do Brasil: veja onde cada time domina, do estado ao bairro. Marque seu território.`
/** Título de compartilhamento das páginas sem título próprio (og:title). */
export const TITULO_COMPARTILHAR = 'TorcidaRank: o ranking das maiores torcidas'

function definirMeta(seletor: string, atributo: 'name' | 'property', chave: string, valor: string) {
  let meta = document.head.querySelector<HTMLMetaElement>(seletor)
  if (!meta) {
    meta = document.createElement('meta')
    meta.setAttribute(atributo, chave)
    document.head.appendChild(meta)
  }
  meta.content = valor
}

/**
 * <title> e descrição por rota (ux-site §10). `titulo` null = título padrão
 * do site ("O Brasil é de qual torcida?").
 */
export function useSeo(titulo: string | null, descricao: string = DESCRICAO_SITE) {
  useEffect(() => {
    const completo = titulo ? `${titulo} · TorcidaRank` : TITULO_SITE
    document.title = completo
    definirMeta('meta[name="description"]', 'name', 'description', descricao)
    definirMeta('meta[property="og:title"]', 'property', 'og:title', titulo ? completo : TITULO_COMPARTILHAR)
    definirMeta('meta[property="og:description"]', 'property', 'og:description', descricao)
  }, [titulo, descricao])
}
