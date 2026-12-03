import { supabase } from '../lib/supabase'
import { ehSexo, type Sexo } from '../lib/sexo'

export interface Perfil {
  bairroId: number | null
  timeId: number | null
  cep: string | null
  cidade: string | null
  uf: string | null
  bairro: string | null
  latitude: number | null
  longitude: number | null
  sexo: Sexo | null
  dataNascimento: string | null
  cpf: string | null
  telefone: string | null
}

interface LinhaPerfil {
  bairro_id: number | null
  time_id: number | null
  cep: string | null
  city: string | null
  state: string | null
  neighborhood: string | null
  latitude: number | null
  longitude: number | null
  sexo: string | null
  data_nascimento: string | null
  cpf: string | null
  phone: string | null
}

/** Perfil do próprio usuário (RLS: só a linha de auth.uid()). null se ainda não existe. */
export async function buscarPerfil(userId: string): Promise<Perfil | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('bairro_id, time_id, cep, city, state, neighborhood, latitude, longitude, sexo, data_nascimento, cpf, phone')
    .eq('user_id', userId)
    .maybeSingle<LinhaPerfil>()
  if (error) throw new Error(`Falha ao carregar perfil: ${error.message}`)
  if (!data) return null
  return {
    bairroId: data.bairro_id,
    timeId: data.time_id,
    cep: data.cep,
    cidade: data.city,
    uf: data.state,
    bairro: data.neighborhood,
    latitude: data.latitude,
    longitude: data.longitude,
    sexo: ehSexo(data.sexo) ? data.sexo : null,
    dataNascimento: data.data_nascimento,
    cpf: data.cpf,
    telefone: data.phone,
  }
}

export type EtapaCadastro = 'endereco' | 'time' | 'completo'

/** Gate V-001 da v1: bairro_id e time_id preenchidos (e-mail confirmado é checado na sessão). */
export function etapaDoPerfil(perfil: Perfil | null): EtapaCadastro {
  if (!perfil || perfil.bairroId === null) return 'endereco'
  if (perfil.timeId === null) return 'time'
  return 'completo'
}
