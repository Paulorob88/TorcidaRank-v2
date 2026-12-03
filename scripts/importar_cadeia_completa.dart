import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;

const ibgeBase = 'https://servicodados.ibge.gov.br/api/v1/localidades';

void main() async {
  final buffer = StringBuffer();
  buffer.writeln('-- Cadeia completa IBGE: Regiões → Estados → Municípios → Distritos');
  buffer.writeln('-- Gerado em ${DateTime.now()}');
  buffer.writeln();

  // 1. REGIÕES
  print('1. Buscando regiões...');
  final regioesResp = await http.get(Uri.parse('$ibgeBase/regioes'));
  final regioes = jsonDecode(regioesResp.body) as List<dynamic>;
  print('   ${regioes.length} regiões');

  // 2. ESTADOS
  print('2. Buscando estados...');
  final estadosResp = await http.get(Uri.parse('$ibgeBase/estados'));
  final estados = jsonDecode(estadosResp.body) as List<dynamic>;
  print('   ${estados.length} estados');

  // 3. MUNICÍPIOS
  print('3. Buscando municípios...');
  final municipiosResp = await http.get(Uri.parse('$ibgeBase/municipios'));
  final municipios = jsonDecode(municipiosResp.body) as List<dynamic>;
  print('   ${municipios.length} municípios');

  // 4. DISTRITOS
  print('4. Buscando distritos...');
  final distritosResp = await http.get(Uri.parse('$ibgeBase/distritos'));
  final distritos = jsonDecode(distritosResp.body) as List<dynamic>;
  print('   ${distritos.length} distritos');

  // 5. SUBDISTRITOS
  print('5. Buscando subdistritos...');
  final subdistritosResp = await http.get(Uri.parse('$ibgeBase/subdistritos'));
  final subdistritos = jsonDecode(subdistritosResp.body) as List<dynamic>;
  print('   ${subdistritos.length} subdistritos');

  // Salva tudo em JSON para referência
  final resultado = {
    'regioes':     regioes,
    'estados':     estados,
    'municipios':  municipios,
    'distritos':   distritos,
    'subdistritos': subdistritos,
  };
  await File('../scripts/cadeia_completa.json')
      .writeAsString(jsonEncode(resultado));
  print('\nJSON completo salvo: scripts/cadeia_completa.json');

  // Gera SQL INSERT para cada nível
  // REGIÕES
  buffer.writeln('-- REGIÕES');
  buffer.writeln('INSERT INTO regioes_ibge (id_ibge, nome, sigla) VALUES');
  buffer.write(regioes.map((r) =>
    "  (${r['id']}, '${(r['nome'] as String).replaceAll("'","''")}', '${r['sigla']}')"
  ).join(',\n'));
  buffer.writeln('\nON CONFLICT (id_ibge) DO NOTHING;\n');

  // ESTADOS
  buffer.writeln('-- ESTADOS');
  buffer.writeln('INSERT INTO estados_ibge (id_ibge, nome, sigla, regiao_id_ibge) VALUES');
  buffer.write(estados.map((e) =>
    "  (${e['id']}, '${(e['nome'] as String).replaceAll("'","''")}', '${e['sigla']}', ${e['regiao']['id']})"
  ).join(',\n'));
  buffer.writeln('\nON CONFLICT (id_ibge) DO NOTHING;\n');

  // MUNICÍPIOS — estado extraído dos 2 primeiros dígitos do código IBGE
  buffer.writeln('-- MUNICÍPIOS');
  buffer.writeln('INSERT INTO municipios_ibge (id_ibge, nome, estado_id_ibge) VALUES');
  buffer.write(municipios.map((m) {
    final nome = (m['nome'] as String).replaceAll("'", "''");
    // Prefixo de 2 dígitos = código do estado (ex: 35 = SP, 33 = RJ)
    final estadoId = int.parse(m['id'].toString().substring(0, 2));
    return "  (${m['id']}, '$nome', $estadoId)";
  }).join(',\n'));
  buffer.writeln('\nON CONFLICT (id_ibge) DO NOTHING;\n');

  // DISTRITOS
  buffer.writeln('-- DISTRITOS');
  buffer.writeln('INSERT INTO distritos_ibge (id_ibge, nome, municipio_id_ibge) VALUES');
  buffer.write(distritos.map((d) =>
    "  (${d['id']}, '${(d['nome'] as String).replaceAll("'","''")}', ${d['municipio']['id']})"
  ).join(',\n'));
  buffer.writeln('\nON CONFLICT (id_ibge) DO NOTHING;\n');

  // SUBDISTRITOS
  if (subdistritos.isNotEmpty) {
    buffer.writeln('-- SUBDISTRITOS');
    buffer.writeln('INSERT INTO subdistritos_ibge (id_ibge, nome, distrito_id_ibge) VALUES');
    buffer.write(subdistritos.map((s) =>
      "  (${s['id']}, '${(s['nome'] as String).replaceAll("'","''")}', ${s['distrito']['id']})"
    ).join(',\n'));
    buffer.writeln('\nON CONFLICT (id_ibge) DO NOTHING;\n');
  }

  await File('../scripts/cadeia_completa.sql')
      .writeAsString(buffer.toString());
  print('SQL completo salvo: scripts/cadeia_completa.sql');

  print('\nResumo:');
  print('  Regiões:      ${regioes.length}');
  print('  Estados:      ${estados.length}');
  print('  Municípios:   ${municipios.length}');
  print('  Distritos:    ${distritos.length}');
  print('  Subdistritos: ${subdistritos.length}');
}
