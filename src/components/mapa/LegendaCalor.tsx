import { formatarInteiro } from '../../lib/formatar'

const ROTULO_NIVEL: Record<string, string> = {
  municipio: 'municípios',
  distrito: 'distritos',
  bairro: 'bairros',
  estado: 'estados',
  regiao: 'regiões',
}

/**
 * Legenda honesta (ux-site §8): a barra mostra os valores reais do recorte
 * visível, nunca "%". Assim ninguém lê a cor como absoluta entre telas.
 */
export function LegendaCalor({ maximo, nivel, vazio }: { maximo: number; nivel: string; vazio: boolean }) {
  return (
    <div className="s-legenda-calor">
      <div className="s-legenda-calor__topo">
        <span className="s-legenda">Torcedores por ponto</span>
        {nivel && <span className="s-pilula">{ROTULO_NIVEL[nivel] ?? nivel}</span>}
      </div>
      {vazio ? (
        <p className="s-legenda">Sem torcedores na área visível.</p>
      ) : (
        <>
          <div className="s-legenda-calor__rampa" aria-hidden="true" />
          <div className="s-legenda-calor__escala">
            <span>menos · 1</span>
            <span>{formatarInteiro(Math.max(maximo, 1))} · mais</span>
          </div>
        </>
      )}
    </div>
  )
}
