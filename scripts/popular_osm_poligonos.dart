// =============================================================
// popular_osm_poligonos.dart
// =============================================================
//
// Busca polígonos MultiPolygon dos municípios via Overpass API
// e grava em municipios_ibge.geom_poly.
//
// Argumentos:
//   dart run popular_osm_poligonos.dart        # processa SP (piloto)
//   dart run popular_osm_poligonos.dart SP     # explícito
//   dart run popular_osm_poligonos.dart TODOS  # todos os municípios
//
// Recursos:
//   - 2 workers paralelos (queries de geometria são mais pesadas)
//   - Query Overpass: relation(id) out geom (geometry inline)
//   - Fallback para overpass-api.de em timeout/erro
//   - Timeout de 90s por endpoint
//   - Marca geom_poly_timeout=true para reprocessamento posterior
//   - Grava via RPC set_municipio_geom_poly(p_id, p_geojson)
//   - Idempotente: pula municípios com geom_poly já preenchido
//
// Pré-requisito: migration
//   2026-05-25_postgis_frente2_geom_poly_municipios.sql
//
// Como rodar:
//   cd scripts
//   dart run popular_osm_poligonos.dart SP
// =============================================================

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:supabase/supabase.dart';

// =============================================================
// Configuração
// =============================================================

const _overpassEndpoints = [
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass-api.de/api/interpreter',
];

const _numWorkers        = 2;
const _timeoutQuery      = Duration(seconds: 90);
const _pausaEntreQueries = Duration(milliseconds: 1500);
const _paginaSupabase    = 500;

// =============================================================
// Leitor de .env
// =============================================================

Map<String, String> _carregarEnv(String caminho) {
  final arquivo = File(caminho);
  if (!arquivo.existsSync()) throw Exception('.env não encontrado: $caminho');
  final mapa = <String, String>{};
  for (final linha in arquivo.readAsLinesSync()) {
    final l = linha.trim();
    if (l.isEmpty || l.startsWith('#')) continue;
    final idx = l.indexOf('=');
    if (idx == -1) continue;
    var valor = l.substring(idx + 1).trim();
    if (valor.startsWith('"') && valor.endsWith('"')) {
      valor = valor.substring(1, valor.length - 1);
    }
    mapa[l.substring(0, idx).trim()] = valor;
  }
  return mapa;
}

// =============================================================
// Estado compartilhado entre workers
// =============================================================

class SharedState {
  int proximoIdx = 0;
  int processados = 0;
  int gravados    = 0;
  int semGeom     = 0;
  int timeouts    = 0;
  int falhas      = 0;
  final int total;
  final DateTime inicio;

  SharedState(this.total) : inicio = DateTime.now();

  int? pegarProximo() {
    if (proximoIdx >= total) return null;
    return proximoIdx++;
  }

  void logProgresso() {
    if (processados % 20 != 0 || processados == 0) return;
    final el   = DateTime.now().difference(inicio);
    final rate = processados / el.inSeconds.clamp(1, 999999);
    final eta  = (total - processados) / rate;
    print('  >> $processados/$total | gravados: $gravados | '
        'sem_geom: $semGeom | timeouts: $timeouts | falhas: $falhas | '
        'ETA: ${(eta / 60).toStringAsFixed(1)} min');
  }
}

// =============================================================
// Busca municípios pendentes (geom_poly IS NULL)
// =============================================================

