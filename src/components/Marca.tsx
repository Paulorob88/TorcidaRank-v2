/** Wordmark TORCIDA (gold) + RANK. */
export function Marca({ tamanho = 16 }: { tamanho?: number }) {
  return (
    <span className="marca" style={{ fontSize: tamanho }}>
      <span className="marca__torcida">TORCIDA</span>
      <span className="marca__rank">RANK</span>
    </span>
  )
}

/**
 * Escudo oficial (36 px) + wordmark, para o topo. O escudo é decorativo: o texto
 * (e o aria-label do link) já nomeiam o site. O logo completo só em tamanhos
 * grandes (rodapé): pequeno, ele perde nitidez.
 */
export function MarcaComEscudo({ tamanho = 17 }: { tamanho?: number }) {
  return (
    <span className="marca-escudo">
      <img className="marca-escudo__escudo" src="/brand/escudo-128.png" alt="" width={33} height={36} decoding="async" />
      <Marca tamanho={tamanho} />
    </span>
  )
}
