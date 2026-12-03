import { ICONE_SEXO, ROTULO_SEXO, SEXOS, type Sexo } from '../lib/sexo'
import { Icone } from './Icone'

interface SeletorSexoProps {
  valor: Sexo | null
  onMudar: (valor: Sexo | null) => void
  /** compacto: só ícones (painel do mapa); completo: ícone + rótulo (formulários). */
  variante?: 'compacto' | 'completo'
  /** Em filtros, tocar de novo no ativo limpa a seleção; em formulários, não. */
  permiteLimpar?: boolean
}

const TINTA: Record<Sexo, string> = {
  masculino: 'ciano',
  feminino: 'gold',
  outro: 'neutro',
  prefiro_nao_informar: 'neutro',
}

export function SeletorSexo({ valor, onMudar, variante = 'compacto', permiteLimpar = true }: SeletorSexoProps) {
  return (
    <div className={`sexo sexo--${variante}`} role="radiogroup" aria-label="Sexo">
      {SEXOS.map((s) => {
        const ativo = valor === s
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={ativo}
            aria-label={ROTULO_SEXO[s]}
            title={ROTULO_SEXO[s]}
            className={`sexo__opcao sexo__opcao--${TINTA[s]}${ativo ? ' sexo__opcao--on' : ''}`}
            onClick={() => onMudar(ativo && permiteLimpar ? null : s)}
          >
            <Icone nome={ICONE_SEXO[s]} tamanho={variante === 'compacto' ? 17 : 16} />
            {variante === 'completo' && <span>{ROTULO_SEXO[s]}</span>}
          </button>
        )
      })}
    </div>
  )
}
