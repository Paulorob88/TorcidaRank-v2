import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;

const ibgeBase = 'https://servicodados.ibge.gov.br/api/v1/localidades';
const municipioSP = '3550308';

void main() async {
  // 1. Busca distritos de São Paulo
  print('Buscando distritos de São Paulo...');
  final distritosResp = await http.get(
    Uri.parse('$ibgeBase/municipios/$municipioSP/distritos'),
  );
  final distritos = jsonDecode(distritosResp.body) as List<dynamic>;
  print('Distritos encontrados: ${distritos.length}');
  if (distritos.isNotEmpty) {
    print('  Exemplo: ${jsonEncode(distritos.first)}');
  }

  // 2. Busca subdistritos de SP via estado
  print('\nBuscando subdistritos de São Paulo...');
  final subdistritosResp = await http.get(
    Uri.parse('$ibgeBase/estados/SP/subdistritos'),
  );
  final todosSubdistritos = jsonDecode(subdistritosResp.body) as List<dynamic>;
  print('Total subdistritos no estado SP: ${todosSubdistritos.length}');

  // Debug: mostra estrutura do primeiro elemento
  if (todosSubdistritos.isNotEmpty) {
    print('  Estrutura do primeiro: ${jsonEncode(todosSubdistritos.first)}');
  }

  // Filtra apenas São Paulo capital — tenta múltiplos caminhos de acesso ao id
  final subdistritosSP = todosSubdistritos.where((s) {
    final el = s as Map<String, dynamic>;
    // Caminho 1: distrito.municipio.id
    final distrito = el['distrito'] as Map<String, dynamic>?;
    final municipio = distrito?['municipio'] as Map<String, dynamic>?;
    final idNum = municipio?['id'];
    if (idNum?.toString() == municipioSP) return true;
    // Caminho 2: municipio.id diretamente
    final municipioDireto = el['municipio'] as Map<String, dynamic>?;
    return municipioDireto?['id']?.toString() == municipioSP;
  }).toList();
  print('Subdistritos de SP capital: ${subdistritosSP.length}');

  // 3. Gera SQL para distritos
  print('\nGerando SQL...');
  final bufferDistritos = StringBuffer();
  bufferDistritos.writeln('-- Distritos de São Paulo capital (IBGE)');
  bufferDistritos.writeln('INSERT INTO distritos (nome, cidade_id) VALUES');
  final linhasDistritos = distritos.map((d) {
    final nome = (d['nome'] as String).replaceAll("'", "''");
    return "  ('$nome', 3)";
  }).toList();
  bufferDistritos.write(linhasDistritos.join(',\n'));
  bufferDistritos.writeln('\nON CONFLICT (nome, cidade_id) DO NOTHING;');

  final sqlDistritos = File('../scripts/distritos_sp.sql');
  await sqlDistritos.writeAsString(bufferDistritos.toString());
  print('SQL distritos salvo: scripts/distritos_sp.sql (${distritos.length} registros)');

  // 4. Gera SQL para subdistritos (tabela bairros) — só se houver dados
  if (subdistritosSP.isNotEmpty) {
    final bufferSub = StringBuffer();
    bufferSub.writeln('-- Subdistritos de São Paulo capital (IBGE)');
    bufferSub.writeln('-- Inseridos na tabela bairros com nome do distrito pai para fallback');
    bufferSub.writeln('INSERT INTO bairros (nome, cidade_id) VALUES');
    final linhasSub = subdistritosSP.map((s) {
      final nome = (s['nome'] as String).replaceAll("'", "''");
      return "  ('$nome', 3)";
    }).toList();
    bufferSub.write(linhasSub.join(',\n'));
    bufferSub.writeln('\nON CONFLICT (nome, cidade_id) DO NOTHING;');

    final sqlSub = File('../scripts/subdistritos_sp.sql');
    await sqlSub.writeAsString(bufferSub.toString());
    print('SQL subdistritos salvo: scripts/subdistritos_sp.sql (${subdistritosSP.length} registros)');
  } else {
    print('Subdistritos: nenhum encontrado para SP capital — endpoint pode não cobrir este município.');
  }

  // 5. Salva JSON completo para referência
  final resultado = {
    'distritos': distritos,
    'subdistritos': subdistritosSP,
  };
  final jsonFile = File('../scripts/hierarquia_sp.json');
  await jsonFile.writeAsString(jsonEncode(resultado));
  print('JSON completo salvo: scripts/hierarquia_sp.json');

  // 6. Mostra primeiros 10 distritos
  print('\nPrimeiros 10 distritos:');
  for (final d in distritos.take(10)) {
    print('  id=${d['id']}  nome=${d['nome']}');
  }
}
