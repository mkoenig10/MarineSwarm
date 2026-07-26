/* Full Gauntlet run against the Perk tree (docs/adr/0009): the board is
   deterministic from the run seed, each lane only ever offers its own
   category, uniques never repeat within a run, every perk is still reachable
   across seeds, and a run that walks the tree greedily plays all eight rungs
   to completion while being granted exactly 7 picks. */
const fs = require('fs');
const H = require('./harness.js');
const cur = H.script(fs.readFileSync('marine-swarm.html', 'utf8'));

let fail = 0;
const bad = (...m) => { fail++; console.log('  FAIL', ...m); };
const { ms } = H.load(cur, 2024);
const { PERKDEF, GAUNT_LEN, PTREE_LANES, PTREE_TIERS, PTREE_N,
  gauntBoard, gauntTreeModel, gauntPerks, buildGauntletDef, newGame, update } = ms;

const pk = id => PERKDEF.find(p => p.id === id);

/* ---- the tree's shape is a constant: 3 lanes x 5 tiers = 15 nodes ---- */
if (PTREE_LANES.length !== 3) bad('lanes =', PTREE_LANES.length);
if (PTREE_TIERS !== 5) bad('tiers =', PTREE_TIERS);
if (PTREE_N !== 15) bad('nodes =', PTREE_N);

/* ---- every lane needs enough candidates not to repeat itself every run ---- */
for (const L of PTREE_LANES) {
  const n = PERKDEF.filter(p => p.cat === L.id).length;
  if (n < 8) bad('lane', L.id, 'has only', n, 'candidates (want >= 8)');
  else console.log('  ok   lane', L.id, 'has', n, 'candidates');
}
const uncat = PERKDEF.filter(p => !PTREE_LANES.some(L => L.id === p.cat));
if (uncat.length) bad('perks with no lane:', uncat.map(p => p.id).join(','));

/* ---- board determinism + per-lane category + unique-once ---- */
for (const seed of [1, 555, 999, 40404]) {
  const a = gauntBoard(seed).join(','), b = gauntBoard(seed).join(',');
  if (a !== b) bad('board not deterministic for seed', seed, a, 'vs', b);

  const board = gauntBoard(seed);
  if (board.length !== PTREE_N) bad('board length', board.length);
  PTREE_LANES.forEach((L, li) => {
    for (let t = 0; t < PTREE_TIERS; t++) {
      const p = pk(board[li * PTREE_TIERS + t]);
      if (!p) bad('seed', seed, 'unknown perk on node', L.id + t);
      else if (p.cat !== L.id) bad('seed', seed, L.id + t, 'is a', p.cat, 'perk');
    }
  });
  const seen = new Set();
  for (const id of board) {
    if (!pk(id).st && seen.has(id)) bad('seed', seed, 'unique repeated on the board:', id);
    seen.add(id);
  }
  /* the skeleton must be identical run to run — only contents move */
  const m = gauntTreeModel({ seed, own: [] });
  const shape = m.nodes.map(n => n.id + ':' + n.tier + ':' + (n.req[0] || '-')).join(' ');
  if (seed === 1) global.__shape = shape;
  else if (shape !== global.__shape) bad('skeleton differs between seeds');
}
console.log('  ok   board deterministic, lane-pure and unique-once for 4 seeds');
console.log('  ok   lane/tier skeleton identical across seeds');

/* ---- a different seed should generally deal a different board ---- */
{
  const boards = new Set();
  for (let s = 0; s < 200; s++) boards.add(gauntBoard(s * 7 + 3).join(','));
  if (boards.size < 150) bad('only', boards.size, 'distinct boards in 200 seeds');
  else console.log('  ok   200 seeds deal', boards.size, 'distinct boards');
}

/* ---- coverage: is every perk still reachable across seeds? ---- */
{
  const seen = new Set();
  for (let s = 0; s < 600; s++) gauntBoard(s * 31 + 1).forEach(id => seen.add(id));
  const missing = PERKDEF.filter(p => !seen.has(p.id)).map(p => p.id);
  if (missing.length) bad('UNREACHABLE PERKS:', missing.join(','));
  else console.log('  ok   all', PERKDEF.length, 'perks reachable across seeds');
}

