# Marine Swarm — Zone Command · Handoff

Single-file HTML5 swarm-RTS. Everything (HTML/CSS/JS) lives in one file:
`marine-swarm.html`. No build step, no dependencies — open it in a browser
or serve it statically.

## Concept
Liquid-Swarm-style movement (whole army flows to your finger/cursor) +
StarCraft marine units + SC2 arcade "Zone Control" style beacon capture
and per-team upgrades (damage/rof/speed/range/armor/reinforce/supply).

## Modes
- **Campaign** — 11 scripted missions (`MISSIONS` array), sequential unlock
  (`unlocked`, persisted — see item 1 below). Two are grid missions
  (`m.grid` flag, built by `buildGridMissionDef`): M06 "SECTOR PAINT"
  (grid intro, 1 normal foe) and M10 "RECLAMATION" (2 hard foes who
  pre-own `m.foesOwn` of the board width from the right, split
  top/bottom — the region is computed at build time because cell indices
  depend on screen aspect). Campaign cards/briefs show a "▦ GRID" tag.
  Note for sims: AI-vs-AI grid battles seesaw — RECLAMATION can run
  several hundred sim-seconds before elimination; that's expected.
- **Skirmish** — 1–5 AI foes, 4 difficulties, 4 map types (open/corridors/
  scatter/grid), fully driven by `RULES`/`RULEDEF` custom battle rules.
  **Grid** is an SC2 "Zone Control"-style territory mode: the battlefield
  is fully tiled with uniform cells that are pad objects in `S.zones`
  (`Z.cell` flag) with income weight `Z.w` and spawn-interval mult `Z.sm`
  scaled so the whole grid ≈ `CFG.gridPadEq` pads. Free capture (no
  adjacency rule), one home cell per team, elim win condition, no big
  cells/walls. `S.grid` holds `{gw,gh,cw,ch}`; `statsPass` uses O(1)
  cell indexing instead of the per-zone distance loop. Language + why:
  CONTEXT.md (Pad/Cell/Grid) and `docs/adr/0001-grid-reuses-pad-pipeline.md`.
- **Endless** — survival mode (see `docs/adr/0002-horde-reuses-team-pipeline.md`
  and CONTEXT.md: Endless/Horde/Wave/Lull/Denial capture/Best wave). One
  dedicated map (`buildEndlessDef`: big home pad center + 6-pad ring), always
  `RULE_DEFAULT`, zero config. The **Horde** is team index 1 (`T.horde`,
  `S.horde`), a normal team with no home pad/units at start; a **wave
  director** (`S.ev` `{wave,state,t,dir,maxT}`, driven by `waveDirector` in
  `update`, tunables in `EV_CFG`) spawns discrete waves from one telegraphed
  edge (`spawnWave`, size = `waveSize(n)`, +1 combat upgrade level per wave
  via `hordeUpg` cycling `EV_CFG.hordeUps`). Denial capture: Horde-owned
  pads never mine or deploy (guards in `updateZones`); Horde exempt from
  elimination in `checkEnd`; no Horde stim. Lull is clear-triggered with a
  `waveMax` straggler guard. Lose = player elimination; score = wave
  reached, persisted per profile as `endlessBest` (shown on the Commander
  screen). Waves silently shrink at `rules.cap` — by design.
