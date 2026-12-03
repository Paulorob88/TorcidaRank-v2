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

    print('Buscando distritos sem coords (página $pagina, range $from-$to)...');

    final distritos = await db
        .from('distritos_ibge')
        .select('''
          id, id_ibge, nome,
          municipios_ibge!inner(
            estado_id_ibge,
            estados_ibge!inner(sigla)
          )
        ''')
        .isFilter('centroid_lat', null)
        .range(from, to);

    if (distritos.isEmpty) {
      print('Nenhum distrito sem coords encontrado. Concluído!');
      break;
    }

    print('Processando ${distritos.length} distritos...');

    for (final distrito in distritos) {
      final nome      = distrito['nome'] as String;
      final municipio = distrito['municipios_ibge'] as Map<String, dynamic>;
      final estado    = municipio['estados_ibge'] as Map<String, dynamic>;
      final uf        = estado['sigla'] as String;

      final coords = await _buscarCoords(nome, uf, token);

      if (coords != null) {
        await db.from('distritos_ibge').update({
          'centroid_lat': coords['lat'],
          'centroid_lon': coords['lon'],
        }).eq('id', distrito['id']);
        atualizados++;
        print('[$atualizados] $nome ($uf) → lat=${coords['lat']} lon=${coords['lon']}');
      } else {
        naoEncontrados++;
        print('[?] $nome ($uf) → não encontrado');
      }

      // Respeita limite de 1 req/segundo do CEP Aberto
      await Future.delayed(const Duration(seconds: 1));
    }

    pagina++;
  }

  print('\nResumo final:');
  print('  Atualizados:     $atualizados');
  print('  Não encontrados: $naoEncontrados');

  db.dispose();
}

Future<Map<String, double>?> _buscarCoords(
  String nome,
  String uf,
  String token,
) async {
  try {
    final cidade = Uri.encodeComponent(nome);
    final response = await http.get(
      Uri.parse(
        'https://www.cepaberto.com/api/v3/address?estado=$uf&cidade=$cidade',
      ),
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
