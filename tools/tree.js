/* buildTree — the shared tiered-lane renderer behind the Armory tree and the
   Perk tree. Everything here is pure UI logic (req gating, node state,
   connector geometry), so unlike the other checks it needs a DOM it can read
   back rather than the usual write-only Proxy stub.

   Hybrid DOM: getElementById still returns the harness Proxy (boot code
   touches hundreds of elements and only needs them to not throw), but
   createElement/createElementNS return real recording objects so assertions
   can inspect what buildTree actually built.

   Run: node tools/tree.js */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { script, anyProxy } = require('./harness');

/* ---------- minimal recording DOM ---------- */
function mkEl(tag) {
  const el = {
    tag, children: [], style: {}, attrs: {}, handlers: {}, _text: '',
    appendChild(c) { el.children.push(c); return c; },
    removeChild(c) { const i = el.children.indexOf(c); if (i >= 0) el.children.splice(i, 1); return c; },
    setAttribute(k, v) { el.attrs[k] = v; },
    getAttribute(k) { return el.attrs[k]; },
    addEventListener(t, f) { (el.handlers[t] = el.handlers[t] || []).push(f); },
    removeEventListener() {},
    get firstChild() { return el.children[0] || null; },
    /* boot code prerenders to real canvases; those only need to not throw */
    getContext: () => anyProxy(),
    getBoundingClientRect: () => ({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 }),
    focus() {}, blur() {}, remove() {}, insertBefore(c) { el.children.unshift(c); return c; },
  };
  el.classList = {
    _s: new Set(),
    add(...c) { c.forEach(x => el.classList._s.add(x)); },
    remove(...c) { c.forEach(x => el.classList._s.delete(x)); },
    toggle(c, on) { on ? el.classList._s.add(c) : el.classList._s.delete(c); },
    contains(c) { return el.classList._s.has(c); },
  };
  Object.defineProperty(el, 'textContent', {
    get() { return el._text; },
    set(v) { el._text = v; if (v === '') el.children.length = 0; },
  });
  /* buildTree sets .className on HTML nodes and setAttribute('class') on the
     SVG; both must land in the same place for assertions to see them */
  Object.defineProperty(el, 'className', {
    get() { return [...el.classList._s].join(' '); },
    set(v) { el.classList._s = new Set(String(v).split(/\s+/).filter(Boolean)); },
  });
  const setAttr = el.setAttribute;
  el.setAttribute = (k, v) => { if (k === 'class') el.className = v; else setAttr(k, v); };
  return el;
}

/* every .tnode/.tlane/path in the subtree, depth-first */
function all(el, cls, out) {
  out = out || [];
  for (const c of el.children || []) {
    if (c.classList && c.classList.contains(cls)) out.push(c);
    if (c.tag === cls) out.push(c);
    all(c, cls, out);
  }
  return out;
}

function load() {
  const html = fs.readFileSync(path.join(__dirname, '..', 'marine-swarm.html'), 'utf8');
  const timers = [];
  let tid = 1;
  const doc = new Proxy({}, {
    get(o, k) {
      if (k === 'createElement') return (t) => mkEl(t);
      if (k === 'createElementNS') return (ns, t) => mkEl(t);
      if (k === 'getElementById' || k === 'querySelector') return () => anyProxy();
      if (k === 'querySelectorAll') return () => [];
      if (k === 'addEventListener') return () => {};
      return anyProxy();
    },
  });
  const win = {
    addEventListener: () => {}, removeEventListener: () => {},
    requestAnimationFrame: () => 0,
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    /* no custom properties resolve headless -> buildTree uses its fallbacks,
       which is exactly the geometry path we want to pin down here */
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
  };
  const sandbox = {
    window: win, document: doc, navigator: { userAgent: 'node' },
    localStorage: undefined, requestAnimationFrame: () => 0,
    setTimeout: (f) => { timers.push({ id: tid, f }); return tid++; },
    clearTimeout: (id) => { const i = timers.findIndex(t => t.id === id); if (i >= 0) timers.splice(i, 1); },
    setInterval: () => 0,
    addEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    Math: Object.create(Math), console,
  };
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(script(html), sandbox, { timeout: 20000 });
  if (!win.__ms || !win.__ms.buildTree) throw new Error('window.__ms.buildTree missing');
  const fire = () => { const t = timers.splice(0); t.forEach(x => x.f()); };
  return { ms: win.__ms, fire };
}

/* ---------- assertions ---------- */
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? '  -> ' + extra : '')); }
}
function eq(name, got, want) { ok(name, got === want, 'got ' + JSON.stringify(got) + ', want ' + JSON.stringify(want)); }

/* a 3-lane x 3-tier model with linear reqs down each lane, plus one node
   whose req names a node that does not exist (the data-bug case) */
function model() {
  const lanes = [{ id: 'off', name: 'OFFENCE' }, { id: 'def', name: 'DEFENCE' }, { id: 'log', name: 'LOGISTICS' }];
  const nodes = [];
  for (const L of lanes) {
    for (let t = 0; t < 3; t++) {
      nodes.push({
        id: L.id + t, lane: L.id, tier: t, name: L.id.toUpperCase() + ' ' + t,
        req: t === 0 ? [] : [L.id + (t - 1)],
      });
    }
  }
  nodes.push({ id: 'ghost', lane: 'off', tier: 3, name: 'GHOST', req: ['does-not-exist'] });
  return { lanes, nodes };
}

const { ms, fire } = load();
const state = (el) => el.classList.contains('own') ? 'own'
  : el.classList.contains('lock') ? 'lock'
  : el.classList.contains('aff') ? 'buy' : 'open';
