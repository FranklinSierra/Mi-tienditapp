import json
import re
import sys

SRC = "/root/.claude/uploads/02adb885-44a1-5719-8dae-26ecba481a6e/9584dfed-index.html"
OUT_JSON = "/home/user/tienda-barrio/data/items.json"
OUT_SQL = "/home/user/tienda-barrio/supabase/seed.sql"

with open(SRC, "r", encoding="utf-8") as f:
    text = f.read()

m = re.search(r"var SEED=(\[.*?\]);", text, re.S)
if not m:
    print("SEED array not found")
    sys.exit(1)

seed = json.loads(m.group(1))
print(f"Parsed {len(seed)} items")

items = []
for name, price, category, note in seed:
    items.append({"name": name, "price": price, "category": category, "note": note or ""})

import os
os.makedirs("/home/user/tienda-barrio/data", exist_ok=True)
with open(OUT_JSON, "w", encoding="utf-8") as f:
    json.dump(items, f, ensure_ascii=False, indent=2)

def esc(s):
    return s.replace("'", "''")

lines = [
    "-- Datos iniciales (354 articulos) migrados desde el prototipo index.html",
    "-- Ejecutar UNA sola vez despues de crear el esquema (schema.sql).",
    "insert into public.items (name, price, category, note) values",
]
vals = []
for it in items:
    price = "null" if it["price"] is None else str(int(it["price"]))
    vals.append(f"  ('{esc(it['name'])}', {price}, '{esc(it['category'] or '')}', '{esc(it['note'] or '')}')")
lines.append(",\n".join(vals) + "\non conflict (name) do nothing;")

with open(OUT_SQL, "w", encoding="utf-8") as f:
    f.write("\n".join(lines) + "\n")

print("Wrote", OUT_JSON, "and", OUT_SQL)
