// Project the city's WGS84 district polygons into the shared SVG and canvas frame.
const fs = require('node:fs');
const source = 'https://gis.sanramon.ca.gov/server/rest/services/Infrastructure/';
const load = async (layer, fields) => {
  const response = await fetch(
    source + layer + '/MapServer/0/query?where=1%3D1&outFields=' + fields + '&outSR=4326&f=geojson',
  );
  if (!response.ok) throw Error(response.statusText);
  return (await response.json()).features;
};
function inside([x, y], ring) {
  let hit = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[j],
      [c, d] = ring[i];
    if (b > y != d > y && x < a + ((c - a) * (y - b)) / (d - b)) hit = !hit;
  }
  return hit;
}
async function main() {
  const file = __dirname + '/districts.geojson';
  if (process.argv.includes('--refresh')) {
    const features = await load('City_Council_Districts', 'DistrictName');
    if (features.length !== 4) throw Error('Review new council boundaries');
    fs.writeFileSync(file, JSON.stringify({ type: 'FeatureCollection', features }));
  }
  const { features } = JSON.parse(fs.readFileSync(file));
  const points = features.flatMap((f) => f.geometry.coordinates.flat());
  const xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]);
  const mid = (a) => (Math.min(...a) + Math.max(...a)) / 2;
  const cx = mid(xs),
    cy = mid(ys),
    cos = Math.cos((cy * Math.PI) / 180);
  const w = 600,
    h = 560,
    scale = Math.min(
      (w - 36) / (Math.max(...xs) - Math.min(...xs)) / cos,
      (h - 36) / (Math.max(...ys) - Math.min(...ys)),
    );
  const project = ([x, y]) => [w / 2 + (x - cx) * cos * scale, h / 2 - (y - cy) * scale];
  const parks = process.argv.includes('--parks') ? await load('Parks', 'NAME') : [];
  const districts = features
    .map((f) => {
      const id = Number(f.properties.DistrictName);
      const rings = f.geometry.coordinates.map((r) => r.map(project));
      const d = rings
        .map((r) => 'M' + r.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + 'Z')
        .join('');
      let best = 0,
        label;
      for (let x = 10; x < w; x += 5)
        for (let y = 10; y < h; y += 5) {
          if (!inside([x, y], rings[0])) continue;
          const dist = Math.min(...rings[0].map(([a, b]) => (a - x) ** 2 + (b - y) ** 2));
          if (dist > best) {
            best = dist;
            label = [x, y];
          }
        }
      if (parks.length)
        console.log(
          id,
          label,
          parks
            .filter((p) => inside(project(p.geometry.coordinates.flat(Infinity).slice(0, 2)), rings[0]))
            .map((p) => p.properties.NAME),
        );
      return { id, d, cx: label[0], cy: label[1] };
    })
    .sort((a, b) => a.id - b.id);
  fs.writeFileSync(
    __dirname + '/../public/assets/geo.js',
    'window.SR_GEO = ' + JSON.stringify({ w, h, districts }) + ';\n',
  );
}
main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
