import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

export interface EnderecoCep {
  cep: string
  logradouro: string
  bairro: string
  cidade: string
  uf: string
  latitude: number | null
  longitude: number | null
  bairroId: number
}

export type ErroCep = 'cep_invalido' | 'nao_encontrado' | 'sem_bairro' | 'indisponivel' | 'nao_autorizado'

export class FalhaCep extends Error {
  readonly codigo: ErroCep
  constructor(codigo: ErroCep, mensagem: string) {
    super(mensagem)
    this.codigo = codigo
  }
}

const MENSAGEM: Record<ErroCep, string> = {
  cep_invalido: 'O CEP precisa ter 8 dígitos.',
  nao_encontrado: 'CEP não encontrado. Confira o número.',
  sem_bairro: 'Use o CEP da sua rua, não um CEP geral da cidade.',
  indisponivel: 'Serviço de CEP indisponível. Tente de novo em instantes.',
  nao_autorizado: 'Sua sessão expirou. Entre novamente.',
}

interface RespostaBuscarCep {
  cep: string
  logradouro: string
  bairro: string
  cidade: string
  uf: string
  latitude: number | null
  longitude: number | null
  bairro_id: number
}

/**
 * Consulta o CEP pela Edge Function buscar_cep: o token do CEP Aberto fica só
 * no servidor. Devolve o endereço com o bairro_id já resolvido (ou criado).
 */
export async function buscarCep(cep: string): Promise<EnderecoCep> {
  const { data, error } = await supabase.functions.invoke<RespostaBuscarCep>('buscar_cep', { body: { cep } })
  if (error) {
    let codigo: ErroCep = 'indisponivel'
    if (error instanceof FunctionsHttpError) {
      const corpo = (await error.context.json().catch(() => null)) as { erro?: string } | null
      if (corpo?.erro && corpo.erro in MENSAGEM) codigo = corpo.erro as ErroCep
      else if (error.context.status === 401) codigo = 'nao_autorizado'
    }
    throw new FalhaCep(codigo, MENSAGEM[codigo])
  }
  if (!data) throw new FalhaCep('indisponivel', MENSAGEM.indisponivel)
  return {
    cep: data.cep,
    logradouro: data.logradouro,
    bairro: data.bairro,
    cidade: data.cidade,
    uf: data.uf,
    latitude: data.latitude,
    longitude: data.longitude,
    bairroId: data.bairro_id,
  }
}
