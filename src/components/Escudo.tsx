interface EscudoProps {
  sigla: string
  cor: string
  escudoUrl?: string | null
  tamanho?: number
  destaque?: boolean
}

/** Disco com a sigla do time na cor primária (ou o escudo, quando houver imagem). */
export function Escudo({ sigla, cor, escudoUrl, tamanho = 34, destaque = false }: EscudoProps) {
  const classe = `escudo${destaque ? ' escudo--destaque' : ''}`
  const estilo = { width: tamanho, height: tamanho, fontSize: tamanho * 0.28 }
  if (escudoUrl) {
    return <img className={classe} style={estilo} src={escudoUrl} alt={sigla} loading="lazy" />
  }
  return (
    <span className={classe} style={{ ...estilo, background: cor }} aria-label={sigla} role="img">
      {sigla.slice(0, 3)}
    </span>
  )
}
