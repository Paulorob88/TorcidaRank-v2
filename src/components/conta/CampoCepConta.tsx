import { useEffect, useRef, useState } from 'react'
import { apenasDigitos, mascararCep } from '../../lib/validadores'
import { buscarCep, FalhaCep, type EnderecoCep } from '../../services/cep'
import { Icone } from '../Icone'
import { CampoTexto } from './CampoTexto'

type Estado = { tipo: 'ocioso' } | { tipo: 'buscando' } | { tipo: 'ok' } | { tipo: 'erro'; mensagem: string; podeRepetir: boolean }

/**
 * CEP com consulta ao completar 8 dígitos (paridade com o _onCepChanged da v1).
 * O resultado aparece num cartão; `cepInicial` (vindo da home) já dispara a consulta.
 */
export function CampoCepConta({ endereco, onEndereco, cepInicial }: { endereco: EnderecoCep | null; onEndereco: (e: EnderecoCep | null) => void; cepInicial?: string | null }) {
  const [valor, setValor] = useState(endereco ? mascararCep(endereco.cep) : cepInicial ? mascararCep(cepInicial) : '')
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
        mensagem: falha?.message ?? 'Serviço de CEP indisponível. Tente de novo em instantes.',
        podeRepetir: !falha || falha.codigo === 'indisponivel',
      })
    }
  }

  // CEP trazido da home: consulta uma vez ao abrir.
  const iniciou = useRef(false)
  useEffect(() => {
    if (iniciou.current || endereco || !cepInicial || apenasDigitos(cepInicial).length !== 8) return
    iniciou.current = true
    void consultar(apenasDigitos(cepInicial))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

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
    <div className="conta-cep">
      <CampoTexto
        rotulo="CEP"
        icone="location_on"
        inputMode="numeric"
        autoComplete="postal-code"
        placeholder="00000-000"
        value={valor}
        onChange={(e) => mudar(e.target.value)}
        erro={estado.tipo === 'erro' ? estado.mensagem : null}
        sufixo={
          estado.tipo === 'buscando' ? (
            <span className="s-girador" role="status" aria-label="Consultando CEP" />
          ) : estado.tipo === 'ok' ? (
            <Icone nome="check_circle" tamanho={20} preenchido className="s-ciano" />
          ) : null
        }
        ajuda={
          estado.tipo === 'erro' && estado.podeRepetir ? (
            <button type="button" className="conta-link" onClick={() => void consultar(apenasDigitos(valor))}>
              Tentar de novo
            </button>
          ) : undefined
        }
      />
      {estado.tipo === 'ok' && endereco && (
        <div className="conta-cep__cartao" role="status">
          <Icone nome="place" tamanho={22} className="s-gold" />
          <div>
            <strong>{endereco.bairro}</strong>
            <span className="s-legenda">
              {endereco.cidade} · {endereco.uf}
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