- **Gauntlet** — roguelike run mode (see `docs/adr/0003-gauntlet-reuses-
  skirmish-pipeline.md`, `docs/adr/0009-perk-tree-replaces-the-draft.md` and
  CONTEXT.md: Gauntlet/Run/Rung/Perk/Perk tree/Pick/Finale).
  A **Run** = `GAUNT_LEN` (8) battles: rungs 1–7 are ordinary skirmish defs
  picked from the `GAUNT_RUNGS` budget table (foes/diff/map choices), rung 8
  (**Finale**) reuses the RECLAMATION-style grid `foesOwn` setup. Fully
  deterministic from one seed: `SRND` (scoped override inside `rnd()`) is set
  by `buildGauntletDef` during def building only; the run's Perk tree board
  comes from `gauntBoard(seed)`. Winning a rung grants one **Pick**, spent on
  the **Perk tree** (`scrPerks`/`showPerkTree`, rendered by the shared
  `buildTree`): 3 lanes (OFFENCE/DEFENCE/LOGISTICS, `PTREE_LANES`) × 5 tiers
  = 15 nodes, each node requiring the one before it in its lane, so a full
  clear buys 7 of the 15 — one lane plus a dip into another. The lane/tier
  skeleton is identical in every run so it can be learned; which **Perk**
  (`PERKDEF`, 28 entries: 13 stackable stat perks + 15 unique rule-benders,
  each tagged `cat:'off'|'def'|'log'`) sits on each node is drawn from the run
  seed, and each node draws only from its lane's category (9 off / 10 def /
  9 log — SERVO LEGS, VETERAN CADRE and DROP PODS are counted defensive to
  keep the thin lane above 8 candidates). The **whole board is revealed at run
  start** — locked nodes still inspect on hold — because a fogged tree is a
  draft with extra steps and full reveal is what makes `GAUNT.run.log`
  debriefs readable for tuning. Perks apply to the player team only via `T.pk`
  modifiers (`mkPk`/`applyPerks`) — every team gets a neutral `pk`, and
  `STAT`, income, kill bounty, capture rate, absorb, stim cost/duration,
  upgrade price, out-of-combat regen, damage taken, separation radius,
  fire-while-moving speed, target-acquisition range, capture defense,
  capture bounty, death detonation and reinforcement drop point all read it.
  **Every `mkPk()` default must be a mathematical no-op** (`×1`/`+0`) — that
  invariant is the only thing keeping Gauntlet-only perks out of the other
  modes, and nothing in the code enforces it (see
  `docs/adr/0006-perks-may-reach-into-shared-systems.md`). `pkDmgCond`
  folds the two conditional damage perks (pads held, low army) into
  `STAT.dmg`; `pk.dr` and `pk.hold` are read off the *victim*/*defender*
  rather than the actor. Always `RULE_DEFAULT`, zero config, solo only. Permadeath: any loss
  ends the run, **abandoning a battle = losing it** (pause-quit forfeits;
  Restart/Retry buttons hidden; a run saved with `ph:'in'` is declared lost
  on next Gauntlet start — the only resume point is `ph:'tree'`). Working
  state `GAUNT{run,wins,best}`, run = `{rung,seed,ph,picks,own,log}` where
  `own` holds Perk tree node slots and the board itself is re-derived from
  `seed` rather than stored, persisted per profile (`gaunt`/`gauntWins`/
  `gauntBest`, validated in `validProfile`: node slots must exist, be unique
  and have their whole lane prefix owned, `picks` is clamped to what a run
  could have been granted, and a run saved under the old draft shape has no
  `own` so it is dropped rather than trusted); best
  rung + full clears shown on the Commander screen; the menu button only
  carries a `· Resume Rn` suffix for a live run (`syncGauntBtn`). **Run debrief** (playtest telemetry for
  tuning, nothing reads it): `gauntLogRung` pushes one entry per rung fought
  onto `GAUNT.run.log` (map, clear time, losses, army low-point via
  `S.runLow`, 10s grace); shown on the end screen (`gauntDebriefHtml` via
  `gauntLast`) and live in Field Stats. Log persists with the run and is
  sanitized in `validProfile`. Tuning fence agreed with the owner
  (2026-07-13, amended 2026-07-25): adjust `GAUNT_RUNGS` contents, `PERKDEF`
  entries and numbers, finale knobs; new `pk` fields and their shared
  read-sites are allowed **provided the `mkPk()` default is a no-op**
  (ADR 0006). Amended again 2026-07-25 by
  `docs/adr/0009-perk-tree-replaces-the-draft.md`, which replaced the Draft
  with the **Perk tree** — draft structure is no longer off-limits, but the
  amendment is specific to that change. Still off-limits: run length and the
  *values* in `CFG`/`STAT`/`DIFF`. Target curve: rungs 1–2 near-
  guaranteed, typical runs die at 3–5, finale clearly hardest, full clear
  ~25–35 min, no rung past ~7 min. Note for sims: the AI-vs-AI grid-finale
  seesaw applies here too, and a hard-AI proxy only wins ~65% of rung 1 —
  that's baseline AI-vs-AI variance (measured identical on plain skirmish),
  not a Gauntlet bug; humans do much better.
- **Versus** — local 2-player same-screen (P1 = left screen half / WASD,
  P2 = right half / arrow keys), optional 2 neutral bots.
- Menu background is a live "demo" skirmish sim (`S.demo`), muted/no HUD.

## Architecture (all inside the one `<script>` block)
- **CFG** — base tunable constants (unit radius, base dmg/rof/spd/rng/hp,
  spawn interval, income, capture rate, hard unit cap, etc).
- **UPGDEF** — the 7 purchasable upgrades, each with cost curve
  (`base * grow^level`), max level, and now a `d:` description string
  (used by the hold-tooltip).
- **STAT** — per-team effective stat functions; combine `CFG` + upgrade
  levels + `S.rules` multipliers. Always read stats through `STAT.x(team)`,
  never `CFG` directly, or custom Battle Rules will be silently ignored.
- **RULES / RULEDEF / RULE_DEFAULT** — the "Battle Rules" custom-match
  system (Skirmish + Versus only; Campaign always uses `RULE_DEFAULT`).
  Steppers built in `buildRules()`, rendered in `#scrRules`.
- **PALETTE / TNAME** — team colors + names (6 max colors currently used).
- **DIFF** — AI difficulty presets (reaction time, income mult, starting
  upgrade freebies).
- **PERS** — AI "personality" upgrade-buy priority orders (rush/eco/bal).
- **AudioSys** — procedural WebAudio (no audio files). Gunfire is
  rate-limited by the `shots` counter: `AudioSys.shot()` no-ops once
  `shots>=3`, and `shots` is reset to 0 at the top of `update(dt)` —
  i.e. max 3 gunshot sounds per fixed-step tick.
- **Sprite atlas** (`atlas(ci,kit)`/`drawMarine(g,C,f,kit)`) — procedurally
  drawn per-color marine sprite sheet (16 angles × 3 anim frames),
  canvas-cached in `ATLAS` keyed by color index (stock) or color+kit key.
- **Kits / Armory** (see CONTEXT.md: Armory/Kit/Stock look/Secondary color
  and `docs/adr/0004-kits-are-cosmetic-only.md`) — cosmetic marine
  customization. A **Kit** `{h,p,b,w,c}` indexes the slot tables `KIT_H`/
  `KIT_P`/`KIT_B` (helmet/pauldrons/pack, 4 each), `KIT_W` (10 weapons —
  all single-shot gun fantasies by design, each with its own barrel-tip
  muzzle offset in `MUZW` and gunshot recipe in `snd` read by
  `AudioSys.shot(w)`), and `KIT_C` (8 secondary tones, a palette
  deliberately distinct from the 6 team colors so kits can't impersonate
  an enemy team). Purely cosmetic: only `drawMarine`, `MUZW` and
  `AudioSys.shot` read it — never `STAT`/`CFG`. Teams carry `T.kit`
  (null = stock look); def builders give it to the profile player's team
  only via `profKit()` (foes, Horde, Versus P2, menu demo stay stock).
  Persisted per profile (`kit`, validated in `validProfile`). Slot options
  other than index 0 are now unlocked on the **Armory tree** (below) and show
  as locked until bought. The **Armory** (`scrArmory`, opened from the
  Commander screen) edits the active profile's kit in place and
  previews it in a live viewer (`armoryFrame`: rotating, walk-cycling,
  test-firing with true muzzle offset + `AudioSys.shotSnd(w)`, which
  bypasses the per-tick shot budget).
- **Terminal look / Icons** (see CONTEXT.md: Icon) — menu and HUD chrome is
  styled as a CRT terminal: scanline + grid background layered into
  `.screen`'s `background-image` (deliberately *in the background stack* —
  `::before`/`::after` are the flex centering spacers, and overriding
  `.screen`'s `position:fixed` breaks full-viewport coverage), plus glow
  `text-shadow` on the logo/headings and hover transitions on `.mbtn`.
  **Icons** are single-color glyphs drawn with CSS masks: `.icon` sets
  `background-color:currentColor` and an `-webkit-mask-image`/`mask-image`
  data-URI, so an icon inherits the color of whatever it sits in. The SVG
  sources live in `assets/*.svg` for editing; the shipped copies are inlined
  as data-URIs in the `<style>` block, because the game must stay one
  file that works from `file://` — so **`assets/` and the CSS are duplicates
  that must be edited together**. Icon spans are real DOM children, so any
  code setting `textContent` on a button wipes them (`syncGauntBtn` re-prepends
  its icon for exactly this reason). `hudBand`'s dummy tray button must carry
  a `k:` so it builds with an icon and measures the true tray height.
- **Trees** (see CONTEXT.md: Tree/Node/Lane/Tier/Armory tree/Perk tree/Pick/
  Commendation and `docs/adr/0007-one-renderer-two-trees.md`) —
  `buildTree(host,model,opts)` is a shared tiered-lane renderer used by two
  unrelated systems: the **Armory tree** (permanent, profile-wide, cosmetic
  only, bought with **Commendations** — ADR 0008) and the **Perk tree**
  (run-scoped, seeded, replaces the Gauntlet Draft — ADR 0009). It is shared
  *look*, not shared mechanism: the renderer cannot name Kits, Perks,
  Commendations or Runs, and takes everything through `owned`/`afford`/`cost`/
  `pick` callbacks. Lanes are grid rows, Tiers are grid columns, `req:[ids]`
  gates a Node, and a req naming an absent Node stays locked forever rather
  than opening. Returns a `redraw()` that repaints states and connectors
  without rebuilding the DOM. Tap = buy, hold 420ms = inspect, the same timing
  as `wireUb`. **Connector lines are drawn in SVG from geometry computed in
  JS**, so the `--tnw/--tnh/--tgx/--tgy/--tgut` custom properties on `.tree`
  (including the four overridden in the `max-height:520px` landscape query)
  and the fallback constants in `lines()` must be edited together or the lines
  miss the nodes. `node tools/tree.js` pins this.
- **Armory tree / Commendations** (see CONTEXT.md: Armory tree/Commendation
  and `docs/adr/0008-commendations-buy-cosmetics-only.md`) — the permanent,
  profile-wide Tree, rendered by the shared `buildTree` on its own screen
  (`scrArmTree`, `buildArmTree`) reached from the Commander screen. Six Lanes,
  one per Kit slot plus Emblem (`ARM_LANES`, ids `h/p/b/c/w/e`); each Lane is a
  straight chain built in `ARM_TREE` where index *i* of the slot table sits at
  Tier *i* and requires index *i-1*. **Index 0 of every slot is the stock look:
  always owned, free, and the Lane's tier-0 root** — so the tree is 42 Nodes =
  6 free roots + 36 purchasable (`ARM_BUY`). Node id is just lane+index
  (`'w3'`). Costs use the `base*grow^tier` idiom of `upgCost` (`armCost`,
  `ARM_BASE` 20, `ARM_GROW` 1.16) — the growth factor is far gentler than an
  upgrade's 1.62 because the exponent here is a Tier and the Emblem lane runs
  11 deep; the whole tree is `ARM_TOTAL` ≈ 1512.
  **Commendations** are the currency: one integer on the profile (`comm`), read
  and written straight off `prof()` the way `endlessBest` is, never mirrored
  into a working global. Earn rates live in `CO`; Endless banks 1 per wave in
  `spawnWave` and Gauntlet 5 per rung cleared (+25 for a full clear) in
  `checkEnd`, so quitting keeps what was earned, while everything else is paid
  once by `commEndAward` inside `endGame` (skirmish 10/4, campaign 15 on first
  clear then the skirmish rates, versus 5 to the winner). `commAward` sums the
  battle's total into `S.comm`, which `endGame` prints on the **end screen** —
  deliberately *not* in the topbar, whose height feeds `S.band` and would
  reshape every map's aspect ratio (ADR 0005).
  Ownership is `armHas(profile,id)` — asked of a profile rather than the active
  one, because the profile-edit screen renders a *different* profile's emblem
  picker when creating one. `buildArmory` and `renderProfPickers` render
  unowned options with a `.lock` class and refuse to equip them; **profile
  colours are never gated** (team identity is not for sale). Persisted per
  profile as `comm` + `arm` (the owned ids), both validated in `validProfile`,
  which then calls **`armGrandfather`**: the Kit and Emblem a profile is
  already wearing are granted free. That is what makes the tree non-destructive
  on first load, and being idempotent it also repairs a save whose `arm` list
  arrived corrupt. Optional fields with validated defaults, so `SAVE_KEY` stays
  `ms_save_v2`. Two **DEV controls** (UNLOCK ALL / RESET PROGRESSION) sit on the
  tree screen, revealed only while the debug overlay is on — the `` ` `` key now
  toggles `DBG` on menu screens too (it used to return early there), except
  while a text input has focus. Nothing here is reachable from the simulation:
  `tools/parity.js` is the proof, and `tools/profile.js` guards the save format.
- **GRID** — simple spatial hash for neighbor queries (separation, target
  acquisition, absorb-conversion checks). Rebuilt every frame in `statsPass()`.
- **Mission/def builders** — `buildMissionDef(i)`, `buildSkirmishDef(...)`,
  `buildVersusDef(...)` all return a plain `def` object consumed by
  `newGame(def)`. Corridors maps (mission 4 + skirmish "corridors") use
  5 staggered wall segments (not 2 solid bars) so AI steering flows through
  gaps naturally — no real pathfinding, just seek+separation+wall AABB push-out.
- **Core loop** — fixed-step (`STEP=1/60`) accumulator in `frame()`, calls
  `update(dt)` → `statsPass → aiThink → updateUnits → updateZones → updateFx
  → updateHints → checkEnd`, then `render()` every rAF regardless of pause.
- **Zones/beacons** — each zone tracks `owner`, capture `prog` (0–1),
  contested logic uses (top count − second count) as "net" advantage.
  Big/core zones (`Z.big`) mine 2x and spawn faster.
- **Absorb/conversion** — isolated, heavily-outnumbered units may defect to
  the killer's team on death (`processDeaths()`), capped by supply + hard cap.
- **Stimpack** — the game's first *ability* (see CONTEXT.md): a one-time
  `CFG.stimCost` unlock per team (`T.stimOwn`), then an army-wide activation
  (`doStim`): every living marine pays `CFG.stimHp` HP (clamped to 1, never
  lethal) for `CFG.stimDur`s of +rof/+spd (`CFG.stimRof/stimSpd`, applied
  inside `STAT.rof/spd` via `T.stimT>0`). No cooldown — the only gates are
  the HP price and no re-stim while active (`T.stimT` ticks down in
  `update`). `stimAct(ti)` = tap/hotkey semantics (buy if locked, else
  fire). AI: `'stim'` sits in each `PERS` order; `buyPass` **saves up**
  (breaks out of lower priorities) once it reaches an unaffordable stim;
  easy AI and versus `bot` teams never buy it. AI fires via `aiThink`
  when ≥5 hostiles are near its centroid and army HP >50%.
- **Hotkeys** — solo: `1–7` buy upgrades, `8`/`Space` = stim. Versus:
  P1 `1–4` + `Space`, P2 `7–0` (`VS_UPGS` order) + `Enter`; `5 6` are a
  deliberate dead buffer. Labels rendered on tray buttons (`.hk` corner
  tag via `mkUb`). Hotkeys ignore key auto-repeat and pause/over states.
- **Profiles** — local per-device identities (see CONTEXT.md: Profile /
  Profile color / Emblem — deliberately *not* accounts; OAuth was
  considered and rejected to preserve the no-server single-file design).
  `PROFILES{list,active}`, `prof()`, `mkProfile`. Per-profile: `unlocked`,
  `RULES`, `SK`, `VS` (these stay the *working globals*; `applyProfile()` /
  `stashProfile()` copy in/out on switch & save). Device-global: sound.
  Save format `ms_save_v2` `{profiles,active,sound}` with one-time v1
  migration (v1 removed + v2 written immediately). Boot auto-selects
  `active`; menu chip (`#profChip`, `syncProfChip`) opens the Commander
  screen (`scrCommander` — see Play band section), which links to `scrProfiles`
  (create/switch/rename/delete, cap `MAXPROF=8`, two-tap delete) and
  `scrProfEdit` (name input + 6 color swatches + 12 emblems).
  **Profile color = team color in all modes** (demo excluded): def
  builders route every team color through `colAlloc()` which remaps
  collisions to the first unused palette color. **Emblems**
  (`drawEmblem`/`embCanvas`, `NEMB=12` procedural insignias) show on the
  chip, profile rows, end screen (non-versus), P1's versus side tray,
  and in-world on P1's command beacon + home pad (`Z.homeOf`, drawn
  while the home zone is still owned).
- **Play band / mobile layout** (see CONTEXT.md: Play band/Rotate gate/Side
  panel and `docs/adr/0005-world-fills-the-play-band.md`) — `fitView`/`mapDims`
  fit the world to the strip between topbar and tray (`S.band`, measured via
  `hudBand(mode)`; demo = zero band, versus = top only), so nothing sits under
  HUD chrome. The game is landscape-only on phones (`#rotGate`, pure CSS,
  portrait + ≤600px wide). Menus: `.screen` scrolls with hidden bars and
  auto-margin pseudo centering (no top clipping); a `max-height:520px`
  landscape media query compacts must-fit screens (menu/pause 2-col button
  grids, `.split` side-by-side, `.spanel` side infographic panels for pause
  Field Stats + end-screen stats/debrief). Main menu = 5 mode buttons + one
  chip (`#profChip`) opening the **Commander screen** (`scrCommander`,
  `buildCommander`): the active profile's hub — big emblem + name, a
  best-records `.spanel` (campaign missions cleared, Endless best wave,
  Gauntlet best rung, full clears), and Armory / Edit / Switch Commander
  buttons. "Commander" is the player-facing word for Profile (CONTEXT.md).
  Best stats no longer appear on mode buttons. Help behind a `?` corner
  button.
- **Input** — pointer events drive a per-team "command point" (`T.cp`);
  units steer toward it (`updateUnits`). Versus splits pointer by screen
  half. WASD / arrow keys also nudge `T.cp` (`moveKeyCp`).
- **UI object** — all screen transitions/menu logic. Screens are plain
  hidden/shown divs (`SCREENS` array), no router.
- **Upgrade trays** — built in `buildTrays()`, refreshed every ~0.12s in
  `refreshHUD()`. Hold-to-inspect added via `wireUb()` (pointerdown starts
  a 420ms timer → `showUpgTip()`; release before timeout = buy, after = just
  closes tooltip). Tooltip shows NOW → NEXT value + cost, doesn't mutate state.
- **Field Stats** (pause menu) — `UI.stats()` toggles `#statsBox`, dumps
  live upgrade levels/values + kills/losses/mined/time per human team.
- **Debug overlay** — `` ` `` key or Pause menu toggle; shows FPS/unit/fx
  counts and per-team supply/minerals/kills. `window.__ms` exposes internals
  (`S`, `CFG`, `STAT`, `UPGDEF`, `MISSIONS`, `RULES`, `RULE_DEFAULT`,
  `newGame`, `update`, `buyUpg`, builders, `spawnUnit`) — used for headless
  testing (see below) and live console tweaking.

## Testing approach used this session
No test framework — headless smoke tests written to `/tmp/*.js`, run via
plain `node`. Pattern: stub `window`/`document`/`canvas` with a generic
`Proxy` (`anyProxy()`) so all canvas 2D calls no-op safely, extract the
`<script>` contents with a regex, `vm.runInThisContext`, then drive the
game via `window.__ms` exports (`newGame`, `update(dt)` in a loop, assert
on `S.teams`/`S.units`/`S.zones`). Watch out for `const S` colliding with
a test-local `S` if both run in the same vm context — alias the test's
reference (e.g. `GS`) instead of redeclaring `S`.

Recommended before shipping any change: re-run `node --check` on the
extracted script, then a short sim (build a def, `newGame`, loop
`update(1/60)` for a simulated battle, assert no exceptions, sane unit
counts, combat/income actually happened, no units embedded in walls).

These are now checked in under `tools/` (plain `node`, no dependencies, still
no framework) — `parity.js`, `hooks.js`, `gauntlet.js`, `tree.js`,
`profile.js`, `perktree.js`, `winrate.js`. See `tools/README.md`. Three patterns
worth reusing, learned the hard way:

- **Parity test** — the way to prove a change is inert outside the mode it
  targets (required by ADR 0006). Load `git show HEAD:marine-swarm.html`
  and the working copy into two `vm.createContext` sandboxes, override
  `Math.random` in each with the *same* seeded PRNG, run identical defs, and
  compare a fingerprint of the end state (unit count, per-team
  minerals/kills/losses/upgrades, zone ownership). Use a real object for
  `window` — it needs `addEventListener` before the script's own listeners
  bind, which a bare `{}` won't survive.
- **A sim where the player does nothing proves nothing.** A human team with
  no `T.ai` never moves its command point, so its battles are near-identical
  whatever you change — a perk test built that way will happily report
  "passes" for hooks that do absolutely nothing. Always drive human teams
  with `T.ai={t:.5}; T.diff='normal'` and diff against an unperked control.
- **Calibrate the scenario before trusting a win rate.** Outcomes cliff hard:
  a normal-AI proxy beats 2 hard foes 100% of the time and 3 hard foes 19%,
  so most scenarios are at a ceiling or a floor where nothing is measurable.
  3 foes / normal / corridors lands near the middle. Even then, treat AI-vs-AI
  win rates as a smoke test, not balance: at n=40 only swings past ~20pp mean
  anything, and CLAUDE.md's existing note stands — humans play far better
  than the proxy.

## Known gaps / good next steps
1. ~~No persistence~~ **Done.** `saveState()`/`loadState()` persist a
   JSON blob (`ms_save_v1` in `localStorage`): `unlocked`, `RULES`,
   sound toggle, and skirmish/versus setup (`SK`/`VS`). Loaded at boot
   with per-field validation (invalid/corrupt data is ignored, all
   access is try/catch-wrapped so headless tests without `localStorage`
   still run). Saves fire on mission win, sound toggle, rule stepper /
   reset, and setup segment clicks. Both functions are exported on
   `window.__ms`.
2. ~~AudioSys.shots reset~~ **Fixed.** The counter was never reset, so
   gunfire audio went permanently silent after the first 3 shots of a
   session. Now reset to 0 at the top of `update(dt)` (max 3 gunshot
   sounds per 1/60s tick). `AudioSys` is also exported on `window.__ms`
   for headless tests.
3. ~~Versus vs 2 bots~~ **Balanced.** Bots now use a dedicated
   `DIFF.bot` preset (react 2.2, inc 0.75) and start with `st*0.6`
   units; the versus map's corner pads moved from y .22/.78 to .3/.7
   (they sat much closer to the bot spawns than the human sides).
   Measured via headless FFA sims with normal-AI proxies driving the
   human teams: bot win rate went 92% → ~35% over 72 games (humans
   favored ~2:1, bots still a threat); no-bots duel stayed symmetric.
   Sim harness pattern: give human teams `T.ai={t:..}; T.diff='normal'`
   after `newGame` and loop `update` until `S.over`.
4. **Campaign difficulty curve** not re-tuned since Battle Rules were
   added — missions always use `RULE_DEFAULT`, which is correct/intended,
   just flag if asked to make campaign configurable too.
5. **Mobile perf**: `CFG.hardCap` / `RULES.cap` guard total unit count;
   if adding more visual effects, re-check FPS via the debug overlay on
   a throttled device.
6. **No pathfinding** — only steering + wall AABB collision. Fine for
   current maps (walls are thin rectangles with generous gaps); if future
   maps get maze-like, will need actual A*/flow-field.
