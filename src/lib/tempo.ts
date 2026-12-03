/** "agora mesmo", "há 3 min", "há 2 h", "há 4 dias" */
export function tempoRelativo(data: Date, agora: Date = new Date()): string {
  const s = Math.max(0, Math.round((agora.getTime() - data.getTime()) / 1000))
  if (s < 60) return 'agora mesmo'
  const min = Math.floor(s / 60)
  if (min < 60) return `há ${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.floor(h / 24)
  return d === 1 ? 'há 1 dia' : `há ${d} dias`
}