Future<List<Map<String, dynamic>>> _buscarMunicipios(
  SupabaseClient client,
  String? uf,
) async {
  final todos = <Map<String, dynamic>>[];

  // Se UF especificada, busca o id_ibge do estado primeiro
  int? estadoIdIbge;
  if (uf != null) {
    final resp = await client
        .from('estados_ibge')
        .select('id_ibge')
        .eq('sigla', uf)
        .single();
    estadoIdIbge = (resp as Map)['id_ibge'] as int;
  }

  var offset = 0;
  while (true) {
    // Todos os filtros antes de order/range (PostgrestTransformBuilder não aceita eq)
    var baseQuery = client
        .from('municipios_ibge')
        .select('id, nome, osm_relation_id')
        .not('osm_relation_id', 'is', null)
        .filter('geom_poly', 'is', null)
        .filter('geom_poly_timeout', 'eq', false);

    if (estadoIdIbge != null) {
      baseQuery = baseQuery.eq('estado_id_ibge', estadoIdIbge);
    }

    final pagina = (await baseQuery
        .order('id', ascending: true)
        .range(offset, offset + _paginaSupabase - 1) as List)
        .cast<Map<String, dynamic>>();
    if (pagina.isEmpty) break;
    todos.addAll(pagina);
    print('  Paginação: ${todos.length} municípios carregados...');
    if (pagina.length < _paginaSupabase) break;
    offset += _paginaSupabase;
  }
  return todos;
}

// =============================================================
// Overpass: busca geometria da relation
// =============================================================

