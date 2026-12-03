import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:supabase/supabase.dart';
import 'package:dotenv/dotenv.dart';

void main() async {
  final env = DotEnv()..load(['frontend/.env']);

  final supabaseUrl = env['SUPABASE_URL'] ?? '';
  final supabaseKey = env['SUPABASE_SERVICE_ROLE_KEY'] ?? '';

  final db = SupabaseClient(supabaseUrl, supabaseKey);

  int atualizados = 0;
  int naoEncontrados = 0;
  int pagina = 0;
  const tamanhoPagina = 100;

  while (true) {
    final from = pagina * tamanhoPagina;
    final to = from + tamanhoPagina - 1;

    print('Buscando distritos sem coords (página $pagina)...');

    final distritos = await db
        .from('distritos_ibge')
        .select('''
          id, nome,
          municipios_ibge!inner(
            nome,
            estados_ibge!inner(sigla, nome)
          )
        ''')
        .isFilter('centroid_lat', null)
        .filter('municipios_ibge.id_ibge', 'eq', 3550308)
        .range(from, to);

    if (distritos.isEmpty) {
      print('Concluído!');
      break;
    }

    print('Processando ${distritos.length} distritos...');

    for (final distrito in distritos) {
      final nomeDistrito  = distrito['nome'] as String;
      final municipio     = distrito['municipios_ibge'] as Map<String, dynamic>;
      final nomeMunicipio = municipio['nome'] as String;
      final estado        = municipio['estados_ibge'] as Map<String, dynamic>;
      final siglaEstado   = estado['sigla'] as String;
      final nomeEstado    = estado['nome']  as String;

      final coords = await _buscarNominatim(
        nomeDistrito,
        nomeMunicipio,
        nomeEstado,
        siglaEstado,
      );

      if (coords != null) {
        await db.from('distritos_ibge').update({
          'centroid_lat': coords['lat'],
          'centroid_lon': coords['lon'],
        }).eq('id', distrito['id']);
        atualizados++;
        print('[$atualizados] $nomeDistrito → lat=${coords['lat']} lon=${coords['lon']}');
      } else {
        naoEncontrados++;
        print('[?] $nomeDistrito ($nomeMunicipio/$nomeEstado) → não encontrado');
      }

      // Respeita rate limit do Nominatim (1 req/segundo)
      await Future.delayed(const Duration(seconds: 1));
    }

    pagina++;
  }

  print('\nResumo:');
  print('  Atualizados:     $atualizados');
  print('  Não encontrados: $naoEncontrados');

  db.dispose();
}

Future<Map<String, double>?> _buscarNominatim(
  String distrito,
  String municipio,
  String nomeEstado,
  String siglaEstado,
) async {
  final queries = [
    '$distrito, $municipio, $nomeEstado, Brasil',
    '$distrito, $nomeEstado, Brasil',
    '$municipio, $nomeEstado, Brasil',
  ];

  for (final query in queries) {
    try {
      final q = Uri.encodeComponent(query);
      final response = await http.get(
        Uri.parse(
          'https://nominatim.openstreetmap.org/search'
          '?q=$q&format=json&limit=3&countrycodes=br&addressdetails=1',
        ),
        headers: {'User-Agent': 'TorcidaRank/1.0 contact@torcidrank.com'},
      );

      if (response.statusCode != 200) continue;
      final results = jsonDecode(response.body) as List<dynamic>;
      if (results.isEmpty) continue;

      for (final result in results) {
        final address = result['address'] as Map<String, dynamic>?;
        if (address == null) continue;

        final stateNominatim = (
          address['state'] ??
          address['region'] ??
          address['county'] ?? ''
        ).toString().toLowerCase();

        final nomeEstadoLower = nomeEstado.toLowerCase();

        final estadoValido = stateNominatim.contains(nomeEstadoLower) ||
            nomeEstadoLower.contains(stateNominatim);

        if (!estadoValido && stateNominatim.isNotEmpty) {
          print('  ⚠ Ignorado: "$stateNominatim" != "$nomeEstado"');
          continue;
        }

        final lat = double.tryParse(result['lat'] as String? ?? '');
        final lon = double.tryParse(result['lon'] as String? ?? '');
        if (lat == null || lon == null) continue;

        return {'lat': lat, 'lon': lon};
      }
    } on Exception catch (e) {
      print('Erro Nominatim: $e');
    }
    await Future.delayed(const Duration(milliseconds: 500));
  }
  return null;
}
