import 'dart:convert';
import 'dart:io';

import 'package:dotenv/dotenv.dart';
import 'package:http/http.dart' as http;
import 'package:supabase/supabase.dart';

// Rate limiter global: garante 1.5s entre qualquer requisicao ao Nominatim.
DateTime _ultimaReq = DateTime.fromMillisecondsSinceEpoch(0);

int _httpTotal = 0;
int _httpOk = 0;
int _http429 = 0;
int _httpErro = 0;

int _dbUpdateOk = 0;
int _dbUpdateFalha = 0;

String _agora() => DateTime.now().toIso8601String();
String _agoraUtc() => DateTime.now().toUtc().toIso8601String();

void _log(String mensagem) {
  print('[${_agora()}] $mensagem');
}

String _resumirUrl(String url, {int max = 150}) {
  if (url.length <= max) return url;
  return '${url.substring(0, max)}...';
}

String _snippet(String texto, {int max = 90}) {
  final flat = texto.replaceAll('\n', ' ').replaceAll('\r', ' ');
  if (flat.length <= max) return flat;
  return '${flat.substring(0, max)}...';
}

Future<http.Response?> _nominatim(
  String url, {
  required String contexto,
}) async {
  final diff = DateTime.now().difference(_ultimaReq).inMilliseconds;
  if (diff < 1500) {
    final espera = 1500 - diff;
    _log('[HTTP][WAIT] $contexto aguardando ${espera}ms por rate limiter');
    await Future.delayed(Duration(milliseconds: espera));
  }
  _ultimaReq = DateTime.now();

  for (int tentativa = 1; tentativa <= 3; tentativa++) {
    final inicio = DateTime.now();
    _httpTotal++;
    _log('[HTTP][REQ] $contexto tentativa $tentativa/3 -> ${_resumirUrl(url)}');
    try {
      final r = await http.get(
        Uri.parse(url),
        headers: {'User-Agent': 'TorcidaRank/1.0 contact@torcidrank.com'},
      );
      final ms = DateTime.now().difference(inicio).inMilliseconds;

      if (r.statusCode == 429) {
        _http429++;
        final espera = tentativa * 60;
        _log(
          '[HTTP][429] $contexto em ${ms}ms - aguardando ${espera}s antes de tentar novamente',
        );
        await Future.delayed(Duration(seconds: espera));
        _ultimaReq = DateTime.now();
        continue;
      }

      if (r.statusCode == 200) {
        _httpOk++;
        _log('[HTTP][200] $contexto em ${ms}ms');
      } else {
        _httpErro++;
        _log(
          '[HTTP][${r.statusCode}] $contexto em ${ms}ms body="${_snippet(r.body)}"',
        );
      }
      return r;
    } on Exception catch (e) {
      _httpErro++;
      _log('[HTTP][EXCEPTION] $contexto tentativa $tentativa/3: $e');
    }
  }

  _log('[HTTP][FALHA] $contexto - sem resposta valida apos 3 tentativas');
  return null;
}

Future<bool> _atualizarRegistro(
  SupabaseClient db, {
  required String tabela,
  required dynamic id,
  required Map<String, dynamic> valores,
  required String contexto,
}) async {
  try {
    final updated = await db
        .from(tabela)
        .update(valores)
        .eq('id', id)
        .select('id');

    int qtd = 0;
    if (updated is List) qtd = updated.length;

    if (qtd > 0) {
      _dbUpdateOk += qtd;
      _log('[DB][OK] $contexto -> $tabela.id=$id atualizado (linhas=$qtd)');
      return true;
    }

    _dbUpdateFalha++;
    _log('[DB][SEM_ALTERACAO] $contexto -> $tabela.id=$id (0 linhas)');
    return false;
  } on Exception catch (e) {
    _dbUpdateFalha++;
    _log('[DB][ERRO] $contexto -> $tabela.id=$id: $e');
    return false;
  }
}

