# Refactoring Notes (v3)

## Baseline Metrics (Pre-Refactor)
- `src/game/FlightChessEngine.ts`: 14,366 lines
- `src/game/world.ts`: 8,116 lines
- `src/components/GameHUD.tsx`: 3,170 lines
- Total `src/` lines: 31,575 lines

## Post-Refactor Metrics
- `src/game/FlightChessEngine.ts`: 5,790 lines (17 extracted modules under `src/game/engine/` and `src/game/engine/anim/`)
- `src/game/world.ts`: deleted; replaced by `src/game/world/index.ts` (22 lines) + 12 modular builders under `src/game/world/`
- `src/components/GameHUD.tsx`: 659 lines (10 pure/controlled subcomponents under `src/components/hud/`)
- Total `src/` lines: 34,066 lines (zero circular imports, strict architectural boundaries verified)

## Review Adjustments Applied to Plan
1. Preserved `src/game/FlightChessEngine.ts` path so `src/App.tsx` remains untouched.
2. Scheduled deletion of `src/game/world.ts` upon creating `src/game/world/index.ts` to avoid TypeScript/Vite module resolution shadowing.
3. Corrected `slideDefendersToHuddle` scope (33 lines) vs actual large blocks (`relayout`, `runSameColorAndFlightForStack`, `performMove`, `stepFrame`), and included `L3774-4660` lantern event animations in `engine/lantern-events.ts` and bear rig helpers in `engine/bear-rig.ts`.
4. Expanded `components/hud/*` to include `TopBarControls`, `ActionDock`, `RulesModal`, and `EventOverlays` so `GameHUD.tsx` shrinks cleanly to a layout shell.
5. Adapted verification gates to environment (no `.git`, `madge`, or Chromium): `npx tsc --noEmit`, static import cycle check, `npm run build`, and dev server HTTP 200 check.

## Extracted Modules Log

### 1. Engine Subsystems (`src/game/engine/` & `src/game/engine/anim/`)
- `src/game/engine/types.ts` (501 lines): Shared engine state contracts, contexts, and helper interfaces
- `src/game/engine/bear-rig.ts` (198 lines): Bear limb/accessory animation rig helpers
- `src/game/engine/camera-rig.ts` (296 lines): Follow/top/free camera rig & damping controls
- `src/game/engine/timeofday.ts` (206 lines): Morning/noon/afternoon/evening sky & lighting transitions
- `src/game/engine/ai-brain.ts` (926 lines): AI move, item, shop, and targeting heuristics
- `src/game/engine/effects.ts` (935 lines): Item activation effects (shield, missile, sixDie, twinDice, refuel)
- `src/game/engine/emotes.ts` (556 lines): AI/player quick emote scheduling and reactions
- `src/game/engine/fireworks.ts` (382 lines): Coop 4-die fireworks mini-game logic & 3D dice animations
- `src/game/engine/gm-commands.ts` (259 lines): Debug / GM control hooks (`window.__gm` & HUD debug actions)
- `src/game/engine/honey-pot.ts` (485 lines): Honey pot trap placement, persistence, and stun triggers
- `src/game/engine/huddle.ts` (369 lines): Stack huddle positioning and collision spread
- `src/game/engine/lantern-events.ts` (1,409 lines): Mystery lantern spawning, triggers, and global/personal buffs
- `src/game/engine/quests.ts` (209 lines): Gift quest (`一二的馈赠`) and Bubu quest (`布布不烦恼`) tracking
- `src/game/engine/anim/board-pieces.ts` (435 lines): Animated piece hopping, bouncing, and flight trajectories
- `src/game/engine/anim/critters-boats.ts` (1,097 lines): Animated pond koi, ducklings, butterflies, birds, and moat boats
- `src/game/engine/anim/fx-particles.ts` (182 lines): Particle bursts, ripples, and impact effects
- `src/game/engine/anim/stage0-story.ts` (986 lines): Stage 0 & Stage 1 story/egg ambient cutscenes
- `src/game/engine/anim/world-life.ts` (865 lines): Ambient foliage sway, lanterns, windmills, and city life loops

