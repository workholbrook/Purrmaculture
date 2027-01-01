#!/usr/bin/env node
// Verification suite for Purrmaculture v6.5.0-spring-mvp (Schema 6.5)
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

let passed = 0;
let failed = 0;
function check(name, fn) {
  try {
    const info = fn();
    passed += 1;
    console.log(`PASS: ${name}${info ? ` (${info})` : ""}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}\n  ${err && err.message ? err.message : err}`);
  }
}

function createSqlJsAdapter(db) {
  return {
    run(sql) { db.exec(sql); },
    prepare(sql) {
      const stmt = db.prepare(sql);
      const isReader = /^\s*(SELECT|PRAGMA|WITH|EXPLAIN)\b/i.test(sql);
      let params = [], rows = null, idx = -1, done = false;
      return {
        bind(p = []) { params = Array.isArray(p) ? p : []; rows = null; idx = -1; done = false; },
        step() {
          if (done) return false;
          if (!isReader) { stmt.run(...params); done = true; return false; }
          if (rows === null) rows = stmt.all(...params);
          idx += 1;
          return idx < rows.length;
        },
        getAsObject() { return rows && rows[idx] ? { ...rows[idx] } : {}; },
        free() {}
      };
    },
    export() { return new Uint8Array(); }
  };
}

function bootHeadless() {
  const sqlite = new DatabaseSync(":memory:");
  const mem = new Map();
  const win = {
    location: { protocol: "https:" },
    addEventListener() {},
    PURR_PLANT_REGIONS: {},
    PURR_PLANT_DATA: null
  };
  const sandbox = {
    window: win, console, Math, Date, JSON, Object, Array, String, Number, Boolean, RegExp, Set, Map, Error,
    localStorage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) },
    document: { addEventListener() {}, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], body: { classList: { add() {}, remove() {}, toggle() {} }, dataset: {} } },
    setTimeout: () => 0, clearTimeout() {}
  };
  win.window = win;
  const ctxVm = vm.createContext(sandbox);
  const load = (f) => vm.runInContext(read(f), ctxVm, { filename: f });
  [
    "plants-midwest-6a.js", "spring-data.js", "spring-story-expansion.js",
    "purr-config.js", "purr-quality.js", "purr-crew.js",
    "purr-plant-sprites.js", "purr-sprites.js", "purr-sprite-assets.js",
    "db.js", "db-schema.js", "sim-core.js", "sim-yard.js", "sim-story.js", "sim-rhythm.js"
  ].forEach(load);

  const CFG = win.PURR_CONFIG;
  const PLANT_PACK = CFG.getPlantPack(CFG.REGION_ID);
  const H = CFG.ensurePackHelpers(PLANT_PACK);
  const SPRING = CFG.getSpringData();
  const DB = win.PURR_DB;
  const SCHEMA = win.PURR_DB_SCHEMA;
  const QUALITY = win.PURR_QUALITY;
  const CREW = win.PURR_CREW;
  const CORE = win.PURR_SIM_CORE;
  const YARD = win.PURR_SIM_YARD;
  const STORY = win.PURR_SIM_STORY;
  const RHYTHM = win.PURR_SIM_RHYTHM;
  const SPR = win.PURR_SPRITES;

  DB.setDb(createSqlJsAdapter(sqlite));
  const shared = Object.assign({}, CFG, {
    PLANT_PACK, H, SPRING, QUALITY, CREW,
    getDb: DB.getDb, getStorageMode: DB.getStorageMode,
    execSql: DB.execSql, qAll: DB.qAll, qOne: DB.qOne, withTx: DB.withTx,
    getFlag: DB.getFlag, getIntFlag: DB.getIntFlag, setFlag: DB.setFlag,
    bumpDailyStat: DB.bumpDailyStat, addLog: DB.addLog, saveDb: async () => {},
    calcBucketLevel: SCHEMA.calcBucketLevel, calcCrewLevel: SCHEMA.calcCrewLevel,
    syncReadySkillStates: SCHEMA.syncReadySkillStates,
    getActiveCatId: () => "CAT_HOPE", setActiveCatId() {}, setExpandedPlotId() {}, setActiveTab() {},
    showToast() {}, triggerHaptic() {}, renderAll() {}, applyWeatherAtmosphere() {},
    openModal() {}, closeModal() {}, maybeOpenUnlockModal() {}, openMorningBriefingModal() {},
    openOutOfEnergyModal() {}, getSpriteSvg: SPR.getSpriteSvg,
    getStoryExpansion: () => win.PURR_SPRING_STORY_EXPANSION
  });
  Object.assign(shared, {
    getItemQty: CORE.getItemQty, addItemQty: CORE.addItemQty, findAvailableGreen: CORE.findAvailableGreen,
    getActiveCat: CORE.getActiveCat, calcCostForCat: CORE.calcCostForCat, calcCost: CORE.calcCost,
    getEffectiveSpotSoil: CORE.getEffectiveSpotSoil, isPlotCrowded: CORE.isPlotCrowded,
    hasActiveSkill: CORE.hasActiveSkill, bumpActionSeq: CORE.bumpActionSeq,
    spendStamina: CORE.spendStamina, awardXp: CORE.awardXp, triggerDiscoveryRoll: CORE.triggerDiscoveryRoll,
    getCatName: CORE.getCatName
  });
  [QUALITY, CREW, SPR, DB, SCHEMA, CORE, YARD, STORY, RHYTHM].forEach((m) => m && m.init && m.init(shared));
  return { sqlite, win, CFG, PLANT_PACK, SPRING, DB, SCHEMA, QUALITY, CREW, CORE, YARD, STORY, RHYTHM, SPR, shared };
}

