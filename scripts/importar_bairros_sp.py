import requests
import json
import time

# Consulta Overpass API — bairros de São Paulo
query = """
[out:json][timeout:60];
area["name"="São Paulo"]["admin_level"="8"]->.sp;
(
  relation["type"="boundary"]["boundary"="administrative"]["admin_level"="10"](area.sp);
  relation["type"="boundary"]["boundary"="administrative"]["admin_level"="11"](area.sp);
);
out center tags;
"""

print("Consultando Overpass API...")
response = requests.post(
    "https://overpass-api.de/api/interpreter",
    data=query,
    timeout=120
)

data = response.json()
elements = data.get("elements", [])
print(f"Total de bairros encontrados: {len(elements)}")

bairros = []
for el in elements:
    nome = el.get("tags", {}).get("name")
    center = el.get("center", {})
    lat = center.get("lat")
    lon = center.get("lon")
    if nome and lat and lon:
        bairros.append({"nome": nome, "lat": lat, "lon": lon})

print(f"Bairros com coordenadas: {len(bairros)}")

# Mostra os primeiros 10
for b in bairros[:10]:
    print(f"  {b['nome']}: lat={b['lat']} lon={b['lon']}")

# Salva resultado
with open("scripts/bairros_sp.json", "w", encoding="utf-8") as f:
    json.dump(bairros, f, ensure_ascii=False, indent=2)

print("Salvo em scripts/bairros_sp.json")