7. ~~Battle Rules tooltips~~ **Done.** Every `RULEDEF` entry now has a
   `d:` description. `buildRules()` wires the steppers like `wireUb`:
   quick tap = step value, hold 420ms = `showRuleTip()` (shows
   description + NOW vs STANDARD value, no state change); pressing the
   rule name peeks the tooltip too. Tip renders in `#ruleTip` (own
   fixed-position element — `#upgTip` lives inside `#hud`, hidden on
   menu screens), hidden on screen exit/rebuild.
8. **The 28 Perks have never been played by a human, and now their lanes
   haven't either.** The pool was grown 14→28 (2026-07-25) to fix Gauntlet
   sameness, then split into the Perk tree's three lanes the same day
   (ADR 0009). Both changes are verified *safe* (parity against the previous
   commit on Skirmish/Endless/Campaign, every hook measurably live, full-run
   integration) but not *balanced*: AI-vs-AI win rates at n=40 only detect
   swings past ~20pp, and the proxy plays far worse than a human. Tune from
   real `GAUNT.run.log` debriefs, not sims — full board reveal exists partly
   so those debriefs show what build was *intended*, not just what was taken.
   Two things to judge now, both human-only:
   - **Individual perks.** Watch MARTYR CHARGES (6 dmg on every death — it
     chains in crowds and looked very strong in early sims), and TIGHT
     FORMATION / DROP PODS / TARGET OPTICS / FIELD DRILLS, which may be traps
     rather than perks — all four cut mined income in sims. A perk never worth
     picking hurts the mode as much as one that always is, and in a tree it is
     worse: a trap sitting on a tier-2 node taxes the whole lane behind it.
   - **Lane balance.** `cat` assignment is a judgement call, not a measurement.
     If one lane is simply the best route in most runs the tree conveys
     nothing, and the fix is moving perks between lanes (or retuning them),
     not changing the skeleton. `node tools/gauntlet.js` guards the floor of
     8 candidates per lane; nothing guards the ceiling of lane strength.
