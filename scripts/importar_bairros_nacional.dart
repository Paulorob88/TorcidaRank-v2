// =============================================================
// importar_bairros_nacional.dart (v7)
// =============================================================
//
// Importa bairros de TODOS os municipios brasileiros via Overpass
// (OpenStreetMap), com 3 workers em paralelo.
//
// Limites Overpass (documentacao oficial):
//  - ~10.000 requests/dia por IP (estamos bem abaixo)
//  - kumi.systems (Private.coffee) nao tem rate limit oficial
//
// Recursos:
//  - 3 workers com SupabaseClient proprio cada (sem contencao)
//  - Query Overpass inequivoca: area(3600000000 + osm_relation_id)
//  - Exige osm_relation_id populado (rodar popular_osm_relation_ids.dart antes)
//  - Timeout de 60s
//  - Pausa de 1.1s apos cada query (respeito ao Overpass)
//  - Retry so em erros de rede, nao em timeout
//  - unawaited no update de marcacao (nao bloqueia o proximo)
//  - Timeouts marcados com bairros_import_timeout=true no banco
//  - Retomada automatica: pega so onde bairros_importados_em IS NULL
//    e osm_relation_id IS NOT NULL
//  - Idempotente: ON CONFLICT (nome, municipio_id) DO NOTHING
//
// Como rodar:
//  cd scripts
//  dart run importar_bairros_nacional.dart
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

// Ordem dos endpoints: kumi.systems primeiro (mais rapido, sem rate
// limit oficial), overpass-api.de como fallback. Rodar de madrugada
// BRT (00h-06h) para evitar horario de pico europeu — em 2026-05-20
// o kumi estava com 504 sistematico durante o dia.
const _overpassEndpoints = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const _numWorkers = 3;
const _timeoutQuery = Duration(seconds: 60);
const _pausaEntreQueries = Duration(milliseconds: 1100);
const _paginaSupabase = 1000;
const _maxTentativas = 2;
const _pausasRetry = [
  Duration(seconds: 3),
  Duration(seconds: 10),
];

// =============================================================
// Filtros de nome
// =============================================================

const _prefixosEspurios = [
  'Rua ', 'Avenida ', 'Av. ', 'Av ',
  'Rodovia ', 'Estrada ', 'Viaduto ', 'Via ',
  'Ramal ', 'Travessa ', 'Alameda ',
  'Córrego ', 'Corrego ', 'Rio ', 'Ribeirão ', 'Ribeirao ',
  'Riacho ', 'Autódromo ', 'Autodromo ',
  'Distrito ', 'Conjunto Habitacional ',
];

const _palavrasMinusculas = {
  'de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'em', 'no', 'na',
};

String _capitalizar(String s) {
  return s.trim().split(' ').asMap().entries.map((e) {
    final palavra = e.value.toLowerCase();
    if (palavra.isEmpty) return palavra;
    if (e.key == 0 || !_palavrasMinusculas.contains(palavra)) {
      return palavra[0].toUpperCase() + palavra.substring(1);
    }
    return palavra;
  }).join(' ');
}

bool _ehEspurio(String nome) {
  for (final prefixo in _prefixosEspurios) {
    if (nome.startsWith(prefixo)) return true;
  }
  return false;
}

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

class SharedState {
  int proximoIdx = 0;
  int processados = 0;
  int totalBairros = 0;
  int falhas = 0;
  int timeouts = 0;
  final int total;
  final DateTime inicio;

  SharedState(this.total) : inicio = DateTime.now();

  int? pegarProximo() {
    if (proximoIdx >= total) return null;
    return proximoIdx++;
  }

  void incrementarProcessados(int bairros) {
    processados++;
    totalBairros += bairros;
  }

  void incrementarFalha() {
    processados++;
    falhas++;
  }

  void incrementarTimeout() {
    processados++;
    timeouts++;
  }

