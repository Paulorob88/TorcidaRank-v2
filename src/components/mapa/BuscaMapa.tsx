import { useEffect, useId, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { normalizarBusca } from '../../lib/busca'
import type { Estado, Time } from '../../services/catalogo'
import { buscarMunicipios, type ResultadoMunicipio } from '../../services/territorio'
import { Icone } from '../Icone'
import { Monograma } from '../site/Monograma'

export type ItemBusca =
  | { tipo: 'estado'; estado: Estado }
  | { tipo: 'time'; time: Time }
  | { tipo: 'municipio'; municipio: ResultadoMunicipio }

interface BuscaMapaProps {
  estados: Estado[]
  times: Time[]
  onEscolher: (item: ItemBusca) => void
  campoRef?: Ref<HTMLInputElement>
}

const DEBOUNCE_MS = 250

function chave(item: ItemBusca): string {
  if (item.tipo === 'estado') return `e${item.estado.id}`
  if (item.tipo === 'time') return `t${item.time.id}`
  return `m${item.municipio.id}`
}

/**
 * Busca do explorador (RF-MAP-006, ux-site §5.2): estados e times saem do
 * catálogo; municípios com debounce de 250 ms e mínimo de 3 letras. Bairros
 * ficam fora: chega-se a eles pelo drill-down.
 */
export function BuscaMapa({ estados, times, onEscolher, campoRef }: BuscaMapaProps) {
  const id = useId()
  const [termo, setTermo] = useState('')
  const [municipios, setMunicipios] = useState<{ termo: string; lista: ResultadoMunicipio[] }>({ termo: '', lista: [] })
  const [aberto, setAberto] = useState(false)
  const [ativo, setAtivo] = useState(0)
  const [falhou, setFalhou] = useState(false)
  const raiz = useRef<HTMLDivElement>(null)

  const q = normalizarBusca(termo.trim())
  const estadosFiltrados = q.length >= 2 ? estados.filter((e) => normalizarBusca(e.nome).includes(q) || normalizarBusca(e.sigla) === q).slice(0, 4) : []
  const timesFiltrados =
    q.length >= 2 ? times.filter((t) => normalizarBusca(t.nome).includes(q) || normalizarBusca(t.sigla) === q || normalizarBusca(t.nomeCompleto).includes(q)).slice(0, 5) : []
  const listaMunicipios = municipios.termo === q ? municipios.lista : []
  const itens: ItemBusca[] = [
    ...estadosFiltrados.map((estado) => ({ tipo: 'estado' as const, estado })),
    ...timesFiltrados.map((time) => ({ tipo: 'time' as const, time })),
    ...listaMunicipios.map((municipio) => ({ tipo: 'municipio' as const, municipio })),
  ]

  useEffect(() => {
    if (q.length < 3) return
    let vigente = true
    const t = setTimeout(() => {
      buscarMunicipios(q).then(
        (lista) => {
          if (!vigente) return
          setMunicipios({ termo: q, lista })
          setFalhou(false)
        },
        (e) => {
          console.error('[busca] municípios', e)
          if (vigente) setFalhou(true)
        },
      )
    }, DEBOUNCE_MS)
    return () => {
      vigente = false
      clearTimeout(t)
    }
  }, [q])

  useEffect(() => {
    if (!aberto) return
    function fora(e: MouseEvent) {
      if (!raiz.current?.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('mousedown', fora)
    return () => document.removeEventListener('mousedown', fora)
  }, [aberto])

  function escolher(item: ItemBusca) {
    onEscolher(item)
    setTermo('')
    setAberto(false)
  }

  function tecla(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setAberto(true)
      setAtivo((i) => Math.min(i + 1, itens.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setAtivo((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && aberto && itens[ativo]) {
      e.preventDefault()
      escolher(itens[ativo])
    } else if (e.key === 'Escape') {
      setAberto(false)
    }
  }

  const mostrar = aberto && q.length >= 2
  const idLista = `${id}-lista`

  return (
    <div className="busca-mapa" ref={raiz}>
      <label className="so-leitor" htmlFor={`${id}-campo`}>
        Buscar estado, cidade ou time
      </label>
      <div className="s-campo__caixa">
        <Icone nome="search" tamanho={20} />
        <input
          ref={campoRef}
          id={`${id}-campo`}
          type="search"
          role="combobox"
          aria-expanded={mostrar}
          aria-controls={idLista}
          aria-autocomplete="list"
          aria-activedescendant={mostrar && itens[ativo] ? `${id}-${chave(itens[ativo])}` : undefined}
          placeholder="Buscar estado, cidade ou time"
          autoComplete="off"
          value={termo}
          onChange={(e) => {
            setTermo(e.target.value)
            setAtivo(0)
            setAberto(true)
          }}
          onFocus={() => setAberto(true)}
          onKeyDown={tecla}
        />
      </div>
      {mostrar && (
        <ul className="busca-mapa__lista" id={idLista} role="listbox" aria-label="Resultados da busca">
          {itens.map((item, i) => (
            <li
              key={chave(item)}
              id={`${id}-${chave(item)}`}
              role="option"
              aria-selected={i === ativo}
              className="busca-mapa__item"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => escolher(item)}
              onMouseEnter={() => setAtivo(i)}
            >
              {item.tipo === 'estado' && (
                <>
                  <Icone nome="map" tamanho={20} />
                  <span>{item.estado.nome}</span>
                  <span className="busca-mapa__tipo">Estado</span>
                </>
              )}
              {item.tipo === 'time' && (
                <>
                  <Monograma time={item.time} tamanho={28} decorativo />
                  <span>{item.time.nome}</span>
                  <span className="busca-mapa__tipo">Time</span>
                </>
              )}
              {item.tipo === 'municipio' && (
                <>
                  <Icone nome="location_city" tamanho={20} />
                  <span>
                    {item.municipio.nome}
                    {item.municipio.estado ? ` · ${item.municipio.estado.sigla}` : ''}
                  </span>
                  <span className="busca-mapa__tipo">Cidade</span>
                </>
              )}
            </li>
          ))}
          {itens.length === 0 && (
            <li className="busca-mapa__vazio" role="presentation">
              {falhou ? 'Não foi possível buscar cidades agora.' : q.length < 3 ? 'Digite 3 letras para buscar cidades.' : 'Nada encontrado.'}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
