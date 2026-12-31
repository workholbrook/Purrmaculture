#!/usr/bin/env node
// Purr-maculture v6.3.1 Verification Suite (zero deps, node:sqlite)
// Run: node scripts/verify-v631.mjs

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");

let passed = 0;
let failed = 0;

function check(name, fn) {
  try {
    const detail = fn();
    passed += 1;
    console.log(`PASS: ${name}${detail ? ` (${detail})` : ""}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}\n  ${err && err.stack ? err.stack.split("\n").slice(0, 4).join("\n  ") : err}`);
  }
}

function adapter(db) {
  return {
    run(sql) { db.exec(sql); },
    prepare(sql) {
      const stmt = db.prepare(sql);
      const isReader = /^\s*(SELECT|PRAGMA|WITH|EXPLAIN)\b/i.test(sql);
      let bound = []; let rows = null; let idx = -1; let done = false;
      return {
        bind(p = []) { bound = Array.isArray(p) ? p : []; rows = null; idx = -1; done = false; },
        step() {
          if (done) return false;
          if (!isReader) { stmt.run(...bound); done = true; return false; }
          if (rows === null) rows = stmt.all(...bound);
          idx += 1;
          if (idx >= rows.length) { done = true; return false; }
          return true;
        },
        getAsObject() { return (rows && idx >= 0 && idx < rows.length) ? Object.assign({}, rows[idx]) : {}; },
        free() { rows = null; }
      };
    }
  };
}

function bootEnv(seedFn) {
  const db = new DatabaseSync(":memory:");
  const events = { stories: [], secondPane: 0, fieldGuides: [], toasts: [] };
  const sb = {
    console, Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Error,
    parseInt, parseFloat, isNaN, Promise, setTimeout, clearTimeout
  };
  sb.window = sb;
  sb.globalThis = sb;
  const vctx = vm.createContext(sb);
  for (const f of [
    "plants-midwest-6a.js", "spring-data.js", "spring-story-expansion.js",
    "purr-config.js", "db.js", "db-schema.js", "sim-core.js",
    "sim-yard.js", "sim-garden.js", "sim-story.js", "sim-rhythm.js"
  ]) {
    vm.runInContext(read(f), vctx, { filename: f });
  }
  const CFG = sb.PURR_CONFIG;
  const DB = sb.PURR_DB;
  const SCHEMA = sb.PURR_DB_SCHEMA;
  const CORE = sb.PURR_SIM_CORE;
  const YARD = sb.PURR_SIM_YARD;
  const GARDEN = sb.PURR_SIM_GARDEN;
  const STORY = sb.PURR_SIM_STORY;
  const RHYTHM = sb.PURR_SIM_RHYTHM;
  const PLANT_PACK = CFG.getPlantPack(CFG.REGION_ID);
  const H = CFG.ensurePackHelpers(PLANT_PACK);
  const SPRING = CFG.getSpringData();

  let activeCatId = "CAT_HOPE";
  let expandedPlotId = null;
  let activeTab = "yard";
  DB.init(CFG);
  DB.setDb(adapter(db));

  const shared = Object.assign({}, CFG, {
    PLANT_PACK, H, SPRING,
    getDb: DB.getDb, execSql: DB.execSql, qAll: DB.qAll, qOne: DB.qOne,
    withTx: DB.withTx, getFlag: DB.getFlag, getIntFlag: DB.getIntFlag,
    setFlag: DB.setFlag, addLog: DB.addLog, saveDb: () => {},
    getActiveCatId: () => activeCatId, setActiveCatId: (id) => { activeCatId = id; },
    getExpandedPlotId: () => expandedPlotId, setExpandedPlotId: (id) => { expandedPlotId = id; },
    setActiveTab: (t) => { activeTab = t; }, getActiveTab: () => activeTab,
    renderAll: () => {}, triggerHaptic: () => {}, applyWeatherAtmosphere: () => {},
    closeModal: () => {}, openModal: () => {}, openOutOfEnergyModal: () => {},
    openFieldGuide: (id) => events.fieldGuides.push(id),
    maybeOpenUnlockModal: () => false, enqueueUnlockModal: () => false,
    maybeOpenOverview: () => false, openOverviewModal: () => false,
    openStoryEvent: (id) => { events.stories.push(id); return true; },
    openSecondWindowPaneModal: () => { events.secondPane += 1; return true; },
    showToast: (m) => events.toasts.push(m),
    bumpDailyStat: () => {}
  });
  Object.assign(shared, {
    COMPOST_GREEN_IDS: CORE.COMPOST_GREEN_IDS,
    calcBucketLevel: SCHEMA.calcBucketLevel,
    calcCrewLevel: SCHEMA.calcCrewLevel,
    syncReadySkillStates: SCHEMA.syncReadySkillStates,
    getItemQty: CORE.getItemQty, addItemQty: CORE.addItemQty,
    findAvailableGreen: CORE.findAvailableGreen, getActiveCat: CORE.getActiveCat,
    getCatName: CORE.getCatName, calcCostForCat: CORE.calcCostForCat,
    calcCost: CORE.calcCost, getEffectiveSpotSoil: CORE.getEffectiveSpotSoil,
    isPlotCrowded: CORE.isPlotCrowded, hasActiveSkill: CORE.hasActiveSkill,
    bumpActionSeq: CORE.bumpActionSeq, spendStamina: CORE.spendStamina,
    awardXp: CORE.awardXp, triggerDiscoveryRoll: CORE.triggerDiscoveryRoll,
    getPlotUpgrades: CORE.getPlotUpgrades, hasUnsortedRemnants: CORE.hasUnsortedRemnants, isBedPrepBlocked: CORE.isBedPrepBlocked,
    isPlantingIntroSeen: CORE.isPlantingIntroSeen,
    findNextStoryForTrigger: STORY.findNextStoryForTrigger,
    findStoryById: STORY.findStoryById, resolveStoryChoice: STORY.resolveStoryChoice,
    maybeTriggerYardForageStory: () => {
      const ev = STORY.findNextStoryForTrigger("YARD_FORAGE");
      if (ev) { events.stories.push(ev.id); return true; }
      return false;
    }
  });
  SCHEMA.init(shared); CORE.init(shared); YARD.init(shared);
  GARDEN.init(shared); STORY.init(shared); RHYTHM.init(shared);

  if (seedFn) seedFn(db, shared);
  else SCHEMA.seedFreshDb();

  return { db, CFG, DB, SCHEMA, CORE, YARD, GARDEN, STORY, RHYTHM, PLANT_PACK, H, SPRING, shared, events };
}

