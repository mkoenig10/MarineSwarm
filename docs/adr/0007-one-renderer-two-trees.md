# One renderer serves both trees

The Armory tree and the Perk tree have nothing in common as domain concepts — one is
permanent, profile-wide and cosmetic, the other run-scoped, seeded and powerful — but they
are the same picture: Nodes in Lanes and Tiers, opened by owning what they require. They
share a single `buildTree(host,model,opts)` and a single block of CSS. The renderer knows
about neither tree: the caller passes the Nodes and four predicates (`owned`, `afford`,
`cost`, `pick`), so nothing about Commendations, Kits, Perks or Runs is reachable from
inside it.

This is deliberately *not* a shared abstraction over the two mechanisms — it is a shared
abstraction over the two **pictures**, and the distinction is what keeps the arrangement
safe. `buildTree` can never leak Gauntlet power into cosmetics or vice versa, because it
cannot name either. The naming follows: both are Trees in CONTEXT.md, but "the tree" alone
is never a valid term.

The renderer was built and merged on its own, ahead of both trees, so the two could then be
implemented in parallel without a code dependency between them. That is also why it landed
as unreferenced code for one commit — `tools/parity.js` was the check that this was
genuinely inert, and it stayed green.

Rejected alternatives: two independent renderers (maximum parallelism and zero coupling, but
two hand-maintained tiered-column layouts in a single-file game, near-certain to drift apart
visually); one literal mechanism with a `scope` flag driving both cosmetic unlocks and Perk
drafting off one table (least code, but it couples the cosmetic-only guarantee of ADR 0008 to
the power-granting Gauntlet path, which is exactly the wall ADR 0004 put up); a layout-only
primitive with each tree drawing its own connectors (the connector geometry is the fiddly
part, so this shares the easy half and duplicates the hard half).

Consequence: the connector endpoints are computed in JS from the same geometry the CSS grid
lays out, so the custom properties on `.tree` (`--tnw`/`--tnh`/`--tgx`/`--tgy`/`--tgut`) and
the fallback constants in `buildTree`'s `lines()` must be changed together. Change one and
the lines quietly miss the nodes — including in the `max-height:520px` landscape media query,
which overrides four of the five. `tools/tree.js` pins the fallback geometry.
