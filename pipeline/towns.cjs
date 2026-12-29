// Town search and labels, from GeoNames via the all-the-cities package.
// Columns: name, country, US state, lat, lon, population. Sorted by population, largest first.
const fs = require('node:fs'), path = require('node:path');
const out = path.join(__dirname, '../public/data');
fs.mkdirSync(out, { recursive: true });
const skip = new Set(['PPLX', 'PPLQ', 'PPLH', 'PPLW']); // districts, abandoned, historical, destroyed
const towns = require('all-the-cities')
  .filter((t) => t.population >= 1000 && !skip.has(t.featureCode))
  .sort((a, b) => b.population - a.population);
const row = (t) => [t.name.replace(/\t/g, ' '), t.country, t.country === 'US' ? t.adminCode : '',
  t.loc.coordinates[1].toFixed(3), t.loc.coordinates[0].toFixed(3), t.population].join('\t');
const write = (f, list) => { fs.writeFileSync(path.join(out, f), list.map(row).join('\n')); console.log(f, list.length); };
write('towns-large.tsv', towns.filter((t) => t.population >= 15000));
write('towns-small.tsv', towns.filter((t) => t.population < 15000));
