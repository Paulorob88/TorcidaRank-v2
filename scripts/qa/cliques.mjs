// QA com CLIQUES REAIS (parte do qa:telas): navegação do topo, menu do avatar,
// teclado, foto do Google, diálogo de exclusão e a saída "Não moro no Brasil", com a sessão de teste do
// Playwright (nenhuma conta real; ver sessaoTeste.mjs).
//
// Cada passo clica uma vez e exige, nesse único clique, que a URL, o item ativo
// (aria-current) e o conteúdo da página mudem. Abrir a rota pela URL não pega
// bugs de clique, por isso este roteiro existe.
//
// Uso isolado: node scripts/qa/cliques.mjs <url-base> <pasta-saida>
import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { REFERERS_DA_FOTO, ligarSessaoDeTeste } from './sessaoTeste.mjs'

const PRAZO = 6000

/** Espera uma condição; devolve a mensagem de erro (ou null). */
async function esperar(pagina, descricao, fn, arg) {
  try {
    await pagina.waitForFunction(fn, arg, { timeout: PRAZO })
    return null
  } catch {
    return `${descricao} (não aconteceu em ${PRAZO} ms)`
  }
}

const tituloDaPagina = (pagina) => pagina.evaluate(() => document.querySelector('main h1')?.textContent?.trim() ?? '')

async function novaPagina(navegador, tela, opcoes) {
  const contexto = await navegador.newContext({ viewport: tela.viewport, isMobile: tela.mobile, hasTouch: tela.mobile, locale: 'pt-BR', reducedMotion: 'reduce' })
  await ligarSessaoDeTeste(contexto, opcoes)
  const pagina = await contexto.newPage()
  const erros = []
  pagina.on('pageerror', (e) => erros.push(`[pageerror] ${e.message}`))
  // O caminho de erro da exclusão é exercitado de propósito: a RPC recusa o token de teste (401).
  // Esse erro (e o log "[conta] excluir") é esperado; qualquer outra resposta >= 400 conta.
  pagina.on('console', (m) => {
    if (m.type() !== 'error' || /GL Driver Message|GPU stall|\[conta] excluir|Failed to load resource/.test(m.text())) return
    erros.push(`[console.error] ${m.text()}`)
  })
  pagina.on('response', (r) => {
    if (r.status() >= 400 && !r.url().includes('/rpc/delete_own_account')) erros.push(`[http ${r.status()}] ${r.url()}`)
  })
  return { contexto, pagina, erros }
}

/** Um clique num link do topo (ou do menu do celular) troca URL, item ativo e conteúdo. */
async function navegarComUmClique(pagina, tela, rotulo, caminho) {
  const antes = await tituloDaPagina(pagina)
  if (tela.mobile) {
    await pagina.getByRole('button', { name: 'Abrir menu' }).click()
    await pagina.locator('#menu-celular .s-menu__link', { hasText: rotulo }).click()
  } else {
    await pagina.locator('.s-topo__nav .s-topo__link', { hasText: rotulo }).click()
  }
  const falhas = []
  const url = await esperar(pagina, `URL não foi para ${caminho}`, (c) => location.pathname === c, caminho)
  if (url) falhas.push(url)
  if (!tela.mobile) {
    const ativo = await esperar(
      pagina,
      `item ativo não virou "${rotulo}"`,
      (r) => {
        const ativos = [...document.querySelectorAll('.s-topo__nav [aria-current="page"]')].map((a) => a.textContent.trim())
        return ativos.length === 1 && ativos[0] === r
      },
      rotulo,
    )
    if (ativo) falhas.push(ativo)
  }
  const conteudo = await esperar(pagina, `conteúdo não mudou (h1 continuou "${antes}")`, (a) => {
    const h1 = document.querySelector('main h1')?.textContent?.trim()
    return Boolean(h1) && h1 !== a
  }, antes)
  if (conteudo) falhas.push(conteudo)
  return falhas
}

async function abrirMenuConta(pagina) {
  await pagina.locator('.s-conta__botao').click()
  await pagina.locator('#menu-conta').waitFor({ timeout: PRAZO })
}

