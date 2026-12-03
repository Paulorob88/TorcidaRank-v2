// =============================================================
// reimportar_osm_timeouts.dart
// =============================================================
//
// Reprocessa TODOS os municipios sem osm_relation_id, incluindo:
//  - Municipios que tiveram osm_relation_timeout=true (timeouts anteriores)
//  - Municipios com osm_relation_timeout=false sem relation (vazios/multiplos
//    de rodadas anteriores que merecem uma nova tentativa)
//
// Usa configuracoes conservadoras vs. popular_osm_relation_ids.dart:
//  - Timeouts maiores por endpoint (60s / 90s)
//  - Menos workers (2 em vez de 3)
//  - Pausa maior entre queries (1.5s em vez de 1.1s)
//
// Quando rodar:
//  - Apos popular_osm_relation_ids.dart terminar (timeouts e/ou vazios)
//  - De preferencia em horario diferente (madrugada BRT = pico tranquilo na Europa)
//  - Pode ser rodado quantas vezes for necessario (idempotente)
//
// Como rodar:
//  cd scripts
//  dart run reimportar_osm_timeouts.dart
//
// =============================================================

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:supabase/supabase.dart';

// =============================================================
// Configuracao (mesma do script principal, mas timeouts maiores
// porque estamos lidando com municipios que ja deram problema)
// =============================================================

class _Endpoint {
  final String url;
  final Duration timeout;
  const _Endpoint(this.url, this.timeout);
}

const _overpassEndpoints = [
  _Endpoint('https://overpass.kumi.systems/api/interpreter',
      Duration(seconds: 60)),
  _Endpoint('https://overpass-api.de/api/interpreter',
      Duration(seconds: 90)),
];

const _numWorkers        = 2; // menos workers, queries mais lentas
const _pausaEntreQueries = Duration(milliseconds: 1500);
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
// Estado compartilhado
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
    if (processados % 50 != 0) return;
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
// Busca todos os municipios sem osm_relation_id
// (inclui timeout=true, timeout=false e timeout=null)
// =============================================================

Future<List<Map<String, dynamic>>> _buscarMunicipiosSemRelation(
  SupabaseClient client,
) async {
  final todos = <Map<String, dynamic>>[];
  var offset = 0;
  while (true) {
    final resp = await client
        .from('municipios_ibge')
        .select('id, id_ibge, nome')
        .filter('osm_relation_id', 'is', null)
        .order('id', ascending: true)
        .range(offset, offset + _paginaSupabase - 1);
    final pagina = (resp as List).cast<Map<String, dynamic>>();
    if (pagina.isEmpty) break;
    todos.addAll(pagina);
    print('  Paginacao: ${todos.length} municipios sem relation carregados...');
    if (pagina.length < _paginaSupabase) break;
    offset += _paginaSupabase;
  }
  return todos;
}

// =============================================================
// Resultado Overpass
// =============================================================

class _OverpassResult {
  final List<dynamic>? elements;
  final bool timedOut;
  final String? erro;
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
// Overpass com fallback REAL
// =============================================================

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
          print('  WARN: 429 de ${ep.url} - aguardando 30s...');
          await Future.delayed(const Duration(seconds: 30));
        }
      } on TimeoutException {
        ultimoErro = 'Timeout em ${ep.url}';
      } catch (e) {
        todosTimeout = false;
        ultimoErro = '$e (em ${ep.url})';
      }
    }

    if (todosTimeout) return const _OverpassResult.timeout();
    return _OverpassResult.falha(ultimoErro ?? 'Falha desconhecida');
  } finally {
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
[out:json][timeout:60];
relation["IBGE:GEOCODIGO"="$idIbge"]["admin_level"="8"];
out tags;
''';

    final resultado = await _executarOverpass(query);

    if (resultado.timedOut) {
      // Mantem flag = true. Pode rodar de novo.
      print('$tag $nome ... TIMEOUT novamente (mantido para nova tentativa)');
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
          print('$tag $nome ... osm=$osmId (recuperado)');
          state.registrar(_Resultado.encontrado);
        } catch (e) {
          print('$tag $nome ... ERRO ao salvar no banco: $e');
          state.registrar(_Resultado.erro);
        }
      } else if (elements.isEmpty) {
        // Limpa o flag mesmo sem encontrar:
        // a query funcionou, so nao tem dado no OSM.
        try {
          await client
              .from('municipios_ibge')
              .update({'osm_relation_timeout': false})
              .eq('id', municipioId);
        } catch (_) {}
        print('$tag $nome ... WARN: nenhuma relation (flag limpo, nao reprocessar)');
        state.registrar(_Resultado.vazio);
      } else {
        try {
          await client
              .from('municipios_ibge')
              .update({'osm_relation_timeout': false})
              .eq('id', municipioId);
        } catch (_) {}
        print('$tag $nome ... WARN: ${elements.length} relations (ambiguo, flag limpo)');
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
  print('Reimportar timeouts de osm_relation_id');
  print('=' * 60);

  final env         = _carregarEnv('../frontend/.env');
  final supabaseUrl = env['SUPABASE_URL']!;
  final supabaseKey = env['SUPABASE_SERVICE_ROLE_KEY']!;

  final clientInicial = SupabaseClient(supabaseUrl, supabaseKey);

  print('\nBuscando municipios sem osm_relation_id (timeout=true, false ou null)...');
  final municipios = await _buscarMunicipiosSemRelation(clientInicial);
  print('${municipios.length} municipios sem relation encontrados.\n');

  if (municipios.isEmpty) {
    print('Todos os municipios ja tem osm_relation_id. Saindo.');
    exit(0);
  }

  final state = SharedState(municipios.length);

  print('Iniciando $_numWorkers workers paralelos (modo conservador)...\n');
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
    print('\n${state.timeouts} municipios ainda em timeout. Rode novamente mais tarde.');
  }
  if (state.vazios > 0) {
    print('${state.vazios} municipios sem relation no OSM (genuinamente ausentes).');
  }
  if (state.erros > 0) {
    print('${state.erros} erros de rede/API. Rode novamente para tentar de novo.');
  }
}
