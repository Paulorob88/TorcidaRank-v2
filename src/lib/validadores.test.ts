import { describe, expect, it } from 'vitest'
import {
  celularValido,
  cpfValido,
  exibirTelefone,
  idadeEm,
  mascararCelular,
  mascararCep,
  mascararCpf,
  nascimentoValido,
  ocultarCpf,
} from './validadores'

describe('cpfValido', () => {
  it('aceita CPFs com dígitos verificadores corretos', () => {
    expect(cpfValido('529.982.247-25')).toBe(true)
    expect(cpfValido('52998224725')).toBe(true)
    expect(cpfValido('111.444.777-35')).toBe(true)
  })

  it('rejeita dígito verificador errado', () => {
    expect(cpfValido('529.982.247-24')).toBe(false)
    expect(cpfValido('111.444.777-53')).toBe(false)
  })

  it('rejeita sequências repetidas e tamanhos errados', () => {
    expect(cpfValido('000.000.000-00')).toBe(false)
    expect(cpfValido('99999999999')).toBe(false)
    expect(cpfValido('5299822472')).toBe(false)
    expect(cpfValido('')).toBe(false)
  })
})

describe('celularValido', () => {
  it('aceita celular com DDD e nono dígito', () => {
    expect(celularValido('(11) 98765-4321')).toBe(true)
    expect(celularValido('21987654321')).toBe(true)
  })

  it('rejeita sem o 9, DDD inválido ou tamanho errado', () => {
    expect(celularValido('11 8765-4321')).toBe(false)
    expect(celularValido('11887654321')).toBe(false)
    expect(celularValido('10987654321')).toBe(false)
    expect(celularValido('0987654321')).toBe(false)
  })
})

describe('nascimentoValido', () => {
  const hoje = new Date(2026, 11, 3) // 03/12/2026

  it('aceita quem faz 13 anos exatamente hoje', () => {
    expect(nascimentoValido('2013-12-03', hoje)).toBe(true)
  })

  it('rejeita quem faz 13 anos amanhã', () => {
    expect(nascimentoValido('2013-12-04', hoje)).toBe(false)
  })

  it('rejeita datas futuras, inexistentes e malformadas', () => {
    expect(nascimentoValido('2027-01-01', hoje)).toBe(false)
    expect(nascimentoValido('2001-02-30', hoje)).toBe(false)
    expect(nascimentoValido('03/12/2000', hoje)).toBe(false)
    expect(nascimentoValido('', hoje)).toBe(false)
  })

  it('rejeita idades acima de 120 anos', () => {
    expect(nascimentoValido('1890-01-01', hoje)).toBe(false)
  })
})

describe('idadeEm', () => {
  it('conta anos completos', () => {
    const hoje = new Date(2026, 11, 3)
    expect(idadeEm('2000-12-03', hoje)).toBe(26)
    expect(idadeEm('2000-12-04', hoje)).toBe(25)
  })
})

describe('máscaras', () => {
  it('formata CEP, CPF e celular progressivamente', () => {
    expect(mascararCep('01310100')).toBe('01310-100')
    expect(mascararCep('0131')).toBe('0131')
    expect(mascararCpf('52998224725')).toBe('529.982.247-25')
    expect(mascararCpf('5299')).toBe('529.9')
    expect(mascararCelular('11987654321')).toBe('(11) 98765-4321')
    expect(mascararCelular('119')).toBe('(11) 9')
  })

  it('exibe telefone gravado com +55 e oculta o CPF', () => {
    expect(exibirTelefone('+5511987654321')).toBe('(11) 98765-4321')
    expect(exibirTelefone(null)).toBe('')
    expect(ocultarCpf('52998224725')).toBe('***.982.247-**')
  })
})
