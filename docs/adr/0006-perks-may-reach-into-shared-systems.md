# Perks may reach into shared systems, guarded by no-op defaults

A Perk is allowed to add a new field to `mkPk()` and a new read-site for it anywhere in the
shared simulation — `STAT`, `fire`, `processDeaths`, `updateZones`, `onCapture`, `upgCost`,
`doStim` — on one condition: the field's default in `mkPk()` must be a mathematical no-op
(`×1` or `+0`). Every team in every mode is constructed with `pk:mkPk()`, and only the
Gauntlet's player team is ever mutated (`applyPerks`, called from `newGame` when `def.perks`
is present and the team is human). So a new field is provably inert everywhere else: Campaign,
Skirmish, Endless, Versus and the menu demo all multiply by one.

This amends the tuning fence agreed 2026-07-13, which permitted changes to `GAUNT_RUNGS`
contents, `PERKDEF` numbers and finale knobs but forbade "anything that leaks outside
Gauntlet". That wording was written when every Perk recombined the sixteen `pk` fields that
already existed, and it had begun to bite: the Gauntlet's whole purpose is repeat play, and a
pool of five unique rule-benders is exhausted in two or three runs. Restricting new Perks to
existing hooks caps them at novel *combinations* of damage, capture, defection and economy —
which is precisely the sameness the mode was suffering from. The rest of the fence stands
unchanged: run length, draft structure, and the *values* in `CFG`/`STAT`/`DIFF` remain
untouchable.

Rejected alternatives: keeping Perks inside the existing sixteen fields (safe, but it is the
constraint that caused the problem); requiring a separate ADR per new hook (the per-hook
judgement is mechanical once the no-op rule holds — the interesting decision is this one, and
repeating it fourteen times would be ceremony); dropping the fence altogether (the fence's
other halves — run length, draft structure, shared tunables — are still load-bearing, and
they are what keep Gauntlet tuning from silently re-balancing Campaign).

Guardrail: the no-op rule is only as good as its enforcement, and it is enforced by nothing in
the code — a future field defaulting to, say, `0.9` would silently re-balance every mode in
the game with no error and no failing screen. Verify it the way this change was verified: run
a fixed-seed Skirmish, Endless and grid-Campaign battle against the previous commit and
require byte-identical end state (unit counts, per-team minerals/kills/losses/upgrades, zone
ownership). Note also that a Perk reading the *victim's* `pk` rather than the actor's is
legitimate and already used (`pk.dr` in `fire`, `pk.hold` in `updateZones`) — such a field
must be a no-op in the same way, since every team is on the receiving end of one. Canonical
language in CONTEXT.md (Perk / Draft / Run / Rung).
