# The Perk tree replaces the Draft

Winning a Gauntlet Rung no longer offers three Perk cards to choose between. It grants one
Pick, spent on any open Node of the Perk tree — three themed Lanes (offence, defence,
logistics) five Tiers deep, fifteen Nodes, of which a full clear buys seven. The Lane
skeleton is identical in every Run so it can be learned; which Perk sits on each Node is
drawn from the Run seed via `SRND`, so the routes stay fresh. The whole board is revealed at
Run start.

The Draft was a fair three-card choice with no foresight: you could not plan, only react, and
after ADR 0006 grew the pool to 28 Perks a Run showed you at most a quarter of it in
unconnected fragments. A tree earns its keep only if you can see far enough ahead to commit
to a route, which is why full reveal is part of this decision and not a separate one — a
fogged tree is a Draft with extra steps. Full reveal also makes `GAUNT.run.log` debriefs
readable for tuning: known gap #8 says these Perks are verified safe but not balanced, and
tuning them needs to know what build was *intended*, not just what was taken.

Lanes carry a theme for the same reason. `PERKDEF` gains a `cat` field and each Node draws
from its Lane's category, so choosing a Lane means something before its contents are read.
Without it the fixed skeleton conveys nothing and a route is a guess.

This changes the draft structure, which the tuning fence agreed 2026-07-13 (amended
2026-07-25, see ADR 0006 and CLAUDE.md) had listed as off-limits alongside run length and the
values in `CFG`/`STAT`/`DIFF`. That clause is hereby amended for this change only: the fence's
purpose was to stop Gauntlet tuning silently re-balancing other modes, and the Perk tree is
Gauntlet-only by construction — every team still gets a neutral `pk`, and the `mkPk()` no-op
invariant is untouched and still unenforced. Run length (`GAUNT_LEN` 8) and the shared
tunables remain off-limits.

Rejected alternatives: keeping the Draft but drawing its three offers only from reachable
Nodes (smallest change and keeps `scrDraft` intact, but the player never sees the map, so the
tree does almost no work); a Draft *and* a tree spent on a separate in-Run currency (most
content per Run, but a third currency and two progression systems inside eight battles, in a
mode whose selling point is zero config); fog of war on the deeper Tiers (more discovery per
Run, but it removes the foresight that justified replacing the Draft at all).

Consequence: "Draft" is retired as a term — CONTEXT.md now defines Pick, Perk tree, Lane,
Tier and Node instead. A reader will find `Draft`, `scrDraft`, `gauntOffers` and
`showDraft` throughout the history and in older ADRs; that is this document's job to explain.
Runs saved mid-Draft under the old shape must be handled by `validProfile` the way every
other persisted field is — invalid state is ignored rather than trusted.
