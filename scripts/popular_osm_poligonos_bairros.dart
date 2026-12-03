// =============================================================
// popular_osm_poligonos_bairros.dart
// =============================================================
//
// Etapa 3 do pipeline ADR-004:
// Busca geom_poly (MultiPolygon) dos bairros via Overpass e
// grava em bairros.geom_poly. Processa apenas bairros com
// enriquecimento_status = 'osm_ok' (osm_element_id já preenchido).
//
// Tipos de elemento:
//   way      → way(ID); out geom; → anel direto da geometria do way
//   relation → relation(ID); out geom; → anéis dos outer ways montados
//   node     → ignorado (sem polígono possível, já marcado 'completo')
//
// Argumentos:
//   dart run popular_osm_poligonos_bairros.dart        # SP (piloto)
//   dart run popular_osm_poligonos_bairros.dart RJ
//   dart run popular_osm_poligonos_bairros.dart TODOS
//
// Pré-requisitos:
//   1. enriquecer_bairros_osm_id.dart rodado (status = 'osm_ok')
//   2. migration 2026-05-25_postgis_set_bairro_geom_poly_rpc.sql aplicada
//
// Como rodar:
//   cd scripts
//   dart run popular_osm_poligonos_bairros.dart SP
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

const _wayBatchSize   = 50;   // IDs de ways por request Overpass
const _relBatchSize   = 10;   // IDs de relations por request (geometrias maiores)
const _timeoutQuery   = Duration(seconds: 90);
const _pausaQuery     = Duration(milliseconds: 2000);
const _pageSize       = 500;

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
// Estado compartilhado
// =============================================================

class SharedState {
  int proximoIdx = 0;
  int processados = 0;
  int gravados   = 0;
  int semGeom    = 0;
  int timeouts   = 0;
  int falhas     = 0;
  final int total;
  final DateTime inicio;

  SharedState(this.total) : inicio = DateTime.now();

  int? pegarProximo() {
    if (proximoIdx >= total) return null;
    return proximoIdx++;
  }

  void logProgresso() {
    if (processados % 50 != 0 || processados == 0) return;
    final el   = DateTime.now().difference(inicio);
    final rate = processados / el.inSeconds.clamp(1, 999999);
    final eta  = (total - processados) / rate;
    print('  >> $processados/$total | gravados: $gravados | '
        'sem_geom: $semGeom | timeouts: $timeouts | falhas: $falhas | '
        'ETA: ${(eta / 60).toStringAsFixed(1)} min');
  }
}

// =============================================================
// Busca bairros pendentes (status = osm_ok, geom_poly IS NULL)
// =============================================================

Future<List<Map<String, dynamic>>> _buscarBairrosPendentes(
  SupabaseClient client,
  int? estadoIdIbge,
) async {
  final todos  = <Map<String, dynamic>>[];
  var   offset = 0;

  while (true) {
    var q = client
        .from('bairros')
        .select(
          'id, nome, osm_element_id, osm_element_type, '
          'municipios_ibge!inner(nome)',
        )
        .eq('enriquecimento_status', 'osm_ok')
        .filter('geom_poly', 'is', null)
        .filter('osm_element_type', 'in', '("way","relation")')
        .not('osm_element_id', 'is', null);

    if (estadoIdIbge != null) {
      q = q.eq('municipios_ibge.estado_id_ibge', estadoIdIbge);
    }

    final pagina = (await q
        .order('id', ascending: true)
        .range(offset, offset + _pageSize - 1) as List)
        .cast<Map<String, dynamic>>();

    if (pagina.isEmpty) break;
    todos.addAll(pagina);
    print('  Paginação: ${todos.length} bairros carregados...');
    if (pagina.length < _pageSize) break;
    offset += _pageSize;
  }
  return todos;
}

// =============================================================
// Overpass
// =============================================================

Future<List<dynamic>> _executarOverpass(String query) async {
  final headers = {
    'User-Agent': 'TorcidaRank/1.0 (contato@torcidarank.app)',
    'Accept':     'application/json',
  };

  Exception? lastErr;
  for (final ep in _overpassEndpoints) {
    try {
      final uri = Uri.parse(ep).replace(queryParameters: {'data': query});
      final response = await http.get(uri, headers: headers).timeout(_timeoutQuery);
      if (response.statusCode == 200) {
        await Future.delayed(_pausaQuery);
        final data = jsonDecode(response.body) as Map<String, dynamic>;
        return data['elements'] as List<dynamic>;
      }
      if (response.statusCode == 429) {
        print('  WARN: 429 de $ep — aguardando 60s...');
        await Future.delayed(const Duration(seconds: 60));
      }
    } on TimeoutException {
      print('  WARN: timeout em $ep — tentando próximo endpoint...');
      lastErr = Exception('Timeout em todos os endpoints');
      continue;
    } catch (e) {
      lastErr = Exception('Erro $ep: $e');
      continue;
    }
  }

  throw lastErr ?? Exception('Overpass falhou em todos os endpoints');
}

