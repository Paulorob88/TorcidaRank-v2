import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react'

/**
 * 6 caixas de dígito (ux-site §5.6). O valor é sempre uma sequência contínua
 * de dígitos: digitar avança, Backspace volta e colar preenche todas.
 */
export function CodigoSeisCaixas({ valor, onMudar, desabilitado }: { valor: string; onMudar: (v: string) => void; desabilitado?: boolean }) {
  const caixas = useRef<(HTMLInputElement | null)[]>([])

  function focar(i: number) {
    caixas.current[Math.max(0, Math.min(5, i))]?.focus()
  }

  function digitar(i: number, texto: string) {
    const novos = texto.replace(/\D/g, '')
    if (!novos) return
    const proximo = (valor.slice(0, i) + novos).slice(0, 6)
    onMudar(proximo)
    focar(proximo.length)
  }

  function tecla(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace') {
      e.preventDefault()
      const alvo = i < valor.length ? i : i - 1
      if (alvo < 0) return
      onMudar(valor.slice(0, alvo))
      focar(alvo)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      focar(i - 1)
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      focar(Math.min(i + 1, valor.length))
    }
  }

  function colar(e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault()
    const texto = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!texto) return
    onMudar(texto)
    focar(texto.length)
  }

  return (
    <div className="conta-codigo" role="group" aria-label="Código de 6 dígitos">
      {Array.from({ length: 6 }, (_, i) => (
        <input
          key={i}
          ref={(el) => {
            caixas.current[i] = el
          }}
          className="conta-codigo__caixa"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          aria-label={`Dígito ${i + 1} de 6`}
          value={valor[i] ?? ''}
          disabled={desabilitado}
          onChange={(e) => digitar(i, e.target.value.replace(valor[i] ?? '', '') || e.target.value)}
          onKeyDown={(e) => tecla(i, e)}
          onPaste={colar}
          // Caixas preenchidas em ordem: o foco nunca pula um buraco.
          onFocus={(e) => (i > valor.length ? focar(valor.length) : e.target.select())}
        />
      ))}
    </div>
  )
}
