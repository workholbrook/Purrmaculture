# Purrmaculture Roadmap

**Current / Live (`dev` -> PR #20):** `v6.5.0-spring-mvp` (Save Schema `"6.5"`; standalone `./changelog.html`, `./growing-guide.html` & `./privacy.html`)  
**Previous Baseline (`main`):** `v6.4.0-spring-mvp` (PR #19 merged `?v=640f`)  
**Live Host:** https://workholbrook.github.io/Purrmacutlure/  
**North Star Milestone 1:** Full 14-Day Spring Season 1 playable web build on itch.io ($0 upfront / Pay What You Want + optional Ko-fi tips)  
**Source Tracker:** `Purrmaculture Active Backlog & Review` (Google Drive)

> **Hygiene note:** Drive's `Purrmaculture/6.2c/index.html` is an older `v6.2.0-c` snapshot (141 KB). Never overwrite `main` or `dev` with it.

---

## Completed on `main`
- **6.2A to 6.2B:** Engine rebalance, 15% clay floor, mulch moisture retention, 5-file modular split, dual-store persistence, Field Guides, Plant Library (`X/47`), 1,000-day soak verification.
- **`v6.2.0-c` (Dec 18):** 28-energy crew rebalance, cat-bound skill trees, plain-English N-P-K unlock modals (`US-1.8`), daily Soil Test visibility gate & 3-tier stoplight soil, active Compost Gather + invasive weed check, 5/day Forage cap, Planned Releases (`US-4.22`), Day 14 telemetry modal (`US-10.2`), `PLAYTESTING.md` (`US-11.6`).
- **`v6.2.0-c1` (Dec 19, PR #7):** Large Text (`US-4.26`), closed-bed Soil Test (`US-4.31`), clean cat dock (`US-4.32`), high contrast (`US-4.33`), minimized Compost & hidden Biochar (`US-4.34`), haptics default On (`US-4.35`), grouped slots & clear empty colors (`US-4.36`), in-modal Select Cat & Out-of-Energy switcher (`US-4.37`/`4.38`), End-of-Day Wet Food banner (`US-9.14`).
- **Pipeline & CI Baseline (Dec 23, PR #8):** `.github/workflows/checks.yml` hygiene checks and ratchets, updated `AGENTS.md` architecture guide, initial `TD-04` single-quote escaping patch.

---

## Completed on `origin/dev` (PR #9, `v6.2.0-c2a-spring-mvp`)

### Pass 1: Modular Split, Stage 1 CSP & Critical Fixes (`8094083`, `53da8e5`, `b682b73`, `825884c`)
- **`TD-05` (Modular Split, Rule of 3 & Event Delegation):** Extracted inline `<script>` from `index.html` (down to 58L) and replaced `ui-modals.js` (1,160L deleted) with layered `window.PURR_*` modules all `<= 500L` (`purr-config.js`, `purr-sprites.js`, `db.js`, `db-schema.js`, `sim-core.js`, `sim-yard.js`, `sim-garden.js`, `sim-rhythm.js`, `ui-modals-core.js`, `ui-modals-garden.js`, `ui-modals-story.js`, `ui-tabs-yard.js`, `ui-tabs-plots.js`, `purr-actions.js`, `app-boot.js`). Removed all inline `on*` handlers (`0` remaining) and JS `.style.` mutations (`0` remaining). Enabled single-line Stage 1 CSP `<meta>` (zero `'unsafe-inline'` in `script-src`). Added `window.PURR_ACTIONS` delegated event bus (`register`, `registerChange`, `bind`, `get`). Refactored sprites into Rule-of-3 declarative tables in `purr-sprites.js`.
- **`TD-04` (Single Shared `esc()`):** Consolidated into one shared `esc()` in `purr-config.js` escaping `&`, `<`, `>`, `"`, and `'` (`&#39;`).
- **`BUG-11` (Hide Unseen Guides & Help Buttons):** Hides locked `seen_unlock_*` and `guide_seen_*` entries in Log Book -> Guides, guards `openFieldGuide()` / `openUnlockModal()` with `requireUnlocked`, and hides `?` buttons on locked stations/mechanics.
- **`US-3.1` (Defer Per-Plant Care Until Year 2+):** Gated `Care & Soil (Year 2+)`, `openPlantDetailModal()`, and `applySpotAction()` behind `year >= 2`.
- **`US-4.39` (Bottom-Viewport Toasts):** Moved `#toast-layer` to bottom viewport above the dock with safe-area offset and `flex-direction: column-reverse`.
- **`US-4.40` (Clear Debuff Cure Guidance & Remedy Highlights):** Added `.cat-debuff-chip` hints on the dock, `.debuff-cure-hint` in Crew, explicit Stash brew/use labels (`Plantain Tea -> Cures Dora's Tummy`, `Yarrow Tea -> Clears Catmint Giggles`), and `.remedy-alert-box` / `.remedy-needed` highlights.
- **Storage & CI Hardening:** Lowered IndexedDB timeout to 200ms with `localStorage` fallback and Node-safe guards. Tightened `.github/workflows/checks.yml` (`esc()` check on `purr-config.js`, `on*` and `.style.` ratchets to `0`, `<= 500L` cap, en-dash & forbidden geo string checks).

### Pass 2: Story Expansion, Spotlight Tours, Beds 1-5 & Balance (`76086f0`, `83d0095`, `22f99e0`)
- **Story Expansion Pack & Engine:** Added `spring-story-expansion.js` (532L exempt data pack covering `SB-01`, `SB-02`, `SB-03`, `SB-03b`, `SB-04`, `SB-04b`, `SB-04c`, `SB-05` and 4 spotlight tour definitions), DOM-free `sim-story.js` (293L), and `ui-story-events.js` (270L). Added Settings QA drawer in `ui-qa-drawer.js` (96L) for testing story beats and spotlight tours.
- **`US-1.6` (Spotlight Walkthrough Tours):** Added `ui-spotlight.js` (207L) and `ui-spotlight.css` (135L) covering `yard_day1_guide`, `plots_first_visit`, `planting_first_visit`, and `stash_window_upgrade` using `<style id="purr-spotlight-vars">` instead of JS `.style.` mutations.
- **`BUG-12` (First-Bed Planting Gate):** Gates planting behind the Primary/Companion spotlight walkthrough and marks seen flags immediately on open/skip to prevent deadlock.
- **`US-3.22` (Dry Leaves Balance & Flexible Fence Swap):** Added `FENCE_SWAP_OPTIONS` (`leaves`, `herbs`, `greens`, `ash`) in `purr-config.js` and resolver in `sim-story.js`, plus bonus Dry Leaves on bed clearing in `sim-garden.js` and `sim-yard.js`.
- **`US-3.23` (Dedicated Perennial Berry Patch):** Added `berry_patch` SQLite table in `db-schema.js`, simulation helpers in `sim-story.js`, and Plots UI in `ui-tabs-plots.js`.
- **`US-3.24` (Standardized Upgradable Beds 1-5 & 2-Day Soil Prep):** Migrated `plots` schema to `"6.2c2a"` with `bed_number`, `is_cold_frame`, and `prep_ready_day`, standardized names (`Bed 1 (Cold Frame)` through `Bed 5`), and added `protects_frost` sync and bed-clear soil prep loop.
- **`US-6.9` (Watering Can Cost Reduction):** Wired Watering Can base watering discount (3 to 2 energy, 2 to 1 for Treegle) in `sim-core.js`.

### Polish Pass: Typography, Rounded Spotlight & Multi-Card Story Decks (`90833f5`)
- **Multi-Card Story & Decision Decks:** Rebuilt `ui-story-events.js` into a 4-card deck rhythm with scene banners, progress dots, Back/Next navigation (`story-deck-step`), and choices on the final card; routed decision gates through `openDecisionGateDeck()`.
- **Cold Frame Help Modal:** Added `openColdFrameHelpModal()` in `ui-modals-core.js` with `select-treegle-cold-frame` action when Dora tries to build the Cold Frame without Treegle.
- **Rounded Spotlight Mask:** Updated `ui-spotlight.css` and `ui-spotlight.js` (`pad = 4`) so transparent panels catch stray clicks while the rounded ring renders the dimmed mask.
- **Typography & Sprites:** Added `Fraunces`, `Plus Jakarta Sans`, and `JetBrains Mono` web fonts in `index.html` (updating Stage 1 CSP `style-src` / `font-src` for Google Fonts) with matching typography rules in `styles.css`, and added additional sprites in `purr-sprites.js`.

---

## Release Cadence & Upcoming Queue

### **v6.5.0 (Current / Live):** Cat Personalization, Multi-Day Compost, Pole Beans & Porch Scenes
- Optional 1-cat-at-a-time customizer (`US-4.29`, suggested by Jeremy Porter): custom names (max 12 chars), `She / He / They` pronouns, 8 curated SVG coat presets + Custom coat builder (pattern, main coat, markings, eyes), Reset Default Crew, Entry points on Intro Card 1 & Settings -> Customize Crew, Schema `"6.5"` idempotent migration.
- Multi-day compost curing (`US-3.29`): `cureDays` equals batch yield (1/2/3 days), `compost_days_left` countdown with returning mid-cure save default `1`, discoverable plain-English copy.
- Spring XP curve retune (`US-2.8`) finishing around Crew Lv 3 to 4 + Dora Lv 3 (`4/day`) / Lv 5 (`5/day`) Beyond-the-Yard forage caps (`US-6.10`).
- Upstream GT -> PM `CROP_POLE_BEAN` import (Plant Library `X/48`).
- 3 new sprite packs (`spring-crops-extra`, `weeds-and-salvage`, `beds-and-stations`, 10 atlases total) + 3 compressed 4:3 intro scenes (`<= 110 KB` each) + reusable 4-zone `.scene-stage` porch + Parchment Morning Dispatch.

### **v6.6.0 (Next Up):** Offline App, Local SQLite Engine & Fence Swap Gate
- Bundle `sql-wasm.js` / `sql-wasm.wasm` locally (`TD-03`), add `manifest.json` + Network-First `sw.js` (`US-11.1`), Stage 2 CSP, and friendlier Fence Swap gate.

### **v6.7.0 (Season 1 Story Finale):** Miss Brenda, Hope's Day 14 Birthday, Almanac & Insects
- Miss Brenda's porch visit, Hope's Day 14 birthday gathering reusing `.scene-stage`, Backyard Almanac, and friendly garden insects.

### **v1.0.0 (Public Launch):** itch.io HTML5 Pay-What-You-Want Release
- Polished downloadable ZIP (`index.html` at exact root) and public launch on itch.io.

### **v6.4.0 (Merged, PR #19):** Compost Mixer, 3-Tier Quality, Dedicated Sprites & Morning Digest
- Interactive Greens (0/3) & Browns (0/3) Compost Mix Modal with `Found`/`Garden`/`Tea` tags, live preview, and locked Low/Good/Rich yield matrix (`US-3.26`).
- Reusable 3-tier item quality framework on SQLite `inventory` (`base_item_id`, `quality_tier`, Schema `"6.4"`) with base `"Compost"` naming, graded Low/Good/Rich Compost potency & tier picker (`US-3.27`).
- Balanced `ITEM_COMPOST_GREENS` Yard & Beyond Forage drops plus randomized Beds 2-5 overwintered plants (`US-3.25`).
- Tiered Beyond-the-Yard daily forage caps (`US-6.10`): Home Yard `5/day`, Stage 1 `3/day` scaling to `4/day` & `5/day`, Stage 2 `1/day` (`3⚡` base / `2⚡` Dora).
- 12 new hand-inked Spring crop/herb/group WebP sprites (`atlas.spring-crops-groups.json`) with dedicated Rule-of-3 SVG fallbacks and `inventory.sprite_key` backfill (`US-4.49`).
- Scannable Morning Digest with compact bird weather bar, inline Compost Gather, and bed-grouped ready plant chips (`US-4.46`).

### **v6.3.1 (Merged, PR #18):** Normalized Upgradable Beds, Glass Tutorial & Story Pacing
- Normalized Beds 1-5 base names with extensible `plots.upgrades_json` and dynamic upgrade pill badges.
- Day 1 Bed 1 rebuild + Doc's Frost Watch hint + Treegle's 3-card salvaged glass tutorial (`SB-04`) with `"Upgrade Bed 1"` handoff to Stash spotlight.
- Days 2-4 second Salvaged Window Pane (guaranteed Day 4, short modal, zero repeated tutorial).
- Curated early warm Cold-Frame discovery overlay (Tomato, Bush Bean, Summer Squash, Pepper; zero new species).
- Global max 1 major story beat per day guard (`last_major_story_day`); Day 1 lockout; Chippy D2+, Crabapple D3+ (pity D5), Felix D5+ and >= 1d after Crabapple.

### **v6.3.0 (Merged, PR #15):** Plots, Hope's Skill Choice & Cozy Polish
- Chooseable team-wide Skill Fork (`QUICK_CLOSED` vs. `BULK_OPEN`) with idempotent Hope `+2` Max Energy milestone.
- Interactive collapsed garden bed slot pills (isolated sibling `<button>` elements).
- Compact icon-first resource counters & live cat-adjusted `N⚡` badges across all energy-costing actions.
- Calm Cat Dock energy states (red selected exhausted, green available backups only when selected is at 0).
- Clippers `Chop` micro-icon cue & strict one-cue priority on the locked 2-across plant tile grid.
- Wet Food one-tap jump links, clear `Soil Prep · Plant Tomorrow` beds, and Plots transition auto-snap.
- Visual-first What's New splash linking to standalone `./changelog.html`, plus Intro Display Standard / Large Text picker.

### **v6.5.0 (Next Up):** XP Polish & Offline PWA
- Spring XP Polish.
- Offline PWA Support (`./vendor/` `sql-wasm`, `manifest.json`, Network-First `sw.js`, Stage 2 Strict CSP).

### Seasonal Milestones & Multi-Region
- **Summer, Autumn, Winter:** Full seasonal story packs and Year 2 per-plant care.
- **Multi-Region Catalogs:** Additional regional plant packs compiled upstream from My Garden Tracker.
- **Pre-Launch & Milestone 1:** Ko-fi tips, external roadmap hub, and itch.io HTML5 ZIP PWYW launch (`index.html` at exact root).

---

## Remaining Docs to Bring Over From External Notes
- **`02_Season1_Permaculture_GDD.md`** (permanent lore/mechanics canon)
- **`05 SOP`** (release / phone-upload checklist)
