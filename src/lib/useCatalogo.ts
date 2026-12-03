import { useEffect, useMemo, useState } from 'react'
import { listarEstados, listarTimes, type Estado, type Time } from '../services/catalogo'

/** Times e estados (com cache por sessão) + índice de times por id. */
export function useCatalogo() {
  const [times, setTimes] = useState<Time[]>([])
  const [estados, setEstados] = useState<Estado[]>([])
  useEffect(() => {
    let vigente = true
    listarTimes().then(
      (t) => vigente && setTimes(t),
      (e) => console.error('[catálogo] times', e),
    )
    listarEstados().then(
      (e) => vigente && setEstados(e),
      (e) => console.error('[catálogo] estados', e),
    )
    return () => {
      vigente = false
    }
  }, [])
  const timePorId = useMemo(() => new Map(times.map((t) => [t.id, t])), [times])
  return { times, estados, timePorId }
}
