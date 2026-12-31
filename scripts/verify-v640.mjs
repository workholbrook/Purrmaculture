#!/usr/bin/env node
// Purr-maculture v6.4.0 verification suite + headless compost/quality soak test
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execSync } from "node:child_process";

const ROOT = process.cwd();
let failures = 0;

function assert(cond, msg) {
  if (!cond) {
    console.error("FAIL:", msg);
    failures++;
  } else {
    console.log("PASS:", msg);
  }
}

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), "utf8");
}

function loadScript(rel, sandbox) {
  vm.runInContext(read(rel), sandbox, { filename: rel });
}

// 1. Static standing gates
const exempt = new Set(["spring-data.js", "plants-midwest-6a.js", "spring-story-expansion.js"]);
const rootFiles = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html") || f.endsWith(".js"));
for (const f of rootFiles) {
  const txt = read(f);
  const lines = txt.split(/\r?\n/).length - (txt.endsWith("\n") ? 1 : 0);
  if (!exempt.has(f)) {
    assert(lines <= 500, `${f} <= 500 lines (${lines}L)`);
  }
  assert(!/[—–]/.test(txt), `${f} has zero em/en dashes`);
  assert(!/(46845|Fort Wayne|Allen County|0\.33-acre)/i.test(txt), `${f} has zero forbidden geo strings`);
  assert(!/\bon(click|change|input|submit|load|error|focus|blur|key(down|up|press)|mouse[a-z]+|touch[a-z]+)\s*=/.test(txt), `${f} has zero inline on*`);
  assert(!txt.includes('style="'), `${f} has zero inline style="`);
  assert(!/\.style\./.test(txt), `${f} has zero .style. mutations`);
}

// 2. Cache-buster sync & raw asset tracking
for (const f of ["index.html", "privacy.html", "changelog.html", "app-boot.js"]) {
  const txt = read(f);
  assert(txt.includes("?v=640") || txt.includes('version: "640"'), `${f} uses v640`);
  assert(!/\?v=631[a-h]?([^a-z0-9]|$)/.test(txt), `${f} has no stale ?v=631*`);
}
const trackedRaw = execSync("git ls-files assets/raw", { encoding: "utf8" }).trim();
assert(trackedRaw === "", "git ls-files assets/raw is empty");