function assertIntegrity(db, label) {
  assert.equal(db.prepare("PRAGMA quick_check;").all()[0].quick_check, "ok", `${label}: quick_check failed`);
  assert.equal(db.prepare("PRAGMA foreign_key_check;").all().length, 0, `${label}: foreign_key_check failed`);
}

console.log("=== Purrmaculture v6.3.1 Verification ===");

// 1. Fresh DB normalized Bed 1-5 state
check("Fresh DB creates Bed 1-5 with normalized names & Bed 1 broken/un-upgraded", () => {
  const env = bootEnv();
  try {
    assertIntegrity(env.db, "fresh-v631");
    const plots = env.db.prepare("SELECT * FROM plots ORDER BY bed_number").all();
    assert.equal(plots.length, 5);
    assert.deepEqual(plots.map((p) => p.name), ["Bed 1", "Bed 2", "Bed 3", "Bed 4", "Bed 5"]);
    for (const p of plots) assert.equal(p.upgrades_json, "[]");
    const b1 = plots[0];
    assert.equal(b1.unlocked, 0);
    assert.equal(b1.is_cold_frame, 0);
    assert.equal(b1.protects_frost, 0);
    assert.equal(b1.prep_ready_day, 0);
    const b1Rem = env.db.prepare("SELECT COUNT(*) AS n FROM plot_plants WHERE plot_id='PLOT_COLD_FRAME' AND remnant_id != ''").get().n;
    assert.equal(b1Rem, 0);
    return "Bed 1..5 clean, Bed 1 broken & 0 remnants";
  } finally { env.db.close(); }
});

