// =============================================================
// enriquecer_bairros_osm_id.dart
// =============================================================
//
// Preenche osm_element_id + osm_element_type nos bairros via
// Nominatim (reverse geocode + fallback forward search).
//
// Por que Nominatim em vez de Overpass:
//   Overpass é feito para queries complexas de geodados — buscar
//   por nome é lento e depende de carga do servidor europeu.
//   Nominatim é feito exatamente para isso: dado nome/coords,
//   retorna osm_type + osm_id. Queries simples, resposta rápida.
//
// Estratégia por bairro:
//   1. Nominatim reverse(lat,lon,zoom=16) → suburb level
//      Se nome do resultado bate: usa osm_type + osm_id direto
//   2. Fallback: Nominatim search(nome, municipio) com viewbox 5km
//      Filtra por type=suburb/neighbourhood/village/hamlet
//
// Etapa 2 do pipeline ADR-004:
//   coords_ok → osm_ok   (way/relation encontrado → ainda precisa polígono)
//   coords_ok → completo  (node → sem polígono possível)
//   coords_ok → nao_encontrado (>= 5 tentativas sem resultado)
//
// Rate limit Nominatim: 1 req/s (https://nominatim.org/release-docs/latest/api/Overview/)
//
// Argumentos:
//   dart run enriquecer_bairros_osm_id.dart        # SP (piloto)
//   dart run enriquecer_bairros_osm_id.dart RJ
//   dart run enriquecer_bairros_osm_id.dart TODOS
//
// Como rodar:
//   cd scripts
//   dart run enriquecer_bairros_osm_id.dart SP
// =============================================================

import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:supabase/supabase.dart';

// =============================================================
// Configuração
// =============================================================

// 1 worker: Nominatim exige máx 1 req/s — paralelizar viola os ToS
const _numWorkers    = 1;
const _timeoutReq    = Duration(seconds: 10);
const _pausaReq      = Duration(milliseconds: 1200); // ~1 req/s com margem
const _pageSize      = 500;
const _maxTentativas = 5;
const _viewboxDelta  = 0.05; // ~5.5km — viewbox do forward search

const _headers = {
  'User-Agent': 'TorcidaRank/1.0 (contato@torcidarank.app)',
  'Accept-Language': 'pt-BR,pt;q=0.9',
  'Accept': 'application/json',
};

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
  int proximoIdx     = 0;
  int processados    = 0;
  int encontrados    = 0;
  int nodes          = 0;
  int naoEncontrados = 0;
  int timeouts       = 0;
  int falhas         = 0;
  final int total;
  final DateTime inicio;

  SharedState(this.total) : inicio = DateTime.now();

  int? pegarProximo() {
    if (proximoIdx >= total) return null;
    return proximoIdx++;
  }

  void logProgresso() {
    if (processados % 100 != 0 || processados == 0) return;
    final el   = DateTime.now().difference(inicio);
    final rate = processados / el.inSeconds.clamp(1, 999999);
    final eta  = (total - processados) / rate;
    print('  >> $processados/$total | ok: ${encontrados + nodes} | '
        'não_encontrado: $naoEncontrados | timeout: $timeouts | '
        'ETA: ${(eta / 60).toStringAsFixed(0)} min');
  }
}

// =============================================================
// Busca bairros pendentes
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
          'id, nome, centroid_lat, centroid_lon, '
          'enriquecimento_tentativas, '
          'municipios_ibge!inner(nome, estado_id_ibge)',
        )
        .filter('osm_element_id', 'is', null)
        .filter('enriquecimento_status', 'in', '("pendente","coords_ok")')
        .lt('enriquecimento_tentativas', _maxTentativas)
        .not('centroid_lat', 'is', null)
        .not('centroid_lon', 'is', null);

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
// Nominatim
// =============================================================

String _normalizar(String s) => s
    .toLowerCase()
    .replaceAll(RegExp(r'[áàâã]'), 'a')
    .replaceAll(RegExp(r'[éêè]'),  'e')
    .replaceAll(RegExp(r'[íîì]'),  'i')
    .replaceAll(RegExp(r'[óôõò]'), 'o')
    .replaceAll(RegExp(r'[úûù]'),  'u')
    .replaceAll('ç', 'c')
    .replaceAll(RegExp(r'\s+'), ' ')
    .trim();