// Batch query: retorna mapa osm_id → elemento Overpass
Future<Map<int, Map<String, dynamic>>> _executarOverpassBatch(
  List<int> wayIds,
  List<int> relationIds,
) async {
  final partes = <String>[];
  if (wayIds.isNotEmpty) {
    partes.add('  way(id:${wayIds.join(',')});');
  }
  if (relationIds.isNotEmpty) {
    partes.add('  relation(id:${relationIds.join(',')});');
  }
  if (partes.isEmpty) return {};

  final query = '[out:json][timeout:85];\n(\n${partes.join('\n')}\n);\nout geom;';
  final elements = await _executarOverpass(query);

  final resultado = <int, Map<String, dynamic>>{};
  for (final el in elements) {
    final m = el as Map<String, dynamic>;
    resultado[m['id'] as int] = m;
  }
  return resultado;
}

// =============================================================
// Montagem de GeoJSON a partir dos elementos Overpass
// =============================================================

bool _ptIgual(List<double> a, List<double> b) =>
    (a[0] - b[0]).abs() < 1e-7 && (a[1] - b[1]).abs() < 1e-7;

bool _anelFechado(List<List<double>> anel) =>
    anel.length >= 2 && _ptIgual(anel.first, anel.last);

List<List<List<double>>> _assemblarAneis(List<List<List<double>>> ways) {
  if (ways.isEmpty) return [];

  final aneis     = <List<List<double>>>[];
  final restantes = List.of(ways);

  while (restantes.isNotEmpty) {
    final anel = List<List<double>>.from(restantes.removeAt(0));
    bool mudou = true;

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

// Constrói GeoJSON a partir de um elemento way (anel único direto)
Map<String, dynamic>? _geoJSONDeWay(List<dynamic> elements) {
  final matches = elements.where((e) => (e as Map)['type'] == 'way');
  if (matches.isEmpty) return null;
  final el = matches.first as Map<String, dynamic>;

  final geom = (el as Map)['geometry'] as List<dynamic>? ?? [];
  if (geom.length < 3) return null;

  var ring = geom.map((pt) {
    final p = pt as Map<String, dynamic>;
    return [(p['lon'] as num).toDouble(), (p['lat'] as num).toDouble()];
  }).toList();

  if (!_ptIgual(ring.first, ring.last)) ring.add(ring.first);
  if (ring.length < 4) return null;

  return {
    'type': 'MultiPolygon',
    'coordinates': [[ring]],
  };
}

// Constrói GeoJSON a partir de uma relation (monta anéis dos outer ways)
Map<String, dynamic>? _geoJSONDeRelation(List<dynamic> elements) {
  final matches = elements.where((e) => (e as Map)['type'] == 'relation');
  if (matches.isEmpty) return null;
  final relation = matches.first as Map<String, dynamic>;

  final members = (relation as Map)['members'] as List<dynamic>? ?? [];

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

  return {
    'type': 'MultiPolygon',
    'coordinates': aneis.map((anel) => [anel]).toList(),
  };
}

// =============================================================
// Processamento em batch
// =============================================================

Future<void> _processarBatch({
  required List<Map<String, dynamic>> batch,
  required SupabaseClient client,
  required SharedState state,
  required String tipo, // 'way' ou 'relation'
  required int batchNum,
  required int totalBatches,
}) async {
  final ids = batch.map((b) => b['osm_element_id'] as int).toList();
  final ts  = DateTime.now().toIso8601String().substring(11, 19);

  print('$ts [batch $batchNum/$totalBatches] $tipo × ${ids.length} IDs...');

  Map<int, Map<String, dynamic>> elementos = {};
  try {
    elementos = tipo == 'way'
        ? await _executarOverpassBatch(ids, [])
        : await _executarOverpassBatch([], ids);
  } on TimeoutException {
    print('  TIMEOUT no batch — todos serão reprocessados na próxima rodada');
    state.timeouts += batch.length;
    state.processados += batch.length;
    state.logProgresso();
    return;
  } catch (e) {
    print('  ERRO no batch: $e — todos serão reprocessados na próxima rodada');
    state.falhas += batch.length;
    state.processados += batch.length;
    state.logProgresso();
    return;
  }

  for (final b in batch) {
    final bairroId  = b['id'] as int;
    final nome      = b['nome'] as String;
    final osmId     = b['osm_element_id'] as int;
    final municipio = (b['municipios_ibge'] as Map)['nome'] as String;
    final el        = elementos[osmId];

    if (el == null) {
      print('  ✗ $nome ($municipio) — elemento $osmId não retornado pelo Overpass');
      await client.from('bairros').update({
        'enriquecimento_status':           'completo',
        'enriquecimento_ultima_tentativa': DateTime.now().toIso8601String(),
      }).eq('id', bairroId);
      state.semGeom++;
    } else {
      final elWrap = [el];
      final geojson = tipo == 'way'
          ? _geoJSONDeWay(elWrap)
          : _geoJSONDeRelation(elWrap);

      if (geojson == null) {
        print('  ✗ $nome ($municipio) — sem geometria outer');
        await client.from('bairros').update({
          'enriquecimento_status':           'completo',
          'enriquecimento_ultima_tentativa': DateTime.now().toIso8601String(),
        }).eq('id', bairroId);
        state.semGeom++;
      } else {
        try {
          await client.rpc('set_bairro_geom_poly', params: {
            'p_id':      bairroId,
            'p_geojson': jsonEncode(geojson),
          });
          final nPoly = (geojson['coordinates'] as List).length;
          print('  ✓ $nome ($municipio) — $tipo → $nPoly polígono(s)');
          state.gravados++;
        } catch (e) {
          print('  ✗ $nome ($municipio) — erro RPC: $e');
          await client.from('bairros').update({
            'enriquecimento_status':           'completo',
            'enriquecimento_ultima_tentativa': DateTime.now().toIso8601String(),
          }).eq('id', bairroId);
          state.semGeom++;
        }
      }
    }

    state.processados++;
    state.logProgresso();
  }
}

// =============================================================
// Main
// =============================================================

void main(List<String> args) async {
  final ufArg = args.isEmpty ? 'SP' : args.first.toUpperCase();
  final uf    = ufArg == 'TODOS' ? null : ufArg;

  print('=' * 60);
  print('Popular geom_poly dos bairros (Etapa 3 ADR-004)');
  if (uf != null) print('UF: $uf');
  print('Modo: batch (ways=$_wayBatchSize, relations=$_relBatchSize por request)');
  print('=' * 60);

  final env         = _carregarEnv('../frontend/.env');
  final supabaseUrl = env['SUPABASE_URL']!;
  final supabaseKey = env['SUPABASE_SERVICE_ROLE_KEY']!;
  final client      = SupabaseClient(supabaseUrl, supabaseKey);

  int? estadoIdIbge;
  if (uf != null) {
    final resp = await client
        .from('estados_ibge')
        .select('id_ibge')
        .eq('sigla', uf)
        .single();
    estadoIdIbge = (resp as Map)['id_ibge'] as int;
  }

  print('\nBuscando bairros com osm_element_id (status=osm_ok)...');
  final bairros = await _buscarBairrosPendentes(client, estadoIdIbge);

  print('${bairros.length} bairros para processar.\n');

  if (bairros.isEmpty) {
    print('Nada a fazer. Rode enriquecer_bairros_osm_id.dart antes.');
    client.dispose();
    exit(0);
  }

  final ways      = bairros.where((b) => b['osm_element_type'] == 'way').toList();
  final relations = bairros.where((b) => b['osm_element_type'] == 'relation').toList();

  print('  Ways:      ${ways.length}');
  print('  Relations: ${relations.length}\n');

  final state = SharedState(bairros.length);

  // ── Processa ways em batches ─────────────────────────────────
  final wayBatches = <List<Map<String, dynamic>>>[];
  for (var i = 0; i < ways.length; i += _wayBatchSize) {
    wayBatches.add(ways.sublist(i, (i + _wayBatchSize).clamp(0, ways.length)));
  }

  for (var i = 0; i < wayBatches.length; i++) {
    await _processarBatch(
      batch:        wayBatches[i],
      client:       client,
      state:        state,
      tipo:         'way',
      batchNum:     i + 1,
      totalBatches: wayBatches.length + (relations.length / _relBatchSize).ceil(),
    );
  }

  // ── Processa relations em batches ────────────────────────────
  final relBatches = <List<Map<String, dynamic>>>[];
  for (var i = 0; i < relations.length; i += _relBatchSize) {
    relBatches.add(relations.sublist(i, (i + _relBatchSize).clamp(0, relations.length)));
  }

  final relBatchOffset = wayBatches.length;
  final totalBatches   = wayBatches.length + relBatches.length;

  for (var i = 0; i < relBatches.length; i++) {
    await _processarBatch(
      batch:        relBatches[i],
      client:       client,
      state:        state,
      tipo:         'relation',
      batchNum:     relBatchOffset + i + 1,
      totalBatches: totalBatches,
    );
  }

  client.dispose();

  final elapsed = DateTime.now().difference(state.inicio);
  print('\n${'=' * 60}');
  print('Concluído em ${elapsed.inMinutes} min ${elapsed.inSeconds % 60}s');
  print('  Polígonos gravados: ${state.gravados}');
  print('  Sem geometria:      ${state.semGeom}');
  print('  Timeouts:           ${state.timeouts}');
  print('  Falhas:             ${state.falhas}');
  print('=' * 60);
}
