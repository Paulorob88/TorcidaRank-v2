// =============================================================
// popular_osm_relation_ids.dart
// =============================================================
//
// Popula municipios_ibge.osm_relation_id para todos os municipios
// com osm_relation_id IS NULL. Consulta o Overpass API usando a
// tag IBGE:GEOCODIGO (unica por municipio).
//
// Executar UMA VEZ antes de importar_bairros_nacional.dart (v7+).
//
// Recursos:
//  - 3 workers paralelos consumindo queue compartilhada
//  - Query por IBGE:GEOCODIGO (inequivoco, cobertura ~100%)
//  - Fallback de endpoint REAL: se kumi timeout/erro, tenta overpass-api.de
//  - Pausa de 1.1s por worker apos cada query (sucesso OU falha)
//  - Timeout de 40s por endpoint (60s no overpass-api.de, mais lento)
//  - Marca osm_relation_timeout=true em timeouts (reprocessavel depois)
//  - Idempotente: ignora municipios com osm_relation_id IS NOT NULL
//    ou osm_relation_timeout = true
//
// Pre-requisito: rodar migration
//   backend/db/migrations/2026-05-22_add_osm_relation_timeout_to_municipios.sql
//
// Como rodar:
//  cd scripts
//  dart run popular_osm_relation_ids.dart
//
// Para reprocessar timeouts depois:
//  dart run reimportar_osm_timeouts.dart
//
// =============================================================

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:supabase/supabase.dart';

// =============================================================
// Configuracao
// =============================================================

class _Endpoint {
  final String url;
  final Duration timeout;
  const _Endpoint(this.url, this.timeout);
}

const _overpassEndpoints = [
  _Endpoint('https://overpass.kumi.systems/api/interpreter',
      Duration(seconds: 40)),
  _Endpoint('https://overpass-api.de/api/interpreter',
      Duration(seconds: 60)),
];

const _numWorkers        = 3;
const _pausaEntreQueries = Duration(milliseconds: 1100);
const _paginaSupabase    = 1000;

// =============================================================
// Leitor de .env
// =============================================================

Map<String, String> _carregarEnv(String caminho) {
  final arquivo = File(caminho);
  if (!arquivo.existsSync()) {
    throw Exception('Arquivo .env nao encontrado: $caminho');
  }
  final mapa = <String, String>{};
  for (final linha in arquivo.readAsLinesSync()) {
    final l = linha.trim();
    if (l.isEmpty || l.startsWith('#')) continue;
    final idx = l.indexOf('=');
    if (idx == -1) continue;
    final chave = l.substring(0, idx).trim();
    var valor = l.substring(idx + 1).trim();
    if (valor.startsWith('"') && valor.endsWith('"')) {
      valor = valor.substring(1, valor.length - 1);
    }
    mapa[chave] = valor;
  }
  return mapa;
}

// =============================================================
// Estado compartilhado entre workers
// =============================================================

enum _Resultado { encontrado, vazio, multiplo, timeout, erro }

class SharedState {
  int proximoIdx  = 0;
  int processados = 0;
  int encontrados = 0;
  int vazios      = 0;
  int multiplos   = 0;
  int timeouts    = 0;
  int erros       = 0;
  final int total;
  final DateTime inicio;

  SharedState(this.total) : inicio = DateTime.now();

  int? pegarProximo() {
    if (proximoIdx >= total) return null;
    return proximoIdx++;
  }

  void registrar(_Resultado resultado) {
    processados++;
    switch (resultado) {
      case _Resultado.encontrado:
        encontrados++;
        break;
      case _Resultado.multiplo:
        multiplos++;
        break;
      case _Resultado.vazio:
        vazios++;
        break;
      case _Resultado.timeout:
        timeouts++;
        break;
      case _Resultado.erro:
        erros++;
        break;
    }
  }

  void logProgresso() {
    if (processados % 100 != 0) return;
    final elapsed = DateTime.now().difference(inicio);
    if (elapsed.inSeconds == 0) return;
    final rate      = processados / elapsed.inSeconds;
    final remaining = total > processados ? (total - processados) / rate : 0.0;
    print('  >> Progresso: $processados/$total | '
        'ok: $encontrados | vazios: $vazios | multiplos: $multiplos | '
        'timeouts: $timeouts | erros: $erros | '
        'vel: ${rate.toStringAsFixed(2)}/s | '
        'ETA: ${(remaining / 60).toStringAsFixed(1)} min');
  }
}