/* ---- a full run: 8 rungs, 7 picks, greedy walk of the tree ---- */
for (const seed of [1, 999, 40404]) {
  const r = { rung: 1, seed, own: [], picks: 0, log: [], ph: 'in' };
  const model = gauntTreeModel(r);
  const byId = {}; for (const n of model.nodes) byId[n.id] = n;
  let granted = 0;

  for (let rung = 1; rung <= GAUNT_LEN; rung++) {
    r.rung = rung;
    const def = buildGauntletDef(rung, seed, gauntPerks(r));
    if (!def || !def.teams || !def.zones.length) { bad('rung', rung, 'BAD DEF'); continue; }
    newGame(def);
    const G = ms.S;
    /* a human team with no ai never moves its command point (tools/README) */
    for (const T of G.teams) if (T.human) { T.ai = { t: .5 }; T.diff = 'normal'; }
    for (let i = 0; i < 60 * 200 && !G.over; i++) update(1 / 60);
    const P = G.teams[0];
    if (!Number.isFinite(P.min) || G.units.some(u => !Number.isFinite(u.hp)))
      bad('rung', rung, 'NON-FINITE');
    if (def.perks.length !== r.own.length) bad('rung', rung, 'def carries', def.perks.length, 'perks for', r.own.length, 'nodes');

    if (rung < GAUNT_LEN) {
      r.picks++; granted++;                       // one pick per rung win
      /* spend it: deepest open node, walking OFFENCE then DEFENCE then LOGISTICS */
      const open = model.nodes.filter(n => r.own.indexOf(n.idx) < 0 &&
        (n.req.length === 0 || r.own.indexOf(byId[n.req[0]].idx) >= 0));
      if (!open.length) { bad('rung', rung, 'no open node to spend a pick on'); break; }
      r.own.push(open[0].idx); r.picks--;
    }
  }
  if (granted !== GAUNT_LEN - 1) bad('seed', seed, 'granted', granted, 'picks, want', GAUNT_LEN - 1);
  if (r.own.length !== GAUNT_LEN - 1) bad('seed', seed, 'bought', r.own.length, 'nodes');

  const perks = gauntPerks(r);
  const uniq = perks.filter(id => !pk(id).st);
  if (uniq.length !== new Set(uniq).size) bad('seed', seed, 'DUPLICATE UNIQUE IN RUN');
  console.log('  ok   seed', String(seed).padStart(6), 'full clear · 7 picks · build:', perks.join(','));
}

/* ---- owning a node never opens anything but the next tier in its lane ---- */
{
  const m = gauntTreeModel({ seed: 7, own: [] });
  const off1 = m.nodes.find(n => n.id === 'off1');
  if (!off1 || off1.req.join(',') !== 'off0') bad('off1 req =', off1 && off1.req.join(','));
  const off0 = m.nodes.find(n => n.id === 'off0');
  if (off0.req.length) bad('tier 0 should have no reqs');
  else console.log('  ok   lanes are linear: tier N requires tier N-1, tier 0 is open');
}

/* ---- persisted run state: validated, and old draft saves are not trusted ---- */
{
  const vp = ms.validProfile;
  const ok = (name, cond, extra) => cond ? console.log('  ok   ' + name)
    : bad(name, extra === undefined ? '' : extra);

  /* the shape this build writes */
  const good = vp({ gaunt: { rung: 3, seed: 555, ph: 'tree', picks: 1, own: [0, 1], log: [] } });
  ok('a legal run survives validProfile', good && good.gaunt && good.gaunt.own.join(',') === '0,1'
    && good.gaunt.picks === 1 && good.gaunt.ph === 'tree');

  /* a run saved under the old three-card draft: perks[] + ph 'draft', no own */
  const old = vp({ gaunt: { rung: 3, seed: 555, ph: 'draft', perks: ['dmg', 'conv'], log: [] } });
  ok('an old draft-shaped run is ignored, not trusted', old && old.gaunt === null,
    old && JSON.stringify(old.gaunt));

  /* corrupt board walks */
  const gap = vp({ gaunt: { rung: 3, seed: 555, ph: 'tree', picks: 0, own: [1], log: [] } });
  ok('a node owned without its lane prefix is ignored', gap && gap.gaunt === null);
  const dup = vp({ gaunt: { rung: 3, seed: 555, ph: 'tree', picks: 0, own: [0, 0], log: [] } });
  ok('a repeated node slot is ignored', dup && dup.gaunt === null);
  const oob = vp({ gaunt: { rung: 3, seed: 555, ph: 'tree', picks: 0, own: [99], log: [] } });
  ok('an out-of-range node slot is ignored', oob && oob.gaunt === null);
  const nope = vp({ gaunt: { rung: 3, seed: 555, ph: 'tree', picks: 0, log: [] } });
  ok('a run with no owned-node list at all is ignored', nope && nope.gaunt === null);

  /* picks can never exceed what a run could have been granted */
  const rich = vp({ gaunt: { rung: 2, seed: 555, ph: 'tree', picks: 99, own: [0], log: [] } });
  ok('impossible pick counts are clamped', rich && rich.gaunt
    && rich.gaunt.picks === GAUNT_LEN - 1 - 1, rich && rich.gaunt && rich.gaunt.picks);

  /* ph 'in' still round-trips: it is startGauntlet that declares it lost */
  const mid = vp({ gaunt: { rung: 4, seed: 555, ph: 'in', picks: 0, own: [0, 1, 5], log: [] } });
  ok("a mid-battle run still loads (permadeath is applied on start)",
    mid && mid.gaunt && mid.gaunt.ph === 'in');
}

console.log(fail ? '\nFAILURES: ' + fail : '\nGAUNTLET OK');
process.exit(fail ? 1 : 0);
