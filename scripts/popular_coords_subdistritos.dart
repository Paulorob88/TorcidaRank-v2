import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:supabase/supabase.dart';
import 'package:dotenv/dotenv.dart';

void main() async {
  final env = DotEnv()..load(['frontend/.env']);

  final supabaseUrl = env['SUPABASE_URL'] ?? '';
  final supabaseKey = env['SUPABASE_SERVICE_ROLE_KEY'] ?? '';
  final token       = env['CEP_ABERTO_TOKEN'] ?? '';

  final db = SupabaseClient(supabaseUrl, supabaseKey);

  int atualizados = 0;
  int naoEncontrados = 0;
  int pagina = 0;
  const tamanhoPagina = 500;

  while (true) {
    final from = pagina * tamanhoPagina;
    final to = from + tamanhoPagina - 1;

    print('Buscando subdistritos sem coords (página $pagina, range $from-$to)...');

    final subdistritos = await db
        .from('subdistritos_ibge')
        .select('''
          id, id_ibge, nome,
          distritos_ibge!inner(
            nome,
            municipios_ibge!inner(
              nome,
              estados_ibge!inner(sigla)
            )
          )
        ''')
        .isFilter('centroid_lat', null)
        .range(from, to);

    if (subdistritos.isEmpty) {
      print('Concluído!');
      break;
    }

    print('Processando ${subdistritos.length} subdistritos...');

    for (final sub in subdistritos) {
      final nome         = sub['nome'] as String;
      final distrito     = sub['distritos_ibge'] as Map<String, dynamic>;
      final municipio    = distrito['municipios_ibge'] as Map<String, dynamic>;
      final estado       = municipio['estados_ibge'] as Map<String, dynamic>;
      final uf           = estado['sigla'] as String;
      final nomeMunicipio = municipio['nome'] as String;

      // Tentativa 1 — pelo nome do subdistrito; Tentativa 2 — pelo município pai
      final coords = await _buscarCoords(nome, nomeMunicipio, uf, token);

      if (coords != null) {
        await db.from('subdistritos_ibge').update({
          'centroid_lat': coords['lat'],
          'centroid_lon': coords['lon'],
        }).eq('id', sub['id']);
        atualizados++;
        print('[$atualizados] $nome ($uf) → lat=${coords['lat']} lon=${coords['lon']}');
      } else {
        naoEncontrados++;
        print('[?] $nome ($uf) → não encontrado');
      }

      await Future.delayed(const Duration(seconds: 1));
    }

    pagina++;
  }

  print('\nResumo:');
  print('  Atualizados:     $atualizados');
  print('  Não encontrados: $naoEncontrados');

  db.dispose();
}

Future<Map<String, double>?> _buscarCoords(
  String nome,
  String municipio,
  String uf,
  String token,
) async {
  var coords = await _cepAberto(nome, uf, token);
  if (coords != null) return coords;

  await Future.delayed(const Duration(milliseconds: 500));
  coords = await _cepAberto(municipio, uf, token);
  return coords;
}

Future<Map<String, double>?> _cepAberto(
  String cidade,
  String uf,
  String token,
) async {
  try {
    final c = Uri.encodeComponent(cidade);
    final response = await http.get(
      Uri.parse('https://www.cepaberto.com/api/v3/address?estado=$uf&cidade=$c'),
      headers: {'Authorization': 'Token token=$token'},
    );
    if (response.statusCode != 200) return null;
    final data = jsonDecode(response.body);
    if (data is! Map || data.isEmpty) return null;
    final lat = double.tryParse(data['latitude']?.toString() ?? '');
    final lon = double.tryParse(data['longitude']?.toString() ?? '');
    if (lat == null || lon == null) return null;
    return {'lat': lat, 'lon': lon};
  } on Exception catch (e) {
    print('Erro: $e');
    return null;
  }
}
