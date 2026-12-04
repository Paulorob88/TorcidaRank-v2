import { useSeo } from '../lib/seo'
import { EMAIL_CONTATO } from '../lib/site'

/** Política de Privacidade pública (RNF-PRIV-001). Acessível sem login. */
export default function Privacidade() {
  useSeo('Política de Privacidade', 'Quais dados o TorcidaRank coleta, para que servem, com quem são compartilhados e como excluí-los (LGPD).')

  return (
    <div className="s-pagina">
      <article className="s-container s-texto-longo">
        <header className="s-pagina__cabecalho">
          <p className="s-sobretitulo">Privacidade</p>
          <h1 className="s-h1">Política de Privacidade</h1>
          <p className="s-legenda">Última atualização: 4 de dezembro de 2026</p>
        </header>

        <p>
          O TorcidaRank (torcidarank.com.br) mostra no mapa onde estão as torcidas de futebol do Brasil. Para isso, cada
          torcedor informa o próprio time e o CEP de onde mora. Esta política explica quais dados coletamos, para que
          servem, com quem são compartilhados e como você pode excluí-los, nos termos da Lei Geral de Proteção de Dados
          (Lei 13.709/2018 — LGPD).
        </p>
        <p>No momento, o cadastro é exclusivo para residentes no Brasil.</p>

        <h2>1. Dados que coletamos</h2>
        <ul>
          <li>
            <strong>Dados da sua conta Google</strong> — o login é só com o Google (contas @gmail.com). Ao entrar, o
            Google nos envia seu <strong>nome</strong>, seu <strong>e-mail</strong> e o endereço da sua{' '}
            <strong>foto de perfil</strong>. Usamos o nome, o e-mail e a foto só para identificar sua conta e exibi-los no seu
            perfil e no menu da conta, visíveis apenas para você. A foto é carregada direto dos servidores do Google
            (sem enviar a página de origem). Não recebemos sua senha do Google
            nem acesso a outros dados da sua conta.
          </li>
          <li>
            <strong>CPF</strong> e <strong>telefone celular</strong> — garantem uma conta por pessoa e evitam cadastros
            duplicados que distorceriam o ranking.
          </li>
          <li>
            <strong>CEP</strong> e o <strong>bairro, cidade e estado</strong> correspondentes, com a coordenada
            aproximada do CEP — posicionam sua torcida no mapa.
          </li>
          <li>
            <strong>Sexo</strong> e <strong>data de nascimento</strong> — alimentam estatísticas agregadas (por sexo e
            faixa etária) e confirmam a idade mínima de 13 anos.
          </li>
          <li>
            <strong>Time do coração</strong> — é o que contamos no mapa e no ranking.
          </li>
          <li>
            <strong>Histórico de trocas</strong> de time e de endereço — usado para aplicar os prazos mínimos entre
            trocas (180 dias para time, 90 dias para endereço).
          </li>
        </ul>
        <p>Não coletamos sua localização por GPS nem dados de navegação para publicidade.</p>

        <h2>2. Para que usamos</h2>
        <ul>
          <li>Criar e proteger sua conta.</li>
          <li>Contar você na torcida do seu time no seu bairro, cidade e estado.</li>
          <li>Gerar mapas, rankings e estatísticas sempre agregados.</li>
          <li>Prevenir fraudes e contas múltiplas.</li>
        </ul>
        <p>
          Nenhum outro usuário vê seus dados pessoais. O que aparece no site são apenas números agregados (quantos
          torcedores de cada time existem em uma região). Seu CEP, CPF, telefone e data de nascimento nunca são exibidos.
        </p>

        <h2>3. Base legal</h2>
        <p>
          Tratamos seus dados com base no seu consentimento, dado ao criar a conta, e na execução do serviço que você
          solicitou (art. 7º, I e V, da LGPD). Você pode revogar o consentimento a qualquer momento excluindo sua conta.
        </p>

        <h2>4. Com quem compartilhamos</h2>
        <p>Não vendemos dados. Usamos fornecedores que processam dados apenas para operar o serviço:</p>
        <ul>
          <li>
            <strong>Supabase</strong> — banco de dados e autenticação, onde seus dados ficam armazenados.
          </li>
          <li>
            <strong>Google</strong> — login (OAuth). O Google fica sabendo que você entrou no TorcidaRank.
          </li>
          <li>
            <strong>Resend</strong> — envio de e-mails de serviço, quando necessário.
          </li>
          <li>
            <strong>CEP Aberto</strong> — consulta do endereço a partir do CEP (recebe só o CEP).
          </li>
          <li>
            <strong>Cloudflare</strong> — hospedagem do site.
          </li>
          <li>
            <strong>MapTiler</strong> e <strong>Google Fonts</strong> — carregam o mapa base e as fontes; recebem apenas
            dados técnicos de acesso, como o endereço IP.
          </li>
        </ul>

        <h2>5. Seus direitos e exclusão da conta</h2>
        <p>
          Você pode consultar e corrigir seus dados na tela <strong>Perfil</strong>. Para excluir sua conta, use{' '}
          <strong>Perfil → Excluir conta</strong>. A exclusão é imediata e definitiva: apagamos sua conta, seu perfil
          (CPF, telefone, CEP, sexo, data de nascimento e time) e seu histórico de trocas, e você deixa de ser contado
          no mapa e no ranking.
        </p>
        <p>
          Para outros pedidos previstos no art. 18 da LGPD (confirmação, acesso, portabilidade, informação sobre
          compartilhamento), escreva para o contato abaixo.
        </p>

        <h2>6. Segurança e retenção</h2>
        <p>
          A comunicação com o site é sempre criptografada (HTTPS). O acesso ao seu perfil no banco é restrito à sua
          própria conta. Mantemos seus dados enquanto a conta existir.
        </p>

        <h2>7. Menores de idade</h2>
        <p>O cadastro exige idade mínima de 13 anos.</p>

        <h2>8. Contato</h2>
        <p>
          Dúvidas sobre privacidade: <a href={`mailto:${EMAIL_CONTATO}`}>{EMAIL_CONTATO}</a>.
        </p>
        <p>Se esta política mudar, a data no topo será atualizada.</p>
      </article>
    </div>
  )
}
