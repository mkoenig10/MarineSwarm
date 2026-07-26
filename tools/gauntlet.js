/* Full Gauntlet run against the expanded pool: every rung builds, drafts
   offer three distinct perks, uniques never repeat within a run, and a run
   that drafts greedily still plays to completion without exceptions. */
const fs = require('fs');
const H = require('./harness.js');
const cur = H.script(fs.readFileSync('marine-swarm.html', 'utf8'));

let fail = 0;
const { ms } = H.load(cur, 2024);
const { PERKDEF, GAUNT_LEN, gauntOffers, buildGauntletDef, newGame, update } = ms;

for (const seed of [1, 999, 40404]) {
  const owned = [];
  for (let rung = 1; rung <= GAUNT_LEN; rung++) {
    const def = buildGauntletDef(rung, seed, owned);
    if (!def || !def.teams || !def.zones.length) { fail++; console.log('  rung', rung, 'BAD DEF'); continue; }
    newGame(def);
    const G = ms.S;
    for (const T of G.teams) if (T.human) { T.ai = { t: .5 }; T.diff = 'normal'; }
    for (let i = 0; i < 60 * 200 && !G.over; i++) update(1 / 60);
    const P = G.teams[0];
    if (!Number.isFinite(P.min) || G.units.some(u => !Number.isFinite(u.hp))) { fail++; console.log('  rung', rung, 'NON-FINITE'); }

    if (rung < GAUNT_LEN) {
      const offers = gauntOffers({ seed, rung, perks: owned });
      if (offers.length !== 3) { fail++; console.log('  rung', rung, 'offers =', offers.length); }
      if (new Set(offers.map(o => o.id)).size !== offers.length) { fail++; console.log('  rung', rung, 'DUPLICATE OFFER'); }
      for (const o of offers) if (!o.st && owned.includes(o.id)) { fail++; console.log('  rung', rung, 'UNIQUE RE-OFFERED:', o.id); }
      owned.push(offers[0].id);
    }
  }
  const uniq = owned.filter(id => !PERKDEF.find(p => p.id === id).st);
  const dup = uniq.length !== new Set(uniq).size;
  if (dup) { fail++; console.log('  DUPLICATE UNIQUE IN RUN'); }
  console.log('  seed', String(seed).padStart(6), 'build:', owned.join(','));
}

/* determinism: same seed must produce the same offers */
const a = gauntOffers({ seed: 555, rung: 3, perks: [] }).map(o => o.id).join(',');
const b = gauntOffers({ seed: 555, rung: 3, perks: [] }).map(o => o.id).join(',');
if (a !== b) { fail++; console.log('  OFFERS NOT DETERMINISTIC:', a, 'vs', b); }
else console.log('  offers deterministic for a given seed+rung');

/* pool coverage: across many seeds, are the new perks actually reachable? */
const seen = new Set();
for (let s = 0; s < 400; s++) for (let r = 1; r < GAUNT_LEN; r++)
  gauntOffers({ seed: s * 31 + 1, rung: r, perks: [] }).forEach(o => seen.add(o.id));
const missing = PERKDEF.filter(p => !seen.has(p.id)).map(p => p.id);
if (missing.length) { fail++; console.log('  UNREACHABLE PERKS:', missing.join(',')); }
else console.log('  all', PERKDEF.length, 'perks reachable from the offer generator');

console.log(fail ? '\nFAILURES: ' + fail : '\nGAUNTLET OK');
process.exit(fail ? 1 : 0);