// 2. Migrations from 6.2c, 6.2c2a, and 6.3 -> 6.3.1
for (const oldVer of ["6.2c", "6.2c2a", "6.3"]) {
  check(`Idempotent migration ${oldVer} -> 6.3.1 preserves Cold Frame & backfills pane flags`, () => {
    const env = bootEnv((db, shared) => {
      shared.getDb().run(`
        CREATE TABLE app_meta (key TEXT PRIMARY KEY, val TEXT);
        CREATE TABLE story_flags (flag_key TEXT PRIMARY KEY, flag_val TEXT);
        CREATE TABLE cats (cat_id TEXT PRIMARY KEY, name TEXT, age_years INTEGER, role_title TEXT, domain TEXT, specialty_discount INTEGER, stamina INTEGER, max_stamina INTEGER, unlocked INTEGER, debuff TEXT DEFAULT '', debuff_turns INTEGER DEFAULT 0, sprite_key TEXT);
        CREATE TABLE inventory (item_id TEXT PRIMARY KEY, name TEXT, category TEXT, qty INTEGER, sprite_key TEXT, tags_json TEXT DEFAULT '{}', desc_text TEXT DEFAULT '');
        CREATE TABLE discovered_plants (crop_id TEXT PRIMARY KEY, unlocked_day INTEGER, source TEXT);
        CREATE TABLE skill_buckets (bucket_id TEXT PRIMARY KEY, xp INTEGER, level INTEGER, points_earned INTEGER, points_spent INTEGER);
        CREATE TABLE crew_skills (skill_id TEXT PRIMARY KEY, status TEXT, skill_xp INTEGER, unlocked_day INTEGER);
        CREATE TABLE plots (plot_id TEXT PRIMARY KEY, name TEXT, location TEXT, unlocked INTEGER, unlock_day INTEGER, n REAL, p REAL, k REAL, clay REAL, clay_floor REAL, water REAL, organic_matter REAL, mulch_depth_inches REAL DEFAULT 0, has_biochar INTEGER DEFAULT 0, tested_today INTEGER DEFAULT 0, last_plant_family TEXT DEFAULT 'None', protects_frost INTEGER DEFAULT 0, season_mulch_events INTEGER DEFAULT 0, season_taproot_events INTEGER DEFAULT 0, season_biochar_events INTEGER DEFAULT 0, season_compaction_events INTEGER DEFAULT 0);
        CREATE TABLE plot_plants (slot_id TEXT PRIMARY KEY, plot_id TEXT NOT NULL, slot_type TEXT NOT NULL, slot_index INTEGER NOT NULL, crop_id TEXT NOT NULL, remnant_id TEXT DEFAULT '', is_volunteer INTEGER DEFAULT 0, planted_day INTEGER DEFAULT 0, days_grown REAL DEFAULT 0, growth_stage INTEGER DEFAULT 0, watered_today INTEGER DEFAULT 0, yield_bonus INTEGER DEFAULT 0, health_pct INTEGER DEFAULT 100, shock_days INTEGER DEFAULT 0, last_harvest_day INTEGER DEFAULT -1, harvests_this_cycle INTEGER DEFAULT 0, harvest_cooldown_left INTEGER DEFAULT 0, is_vernalized INTEGER DEFAULT 0, is_mulched INTEGER DEFAULT 0, is_dormant INTEGER DEFAULT 0, established_years INTEGER DEFAULT 0, last_plant_family TEXT DEFAULT 'None', spot_n_mod REAL DEFAULT 0, spot_p_mod REAL DEFAULT 0, spot_k_mod REAL DEFAULT 0, spot_water_mod REAL DEFAULT 0, spot_clay_mod REAL DEFAULT 0, FOREIGN KEY (plot_id) REFERENCES plots(plot_id));
        CREATE TABLE log_entries (id INTEGER PRIMARY KEY AUTOINCREMENT, day INTEGER, season TEXT, category TEXT, title TEXT, body TEXT);
        CREATE TABLE crew_todos (todo_id TEXT PRIMARY KEY, assigned_cat_id TEXT, title TEXT, detail TEXT, status TEXT, created_day INTEGER);
        INSERT INTO app_meta VALUES ('schema_version', '${oldVer}');
        INSERT INTO story_flags VALUES ('schema_version', '${oldVer}'), ('COLD_FRAME_BUILT', '1'), ('STORY_DONE_SB_04', '1'), ('day', '4'), ('total_day', '4');
        INSERT INTO plots (plot_id, name, location, unlocked, unlock_day, n, p, k, clay, clay_floor, water, organic_matter, protects_frost)
        VALUES ('PLOT_COLD_FRAME', 'Bed 1 (Cold Frame)', 'Cold_Frame', 1, 1, 40, 40, 40, 22, 16, 60, 35, 1),
               ('PLOT_1', 'Sunny Legacy', 'Main_Bed', 1, 2, 35, 35, 35, 35, 20, 55, 28, 0);
      `);
    });
    try {
      env.SCHEMA.migrateDbIfNeeded();
      assertIntegrity(env.db, `mig-${oldVer}-1`);
      const b1 = env.db.prepare("SELECT * FROM plots WHERE plot_id='PLOT_COLD_FRAME'").get();
      assert.equal(b1.name, "Bed 1");
      assert.equal(b1.is_cold_frame, 1);
      assert.equal(b1.protects_frost, 1);
      assert.ok(JSON.parse(b1.upgrades_json).includes("cold_frame"));
      assert.equal(env.db.prepare("SELECT flag_val FROM story_flags WHERE flag_key='window_pane_1_found'").get().flag_val, "1");
      assert.equal(env.db.prepare("SELECT flag_val FROM story_flags WHERE flag_key='window_pane_2_found'").get().flag_val, "1");
      const b2 = env.db.prepare("SELECT * FROM plots WHERE plot_id='PLOT_1'").get();
      assert.equal(b2.name, "Bed 2");
      const snap1 = JSON.stringify(env.db.prepare("SELECT * FROM plots ORDER BY bed_number").all());
      env.SCHEMA.migrateDbIfNeeded();
      assertIntegrity(env.db, `mig-${oldVer}-2`);
      assert.equal(JSON.stringify(env.db.prepare("SELECT * FROM plots ORDER BY bed_number").all()), snap1);
      return `${oldVer} -> 6.3.1 preserved & backfilled`;
    } finally { env.db.close(); }
  });
}

