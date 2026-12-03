import { useRef, useState } from 'react'
import { buscarCep, FalhaCep, type EnderecoCep } from '../services/cep'
import { apenasDigitos, mascararCep } from '../lib/validadores'
import { Campo } from './Formulario'
import { Icone } from './Icone'

interface CampoCepProps {
  endereco: EnderecoCep | null
  onEndereco: (endereco: EnderecoCep | null) => void
}

type Estado = { tipo: 'ocioso' } | { tipo: 'buscando' } | { tipo: 'ok' } | { tipo: 'erro'; mensagem: string; podeRepetir: boolean }

/** CEP com consulta automática ao completar 8 dígitos (fluxo _onCepChanged da v1). */
export function CampoCep({ endereco, onEndereco }: CampoCepProps) {
  const [valor, setValor] = useState(endereco ? mascararCep(endereco.cep) : '')
  const [estado, setEstado] = useState<Estado>(endereco ? { tipo: 'ok' } : { tipo: 'ocioso' })
  const consulta = useRef(0)

  async function consultar(cep: string) {
    const minha = ++consulta.current
    setEstado({ tipo: 'buscando' })
    onEndereco(null)
    try {
      const resultado = await buscarCep(cep)
      if (minha !== consulta.current) return
      onEndereco(resultado)
      setEstado({ tipo: 'ok' })
    } catch (e) {
      if (minha !== consulta.current) return
      const falha = e instanceof FalhaCep ? e : null
      setEstado({
        tipo: 'erro',
        mensagem: falha?.message ?? 'Não foi possível validar o CEP agora.',
        podeRepetir: !falha || falha.codigo === 'indisponivel',
      })
    }
  }

  function mudar(texto: string) {
    const mascarado = mascararCep(texto)
    setValor(mascarado)
    const digitos = apenasDigitos(mascarado)
    if (digitos.length === 8) {
      void consultar(digitos)
    } else if (estado.tipo !== 'ocioso') {
      consulta.current++
      setEstado({ tipo: 'ocioso' })
      onEndereco(null)
    }
  }

  return (
    <div className="campo-cep">
      <Campo
        icone="location_on"
        rotulo="CEP (00000-000)"
        inputMode="numeric"
        autoComplete="postal-code"
        value={valor}
        onChange={(e) => mudar(e.target.value)}
        sufixo={
          estado.tipo === 'buscando' ? (
            <span className="girador girador--campo" aria-label="Consultando CEP" />
          ) : estado.tipo === 'ok' ? (
            <Icone nome="check_circle" tamanho={18} cor="var(--tr-cyan)" preenchido />
          ) : null
        }
      />
      {estado.tipo === 'ok' && endereco && (
        <div className="cep-resolvido">
          <Icone nome="place" tamanho={16} />
          <span>
            {endereco.bairro} · {endereco.cidade} · {endereco.uf}
          </span>
        </div>
      )}
      {estado.tipo === 'erro' && (
        <div className="cep-erro" role="alert">
          <span>{estado.mensagem}</span>
          {estado.podeRepetir && (
            <button type="button" className="botao-texto" onClick={() => void consultar(apenasDigitos(valor))}>
              Tentar novamente
            </button>
          )}
        </div>
      )}
    </div>
  )
}
