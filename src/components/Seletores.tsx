import { useMemo, useState } from 'react'
import { filtrarTimes } from '../lib/busca'
import type { Estado, Time } from '../services/catalogo'
import { Escudo } from './Escudo'
import { Folha, ItemFolha } from './Folha'
import { Icone } from './Icone'

interface FolhaTimesProps {
  aberta: boolean
  times: Time[]
  selecionadoId: number | null
  onEscolher: (id: number | null) => void
  onFechar: () => void
  rotuloTodos?: string
}

export function FolhaTimes({ aberta, times, selecionadoId, onEscolher, onFechar, rotuloTodos = 'Todos os times' }: FolhaTimesProps) {
  const [busca, setBusca] = useState('')
  const filtrados = useMemo(() => filtrarTimes(times, busca), [times, busca])
  const escolher = (id: number | null) => {
    onEscolher(id)
    setBusca('')
    onFechar()
  }
  return (
    <Folha aberta={aberta} titulo="Filtrar por time" onFechar={onFechar}>
      <label className="busca">
        <Icone nome="search" tamanho={18} />
        <input
          type="search"
          placeholder="Buscar time..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          aria-label="Buscar time"
        />
      </label>
      <ItemFolha
        selecionado={selecionadoId === null}
        onClick={() => escolher(null)}
        inicio={<Icone nome="sports_soccer" tamanho={20} cor="var(--tr-cyan)" />}
      >
        {rotuloTodos}
      </ItemFolha>
      {filtrados.map((t) => (
        <ItemFolha
          key={t.id}
          selecionado={t.id === selecionadoId}
          onClick={() => escolher(t.id)}
          inicio={<Escudo sigla={t.sigla} cor={t.corPrimaria} escudoUrl={t.escudoUrl} tamanho={28} />}
          detalhe={`${t.uf}${t.serie ? ` · Série ${t.serie}` : ''}`}
        >
          {t.nome}
        </ItemFolha>
      ))}
      {filtrados.length === 0 && <p className="vazio">Nenhum time encontrado.</p>}
    </Folha>
  )
}

interface FolhaEstadosProps {
  aberta: boolean
  estados: Estado[]
  selecionadoSigla: string | null
  onEscolher: (estado: Estado | null) => void
  onFechar: () => void
}

export function FolhaEstados({ aberta, estados, selecionadoSigla, onEscolher, onFechar }: FolhaEstadosProps) {
  const escolher = (e: Estado | null) => {
    onEscolher(e)
    onFechar()
  }
  return (
    <Folha aberta={aberta} titulo="Filtrar por estado" onFechar={onFechar}>
      <ItemFolha
        selecionado={selecionadoSigla === null}
        onClick={() => escolher(null)}
        inicio={<Icone nome="public" tamanho={20} cor="var(--tr-cyan)" />}
      >
        Todo o Brasil
      </ItemFolha>
      {estados.map((e) => (
        <ItemFolha key={e.id} selecionado={e.sigla === selecionadoSigla} onClick={() => escolher(e)}>
          {e.sigla} · {e.nome}
        </ItemFolha>
      ))}
    </Folha>
  )
}
