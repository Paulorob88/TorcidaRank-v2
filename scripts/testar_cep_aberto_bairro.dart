import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:dotenv/dotenv.dart';

void main() async {
  final env = DotEnv()..load(['frontend/.env']);
  final token = env['CEP_ABERTO_TOKEN'] ?? '';

  // Testa busca por estado + cidade + bairro
  final testes = [
    {'estado': 'SP', 'cidade': 'São Paulo', 'bairro': 'Limão'},
    {'estado': 'SP', 'cidade': 'São Paulo', 'bairro': 'Vila Carbone'},
    {'estado': 'SP', 'cidade': 'São Paulo', 'bairro': 'Pinheiros'},
    {'estado': 'SP', 'cidade': 'São Paulo', 'bairro': 'Vila Madalena'},
  ];

  for (final t in testes) {
    final estado = t['estado'];
    final cidade = Uri.encodeComponent(t['cidade']!);
    final bairro = Uri.encodeComponent(t['bairro']!);

    final response = await http.get(
      Uri.parse(
        'https://www.cepaberto.com/api/v3/address?estado=$estado&cidade=$cidade&bairro=$bairro',
      ),
      headers: {'Authorization': 'Token token=$token'},
    );

    final data = jsonDecode(response.body);
    print('${t['bairro']}: $data');
    await Future.delayed(const Duration(seconds: 1));
  }
}