// =============================================================
// Busca municipios pendentes (paginado)
// =============================================================
//
// Pendentes = osm_relation_id IS NULL AND osm_relation_timeout != true
//
// Timeouts ficam de fora para nao travar o run inteiro em
// municipios problematicos. Reprocessar com reimportar_osm_timeouts.dart.

Future<List<Map<String, dynamic>>> _buscarMunicipiosPendentes(
  SupabaseClient client,
) async {
  final todos = <Map<String, dynamic>>[];
  var offset = 0;
  while (true) {
    final resp = await client
        .from('municipios_ibge')
        .select('id, id_ibge, nome')
        .filter('osm_relation_id', 'is', null)
        .or('osm_relation_timeout.is.null,osm_relation_timeout.eq.false')
        .order('id', ascending: true)
        .range(offset, offset + _paginaSupabase - 1);
    final pagina = (resp as List).cast<Map<String, dynamic>>();
    if (pagina.isEmpty) break;
    todos.addAll(pagina);
    print('  Paginacao: ${todos.length} municipios carregados...');
    if (pagina.length < _paginaSupabase) break;
    offset += _paginaSupabase;
  }
  return todos;
}

// =============================================================
// Resultado de uma query Overpass
// =============================================================

class _OverpassResult {
  final List<dynamic>? elements; // null = falha (timeout ou erro)
  final bool timedOut;           // true = todos os endpoints deram timeout
  final String? erro;            // mensagem de erro se nao for timeout
  const _OverpassResult.ok(this.elements)
      : timedOut = false,
        erro = null;
  const _OverpassResult.timeout()
      : elements = null,
        timedOut = true,
        erro = null;
  const _OverpassResult.falha(this.erro)
      : elements = null,
        timedOut = false;
}

// =============================================================
// Executa query Overpass com fallback REAL entre endpoints
// =============================================================
//
// Tenta cada endpoint na ordem. Timeout em um endpoint NAO interrompe
// o loop: tenta o proximo. Se todos derem timeout, retorna timeout.
// Se algum der erro nao-timeout, registra e continua tentando.

Future<_OverpassResult> _executarOverpass(String query) async {
  final headers = {
    'User-Agent': 'TorcidaRank/1.0 (contato@torcidarank.app)',
    'Accept': 'application/json',
  };

  var todosTimeout = true;
  String? ultimoErro;

  try {
    for (final ep in _overpassEndpoints) {
      try {
        final uri = Uri.parse(ep.url).replace(
          queryParameters: {'data': query},
        );
        final response =
            await http.get(uri, headers: headers).timeout(ep.timeout);

        if (response.statusCode == 200) {
          final data = jsonDecode(response.body) as Map<String, dynamic>;
          return _OverpassResult.ok(data['elements'] as List<dynamic>);
        }

        todosTimeout = false;
        ultimoErro = 'HTTP ${response.statusCode} em ${ep.url}';

        if (response.statusCode == 429) {
          print('  WARN: 429 de ${ep.url} - aguardando 30s antes do proximo endpoint...');
          await Future.delayed(const Duration(seconds: 30));
        }
      } on TimeoutException {
        ultimoErro = 'Timeout em ${ep.url}';
        // continua para proximo endpoint, mantem todosTimeout=true
      } catch (e) {
        todosTimeout = false;
        ultimoErro = '$e (em ${ep.url})';
      }
    }

    if (todosTimeout) return const _OverpassResult.timeout();
    return _OverpassResult.falha(ultimoErro ?? 'Falha desconhecida');
  } finally {
    // Pausa rate-limit acontece SEMPRE, mesmo em falha,
    // para nao martelar servidores ja degradados.
    await Future.delayed(_pausaEntreQueries);
  }
}

// =============================================================
// Worker
// =============================================================

