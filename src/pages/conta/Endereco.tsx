import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { PostgrestError } from '@supabase/supabase-js'
import { useAuth } from '../../auth/contexto'
import { ROTA_ETAPA } from '../../auth/rotas'
import { CampoCepConta } from '../../components/conta/CampoCepConta'
import { CampoTexto, ErroFormulario } from '../../components/conta/CampoTexto'
import { GrupoSexo } from '../../components/conta/GrupoSexo'
import { LayoutConta, Stepper } from '../../components/conta/LayoutConta'
import { lerCepPendente, limparCepPendente } from '../../lib/cepPendente'
import { useSeo } from '../../lib/seo'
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
  useSeo('Seu endereço', 'Informe seu CEP para marcar seu território.')
  const { usuario, recarregarPerfil, sair } = useAuth()
  const navegar = useNavigate()
  const [cepInicial] = useState(() => lerCepPendente())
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

  const podeSalvar = !salvando && endereco !== null && cpfValido(cpf) && celularValido(celular) && sexo !== null && nascimentoValido(nascimento)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!podeSalvar || !usuario || !endereco || !sexo) return
    setSalvando(true)
    setErro(null)
    try {
      await salvarEndereco(usuario.id, { endereco, cpf, celular, sexo, dataNascimento: nascimento })
      limparCepPendente()
      await recarregarPerfil()
      navegar(ROTA_ETAPA.time, { replace: true })
    } catch (falha) {
      console.error('[endereço] salvar', falha)
      setErro(mensagemDuplicidade(falha as PostgrestError) ?? 'Erro ao salvar. Tente novamente.')
      setSalvando(false)
    }
  }

  return (
    <LayoutConta>
      <form className="conta-form" onSubmit={salvar} noValidate>
        <Stepper atual={3} />
        <header className="conta-form__cabecalho">
          <h1 className="s-h1">
            Onde você <span className="s-gold">torce?</span>
          </h1>
          <p className="s-texto-2">
            Seu CEP posiciona sua torcida no bairro e nunca aparece para ninguém. CPF e celular garantem uma conta por pessoa. Sexo e nascimento só entram em
            estatísticas agregadas.
          </p>
        </header>

        <CampoCepConta endereco={endereco} onEndereco={setEndereco} cepInicial={cepInicial} />
        <CampoTexto
          rotulo="CPF"
          icone="badge"
          inputMode="numeric"
          placeholder="000.000.000-00"
          value={cpf}
          onChange={(e) => setCpf(mascararCpf(e.target.value))}
          onBlur={() => setCpfTocado(true)}
          erro={erroCpf}
        />
        <CampoTexto
          rotulo="Celular"
          icone="smartphone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="(00) 00000-0000"
          value={celular}
          onChange={(e) => setCelular(mascararCelular(e.target.value))}
          erro={erroCelular}
        />
        <CampoTexto
          rotulo="Data de nascimento"
          icone="cake"
          type="date"
          min="1906-01-01"
          max={hoje}
          value={nascimento}
          onChange={(e) => setNascimento(e.target.value)}
          erro={erroNascimento}
        />
        <GrupoSexo valor={sexo} onMudar={setSexo} />

        <ErroFormulario>{erro}</ErroFormulario>
        <button type="submit" className="s-botao s-botao--primario s-botao--bloco" disabled={!podeSalvar}>
          {salvando ? 'Salvando…' : 'Continuar'}
        </button>
        <p className="conta-form__rodape">
          <Link to="/privacidade">Política de privacidade</Link> ·{' '}
          <button type="button" className="conta-link" onClick={() => void sair()}>
            Sair
          </button>
        </p>
      </form>
    </LayoutConta>
  )
}
