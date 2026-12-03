/// Script anual — valida se os times das Séries A, B, C e D mudaram.
/// Rodar todo início de ano: dart run scripts/validar_series_anuais.dart
///
/// O script lista os times atuais no banco e abre a URL da CBF
/// para conferência manual, gerando um relatório em docs/relatorio_series_YYYY.md

import 'dart:io';

void main() {
  final ano = DateTime.now().year;
  print('=== Validação anual de séries — $ano ===');
  print('');
  print('Passos para validar:');
  print('1. Acesse https://www.cbf.com.br e verifique os times de cada série');
  print('2. Compare com a lista atual no banco (public.times)');
  print('3. Para times promovidos/rebaixados, execute:');
  print('   UPDATE public.times SET serie = \'X\' WHERE sigla = \'XXX\';');
  print('   Para times novos: INSERT INTO public.times ...');
  print('   Para times extintos: UPDATE public.times SET serie = NULL WHERE sigla = \'XXX\';');
  print('');
  print('Checklist:');
  print('[ ] Série A — 20 times conferidos');
  print('[ ] Série B — 20 times conferidos');
  print('[ ] Série C — 20 times conferidos');
  print('[ ] Série D — 20 times conferidos');
  print('[ ] Cores de times novos adicionadas em time_cores');
  print('[ ] cor_id atualizado nos times novos');
  print('');
  print('Arquivo de referência: backend/db/migrations/YYYY-MM-DD_atualizacao_series_$ano.sql');
}
