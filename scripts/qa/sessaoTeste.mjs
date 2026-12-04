/**
 * Sessão de teste só no Playwright (nenhuma conta é criada no Auth): token falso
 * no localStorage; /auth/v1/user e user_profiles respondidos aqui; o resto vai ao
 * Supabase com a chave pública. Usada por capturar.mjs e cliques.mjs.
 */
import { readFileSync } from 'node:fs'

function lerEnv(nome) {
  for (const arquivo of ['.env.local', '.env']) {
    try {
      const linha = readFileSync(arquivo, 'utf8').split(/\r?\n/).find((l) => l.startsWith(nome + '='))
      if (linha) return linha.slice(nome.length + 1).trim()
    } catch {
      // arquivo ausente
    }
  }
  return ''
}
export const SUPABASE_URL = lerEnv('VITE_SUPABASE_URL')
export const CHAVE_PUBLICA = lerEnv('VITE_SUPABASE_PUBLISHABLE_KEY')
const REF = new URL(SUPABASE_URL || 'https://x.supabase.co').hostname.split('.')[0]
export const FOTO_TESTE = 'https://lh3.googleusercontent.com/a/qa-sessao-teste=s96-c'
/** Referers vistos nos pedidos da foto de teste (deve ficar vazio). */
export const REFERERS_DA_FOTO = []

export const USUARIO_TESTE = {
  id: '00000000-0000-4000-8000-00000000qa01'.replace('qa01', '0a01'),
  aud: 'authenticated',
  role: 'authenticated',
  email: 'sessao.teste@gmail.com',
  email_confirmed_at: '2026-12-04T00:00:00Z',
  app_metadata: { provider: 'google', providers: ['google'] },
  // Foto no mesmo host das fotos do Google; o Playwright responde com um PNG local
  // e confere que o pedido sai sem Referer (referrerPolicy="no-referrer").
  user_metadata: { full_name: 'Sessão de Teste', avatar_url: FOTO_TESTE },
  created_at: '2026-12-04T00:00:00Z',
}
const PERFIL_TESTE = {
  bairro_id: 156982, // Vila Carbone, São Paulo (bairro real)
  time_id: 2,
  cep: '02752080',
  city: 'São Paulo',
  state: 'SP',
  neighborhood: 'Vila Carbone',
  latitude: null,
  longitude: null,
  sexo: 'prefiro_nao_informar',
  data_nascimento: '1990-01-01',
  cpf: null,
  phone: null,
}
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
const EXPIRA = Math.floor(Date.now() / 1000) + 6 * 3600
const TOKEN_TESTE = `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub: USUARIO_TESTE.id, email: USUARIO_TESTE.email, role: 'authenticated', exp: EXPIRA })}.teste`

/**
 * Opções: fotoFalha (a foto do Google não carrega); semEndereco (conta recém-criada,
 * sem linha em user_profiles: cai na etapa de endereço); exclusaoOk (a RPC
 * delete_own_account responde sucesso, para percorrer o fluxo até o fim sem
 * excluir nada: a conta de teste não existe no Auth).
 */
export async function ligarSessaoDeTeste(contexto, { fotoFalha = false, semEndereco = false, exclusaoOk = false } = {}) {
  await contexto.route(FOTO_TESTE, async (rota) => {
    const referer = rota.request().headers().referer
    if (referer) REFERERS_DA_FOTO.push(referer)
    if (fotoFalha) return rota.abort('failed')
    return rota.fulfill({ contentType: 'image/png', body: readFileSync('public/brand/icon-192.png') })
  })
  if (!SUPABASE_URL || !CHAVE_PUBLICA) throw new Error('VITE_SUPABASE_URL/PUBLISHABLE_KEY ausentes no .env.local')
  const sessao = { access_token: TOKEN_TESTE, refresh_token: 'teste', token_type: 'bearer', expires_in: 6 * 3600, expires_at: EXPIRA, user: USUARIO_TESTE }
  await contexto.addInitScript(([chave, valor]) => localStorage.setItem(chave, valor), [`sb-${REF}-auth-token`, JSON.stringify(sessao)])
  await contexto.route(`${SUPABASE_URL}/**`, async (rota) => {
    const req = rota.request()
    const url = req.url()
    if (url.includes('/auth/v1/user')) return rota.fulfill({ json: USUARIO_TESTE })
    if (url.includes('/auth/v1/')) return rota.fulfill({ status: 204, body: '' })
    if (url.includes('/rest/v1/user_profiles') && req.method() === 'GET') return rota.fulfill({ json: semEndereco ? [] : PERFIL_TESTE })
    if (exclusaoOk && url.includes('/rest/v1/rpc/delete_own_account')) return rota.fulfill({ status: 204, body: '' })
    const cabecalhos = { ...req.headers(), authorization: `Bearer ${CHAVE_PUBLICA}` }
    return rota.continue({ headers: cabecalhos })
  })
}

