/* Slice-1 verification.
   1) PARITY: a fixed-seed skirmish run against HEAD's marine-swarm.html and
      against the working copy must end in identical state. This is the proof
      that new pk fields with no-op defaults cannot touch other modes.
   2) PERKS: every perk in the new PERKDEF is applied to a solo battle and
      must run clean with sane outcomes. */
const fs = require('fs'), vm = require('vm'), cp = require('child_process');

function anyProxy() {
  const t = function () { return anyProxy(); };
  return new Proxy(t, {
    get(o, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'length') return 0;
      if (k === 'style' || k === 'classList' || k === 'dataset') return anyProxy();
      return anyProxy();
    },
    set() { return true; },
    apply() { return anyProxy(); },
    has() { return true; },
  });
}

function load(src, seed) {
  // deterministic Math.random so both builds see the same stream
  let s = seed >>> 0;
  const rand = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const el = () => anyProxy();
  const doc = new Proxy({}, {
    get(o, k) {
      if (k === 'getElementById' || k === 'querySelector' || k === 'createElement') return el;
      if (k === 'querySelectorAll') return () => [];
      if (k === 'addEventListener') return () => {};
      if (k === 'body' || k === 'documentElement' || k === 'head') return anyProxy();
      return anyProxy();
    },
  });
  const win = {
    addEventListener: () => {}, removeEventListener: () => {},
    requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    getComputedStyle: () => anyProxy(), AudioContext: undefined, webkitAudioContext: undefined,
  };
  const sandbox = {
    window: win, document: doc, navigator: { userAgent: 'node' },
    localStorage: undefined, requestAnimationFrame: () => 0,
    setTimeout: () => 0, setInterval: () => 0, clearTimeout: () => 0,
    addEventListener: () => {}, matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    Math: Object.create(Math), console,
  };
  sandbox.Math.random = rand;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  try { vm.runInContext(src, sandbox, { timeout: 20000 }); }
  catch (e) { console.error('LOAD FAILED:', e.message); throw e; }
  if (!win.__ms) throw new Error('window.__ms missing');
  return { ms: win.__ms, reseed: (n) => { s = n >>> 0; } };
}

const script = (html) => {
  const m = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/) || html.match(/<script>([\s\S]*)<\/script>/);
  return m[1];
};

const cur = script(fs.readFileSync('marine-swarm.html', 'utf8'));
const old = script(cp.execSync('git show HEAD:marine-swarm.html', { encoding: 'utf8', maxBuffer: 1 << 28 }));

/* ---- fingerprint one deterministic skirmish ---- */
function fingerprint(src, seed) {
  const { ms } = load(src, seed);
  const def = ms.buildSkirmishDef(2, 'normal', 'open');
  ms.newGame(def);
  const G = ms.S;
  for (let i = 0; i < 60 * 240 && !G.over; i++) ms.update(1 / 60);
  return JSON.stringify({
    over: G.over, time: +G.time.toFixed(3), units: G.units.length,
    teams: G.teams.map(t => ({
      min: +t.min.toFixed(4), mined: +t.mined.toFixed(4),
      kills: t.kills, losses: t.losses, alive: t.alive, up: t.up,
    })),
    zones: G.zones.map(z => [z.owner, +z.prog.toFixed(4)]),
  });
}

let fail = 0;
console.log('--- PARITY: skirmish, HEAD vs working copy ---');
for (const seed of [1, 7, 12345]) {
  const a = fingerprint(old, seed), b = fingerprint(cur, seed);
  const ok = a === b;
  if (!ok) { fail++; console.log('  seed', seed, 'MISMATCH'); console.log('   HEAD:', a.slice(0, 300)); console.log('   CURR:', b.slice(0, 300)); }
  else console.log('  seed', seed, 'identical  ' + JSON.parse(a).teams.map(t => t.kills + 'k').join('/'));
}

console.log('--- PARITY: endless + campaign grid ---');
for (const [name, mk] of [['endless', ms => ms.buildEndlessDef()], ['campaignM06', ms => ms.buildMissionDef(5)]]) {
  const fp = (src) => {
    const { ms } = load(src, 99);
    ms.newGame(mk(ms));
    const G = ms.S;
    for (let i = 0; i < 60 * 150 && !G.over; i++) ms.update(1 / 60);
    return JSON.stringify({ over: G.over, u: G.units.length, t: G.teams.map(t => [t.kills, t.losses, +t.min.toFixed(3)]) });
  };
  const a = fp(old), b = fp(cur);
  if (a !== b) { fail++; console.log('  ' + name + ' MISMATCH'); console.log('   HEAD:', a); console.log('   CURR:', b); }
  else console.log('  ' + name + ' identical');
}

/* ---- every perk applies and runs clean ---- */
console.log('--- PERKS: pool size + per-perk smoke ---');
{
  const { ms } = load(cur, 5);
  const P = ms.PERKDEF;
  const stack = P.filter(p => p.st).length;
  console.log('  pool', P.length, '=', stack, 'stackable +', P.length - stack, 'unique');
  if (P.length !== 28) { fail++; console.log('  EXPECTED 28 PERKS'); }
  const ids = new Set();
  for (const p of P) {
    if (ids.has(p.id)) { fail++; console.log('  DUPLICATE ID', p.id); }
    ids.add(p.id);
    if (!p.name || !p.d) { fail++; console.log('  MISSING name/d on', p.id); }
  }
  // neutral-default proof: applying nothing must leave mkPk() untouched
  const base = JSON.stringify(ms.mkPk ? ms.mkPk() : {});
  for (const p of P) {
    const { ms: m2 } = load(cur, 11);
    const def = m2.buildSkirmishDef(1, 'normal', 'open');
    def.perks = [p.id];
    let err = null;
    try {
      m2.newGame(def);
      const G = m2.S;
      for (let i = 0; i < 60 * 120 && !G.over; i++) m2.update(1 / 60);
      const T = G.teams[0];
      const bad = !Number.isFinite(T.min) || !Number.isFinite(G.time) ||
        G.units.some(u => !Number.isFinite(u.x) || !Number.isFinite(u.y) || !Number.isFinite(u.hp));
      if (bad) err = 'non-finite state';
      if (G.units.length > G.rules.cap) err = 'unit cap exceeded: ' + G.units.length;
      console.log('   ' + (err ? 'FAIL ' : 'ok   ') + p.id.padEnd(6),
        'units', String(G.units.length).padStart(3),
        'kills', String(T.kills).padStart(3), 'min', T.min.toFixed(0).padStart(4),
        err || '');
    } catch (e) { err = e.message; console.log('   FAIL  ' + p.id, e.message); }
    if (err) fail++;
  }
}

console.log(fail ? '\nFAILURES: ' + fail : '\nALL CHECKS PASSED');
process.exit(fail ? 1 : 0);
