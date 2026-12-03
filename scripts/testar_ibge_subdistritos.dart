import 'dart:convert';
import 'package:http/http.dart' as http;

void main() async {
  // Testa se a API IBGE retorna Vila Carbone como subdistrito
  // e qual distrito ela pertence

  const municipioSP = '3550308';

  print('Buscando subdistritos de São Paulo capital...');
  final response = await http.get(
    Uri.parse(
      'https://servicodados.ibge.gov.br/api/v1/localidades/municipios/$municipioSP/subdistritos',
    ),
  );

  print('Status: ${response.statusCode}');

  if (response.statusCode != 200) {
    print('Erro: ${response.body}');
    return;
  }

  final data = jsonDecode(response.body);

  if (data is List && data.isEmpty) {
    print('Nenhum subdistrito encontrado para São Paulo capital');
    return;
  }

  final subdistritos = data as List<dynamic>;
  print('Total subdistritos: ${subdistritos.length}');

  // Procura Vila Carbone
  for (final s in subdistritos) {
    final nome = s['nome'] as String;
    if (nome.toLowerCase().contains('carbone')) {
      print('\nEncontrado: $nome');
      print('Distrito: ${s['distrito']['nome']}');
      print('Município: ${s['distrito']['municipio']['nome']}');
      print('Dados completos: ${jsonEncode(s)}');
    }
  }

  // Mostra primeiros 10
  print('\nPrimeiros 10 subdistritos:');
  for (final s in subdistritos.take(10)) {
    print('  ${s['nome']} → ${s['distrito']['nome']}');
  }
}