// 3. Atlas hygiene (7 atlases, 12 new spring sprites, zero group alias collision)
const springAtlas = JSON.parse(read("assets/sprites/spring/atlas.spring-crops-groups.json"));
assert(springAtlas.sprites.length === 12, `spring-crops-groups atlas has 12 sprites (${springAtlas.sprites.length})`);
for (const s of springAtlas.sprites) {
  assert(fs.existsSync(path.join(ROOT, s.file)), `sprite file exists: ${s.file}`);
}
const compostAtlas = JSON.parse(read("assets/sprites/items/atlas.compost-items.json"));
assert(!compostAtlas.aliases.group_browns && !compostAtlas.aliases.group_greens, "atlas.compost-items.json removed old group_* aliases");
const appBoot = read("app-boot.js");
const atlasMatches = appBoot.match(/atlas\.[^"]+\.json\?v=640/g) || [];
assert(atlasMatches.length === 7, `app-boot.js loads all 7 atlases at ?v=640 (${atlasMatches.length})`);

// 4. Community art/plant notes & jargon-free player copy
const jargonRe = /\b(sprite|svg|webp|sqlite|atlas|modal|ui)\b/i;
for (const rel of ["PLAYTESTING.md", "README.md"]) {
  const doc = read(rel);
  assert(/human-designed artwork/i.test(doc), `${rel} includes human-designed artwork note`);
  assert(/plant/i.test(doc) && /cat safety/i.test(doc), `${rel} includes plant submission & cat safety note`);
  assert(!jargonRe.test(doc), `${rel} has zero dev jargon`);
}
const changelog = read("changelog.html");
assert(changelog.includes('id="v6-4-0"'), "changelog.html has #v6-4-0 anchor");
assert(/human-designed artwork/i.test(changelog), "changelog.html includes human-designed artwork note");
const storyMod = read("ui-modals-story.js");
assert(/Art &amp; Plant Ideas/i.test(storyMod), "ui-modals-story.js includes art & plant ideas callout");

// 5. Execute config, quality, plant sprites, sprite assets in sandbox
const sandbox = { window: {}, console, Math, Object, Array, Number, String, JSON, Boolean, Set, Map };
sandbox.window = sandbox;
vm.createContext(sandbox);
loadScript("purr-config.js", sandbox);
loadScript("purr-quality.js", sandbox);
loadScript("purr-plant-sprites.js", sandbox);
loadScript("purr-sprite-assets.js", sandbox);

const CFG = sandbox.PURR_CONFIG;
const Q = sandbox.PURR_QUALITY;
const PS = sandbox.PURR_PLANT_SPRITES;
const SA = sandbox.PURR_SPRITE_ASSETS;

assert(CFG.APP_VERSION === "6.4.0-spring-mvp", "APP_VERSION is 6.4.0-spring-mvp");
assert(CFG.SCHEMA_VERSION === "6.4", "SCHEMA_VERSION is 6.4");
assert(CFG.RELEASE_NOTES["6.4.0-spring-mvp"].highlights.length === 5, "v6.4.0 has 5 What's New highlight cards");
for (const h of CFG.RELEASE_NOTES["6.4.0-spring-mvp"].highlights) {
  assert(!jargonRe.test(h.title + " " + h.blurb), `What's New card '${h.title}' has zero dev jargon`);
  assert(!/[—–]/.test(h.title + " " + h.blurb), `What's New card '${h.title}' has zero em/en dashes`);
  assert(h.blurb.split(/\s+/).length <= 12, `What's New blurb <= 12 words: '${h.blurb}'`);
}
const missedFrom62 = CFG.getMissedReleases("6.2.0").map((r) => r.version);
assert(missedFrom62.join(",") === "6.3.0,6.3.1,6.4.0", `Catch-up queue 6.2.0 -> ${missedFrom62.join(",")}`);

// 6. Compost mix matrix assertions
const matrixCases = [
  [0, 0, false, 0, 0],
  [1, 0, true, 1, 1],
  [0, 3, true, 1, 1],
  [1, 1, true, 2, 1],
  [1, 3, true, 2, 1],
  [3, 1, true, 2, 1],
  [2, 2, true, 2, 2],
  [2, 3, true, 2, 2],
  [3, 2, true, 2, 2],
  [3, 3, true, 3, 3]
];
for (const [g, b, expValid, expTier, expYield] of matrixCases) {
  const res = Q.computeCompostBatch(g, b);
  assert(res.valid === expValid && res.tier === expTier && res.yieldQty === expYield,
    `computeCompostBatch(${g},${b}) => valid=${res.valid} tier=${res.tier} yield=${res.yieldQty}`);
}

const p1 = Q.getCompostPotency(1);
const p2 = Q.getCompostPotency(2);
const p3 = Q.getCompostPotency(3);
assert(p1.om < p2.om && p2.om < p3.om && p1.n < p2.n && p2.n < p3.n, "Compost potency scales Low < Good < Rich");

// 7. Mock Schema 6.3.1 -> 6.4 inventory backfill & quality stock
const inv = new Map([
  ["ITEM_COMPOST", { item_id: "ITEM_COMPOST", name: "Good Compost", qty: 2, sprite_key: "item_compost", base_item_id: "", quality_tier: 2 }],
  ["ITEM_HARDWOOD_TWIGS", { item_id: "ITEM_HARDWOOD_TWIGS", name: "Hardwood Twigs", qty: 3, sprite_key: "item_leaves", base_item_id: "", quality_tier: 2 }],
  ["ITEM_PLANTAIN", { item_id: "ITEM_PLANTAIN", name: "Plantain", qty: 1, sprite_key: "item_herb", base_item_id: "", quality_tier: 2 }]
]);
Q.init({
  esc: CFG.esc,
  formatItemName: CFG.formatItemName,
  COMPOST_GREEN_IDS: ["ITEM_COMPOST_GREENS", "ITEM_PLANTAIN"],
  getItemQty: (id) => (inv.get(id)?.qty || 0),
  qOne: (sql, params) => inv.get(params[0]) || null,
  qAll: () => Array.from(inv.values()),
  execSql: (sql, params) => {
    if (sql.startsWith("INSERT OR IGNORE INTO inventory")) {
      const [item_id, name, category, qty, sprite_key, tags_json, desc_text, base_item_id, quality_tier] = params;
      if (!inv.has(item_id)) inv.set(item_id, { item_id, name, category, qty, sprite_key, tags_json, desc_text, base_item_id, quality_tier });
    } else if (sql.includes("WHERE item_id = '")) {
      const mId = sql.match(/WHERE item_id = '([^']+)'/);
      const mT = sql.match(/quality_tier = (\d)/);
      if (mId && inv.has(mId[1])) {
        inv.get(mId[1]).base_item_id = "ITEM_COMPOST";
        inv.get(mId[1]).quality_tier = Number(mT[1]);
      }
    } else if (sql.startsWith("UPDATE inventory SET sprite_key = ?")) {
      const [sk, id] = params;
      if (inv.has(id)) inv.get(id).sprite_key = sk;
    } else if (sql.startsWith("UPDATE inventory SET qty = MAX(0, qty + ?)")) {
      const [delta, baseId, tier, id] = params;
      if (inv.has(id)) {
        const row = inv.get(id);
        row.qty = Math.max(0, row.qty + delta);
        row.base_item_id = baseId;
        row.quality_tier = tier;
      }
    }
  },
  qAll: () => Array.from(inv.values()).filter((r) => r.base_item_id === "ITEM_COMPOST" || r.item_id === "ITEM_COMPOST")
});
Q.runSchemaBackfill();
assert(inv.get("ITEM_COMPOST").base_item_id === "ITEM_COMPOST" && inv.get("ITEM_COMPOST").quality_tier === 2, "ITEM_COMPOST mapped to tier 2");
assert(inv.has("ITEM_COMPOST_LOW") && inv.has("ITEM_COMPOST_HIGH"), "ITEM_COMPOST_LOW and ITEM_COMPOST_HIGH seeded");
assert(inv.get("ITEM_HARDWOOD_TWIGS").sprite_key === "item_twigs", "ITEM_HARDWOOD_TWIGS backfilled to item_twigs");
assert(inv.get("ITEM_PLANTAIN").sprite_key === "crop_plantain", "ITEM_PLANTAIN backfilled to crop_plantain");
Q.addQualityItem("ITEM_COMPOST", 3, 3);
Q.addQualityItem("ITEM_COMPOST", 1, 1);
const qs = Q.getQualityStock("ITEM_COMPOST");
assert(qs.total === 6 && qs.byTier[1] === 1 && qs.byTier[2] === 2 && qs.byTier[3] === 3, `getQualityStock combined total=${qs.total}`);

// 8. Dedicated plant/herb/group SVG fallbacks + Day 0 Sown Soil parity
for (const k of ["group_browns", "group_greens", "group_herbs", "crop_plantain", "crop_chickweed", "crop_nasturtium", "crop_marigold", "crop_kale", "crop_lettuce", "crop_spinach", "crop_radish", "crop_pea"]) {
  assert(Boolean(PS.renderFallback(k)), `PURR_PLANT_SPRITES fallback exists for ${k}`);
}
SA.registerAtlas(JSON.parse(read("assets/sprites/soil/atlas.sown-soil.json")));
SA.registerAtlas(springAtlas);
for (const cropKey of ["crop_plantain", "crop_chickweed", "crop_nasturtium", "crop_marigold", "crop_kale", "crop_lettuce", "crop_spinach", "crop_radish", "crop_pea"]) {
  const day0 = SA.resolveStageKey(cropKey, { days_grown: 0, growth_stage: 0 });
  const day1 = SA.resolveStageKey(cropKey, { days_grown: 1, growth_stage: 1 });
  assert(day0.startsWith("soil_sown_"), `${cropKey} Day 0 uses sown soil (${day0})`);
  assert(day1 === "" || day1 === cropKey, `${cropKey} Day 1+ switches to dedicated webp (stageOverride='${day1}')`);
}

// 9. Headless 1,000-day soak test over compost matrix + quality potency
for (let d = 1; d <= 1000; d++) {
  const g = d % 4;
  const b = (d * 3) % 4;
  const mix = Q.computeCompostBatch(g, b);
  if (g === 0 && b === 0) {
    if (mix.valid) { failures++; console.error("FAIL: soak 0+0 valid"); break; }
  } else {
    const pot = Q.getCompostPotency(mix.tier);
    if (!Number.isFinite(pot.om) || !Number.isFinite(pot.n) || mix.yieldQty < 1 || mix.yieldQty > 3) {
      failures++; console.error("FAIL: soak invalid potency/yield on day", d); break;
    }
  }
}
console.log("PASS: 1,000-day headless compost/quality soak completed with zero NaNs");

// 10. Check plants-midwest-6a.js untouched vs origin/main
const plantDiff = execSync("git diff origin/main -- plants-midwest-6a.js", { encoding: "utf8" }).trim();
assert(plantDiff === "", "plants-midwest-6a.js is untouched");

if (failures > 0) {
  console.error(`\nFAILED with ${failures} error(s).`);
  process.exit(1);
}
console.log("\nALL v6.4.0 CHECKS PASSED!");
