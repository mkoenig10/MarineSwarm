# Commendations buy cosmetics only, never power

Commendations are earned in every mode, win or lose, and can be spent on exactly one thing:
Armory tree Nodes, which grant Kit pieces and Emblems. No stat, no upgrade, no Perk, no mode
and no map is ever gated behind them. A player who has never opened the Armory tree fights
with precisely the same numbers as one who has cleared it.

This is the whole safety property of the progression system, and it is what keeps the Armory
tree out of balance discussions entirely — it extends ADR 0004 ("Kits are cosmetic only")
from the look of a marine to the act of acquiring that look. Without it, every future tuning
question about the Gauntlet, Endless or the campaign curve would have to ask "how much of
this tree does the player have?", and the answer would differ per profile with no way to
reproduce a report.

The name carries the rule. "Commendation" was chosen over Salvage, Scrip and Credits
specifically because medals buy insignia rather than firepower, so a future change that gates
a Perk behind one reads obviously wrong in prose before anyone has to check the code.
(Salvage was doubly out — `SALVAGE TEAMS` is already a Perk.)

Rejected alternatives: a currency that buys both cosmetics and a little power, the genre
default (more interesting to spend, but it makes every balance measurement profile-dependent
and permanently entangles a metagame with a roguelike that is meant to be judged on its own
curve); per-mode currencies (finer-grained pacing control, but four balances to tune and to
explain, against a single player); leaving all cosmetics free as they are today (no work at
all, but then there is nothing to progress through and the Armory has no reason to be
revisited).

Consequence: nothing in the code enforces this — the same unenforced-invariant shape as the
`mkPk()` no-op rule in ADR 0006. The check is `tools/parity.js`: a change to cosmetics or to
Commendations must leave a fixed-seed battle byte-identical. If parity goes red for an
Armory tree change, something has leaked into the simulation, and that is a bug rather than a
tuning question. Grandfathering (an existing profile keeps the Kit it already wears) and the
DEV unlock-all / reset-progression controls exist so this can be verified from either end.
