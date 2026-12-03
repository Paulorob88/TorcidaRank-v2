import { describe, expect, it } from 'vitest'
import { ehGmail } from './gmail'

describe('ehGmail', () => {
  it('aceita @gmail.com, sem diferenciar maiúsculas e espaços', () => {
    expect(ehGmail('fulano@gmail.com')).toBe(true)
    expect(ehGmail(' Fulano@GMAIL.com ')).toBe(true)
  })

  it('recusa outros domínios e e-mail vazio', () => {
    for (const e of ['x@googlemail.com', 'x@gmail.com.br', '@gmail.com', 'y@outlook.com', '', null, undefined]) {
      expect(ehGmail(e)).toBe(false)
    }
  })
})
