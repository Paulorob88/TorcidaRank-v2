/**
 * Módulos das páginas (code-splitting). As mesmas funções servem ao lazy() das
 * rotas e ao pré-carregamento: com o navegador ocioso, todas são baixadas, e a
 * troca de página no topo não espera rede (ver docs/decisoes.md, 2026-12-04).
 */
export const PAGINAS = {
  home: () => import('./pages/home/Home'),
  explorador: () => import('./pages/mapa/Explorador'),
  ranking: () => import('./pages/ranking/Ranking'),
  times: () => import('./pages/times/Times'),
  time: () => import('./pages/times/Time'),
  comparar: () => import('./pages/comparar/Comparar'),
  panorama: () => import('./pages/ranking/Panorama'),
  perfil: () => import('./pages/perfil/Perfil'),
  entrar: () => import('./pages/conta/Entrar'),
  cadastro: () => import('./pages/conta/Cadastro'),
  noMapa: () => import('./pages/conta/NoMapa'),
  endereco: () => import('./pages/conta/Endereco'),
  escolhaTime: () => import('./pages/conta/EscolhaTime'),
  privacidade: () => import('./pages/Privacidade'),
} as const

/** Baixa todas as páginas quando o navegador estiver ocioso (uma vez). */
export function preCarregarPaginas(): void {
  const carregar = () => {
    for (const importar of Object.values(PAGINAS)) importar().catch((e) => console.error('[paginas] pré-carregamento', e))
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(carregar, { timeout: 4000 })
  else setTimeout(carregar, 1500)
}
