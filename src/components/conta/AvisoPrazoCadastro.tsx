import { Icone } from '../Icone'

/** Aviso nas etapas do cadastro: contas incompletas há mais de 30 dias são excluídas (job excluir-contas-abandonadas). */
export function AvisoPrazoCadastro() {
  return (
    <p className="conta-prazo">
      <Icone nome="schedule" tamanho={18} />
      Complete seu cadastro em até 30 dias.
    </p>
  )
}