bool _nomesCompativeis(String a, String b) {
  if (a.isEmpty || b.isEmpty) return false;
  final na = _normalizar(a);
  final nb = _normalizar(b);
  return na == nb || na.contains(nb) || nb.contains(na);
}

// Nominatim usa N/W/R em alguns endpoints — normaliza para node/way/relation
String _normalizarTipo(String t) {
  switch (t.trim().toUpperCase()) {
    case 'N': return 'node';
    case 'W': return 'way';
    case 'R': return 'relation';
    default:  return t.trim().toLowerCase();
  }
}

// Retorna {osm_type, osm_id} ou null se não encontrado
Future<Map<String, dynamic>?> _buscarNominatim(
  String nome,
  String municipio,
  double lat,
  double lon,
) async {
  // ── 1. Reverse geocode na posição do centroide (zoom=16 = suburb/neighbourhood) ──
  try {
    final uri = Uri.parse('https://nominatim.openstreetmap.org/reverse').replace(
      queryParameters: {
        'lat':          lat.toString(),
        'lon':          lon.toString(),
        'zoom':         '16',
        'format':       'json',
        'addressdetails': '1',
      },
    );
    final resp = await http.get(uri, headers: _headers).timeout(_timeoutReq);
    await Future.delayed(_pausaReq);

    if (resp.statusCode == 200) {
      final data   = jsonDecode(resp.body) as Map<String, dynamic>;
      final tipo   = _normalizarTipo(data['osm_type'] as String? ?? '');
      final osmId  = int.tryParse(data['osm_id']?.toString() ?? '');

      final address    = data['address'] as Map<String, dynamic>? ?? {};
      final nomeRetorno = (
        address['suburb']        ??
        address['neighbourhood'] ??
        address['village']       ??
        address['hamlet']        ?? ''
      ).toString();

      if (osmId != null && _nomesCompativeis(nome, nomeRetorno)) {
        return {'osm_type': tipo, 'osm_id': osmId};
      }
    }
  } on TimeoutException {
    rethrow;
  } catch (_) {}

  // ── 2. Forward search por nome dentro de viewbox de 5km ──
  try {
    final uri = Uri.parse('https://nominatim.openstreetmap.org/search').replace(
      queryParameters: {
        'q':             '$nome, $municipio, Brasil',
        'format':        'json',
        'limit':         '5',
        'countrycodes':  'br',
        'addressdetails':'1',
        'viewbox':       '${lon - _viewboxDelta},${lat + _viewboxDelta},'
                         '${lon + _viewboxDelta},${lat - _viewboxDelta}',
        'bounded':       '1',
      },
    );
    final resp = await http.get(uri, headers: _headers).timeout(_timeoutReq);
    await Future.delayed(_pausaReq);

    if (resp.statusCode != 200) return null;

    const tiposValidos = {'suburb', 'neighbourhood', 'village', 'hamlet', 'quarter'};
    final results = jsonDecode(resp.body) as List<dynamic>;

    for (final r in results) {
      final result = r as Map<String, dynamic>;
      final type   = (result['type'] as String? ?? '').toLowerCase();
      if (!tiposValidos.contains(type)) continue;

      final tipo  = _normalizarTipo(result['osm_type'] as String? ?? '');
      final osmId = int.tryParse(result['osm_id']?.toString() ?? '');
      if (osmId == null) continue;

      return {'osm_type': tipo, 'osm_id': osmId};
    }
  } on TimeoutException {
    rethrow;
  } catch (_) {}

  return null;
}

// =============================================================
// Worker
// =============================================================

