/** Wordmark TORCIDA (gold) + RANK. */
export function Marca({ tamanho = 16 }: { tamanho?: number }) {
  return (
    <span className="marca" style={{ fontSize: tamanho }}>
      <span className="marca__torcida">TORCIDA</span>
      <span className="marca__rank">RANK</span>
    </span>
  )
}
