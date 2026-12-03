import contorno from '../../data/brazil-border.json'

/** Contorno do Brasil em traço (estado vazio da marca), desenhado do GeoJSON real. */
export function ContornoBrasil({ className }: { className?: string }) {
  const [oeste, sul, leste, norte] = [-74.2, -34, -34.7, 5.4]
  const largura = 100
  const altura = ((norte - sul) / (leste - oeste)) * largura
  const x = (lon: number) => ((lon - oeste) / (leste - oeste)) * largura
  const y = (lat: number) => ((norte - lat) / (norte - sul)) * altura
  const caminhos: string[] = []
  type Geometria = { type: string; coordinates: unknown }
  const colecao = contorno as { features: { geometry: Geometria }[] }
  for (const f of colecao.features) {
    const g = f.geometry
    const poligonos =
      g.type === 'Polygon' ? [g.coordinates as number[][][]] : g.type === 'MultiPolygon' ? (g.coordinates as number[][][][]) : []
    const linhas = g.type === 'LineString' ? [g.coordinates as number[][]] : g.type === 'MultiLineString' ? (g.coordinates as number[][][]) : []
    for (const anel of [...poligonos.flat(), ...linhas]) {
      caminhos.push(anel.map(([lon, lat], i) => `${i === 0 ? 'M' : 'L'}${x(lon).toFixed(2)},${y(lat).toFixed(2)}`).join(''))
    }
  }
  return (
    <svg className={className} viewBox={`0 0 ${largura} ${altura.toFixed(2)}`} aria-hidden="true">
      <path d={caminhos.join(' ')} fill="none" stroke="currentColor" strokeWidth="0.6" strokeLinejoin="round" />
    </svg>
  )
}
