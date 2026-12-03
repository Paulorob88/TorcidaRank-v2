# ADR-003 — Edge Functions para Escritas Privilegiadas

- **Data:** 2026-05-23
- **Status:** Proposto

---

## Contexto

Algumas operações de escrita no banco exigem privilégio elevado (`service_role`) ou lógica
de validação que não pode ser confiada ao cliente:

1. **Inserção de bairros novos (lazy fill):** quando o usuário informa um CEP cujo bairro não
   existe em `bairros`, o app precisa inserir o bairro. Hoje `bairros.INSERT` está aberto para
   `anon` e `authenticated` via RLS — qualquer usuário pode inserir bairros falsos.
   Identificado como **risco alto** na auditoria RLS de 2026-05-22.

2. **Exclusão de conta (LGPD Art. 18 VI):** deletar um usuário requer coordenar múltiplas
   tabelas (`usuarios`, `user_profiles`, `fan_count_*`, dados de sessão em `auth.users`).
   Não é seguro dar ao cliente um `DELETE` direto com `auth.uid() = id` sem coordenar FKs.

3. **Atualizações administrativas futuras:** recálculo de rankings, promoção/rebaixamento de
   times, moderação de dados — operações que precisam de `service_role` ou lógica transacional
   complexa.

As opções para controlar escritas privilegiadas são:

**Opção A — RLS permissiva com `service_role` no cliente**
Expõe a chave `service_role` no app mobile — **proibido** (RNF-SEC-004).

**Opção B — Funções SQL com `SECURITY DEFINER`**
Já usado para leitura no heatmap. Para escritas complexas (múltiplas tabelas, validações
externas, notificações), o PL/pgSQL é limitado: sem HTTP, sem segredos externos, sem retry.

**Opção C — Edge Functions (Deno/TypeScript) como proxy**
O cliente chama a Edge Function autenticado com o JWT do usuário. A função valida o input,
aplica regras de negócio e executa com `service_role` internamente. Supabase Edge Functions
rodam em Deno com acesso a `SUPABASE_SERVICE_ROLE_KEY` via variável de ambiente segura.

---

## Decisão

Usar **Supabase Edge Functions** como camada de proxy para toda operação de escrita que:

- requer `service_role`, **ou**
- coordena mais de uma tabela atomicamente, **ou**
- chama serviços externos (validação de CEP, envio de e-mail, notificação push).

Exemplos concretos que serão implementados via Edge Function:

| Função | Gatilho | Operações |
|---|---|---|
| `upsert_bairro` | Cadastro do usuário (CEP novo) | Valida nome, insere em `bairros` com `service_role`, retorna `bairro_id` |
| `request_account_deletion` | Botão "excluir conta" | Anonimiza `usuarios`, deleta `user_profiles`, aciona `auth.admin.deleteUser` |
| `recalcular_rankings` (futuro) | Admin ou cron | Trunca e repopula `territorial_rankings` |

Regras derivadas:

- `bairros.INSERT` para `anon`/`authenticated` via RLS será **revogado** após a Edge Function
  `upsert_bairro` estar em produção.
- O cliente Flutter **nunca** recebe nem armazena `service_role_key`.
- Edge Functions são versionadas via `supabase/functions/` no mesmo repositório.
- Toda Edge Function valida o JWT de entrada antes de executar qualquer escrita.

---

## Consequências

### Positivas

- `service_role` nunca exposta no cliente — elimina o risco alto de `bairros.INSERT` aberto.
- Lógica de validação centralizada e testável fora do PL/pgSQL — mais fácil de manter.
- Auditoria e logs centralizados por função — rastreabilidade das escritas privilegiadas.
- Permite chamadas a APIs externas (CEP Aberto, e-mail, push) de forma segura e com retry.
- Compatível com o modelo de autenticação do Supabase: JWT do usuário validado via
  `createClient(url, anonKey, { auth: { ... } })` dentro da função.

### Negativas / Riscos

- **Latência adicional (~50–100ms):** cold start das Edge Functions (Deno isolates) pode ser
  perceptível no cadastro. Mitigação: warm-up via cron, ou aceitar como custo de segurança.
- **Complexidade operacional:** Edge Functions são deployadas separadamente via
  `supabase functions deploy` — outro artefato para o CI/CD controlar.
- **Custo em escala:** Supabase Free inclui 500k invocações/mês. Acima disso, $2/1M invocações.
  Para o MVP é irrelevante; revisar ao atingir 50k MAU.
- **Estado atual:** este ADR está **Proposto**. A Edge Function `upsert_bairro` ainda não foi
  implementada. Enquanto não estiver em produção, `bairros.INSERT` permanece aberto — risco
  documentado no TODO.md (Segurança / Bairros).