Future<void> _worker({
  required int id,
  required List<Map<String, dynamic>> bairros,
  required SharedState state,
  required String supabaseUrl,
  required String supabaseKey,
}) async {
  final client = SupabaseClient(supabaseUrl, supabaseKey);
  final agora  = () => DateTime.now().toIso8601String();

  while (true) {
    final idx = state.pegarProximo();
    if (idx == null) break;

    final b          = bairros[idx];
    final bairroId   = b['id'] as int;
    final nome       = b['nome'] as String;
    final tentativas = b['enriquecimento_tentativas'] as int;
    final lat        = (b['centroid_lat'] as num).toDouble();
    final lon        = (b['centroid_lon'] as num).toDouble();
    final municipio  = (b['municipios_ibge'] as Map)['nome'] as String;
    final ts         = DateTime.now().toIso8601String().substring(11, 19);
    final tag        = '$ts [W$id ${idx + 1}/${state.total}]';

    try {
      final resultado = await _buscarNominatim(nome, municipio, lat, lon);

      if (resultado == null) {
        final novas      = tentativas + 1;
        final novoStatus = novas >= _maxTentativas ? 'nao_encontrado' : null;

        await client.from('bairros').update({
          'enriquecimento_tentativas':       novas,
          'enriquecimento_ultima_tentativa': agora(),
          if (novoStatus != null) 'enriquecimento_status': novoStatus,
        }).eq('id', bairroId);

        print('$tag $nome ... não encontrado (tentativa $novas)');
        state.naoEncontrados++;
      } else {
        final osmId  = resultado['osm_id'] as int;
        final osmTipo = resultado['osm_type'] as String;
        final novoStatus = osmTipo == 'node' ? 'completo' : 'osm_ok';

        await client.from('bairros').update({
          'osm_element_id':                  osmId,
          'osm_element_type':                osmTipo,
          'enriquecimento_status':           novoStatus,
          'enriquecimento_tentativas':       tentativas + 1,
          'enriquecimento_ultima_tentativa': agora(),
        }).eq('id', bairroId);

        print('$tag $nome ... $osmTipo/$osmId [$novoStatus]');
        if (osmTipo == 'node') state.nodes++; else state.encontrados++;
      }
    } on TimeoutException {
      final novas = tentativas + 1;
      print('$tag $nome ... TIMEOUT (tentativa $novas)');
      await client.from('bairros').update({
        'enriquecimento_tentativas':       novas,
        'enriquecimento_ultima_tentativa': agora(),
        if (novas >= _maxTentativas) 'enriquecimento_status': 'nao_encontrado',
      }).eq('id', bairroId);
      state.timeouts++;
    } catch (e) {
      print('$tag $nome ... ERRO: $e');
      state.falhas++;
    }

    state.processados++;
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
  print('Enriquecimento osm_element_id via Nominatim (Etapa 2 ADR-004)');
  if (uf != null) print('UF: $uf');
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

  print('\nBuscando bairros pendentes...');
  final bairros = await _buscarBairrosPendentes(client, estadoIdIbge);
  client.dispose();

  print('${bairros.length} bairros para enriquecer.\n');

  if (bairros.isEmpty) {
    print('Nada a fazer. Saindo.');
    exit(0);
  }

  // Estimativa de tempo com 1 worker + 2 calls Nominatim por bairro (pior caso)
  final etaMin = (bairros.length * _pausaReq.inMilliseconds * 2 / 1000 / 60).ceil();
  print('Estimativa (pior caso): ~$etaMin min\n');

  final state = SharedState(bairros.length);

  await Future.wait(List.generate(
    _numWorkers,
    (i) => _worker(
      id: i + 1,
      bairros: bairros,
      state: state,
      supabaseUrl: supabaseUrl,
      supabaseKey: supabaseKey,
    ),
  ));

  final elapsed = DateTime.now().difference(state.inicio);
  print('\n${'=' * 60}');
  print('Concluído em ${elapsed.inMinutes} min ${elapsed.inSeconds % 60}s');
  print('  Encontrados (way/relation): ${state.encontrados}');
  print('  Apenas ponto (node):        ${state.nodes}');
  print('  Não encontrados:            ${state.naoEncontrados}');
  print('  Timeouts:                   ${state.timeouts}');
  print('  Falhas:                     ${state.falhas}');
  print('=' * 60);
}
