/** Mesma regra do servidor (public.email_e_gmail): cadastro só com contas @gmail.com. */
export function ehGmail(email: string | null | undefined): boolean {
  return /^.+@gmail\.com$/.test((email ?? '').trim().toLowerCase())
}

export const AVISO_SO_GMAIL = 'Por enquanto, o cadastro é só com contas @gmail.com'
