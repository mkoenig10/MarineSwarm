/* shared headless harness: stub the DOM, seed Math.random, expose window.__ms */
const vm = require('vm');

function anyProxy() {
  const t = function () { return anyProxy(); };
  return new Proxy(t, {
    get(o, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === 'length') return 0;
      return anyProxy();
    },
    set() { return true; },
    apply() { return anyProxy(); },
    has() { return true; },
  });
}

function load(src, seed) {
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
      return anyProxy();
    },
  });
  const win = {
    addEventListener: () => {}, removeEventListener: () => {},
    requestAnimationFrame: () => 0,
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    getComputedStyle: () => anyProxy(),
  };
  const sandbox = {
    window: win, document: doc, navigator: { userAgent: 'node' },
    localStorage: undefined, requestAnimationFrame: () => 0,
    setTimeout: () => 0, setInterval: () => 0, clearTimeout: () => 0,
    addEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    Math: Object.create(Math), console,
  };
  sandbox.Math.random = rand;
  sandbox.globalThis = sandbox;
  sandbox.self = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { timeout: 20000 });
  if (!win.__ms) throw new Error('window.__ms missing');
  return { ms: win.__ms };
}

const script = (html) => {
  const m = html.match(/<script>([\s\S]*?)<\/script>\s*<\/body>/) || html.match(/<script>([\s\S]*)<\/script>/);
  return m[1];
};

module.exports = { load, script, anyProxy };
