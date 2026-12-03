// Teste do pipeline de CEP com 20 CEPs reais de SP e RJ (buscar_cep → regra do bairro).
// Precisa de sessão real: entre no site (npm run dev → http://localhost:5173/entrar)
// e cole este arquivo inteiro no console do navegador. Faz 20 consultas ao CEP Aberto.
// A buscar_cep pode CRIAR bairro quando nenhum dos critérios casa (match_method 'created').
;(async () => {
  const { supabase } = await import('/src/lib/supabase.ts')
  const ceps = [
    // São Paulo
    '02752080', '01310100', '04538132', '05422010', '03310000', '04094050', '05508010', '08010000', '04101300', '02011000',
    // Rio de Janeiro
    '22021001', '22410003', '20040020', '22250040', '20271110', '22640102', '20550013', '21040360', '22790710', '23017400',
  ]
  const linhas = []
  for (const cep of ceps) {
    const { data, error } = await supabase.functions.invoke('buscar_cep', { body: { cep } })
    let erro = null
    if (error) {
      try {
        erro = (await error.context.json()).erro
      } catch {
        erro = error.message
      }
    }
    linhas.push({ cep, bairro: data?.bairro ?? null, bairro_id: data?.bairro_id ?? null, match_method: data?.match_method ?? null, cidade: data?.cidade ?? null, erro })
  }
  console.table(linhas)
})()