9. **Neither tree has ever been rendered in a browser.** The Armory tree, the
   Perk tree and `buildTree`'s SVG connectors shipped (2026-07-25) verified only
   headlessly: `tools/tree.js` pins node states, req gating and one connector
   endpoint against `buildTree`'s *fallback* geometry constants, and
   `tools/perktree.js` drives the Perk tree screen against a recording DOM.
   Green there means the logic is right and the simulation is untouched — it
   says nothing about how any of it looks. Two specific things to eyeball
   first, both on a phone in landscape:
   - **The Armory tree at the `max-height:520px` breakpoint.** Six lanes is one
     past what that query's compacted `.tree` values were budgeted for. It was
     handled by giving `#armTreeHost` a `max-height` + `overflow-y:auto` rather
     than touching any `.tree` custom property (ADR 0007) — check that scrolling
     actually feels right and the lane gutter stays readable.
   - **Connector alignment.** The lines are drawn in JS from geometry the CSS
     grid lays out independently, so a mismatch shows up as lines that miss
     their nodes rather than as a failing check. The Perk tree's 5 tiers also
     exceed `.tree`'s desktop `max-width:760px` by ~40px and scroll
     horizontally by design.
10. **The Commendation economy is an estimate, not a measurement.** `ARM_TOTAL`
    ≈ 1512 against roughly 100–170 banked per mixed hour was derived on paper to
    hit the ~10-hour target agreed with the owner; nobody has played it. Two
    known rough edges, both deliberate and both cheap to change:
    - **The curve is flat** — `ARM_BASE` 20, `ARM_GROW` 1.16 spans only 23→102
      across eleven tiers, so the deepest nodes don't feel like trophies.
      `base 10, grow 1.30` gives the same ~1530 total with a 13→179 spread if
      more depth is wanted. (The exponent is the tier, and the emblem lane runs
      11 deep, so a `UPGDEF`-style ~1.45 would make a ~6700 / ~50-hour tree —
      check the arithmetic before changing it.)
    - **Grandfathering grants only the exact worn nodes, not the chain to
      them**, so a worn tier-2 piece reads OWNED beside a still-purchasable
      tier-1, and the chain under it is never paid for. Honest, and it preserves
      more of the tree to progress through, but it looks odd. Granting full
      chains is a one-line change in `armGrandfather` if the look matters more.

## File map
- `marine-swarm.html` — the game, ship this file. Everything the player needs
  is inside it; nothing else is required at runtime.
- `assets/*.svg` — editable sources for the HUD/menu icons. **Not loaded at
  runtime** — the shipped copies are inlined as data-URI CSS masks in
  `marine-swarm.html`. Edit both or they drift.
- `tools/*.js` — headless checks run with plain `node` (see `tools/README.md`):
  `parity.js`, `hooks.js`, `gauntlet.js`, `tree.js`, `profile.js`, `perktree.js`,
  `winrate.js`. Not shipped, not referenced by the game.
- `ios/` — WKWebView shell for pushing the game to an iPhone/iPad from Xcode
  (play-testing only; see `ios/README.md`). It bundles the repo's
  `marine-swarm.html` by reference — the game stays single-file and
  server-free; the shell is not part of the shipped product.
- This `CLAUDE.md` — handoff doc only, not referenced by the game itself.

## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature>/` in this repo. See `docs/agents/issue-tracker.md`.

### Triage labels

Default label vocabulary (needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.