Future<List<dynamic>> _executarOverpass(String query) async {
  final headers = {
    'User-Agent': 'TorcidaRank/1.0 (contato@torcidarank.app)',
    'Accept':     'application/json',
  };

  http.Response? response;
  for (final ep in _overpassEndpoints) {
    try {
      final uri = Uri.parse(ep).replace(queryParameters: {'data': query});
      response = await http.get(uri, headers: headers).timeout(_timeoutQuery);
      if (response.statusCode == 200) break;
      if (response.statusCode == 429) {
        print('  WARN: 429 de $ep — aguardando 60s...');
        await Future.delayed(const Duration(seconds: 60));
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

  await Future.delayed(_pausaEntreQueries);

  final data = jsonDecode(response.body) as Map<String, dynamic>;
  return data['elements'] as List<dynamic>;
}

// =============================================================
// Montagem do MultiPolygon a partir dos members da relation
// =============================================================

bool _ptIgual(List<double> a, List<double> b) =>
    (a[0] - b[0]).abs() < 1e-7 && (a[1] - b[1]).abs() < 1e-7;

bool _anelFechado(List<List<double>> anel) =>
    anel.length >= 2 && _ptIgual(anel.first, anel.last);

List<List<List<double>>> _assemblarAneis(
  List<List<List<double>>> ways,
) {
  if (ways.isEmpty) return [];

  final aneis     = <List<List<double>>>[];
  final restantes = List.of(ways);

  while (restantes.isNotEmpty) {
    final anel  = List<List<double>>.from(restantes.removeAt(0));
    bool mudou  = true;

    while (mudou && !_anelFechado(anel)) {
      mudou = false;
      for (var i = 0; i < restantes.length; i++) {
        final way = restantes[i];
        if (_ptIgual(way.first, anel.last)) {
          anel.addAll(way.skip(1));
          restantes.removeAt(i);
          mudou = true;
          break;
        } else if (_ptIgual(way.last, anel.last)) {
          anel.addAll(way.reversed.skip(1));
          restantes.removeAt(i);
          mudou = true;
          break;
        }
      }
    }

    if (!_anelFechado(anel)) anel.add(anel.first);
    if (anel.length >= 4) aneis.add(anel);
  }

  return aneis;
}

Map<String, dynamic>? _buildGeoJSON(List<dynamic> elements) {
  if (elements.isEmpty) return null;

  final relation = elements.firstWhere(
    (e) => (e as Map)['type'] == 'relation',
    orElse: () => null,
  );
  if (relation == null) return null;

  final members = (relation as Map)['members'] as List<dynamic>? ?? [];

  // Separa outer ways (ignoramos inner/holes no MVP)
  final outerWays = <List<List<double>>>[];
  for (final m in members) {
    final member = m as Map<String, dynamic>;
    if (member['type'] != 'way') continue;
    final role = (member['role'] as String? ?? '').toLowerCase();
    if (role != 'outer' && role != '') continue;

    final geom = member['geometry'] as List<dynamic>? ?? [];
    if (geom.length < 2) continue;

    outerWays.add(geom.map((pt) {
      final p = pt as Map<String, dynamic>;
      return [(p['lon'] as num).toDouble(), (p['lat'] as num).toDouble()];
    }).toList());
  }

  if (outerWays.isEmpty) return null;

  final aneis = _assemblarAneis(outerWays);
  if (aneis.isEmpty) return null;

  // Cada anel vira um Polygon; juntos formam o MultiPolygon
  final polygons = aneis.map((anel) => [anel]).toList();

  return {'type': 'MultiPolygon', 'coordinates': polygons};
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
    final osmRelId      = m['osm_relation_id'] as int;
    final ts            = DateTime.now().toIso8601String().substring(11, 19);
    final tag           = '$ts [W$id ${idx + 1}/${state.total}]';

    final query = '''
[out:json][timeout:85];
relation($osmRelId);
out geom;
''';

    try {
      final elements = await _executarOverpass(query);
      final geojson  = _buildGeoJSON(elements);

      if (geojson == null) {
        print('$tag $nome ... sem geometria outer (OSM sem dados)');
        state.semGeom++;
        state.processados++;
        // Marca como processado sem timeout para não reprocessar
        unawaited(client
            .from('municipios_ibge')
            .update({'geom_poly_importado_em': DateTime.now().toIso8601String()})
            .eq('id', municipioId)
            .then((_) {})
            .catchError((e) {
              print('$tag WARN: falha ao marcar $nome: $e');
            }));
      } else {
        await client.rpc('set_municipio_geom_poly', params: {
          'p_id':      municipioId,
          'p_geojson': jsonEncode(geojson),
        });
        print('$tag $nome ... ${geojson['coordinates'].length} polígono(s)');
        state.gravados++;
        state.processados++;
      }
    } on TimeoutException {
      print('$tag $nome ... TIMEOUT');
      state.timeouts++;
      state.processados++;
      unawaited(client
          .from('municipios_ibge')
          .update({'geom_poly_timeout': true})
          .eq('id', municipioId)
          .then((_) {})
          .catchError((e) {
            print('$tag WARN: falha ao marcar timeout $nome: $e');
          }));
    } catch (e) {
      print('$tag $nome ... ERRO: $e');
      state.falhas++;
      state.processados++;
    }

    state.logProgresso();
  }

  client.dispose();
}

// =============================================================
// Main
// =============================================================

void main(List<String> args) async {
  final ufArg = args.isEmpty ? 'SP' : args.first.toUpperCase();
  final uf    = ufArg == 'TODOS' ? null : ufArg;

  print('=' * 60);
  print('Popular polígonos OSM → geom_poly (v1)');
  if (uf != null) print('Filtro UF: $uf');
  print('=' * 60);

  final env         = _carregarEnv('../frontend/.env');
  final supabaseUrl = env['SUPABASE_URL']!;
  final supabaseKey = env['SUPABASE_SERVICE_ROLE_KEY']!;
  final client      = SupabaseClient(supabaseUrl, supabaseKey);

  print('\nBuscando municípios pendentes...');
  final municipios = await _buscarMunicipios(client, uf);
  print('${municipios.length} municípios encontrados.\n');

  if (municipios.isEmpty) {
    print('Nada a fazer. Saindo.');
    client.dispose();
    exit(0);
  }

  final state = SharedState(municipios.length);
  print('Iniciando $_numWorkers workers paralelos...\n');

  await Future.wait(List.generate(
    _numWorkers,
    (i) => _worker(
      id: i + 1,
      municipios: municipios,
      state: state,
      supabaseUrl: supabaseUrl,
      supabaseKey: supabaseKey,
    ),
  ));

  client.dispose();

  final elapsed = DateTime.now().difference(state.inicio);
  print('\n${'=' * 60}');
  print('Concluído em ${elapsed.inMinutes} min ${elapsed.inSeconds % 60}s');
  print('  Gravados:   ${state.gravados}');
  print('  Sem geom:   ${state.semGeom}');
  print('  Timeouts:   ${state.timeouts}');
  print('  Falhas:     ${state.falhas}');
  print('=' * 60);
}
