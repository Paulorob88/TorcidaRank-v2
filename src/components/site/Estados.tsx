import type { CSSProperties, ReactNode } from 'react'
import { Icone } from '../Icone'

/** Bloco de carregamento no formato final (nunca um spinner solto, ux-site §7). */
export function Esqueleto({ largura = '100%', altura = 16, raio, estilo }: { largura?: string | number; altura?: number; raio?: number; estilo?: CSSProperties }) {
  return <span className="s-esqueleto" aria-hidden="true" style={{ width: largura, height: altura, borderRadius: raio, ...estilo }} />
}

interface VazioProps {
  icone?: string
  titulo: string
  children?: ReactNode
  acao?: ReactNode
}

/** Estado vazio desenhado: ícone em traço + frase + ação. */
export function Vazio({ icone = 'map', titulo, children, acao }: VazioProps) {
  return (
    <div className="s-vazio">
      <Icone nome={icone} tamanho={36} className="s-vazio__icone" />
      <p className="s-vazio__titulo">{titulo}</p>
      {children && <p>{children}</p>}
      {acao}
    </div>
  )
}

/** Variante do vazio para recortes protegidos pelo k-anonimato (K = 5). */
export function VazioK({ acao }: { acao?: ReactNode }) {
  return (
    <Vazio icone="lock" titulo="Menos de 5 torcedores neste recorte" acao={acao}>
      Escondemos para proteger quem está aqui.
    </Vazio>
  )
}

/** Erro com mensagem humana e "Tentar de novo". */
export function ErroCarga({ mensagem, onTentar }: { mensagem?: string; onTentar?: () => void }) {
  return (
    <div className="s-vazio s-vazio--erro" role="alert">
      <Icone nome="cloud_off" tamanho={36} className="s-vazio__icone" />
      <p className="s-vazio__titulo">Não foi possível carregar</p>
      <p>{mensagem ?? 'Verifique sua conexão e tente de novo.'}</p>
      {onTentar && (
        <button type="button" className="s-botao s-botao--secundario s-botao--pequeno" onClick={onTentar}>
          <Icone nome="refresh" tamanho={18} />
          Tentar de novo
        </button>
      )}
    </div>
  )
}
