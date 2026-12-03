import { describe, expect, it } from 'vitest'
import { AVISO_SO_GMAIL } from '../lib/gmail'
import { erroDaVoltaDoGoogle } from './mensagens'

describe('erroDaVoltaDoGoogle', () => {
  it('sem erro na URL não mostra nada', () => {
    expect(erroDaVoltaDoGoogle('', '')).toBeNull()
  })

  it('recusa do hook ou do trigger vira o aviso do Gmail', () => {
    expect(erroDaVoltaDoGoogle('?error=access_denied&error_description=Por+enquanto%2C+o+cadastro+%C3%A9+s%C3%B3+com+contas+%40gmail.com', '')).toBe(AVISO_SO_GMAIL)
    expect(erroDaVoltaDoGoogle('', '#error=server_error&error_description=Database+error+saving+new+user')).toBe(AVISO_SO_GMAIL)
  })

  it('outros erros viram mensagem genérica', () => {
    expect(erroDaVoltaDoGoogle('?error=access_denied&error_description=User+denied', '')).toMatch(/Google/)
  })
})
