import { describe, expect, it } from 'vitest'
import { forcaSenha } from './forcaSenha'

describe('forcaSenha', () => {
  it('classifica pelo comprimento mínimo e pela variedade', () => {
    expect(forcaSenha('')).toBe('vazia')
    expect(forcaSenha('abc1234')).toBe('curta')
    expect(forcaSenha('abcdefgh')).toBe('fraca')
    expect(forcaSenha('abcdefg1')).toBe('fraca')
    expect(forcaSenha('Abcdefg1')).toBe('media')
    expect(forcaSenha('Abcdefg1!')).toBe('forte')
    expect(forcaSenha('palmeiras-campeao-2026')).toBe('forte')
  })
})
