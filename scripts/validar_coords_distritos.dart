import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:supabase/supabase.dart';
import 'package:dotenv/dotenv.dart';

void main() async {
  final env = DotEnv()..load(['frontend/.env']);

  final db = SupabaseClient(
    env['SUPABASE_URL'] ?? '',
    env['SUPABASE_SERVICE_ROLE_KEY'] ?? '',
  );

  int ok = 0;
  int divergente = 0;
  int erro = 0;
  int pagina = 0;
  const tamanhoPagina = 100;

  final csv = StringBuffer();
  csv.writeln('id,id_ibge,distrito,municipio_banco,estado_banco,lat,lon,municipio_nominatim,estado_nominatim,status');

  while (true) {
    final from = pagina * tamanhoPagina;
    final to   = from + tamanhoPagina - 1;

    final rows = await db
        .from('distritos_ibge')
        .select('''
          id, id_ibge, nome, centroid_lat, centroid_lon,
          municipios_ibge!inner(
            nome,
            estados_ibge!inner(sigla, nome)
          )
        ''')
        .not('centroid_lat', 'is', null)
        .filter('municipios_ibge.id_ibge', 'eq', 3550308)
        .order('id')
        .range(from, to);

    if (rows.isEmpty) break;

    print('Validando página $pagina (${rows.length} distritos)...');

    for (final row in rows) {
      final lat       = (row['centroid_lat'] as num).toDouble();
      final lon       = (row['centroid_lon'] as num).toDouble();
      final municipio = (row['municipios_ibge'] as Map)['nome'] as String;
      final estado    = ((row['municipios_ibge'] as Map)['estados_ibge'] as Map)['nome'] as String;
      final sigla     = ((row['municipios_ibge'] as Map)['estados_ibge'] as Map)['sigla'] as String;
      final agora     = DateTime.now().toUtc().toIso8601String();

      try {
        final response = await http.get(
          Uri.parse(
            'https://nominatim.openstreetmap.org/reverse'
            '?lat=$lat&lon=$lon&format=json&addressdetails=1',
          ),
          headers: {'User-Agent': 'TorcidaRank/1.0 contact@torcidrank.com'},
        );

        if (response.statusCode != 200) {
          erro++;
          print('  [ERRO HTTP] ${row['nome']} → status ${response.statusCode}');
          continue;
        }

        final data    = jsonDecode(response.body) as Map<String, dynamic>;
        final address = data['address'] as Map<String, dynamic>? ?? {};

        final cidadeNominatim = (
          address['city'] ??
          address['town'] ??
          address['village'] ??
          address['county'] ??
          address['municipality'] ?? ''
        ).toString();

        final estadoNominatim = (address['state'] ?? '').toString();

        final municipioOk = cidadeNominatim.toLowerCase().contains(municipio.toLowerCase()) ||
            municipio.toLowerCase().contains(cidadeNominatim.toLowerCase());

        final estadoOk = estadoNominatim.toLowerCase().contains(estado.toLowerCase()) ||
            estado.toLowerCase().contains(estadoNominatim.toLowerCase());

        if (municipioOk && estadoOk) {
          ok++;
          print('  [OK] ${row['nome']} ($municipio/$sigla)');

          await db.from('distritos_ibge').update({
            'fonte_coords':          'nominatim_validado',
            'precisa_revisao':       false,
            'coords_atualizadas_em': agora,
          }).eq('id', row['id']);

          csv.writeln('${row['id']},${row['id_ibge']},${row['nome']},$municipio,$sigla,$lat,$lon,$cidadeNominatim,$estadoNominatim,OK');

        } else {
          divergente++;
          print('  [DIVERGENTE] ${row['nome']} ($municipio/$sigla) → Nominatim: $cidadeNominatim/$estadoNominatim');

          await db.from('distritos_ibge').update({
            'fonte_coords':          'desconhecida_divergente',
            'precisa_revisao':       true,
            'coords_atualizadas_em': agora,
          }).eq('id', row['id']);

          csv.writeln('${row['id']},${row['id_ibge']},${row['nome']},$municipio,$sigla,$lat,$lon,$cidadeNominatim,$estadoNominatim,DIVERGENTE');

          // Tenta buscar coords corretas pelo nome do distrito
          final coordsCorretas = await _buscarCoordsCorretas(
            row['nome'] as String,
            municipio,
            estado,
          );

          if (coordsCorretas != null) {
            await db.from('distritos_ibge').update({
              'centroid_lat':          coordsCorretas['lat'],
              'centroid_lon':          coordsCorretas['lon'],
              'fonte_coords':          'nominatim_corrigido',
              'precisa_revisao':       false,
              'coords_atualizadas_em': agora,
            }).eq('id', row['id']);
            print('    → Corrigido: lat=${coordsCorretas['lat']} lon=${coordsCorretas['lon']}');
          }
        }

      } on Exception catch (e) {
        erro++;
        print('  [ERRO] ${row['nome']}: $e');
        csv.writeln('${row['id']},${row['id_ibge']},${row['nome']},$municipio,$sigla,$lat,$lon,,,ERRO');
      }

      // Respeita limite 1 req/segundo do Nominatim (1.5s para margem)
      await Future.delayed(const Duration(milliseconds: 1500));
    }

    pagina++;
  }

  final f = File('scripts/validacao_resultado.csv');
  await f.writeAsString(csv.toString());

  print('\n=== RESUMO ===');
  print('  OK:         $ok');
  print('  Divergente: $divergente');
  print('  Erro:       $erro');
  print('  CSV salvo:  scripts/validacao_resultado.csv');

  db.dispose();
}

Future<Map<String, double>?> _buscarCoordsCorretas(
  String distrito,
  String municipio,
  String estado,
) async {
  final queries = [
    '$distrito, $municipio, $estado, Brasil',
    '$distrito, $estado, Brasil',
    '$municipio, $estado, Brasil',
  ];

  for (final query in queries) {
    try {
      await Future.delayed(const Duration(seconds: 1));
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
        final address = result['address'] as Map<String, dynamic>? ?? {};
        final estadoNominatim = (address['state'] ?? '').toString().toLowerCase();
        final nomeEstadoLower = estado.toLowerCase();

        final estadoOk = estadoNominatim.contains(nomeEstadoLower) ||
            nomeEstadoLower.contains(estadoNominatim);

        if (!estadoOk && estadoNominatim.isNotEmpty) continue;

        final lat = double.tryParse(result['lat'] as String? ?? '');
        final lon = double.tryParse(result['lon'] as String? ?? '');
        if (lat == null || lon == null) continue;

        return {'lat': lat, 'lon': lon};
      }
    } on Exception catch (e) {
      print('    Erro busca correção: $e');
    }
  }
  return null;
}
