import { useState } from 'react'
import { ICONE_SEXO, ROTULO_SEXO, SEXOS, type Sexo } from '../lib/sexo'
import { Folha, ItemFolha } from './Folha'
import { Icone } from './Icone'

interface ChipProps {
  icone: string
  rotulo: string
  ativo: boolean
  onClick: () => void
}

/** Chip de filtro (FilterChip de screens-v2.jsx). */
export function Chip({ icone, rotulo, ativo, onClick }: ChipProps) {
  return (
    <button type="button" className={`chip${ativo ? ' chip--on' : ''}`} onClick={onClick} aria-pressed={ativo}>
      <Icone nome={icone} tamanho={15} />
      {rotulo}
      <Icone nome="expand_more" tamanho={15} />
    </button>
  )
}

/** Chip + folha de escolha do sexo (filtro opcional). */
export function ChipSexo({ valor, onMudar }: { valor: Sexo | null; onMudar: (s: Sexo | null) => void }) {
  const [aberta, setAberta] = useState(false)
  const escolher = (s: Sexo | null) => {
    onMudar(s)
    setAberta(false)
  }
  return (
    <>
      <Chip
        icone={valor ? ICONE_SEXO[valor] : 'wc'}
        rotulo={valor ? ROTULO_SEXO[valor] : 'Todos os sexos'}
        ativo={valor !== null}
        onClick={() => setAberta(true)}
      />
      <Folha aberta={aberta} titulo="Filtrar por sexo" onFechar={() => setAberta(false)}>
        <ItemFolha selecionado={valor === null} onClick={() => escolher(null)} inicio={<Icone nome="wc" tamanho={20} />}>
          Todos os sexos
        </ItemFolha>
        {SEXOS.map((s) => (
          <ItemFolha key={s} selecionado={valor === s} onClick={() => escolher(s)} inicio={<Icone nome={ICONE_SEXO[s]} tamanho={20} />}>
            {ROTULO_SEXO[s]}
          </ItemFolha>
        ))}
      </Folha>
    </>
  )
}
