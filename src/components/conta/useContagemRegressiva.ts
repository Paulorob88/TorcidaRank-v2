import { useEffect, useState } from 'react'

/** Contagem regressiva em segundos (reenviar código em 60 s). */
export function useContagemRegressiva(inicial: number) {
  const [restante, setRestante] = useState(inicial)
  useEffect(() => {
    if (restante <= 0) return
    const t = setTimeout(() => setRestante((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [restante])
  return { restante, reiniciar: () => setRestante(inicial) }
}
