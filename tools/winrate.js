/* Win-rate sample per perk. AI-vs-AI variance is high (CLAUDE.md), so this
   uses many seeds and reports win rate only — the metric that matters for
   "is this perk a trap?". A perk at or below baseline is suspect. */
const fs = require('fs');
const H = require('./harness.js');
const cur = H.script(fs.readFileSync('marine-swarm.html', 'utf8'));

const N = +(process.argv[2] || 40);
const SEEDS = Array.from({ length: N }, (_, i) => (i + 1) * 7919);

function battle(perkId, seed) {
  const { ms } = H.load(cur, seed);
  // calibrated so the unperked baseline sits near 50% — see calib runs
  const def = ms.buildSkirmishDef(3, 'normal', 'corridors');
  if (perkId) def.perks = [perkId];
  ms.newGame(def);
  const G = ms.S;
  for (const T of G.teams) if (T.human) { T.ai = { t: 0.5 }; T.diff = 'normal'; T.pers = 'bal'; }
  for (let i = 0; i < 60 * 300 && !G.over; i++) ms.update(1 / 60);
  return !!(G.over && G.teams[0].alive);
}

const run = id => SEEDS.filter(s => battle(id, s)).length;

const base = run(null);
const bp = base / N;
console.log('baseline  %d/%d  %s%%\n', base, N, (bp * 100).toFixed(0));
const rows = [];
for (const id of ['med','weave','optic','drill','surp','entr','pros','over','mart','tight','run','lord','last','pods']) {
  const w = run(id), p = w / N;
  rows.push([id, w, p - bp]);
  console.log('%s %s  %d/%d  %s%%  %s',
    (p < bp ? '!' : ' '), id.padEnd(6), w, N, (p * 100).toFixed(0).padStart(3),
    ((p - bp) * 100 >= 0 ? '+' : '') + ((p - bp) * 100).toFixed(0) + 'pp');
}
const bad = rows.filter(r => r[2] < 0);
console.log('\nbelow baseline: ' + (bad.length ? bad.map(r => r[0]).join(', ') : 'none'));
