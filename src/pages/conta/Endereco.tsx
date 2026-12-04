import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { PostgrestError } from '@supabase/supabase-js'
import { useAuth } from '../../auth/contexto'
import { ROTA_ETAPA } from '../../auth/rotas'
import { AvisoPrazoCadastro } from '../../components/conta/AvisoPrazoCadastro'
import { CampoCepConta } from '../../components/conta/CampoCepConta'
import { CampoTexto, ErroFormulario } from '../../components/conta/CampoTexto'
import { GrupoSexo } from '../../components/conta/GrupoSexo'
import { DialogoExcluirConta } from '../../components/conta/DialogoExcluirConta'
import { LayoutConta, Stepper } from '../../components/conta/LayoutConta'
import { Dialogo } from '../../components/site/Dialogo'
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
  const [endereco, setEndereco] = useState<EnderecoCep | null>(null)
  const [cpf, setCpf] = useState('')
  const [cpfTocado, setCpfTocado] = useState(false)
  const [celular, setCelular] = useState('')
  const [nascimento, setNascimento] = useState('')
  const [sexo, setSexo] = useState<Sexo | null>(null)
  const [hoje] = useState(() => dataIsoLocal(new Date()))
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  /** Saída de quem não mora no Brasil: aviso → (opcional) exclusão da conta. */
  const [saida, setSaida] = useState<'aviso' | 'excluir' | null>(null)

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
        <Stepper atual={2} />
        <header className="conta-form__cabecalho">
          <h1 className="s-h1">
            Onde você <span className="s-gold">torce?</span>
          </h1>
          <p className="s-texto-2">
            Seu CEP posiciona sua torcida no bairro e nunca aparece para ninguém. CPF e celular garantem uma conta por pessoa. Sexo e nascimento só entram em
            estatísticas agregadas.
          </p>
        </header>
        <AvisoPrazoCadastro />

        <CampoCepConta endereco={endereco} onEndereco={setEndereco} />
        <p className="conta-fora">
          <button type="button" className="conta-link" onClick={() => setSaida('aviso')}>
            Não moro no Brasil
          </button>
        </p>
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
      {saida === 'aviso' && (
        <Dialogo titulo="Por enquanto, só no Brasil" onFechar={() => setSaida(null)}>
          <div className="s-dialogo__form">
            <p className="s-texto-2">
              O TorcidaRank ainda está disponível apenas para torcedores que moram no Brasil. Se quiser, você pode excluir agora a conta criada com o Google, e nenhum
              dado seu fica guardado.
            </p>
            <div className="s-dialogo__acoes">
              <button type="button" className="s-botao s-botao--fantasma" onClick={() => setSaida(null)}>
                Voltar
              </button>
              <button type="button" className="s-botao s-botao--perigo" onClick={() => setSaida('excluir')}>
                Excluir minha conta
              </button>
            </div>
          </div>
        </Dialogo>
      )}
      {saida === 'excluir' && <DialogoExcluirConta onFechar={() => setSaida(null)} />}
    </LayoutConta>
  )
}
