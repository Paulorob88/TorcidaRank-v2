import { describe, expect, it } from 'vitest'
import { tempoRelativo } from './tempo'

const agora = new Date('2026-12-04T12:00:00Z')
const antes = (s: number) => new Date(agora.getTime() - s * 1000)

describe('tempoRelativo', () => {
  it('formata por faixa', () => {
    expect(tempoRelativo(antes(10), agora)).toBe('agora mesmo')
    expect(tempoRelativo(antes(180), agora)).toBe('há 3 min')
    expect(tempoRelativo(antes(7200), agora)).toBe('há 2 h')
    expect(tempoRelativo(antes(86400), agora)).toBe('há 1 dia')
    expect(tempoRelativo(antes(4 * 86400), agora)).toBe('há 4 dias')
  })
})
