// Purr-maculture v6.3.0 Comprehensive Verification Suite
// Run with: node scripts/verify-v630.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { DatabaseSync } from "node:sqlite";

const ROOT = process.cwd();
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

let passed = 0;
let failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}\n  -> ${err.message}`);
    failed++;
  }
}

function createRuntime(initialSchemaVersion = null) {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");

  const sandbox = {
    console,
    Math,
    Date,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Set,
    Map,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    setTimeout: (fn) => { if (typeof fn === "function") fn(); return 0; },
    clearTimeout: () => {},
    window: null,
    document: {
      body: { classList: { toggle() {}, add() {}, remove() {} }, setAttribute() {} },
      getElementById: (id) => (id === "bottom-dock" ? dockEl : null),
      querySelector: () => null,
      addEventListener() {}
    }
  };
  const dockEl = { innerHTML: "" };
  sandbox.window = sandbox;
  vm.createContext(sandbox);

  const loadScript = (file) => {
    const code = read(file);
    vm.runInContext(code, sandbox, { filename: file });
  };

  for (const f of [
    "plants-midwest-6a.js",
    "spring-data.js",
    "spring-story-expansion.js",
    "purr-config.js",
    "purr-sprites.js",
    "db-schema.js",
    "sim-core.js",
    "skill-fork.js",
    "sim-yard.js",
    "sim-garden.js",
    "sim-story.js",
    "sim-rhythm.js",
    "ui-pills.js",
    "ui-modals-core.js",
    "ui-overviews.js",
    "ui-modals-garden.js",
    "ui-modals-story.js",
    "ui-qa-drawer.js",
    "ui-tabs-yard.js",
    "ui-tabs-plots.js",
    "purr-actions.js"
  ]) loadScript(f);

  const sqlExec = (sql, params = []) => {
    const stmt = db.prepare(sql);
    return stmt.run(...params);
  };
  const qAll = (sql, params = []) => db.prepare(sql).all(...params);
  const qOne = (sql, params = []) => db.prepare(sql).get(...params) || null;
  const withTx = (fn) => {
    db.exec("BEGIN");
    try {
      const out = fn();
      db.exec("COMMIT");
      return out;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  const getFlag = (k, fb = "") => {
    const r = qOne("SELECT flag_val FROM story_flags WHERE flag_key = ?", [k]);
    return r ? String(r.flag_val) : String(fb);
  };
  const getIntFlag = (k, fb = 0) => {
    const n = Number(getFlag(k, fb));
    return Number.isFinite(n) ? Math.trunc(n) : fb;
  };
  const setFlag = (k, v) => {
    sqlExec("INSERT OR REPLACE INTO story_flags (flag_key, flag_val) VALUES (?, ?)", [k, String(v)]);
  };

  let activeTab = "yard";
  let activeCatId = "CAT_HOPE";
  let expandedPlotId = null;
  let modalOpen = false;
  let lastModal = null;
  let lastOoe = null;
  let lastToast = null;

  const CFG = sandbox.PURR_CONFIG;
  const PLANT_PACK = CFG.getPlantPack(CFG.REGION_ID);
  const H = CFG.ensurePackHelpers(PLANT_PACK);
  const SPRING = CFG.getSpringData();

  const ctx = Object.assign({}, CFG, {
    PLANT_PACK,
    H,
    SPRING,
    getDb: () => ({ run: (sql) => db.exec(sql) }),
    getStorageMode: () => "MemoryTest",
    execSql: sqlExec,
    qAll,
    qOne,
    withTx,
    getFlag,
    getIntFlag,
    setFlag,
    bumpDailyStat: () => {},
    addLog: (category, title, body) => sqlExec(
      "INSERT INTO log_entries (day, season, category, title, body) VALUES (?, ?, ?, ?, ?)",
      [getIntFlag("day", 1), getFlag("season", "Spring"), category, title, body]
    ),
    saveDb: () => {},
    triggerHaptic: () => {},
    showToast: (msg, kind = "ok") => { lastToast = { msg, kind }; },
    isModalOpen: () => modalOpen,
    openModal: (title, html, allowClose = true) => { modalOpen = true; lastModal = { title, html, allowClose }; },
    closeModal: () => { modalOpen = false; },
    setModalReopen: () => {},
    setModalOnClose: () => {},
    clearModalReopen: () => {},
    renderAll: () => {},
    applyWeatherAtmosphere: () => {},
    openOutOfEnergyModal: (opts) => { lastOoe = opts; modalOpen = true; },
    openUnlockModal: (id) => { lastModal = { title: `UNLOCK:${id}`, html: "" }; return true; },
    maybeOpenUnlockModal: () => false,
    openOverviewModal: (id, markFirst) => {
      if (markFirst && getFlag(`seen_overview_${id}`, "0") === "1") return false;
      setFlag(`seen_overview_${id}`, "1");
      modalOpen = true;
      lastModal = { title: `OVERVIEW:${id}`, html: "" };
      return true;
    },
    getActiveTab: () => activeTab,
    setActiveTab: (t) => { activeTab = t; },
    getActiveCatId: () => activeCatId,
    setActiveCatId: (id) => { activeCatId = id; },
    getExpandedPlotId: () => expandedPlotId,
    setExpandedPlotId: (id) => { expandedPlotId = id; },
    renderEodReadyBanner: () => "",
    getSpriteSvg: sandbox.PURR_SPRITES.getSpriteSvg,
    getSceneSvg: sandbox.PURR_SPRITES.getSceneSvg,
    getBirdSpriteKey: sandbox.PURR_SPRITES.getBirdSpriteKey,
    getMicroIconSvg: sandbox.PURR_SPRITES.getMicroIconSvg,
    renderStoplightPill: sandbox.PURR_UI_CORE.renderStoplightPill,
    renderSpriteHeader: sandbox.PURR_UI_CORE.renderSpriteHeader,
    renderQuickCatBanner: sandbox.PURR_UI_CORE.renderQuickCatBanner,
    renderResIcon: sandbox.PURR_UI_CORE.renderResIcon,
    renderThemeSelector: sandbox.PURR_UI_CORE.renderThemeSelector,
    setThemeMode: sandbox.PURR_UI_CORE.setThemeMode,
    renderTextSizeSelector: sandbox.PURR_UI_CORE.renderTextSizeSelector,
    setTextSize: sandbox.PURR_UI_CORE.setTextSize,
    renderPill: sandbox.PURR_UI_PILLS.renderPill,
    renderWindowPill: sandbox.PURR_UI_PILLS.renderWindowPill,
    renderGuildPill: sandbox.PURR_UI_PILLS.renderGuildPill,
    renderEfficiencyPill: sandbox.PURR_UI_PILLS.renderEfficiencyPill,
    renderRotationPill: sandbox.PURR_UI_PILLS.renderRotationPill,
    renderCrowdPill: sandbox.PURR_UI_PILLS.renderCrowdPill,
    formatActionCost: sandbox.PURR_UI_PILLS.formatActionCost,
    calcBucketLevel: sandbox.PURR_DB_SCHEMA.calcBucketLevel,
    calcCrewLevel: sandbox.PURR_DB_SCHEMA.calcCrewLevel,
    syncReadySkillStates: sandbox.PURR_DB_SCHEMA.syncReadySkillStates,
    getTodayCritter: sandbox.PURR_SIM_YARD.getTodayCritter,
    collectMorningGardenAlerts: sandbox.PURR_SIM_RHYTHM.collectMorningGardenAlerts,
    findSwapPayment: sandbox.PURR_SIM_STORY.findSwapPayment,
    getOutsideStage: sandbox.PURR_SIM_STORY.getOutsideStage,
    getBerryPatchState: sandbox.PURR_SIM_STORY.getBerryPatchState,
    tickBerryPatchOvernight: sandbox.PURR_SIM_STORY.tickBerryPatchOvernight,
    recordBedHarvest: sandbox.PURR_SKILL_FORK.recordBedHarvest,
    getSelectedBranch: sandbox.PURR_SKILL_FORK.getSelectedBranch,
    getBranchMeta: sandbox.PURR_SKILL_FORK.getBranchMeta,
    calcBulkEnergyCost: sandbox.PURR_SKILL_FORK.calcBulkEnergyCost,
    getBulkEligibleSlots: sandbox.PURR_SKILL_FORK.getBulkEligibleSlots,
    openSkillForkModal: sandbox.PURR_SKILL_FORK.openSkillForkModal,
    maybeOpenSkillFork: sandbox.PURR_SKILL_FORK.maybeOpenSkillFork,
    chooseBranch: sandbox.PURR_SKILL_FORK.chooseBranch,
    bulkHarvestBed: sandbox.PURR_SKILL_FORK.bulkHarvestBed,
    bulkChopDropBed: sandbox.PURR_SKILL_FORK.bulkChopDropBed,
    harvestSlot: sandbox.PURR_SIM_GARDEN.harvestSlot,
    chopDropSlot: sandbox.PURR_SIM_GARDEN.chopDropSlot,
    getItemQty: sandbox.PURR_SIM_CORE.getItemQty,
    addItemQty: sandbox.PURR_SIM_CORE.addItemQty,
    findAvailableGreen: sandbox.PURR_SIM_CORE.findAvailableGreen,
    getActiveCat: sandbox.PURR_SIM_CORE.getActiveCat,
    getCatName: sandbox.PURR_SIM_CORE.getCatName,
    calcCostForCat: sandbox.PURR_SIM_CORE.calcCostForCat,
    calcCost: sandbox.PURR_SIM_CORE.calcCost,
    getEffectiveSpotSoil: sandbox.PURR_SIM_CORE.getEffectiveSpotSoil,
    isPlotCrowded: sandbox.PURR_SIM_CORE.isPlotCrowded,
    hasActiveSkill: sandbox.PURR_SIM_CORE.hasActiveSkill,
    bumpActionSeq: sandbox.PURR_SIM_CORE.bumpActionSeq,
    spendStamina: sandbox.PURR_SIM_CORE.spendStamina,
    awardXp: sandbox.PURR_SIM_CORE.awardXp,
    unlockSkill: sandbox.PURR_SIM_CORE.unlockSkill,
    triggerDiscoveryRoll: sandbox.PURR_SIM_CORE.triggerDiscoveryRoll,
    isDayReadyForWetFood: sandbox.PURR_SIM_CORE.isDayReadyForWetFood,
    getFirstAttentionPlotId: sandbox.PURR_SIM_CORE.getFirstAttentionPlotId,
    getRemainingMajorActions: sandbox.PURR_SIM_CORE.getRemainingMajorActions,
    getWateringBaseCost: sandbox.PURR_SIM_CORE.getWateringBaseCost,
    isPlantingIntroSeen: sandbox.PURR_SIM_CORE.isPlantingIntroSeen,
    isBedPrepBlocked: sandbox.PURR_SIM_CORE.isBedPrepBlocked,
    openMorningBriefingModal: () => {},
    openSleepModal: () => {},
    openWhatsNewModal: sandbox.PURR_UI_STORY.openWhatsNewModal,
    switchTab: (t) => { activeTab = t; },
    selectCat: (id) => { activeCatId = id; },
    openQaDrawer: sandbox.PURR_QA_DRAWER.renderHtml,
    renderQaDrawerHtml: sandbox.PURR_QA_DRAWER.renderHtml
  });

  for (const mod of [
    sandbox.PURR_SPRITES, sandbox.PURR_DB_SCHEMA, sandbox.PURR_SIM_CORE, sandbox.PURR_SKILL_FORK,
    sandbox.PURR_SIM_YARD, sandbox.PURR_SIM_GARDEN, sandbox.PURR_SIM_STORY, sandbox.PURR_SIM_RHYTHM,
    sandbox.PURR_UI_PILLS, sandbox.PURR_UI_CORE, sandbox.PURR_UI_OVERVIEWS, sandbox.PURR_UI_GARDEN,
    sandbox.PURR_UI_STORY, sandbox.PURR_QA_DRAWER, sandbox.PURR_UI_TABS_YARD, sandbox.PURR_UI_TABS_PLOTS
  ]) {
    if (mod && typeof mod.init === "function") mod.init(ctx);
  }

  if (initialSchemaVersion) {
    sandbox.PURR_DB_SCHEMA.seedFreshDb();
    sqlExec("INSERT OR REPLACE INTO app_meta (key, val) VALUES ('schema_version', ?)", [initialSchemaVersion]);
    sqlExec("DELETE FROM story_flags WHERE flag_key IN ('skill_fork_bed_actions','last_seen_app_version','harvested_plot_ids_json')");
    sandbox.PURR_DB_SCHEMA.migrateDbIfNeeded();
  } else {
    sandbox.PURR_DB_SCHEMA.seedFreshDb();
  }

  return {
    db, ctx, sandbox, sqlExec, qAll, qOne, getFlag, getIntFlag, setFlag,
    getLastModal: () => lastModal,
    getLastOoe: () => lastOoe,
    getLastToast: () => lastToast,
    clearModal: () => { modalOpen = false; lastModal = null; lastOoe = null; },
    getActiveTab: () => activeTab,
    getExpandedPlotId: () => expandedPlotId,
    setExpandedPlotId: (id) => { expandedPlotId = id; },
    getDockHtml: () => dockEl.innerHTML
  };
}

// 1. Version & ?v=630 cache-buster sync
check("Version & ?v=630 cache-busters synced on index.html and privacy.html", () => {
  const indexHtml = read("index.html");
  const privacyHtml = read("privacy.html");
  assert.ok(!indexHtml.includes("?v=620"), "index.html still has old ?v=620");
  assert.ok(!privacyHtml.includes("?v=620"), "privacy.html still has old ?v=620");
  const localRefs = [...indexHtml.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  assert.ok(localRefs.length >= 20, "Expected local asset refs in index.html");
  for (const r of localRefs) {
    if (r.endsWith(".html")) continue;
    assert.ok(r.endsWith("?v=630"), `Asset missing ?v=630 in index.html: ${r}`);
  }
  const privRefs = [...privacyHtml.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
  for (const r of privRefs) {
    if (r.endsWith(".html")) continue;
    assert.ok(r.endsWith("?v=630"), `Asset missing ?v=630 in privacy.html: ${r}`);
  }
  const r = createRuntime();
  assert.equal(r.sandbox.PURR_CONFIG.APP_VERSION, "6.3.0-spring-mvp");
  assert.equal(r.sandbox.PURR_CONFIG.APP_VERSION_SHORT, "6.3.0");
  assert.equal(r.sandbox.PURR_CONFIG.SCHEMA_VERSION, "6.3");
});

// 2. 100% data-action parity
check("100% data-action parity against purr-actions.js", () => {
  const actionsSrc = read("purr-actions.js");
  const registered = new Set([...actionsSrc.matchAll(/register\("([^"]+)"/g)].map((m) => m[1]));
  const files = fs.readdirSync(ROOT).filter((f) => (f.endsWith(".js") || f.endsWith(".html")) && !f.startsWith("plants-") && f !== "purr-actions.js");
  const missing = [];
  for (const f of files) {
    const src = read(f);
    for (const m of src.matchAll(/data-action="([^"${}]+)"/g)) {
      if (!registered.has(m[1])) missing.push(`${f}: ${m[1]}`);
    }
  }
  assert.equal(missing.length, 0, `Unregistered data-action(s): ${missing.join(", ")}`);
});

// 3. US-4.45 compact formatter & live N⚡ badges
check("US-4.45 compact formatActionCost drops Have: and renders live energy", () => {
  const r = createRuntime();
  const fmt = r.sandbox.PURR_UI_PILLS.formatActionCost;
  const mulch = fmt({ label: "Mulch", resIcon: "item_dry_leaves", resQty: 1, haveQty: 77, energyCost: 1 });
  assert.ok(mulch.includes("-1 ") && mulch.includes("(77)") && mulch.includes("1⚡"), `Unexpected mulch label: ${mulch}`);
  assert.ok(!mulch.includes("Have:"), "Should drop wordy Have:");
  const restore = fmt({ label: "Sip", energyDelta: 2 });
  assert.ok(restore.includes("+2⚡"), "Restorative action must keep +N⚡");

  r.sqlExec("UPDATE plots SET unlocked = 1 WHERE plot_id = 'PLOT_COLD_FRAME'");
  r.setExpandedPlotId("PLOT_COLD_FRAME");
  const plotsHtml = r.sandbox.PURR_UI_TABS_PLOTS.renderPlotsTab({ showPulse: false });
  assert.ok(!plotsHtml.includes("Have:"), "Plots buttons must not contain Have:");
  assert.ok(plotsHtml.includes("⚡"), "Plots buttons must display live energy");
});

// 4. US-2.7 Skill Fork prerequisites, window, Hope +2 idempotency, bulk energy math & atomicity
check("US-2.7 Skill Fork prereqs, Day 10 trigger, Hope +2 idempotency & bulk energy math", () => {
  const r = createRuntime();
  const SF = r.sandbox.PURR_SKILL_FORK;
  assert.equal(SF.calcBulkEnergyCost(2, 1), 2);
  assert.equal(SF.calcBulkEnergyCost(3, 1), 3);
  assert.equal(SF.calcBulkEnergyCost(4, 1), 3);
  assert.equal(SF.calcBulkEnergyCost(5, 1), 4);
  assert.equal(SF.calcBulkEnergyCost(6, 1), 5);

  r.sqlExec("UPDATE plots SET unlocked = 1");
  for (const pid of SF.PRIMARY_BED_IDS) {
    r.sqlExec("UPDATE plot_plants SET crop_id = 'CROP_PEAS', remnant_id = '' WHERE slot_id = ?", [`${pid}_P1`]);
    SF.recordBedHarvest(pid);
  }
  r.setFlag("total_day", "9");
  assert.equal(SF.getSkillForkStatus().eligible, false, "Must NOT trigger before Day 10");
  r.setFlag("total_day", "10");
  assert.equal(SF.getSkillForkStatus().eligible, true, "Must trigger on Day 10 once prereqs met");

  const hopeBefore = r.qOne("SELECT max_stamina FROM cats WHERE cat_id = 'CAT_HOPE'").max_stamina;
  const c1 = SF.chooseBranch("BULK_OPEN");
  assert.equal(c1.ok, true);
  assert.equal(c1.grantedEnergy, true);
  const hopeAfter1 = r.qOne("SELECT max_stamina FROM cats WHERE cat_id = 'CAT_HOPE'").max_stamina;
  assert.equal(hopeAfter1, hopeBefore + 2, "Hope must receive +2 Max Energy once");

  const c2 = SF.chooseBranch("QUICK_CLOSED");
  assert.equal(c2.grantedEnergy, false, "Repeated/QA chooseBranch must NEVER double-grant Hope +2");
  const hopeAfter2 = r.qOne("SELECT max_stamina FROM cats WHERE cat_id = 'CAT_HOPE'").max_stamina;
  assert.equal(hopeAfter2, hopeBefore + 2);

  // Check Crew tab displays chosen branch under Hope's tree
  const crewHtml = r.sandbox.PURR_UI_TABS_PLOTS.renderCrewTab();
  assert.ok(crewHtml.includes("Quick Harvest") && crewHtml.includes("Team-Wide"), "Crew tab must show chosen team-wide branch");

  // Option B bulk atomicity pre-check (insufficient energy => zero partial writes)
  SF.chooseBranch("BULK_OPEN");
  r.sqlExec("UPDATE cats SET stamina = 1 WHERE cat_id = 'CAT_HOPE'");
  r.sqlExec("UPDATE plot_plants SET crop_id = 'CROP_KALE', remnant_id = '', growth_stage = 5, days_grown = 10, harvests_this_cycle = 99 WHERE plot_id = 'PLOT_COLD_FRAME' AND slot_index IN (1,2,3,4)");
  const preRes = SF.bulkChopDropBed("PLOT_COLD_FRAME");
  assert.equal(preRes.ok, false, "Bulk chop must fail cleanly when stamina < bulkCost");
  assert.equal(r.getLastOoe().preferredCatId, "CAT_TREEGLE", "Chop & Drop All OOE must prioritize Treegle");
  const stillPlanted = r.qOne("SELECT COUNT(*) AS c FROM plot_plants WHERE plot_id = 'PLOT_COLD_FRAME' AND crop_id = 'CROP_KALE'").c;
  assert.equal(stillPlanted, 4, "Zero partial writes when stamina short");

  // Now with sufficient stamina (4 plants -> 3⚡ exact)
  r.sqlExec("UPDATE cats SET stamina = 5 WHERE cat_id = 'CAT_HOPE'");
  const okRes = SF.bulkChopDropBed("PLOT_COLD_FRAME");
  assert.equal(okRes.ok, true);
  assert.equal(okRes.count, 4);
  assert.equal(okRes.cost, 3);
  const stamAfter = r.qOne("SELECT stamina FROM cats WHERE cat_id = 'CAT_HOPE'").stamina;
  assert.equal(stamAfter, 2, "4 plants bulk chop must deduct exactly 3 energy");
});

// 5. US-4.47 Soil Prep & Auto-Snap + US-4.51 Wet Food jump links
check("US-4.47 Soil Prep state, auto-snap priority & US-4.51 Wet Food jump links", () => {
  const r = createRuntime();
  r.setFlag("total_day", "4");
  r.sqlExec("UPDATE plots SET unlocked = 1, tested_today = 1, prep_ready_day = 5 WHERE plot_id = 'PLOT_1'");
  r.sqlExec("UPDATE plot_plants SET crop_id = 'CROP_EMPTY', remnant_id = '' WHERE plot_id = 'PLOT_1'");
  r.sqlExec("UPDATE plots SET unlocked = 1, tested_today = 1, prep_ready_day = 0 WHERE plot_id = 'PLOT_COLD_FRAME'");
  r.sqlExec("UPDATE plot_plants SET crop_id = 'CROP_EMPTY', remnant_id = '' WHERE plot_id = 'PLOT_COLD_FRAME'");
  const html = r.sandbox.PURR_UI_TABS_PLOTS.renderPlotsTab({ showPulse: false });
  assert.ok(html.includes("Soil Prep &middot; Plant Tomorrow"), "Must show unmistakable Soil Prep badge");
  assert.equal(r.sandbox.PURR_SIM_CORE.getFirstAttentionPlotId(), "PLOT_COLD_FRAME", "Auto-snap must skip Soil Prep beds");

  const items = r.sandbox.PURR_SIM_CORE.getRemainingMajorActions();
  assert.ok(items.length > 0 && typeof items[0] === "object" && items[0].targetType, "Structured jump items expected");
  r.sandbox.PURR_UI_CORE.openPendingActionsModal(items);
  assert.ok(r.getLastModal().html.includes('data-action="jump-to-task"'), "Wet Food modal must render jump-to-task buttons");
});

// 6. US-4.48 Calm Cat Dock
check("US-4.48 Calm Cat Dock (red exhausted + green available ONLY when selected cat at 0)", () => {
  const r = createRuntime();
  r.sqlExec("UPDATE cats SET unlocked = 1, stamina = 4 WHERE cat_id IN ('CAT_HOPE','CAT_DORA')");
  r.sandbox.PURR_UI_TABS_YARD.renderBottomDock({ showPulse: false });
  const calmHtml = r.getDockHtml();
  assert.ok(!calmHtml.includes("exhausted-active"), "No exhausted-active during normal play");
  assert.ok(!calmHtml.includes("available"), "No green available outline during normal play");

  r.sqlExec("UPDATE cats SET stamina = 0 WHERE cat_id = 'CAT_HOPE'");
  r.sandbox.PURR_UI_TABS_YARD.renderBottomDock({ showPulse: false });
  const exhHtml = r.getDockHtml();
  assert.ok(exhHtml.includes("exhausted-active"), "Selected cat at 0 energy must get exhausted-active");
  assert.ok(exhHtml.includes("available"), "Other unlocked cats >= 1 energy must get available when selected cat is at 0");
});

// 7. US-4.50 Chop clippers micro-icon & 0 Spent on tiles + US-4.52 interactive collapsed pills
check("US-4.50 Chop+clippers micro-icon & US-4.52 interactive collapsed sibling <button> pills", () => {
  const r = createRuntime();
  assert.ok(r.sandbox.PURR_SPRITES.getMicroIconSvg("chop_clippers").includes("chop_clippers"));
  assert.ok(r.sandbox.PURR_SPRITES.getMicroIconSvg("water_drop").includes("water_drop"));
  r.sqlExec("UPDATE plots SET unlocked = 1 WHERE plot_id = 'PLOT_COLD_FRAME'");
  r.sqlExec("UPDATE plot_plants SET crop_id = 'CROP_KALE', remnant_id = '', growth_stage = 5, days_grown = 10, harvests_this_cycle = 99 WHERE slot_id = 'PLOT_COLD_FRAME_P1'");
  r.setExpandedPlotId("PLOT_COLD_FRAME");
  const openHtml = r.sandbox.PURR_UI_TABS_PLOTS.renderPlotsTab({ showPulse: false });
  assert.ok(!openHtml.includes(">Spent<"), "Tiles must not show Spent label");
  assert.ok(openHtml.includes("chop_clippers") && openHtml.includes("Chop"), "Tile must show chop_clippers + Chop");

  r.setExpandedPlotId(null);
  const closedHtml = r.sandbox.PURR_UI_TABS_PLOTS.renderPlotsTab({ showPulse: false });
  assert.ok(closedHtml.includes('<button type="button" class="slot-pill empty" data-action="open-seed-picker"'));
  assert.ok(closedHtml.includes('<button type="button" class="slot-pill chop" data-action="open-plant-actions"'));

  // With QUICK_CLOSED unlocked, Chop pill fires quick-chop-slot
  r.sandbox.PURR_SKILL_FORK.chooseBranch("QUICK_CLOSED");
  const quickHtml = r.sandbox.PURR_UI_TABS_PLOTS.renderPlotsTab({ showPulse: false });
  assert.ok(quickHtml.includes('data-action="quick-chop-slot"'), "QUICK_CLOSED must upgrade Chop pill to quick-chop-slot");
});

// 8. US-4.53 What's New cozy visual modal, changelog.html, Intro Text Size & Roadmap sync
check("US-4.53 visual What's New modal, changelog.html & vercel.json header", () => {
  const r = createRuntime();
  const rn = r.sandbox.PURR_CONFIG.RELEASE_NOTES[r.sandbox.PURR_CONFIG.APP_VERSION];
  assert.ok(rn, "RELEASE_NOTES entry missing for current APP_VERSION");
  const text = JSON.stringify(rn);
  for (const banned of ["US-", "BUG-", "TD-", "PR #", ".js", "SQLite", "CSP"]) {
    assert.ok(!text.includes(banned), `RELEASE_NOTES contains forbidden internal token: ${banned}`);
  }
  assert.ok(Array.isArray(rn.highlights) && rn.highlights.length === 4 && rn.highlights.length <= 5, "Must have 4 visual highlights");
  for (const h of rn.highlights) {
    assert.ok(h.iconType && h.iconKey && h.title && h.blurb, `Incomplete highlight item: ${JSON.stringify(h)}`);
  }

  r.setFlag("splash_seen", "0");
  assert.equal(r.sandbox.PURR_UI_STORY.openWhatsNewModal(true), false, "Must skip auto-open on Day 0 fresh Intro");
  r.setFlag("splash_seen", "1");
  r.setFlag("last_seen_app_version", "6.2.0-c2b-spring-mvp");
  assert.equal(r.sandbox.PURR_UI_STORY.openWhatsNewModal(true), true, "Must auto-open once for returning player");
  const initialHtml = r.getLastModal().html;
  assert.ok(initialHtml.includes("wn-highlight-card") && initialHtml.includes('data-sprite-key="cat_hope"'), "Modal must show visual highlight cards");
  assert.ok(initialHtml.includes('href="./changelog.html"') && initialHtml.includes("Let's Garden!"), "Modal must link to ./changelog.html and show Let's Garden!");
  assert.ok(!initialHtml.includes("Mechanics &amp; UI Updates"), "Modal must never render wall-of-text details inline");
  assert.equal(r.getFlag("last_seen_app_version"), "6.3.0-spring-mvp");

  r.clearModal();
  assert.equal(r.sandbox.PURR_UI_STORY.openWhatsNewModal(true), false, "Must not re-open once seen");

  // Standalone changelog.html checks
  const clHtml = read("changelog.html");
  assert.ok(clHtml.includes("script-src-attr 'none'"), "changelog.html must enforce strict CSP");
  assert.ok(!/\bon[a-z]+=/i.test(clHtml) && !clHtml.includes('style="'), "changelog.html must have zero inline handlers/styles");
  assert.ok(clHtml.includes('href="./index.html"'), "changelog.html must link back to ./index.html");
  for (const m of clHtml.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)) {
    if (!m[1].endsWith(".html")) assert.ok(m[1].endsWith("?v=630"), `changelog.html asset missing ?v=630: ${m[1]}`);
  }
  const vj = JSON.parse(read("vercel.json"));
  const clHeader = (vj.headers || []).find((h) => h.source === "/changelog.html");
  assert.ok(clHeader && clHeader.headers.some((x) => x.key === "Cache-Control" && x.value.includes("must-revalidate")), "vercel.json must revalidate /changelog.html");
});

check("Intro Card 1 renders Theme + Standard/Large Text picker & plannedReleases/ROADMAP synced", () => {
  const r = createRuntime();
  r.sandbox.PURR_UI_STORY.showIntroModal(true, 0);
  const introHtml = r.getLastModal().html;
  assert.ok(introHtml.includes('data-action="set-theme-mode"'), "Intro Card 1 must include Theme selector");
  assert.ok(introHtml.includes('data-action="set-text-size"') && introHtml.includes("Standard") && introHtml.includes("Large Text"), "Intro Card 1 must include Standard / Large Text picker");
  r.sandbox.PURR_UI_CORE.setTextSize("large", "intro");
  assert.equal(r.getFlag("large_text_enabled"), "1", "setTextSize('large') must persist large_text_enabled='1'");
  r.sandbox.PURR_UI_CORE.setTextSize("standard", "intro");
  assert.equal(r.getFlag("large_text_enabled"), "0", "setTextSize('standard') must persist large_text_enabled='0'");

  const pr = r.sandbox.PURR_CONFIG.getSpringData().plannedReleases;
  assert.ok(pr.currentVersion.includes("6.3.0"), "plannedReleases.currentVersion must be 6.3.0");
  assert.ok(pr.milestones.some((m) => m.tag.includes("Live Now") && m.tag.includes("6.3.0")), "plannedReleases must list v6.3.0 as Live Now");
  assert.ok(pr.milestones.some((m) => m.tag.includes("Next Up") && m.tag.includes("6.4.0")), "plannedReleases must list v6.4.0 as Next Up");
  const roadmap = read("docs/ROADMAP.md");
  assert.ok(roadmap.includes("v6.3.0 (Current / Live)") && roadmap.includes("v6.4.0 (Next Up)"), "docs/ROADMAP.md must list v6.3.0 Current/Live and v6.4.0 Next Up");
});

// 9. BUG-19 all 4 fixes
check("BUG-19 (a)-(d) first_bed overview, Chippy visit, Primary Seed Picker, telemetry", () => {
  const r = createRuntime();
  // (a) seen_overview_first_bed fires even when guide_seen_plot_detail === "1"
  r.setFlag("guide_seen_plot_detail", "1");
  r.setFlag("seen_overview_first_bed", "0");
  r.sqlExec("UPDATE plots SET unlocked = 1 WHERE plot_id = 'PLOT_COLD_FRAME'");
  r.sandbox.PURR_SIM_GARDEN.togglePlot("PLOT_COLD_FRAME");
  assert.equal(r.getFlag("seen_overview_first_bed"), "1", "BUG-19a: first_bed must still fire");

  // (b) Chippy natural visit stamps chippy_last_visit_day
  assert.ok(read("sim-story.js").includes('ctx.setFlag("chippy_last_visit_day", String(totalDay));'));

  // (c) Companion crop must not get green .ideal highlight in Primary Seed Picker
  const gardenSrc = read("ui-modals-garden.js");
  assert.ok(gardenSrc.includes("isMismatchInPrimary"), "BUG-19c: Seed Picker must guard Companion crops in Primary slots");

  // (d) Telemetry includes non-zero inventory and berry_patch
  r.sandbox.PURR_SIM_CORE.addItemQty("ITEM_LEAVES", 5);
  const tel = r.sandbox.PURR_SIM_RHYTHM.buildPlaytestTelemetry();
  assert.ok(tel.inventory && tel.inventory.ITEM_LEAVES > 0, "BUG-19d: telemetry must include non-zero inventory");
  assert.ok("berry_patch" in tel, "BUG-19d: telemetry must include berry_patch");
});

// 10. Idempotent migrations 6.2c -> 6.3 and 6.2c2a -> 6.3
check("Idempotent migrations 6.2c -> 6.3 and 6.2c2a -> 6.3", () => {
  for (const oldVer of ["6.2c", "6.2c2a"]) {
    const r = createRuntime(oldVer);
    assert.equal(r.qOne("SELECT val FROM app_meta WHERE key = 'schema_version'").val, "6.3");
    const snap1 = JSON.stringify(r.qAll("SELECT flag_key, flag_val FROM story_flags ORDER BY flag_key"));
    r.sandbox.PURR_DB_SCHEMA.migrateDbIfNeeded();
    const snap2 = JSON.stringify(r.qAll("SELECT flag_key, flag_val FROM story_flags ORDER BY flag_key"));
    assert.equal(snap1, snap2, `Migration ${oldVer} -> 6.3 must be idempotent`);
  }
});

// 11. 14-day Spring-to-Summer soak test
check("14-day Spring-to-Summer soak test (zero NaN/errors, clean transitions)", () => {
  const r = createRuntime();
  r.setFlag("splash_seen", "1");
  r.setFlag("feeder_checked_today", "1");
  for (let d = 1; d <= 14; d++) {
    r.sandbox.PURR_SIM_RHYTHM.confirmAdvanceToMorning();
    assert.ok(!Number.isNaN(r.getIntFlag("total_day", NaN)));
  }
  assert.equal(r.getFlag("season"), "Summer", "Day 15 must transition to Summer");
  assert.equal(r.getIntFlag("total_day"), 15);
  const tel = r.sandbox.PURR_SIM_RHYTHM.buildPlaytestTelemetry();
  assert.equal(tel.app_version, "6.3.0-spring-mvp");
});

console.log(`=== v6.3.0 Verification Summary: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