  void logProgresso() {
    if (processados % 50 != 0) return;
    final elapsed = DateTime.now().difference(inicio);
    if (elapsed.inSeconds == 0) return;
    final rate = processados / elapsed.inSeconds;
    final remaining = (total - processados) / rate;
    print('  >> Progresso: $processados/$total | '
        'bairros: $totalBairros | falhas: $falhas | timeouts: $timeouts | '
        'vel: ${rate.toStringAsFixed(2)}/s | '
        'ETA: ${(remaining / 60).toStringAsFixed(1)} min');
  }
}

// =============================================================
// Busca municipios pendentes com osm_relation_id (paginado)
// =============================================================

Future<List<Map<String, dynamic>>> _buscarMunicipiosPendentes(
  SupabaseClient client,
) async {
  final todos = <Map<String, dynamic>>[];
  var offset = 0;
  while (true) {
    final resp = await client
        .from('municipios_ibge')
        .select('id, nome, osm_relation_id')
        .filter('bairros_importados_em', 'is', null)
        .not('osm_relation_id', 'is', null)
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
// Marca municipio no banco (fire-and-forget)
// =============================================================

void _marcarMunicipio(
  SupabaseClient client,
  String tag,
  int municipioId, {
  bool timeout = false,
}) {
  unawaited(
    client
        .from('municipios_ibge')
        .update({
          'bairros_importados_em': DateTime.now().toIso8601String(),
          'bairros_import_timeout': timeout,
        })
        .eq('id', municipioId)
        .then((_) {})
        .catchError((e) {
          print('$tag WARN: falha ao marcar municipio $municipioId: $e');
        }),
  );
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

    final m             = municipios[idx];
    final municipioId   = m['id'] as int;
    final nome          = m['nome'] as String;
    final osmRelationId = m['osm_relation_id'] as int;
    final ts            = DateTime.now().toIso8601String().substring(11, 19);
    final tag           = '$ts [W$id ${idx + 1}/${state.total}]';

    try {
      final bairros = await _buscarBairrosComRetry(nome, osmRelationId);
      if (bairros.isEmpty) {
        print('$tag $nome ... 0 bairros (OSM sem dados)');
        state.incrementarProcessados(0);
      } else {
        await _inserirBairros(client, bairros, municipioId);
        print('$tag $nome ... ${bairros.length} bairros');
        state.incrementarProcessados(bairros.length);
      }
      _marcarMunicipio(client, tag, municipioId, timeout: false);
    } on TimeoutException {
      print('$tag $nome ... TIMEOUT');
      state.incrementarTimeout();
      _marcarMunicipio(client, tag, municipioId, timeout: true);
    } catch (e) {
      print('$tag $nome ... ERRO: $e');
      state.incrementarFalha();
    }

    state.logProgresso();
  }
}

// =============================================================
// Main
// =============================================================

void main(List<String> args) async {
  print('=' * 60);
  print('Import nacional de bairros (v7)');
  print('=' * 60);

  final env = _carregarEnv('../frontend/.env');
  final supabaseUrl = env['SUPABASE_URL']!;
  final supabaseKey = env['SUPABASE_SERVICE_ROLE_KEY']!;

  final clientInicial = SupabaseClient(supabaseUrl, supabaseKey);

  print('\nBuscando municipios pendentes...');
  final municipios = await _buscarMunicipiosPendentes(clientInicial);
  print('${municipios.length} municipios pendentes encontrados.\n');

  if (municipios.isEmpty) {
    print('Nada a fazer. Saindo.');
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
  print('Import concluido em ${totalTempo.inMinutes} min ${totalTempo.inSeconds % 60}s');
  print('  Municipios processados: ${state.processados}');
  print('  Bairros inseridos:      ${state.totalBairros}');
  print('  Timeouts:               ${state.timeouts}');
  print('  Falhas:                 ${state.falhas}');
  print('=' * 60);
}

// =============================================================
// Busca bairros com retry (nao retenta timeout)
// =============================================================

Future<List<Map<String, dynamic>>> _buscarBairrosComRetry(
  String nomeMunicipio,
  int osmRelationId,
) async {
  Object? ultimoErro;
  for (var tentativa = 0; tentativa < _maxTentativas; tentativa++) {
    if (tentativa > 0) {
      await Future.delayed(_pausasRetry[tentativa - 1]);
    }
    try {
      return await _buscarBairros(nomeMunicipio, osmRelationId);
    } on TimeoutException {
      rethrow;
    } catch (e) {
      ultimoErro = e;
    }
  }
  throw ultimoErro ?? Exception('Falha desconhecida');
}

Future<List<Map<String, dynamic>>> _buscarBairros(
  String nomeMunicipio,
  int osmRelationId,
) async {
  final areaId = 3600000000 + osmRelationId;
  final query = '''
[out:json][timeout:55];
area($areaId)->.cidade;
(
  node["place"~"^(suburb|neighbourhood|village|hamlet)\$"](area.cidade);
  way["place"~"^(suburb|neighbourhood|village|hamlet)\$"](area.cidade);
  relation["place"~"^(suburb|neighbourhood|village|hamlet)\$"](area.cidade);
);
out center tags;
''';

  final elements = await _executarOverpass(query);

  final bairros = <String, Map<String, dynamic>>{};
  for (final el in elements) {
    final tags = el['tags'] as Map<String, dynamic>? ?? {};
    final nomeRaw = tags['name'] as String?;
    if (nomeRaw == null) continue;
    final nome = _capitalizar(nomeRaw);
    if (_ehEspurio(nome)) continue;
    final center = el['center'] as Map<String, dynamic>?;
    final eLat = (center?['lat'] ?? el['lat']) as num?;
    final eLon = (center?['lon'] ?? el['lon']) as num?;
    if (eLat == null || eLon == null) continue;
    if (bairros.containsKey(nome)) continue;
    bairros[nome] = {
      'nome':             nome,
      'lat':              eLat.toDouble(),
      'lon':              eLon.toDouble(),
      'osm_element_id':   el['id'] as int?,
      'osm_element_type': el['type'] as String?,
    };
  }
  return bairros.values.toList();
}

/// Executa uma query Overpass e retorna a lista de elements do JSON.
/// Trata multi-endpoint, timeout, 429 e pausa pos-sucesso.
Future<List<dynamic>> _executarOverpass(String query) async {
  final headers = {
    'User-Agent': 'TorcidaRank/1.0 (contato@torcidarank.app)',
    'Accept': 'application/json',
  };

  http.Response? response;
  for (final ep in _overpassEndpoints) {
    try {
      final uri = Uri.parse(ep).replace(queryParameters: {'data': query});
      response = await http.get(uri, headers: headers).timeout(_timeoutQuery);
      if (response.statusCode == 200) break;
      if (response.statusCode == 429) {
        print('  WARN: 429 de $ep — aguardando 30s...');
        await Future.delayed(const Duration(seconds: 30));
      }
    } on TimeoutException {
      rethrow;
    } catch (_) {
      continue;
    }
  }

  if (response == null || response.statusCode != 200) {
    throw Exception('Overpass falhou (status=${response?.statusCode})');
  }

  // Pausa de 1.1s apos cada query bem-sucedida (respeito ao rate limit)
  await Future.delayed(_pausaEntreQueries);

  final data = jsonDecode(response.body) as Map<String, dynamic>;
  return data['elements'] as List<dynamic>;
}

// =============================================================
// Insere bairros em batch (idempotente)
// =============================================================

Future<void> _inserirBairros(
  SupabaseClient client,
  List<Map<String, dynamic>> bairros,
  int municipioId,
) async {
  final rows = bairros.map((b) => {
    'nome':               b['nome'],
    'municipio_id':       municipioId,
    'centroid_lat':       b['lat'],
    'centroid_lon':       b['lon'],
    'fonte_coords':       'openstreetmap',
    'precisa_revisao':    false,
    'coords_atualizadas_em': DateTime.now().toIso8601String(),
    if (b['osm_element_id']   != null) 'osm_element_id':   b['osm_element_id'],
    if (b['osm_element_type'] != null) 'osm_element_type': b['osm_element_type'],
  }).toList();

  await client.from('bairros').upsert(
    rows,
    onConflict: 'nome,municipio_id',
    ignoreDuplicates: true,
  );
}