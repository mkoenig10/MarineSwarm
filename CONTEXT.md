# Marine Swarm — Zone Command

Single-file HTML5 swarm-RTS: Liquid-Swarm-style army movement plus beacon capture and per-team upgrades. This glossary pins the language for the game's concepts.

## Language

### HUD

**HUD**:
The DOM overlay shown during play — topbar, upgrade trays, hint box, tooltip, toasts. Distinct from in-world canvas indicators (zone rings, command-point marker), which are not part of the HUD.
_Avoid_: overlay, UI (too broad — UI includes menu screens)

**Topbar**:
The strip across the top of the HUD showing minerals, supply, zones held, the objective, and the pause/sound buttons.

**Tray**:
The row of upgrade buttons at the bottom of the HUD in solo modes (campaign/skirmish).
_Avoid_: toolbar, dock

**Side tray**:
The narrow vertical upgrade column on each screen half in Versus mode (icon-only, 4 upgrades per player).

**Upgrade button**:
One purchasable upgrade in a tray: icon, label (solo only), level pips, and cost. Buying happens on tap; holding opens the hold-tooltip instead.
_Avoid_: ub (code class name, not spoken language)

**Icon**:
A flat single-color glyph standing in for a mode, stat, or control — on mode buttons, topbar readouts, upgrade buttons and corner buttons. Icons take their color from the text around them and carry no team identity. Distinct from an Emblem, which is a player's insignia.
_Avoid_: glyph, symbol, logo

**Hold-tooltip**:
The inspection panel opened by holding an upgrade button ~420ms: shows the upgrade's description and NOW → NEXT values without buying.

**Affordability pulse**:
A one-shot glow on an upgrade button at the moment it first becomes affordable. Fires once per affordability flip, never loops.

**Hotkey**:
The keyboard key printed on a tray button that triggers it — number-row keys buy upgrades, Space/Enter fire Stim. Same mapping philosophy in every mode.
_Avoid_: shortcut, keybind

**Supply-capped**:
The state where a team's unit count has reached its supply value, halting reinforcements. Surfaced in the topbar by color (amber near cap, red at cap).

