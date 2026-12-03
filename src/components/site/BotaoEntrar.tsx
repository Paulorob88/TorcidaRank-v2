import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { entrarComGoogle } from '../../lib/google'

/**
 * "Entrar" do visitante: vai direto ao Google (login e cadastro são o mesmo
 * clique). Se o Google não abrir, cai em /entrar, que mostra o erro.
 */
export function BotaoEntrar({ className, aoClicar }: { className: string; aoClicar?: () => void }) {
  const navegar = useNavigate()
  const [indo, setIndo] = useState(false)
  async function entrar() {
    aoClicar?.()
    setIndo(true)
    const erro = await entrarComGoogle()
    if (erro) {
      setIndo(false)
      navegar('/entrar', { state: { aviso: erro } })
    }
  }
  return (
    <button type="button" className={className} onClick={() => void entrar()} disabled={indo}>
      {indo ? 'Abrindo o Google…' : 'Entrar'}
    </button>
  )
}