// 3. Day 1 Yard Forage guarantees 1st pane (with carry-over) & locks out SB_01, SB_03, MS_01
check("Day 1 Yard Forage guarantees 1st pane & locks out SB_01/SB_03/MS_01", () => {
  const env = bootEnv();
  try {
    env.shared.setFlag("GARDEN_CLEARED", "1");
    env.shared.execSql("UPDATE cats SET unlocked = 1, stamina = 12, max_stamina = 12");
    env.shared.setActiveCatId("CAT_TREEGLE");
    env.shared.addItemQty("ITEM_COLD_FRAME_PARTS", 1);
    assert.equal(env.YARD.rebuildColdFrame(), true);
    assert.equal(env.STORY.findNextStoryForTrigger("YARD_FORAGE"), null);
    env.YARD.exploreYard();
    if (!env.events.stories.includes("SB_04")) env.YARD.exploreYard();
    assert.ok(env.events.stories.includes("SB_04"), "SB_04 must trigger on Day 1 forage once Bed 1 rebuilt");
    assert.equal(env.shared.getFlag("window_pane_1_found", "0"), "1");
    assert.equal(env.events.secondPane, 0, "2nd pane must NEVER trigger on Day 1");
    assert.equal(env.STORY.findNextStoryForTrigger("YARD_FORAGE"), null, "No other story may stack on Day 1");
    // Carry-over test: if Day 1 forage exhausted before rebuilding Bed 1
    const env2 = bootEnv();
    try {
      env2.shared.execSql("UPDATE cats SET unlocked = 1, stamina = 12, max_stamina = 12");
      env2.shared.setFlag("COLD_FRAME_BUILT", "1");
      env2.shared.setFlag("total_day", "2");
      env2.shared.setFlag("day", "2");
      env2.YARD.exploreYard();
      assert.ok(env2.events.stories.includes("SB_04"), "1st pane must carry over to next forage after Bed 1 rebuilt");
    } finally { env2.db.close(); }
    return "Day 1 tutorial + carry-over + lockout verified";
  } finally { env.db.close(); }
});

// 4. Applying ITEM_WINDOW_PANE syncs is_cold_frame, protects_frost, upgrades_json & normalized name
check("Applying ITEM_WINDOW_PANE upgrades Bed 1 cleanly without renaming", () => {
  const env = bootEnv();
  try {
    env.shared.setFlag("COLD_FRAME_BUILT", "1");
    env.shared.execSql("UPDATE plots SET unlocked = 1 WHERE plot_id='PLOT_COLD_FRAME'");
    env.shared.addItemQty("ITEM_WINDOW_PANE", 1);
    assert.equal(env.GARDEN.upgradeBedColdFrame("PLOT_COLD_FRAME"), true);
    const b1 = env.db.prepare("SELECT * FROM plots WHERE plot_id='PLOT_COLD_FRAME'").get();
    assert.equal(b1.name, "Bed 1");
    assert.equal(b1.is_cold_frame, 1);
    assert.equal(b1.protects_frost, 1);
    assert.deepEqual(JSON.parse(b1.upgrades_json), ["cold_frame"]);
    assert.equal(env.CORE.getItemQty("ITEM_WINDOW_PANE"), 0);
    return "Bed 1 upgraded, base name unchanged";
  } finally { env.db.close(); }
});

