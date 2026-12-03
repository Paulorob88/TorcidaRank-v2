import type { StyleSpecification } from 'maplibre-gl'

/** Expressão de rótulo em português: name:pt → name:latin → name (ux-site §9). */
export const ROTULO_PT = ['coalesce', ['get', 'name:pt'], ['get', 'name:latin'], ['get', 'name']]

/** Um text-field usa o nome do lugar (e não número de rodovia ou de casa)? */
function usaNome(campo: unknown): boolean {
  const texto = JSON.stringify(campo ?? '')
  return /name/.test(texto) && !/ref|housenumber/.test(texto)
}

/** Troca os rótulos de nome do estilo para português, sem tocar no resto. */
export function traduzirEstilo(estilo: StyleSpecification): StyleSpecification {
  return {
    ...estilo,
    layers: estilo.layers.map((camada) => {
      if (camada.type !== 'symbol' || !camada.layout || !usaNome(camada.layout['text-field'])) return camada
      return { ...camada, layout: { ...camada.layout, 'text-field': ROTULO_PT as never } }
    }),
  }
}