### 2. World Builders (`src/game/world/`)
- `src/game/world/types.ts` (384 lines): `WorldHandles`, `WorldBuildContext`, and animated handle types
- `src/game/world/contract.ts` (56 lines): Shared world builder contract & map registry interfaces
- `src/game/world/shared.ts` (585 lines): Shared geometry, material factories, and placement utilities
- `src/game/world/terrain.ts` (628 lines): Ground, moat water channel, stone banks, and bridges
- `src/game/world/decorations.ts` (1,046 lines): Bamboo, willow trees, rocks, streetlights, and courtyard props
- `src/game/world/atmosphere.ts` (377 lines): Sky dome, sun/moon lights, fireflies, and fog setup
- `src/game/world/board-ring.ts` (717 lines): 52-tile outer ring, 4 home lanes, and shortcut markers
- `src/game/world/buildings.ts` (1,210 lines): Ancient city walls, gates, courtyards, start pads, center altar, and night strips
- `src/game/world/critters.ts` (1,034 lines): Koi, ducks, swallows, and butterflies
- `src/game/world/boats.ts` (985 lines): Moat canal cruise boats and lanterns
- `src/game/world/props.ts` (1,276 lines): Ride toys, Stage 0/1 eggs, and mystery lanterns
- `src/game/world/maps/ancient_city.ts` (98 lines): Orchestrator assembling the ancient city map
- `src/game/world/index.ts` (22 lines): Public entry point re-exporting world types and `buildWorldByMapId`

### 3. HUD Subcomponents (`src/components/hud/`)
- `src/components/hud/TalentSvg.tsx` (93 lines): Character talent SVGs, HUD icon order, and toast item interface
- `src/components/hud/ToastQueue.tsx` (294 lines): Kill banner, gift box modals, item/turn splash, and top toast stack
- `src/components/hud/PlayerPanel.tsx` (631 lines): Left corner player cards, status badges, buffs, and quest/items drawer
- `src/components/hud/ActionDock.tsx` (659 lines): Bottom dice pod, roll button, GM debug panel, and turn/prompt pills
- `src/components/hud/ItemTray.tsx` (128 lines): Active held-item card tray for human turn
- `src/components/hud/EmoteBar.tsx` (26 lines): Quick emote picker popup
- `src/components/hud/TopBarControls.tsx` (300 lines): Camera selector, rules trigger, mute toggle, and settings menu
- `src/components/hud/RulesModal.tsx` (272 lines): Complete 5-section gameplay & item/lantern rules modal
- `src/components/hud/ShopPanel.tsx` (80 lines): Strawberry cake 3-choice shop modal
- `src/components/hud/EventOverlays.tsx` (492 lines): Honey pot banner, coop fireworks panel, global buffs dock, and mystery lantern banner

## Verification Gates Status
- **G1 (`npx tsc --noEmit`)**: PASS (0 errors)
- **G2 (`REFACTOR_NOTES.md` & line metrics)**: PASS
- **G3 (Static import & cycle scan)**: PASS (0 boundary violations, 0 circular dependencies)
- **G4 (`npm run build` / `vite build`)**: PASS
- **G5 (Dev server HTTP 200 check on port 3000)**: PASS

---

# Portability Refactor Notes (v4 · Cocos Creator 3.8.8, P0–P4)

## Completed Phases
- **P0 (Data & RNG & Pure State)**: Extracted `board.json`, `characters.json`, `items.json`, `lanterns.json` under `src/game/config/` with injectable `GameConfig`; unified `scripts/sim100.mjs` & `scripts/sim_talents500.mjs` to load shared JSON (fixing stage-0 shop weight drift); introduced `SeededRNG` (`src/game/core/rng.ts`) and decoupled pure `PlaneState` from Three.js `PlaneVisual`.
- **P1 (Pure Core & PresentationEvent Stream)**: Created `src/game/core/` + `tsconfig.core.json` strictly matching Cocos Creator 3.8.8 (`ES2015`, `isolatedModules: true`, zero `DOM`/`three`/`node:` deps, explicit `export type`); added 28-variant `PresentationEvent` + `assertNever` + `PresentationEventQueue` and pure rule modules (`board-rules`, `quest-rules`, `honey-pot-rules`, `fireworks-rules`, `lantern-rules`).
- **P2 (Platform Ports & Asset Manifest)**: Added `IAudioPort` (`SfxId`), `IStoragePort`, `ITimePort` and Web adapters (`src/game/adapters/`); generated `src/game/config/asset-manifest.json` & `ASSET_MIGRATION_MANIFEST.md`.
- **P3 (Unified Command Protocol & Replay)**: Added 27-variant `GameCommand` + `ReplayRecorder` (`src/game/core/commands.ts`); wired `FlightChessEngine.dispatch(cmd)` + `exportReplayLog()` + `getStateHash()`; migrated all 33 UI interactions in `src/App.tsx` to `dispatch(GameCommand)`.
- **P4 (Cocos Creator 3.8.8 Sync CLI & Client Skeleton)**: Added `scripts/verify-cocos-core.mjs`, `scripts/sync-to-cocos.mjs`, and drop-in `cocos-skeleton/` (`CocosAudioPort`, `CocosStoragePort`, `CocosTimePort`, `CocosBoardView`, `CocosEventPlayer`, `CocosMatchBootstrap`, `import-map.json`, `README_COCOS_388.md`).
