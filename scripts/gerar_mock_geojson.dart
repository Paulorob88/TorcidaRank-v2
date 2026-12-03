import 'dart:convert';
import 'dart:io';
import 'dart:math';

void main() {
  final rng = Random(42);

  final clusters = [
    _Cluster('Centro/Sé',     100, -23.5505, -46.6333, 0.005),
    _Cluster('Pinheiros',      60, -23.5646, -46.6919, 0.004),
    _Cluster('Santana',        50, -23.4934, -46.6278, 0.004),
    _Cluster('Mooca',          40, -23.5539, -46.5963, 0.003),
    _Cluster('Santo André',    30, -23.6639, -46.5320, 0.003),
    _Cluster('Guarulhos',      20, -23.4543, -46.5338, 0.003),
    _Cluster('Osasco',         20, -23.5324, -46.7920, 0.003),
    _Cluster('Campinas',       15, -22.9056, -47.0608, 0.003),
    _Cluster('Santos',         10, -23.9618, -46.3322, 0.002),
  ];

  final features = <Map<String, dynamic>>[];

  for (final c in clusters) {
    final pts = <Map<String, dynamic>>[];
    for (var i = 0; i < c.count; i++) {
      final lat = c.lat + (rng.nextDouble() * 2 - 1) * c.offset;
      final lng = c.lng + (rng.nextDouble() * 2 - 1) * c.offset;
      pts.add(_feature(lat, lng));
    }
    print('--- ${c.name} (${c.count} pts) — primeiros 5:');
    for (final f in pts.take(5)) {
      final coords = f['geometry']['coordinates'] as List;
      print('  lng=${(coords[0] as double).toStringAsFixed(6)}  lat=${(coords[1] as double).toStringAsFixed(6)}');
    }
    features.addAll(pts);
  }

  // 155 pontos espalhados por SP
  const spCount = 155;
  final spPts = <Map<String, dynamic>>[];
  for (var i = 0; i < spCount; i++) {
    final lat = -20.0 - rng.nextDouble() * 5.0;
    final lng = -44.0 - rng.nextDouble() * 9.0;
    spPts.add(_feature(lat, lng));
  }
  print('--- SP aleatório ($spCount pts) — primeiros 5:');
  for (final f in spPts.take(5)) {
    final coords = f['geometry']['coordinates'] as List;
    print('  lng=${(coords[0] as double).toStringAsFixed(6)}  lat=${(coords[1] as double).toStringAsFixed(6)}');
  }
  features.addAll(spPts);

  final geojson = {
    'type': 'FeatureCollection',
    'features': features,
  };

  const encoder = JsonEncoder.withIndent('  ');
  final outPath = 'teste_usuarios_mock2.geojson';
  File(outPath).writeAsStringSync(encoder.convert(geojson));

  print('\nTotal de features: ${features.length}');
  print('Arquivo gerado: $outPath');
}

Map<String, dynamic> _feature(double lat, double lng) => {
  'type': 'Feature',
  'geometry': {
    'type': 'Point',
    'coordinates': [lng, lat],
  },
  'properties': {'time_id': 2},
};

class _Cluster {
  const _Cluster(this.name, this.count, this.lat, this.lng, this.offset);
  final String name;
  final int count;
  final double lat;
  final double lng;
  final double offset;
}
