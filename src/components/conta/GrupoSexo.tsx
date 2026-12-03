import { useId } from 'react'
import { ROTULO_SEXO, SEXOS, type Sexo } from '../../lib/sexo'

/** Sexo como grupo de rádios nativos com aparência de chips (teclado e leitor de tela de graça). */
export function GrupoSexo({ valor, onMudar }: { valor: Sexo | null; onMudar: (s: Sexo) => void }) {
  const nome = useId()
  return (
    <fieldset className="conta-opcoes">
      <legend className="s-campo__rotulo">Sexo</legend>
      <div className="conta-opcoes__lista">
        {SEXOS.map((s) => (
          <label key={s} className="conta-opcoes__opcao">
            <input type="radio" name={nome} value={s} checked={valor === s} onChange={() => onMudar(s)} />
            <span>{ROTULO_SEXO[s]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