check("?v=650a cache-buster sync & zero stale ?v=650/?v=640f", () => {
  for (const f of ["index.html", "privacy.html", "changelog.html", "growing-guide.html", "app-boot.js"]) {
    const s = read(f);
    assert.ok(s.includes("650a"), `${f} missing 650a`);
    assert.ok(!/\?v=640[a-f]?\b/.test(s), `${f} has stale ?v=640*`);
    assert.ok(!/\?v=650([^a-z0-9]|$)/.test(s), `${f} has stale ?v=650`);
  }
  return "all 5 files synced";
});

check("purr-crew.js load order before sprites/schema/sim/ui in index.html", () => {
  const html = read("index.html");
  const idxCrew = html.indexOf("purr-crew.js");
  assert.ok(idxCrew > 0, "missing purr-crew.js");
  for (const later of ["purr-sprites.js", "db-schema.js", "sim-core.js", "ui-cat-customizer.js", "ui-modals-story.js"]) {
    assert.ok(idxCrew < html.indexOf(later), `purr-crew.js must precede ${later}`);
  }
  return "load order valid";
});

check("Zero tracked raw PNGs and zero tracked _qa-*-contact.png files", () => {
  const tracked = execSync("git ls-files", { cwd: ROOT, encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
  const bad = tracked.filter((f) => f.startsWith("assets/raw/") || /_qa-.*-contact\.png$/.test(f));
  assert.equal(bad.length, 0, `Tracked QA/raw files found: ${bad.join(", ")}`);
  return "0 tracked raw/QA PNGs";
});

check("11 atlases (incl. weather-ui) & 3 scene .webp files (<= 110 KB each)", () => {
  const atlases = [
    "assets/sprites/atlas.yard-critters.json",
    "assets/sprites/plants/atlas.day1-plants.json",
    "assets/sprites/botanical/atlas.botanical-extras.json",
    "assets/sprites/nightshades/atlas.nightshades.json",
    "assets/sprites/items/atlas.compost-items.json",
    "assets/sprites/soil/atlas.sown-soil.json",
    "assets/sprites/spring/atlas.spring-crops-groups.json",
    "assets/sprites/spring-extra/atlas.spring-crops-extra.json",
    "assets/sprites/weeds-salvage/atlas.weeds-and-salvage.json",
    "assets/sprites/stations/atlas.beds-and-stations.json",
    "assets/sprites/weather-ui/atlas.weather-ui.json"
  ];
  for (const a of atlases) {
    assert.ok(fs.existsSync(path.join(ROOT, a)), `Missing atlas: ${a}`);
  }
  const scenes = [
    "assets/scenes/scene-intro-travesty.webp",
    "assets/scenes/scene-intro-porch-stage.webp",
    "assets/scenes/scene-intro-first-light.webp"
  ];
  for (const s of scenes) {
    const st = fs.statSync(path.join(ROOT, s));
    assert.ok(st.size <= 110 * 1024, `${s} exceeds 110 KB (${(st.size / 1024).toFixed(1)} KB)`);
  }
  return `11 atlases, 3 scenes <= 110KB`;
});

check("data-action & data-change-action parity across HTML/JS", () => {
  const actionsSrc = read("purr-actions.js");
  const regClick = new Set([...actionsSrc.matchAll(/register\("([^"]+)"/g)].map((m) => m[1]));
  const regChange = new Set([...actionsSrc.matchAll(/registerChange\("([^"]+)"/g)].map((m) => m[1]));
  const jsFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith(".js") || f.endsWith(".html"));
  for (const f of jsFiles) {
    const s = read(f);
    for (const m of s.matchAll(/data-action="([a-z0-9-]+)"/g)) {
      if (!regClick.has(m[1])) throw new Error(`${f}: unregistered data-action="${m[1]}"`);
    }
    for (const m of s.matchAll(/data-change-action="([a-z0-9-]+)"/g)) {
      if (!regChange.has(m[1])) throw new Error(`${f}: unregistered data-change-action="${m[1]}"`);
    }
  }
  return `${regClick.size} click, ${regChange.size} change actions`;
});

check("Zero player-facing dev jargon in RELEASE_NOTES[6.5.0] & discoverable compost copy", () => {
  const app = bootHeadless();
  const rn = app.CFG.RELEASE_NOTES["6.5.0-spring-mvp"];
  assert.ok(rn && rn.highlights.length <= 5, "v6.5.0 highlights <= 5");
  const blob = [rn.title, rn.subtitle, ...rn.highlights.flatMap((h) => [h.title, h.blurb])].join(" ");
  for (const banned of [/\bsprite\b/i, /\bSVG\b/, /\bWebP\b/i, /\bDOM\b/, /\batlas\b/i, /\bmodal\b/i, /\bUI\b/]) {
    assert.ok(!banned.test(blob), `Dev jargon ${banned} in RELEASE_NOTES 6.5.0`);
  }
  const modalSrc = read("ui-compost-modal.js");
  for (const banned of ["1+2", "2+1", "2+3", "3+2", "round down", "leftover"]) {
    assert.ok(!modalSrc.toLowerCase().includes(banned), `Forbidden formula term "${banned}" in ui-compost-modal.js`);
  }
  return "clean player copy";
});

check("Multi-day compost curing (1/2/3 days + returning mid-cure save default)", () => {
  const app = bootHeadless();
  app.SCHEMA.seedFreshDb();
  const Q = app.QUALITY;
  assert.equal(Q.computeCompostBatch(0, 0).cureDays, 0);
  assert.equal(Q.computeCompostBatch(1, 0).cureDays, 1);
  assert.equal(Q.computeCompostBatch(1, 2).cureDays, 1);
  assert.equal(Q.computeCompostBatch(2, 2).cureDays, 2);
  assert.equal(Q.computeCompostBatch(2, 3).cureDays, 2);
  assert.equal(Q.computeCompostBatch(3, 3).cureDays, 3);

  // Test 3-day countdown
  app.DB.setFlag("compost_curing", "1");
  app.DB.setFlag("compost_days_left", "3");
  app.DB.setFlag("compost_ready", "0");
  app.RHYTHM.confirmAdvanceToMorning();
  assert.equal(app.DB.getFlag("compost_curing"), "1");
  assert.equal(app.DB.getFlag("compost_ready"), "0");
  assert.equal(app.DB.getFlag("compost_days_left"), "2");
  app.RHYTHM.confirmAdvanceToMorning();
  assert.equal(app.DB.getFlag("compost_days_left"), "1");
  app.RHYTHM.confirmAdvanceToMorning();
  assert.equal(app.DB.getFlag("compost_curing"), "0");
  assert.equal(app.DB.getFlag("compost_ready"), "1");

  // Returning mid-cure ?v=640f save with compost_days_left missing/0
  app.DB.setFlag("compost_curing", "1");
  app.DB.setFlag("compost_days_left", "0");
  app.DB.setFlag("compost_ready", "0");
  app.RHYTHM.confirmAdvanceToMorning();
  assert.equal(app.DB.getFlag("compost_ready"), "1");
  return "1/2/3-day & legacy mid-cure verified";
});

check("XP retune & Dora Lv 3/5 Beyond-the-Yard forage caps", () => {
  const app = bootHeadless();
  app.SCHEMA.seedFreshDb();
  assert.equal(app.STORY.getOutsideForageState().stage1.cap, 3);
  app.DB.execSql("UPDATE skill_buckets SET level = 3 WHERE bucket_id = 'BUCKET_GUILDS'");
  assert.equal(app.STORY.getOutsideForageState().stage1.cap, 4);
  app.DB.execSql("UPDATE skill_buckets SET level = 5 WHERE bucket_id = 'BUCKET_GUILDS'");
  assert.equal(app.STORY.getOutsideForageState().stage1.cap, 5);
  return "Lv1->3, Lv3->4, Lv5->5";
});

check("US-4.29 custom cat name/pronouns/presets/custom + formatCrewText + porch stage", () => {
  const app = bootHeadless();
  app.SCHEMA.seedFreshDb();
  assert.equal(app.CREW.COAT_PRESET_LIST.length, 8);
  app.DB.execSql(
    "UPDATE cats SET name = ?, pronouns = 'they', coat_preset = 'custom', coat_custom_json = ? WHERE cat_id = 'CAT_HOPE'",
    ["O'Malley", JSON.stringify({ pattern: "calico", head: "snow", accent: "ginger", eye: "sky" })]
  );
  const svg = app.SPR.getSpriteSvg("cat_hope");
  assert.ok(svg.includes("#38bdf8"), "custom eye color rendered");
  const txt = app.CREW.formatCrewText("Hope checks her feeder with hope for spring.");
  assert.ok(txt.includes("O'Malley checks their feeder with hope"), `Unexpected: ${txt}`);
  const nbr = app.CREW.formatCrewText("Felix watches his fence with Hope.");
  assert.ok(nbr.includes("Felix watches his fence with O'Malley."), `Neighbor pronoun altered: ${nbr}`);
  const stage = app.CREW.renderPorchStage({});
  for (const s of ["scene-slot--hope", "scene-slot--dora", "scene-slot--treegle", "scene-slot--doc"]) {
    assert.ok(stage.includes(s), `Missing slot ${s}`);
  }
  assert.ok(!stage.includes('style="'), "stage has inline style");
  return "8 presets, custom SVG, formatCrewText, 4-slot stage ok";
});

check("CROP_POLE_BEAN data & Plant Library count (48)", () => {
  const app = bootHeadless();
  const pb = app.PLANT_PACK.crops.find((c) => c.crop_id === "CROP_POLE_BEAN");
  assert.ok(pb, "CROP_POLE_BEAN missing");
  assert.equal(pb.family, "Fabaceae");
  assert.equal(pb.sprite_key, "crop_pole_bean");
  const totalSpecies = app.PLANT_PACK.crops.filter((c) => c.slot_type !== "SYSTEM").length;
  assert.equal(totalSpecies, 48, `Expected 48 species, got ${totalSpecies}`);
  return "48 species verified";
});

check("v6.5.0a UX polish: blue drop, WN 3-pill, bed grid, Stash stack, Crew badge, label", () => {
  const app = bootHeadless();
  const dropSvg = app.SPR.getMicroIconSvg("water_drop");
  assert.ok(dropSvg.includes("#38bdf8") && dropSvg.includes("#0284c7"), "water_drop micro-icon must be vibrant blue");
  assert.ok(read("ui-whats-new.js").includes("slice(-3).reverse()"), "What's New must cap pill bar to newest 3");
  assert.ok(read("ui-whats-new.js").includes("aria-pressed="), "What's New pills need aria-pressed");
  assert.ok(read("ui-cat-customizer.js").includes("Name (max 12 chars)"), "Customizer label updated");
  const plotsSrc = read("ui-tabs-plots.js");
  assert.ok(plotsSrc.includes('label: "Test"') && plotsSrc.includes("bed-action-grid"), "Test label & bed-action-grid present");
  assert.ok(plotsSrc.includes("+2 Max ⚡"), "Crew +2 Max ⚡ badge present");
  assert.ok(read("ui-tabs-yard.js").includes("groupByBase"), "Stacked graded Stash grouping present");
  assert.ok(!read("ui-tabs-yard.js").includes("<strong>Weather:</strong>"), "Weather: prefix dropped");
  return "all v6.5.0a UX assertions passed";
});

console.log(`\nv6.5.0 verify summary: ${passed} passed, ${failed} failed`);
process.exit(failed > 0 ? 1 : 0);