const tap = (el) => {
  (el.handlers.pointerdown || []).forEach(f => f({ stopPropagation() {} }));
  (el.handlers.pointerup || []).forEach(f => f({}));
};
const hold = (el) => {
  (el.handlers.pointerdown || []).forEach(f => f({ stopPropagation() {} }));
  fire();
  (el.handlers.pointerup || []).forEach(f => f({}));
};

console.log('buildTree');

/* --- structure --- */
{
  const host = mkEl('div');
  const m = model();
  ms.buildTree(host, m, { cost: () => '10' });
  const nodes = all(host, 'tnode'), lanes = all(host, 'tlane');
  eq('renders one button per node', nodes.length, m.nodes.length);
  eq('renders one label per lane', lanes.length, m.lanes.length);
  ok('host is marked .tree', host.classList.contains('tree'));
  const grid = all(host, 'tgrid')[0];
  eq('grid reserves a gutter column + one per tier',
    grid.style.gridTemplateColumns, 'var(--tgut) repeat(4,var(--tnw))');
  /* lane gutter is column 1, so tier N must land in column N+2 */
  const off0 = nodes.find(n => n.children[0]._text === 'OFF 0');
  eq('tier 0 sits in column 2', off0.style.gridColumn, 2);
  eq('lane 0 sits in row 1', off0.style.gridRow, 1);
}

/* --- gating --- */
{
  const host = mkEl('div');
  const m = model();
  const owned = new Set();
  const redraw = ms.buildTree(host, m, {
    owned: n => owned.has(n.id),
    afford: () => true,
    cost: () => '10',
  });
  const byName = {};
  for (const el of all(host, 'tnode')) byName[el.children[0]._text] = el;

  eq('tier 0 opens with no reqs', state(byName['OFF 0']), 'buy');
  eq('tier 1 is locked until its req is owned', state(byName['OFF 1']), 'lock');
  eq('tier 2 is locked', state(byName['OFF 2']), 'lock');
  eq('a req naming an absent node never opens', state(byName['GHOST']), 'lock');

  owned.add('off0'); redraw();
  eq('owned node reads own', state(byName['OFF 0']), 'own');
  eq('owned node captions OWNED', byName['OFF 0'].children[1]._text, 'OWNED');
  eq('satisfying a req opens the next tier', state(byName['OFF 1']), 'buy');
  eq('tier 2 still locked', state(byName['OFF 2']), 'lock');
  eq('other lanes unaffected', state(byName['DEF 1']), 'lock');
  eq('absent-req node still locked', state(byName['GHOST']), 'lock');

  ok('redraw reuses elements rather than rebuilding',
    all(host, 'tnode').find(n => n.children[0]._text === 'OFF 0') === byName['OFF 0']);
}

/* --- affordability --- */
{
  const host = mkEl('div');
  let rich = false;
  const redraw = ms.buildTree(host, model(), {
    owned: () => false, afford: () => rich, cost: () => '999',
  });
  const byName = {};
  for (const el of all(host, 'tnode')) byName[el.children[0]._text] = el;
  eq('unlocked but unaffordable reads open', state(byName['OFF 0']), 'open');
  eq('unaffordable node shows its cost', byName['OFF 0'].children[1]._text, '999');
  rich = true; redraw();
  eq('affordable node reads buy', state(byName['OFF 0']), 'buy');
}

/* --- interaction --- */
{
  const host = mkEl('div');
  const owned = new Set();
  const picked = [], held = [];
  let unheld = 0;
  ms.buildTree(host, model(), {
    owned: n => owned.has(n.id),
    afford: () => true,
    cost: () => '10',
    pick: n => { picked.push(n.id); owned.add(n.id); },
    hold: n => held.push(n.id),
    unhold: () => unheld++,
  });
  const byName = {};
  for (const el of all(host, 'tnode')) byName[el.children[0]._text] = el;

  tap(byName['OFF 1']);
  eq('tapping a locked node buys nothing', picked.length, 0);

  tap(byName['OFF 0']);
  eq('tapping an open node picks it', picked.join(','), 'off0');
  eq('pick repaints without an explicit redraw', state(byName['OFF 0']), 'own');
  eq('and unlocks its dependant', state(byName['OFF 1']), 'buy');

  hold(byName['OFF 2']);
  eq('holding a locked node still inspects it', held.join(','), 'off2');
  eq('hold releases cleanly', unheld, 1);
  eq('holding never buys', picked.join(','), 'off0');
}

/* --- connectors --- */
{
  const host = mkEl('div');
  const m = model();
  const owned = new Set();
  const redraw = ms.buildTree(host, m, { owned: n => owned.has(n.id), afford: () => true, cost: () => '' });
  const svg = all(host, 'tlines')[0];
  const edges = m.nodes.reduce((a, n) => a + (n.req || []).filter(r => m.nodes.some(x => x.id === r)).length, 0);
  eq('one path per resolvable req edge', all(svg, 'path').length, edges);
  eq('an edge to an absent node is skipped', all(svg, 'path').length, edges);

  const paths = all(svg, 'path');
  ok('unowned edges are drawn dim', paths.every(p => p.attrs.stroke === '#2b3a55'));
  /* geometry: fallbacks are NW104 NH56 GX34 GY12 GUT74, so tier0 spans
     x 108..212 and lane 0's centre is y 28 */
  const off01 = paths[0];
  eq('edge leaves the parent’s right edge at its vertical centre',
    off01.attrs.d.slice(0, off01.attrs.d.indexOf('H')), 'M212 28');

  owned.add('off0'); redraw();
  ok('edges out of an owned node light up',
    all(svg, 'path').some(p => p.attrs.stroke === '#35d69a'));
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