export async function rodarCliques(base, saida) {
  mkdirSync(saida, { recursive: true })
  const navegador = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const relatorio = []
  const passo = (tela, nome, falhas) => {
    relatorio.push({ tela, passo: nome, erros: falhas })
    console.log(`${falhas.length ? 'FALHA' : 'ok  '} cliques ${tela} ${nome}${falhas.length ? `\n     ${falhas.join('\n     ')}` : ''}`)
  }

  for (const tela of [
    { nome: '1440', viewport: { width: 1440, height: 900 }, mobile: false },
    { nome: '390', viewport: { width: 390, height: 844 }, mobile: true },
  ]) {
    const { contexto, pagina, erros } = await novaPagina(navegador, tela)
    await pagina.goto(base + '/mapa', { waitUntil: 'load' })
    await pagina.locator('main h1').waitFor({ state: 'attached', timeout: 20000 })

    // 1) Topo (desktop) ou menu do celular: Mapa → Ranking → Times → Comparar → Mapa, 1 clique cada.
    for (const [rotulo, caminho] of [['Ranking', '/ranking'], ['Times', '/times'], ['Comparar', '/comparar'], ['Mapa', '/mapa']]) {
      passo(tela.nome, `navegação: ${rotulo} com 1 clique`, await navegarComUmClique(pagina, tela, rotulo, caminho))
    }

    if (!tela.mobile) {
      // 2) Menu do avatar com o mouse: foto, captura do menu aberto e cada item.
      await abrirMenuConta(pagina)
      const foto = await esperar(pagina, 'foto do Google não carregou no avatar', () => {
        const img = document.querySelector('.s-conta__botao .s-avatar__foto')
        return img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0 && img.referrerPolicy === 'no-referrer'
      })
      passo(tela.nome, 'avatar com a foto do Google (no-referrer)', [foto, REFERERS_DA_FOTO.length ? `foto pedida com Referer: ${REFERERS_DA_FOTO[0]}` : null].filter(Boolean))
      await pagina.screenshot({ path: join(saida, 'menu-aberto-1440.png') })
      await pagina.locator('#menu-conta').getByRole('link', { name: 'Meu perfil' }).click()
      passo(tela.nome, 'menu: Meu perfil → /perfil', [
        await esperar(pagina, 'não foi para /perfil', () => location.pathname === '/perfil'),
        await esperar(pagina, 'perfil não abriu', () => document.querySelector('main h1')?.textContent?.includes('Sessão de Teste')),
      ].filter(Boolean))
      await pagina.waitForTimeout(2500)
      await pagina.screenshot({ path: join(saida, 'perfil-com-foto-1440.png') })

      await abrirMenuConta(pagina)
      await pagina.locator('#menu-conta').getByRole('link', { name: 'Estatísticas' }).click()
      passo(tela.nome, 'menu: Estatísticas → /ranking/panorama', [await esperar(pagina, 'não foi para /ranking/panorama', () => location.pathname === '/ranking/panorama')].filter(Boolean))

      // 3) Teclado: Enter abre e foca o 1º item; Esc fecha e devolve o foco; seta + Espaço ativa.
      await pagina.locator('.s-conta__botao').focus()
      await pagina.keyboard.press('Enter')
      const teclado = [await esperar(pagina, 'Enter não abriu o menu com foco no 1º item', () => document.activeElement?.textContent?.includes('Meu perfil'))]
      await pagina.keyboard.press('Escape')
      teclado.push(await esperar(pagina, 'Esc não fechou o menu ou o foco não voltou ao avatar', () => !document.querySelector('#menu-conta') && document.activeElement?.classList.contains('s-conta__botao')))
      await pagina.keyboard.press('Enter')
      await pagina.keyboard.press('ArrowDown')
      await pagina.keyboard.press('ArrowDown')
      await pagina.keyboard.press('ArrowDown')
      teclado.push(await esperar(pagina, 'setas não chegaram em "Excluir conta"', () => document.activeElement?.textContent?.includes('Excluir conta')))
      await pagina.keyboard.press(' ')
      teclado.push(await esperar(pagina, 'Espaço em "Excluir conta" não levou a /perfil#excluir-conta', () => location.pathname === '/perfil' && location.hash === '#excluir-conta'))
      passo(tela.nome, 'menu pelo teclado (Enter, Esc, setas, Espaço)', teclado.filter(Boolean))

      // 4) Excluir conta: seção visível, diálogo, confirmação exata e erro sem deslogar.
      const secao = await esperar(pagina, 'seção "Excluir conta" fora da tela', () => {
        const r = document.getElementById('excluir-conta')?.getBoundingClientRect()
        return r && r.top >= 0 && r.bottom <= innerHeight
      })
      await pagina.getByRole('button', { name: 'Excluir minha conta' }).click()
      const dialogo = pagina.getByRole('dialog', { name: 'Excluir minha conta' })
      await dialogo.waitFor({ timeout: PRAZO })
      const confirmar = dialogo.getByRole('button', { name: 'Excluir conta definitivamente' })
      const campo = dialogo.getByLabel('Para confirmar, digite EXCLUIR')
      const exclusao = [secao]
      if (!(await confirmar.isDisabled())) exclusao.push('botão habilitado antes de digitar')
      await campo.fill('excluir')
      if (!(await confirmar.isDisabled())) exclusao.push('"excluir" em minúsculas habilitou o botão')
      await campo.fill('EXCLUIR')
      if (await confirmar.isDisabled()) exclusao.push('"EXCLUIR" não habilitou o botão')
      await pagina.screenshot({ path: join(saida, 'dialogo-excluir-1440.png') })
      await pagina.keyboard.press('Escape')
      exclusao.push(await esperar(pagina, 'Esc não fechou o diálogo', () => !document.querySelector('dialog[open]')))
      // A sessão de teste não existe no Auth: a RPC recusa, e a página deve mostrar o erro sem deslogar.
      await pagina.getByRole('button', { name: 'Excluir minha conta' }).click()
      await dialogo.getByLabel('Para confirmar, digite EXCLUIR').fill('EXCLUIR')
      await dialogo.getByRole('button', { name: 'Excluir conta definitivamente' }).click()
      exclusao.push(await esperar(pagina, 'erro da exclusão não apareceu', () => document.querySelector('dialog[open]')?.textContent?.includes('Não foi possível excluir a conta')))
      exclusao.push(await esperar(pagina, 'deslogou depois do erro', () => location.pathname === '/perfil' && Boolean(document.querySelector('.s-conta__botao'))))
      passo(tela.nome, 'excluir conta: diálogo, confirmação exata, erro sem deslogar', exclusao.filter(Boolean))
      await pagina.keyboard.press('Escape')

      // 5) Sair: volta para a home e o topo mostra "Entrar".
      await abrirMenuConta(pagina)
      await pagina.locator('#menu-conta').getByRole('button', { name: 'Sair' }).click()
      passo(tela.nome, 'menu: Sair → home deslogada', [
        await esperar(pagina, 'não voltou para a home', () => location.pathname === '/'),
        await esperar(pagina, 'topo não mostra "Entrar"', () => [...document.querySelectorAll('.s-topo__acoes--desktop button, .s-topo__acoes--desktop a')].some((b) => b.textContent.includes('Entrar'))),
      ].filter(Boolean))
    } else {
      // Celular: menu → Meu perfil e Sair.
      await pagina.getByRole('button', { name: 'Abrir menu' }).click()
      await pagina.locator('#menu-celular').getByRole('link', { name: 'Meu perfil' }).click()
      passo(tela.nome, 'menu do celular: Meu perfil → /perfil', [await esperar(pagina, 'não foi para /perfil', () => location.pathname === '/perfil')].filter(Boolean))
      await pagina.getByRole('button', { name: 'Abrir menu' }).click()
      await pagina.locator('#menu-celular').getByRole('button', { name: 'Sair' }).click()
      passo(tela.nome, 'menu do celular: Sair → home', [await esperar(pagina, 'não voltou para a home', () => location.pathname === '/')].filter(Boolean))
    }
    passo(tela.nome, 'sem erro de console', erros)
    await contexto.close()
  }

  // 6) Foto que falha ao carregar: o avatar mostra a inicial.
  {
    const { contexto, pagina } = await novaPagina(navegador, { viewport: { width: 1440, height: 900 }, mobile: false }, { fotoFalha: true })
    await pagina.goto(base + '/ranking', { waitUntil: 'load' })
    passo('1440', 'foto com falha → inicial no avatar', [
      await esperar(pagina, 'avatar não caiu para a inicial', () => {
        const a = document.querySelector('.s-conta__botao .s-avatar')
        return a && !a.querySelector('img') && a.textContent.trim() === 'S'
      }),
    ].filter(Boolean))
    await contexto.close()
  }

  // 7) "Não moro no Brasil": etapa de endereço → aviso → Voltar → aviso → Excluir minha conta → confirmação → home.
  for (const tela of [
    { nome: '1440', viewport: { width: 1440, height: 900 }, mobile: false },
    { nome: '390', viewport: { width: 390, height: 844 }, mobile: true },
  ]) {
    const { contexto, pagina, erros } = await novaPagina(navegador, tela, { semEndereco: true, exclusaoOk: true })
    await pagina.goto(base + '/cadastro/endereco', { waitUntil: 'load' })
    const falhas = []
    falhas.push(await esperar(pagina, 'etapa de endereço não abriu', () => location.pathname === '/cadastro/endereco' && Boolean(document.querySelector('main h1'))))
    falhas.push(await esperar(pagina, 'aviso de 30 dias ausente', () => document.body.textContent.includes('Complete seu cadastro em até 30 dias.')))
    const link = pagina.getByRole('button', { name: 'Não moro no Brasil' })
    await link.click()
    const aviso = pagina.getByRole('dialog', { name: 'Por enquanto, só no Brasil' })
    await aviso.waitFor({ timeout: PRAZO }).catch(() => falhas.push('aviso "Por enquanto, só no Brasil" não abriu'))
    const texto = (await aviso.textContent().catch(() => '')) ?? ''
    if (!texto.includes('O TorcidaRank ainda está disponível apenas para torcedores que moram no Brasil.')) falhas.push('texto do aviso diferente')
    await pagina.screenshot({ path: join(saida, `nao-moro-no-brasil-aviso-${tela.nome}.png`) })
    await aviso.getByRole('button', { name: 'Voltar' }).click()
    falhas.push(await esperar(pagina, '"Voltar" não fechou o aviso', () => !document.querySelector('dialog[open]')))
    falhas.push(await esperar(pagina, 'o foco não voltou para a página', () => location.pathname === '/cadastro/endereco'))
    await link.click()
    await aviso.getByRole('button', { name: 'Excluir minha conta' }).click()
    const confirmacao = pagina.getByRole('dialog', { name: 'Excluir minha conta' })
    await confirmacao.waitFor({ timeout: PRAZO }).catch(() => falhas.push('confirmação da exclusão não abriu'))
    const definitivo = confirmacao.getByRole('button', { name: 'Excluir conta definitivamente' })
    if (!(await definitivo.isDisabled().catch(() => false))) falhas.push('excluir habilitado sem digitar EXCLUIR')
    await confirmacao.getByLabel('Para confirmar, digite EXCLUIR').fill('EXCLUIR')
    await pagina.screenshot({ path: join(saida, `nao-moro-no-brasil-confirmar-${tela.nome}.png`) })
    await definitivo.click()
    falhas.push(await esperar(pagina, 'depois de excluir não voltou à home', () => location.pathname === '/'))
    falhas.push(await esperar(pagina, 'aviso "Sua conta foi excluída." ausente', () => document.body.textContent.includes('Sua conta foi excluída.')))
    await pagina.screenshot({ path: join(saida, `nao-moro-no-brasil-excluida-${tela.nome}.png`) })
    passo(tela.nome, 'Não moro no Brasil → aviso → Voltar → Excluir minha conta → home', falhas.filter(Boolean))
    passo(tela.nome, 'Não moro no Brasil: sem erro de console', erros)
    await contexto.close()
  }

  await navegador.close()
  writeFileSync(join(saida, 'relatorio-cliques.json'), JSON.stringify(relatorio, null, 2))
  return relatorio
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [base = 'http://localhost:5173', saida = 'docs/screens/cliques'] = process.argv.slice(2)
  const relatorio = await rodarCliques(base, saida)
  process.exit(relatorio.some((r) => r.erros.length) ? 1 : 0)
}
