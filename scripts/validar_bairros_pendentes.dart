import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:supabase/supabase.dart';
import 'package:dotenv/dotenv.dart';

// RateLimiter global
DateTime _ultimaReq = DateTime.fromMillisecondsSinceEpoch(0);

Future<http.Response?> _get(String url, {Map<String, String>? headers}) async {
  final diff = DateTime.now().difference(_ultimaReq).inMilliseconds;
  if (diff < 1500) await Future.delayed(Duration(milliseconds: 1500 - diff));
  _ultimaReq = DateTime.now();
  try {
    return await http.get(Uri.parse(url), headers: headers);
  } on Exception catch (e) {
    print('[ERRO req] $e');
    return null;
  }
}

void main() async {
  final env = DotEnv()..load(['frontend/.env']);
  final db = SupabaseClient(
    env['SUPABASE_URL'] ?? '',
    env['SUPABASE_SERVICE_ROLE_KEY'] ?? '',
  );
  final googleKey = env['GOOGLE_MAPS_KEY'] ?? '';

  print('=== Validação de bairros pendentes ===');
  print('Início: ${DateTime.now()}');

  // Busca bairros que precisam de validação
  // Prioriza os que nunca foram tentados, depois os mais antigos
  final bairros = await db
      .from('bairros')
      .select('id, nome, municipio_id, centroid_lat, centroid_lon, municipios_ibge!inner(nome), validacao_tentativas')
      .eq('precisa_revisao', true)
      .or('validacao_ultima_tentativa.is.null,validacao_ultima_tentativa.lt.${DateTime.now().subtract(const Duration(hours: 24)).toUtc().toIso8601String()}')
      .order('validacao_ultima_tentativa', ascending: true, nullsFirst: true)
      .limit(100);

  print('Bairros pendentes: ${bairros.length}');

  int atualizados = 0;
  int naoEncontrados = 0;

  for (final bairro in bairros) {
    final nome   = bairro['nome'] as String;
    final cidade = (bairro['municipios_ibge'] as Map?)?['nome'] as String? ?? '';
    final agora  = DateTime.now().toUtc().toIso8601String();

    print('\nProcessando: $nome ($cidade)');

    // Atualiza tentativa
    await db.from('bairros').update({
      'validacao_ultima_tentativa': agora,
      'validacao_tentativas': ((bairro['validacao_tentativas'] as int?) ?? 0) + 1,
    }).eq('id', bairro['id']);

    // Tenta Google Geocoding
    Map<String, double>? coords;
    if (googleKey.isNotEmpty) {
      coords = await _buscarCoordsGoogle(nome, cidade, googleKey);
    }

    // Fallback: Nominatim
    if (coords == null) {
      coords = await _buscarCoordsNominatim(nome, cidade);
    }

    if (coords != null) {
      atualizados++;
      print('  → Encontrado: lat=${coords['lat']} lon=${coords['lon']}');

      await db.from('bairros').update({
        'centroid_lat':          coords['lat'],
        'centroid_lon':          coords['lon'],
        'precisa_revisao':       false,
        'fonte_coords':          googleKey.isNotEmpty ? 'google_geocoding' : 'nominatim',
        'coords_atualizadas_em': agora,
      }).eq('id', bairro['id']);

      // Atualiza usuarios que usavam coords herdadas deste bairro
      await db.from('usuarios').update({
        'usa_coords_herdadas': false,
        'coords_validadas':    true,
        'coords_nivel':        'bairro',
      }).eq('bairro_id', bairro['id'])
        .eq('usa_coords_herdadas', true);

      print('  → Usuários do bairro atualizados');
    } else {
      naoEncontrados++;
      print('  → Não encontrado após todas as tentativas');

      await db.from('bairros').update({
        'precisa_revisao':       true,
        'fonte_coords':          'nao_encontrado',
        'coords_atualizadas_em': agora,
      }).eq('id', bairro['id']);
    }
  }

  print('\n=== RESUMO ===');
  print('  Atualizados:     $atualizados');
  print('  Não encontrados: $naoEncontrados');
  print('  Fim: ${DateTime.now()}');

  db.dispose();
}

Future<Map<String, double>?> _buscarCoordsGoogle(
  String bairro,
  String cidade,
  String apiKey,
) async {
  try {
    final query = Uri.encodeComponent('$bairro, $cidade, Brasil');
    final url = 'https://maps.googleapis.com/maps/api/geocode/json'
        '?address=$query&key=$apiKey';

    final r = await _get(url);
    if (r == null || r.statusCode != 200) return null;

    final data = jsonDecode(r.body) as Map<String, dynamic>;
    if (data['status'] != 'OK') return null;

    final results = data['results'] as List<dynamic>;
    if (results.isEmpty) return null;

    final location = (results.first as Map)['geometry']['location'];
    return {
      'lat': (location['lat'] as num).toDouble(),
      'lon': (location['lng'] as num).toDouble(),
    };
  } on Exception catch (e) {
    print('  [ERRO Google] $e');
    return null;
  }
}

Future<Map<String, double>?> _buscarCoordsNominatim(
  String bairro,
  String cidade,
) async {
  try {
    final q = Uri.encodeComponent('$bairro, $cidade, Brasil');
    final url = 'https://nominatim.openstreetmap.org/search'
        '?q=$q&format=json&limit=1&countrycodes=br';

    final r = await _get(url, headers: {
      'User-Agent': 'TorcidaRank/1.0 contact@torcidrank.com',
    });
    if (r == null || r.statusCode != 200) return null;

    final results = jsonDecode(r.body) as List<dynamic>;
    if (results.isEmpty) return null;

    final first = results.first as Map<String, dynamic>;
    final lat = double.tryParse(first['lat'] as String? ?? '');
    final lon = double.tryParse(first['lon'] as String? ?? '');
    if (lat == null || lon == null) return null;

    return {'lat': lat, 'lon': lon};
  } on Exception catch (e) {
    print('  [ERRO Nominatim] $e');
    return null;
  }
}
