import { describe, expect, it } from 'vitest'
import { fotoDoUsuario } from './contexto'

describe('fotoDoUsuario', () => {
  it('usa avatar_url e, sem ela, picture', () => {
    expect(fotoDoUsuario({ user_metadata: { avatar_url: 'https://lh3.googleusercontent.com/a/x', picture: 'https://outra' } })).toBe('https://lh3.googleusercontent.com/a/x')
    expect(fotoDoUsuario({ user_metadata: { picture: 'https://lh3.googleusercontent.com/a/y' } })).toBe('https://lh3.googleusercontent.com/a/y')
  })
  it('sem foto, ou sem https, devolve null (o avatar mostra a inicial)', () => {
    expect(fotoDoUsuario({ user_metadata: {} })).toBeNull()
    expect(fotoDoUsuario({ user_metadata: { avatar_url: 'http://inseguro/x.png' } })).toBeNull()
    expect(fotoDoUsuario(null)).toBeNull()
  })
})
