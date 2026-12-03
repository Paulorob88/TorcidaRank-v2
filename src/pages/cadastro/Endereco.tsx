import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { PostgrestError } from '@supabase/supabase-js'
import { useAuth } from '../../auth/contexto'
import { ROTA_ETAPA } from '../../auth/rotas'
import { CampoCep } from '../../components/CampoCep'
import { Botao, CabecalhoAuth, Campo, MensagemErro } from '../../components/Formulario'
import { SeletorSexo } from '../../components/SeletorSexo'
import type { Sexo } from '../../lib/sexo'
import {
  apenasDigitos,
  celularValido,
  cpfValido,
  dataIsoLocal,
  IDADE_MINIMA,
  mascararCelular,
  mascararCpf,
  nascimentoValido,
} from '../../lib/validadores'
import { mensagemDuplicidade, salvarEndereco } from '../../services/cadastro'
import type { EnderecoCep } from '../../services/cep'

/** Etapa 3 do cadastro: CEP + CPF + celular + nascimento + sexo (address_screen.dart). */
export default function Endereco() {
  const { usuario, recarregarPerfil, sair } = useAuth()
  const navegar = useNavigate()
  const [endereco, setEndereco] = useState<EnderecoCep | null>(null)
  const [cpf, setCpf] = useState('')
  const [cpfTocado, setCpfTocado] = useState(false)
  const [celular, setCelular] = useState('')
  const [nascimento, setNascimento] = useState('')
  const [sexo, setSexo] = useState<Sexo | null>(null)
  const [hoje] = useState(() => dataIsoLocal(new Date()))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const cpfDigitos = apenasDigitos(cpf)
  const erroCpf =
    cpfDigitos.length === 0
      ? null
      : cpfDigitos.length < 11
        ? cpfTocado
          ? 'CPF incompleto. Verifique os 11 dígitos.'
          : null
        : cpfValido(cpfDigitos)
          ? null
          : 'CPF inválido. Verifique os dígitos e tente novamente.'
  const erroCelular = apenasDigitos(celular).length === 11 && !celularValido(celular) ? 'Celular inválido.' : null
  const erroNascimento = nascimento && !nascimentoValido(nascimento) ? `Você precisa ter pelo menos ${IDADE_MINIMA} anos.` : null

  const podeSalvar =
    !salvando &&
    endereco !== null &&
    cpfValido(cpf) &&
    celularValido(celular) &&
    sexo !== null &&
    nascimentoValido(nascimento)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!podeSalvar || !usuario || !endereco || !sexo) return
    setSalvando(true)
    setErro(null)
    try {
      await salvarEndereco(usuario.id, { endereco, cpf, celular, sexo, dataNascimento: nascimento })
      await recarregarPerfil()
      navegar(ROTA_ETAPA.time, { replace: true })
    } catch (falha) {
      console.error('[endereço] salvar', falha)
      setErro(mensagemDuplicidade(falha as PostgrestError) ?? 'Erro ao salvar. Tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <form className="tela-auth" onSubmit={salvar} noValidate>
      <CabecalhoAuth
        passo="3 / 4"
        acao={
          <button type="button" className="botao-texto botao-texto--discreto" onClick={() => void sair()}>
            Sair
          </button>
        }
      />
      <h1 className="tela-auth__titulo">
        Onde você <span className="gold">torce?</span>
      </h1>
      <p className="tela-auth__texto">
        Seu CEP define seu território no mapa e não é compartilhado com outros usuários. CPF e celular garantem uma
        conta por pessoa. Sexo e data de nascimento alimentam estatísticas agregadas e nunca identificam você.
      </p>

      <div className="tela-auth__campos">
        <CampoCep endereco={endereco} onEndereco={setEndereco} />
        <Campo
          icone="badge"
          rotulo="CPF"
          inputMode="numeric"
          value={cpf}
          onChange={(e) => setCpf(mascararCpf(e.target.value))}
          onBlur={() => setCpfTocado(true)}
          erro={erroCpf}
        />
        <Campo
          icone="smartphone"
          rotulo="Celular (XX) XXXXX-XXXX"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={celular}
          onChange={(e) => setCelular(mascararCelular(e.target.value))}
          erro={erroCelular}
        />
        <Campo
          icone="cake"
          rotulo="Data de nascimento"
          type="date"
          min="1906-01-01"
          max={hoje}
          value={nascimento}
          onChange={(e) => setNascimento(e.target.value)}
          erro={erroNascimento}
        />
        <div>
          <p className="rotulo-secao">Sexo</p>
          <SeletorSexo valor={sexo} onMudar={setSexo} variante="completo" permiteLimpar={false} />
        </div>
      </div>

      <MensagemErro>{erro}</MensagemErro>
      <Botao carregando={salvando} desabilitado={!podeSalvar}>
        Continuar
      </Botao>
      <p className="tela-auth__legal">
        Seu CEP nunca aparece para outros usuários. Usamos apenas para posicionar você no mapa.{' '}
        <Link to="/privacidade">Política de privacidade</Link>.
      </p>
    </form>
  )
}