**Play band**:
The viewport strip between the topbar and the tray. The battlefield fills exactly this band, so no pad, cell, or marine is ever hidden under (or untappable through) HUD chrome. The menu's background battle ignores it (no HUD), and Versus insets only the top (its side trays overlay the flanks).
_Avoid_: safe area (that's the device notch inset), viewport (the band is smaller)

**Rotate gate**:
The full-screen "rotate to landscape" cover shown on phone-sized screens in portrait. The game is landscape-only on phones; tablets and desktops are never gated.
_Avoid_: orientation lock (nothing is locked — the player rotates)

**Side panel**:
An infographic column beside a screen's central button column — the pause screen's Field Stats and the end screen's battle stats and run debrief — so reading material never adds rows to (or pushes off) the buttons.

### Game

**Profile**:
A local, per-device player identity: name, profile color, and emblem, plus that player's campaign progress, Battle Rules, and match setup. No account, no login — profiles live in this browser's storage only. The last-used profile is auto-selected at boot; the menu chip switches it. Internal term only — the player-facing name for this identity and its hub screen is Commander.
_Avoid_: account, login, user (nothing is authenticated)

**Commander screen**:
The player-facing hub consolidating a profile's identity (name, color, emblem), Armory access, and best records. "Commander" is the player-facing word for what the code and this glossary call a Profile.
_Avoid_: profile screen (in player-facing text), account page

**Profile color**:
The palette color a profile chooses; it becomes that player's team color in every mode. A scripted foe holding the same color is remapped to the first unused palette color.

**Emblem**:
A procedurally drawn insignia chosen per profile, rendered in the profile color. Appears on the menu chip, profile and end screens, Versus headers, and faintly on the owner's command-point beacon and home pad. An Emblem identifies a player; an Icon labels a thing.
_Avoid_: avatar, logo — and never "icon" for an Emblem (Icon is its own term)

**Armory**:
The customization screen: a live top-down viewer of one of your marines plus the pickers that assemble your Kit. Opened from the main menu.
_Avoid_: locker, barracks

**Kit**:
A profile's saved cosmetic ensemble — helmet, pauldrons, pack, weapon, and secondary color — worn by every marine in that player's army in every mode. Purely cosmetic: a kitted marine and a stock marine fight identically. Non-player forces always wear the stock look.
_Avoid_: loadout (implies stat trade-offs), skin

**Stock look**:
The default marine appearance — the Kit every marine wears before customization, and the permanent dress of AI foes, the Horde, and Versus P2.

**Secondary color**:
The Kit's armor tone, painted on the suit's parts that team color doesn't claim. Chosen from its own palette of tones deliberately distinct from the six team colors, so a Kit can never impersonate an enemy team.
_Avoid_: trim, accent (both undersell it), team color (that stays the profile color)

**Reinforce**:
The upgrade that shortens the spawn interval — faster arrivals, same army ceiling.
_Avoid_: spawn rate (in player-facing text)

**Supply**:
The upgrade (and stat) that raises the maximum army size.
_Avoid_: cap, pop

**Ability**:
An activatable power with a per-use price, triggered in the moment. Distinct from an upgrade, which is a permanent stat purchase. Stimpack is the first ability.

**Stimpack**:
The one-time expensive unlock a team buys to gain the Stim ability. Until bought, its tray button shows the purchase; after, it becomes the activation button.
_Avoid_: stim upgrade (it is an ability unlock, not a stat level)

**Stim**:
The army-wide activation of Stimpack: every living marine trades a fixed slice of health (never lethal) for a burst of attack speed and move speed. Cannot be re-fired while a stim is active — spent health is the only other limiter.
_Avoid_: adrenaline, boost

**Command point**:
The per-team location units flow toward, driven by pointer or keys.
_Avoid_: cursor, target point

**Pad**:
A circular capturable beacon on the battlefield. Mines minerals and reinforces marines for its owner; captured by net unit advantage standing on it. Big pads mine double and reinforce faster.
_Avoid_: zone, beacon (zone survives only in code identifiers and the game's subtitle)

**Cell**:
One square of grid territory on a Grid battlefield. Behaves as a scaled-down pad — mines and reinforces for its owner, painted in the owner's color. Uniform: no big cells.
_Avoid_: zone, sector, tile

**Endless**:
The survival mode: one player defends against escalating Waves of the Horde on a single dedicated map, under standard rules, until their army is wiped. A run lasts one sitting; the score is the wave number reached, and each profile keeps its best.
_Avoid_: survival, horde mode (Horde names the enemy, not the mode)

**Horde**:
The enemy force in Endless. Not a rival player: it has no economy and gains nothing from ground it takes — it exists only as Waves, growing in numbers and combat strength as the run goes on. Its marines can still defect to the player (and absorb strays) like any other team's.
_Avoid_: wave team, foe (foes are the symmetric AIs of Campaign/Skirmish)

**Wave**:
One discrete Horde assault: a group of marines arriving together from a single battlefield edge, announced during the preceding Lull with its direction. Each wave is bigger and stronger than the last. A wave ends when its marines are dead or defected — or, past a time limit, its stragglers are folded into the next wave.

**Lull**:
The guaranteed breathing period between waves — the window to retake pads, mine, and buy upgrades before the next assault is announced.
_Avoid_: intermission, downtime

**Denial capture**:
What happens when the Horde takes a pad: the pad stops working for the player but never works for the Horde — no mining, no reinforcement. Taking ground in Endless only ever starves the defender.

**Best wave**:
A profile's Endless record: the highest wave number that profile has reached.
_Avoid_: high score

**Gauntlet**:
The roguelike mode: a fixed ladder of procedurally generated battles climbed one Run at a time. Winning the Finale wins the run; any loss — or abandoning a battle in progress — ends it.
_Avoid_: run mode, roguelike mode

**Run**:
One attempt at the Gauntlet, from rung 1 to victory or death. Resumable between battles; each profile keeps its record (runs won, deepest rung).

**Rung**:
One battle's slot on the Gauntlet ladder. Each rung's difficulty budget buys the battle's foes, map, and modifiers — higher rungs, richer budgets.
_Avoid_: level, stage, floor

**Perk**:
A run-long modifier bought with a Pick from the Perk tree — the Gauntlet build. Distinct from an upgrade (permanent stat bought per battle) and an ability (activated per use, priced). A **stat perk** scales a number and stacks if a second Node offers it again; the number need not be one of the seven upgrade stats — healing rate, damage taken and target-acquisition range are stat perks too. A **rule-bending perk** changes how a rule works rather than what a number is, and appears at most once in a Run. Every Perk belongs to one Lane's theme — offence, defence or logistics — which is what makes committing to a Lane mean something. Perks apply to the player's team alone; every other team carries a neutral set that changes nothing.
_Avoid_: relic, boon, trait

**Finale**:
The Gauntlet's last rung. Winning it wins the run.
_Avoid_: boss (nothing is a single boss unit)

**Grid**:
A battlefield fully tiled with cells instead of dotted with pads — a Skirmish map type and the board of select campaign missions. Territory painting replaces discrete beacon capture; a match still ends by elimination.
_Avoid_: zone control (the inspiration, not the feature name)

### Trees

**Tree**:
A screen of purchasable Nodes laid out in Lanes and Tiers, where a Node opens only once the Nodes it requires are owned. There are exactly two: the Armory tree and the Perk tree. They share a look and a renderer but nothing else — one is permanent and cosmetic, the other run-scoped and powerful.
_Avoid_: skill tree, tech tree (neither is a tree of skills or of technology)

**Node**:
One purchasable entry in a Tree: a name, a price, and the Nodes it requires.
_Avoid_: unlock (that's the act, not the thing), talent, perk (a Perk is what a Perk tree Node *contains*)

**Lane**:
One row of a Tree, grouping Nodes that belong together — a Kit slot in the Armory tree, a category of Perk in the Perk tree.
_Avoid_: branch, path, track

**Tier**:
One column of a Tree. Depth, not power: a later Tier costs more and sits behind more requirements, but a Tier-5 Node is not inherently stronger than a Tier-1 one.
_Avoid_: level, rank, row (rows are Lanes)

**Armory tree**:
The permanent, profile-wide Tree that unlocks cosmetics and nothing else, bought with Commendations. Lives on the Commander screen. A profile keeps what it buys forever, across every mode and every run.
_Avoid_: cosmetic tree, unlock tree

**Perk tree**:
The Tree drafted through during a single Gauntlet Run. Its shape is the same every Run, but which Perk sits on each Node is drawn fresh from the Run's seed, and the whole board is visible from the start so a route can be planned. Discarded when the Run ends.
_Avoid_: perk board, draft tree

**Pick**:
The single spend earned by winning a Rung, used on one open Node of the Perk tree. Picks are not saved, banked, or carried between Runs.
_Avoid_: point, pick-up, draft (a Draft was the older three-card choice this replaces)

**Commendation**:
The currency earned for playing, in every mode, win or lose. Spent only on Armory tree Nodes — a Commendation buys how a marine looks and never what it can do. Kept per profile, forever.
_Avoid_: credits, salvage (SALVAGE TEAMS is a Perk), scrap, XP — and never "minerals", which is the in-battle economy and unrelated 