# Headless checks

Plain `node`, no dependencies, no framework — consistent with the rest of the
project. Each script stubs the DOM, seeds `Math.random`, extracts the `<script>`
block from `marine-swarm.html` and drives the game through `window.__ms`.

Run from the repo root:

```
node tools/parity.js      # HEAD vs working copy must be identical outside Gauntlet
node tools/hooks.js       # every perk hook does exactly what its text claims
node tools/gauntlet.js    # a full 8-rung run builds, picks and plays
node tools/tree.js        # buildTree: req gating, node states, connectors
node tools/profile.js     # save/load round-trip: garbage in, sane profile out
node tools/perktree.js    # the Perk tree screen: board, reveal, pick, gating
node tools/winrate.js 40  # AI-vs-AI win rate per perk (slow: ~35 min at n=40)
```

`profile.js` guards the persistence contract this codebase relies on but never
wrote down: every persisted field is validated individually and corrupt data is
ignored rather than trusted. It feeds `validProfile` unknown Armory tree node
ids, a negative balance, a fractional balance, a 200,000-entry `arm` array and a
string where the kit object belongs, and asserts what comes back is a sane
profile that is a fixed point under a JSON round-trip. It also pins
grandfathering (the Kit and Emblem a profile already wears are granted free, and
re-granted if the `arm` list ever arrives empty — so a corrupt save can never
cost a player the look they are wearing) and the Armory tree's shape, which is
what the save format has to describe: 6 lanes, 42 nodes, 6 free roots, 36
purchasable, each requiring exactly its predecessor.

It needs no simulation at all, and that is the point: an Armory tree change that
needs a win-rate sim has drifted into granting power (ADR 0008). The check that
proves it did not is `parity.js`.

`gauntlet.js` covers the run layer above `buildTree`: that a seed always deals
the same board, that each lane only ever draws its own `cat`, that uniques
never repeat within a run, that all 28 perks stay reachable across seeds, that
a greedy 8-rung run plays end to end on exactly 7 picks, and that
`validProfile` drops a run saved under the old three-card draft shape instead
of trusting it.

`tree.js` and `perktree.js` are the odd ones out. Every other check drives the
simulation and only needs a DOM that doesn't throw, so `harness.js` stubs one
with a write-only `Proxy`. Here the DOM *is* the thing under test, so both
build a hybrid instead: `getElementById` still returns the Proxy (boot code
touches hundreds of elements and only needs them to survive), while
`createElement` and `createElementNS` return small recording objects whose
classes, styles and children can be read back. `perktree.js` goes one step
further and hands real recording elements back from `getElementById` for the
four ids the Perk tree screen owns, so it can drive `showPerkTree` for real.
Two things to know if you extend either:

- The Proxy returns a truthy value for *every* property, so a `while
  (el.firstChild)` loop never terminates against it. `buildTree` clears its
  SVG with `textContent` for exactly this reason.
- Headless, no custom property resolves, so `buildTree` falls back to its
  built-in geometry constants. `tree.js` asserts a connector endpoint against
  those fallbacks, which is what pins them to the CSS (see ADR 0007).

`parity.js` is the one that matters most: ADR 0006 lets a Perk add fields read
by shared simulation code, and the only thing keeping those out of Campaign,
Skirmish, Endless and Versus is that every `mkPk()` default is a mathematical
no-op. Nothing in the game enforces that. `parity.js` catches a violation by
running fixed-seed battles against `git show HEAD:marine-swarm.html` and
requiring identical end state; `hooks.js` asserts the defaults directly.

Two traps these scripts exist to avoid, both of which produced confidently
green nonsense first time round:

- A human team with no `T.ai` never moves its command point, so its battles
  barely differ whatever you change. Always drive human teams with
  `T.ai={t:.5}; T.diff='normal'` and compare against an unperked control.
- Win rates cliff hard — a normal-AI proxy beats 2 hard foes 100% of the time
  and 3 hard foes 19%, so most scenarios sit at a ceiling or a floor where
  nothing is measurable. `winrate.js` uses 3 foes / normal / corridors, which
  lands near the middle. Even there, at n=40 only swings past roughly 20pp
  mean anything, and the proxy plays far worse than a human — treat it as a
  smoke test for broken-strong perks, not as balance.