Future<void> _worker({
  required int id,
  required List<Map<String, dynamic>> municipios,
  required SharedState state,
  required String supabaseUrl,
  required String supabaseKey,
}) async {
  final client = SupabaseClient(supabaseUrl, supabaseKey);

  while (true) {
    final idx = state.pegarProximo();
    if (idx == null) break;

    final m           = municipios[idx];
    final municipioId = m['id'] as int;
    final idIbge      = m['id_ibge'] as int;
    final nome        = m['nome'] as String;
    final ts          = DateTime.now().toIso8601String().substring(11, 19);
    final tag         = '$ts [W$id ${idx + 1}/${state.total}]';

    final query = '''
[out:json][timeout:25];
relation["IBGE:GEOCODIGO"="$idIbge"]["admin_level"="8"];
out tags;
''';

    final resultado = await _executarOverpass(query);

    if (resultado.timedOut) {
      // Marca timeout no banco para nao reprocessar no mesmo run,
      // mas deixa reprocessavel via reimportar_osm_timeouts.dart.
      try {
        await client
            .from('municipios_ibge')
            .update({'osm_relation_timeout': true})
            .eq('id', municipioId);
      } catch (e) {
        print('$tag $nome ... TIMEOUT (falha ao marcar no banco: $e)');
      }
      print('$tag $nome ... TIMEOUT (marcado para retry)');
      state.registrar(_Resultado.timeout);
    } else if (resultado.elements == null) {
      print('$tag $nome ... ERRO: ${resultado.erro}');
      state.registrar(_Resultado.erro);
    } else {
      final elements = resultado.elements!;
      if (elements.length == 1) {
        final osmId = elements.first['id'] as int;
        try {
          await client
              .from('municipios_ibge')
              .update({
                'osm_relation_id': osmId,
                'osm_relation_timeout': false,
              })
              .eq('id', municipioId);
          print('$tag $nome ... osm=$osmId');
          state.registrar(_Resultado.encontrado);
        } catch (e) {
          print('$tag $nome ... ERRO ao salvar no banco: $e');
          state.registrar(_Resultado.erro);
        }
      } else if (elements.isEmpty) {
        print('$tag $nome ... WARN: nenhuma relation encontrada');
        state.registrar(_Resultado.vazio);
      } else {
        print('$tag $nome ... WARN: ${elements.length} relations (ambiguo, ignorando)');
        state.registrar(_Resultado.multiplo);
      }
    }

    state.logProgresso();
  }
}

// =============================================================
// Main
// =============================================================

void main(List<String> args) async {
  print('=' * 60);
  print('Popular osm_relation_id em municipios_ibge');
  print('=' * 60);

  final env         = _carregarEnv('../frontend/.env');
  final supabaseUrl = env['SUPABASE_URL']!;
  final supabaseKey = env['SUPABASE_SERVICE_ROLE_KEY']!;

  final clientInicial = SupabaseClient(supabaseUrl, supabaseKey);

  print('\nBuscando municipios sem osm_relation_id (ignorando timeouts anteriores)...');
  final municipios = await _buscarMunicipiosPendentes(clientInicial);
  print('${municipios.length} municipios pendentes encontrados.\n');

  if (municipios.isEmpty) {
    print('Nada a fazer. Saindo.');
    print('Para reprocessar timeouts anteriores, rode:');
    print('  dart run reimportar_osm_timeouts.dart');
    exit(0);
  }

  final state = SharedState(municipios.length);

  print('Iniciando $_numWorkers workers paralelos...\n');
  final futures = List.generate(
    _numWorkers,
    (i) => _worker(
      id: i + 1,
      municipios: municipios,
      state: state,
      supabaseUrl: supabaseUrl,
      supabaseKey: supabaseKey,
    ),
  );

  await Future.wait(futures);

  final totalTempo = DateTime.now().difference(state.inicio);
  print('\n${'=' * 60}');
  print('Concluido em ${totalTempo.inMinutes} min ${totalTempo.inSeconds % 60}s');
  print('  Processados:  ${state.processados}');
  print('  Encontrados:  ${state.encontrados}');
  print('  Nao mapeados: ${state.vazios}');
  print('  Ambiguos:     ${state.multiplos}');
  print('  Timeouts:     ${state.timeouts}');
  print('  Erros:        ${state.erros}');
  print('=' * 60);

  if (state.timeouts > 0) {
    print('\n${state.timeouts} municipios tiveram timeout. Para reprocessar:');
    print('  dart run reimportar_osm_timeouts.dart');
  }
}
