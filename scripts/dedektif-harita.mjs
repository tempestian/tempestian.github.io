// node scripts/dedektif-harita.mjs -> Moda haritasını sıkıştırılmış dedektif/map.json olarak kaydeder
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_PATH = resolve(__dirname, '..', 'dedektif', 'map.json');

const QUERY =
  '[out:json];(way[building](40.978,29.021,40.987,29.030);way[highway](40.978,29.021,40.987,29.030););out geom;';

const res = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'User-Agent': 'tempestian.com' },
  body: new URLSearchParams({ data: QUERY })
});

if (!res.ok) {
  throw new Error(`Overpass API hatası: ${res.status}`);
}

const raw = await res.json();
const elements = [];
let buildingCount = 0;
let highwayCount = 0;

for (const el of raw.elements || []) {
  if (!Array.isArray(el.geometry) || el.geometry.length < 2) continue;
  const srcTags = el.tags || {};
  const tags = {};

  if (srcTags.building) {
    tags.building = 1;
    if (srcTags['building:levels'] != null) {
      tags['building:levels'] = srcTags['building:levels'];
    }
    buildingCount += 1;
  } else if (srcTags.highway) {
    tags.highway = srcTags.highway;
    highwayCount += 1;
  } else {
    continue;
  }

  elements.push({
    id: el.id,
    tags,
    geometry: el.geometry.map(g => ({
      lat: +g.lat.toFixed(6),
      lon: +g.lon.toFixed(6)
    }))
  });
}

const json = JSON.stringify({ elements });
mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, json);

console.log(
  `dedektif/map.json yazıldı: ${elements.length} öğe (${buildingCount} bina, ${highwayCount} yol), ${Buffer.byteLength(json)} bayt`
);