Future<Map<String, double>?> _buscarCoords(
  String nome,
  String municipio,
  String estado, {
  required String contexto,
}) async {
  final queries = [
    '$nome, $municipio, $estado, Brasil',
    '$nome, $estado, Brasil',
    '$municipio, $estado, Brasil',
  ];

  for (final q in queries) {
    final url = 'https://nominatim.openstreetmap.org/search'
        '?q=${Uri.encodeComponent(q)}&format=json&limit=3&countrycodes=br&addressdetails=1';
    final r = await _nominatim(url, contexto: 'search $contexto q="$q"');
    if (r == null || r.statusCode != 200) continue;

    final results = jsonDecode(r.body) as List<dynamic>;
    if (results.isEmpty) {
      _log('[COORDS][SEM_RESULTADO] $contexto q="$q"');
      continue;
    }

    for (final result in results) {
      final address = result['address'] as Map<String, dynamic>? ?? {};
      final estadoNom = (address['state'] ?? '').toString().toLowerCase();
      if (estadoNom.isNotEmpty &&
          !estadoNom.contains(estado.toLowerCase()) &&
          !estado.toLowerCase().contains(estadoNom)) {
        continue;
      }
      final lat = double.tryParse(result['lat'] as String? ?? '');
      final lon = double.tryParse(result['lon'] as String? ?? '');
      if (lat != null && lon != null) {
        _log('[COORDS][ENCONTRADO] $contexto -> lat=$lat lon=$lon');
        return {'lat': lat, 'lon': lon};
      }
    }
  }

  _log('[COORDS][NAO_ENCONTRADO] $contexto');
  return null;
}