// 5. Days 2-4 2nd pane + SB_01 / SB_03 / max 1 story per day pacing
check("Days 2-4 2nd pane guarantee, SB_01 D3-D5, SB_03 D5+ & >=1d after SB_01", () => {
  const env = bootEnv();
  try {
    env.shared.execSql("UPDATE cats SET unlocked = 1, stamina = 16, max_stamina = 16");
    env.shared.setFlag("window_pane_1_found", "1");
    env.shared.setFlag("STORY_DONE_SB_04", "1");
    env.shared.setFlag("total_day", "4");
    env.shared.setFlag("day", "4");
    env.YARD.exploreYard();
    assert.equal(env.shared.getFlag("window_pane_2_found", "0"), "1", "2nd pane must be guaranteed by Day 4");
    assert.equal(env.events.secondPane, 1, "2nd pane opens short modal");
    assert.ok(!env.events.stories.includes("SB_04"), "2nd pane must not replay SB_04");

    // SB_01 pity on Day 5
    env.shared.setFlag("last_major_story_day", "0");
    env.shared.setFlag("total_day", "5");
    env.shared.setFlag("day", "5");
    assert.equal(env.STORY.findNextStoryForTrigger("YARD_FORAGE")?.id, "SB_01");
    env.STORY.resolveStoryChoice("SB_01", "SB01_SCOUT_NOW");
    assert.equal(env.shared.getFlag("crabapple_completed_day", "0"), "5");
    // Same day guard blocks SB_03 and any other story
    assert.equal(env.STORY.findNextStoryForTrigger("OUTSIDE_FORAGE", { stage: 1 }), null);
    assert.equal(env.STORY.findNextStoryForTrigger("YARD_FORAGE"), null);
    // Day 6 allows SB_03 (>=1d after SB_01 and >=5)
    env.shared.setFlag("total_day", "6");
    env.shared.setFlag("day", "6");
    assert.equal(env.STORY.findNextStoryForTrigger("OUTSIDE_FORAGE", { stage: 1 })?.id, "SB_03");
    return "2nd pane D4 + SB_01 D5 + SB_03 D6 + 1/day cap";
  } finally { env.db.close(); }
});

// 6. Guardrail 4: All 4 curated warm crops plantable in Cold Frame D1-5 & gated outdoors
check("Curated 4 warm crops valid in Cold Frame D1-5 & gated on unprotected beds", () => {
  const env = bootEnv();
  try {
    for (const id of ["CROP_TOMATO", "CROP_BUSH_BEAN", "CROP_SUMMER_SQUASH", "CROP_PEPPER"]) {
      const plant = env.H.getPlantById(id);
      assert.ok(plant, `Missing ${id}`);
      const cfEval = env.H.evaluatePlantingCandidate(plant, { slotType: "PRIMARY", season: "Spring", day: 1, plotId: "PLOT_COLD_FRAME", existingCropIds: [] });
      assert.equal(cfEval.window.state, "IDEAL", `${id} should be IDEAL in Cold Frame on D1 (got ${cfEval.window.state})`);
      const outEval = env.H.evaluatePlantingCandidate(plant, { slotType: "PRIMARY", season: "Spring", day: 1, plotId: "PLOT_1", existingCropIds: [] });
      assert.equal(outEval.window.state, "BEFORE", `${id} should be gated BEFORE outdoors on D1 (got ${outEval.window.state})`);
    }
    return "Tomato, Bush Bean, Summer Squash, Pepper verified";
  } finally { env.db.close(); }
});

