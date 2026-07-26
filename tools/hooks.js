/* Direct assertions that each new hook does exactly what its perk claims.
   Far stronger evidence than AI-vs-AI win rates, which are dominated by FFA
   variance. */
const fs = require('fs');
const H = require('./harness.js');
const cur = H.script(fs.readFileSync('marine-swarm.html', 'utf8'));

let fail = 0;
const ok = (name, cond, detail) => {
  if (!cond) fail++;
  console.log('  %s %s %s', cond ? 'ok  ' : 'FAIL', name.padEnd(24), detail || '');
};

function fresh(perks) {
  const { ms } = H.load(cur, 4242);
  const def = ms.buildSkirmishDef(1, 'normal', 'open');
  if (perks) def.perks = perks;
  ms.newGame(def);
  return ms;
}

/* --- SURPLUS CONTRACTS: upgrades cost 25% less --- */
{
  const a = fresh(null), b = fresh(['surp']);
  const ca = a.S.teams[0], cb = b.S.teams[0];
  // exercise through buyUpg: give minerals, buy, compare spend
  ca.min = 10000; cb.min = 10000;
  const beforeA = ca.min, beforeB = cb.min;
  a.buyUpg(0, 'dmg'); b.buyUpg(0, 'dmg');
  const spentA = beforeA - ca.min, spentB = beforeB - cb.min;
  ok('surp cheaper upgrade', spentB === Math.round(spentA * 0.75),
    'base ' + spentA + ' -> perked ' + spentB + ' (want ' + Math.round(spentA * 0.75) + ')');
  ok('surp still buys a level', ca.up.dmg === 1 && cb.up.dmg === 1, '');
}

/* --- OVERCLOCKED: stim lasts 60% longer --- */
{
  const a = fresh(null), b = fresh(['over']);
  a.S.teams[0].stimOwn = true; b.S.teams[0].stimOwn = true;
  a.doStim(0); b.doStim(0);
  const ta = a.S.teams[0].stimT, tb = b.S.teams[0].stimT;
  ok('over longer stim', Math.abs(tb - ta * 1.6) < 1e-9, ta.toFixed(2) + 's -> ' + tb.toFixed(2) + 's');
}

/* --- FIELD MEDICS: damaged idle marines heal --- */
{
  const m = fresh(['med']);
  const u = m.S.units.find(x => x.team === 0);
  u.hp = u.mhp * 0.4; const before = u.hp;
  for (let i = 0; i < 60; i++) m.update(1 / 60); // 1s, no enemy in range at spawn
  ok('med regenerates', u.hp > before, before.toFixed(1) + ' -> ' + u.hp.toFixed(1) + ' hp');
  const c = fresh(null);
  const v = c.S.units.find(x => x.team === 0);
  v.hp = v.mhp * 0.4; const b0 = v.hp;
  for (let i = 0; i < 60; i++) c.update(1 / 60);
  ok('no regen without perk', v.hp <= b0, b0.toFixed(1) + ' -> ' + v.hp.toFixed(1) + ' hp');
}

/* --- CERAMIC WEAVE: less damage taken --- */
{
  const a = fresh(null), b = fresh(['weave']);
  ok('weave reduces dr', b.S.teams[0].pk.dr < a.S.teams[0].pk.dr,
    a.S.teams[0].pk.dr + ' -> ' + b.S.teams[0].pk.dr.toFixed(3));
}

/* --- WARLORD DOCTRINE: damage scales with pads held --- */
{
  const m = fresh(['lord']);
  const T = m.S.teams[0];
  T.padN = 0; const d0 = m.STAT.dmg(T);
  T.padN = 5; const d5 = m.STAT.dmg(T);
  ok('lord scales with pads', Math.abs(d5 - d0 * 1.2) < 1e-9,
    d0.toFixed(2) + ' @0 pads -> ' + d5.toFixed(2) + ' @5 pads');
  const c = fresh(null); const C = c.S.teams[0];
  C.padN = 0; const c0 = c.STAT.dmg(C); C.padN = 5;
  ok('no pad scaling without perk', c.STAT.dmg(C) === c0, '');
}

/* --- LAST STAND: damage up when army is small --- */
{
  const m = fresh(['last']);
  const T = m.S.teams[0];
  const sup = m.STAT.sup(T);
  m.S.ts[0].n = sup;            // full army
  const full = m.STAT.dmg(T);
  m.S.ts[0].n = Math.floor(sup / 4); // desperate
  const low = m.STAT.dmg(T);
  ok('last stand boosts low army', Math.abs(low - full * 1.35) < 1e-9,
    full.toFixed(2) + ' full -> ' + low.toFixed(2) + ' low');
}

/* --- PROSPECTORS: minerals on capture --- */
{
  const m = fresh(['pros']);
  const T = m.S.teams[0], Z = m.S.zones.find(z => z.owner !== 0);
  const before = T.min;
  m.S.zones.forEach(() => {});
  // drive a capture directly through the handler the sim uses
  const before2 = T.min;
  m.onCapture(Z, 0);
  ok('pros pays on capture', T.min - before2 === 30, '+' + (T.min - before2) + ' minerals');
  const c = fresh(null); const CT = c.S.teams[0], CZ = c.S.zones.find(z => z.owner !== 0);
  const cb = CT.min; c.onCapture(CZ, 0);
  ok('no capture bonus without perk', CT.min === cb, '');
}

/* --- ENTRENCHED / TIGHT / RUNNING GUN / OPTICS / DROP PODS / MARTYR:
       confirm the pk field is set as advertised (their effects are exercised
       in the battle sims; here we pin the contract) --- */
{
  const cases = [
    ['entr', 'hold', 0.5], ['tight', 'sep', 0.7], ['run', 'engSpd', 2.4],
    ['optic', 'acq', 1.12], ['drill', 'cap', 1.12], ['pods', 'podSpawn', 1],
    ['mart', 'deathDmg', 6],
  ];
  const base = fresh(null).S.teams[0].pk;
  for (const [id, field, want] of cases) {
    const p = fresh([id]).S.teams[id === 'drill' ? 0 : 0].pk;
    ok(id + ' sets pk.' + field, Math.abs(p[field] - want) < 1e-9,
      'neutral ' + base[field] + ' -> ' + p[field]);
  }
}

/* --- the invariant ADR 0006 rests on: every default is a no-op --- */
{
  const m = fresh(null);
  const pk = m.S.teams[0].pk;
  const MULT = ['dmg','rof','spd','rng','hp','spw','inc','cap','stimHp','upgCost','stimDur','hold','sep','engSpd','acq','dr'];
  const ADD = ['supAdd','killB','startMin','preDmg','preHp','regen','deathDmg','capBonus','padDmg','lastStand','podSpawn','stimFree','deathR'];
  const badM = MULT.filter(k => pk[k] !== 1);
  const badA = ADD.filter(k => pk[k] !== 0);
  ok('all multiplier defaults = 1', badM.length === 0, badM.join(',') || '');
  ok('all additive defaults = 0', badA.length === 0, badA.join(',') || '');
  const known = new Set([...MULT, ...ADD, 'convN', 'convP']);
  const unchecked = Object.keys(pk).filter(k => !known.has(k));
  ok('no unchecked pk fields', unchecked.length === 0, unchecked.join(',') || '');
}

console.log(fail ? '\nFAILURES: ' + fail : '\nALL HOOK CONTRACTS HOLD');
process.exit(fail ? 1 : 0);
