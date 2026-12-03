interface IconeProps {
  nome: string
  tamanho?: number
  cor?: string
  preenchido?: boolean
  peso?: number
  className?: string
}

/** Ícone Material Symbols Rounded (fonte carregada no index.html). */
export function Icone({ nome, tamanho = 18, cor, preenchido = false, peso = 400, className }: IconeProps) {
  return (
    <span
      aria-hidden="true"
      className={`icone${className ? ` ${className}` : ''}`}
      style={{
        fontSize: tamanho,
        color: cor,
        fontVariationSettings: `'FILL' ${preenchido ? 1 : 0}, 'wght' ${peso}, 'GRAD' 0, 'opsz' 24`,
      }}
    >
      {nome}
    </span>
  )
}