// 7. ?v=631h cache-busters, visual-first RELEASE_NOTES, docs sync & zero legacy bed names
check("?v=631h synced, visual What's New <= 5 cards, docs & ROADMAP reflect v6.3.1", () => {
  for (const f of ["index.html", "privacy.html", "changelog.html"]) {
    const html = read(f);
    assert.ok(html.includes("?v=631h"), `${f} missing ?v=631h`);
    assert.ok(!/\?v=630([^a-z0-9]|$)|\?v=631[bcdefg]?([^a-z0-9]|$)/.test(html), `${f} has stale ?v=630/?v=631/?v=631b/?v=631c/?v=631d/?v=631e/?v=631f/?v=631g`);
    assert.ok(html.includes('http-equiv="Content-Security-Policy"'), `${f} missing CSP meta`);
  }
  const env = bootEnv();
  try {
    const rn = env.CFG.RELEASE_NOTES[env.CFG.APP_VERSION];
    assert.ok(rn && Array.isArray(rn.highlights) && rn.highlights.length <= 5 && rn.highlights.length >= 1);
    const txt = JSON.stringify(rn);
    assert.ok(!/(US-|BUG-|TD-|PR #|SB-|MS-|\.js|SQLite|CSP)/.test(txt), "Internal token leaked in RELEASE_NOTES");
    assert.ok(env.SPRING.plannedReleases.currentVersion.includes("6.3.1"));
  } finally { env.db.close(); }
  for (const doc of ["README.md", "PLAYTESTING.md", "AGENTS.md", "docs/ROADMAP.md"]) {
    assert.ok(read(doc).includes("6.3.1"), `${doc} missing 6.3.1 reference`);
  }
  for (const src of ["sim-core.js", "sim-yard.js", "sim-garden.js", "sim-rhythm.js", "ui-tabs-plots.js", "ui-tabs-yard.js", "ui-modals-core.js", "ui-modals-garden.js", "ui-modals-story.js", "ui-whats-new.js"]) {
    const content = read(src);
    assert.ok(!content.includes("Bed 1 (Cold Frame)"), `${src} contains legacy Bed 1 (Cold Frame)`);
    assert.ok(!content.includes("Mini Sun-Box"), `${src} contains legacy Mini Sun-Box`);
  }
  return "HTML ?v=631h, RELEASE_NOTES, docs & normalized bed sweep clean";
});

// 8. Version-aware catch-up stepper, changelog anchors & data-action parity
check("getMissedReleases ordering, archive anchors & whats-new data-action parity", () => {
  const env = bootEnv();
  try {
    assert.deepEqual(Array.from(env.CFG.getMissedReleases("6.2.0-c2b"), (r) => r.version), ["6.3.0", "6.3.1"]);
    assert.deepEqual(Array.from(env.CFG.getMissedReleases(""), (r) => r.version), ["6.3.0", "6.3.1"]);
    assert.deepEqual(Array.from(env.CFG.getMissedReleases("6.3.0"), (r) => r.version), ["6.3.1"]);
    assert.deepEqual(Array.from(env.CFG.getMissedReleases("6.3.1-spring-mvp"), (r) => r.version), []);
    const changelog = read("changelog.html");
    for (const r of env.CFG.RELEASE_NOTES_LIST) {
      assert.ok(Array.isArray(r.highlights) && r.highlights.length >= 3 && r.highlights.length <= 5, `${r.version} highlight count out of 3..5`);
      assert.ok(!/(US-|BUG-|TD-|PR #|SB-|MS-|\.js|SQLite|CSP)/.test(JSON.stringify(r.highlights)), `${r.version} leaked internal token`);
      assert.ok(changelog.includes(`id="${r.anchorId}"`), `changelog.html missing id="${r.anchorId}"`);
    }
    const actionsSrc = read("purr-actions.js");
    assert.ok(actionsSrc.includes('register("whats-new-next"'), "purr-actions.js missing whats-new-next handler");
    assert.ok(actionsSrc.includes('el.dataset.version'), "purr-actions.js open-whats-new missing dataset.version");
    const wnSrc = read("ui-whats-new.js");
    assert.ok(wnSrc.includes('data-action="whats-new-next"'), "ui-whats-new.js missing whats-new-next button");
    assert.ok(wnSrc.includes('data-version="'), "ui-whats-new.js missing data-version switcher pills");
    assert.ok(read("index.html").includes("./ui-whats-new.js?v=631h"), "index.html missing ui-whats-new.js?v=631h");
    return "catch-up queue, #v6-3-0/#v6-3-1 anchors & actions OK";
  } finally { env.db.close(); }
});

// 9. Cat Dock debuff pills & 4-card visual first_bed overview deck
check("Cat Dock debuff pills drop trailing '?' & first_bed renders 4 visual slides", () => {
  const yardSrc = read("ui-tabs-yard.js");
  assert.ok(!yardSrc.includes("Tummy ?") && !yardSrc.includes(" ?</span>"), "Trailing ' ?' remains on Cat Dock debuff pill");
  assert.ok(yardSrc.includes('data-action="show-debuff-hint"'), "Debuff pill missing show-debuff-hint action");
  assert.ok(yardSrc.includes("debuff-cue-icon"), "Debuff pill missing visual icon cue");
  const env = bootEnv();
  try {
    const fb = env.SPRING.overviewModals.first_bed;
    assert.ok(fb && Array.isArray(fb.slides) && fb.slides.length === 4, "first_bed must have 4 click-through slides");
    for (const s of fb.slides) {
      assert.ok(s.title && s.text && Array.isArray(s.preview) && s.preview.length >= 2, `Slide invalid: ${s.title}`);
    }
  } finally { env.db.close(); }
  assert.ok(read("purr-actions.js").includes('register("overview-step"'), "purr-actions.js missing overview-step action");
  assert.ok(read("ui-overviews.js").includes('data-action="overview-step"'), "ui-overviews.js missing overview-step buttons");
  return "debuff cue clean & 4-card first_bed deck verified";
});

// 10. PR #18 hotfix: Planted CROP_YARROW renders as "Yarrow" while remnant stays "Wild Yarrow"
check("Planted CROP_YARROW renders as Yarrow while overwintered remnant remains Wild Yarrow", () => {
  const env = bootEnv();
  try {
    const yarrow = env.H.getPlantById("CROP_YARROW");
    assert.ok(yarrow, "CROP_YARROW missing from pack");
    assert.strictEqual(env.CFG.getPlantDisplayLabel(yarrow, yarrow.crop_id), "Yarrow");
    const rem = Object.values(env.SPRING.weedRemnantCatalog).find((r) => r.crop_id === "CROP_YARROW");
    assert.ok(rem && rem.name === "Wild Yarrow", "Overwintered remnant must stay Wild Yarrow");
    assert.ok(read("ui-tabs-plots.js").includes("getPlantDisplayLabel"), "ui-tabs-plots.js missing getPlantDisplayLabel");
    assert.ok(read("ui-modals-garden.js").includes("getPlantDisplayLabel"), "ui-modals-garden.js missing getPlantDisplayLabel");
    return "Yarrow planted label vs Wild Yarrow remnant verified";
  } finally { env.db.close(); }
});

// 11. PR #18 hotfix: Sort-before-plant bed gate + next-day soil rest
check("Unsorted remnants block planting on empty slots until final remnant sets prep_ready_day = today + 1", () => {
  const env = bootEnv();
  try {
    const toasts = env.events.toasts;
    env.DB.setFlag("spotlight_seen_planting_first_visit", "1");
    env.DB.setFlag("feeder_checked_today", "1");
    env.DB.setFlag("GARDEN_CLEARED", "1");
    env.DB.setFlag("COMPOST_FIXED", "1");
    env.DB.setFlag("COLD_FRAME_BUILT", "1");
    env.DB.execSql("UPDATE cats SET unlocked = 1, stamina = 20");
    env.DB.setFlag("total_day", 3);
    env.CORE.addItemQty("ITEM_CLOVER_SEED", 3);
    env.DB.execSql("UPDATE plots SET unlocked = 1, prep_ready_day = 0 WHERE plot_id = 'PLOT_1'");
    env.DB.execSql("DELETE FROM plot_plants WHERE plot_id = 'PLOT_1'");
    env.DB.execSql("INSERT INTO plot_plants (slot_id, plot_id, slot_index, slot_type, crop_id, remnant_id) VALUES ('B2_0', 'PLOT_1', 0, 'PRIMARY', 'CROP_EMPTY', 'REMNANT_YARROW')");
    env.DB.execSql("INSERT INTO plot_plants (slot_id, plot_id, slot_index, slot_type, crop_id, remnant_id) VALUES ('B2_1', 'PLOT_1', 1, 'PRIMARY', 'CROP_EMPTY', 'REMNANT_DANDELION')");
    env.DB.execSql("INSERT INTO plot_plants (slot_id, plot_id, slot_index, slot_type, crop_id, remnant_id) VALUES ('B2_2', 'PLOT_1', 2, 'COMPANION', 'CROP_EMPTY', '')");

    assert.strictEqual(env.CORE.hasUnsortedRemnants("PLOT_1"), true);
    assert.strictEqual(env.GARDEN.plantSeedInSlot("B2_2", "CROP_CLOVER"), false);
    assert.ok(toasts.some((t) => String(t).includes("Sort all overwintered plants")));
    assert.ok(!env.CORE.getRemainingMajorActions().some((x) => x.targetId === "PLOT_1" && x.cta === "Go Plant"));
    assert.strictEqual(env.CORE.getGuidanceState().targetAction, "weed_sort");

    // Sorting 1 of 2 still blocks planting
    assert.strictEqual(env.GARDEN.resolveWeedSort("B2_0", "SAVE_ITEM"), true);
    assert.strictEqual(env.CORE.hasUnsortedRemnants("PLOT_1"), true);
    assert.strictEqual(env.GARDEN.plantSeedInSlot("B2_0", "CROP_CLOVER"), false);

    // Sorting final remnant sets prep_ready_day = today + 1 (4) and blocks today
    assert.strictEqual(env.GARDEN.resolveWeedSort("B2_1", "PULL_DISCARD"), true);
    assert.strictEqual(env.CORE.hasUnsortedRemnants("PLOT_1"), false);
    const bed2 = env.DB.qOne("SELECT prep_ready_day FROM plots WHERE plot_id = 'PLOT_1'");
    assert.strictEqual(bed2.prep_ready_day, 4);
    assert.strictEqual(env.GARDEN.plantSeedInSlot("B2_0", "CROP_CLOVER"), false);
    assert.ok(toasts.some((t) => String(t).includes("Soil is resting")));

    // Advancing to tomorrow unlocks planting
    env.DB.setFlag("total_day", 4);
    assert.strictEqual(env.CORE.isBedPrepBlocked(env.DB.qOne("SELECT * FROM plots WHERE plot_id = 'PLOT_1'")), false);
    assert.strictEqual(env.GARDEN.plantSeedInSlot("B2_0", "CROP_CLOVER"), true);
    return "remnant gate, final-sort rest day & next-day unlock verified";
  } finally { env.db.close(); }
});

// 12. PR #18 hotfix: Live growth-stage sprite resolver + Day 0 sown soil archetypes + offline fallback
check("Stage-sprite resolver maps Day 0 archetypes -> s0..s4 & keeps Seed Picker base keys", () => {
  const sandbox = { window: {}, console };
  sandbox.window = sandbox;
  vm.runInNewContext(read("purr-sprites.js"), sandbox);
  vm.runInNewContext(read("purr-sprite-assets.js"), sandbox);
  sandbox.PURR_SPRITE_ASSETS.attach({ version: "631h" });
  const day1 = JSON.parse(read("assets/sprites/plants/atlas.day1-plants.json"));
  const nights = JSON.parse(read("assets/sprites/nightshades/atlas.nightshades.json"));
  const soil = JSON.parse(read("assets/sprites/soil/atlas.sown-soil.json"));
  sandbox.PURR_SPRITE_ASSETS.registerAtlas(day1);
  sandbox.PURR_SPRITE_ASSETS.registerAtlas(nights);
  const r = sandbox.PURR_SPRITE_ASSETS.resolveStageKey;
  assert.strictEqual(r("crop_clover", { days_grown: 0, growth_stage: 0 }), "soil_sown_fine");
  assert.strictEqual(r("crop_tomato", { days_grown: 0, growth_stage: 0 }), "soil_sown_flat");
  assert.strictEqual(r("crop_daikon", { days_grown: 0, growth_stage: 0 }), "soil_sown_furrow");
  assert.strictEqual(r("crop_calendula", { days_grown: 0, growth_stage: 0 }), "soil_sown_large");
  assert.strictEqual(r("crop_garlic", { days_grown: 0, growth_stage: 0 }), "soil_sown_bulb");
  assert.strictEqual(r("crop_raspberry", { days_grown: 0, growth_stage: 0 }), "soil_sown_crown");
  const soilOffline = sandbox.PURR_SPRITE_ASSETS.getPlantStageSpriteHtml("crop_clover", { days_grown: 0, growth_stage: 0 });
  assert.ok(soilOffline.includes('data-sprite-key="crop_sown_soil"'), "Offline Day 0 must fall back to crop_sown_soil SVG");
  sandbox.PURR_SPRITE_ASSETS.registerAtlas(soil);
  const soilWebp = sandbox.PURR_SPRITE_ASSETS.getPlantStageSpriteHtml("crop_clover", { days_grown: 0, growth_stage: 0 });
  assert.ok(soilWebp.includes("soil_sown_fine.webp?v=631h"), "Loaded soil atlas must serve soil_sown_fine.webp");
  assert.strictEqual(r("crop_clover", { days_grown: 1, growth_stage: 1 }), "crop_clover_s0_sprout");
  assert.strictEqual(r("crop_clover", { days_grown: 2, growth_stage: 2 }), "crop_clover_s1_young");
  assert.strictEqual(r("crop_clover", { days_grown: 3, growth_stage: 3 }), "crop_clover_s2_mature");
  assert.strictEqual(r("crop_clover", { days_grown: 4, growth_stage: 4 }), "crop_clover_s3_bloom_fruit");
  assert.strictEqual(r("crop_clover", { days_grown: 6, growth_stage: 5, isSpent: true }), "crop_clover_s4_mulch_harvest");
  assert.strictEqual(r("crop_volunteer_tomato", { days_grown: 1, growth_stage: 1 }), "crop_volunteer_tomato_s0_sprout");
  assert.strictEqual(r("crop_volunteer_tomato", { days_grown: 5, growth_stage: 5, isSpent: true }), "crop_volunteer_tomato_s4_mulch_harvest");
  assert.strictEqual(r("crop_tomato", { days_grown: 5, growth_stage: 5, readyToHarvest: true }), "crop_heirloom_tomato_s4_ripe");
  assert.strictEqual(r("crop_pepper", { days_grown: 3, growth_stage: 3 }), "crop_poblano_s2_flower");
  assert.strictEqual(sandbox.PURR_SPRITE_ASSETS.resolveKey("crop_clover"), "crop_clover_s3_bloom_fruit");
  const fb = sandbox.PURR_SPRITE_ASSETS.getPlantStageSpriteHtml("crop_kale", { days_grown: 3, growth_stage: 3 });
  assert.ok(fb.includes("<svg") && !fb.includes("<img"), "Unsheeted species must fall back to inline SVG");
  return "Day 0 archetypes, volunteer tomato, nightshade aliases & SVG fallback verified";
});

console.log(`=== Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
