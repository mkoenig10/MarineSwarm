/* Profile persistence — save/load round-trip through validProfile.
   Every persisted field in this codebase is validated individually and corrupt
   data ignored; nothing pinned that until the Armory tree added a currency and
   a list of owned node ids to the blob. This check feeds validProfile garbage
   (unknown ids, negative and fractional balances, an absurd array length, a
   string where an object belongs) and asserts the profile that comes back is
   sane, JSON-round-trippable, and still wearing the look it went in with.

   Run: node tools/profile.js */
const fs = require('fs');
const { load, script } = require('./harness');

const { ms } = load(script(fs.readFileSync('marine-swarm.html', 'utf8')), 7);
const { validProfile, mkProfile, ARM_TREE, ARM_BUY, ARM_TOTAL, armCost,
        KIT_H, KIT_P, KIT_B, KIT_W, KIT_C, PROFILES } = ms;

let pass = 0, fail = 0;
const ok = (name, cond, extra) => {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  ' + extra)); }
};
const eq = (name, a, b) => ok(name, a === b, JSON.stringify(a) + ' != ' + JSON.stringify(b));

/* JSON is the transport, so a validated profile has to be a fixed point */
const clean = (d) => validProfile(JSON.parse(JSON.stringify(d)));
const idempotent = (p) => JSON.stringify(clean(p)) === JSON.stringify(p);

console.log('--- tree shape (what the save format has to describe) ---');
eq('six lanes', ARM_TREE.lanes.length, 6);
eq('42 nodes = 6 free roots + 36 purchasable', ARM_TREE.nodes.length, 42);
eq('36 purchasable', ARM_BUY.length, 36);
ok('lane sizes match the kit tables',
  ARM_TREE.nodes.filter(n => n.lane === 'h').length === KIT_H.length &&
  ARM_TREE.nodes.filter(n => n.lane === 'p').length === KIT_P.length &&
  ARM_TREE.nodes.filter(n => n.lane === 'b').length === KIT_B.length &&
  ARM_TREE.nodes.filter(n => n.lane === 'c').length === KIT_C.length &&
  ARM_TREE.nodes.filter(n => n.lane === 'w').length === KIT_W.length &&
  ARM_TREE.nodes.filter(n => n.lane === 'e').length === 12);
ok('every root is free', ARM_TREE.nodes.filter(n => n.tier === 0).every(n => n.cost === 0));
ok('every purchasable node costs something', ARM_BUY.every(n => n.cost > 0));
ok('cost is base*grow^tier', ARM_BUY.every(n => n.cost === armCost(n.tier)));
ok('each node requires exactly its predecessor',
  ARM_BUY.every(n => n.req.length === 1 && n.req[0] === n.lane + (n.tier - 1)));
ok('node ids are unique', new Set(ARM_TREE.nodes.map(n => n.id)).size === 42);
console.log('  (whole tree costs ' + ARM_TOTAL + ' commendations)');

console.log('--- a fresh profile ---');
{
  const p = mkProfile();
  eq('starts at zero commendations', p.comm, 0);
  eq('owns nothing purchasable', p.arm.length, 0);
  ok('survives validation unchanged', idempotent(clean(p)));
}

console.log('--- garbage in ---');
const bad = [
  ['null', null], ['undefined', undefined], ['a number', 42], ['a string', 'commander'],
  ['a boolean', true],
];
for (const [name, d] of bad) {
  let p, threw = null;
  try { p = validProfile(d); } catch (e) { threw = e.message; }
  ok('rejects ' + name + ' without throwing', threw === null && !p, threw || 'returned a profile');
}
{
  /* an array is a degenerate object, so it is accepted and every field falls
     back — that is still a sane profile, which is the property that matters */
  let p, threw = null;
  try { p = validProfile([1, 2, 3]); } catch (e) { threw = e.message; }
  ok('an array degrades to a stock profile rather than throwing',
    threw === null && !!p && p.comm === 0 && p.arm.length === 0 && p.name === 'COMMANDER',
    threw);
}

