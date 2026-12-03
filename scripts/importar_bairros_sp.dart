import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;

// Prefixos que indicam que o elemento NÃO é um bairro
const _prefixosEspurios = [
  'Rua ', 'Avenida ', 'Av. ', 'Av ',
  'Rodovia ', 'Estrada ', 'Viaduto ', 'Via ',
  'Ramal ', 'Travessa ', 'Alameda ',
  'Córrego ', 'Corrego ', 'Rio ', 'Ribeirão ', 'Ribeirao ',
  'Riacho ', 'Autódromo ', 'Autodromo ',
  'Distrito ', 'Conjunto Habitacional ',
];

String _capitalizar(String s) {
  const minusculas = {'de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'em', 'no', 'na'};
  return s
      .trim()
      .split(' ')
      .asMap()
      .entries
      .map((e) {
        final palavra = e.value.toLowerCase();
        if (e.key == 0 || !minusculas.contains(palavra)) {
          return palavra[0].toUpperCase() + palavra.substring(1);
        }
        return palavra;
      })
      .join(' ');
}

bool _ehEspurio(String nome) {
  for (final prefixo in _prefixosEspurios) {
    if (nome.startsWith(prefixo)) return true;
  }
  return false;
}

void main(List<String> args) async {
  final nomeCidade = args.isNotEmpty ? args[0] : 'São Paulo';
  final cidadeId   = args.length > 1 ? int.parse(args[1]) : 3;

  print('Importando bairros de: $nomeCidade (cidade_id=$cidadeId)');

  final bairros = <String, Map<String, dynamic>>{};
  var descartados = 0;

  // Query 1 — nodes e ways
  print('Query 1 — nodes e ways...');
  final query1 = '''
[out:json][timeout:120];
area["name"="$nomeCidade"]["admin_level"="8"]->.cidade;
(
  node["place"="suburb"](area.cidade);
  node["place"="neighbourhood"](area.cidade);
  way["place"="suburb"](area.cidade);
  way["place"="neighbourhood"](area.cidade);
);
out center tags;
''';

  descartados += await _executarQuery(query1, bairros);
  print('Após query 1: ${bairros.length} bairros (válidos)');

  // Query 2 — relations administrativas
  print('Query 2 — relations...');
  final query2 = '''
[out:json][timeout:180];
area["name"="$nomeCidade"]["admin_level"="8"]->.cidade;
(
  relation["type"="boundary"]["boundary"="administrative"]["admin_level"="9"](area.cidade);
  relation["type"="boundary"]["boundary"="administrative"]["admin_level"="10"](area.cidade);
  relation["type"="boundary"]["boundary"="administrative"]["admin_level"="11"](area.cidade);
);
(._;>;);
out center tags;
''';

  descartados += await _executarQuery(query2, bairros);
  print('Após query 2: ${bairros.length} bairros (válidos)');
  print('Total descartados (espúrios/sem coords): $descartados');

  final lista = bairros.values.toList()
    ..sort((a, b) => (a['nome'] as String).compareTo(b['nome'] as String));

  print('\nPrimeiros 20:');
  for (final b in lista.take(20)) {
    print('  ${b['nome']}: lat=${b['lat']} lon=${b['lon']}');
  }

  // Nome do arquivo baseado na cidade
  final nomeArquivo = nomeCidade
      .toLowerCase()
      .replaceAll(' ', '_')
      .replaceAll(RegExp(r'[^a-z_]'), '');
  final sqlPath = '../scripts/bairros_$nomeArquivo.sql';

  final buffer = StringBuffer();
  buffer.writeln('-- Bairros de $nomeCidade via OpenStreetMap (${lista.length} registros)');
  buffer.writeln('-- Gerado em: ${DateTime.now().toIso8601String()}');
  buffer.writeln('INSERT INTO bairros (nome, cidade_id, centroid_lat, centroid_lon) VALUES');
  final linhas = lista.map((b) {
    final nome = (b['nome'] as String).replaceAll("'", "''");
    return "  ('$nome', $cidadeId, ${b['lat']}, ${b['lon']})";
  }).toList();
  buffer.write(linhas.join(',\n'));
  buffer.writeln('\nON CONFLICT (nome, cidade_id) DO NOTHING;');

  final sqlFile = File(sqlPath);
  await sqlFile.writeAsString(buffer.toString());
  print('\nSQL salvo em $sqlPath com ${lista.length} bairros');
}

Future<int> _executarQuery(
  String query,
  Map<String, Map<String, dynamic>> bairros,
) async {
  final endpoints = [
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass-api.de/api/interpreter',
  ];
  final headers = {
    'User-Agent': 'TorcidaRank/1.0 (contact@torcidrank.com)',
    'Accept': 'application/json',
  };

  http.Response? response;
  for (final ep in endpoints) {
    final uri = Uri.parse(ep).replace(queryParameters: {'data': query});
    try {
      response = await http.get(uri, headers: headers);
      if (response.statusCode == 200) break;
      print('  $ep -> HTTP ${response.statusCode}');
    } catch (e) {
      print('  $ep -> erro: $e');
    }
  }

  if (response == null || response.statusCode != 200) {
    print('Todos os endpoints falharam.');
    return 0;
  }

  final data = jsonDecode(response.body) as Map<String, dynamic>;
  final elements = data['elements'] as List<dynamic>;

  var descartados = 0;
  for (final el in elements) {
    final tags = el['tags'] as Map<String, dynamic>? ?? {};
    final nomeRaw = tags['name'] as String?;
    if (nomeRaw == null) continue;

    final nome = _capitalizar(nomeRaw);

    if (_ehEspurio(nome)) {
      descartados++;
      continue;
    }

    final center = el['center'] as Map<String, dynamic>?;
    final lat = (center?['lat'] ?? el['lat']) as num?;
    final lon = (center?['lon'] ?? el['lon']) as num?;

    if (lat == null || lon == null) {
      descartados++;
      continue;
    }

    if (!bairros.containsKey(nome)) {
      bairros[nome] = {'nome': nome, 'lat': lat, 'lon': lon};
    }
  }
  return descartados;
}
