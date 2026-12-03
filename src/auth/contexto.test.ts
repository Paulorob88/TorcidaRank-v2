import { describe, expect, it } from 'vitest'
import { nomeDoUsuario } from './contexto'

describe('nomeDoUsuario', () => {
  it('usa full_name, depois name (OAuth), depois o começo do e-mail', () => {
    expect(nomeDoUsuario({ email: 'ana@x.com', user_metadata: { full_name: ' Ana Lima ', name: 'Outro' } })).toBe('Ana Lima')
    expect(nomeDoUsuario({ email: 'ana@x.com', user_metadata: { name: 'Ana do Google' } })).toBe('Ana do Google')
    expect(nomeDoUsuario({ email: 'ana@x.com', user_metadata: { full_name: '  ' } })).toBe('ana')
    expect(nomeDoUsuario(null)).toBe('')
  })
})