void main(List<String> args) async {
  final sigla = args.isNotEmpty ? args[0].toUpperCase() : 'SP';

  final env = DotEnv()..load(['frontend/.env']);
  final db = SupabaseClient(
    env['SUPABASE_URL'] ?? '',
    env['SUPABASE_SERVICE_ROLE_KEY'] ?? '',
  );

  final csv = StringBuffer();
  csv.writeln(
    'nivel,id,nome,municipio,estado,lat,lon,lat_nova,lon_nova,status,validado_em',
  );

  int okTotal = 0;
  int divergenteTotal = 0;
  int corrigidoTotal = 0;
  int erroTotal = 0;

  print('========================================');
  print('Validando estado: $sigla');
  print('Inicio: ${_agora()}');
  print('========================================');

  // 1) DISTRITOS
  print('\n[1/2] Distritos...');
  int pagina = 0;
  const tam = 100;

  while (true) {
    _log('[DISTRITOS] Consultando pagina=$pagina range=${pagina * tam}-${pagina * tam + tam - 1}');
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
        .eq('municipios_ibge.estados_ibge.sigla', sigla)
        .order('id')
        .range(pagina * tam, pagina * tam + tam - 1);

    if (rows.isEmpty) {
      _log('[DISTRITOS] Pagina=$pagina sem registros, encerrando etapa');
      break;
    }

    _log('[DISTRITOS] Pagina=$pagina retornou ${rows.length} registros');

    for (final row in rows) {
      final id = row['id'];
      final lat = (row['centroid_lat'] as num).toDouble();
      final lon = (row['centroid_lon'] as num).toDouble();
      final municipio = (row['municipios_ibge'] as Map)['nome'] as String;
      final estado =
          ((row['municipios_ibge'] as Map)['estados_ibge'] as Map)['nome'] as String;
      final nome = row['nome'] as String;

      _log('[DISTRITO][REG] id=$id nome="$nome" municipio="$municipio/$sigla" lat=$lat lon=$lon');

      final url = 'https://nominatim.openstreetmap.org/reverse'
          '?lat=$lat&lon=$lon&format=json&addressdetails=1';
      final r = await _nominatim(url, contexto: 'reverse distrito id=$id');

      if (r == null || r.statusCode != 200) {
        erroTotal++;
        _log('[DISTRITO][ERRO] id=$id nome="$nome" sem resposta valida do Nominatim');
        csv.writeln(
          'distrito,$id,$nome,$municipio,$sigla,$lat,$lon,,,ERRO,${_agoraUtc()}',
        );
        continue;
      }

      final address = (jsonDecode(r.body) as Map)['address'] as Map<String, dynamic>? ?? {};
      final cidadeNom =
          (address['city'] ?? address['town'] ?? address['village'] ?? address['county'] ?? '')
              .toString();
      final estadoNom = (address['state'] ?? '').toString();

      final munOk = cidadeNom.toLowerCase().contains(municipio.toLowerCase()) ||
          municipio.toLowerCase().contains(cidadeNom.toLowerCase());
      final estOk = estadoNom.toLowerCase().contains(estado.toLowerCase()) ||
          estado.toLowerCase().contains(estadoNom.toLowerCase());

      if (munOk && estOk) {
        okTotal++;
        _log('[DISTRITO][OK] id=$id "$nome" validado por reverse: $cidadeNom/$estadoNom');
        await _atualizarRegistro(
          db,
          tabela: 'distritos_ibge',
          id: id,
          contexto: 'validacao distrito',
          valores: {
            'fonte_coords': 'nominatim_validado',
            'precisa_revisao': false,
            'coords_atualizadas_em': _agoraUtc(),
          },
        );
        csv.writeln(
          'distrito,$id,$nome,$municipio,$sigla,$lat,$lon,,,OK,${_agoraUtc()}',
        );
      } else {
        divergenteTotal++;
        _log('[DISTRITO][DIVERGENTE] id=$id "$nome" reverse=$cidadeNom/$estadoNom, buscando correcao');

        final coords = await _buscarCoords(
          nome,
          municipio,
          estado,
          contexto: 'distrito id=$id nome="$nome"',
        );
        if (coords != null) {
          corrigidoTotal++;
          await _atualizarRegistro(
            db,
            tabela: 'distritos_ibge',
            id: id,
            contexto: 'correcao distrito',
            valores: {
              'centroid_lat': coords['lat'],
              'centroid_lon': coords['lon'],
              'fonte_coords': 'nominatim_corrigido',
              'precisa_revisao': false,
              'coords_atualizadas_em': _agoraUtc(),
            },
          );
          _log('[DISTRITO][CORRIGIDO] id=$id lat=${coords['lat']} lon=${coords['lon']}');
          csv.writeln(
            'distrito,$id,$nome,$municipio,$sigla,$lat,$lon,${coords['lat']},${coords['lon']},CORRIGIDO,${_agoraUtc()}',
          );
        } else {
          await _atualizarRegistro(
            db,
            tabela: 'distritos_ibge',
            id: id,
            contexto: 'divergente distrito',
            valores: {
              'fonte_coords': 'desconhecida_divergente',
              'precisa_revisao': true,
              'coords_atualizadas_em': _agoraUtc(),
            },
          );
          csv.writeln(
            'distrito,$id,$nome,$municipio,$sigla,$lat,$lon,,,DIVERGENTE,${_agoraUtc()}',
          );
        }
      }
    }
    pagina++;
  }

  // 2) MUNICIPIOS
  print('\n[2/2] Municipios...');
  pagina = 0;

  while (true) {
    _log('[MUNICIPIOS] Consultando pagina=$pagina range=${pagina * tam}-${pagina * tam + tam - 1}');
    final rows = await db
        .from('municipios_ibge')
        .select('''
          id, id_ibge, nome, centroid_lat, centroid_lon,
          estados_ibge!inner(sigla, nome)
        ''')
        .not('centroid_lat', 'is', null)
        .eq('estados_ibge.sigla', sigla)
        .order('id')
        .range(pagina * tam, pagina * tam + tam - 1);

    if (rows.isEmpty) {
      _log('[MUNICIPIOS] Pagina=$pagina sem registros, encerrando etapa');
      break;
    }

    _log('[MUNICIPIOS] Pagina=$pagina retornou ${rows.length} registros');

    for (final row in rows) {
      final id = row['id'];
      final lat = (row['centroid_lat'] as num).toDouble();
      final lon = (row['centroid_lon'] as num).toDouble();
      final nome = row['nome'] as String;
      final estado = (row['estados_ibge'] as Map)['nome'] as String;

      _log('[MUNICIPIO][REG] id=$id nome="$nome/$sigla" lat=$lat lon=$lon');

      final url = 'https://nominatim.openstreetmap.org/reverse'
          '?lat=$lat&lon=$lon&format=json&addressdetails=1';
      final r = await _nominatim(url, contexto: 'reverse municipio id=$id');

      if (r == null || r.statusCode != 200) {
        erroTotal++;
        _log('[MUNICIPIO][ERRO] id=$id nome="$nome" sem resposta valida do Nominatim');
        csv.writeln(
          'municipio,$id,$nome,,$sigla,$lat,$lon,,,ERRO,${_agoraUtc()}',
        );
        continue;
      }

      final address = (jsonDecode(r.body) as Map)['address'] as Map<String, dynamic>? ?? {};
      final cidadeNom =
          (address['city'] ?? address['town'] ?? address['village'] ?? address['county'] ?? '')
              .toString();
      final estadoNom = (address['state'] ?? '').toString();

      final munOk =
          cidadeNom.toLowerCase().contains(nome.toLowerCase()) ||
              nome.toLowerCase().contains(cidadeNom.toLowerCase());
      final estOk = estadoNom.toLowerCase().contains(estado.toLowerCase()) ||
          estado.toLowerCase().contains(estadoNom.toLowerCase());

      if (munOk && estOk) {
        okTotal++;
        _log('[MUNICIPIO][OK] id=$id "$nome/$sigla" validado por reverse: $cidadeNom/$estadoNom');
        await _atualizarRegistro(
          db,
          tabela: 'municipios_ibge',
          id: id,
          contexto: 'validacao municipio',
          valores: {
            'fonte_coords': 'nominatim_validado',
            'precisa_revisao': false,
            'coords_atualizadas_em': _agoraUtc(),
          },
        );
        csv.writeln(
          'municipio,$id,$nome,,$sigla,$lat,$lon,,,OK,${_agoraUtc()}',
        );
      } else {
        divergenteTotal++;
        _log('[MUNICIPIO][DIVERGENTE] id=$id "$nome" reverse=$cidadeNom/$estadoNom, buscando correcao');
        final coords = await _buscarCoords(
          nome,
          nome,
          estado,
          contexto: 'municipio id=$id nome="$nome"',
        );
        if (coords != null) {
          corrigidoTotal++;
          await _atualizarRegistro(
            db,
            tabela: 'municipios_ibge',
            id: id,
            contexto: 'correcao municipio',
            valores: {
              'centroid_lat': coords['lat'],
              'centroid_lon': coords['lon'],
              'fonte_coords': 'nominatim_corrigido',
              'precisa_revisao': false,
              'coords_atualizadas_em': _agoraUtc(),
            },
          );
          _log('[MUNICIPIO][CORRIGIDO] id=$id lat=${coords['lat']} lon=${coords['lon']}');
          csv.writeln(
            'municipio,$id,$nome,,$sigla,$lat,$lon,${coords['lat']},${coords['lon']},CORRIGIDO,${_agoraUtc()}',
          );
        } else {
          await _atualizarRegistro(
            db,
            tabela: 'municipios_ibge',
            id: id,
            contexto: 'divergente municipio',
            valores: {
              'fonte_coords': 'desconhecida_divergente',
              'precisa_revisao': true,
              'coords_atualizadas_em': _agoraUtc(),
            },
          );
          csv.writeln(
            'municipio,$id,$nome,,$sigla,$lat,$lon,,,DIVERGENTE,${_agoraUtc()}',
          );
        }
      }
    }
    pagina++;
  }

  // Salva CSV.
  final f = File('scripts/validacao_${sigla.toLowerCase()}.csv');
  await f.writeAsString(csv.toString());
  _log('[CSV] arquivo salvo em ${f.path}');

  print('\n========================================');
  print('RESUMO - $sigla');
  print('  OK:         $okTotal');
  print('  Divergente: $divergenteTotal');
  print('  Corrigido:  $corrigidoTotal');
  print('  Erro:       $erroTotal');
  print('  CSV:        scripts/validacao_${sigla.toLowerCase()}.csv');
  print('----------------------------------------');
  print('HTTP');
  print('  Total:      $_httpTotal');
  print('  200:        $_httpOk');
  print('  429:        $_http429');
  print('  Erros:      $_httpErro');
  print('DB');
  print('  Updates OK: $_dbUpdateOk');
  print('  Falhas:     $_dbUpdateFalha');
  print('Fim: ${_agora()}');
  print('========================================');

  db.dispose();
}
