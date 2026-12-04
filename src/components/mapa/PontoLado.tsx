import { corDoAnel } from '../../lib/coresComparacao'

/** Cor e nome de cada lado: a cor vem de `coresComparacao` (a mesma do resto da página). */
export interface LadosDuelo {
  a: { nome: string; cor: string }
  b: { nome: string; cor: string }
}

/** Bolinha da legenda e da dica: a cor do lado com o mesmo anel do mapa. */
export function PontoLado({ cor }: { cor: string }) {
  return <span className="s-ponto-lado" style={{ background: cor, borderColor: corDoAnel(cor) }} aria-hidden="true" />
}
