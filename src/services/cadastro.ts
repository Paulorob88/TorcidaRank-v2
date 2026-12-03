import type { PostgrestError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Sexo } from '../lib/sexo'
import { apenasDigitos } from '../lib/validadores'
import type { EnderecoCep } from './cep'

export interface DadosEndereco {
  endereco: EnderecoCep
  cpf: string
  celular: string
  sexo: Sexo
  dataNascimento: string
}

/** Colunas de localização de user_profiles a partir do CEP resolvido. */
function colunasEndereco(e: EnderecoCep) {
  return {
    cep: e.cep,
    bairro_id: e.bairroId,
    city: e.cidade,
    state: e.uf,
    neighborhood: e.bairro,
    geocode_source: 'cep_aberto',
    latitude: e.latitude,
    longitude: e.longitude,
  }
}

/** Mensagem para violação de unicidade (23505) em cpf/phone — mesma regra da v1. */
export function mensagemDuplicidade(erro: PostgrestError): string | null {
  if (erro.code !== '23505') return null
  const detalhe = `${erro.message} ${erro.details ?? ''}`.toLowerCase()
  if (detalhe.includes('cpf')) return 'Este CPF já está cadastrado em outra conta.'
  if (detalhe.includes('phone')) return 'Este celular já está cadastrado em outra conta.'
  return 'Estes dados já estão cadastrados em outra conta.'
}

/**
 * Grava endereço + dados pessoais (address_screen.dart). user_id tem índice
 * único parcial (não constraint), então upsert com ON CONFLICT não funciona:
 * atualiza se a linha existe, senão insere.
 */
export async function salvarEndereco(userId: string, dados: DadosEndereco): Promise<void> {
  const linha = {
    ...colunasEndereco(dados.endereco),
    cpf: apenasDigitos(dados.cpf),
    phone: `+55${apenasDigitos(dados.celular)}`,
    sexo: dados.sexo,
    data_nascimento: dados.dataNascimento,
    verification_level: 'email_verified',
    updated_at: new Date().toISOString(),
  }
  const { data: existente, error: erroBusca } = await supabase
    .from('user_profiles')
    .select('id')
    .eq('user_id', userId)
    .maybeSingle()
  if (erroBusca) throw erroBusca
  const { error } = existente
    ? await supabase.from('user_profiles').update(linha).eq('user_id', userId)
    : await supabase.from('user_profiles').insert({ user_id: userId, ...linha })
  if (error) throw error
}

/** Primeira escolha de time (team_selection_screen.dart): sem cooldown, time_id ainda vazio. */
export async function salvarPrimeiroTime(userId: string, timeId: number): Promise<void> {
  const { error } = await supabase
    .from('user_profiles')
    .update({ time_id: timeId, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('time_id', null)
  if (error) throw error
}

export type ResultadoTroca =
  | { ok: true; mudou: boolean }
  | { ok: false; bloqueadoAte: Date }

interface RespostaTroca {
  success: boolean
  changed?: boolean
  reason?: string
  blocked_until?: string
}

function interpretarTroca(r: RespostaTroca): ResultadoTroca {
  if (r.success) return { ok: true, mudou: r.changed === true }
  return { ok: false, bloqueadoAte: new Date(r.blocked_until ?? Date.now()) }
}

/** Troca de time com cooldown de 180 dias (RPC change_team). */
export async function trocarTime(timeId: number): Promise<ResultadoTroca> {
  const { data, error } = await supabase.rpc('change_team', { p_time_id: timeId })
  if (error) throw error
  return interpretarTroca(data as RespostaTroca)
}

/**
 * Troca de endereço com cooldown de 90 dias (RPC change_address, que só
 * altera bairro_id). Com a troca aceita, atualiza também CEP, cidade, UF e
 * coordenadas na própria linha para o perfil não ficar com dados antigos.
 */
export async function trocarEndereco(userId: string, endereco: EnderecoCep): Promise<ResultadoTroca> {
  const { data, error } = await supabase.rpc('change_address', { p_bairro_id: endereco.bairroId })
  if (error) throw error
  const resultado = interpretarTroca(data as RespostaTroca)
  if (!resultado.ok) return resultado
  const { error: erroLinha } = await supabase
    .from('user_profiles')
    .update({ ...colunasEndereco(endereco), updated_at: new Date().toISOString() })
    .eq('user_id', userId)
  if (erroLinha) throw erroLinha
  return resultado
}

/** Última troca registrada (para mostrar o prazo antes de o usuário tentar). */
export async function ultimaTroca(tabela: 'team_change_history' | 'address_change_history'): Promise<Date | null> {
  const { data, error } = await supabase
    .from(tabela)
    .select('changed_at')
    .order('changed_at', { ascending: false })
    .limit(1)
    .maybeSingle<{ changed_at: string }>()
  if (error) throw error
  return data ? new Date(data.changed_at) : null
}

/** Dados pessoais editáveis no perfil: nome (metadata do Auth), sexo e nascimento. */
export async function salvarDadosPessoais(userId: string, nome: string, sexo: Sexo, dataNascimento: string): Promise<void> {
  const { error: erroNome } = await supabase.auth.updateUser({ data: { full_name: nome.trim() } })
  if (erroNome) throw erroNome
  const { error } = await supabase
    .from('user_profiles')
    .update({ sexo, data_nascimento: dataNascimento, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
  if (error) throw error
}

/** Exclusão definitiva (RPC delete_own_account → cascata em user_profiles e históricos). */
export async function excluirConta(): Promise<void> {
  const { error } = await supabase.rpc('delete_own_account')
  if (error) throw error
}

/** Depois da exclusão o usuário já não existe no servidor: limpa só a sessão local. */
export async function encerrarSessaoLocal(): Promise<void> {
  await supabase.auth.signOut({ scope: 'local' })
}