const junk = {
  name: 42, col: 999, emb: -3,
  comm: -50000,
  arm: ['h1', 'h1', 'nope', 'w99', 'e0', 'h0', 42, null, { id: 'p1' }, ['b1'], 'p2'],
  kit: 'not an object',
  unlocked: 'seven', endlessBest: -1, gauntWins: 1.5, gauntBest: 99,
  gaunt: 'not an object', rules: 'not an object', sk: 'not an object', vs: 5,
};
{
  const p = clean(junk);
  ok('a profile comes back at all', !!p);
  eq('bad name falls back', p.name, 'COMMANDER');
  eq('out-of-range color falls back', p.col, 0);
  eq('negative emblem falls back', p.emb, 0);
  eq('negative balance floors at 0', p.comm, 0);
  ok('kit is the stock object, not the string',
    p.kit && typeof p.kit === 'object' && p.kit.h === 0 && p.kit.w === 0);
  ok('unknown node ids dropped', p.arm.every(id => ARM_BUY.some(n => n.id === id)));
  ok('roots never stored (they are free)', !p.arm.includes('h0') && !p.arm.includes('e0'));
  ok('duplicates dropped', new Set(p.arm).size === p.arm.length);
  ok('non-string entries dropped', p.arm.every(id => typeof id === 'string'));
  eq('the two real ids survive', p.arm.slice().sort().join(','), 'h1,p2');
  eq('non-integer gauntWins falls back', p.gauntWins, 0);
  ok('string gaunt run dropped', p.gaunt === null);
  ok('rules object intact', p.rules && typeof p.rules.start === 'number');
  ok('round-trips as a fixed point', idempotent(p));
}

console.log('--- balances ---');
const comm = (v) => clean({ comm: v }).comm;
eq('fractional balance rejected', comm(12.5), 0);
eq('NaN rejected', comm(NaN), 0);
eq('numeric string rejected', comm('900'), 0);
eq('a real balance survives', comm(1234), 1234);
eq('absurd balance clamped', comm(1e15), 9999999);
ok('balance is always a finite integer >= 0',
  [null, -1, 0, 3.3, 1e99, '5', [], {}].every(v => {
    const c = comm(v); return Number.isInteger(c) && c >= 0 && Number.isFinite(c);
  }));

console.log('--- absurd array length ---');
{
  const huge = new Array(200000).fill('w1');
  const p = clean({ arm: huge });
  ok('bounded by the node count', p.arm.length <= ARM_TREE.nodes.length, p.arm.length);
  eq('deduped to one real id', p.arm.length, 1);
  const mixed = ARM_BUY.map(n => n.id).concat(new Array(50000).fill('h1'));
  const q = clean({ arm: mixed });
  eq('a full tree still loads in full', q.arm.length, 36);
}

console.log('--- grandfathering ---');
{
  /* the look a profile already wears is granted free on first load */
  const worn = clean({ kit: { h: 3, p: 2, b: 1, w: 7, c: 5 }, emb: 9 });
  eq('worn kit kept', JSON.stringify(worn.kit), JSON.stringify({ h: 3, p: 2, b: 1, w: 7, c: 5 }));
  eq('worn emblem kept', worn.emb, 9);
  eq('exactly the worn pieces granted', worn.arm.slice().sort().join(','),
    ['h3', 'p2', 'b1', 'w7', 'c5', 'e9'].sort().join(','));
  ok('nothing else granted', worn.arm.length === 6);
  ok('idempotent, reloading grants nothing more', idempotent(worn));

  const stock = clean({ kit: { h: 0, p: 0, b: 0, w: 0, c: 0 }, emb: 0 });
  eq('a stock profile owns nothing purchasable', stock.arm.length, 0);

  /* a save whose arm list was wiped must not cost the player their look */
  const wiped = clean({ kit: { h: 2, p: 0, b: 0, w: 0, c: 0 }, emb: 4, arm: [] });
  ok('wiped arm list is repaired', wiped.arm.includes('h2') && wiped.arm.includes('e4'));

  /* an out-of-range kit index falls back to stock, and grandfathering follows */
  const oob = clean({ kit: { h: 99, w: -1 }, emb: 99 });
  ok('out-of-range kit falls back to stock', oob.kit.h === 0 && oob.kit.w === 0 && oob.emb === 0);
  eq('and grants nothing', oob.arm.length, 0);
}

console.log('--- a fully-owned profile round-trips ---');
{
  const full = clean({ comm: 5, arm: ARM_BUY.map(n => n.id),
    kit: { h: 1, p: 1, b: 1, w: 1, c: 1 }, emb: 1 });
  eq('all 36 kept', full.arm.length, 36);
  ok('round-trips as a fixed point', idempotent(full));
  const blob = JSON.stringify({ profiles: [full], active: 0, sound: true });
  const back = validProfile(JSON.parse(blob).profiles[0]);
  eq('survives the real save blob shape', back.arm.length, 36);
  eq('and its balance', back.comm, 5);
}

console.log('--- the live profile list ---');
ok('boot profile is valid', !!PROFILES.list[0] && Array.isArray(PROFILES.list[0].arm));
ok('boot profile round-trips', idempotent(clean(PROFILES.list[0])));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
