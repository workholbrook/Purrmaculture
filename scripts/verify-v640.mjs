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
for (const f of ["index.html", "privacy.html", "changelog.html", "growing-guide.html", "app-boot.js"]) {
  const txt = read(f);
  assert(txt.includes("?v=640f") || txt.includes('version: "640f"'), `${f} uses v640f`);
  assert(!/\?v=631[a-h]?([^a-z0-9]|$)/.test(txt), `${f} has no stale ?v=631*`);
  assert(!/\?v=640[a-e]?([^a-z0-9]|$)/.test(txt), `${f} has no stale ?v=640[a-e]?`);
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
const atlasMatches = appBoot.match(/atlas\.[^"]+\.json\?v=640f/g) || [];
assert(atlasMatches.length === 7, `app-boot.js loads all 7 atlases at ?v=640f (${atlasMatches.length})`);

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

// 10. ctx.* parity audit + end-to-end compost-submit click regression test
const bootMatch = appBoot.match(/function buildSharedContext\(\) \{([\s\S]*?)\n  \}/);
const bootCtxSource = (bootMatch ? bootMatch[1] : "") + "\n" + read("purr-config.js");
for (const file of ["ui-compost-modal.js", "ui-modals-story.js", "ui-modals-garden.js", "ui-tabs-yard.js", "purr-quality.js"]) {
  const txt = read(file);
  const keys = [...new Set([...txt.matchAll(/\bctx\.([a-zA-Z_][a-zA-Z0-9_]*)/g)].map((x) => x[1]))];
  const missing = keys.filter((k) => !new RegExp("\\b" + k + "\\b").test(bootCtxSource));
  assert(missing.length === 0, `${file} ctx.* parity (missing: ${missing.join(",") || "none"})`);
}

const e2eBox = { window: {}, console, Math, Object, Array, Number, String, JSON, Boolean, Set, Map };
e2eBox.window = e2eBox;
vm.createContext(e2eBox);
loadScript("purr-config.js", e2eBox);
loadScript("purr-quality.js", e2eBox);
loadScript("sim-yard.js", e2eBox);
loadScript("ui-compost-modal.js", e2eBox);
loadScript("purr-actions.js", e2eBox);

const e2eFlags = { compost_curing: "0", compost_ready: "0", compost_has_invasive: "0", compost_batch_tier: "2", compost_batch_yield: "2" };
const e2eInv = new Map([
  ["ITEM_COMPOST_GREENS", 3],
  ["ITEM_LEAVES", 2],
  ["ITEM_HARDWOOD_TWIGS", 2],
  ["ITEM_COMPOST", 0],
  ["ITEM_COMPOST_LOW", 0],
  ["ITEM_COMPOST_HIGH", 0]
]);
const e2eOrder = [];
let e2eDocUnlocked = false;
let e2eModalHtml = "";
const e2eCtx = {
  esc: e2eBox.PURR_CONFIG.esc,
  formatItemName: e2eBox.PURR_CONFIG.formatItemName,
  COMPOST_GREEN_IDS: ["ITEM_COMPOST_GREENS", "ITEM_CLOVER"],
  QUALITY: e2eBox.PURR_QUALITY,
  getFlag: (k, d = "") => (Object.prototype.hasOwnProperty.call(e2eFlags, k) ? e2eFlags[k] : d),
  getIntFlag: (k, d = 0) => parseInt(e2eFlags[k] ?? String(d), 10) || d,
  setFlag: (k, v) => { e2eFlags[k] = String(v); },
  getItemQty: (id) => e2eInv.get(id) || 0,
  addItemQty: (id, delta) => { e2eInv.set(id, Math.max(0, (e2eInv.get(id) || 0) + delta)); },
  qOne: (sql, params) => {
    if (sql.includes("FROM inventory")) {
      const id = params[0];
      return { item_id: id, name: id, category: "Supply", qty: e2eInv.get(id) || 0, sprite_key: "item_leaves" };
    }
    if (sql.includes("FROM cats")) return { unlocked: e2eDocUnlocked ? 1 : 0 };
    return null;
  },
  qAll: () => Array.from(e2eInv.entries()).map(([item_id, qty]) => ({
    item_id, name: item_id, qty, sprite_key: "item_compost",
    quality_tier: item_id === "ITEM_COMPOST_LOW" ? 1 : item_id === "ITEM_COMPOST_HIGH" ? 3 : 2
  })),
  execSql: (sql, params) => {
    if (sql.includes("UPDATE cats SET unlocked = 1")) e2eDocUnlocked = true;
    if (sql.includes("UPDATE inventory SET qty = MAX(0, qty + ?)")) {
      const [delta, , , id] = params;
      e2eInv.set(id, Math.max(0, (e2eInv.get(id) || 0) + delta));
    }
  },
  withTx: (fn) => fn(),
  spendStamina: () => true,
  calcCost: (n) => n,
  bumpDailyStat: () => {},
  setActiveCatId: () => {},
  addLog: () => {},
  awardXp: () => {},
  triggerHaptic: () => {},
  renderAll: () => { e2eOrder.push("renderAll"); },
  saveDb: () => { e2eOrder.push("saveDb"); },
  showToast: () => {},
  setModalReopen: () => {},
  closeModal: () => { e2eOrder.push("closeModal"); },
  openModal: (_title, html) => { e2eModalHtml = html; },
  maybeOpenUnlockModal: (id) => { e2eOrder.push("unlock:" + id); },
  getSpriteSvg: () => "<svg></svg>",
  renderQuickCatBanner: () => "",
  findAvailableGreen: () => "ITEM_COMPOST_GREENS"
};
e2eBox.PURR_QUALITY.init(e2eCtx);
e2eBox.PURR_SIM_YARD.init(e2eCtx);
e2eCtx.layerCompostCustom = e2eBox.PURR_SIM_YARD.layerCompostCustom;
e2eBox.PURR_UI_COMPOST_MODAL.init(e2eCtx);

const e2eApi = Object.assign({}, e2eCtx, e2eBox.PURR_SIM_YARD, {
  openCompostModal: e2eBox.PURR_UI_COMPOST_MODAL.openCompostModal,
  compostToggleGroup: e2eBox.PURR_UI_COMPOST_MODAL.toggleGroup,
  compostAdd: e2eBox.PURR_UI_COMPOST_MODAL.addIngredient,
  compostRemove: e2eBox.PURR_UI_COMPOST_MODAL.removeIngredient,
  compostSubmit: e2eBox.PURR_UI_COMPOST_MODAL.submitCompostMix
});
e2eBox.PURR_ACTIONS.bind(e2eApi);
e2eApi.openCompostModal();
const modalActions = [...new Set([...e2eModalHtml.matchAll(/data-action="([^"]+)"/g)].map((m) => m[1]))];
for (const act of modalActions) {
  assert(typeof e2eBox.PURR_ACTIONS.get(act) === "function", `ui-compost-modal data-action="${act}" is registered`);
}
e2eBox.PURR_ACTIONS.get("compost-add")({ dataset: { bucket: "greens", itemId: "ITEM_COMPOST_GREENS" } });
e2eBox.PURR_ACTIONS.get("compost-add")({ dataset: { bucket: "greens", itemId: "ITEM_COMPOST_GREENS" } });
e2eBox.PURR_ACTIONS.get("compost-add")({ dataset: { bucket: "browns", itemId: "ITEM_LEAVES" } });
e2eBox.PURR_ACTIONS.get("compost-add")({ dataset: { bucket: "browns", itemId: "ITEM_HARDWOOD_TWIGS" } });
const submitOk = e2eBox.PURR_ACTIONS.get("compost-submit")({ dataset: {} });
assert(submitOk === true, "PURR_ACTIONS compost-submit returned true for 2G+2B mix");
assert(e2eFlags.compost_curing === "1" && e2eFlags.compost_batch_tier === "2" && e2eFlags.compost_batch_yield === "2",
  `compost flags persisted (curing=${e2eFlags.compost_curing}, tier=${e2eFlags.compost_batch_tier}, yield=${e2eFlags.compost_batch_yield})`);
assert(e2eInv.get("ITEM_COMPOST_GREENS") === 1 && e2eInv.get("ITEM_LEAVES") === 1 && e2eInv.get("ITEM_HARDWOOD_TWIGS") === 1,
  "2G+2B inventory quantities deducted accurately");
assert(e2eOrder.includes("closeModal") && e2eOrder.indexOf("closeModal") < e2eOrder.indexOf("unlock:soil_test_npk"),
  `closeModal() ran before Doc unlock modal (${e2eOrder.join(" -> ")})`);
e2eFlags.compost_curing = "0";
e2eFlags.compost_ready = "1";
e2eBox.PURR_SIM_YARD.gatherCompost(false);
assert(e2eInv.get("ITEM_COMPOST") === 2, `Morning gather granted +2 Good Compost (got ${e2eInv.get("ITEM_COMPOST")})`);

// 11. Graded "Compost" naming (zero doubled "Rich Compost") + US-6.10 Beyond-the-Yard forage caps
const bannedDoubled = /(Low|Good|Rich)\s+Rich\s+Compost/i;
assert(Q.COMPOST_TIERS.every((t) => t.name === "Compost"), "All COMPOST_TIERS base names are 'Compost'");
assert(!bannedDoubled.test(Q.formatGradedCompost(1) + Q.formatGradedCompost(2) + Q.formatGradedCompost(3)), "formatGradedCompost produces zero doubled Rich");
const staleRichRe = /(Low|Good|Rich)\s+Rich\s+Compost|\+\d+\s+Rich\s+Compost|Need\s+1\s+Rich\s+Compost|cured\s+Rich\s+Compost|name:\s*"Rich Compost"/i;
for (const rel of ["sim-core.js", "sim-garden.js", "sim-yard.js", "ui-tabs-yard.js", "ui-modals-garden.js", "ui-compost-modal.js", "ui-modals-story.js", "spring-data.js", "spring-story-expansion.js", "README.md", "PLAYTESTING.md", "changelog.html"]) {
  assert(!staleRichRe.test(read(rel)), `${rel} has zero stale 'Rich Compost' base phrasing`);
}
const backfillBox = { window: {}, console, Math, Object, Array, Number, String, JSON, Boolean, Set, Map };
backfillBox.window = backfillBox;
vm.createContext(backfillBox);
loadScript("purr-config.js", backfillBox);
loadScript("purr-quality.js", backfillBox);
const bfInv = new Map([
  ["ITEM_COMPOST", { item_id: "ITEM_COMPOST", name: "Rich Compost", qty: 2, sprite_key: "item_compost", base_item_id: "ITEM_COMPOST", quality_tier: 2 }],
  ["ITEM_COMPOST_LOW", { item_id: "ITEM_COMPOST_LOW", name: "Low Compost", qty: 1, sprite_key: "item_compost", base_item_id: "ITEM_COMPOST", quality_tier: 1 }],
  ["ITEM_COMPOST_HIGH", { item_id: "ITEM_COMPOST_HIGH", name: "Rich Compost", qty: 3, sprite_key: "item_compost", base_item_id: "ITEM_COMPOST", quality_tier: 3 }]
]);
backfillBox.PURR_QUALITY.init({
  esc: backfillBox.PURR_CONFIG.esc,
  execSql: (sql) => {
    const m = sql.match(/SET name = 'Compost', base_item_id = 'ITEM_COMPOST', quality_tier = (\d) WHERE item_id = '([^']+)'/);
    if (m && bfInv.has(m[2])) bfInv.get(m[2]).name = "Compost";
  }
});
backfillBox.PURR_QUALITY.runSchemaBackfill();
assert(["ITEM_COMPOST", "ITEM_COMPOST_LOW", "ITEM_COMPOST_HIGH"].every((id) => bfInv.get(id).name === "Compost"),
  "6.4 -> 6.4 idempotent backfill normalizes all 3 compost inventory.name rows to 'Compost'");

const storyBox = { window: {}, console, Math, Object, Array, Number, String, JSON, Boolean, Set, Map };
storyBox.window = storyBox;
vm.createContext(storyBox);
loadScript("sim-story.js", storyBox);
const stFlags = { FLAG_STAGE1_OPEN: "1", FLAG_STAGE2_OPEN: "1", daily_beyond_forage: "0", daily_deep_forage: "0" };
let doraLvl = 1;
let spendAllow = true;
const spendLog = [];
storyBox.PURR_SIM_STORY.init({
  getFlag: (k, d = "") => (Object.prototype.hasOwnProperty.call(stFlags, k) ? stFlags[k] : d),
  getIntFlag: (k, d = 0) => parseInt(stFlags[k] ?? String(d), 10) || d,
  setFlag: (k, v) => { stFlags[k] = String(v); },
  qOne: (sql) => (sql.includes("BUCKET_GUILDS") ? { level: doraLvl } : null),
  SPRING: { storyEvents: [] },
  withTx: (fn) => fn(),
  spendStamina: (cost) => { spendLog.push(cost); return spendAllow; },
  addItemQty: () => {},
  awardXp: () => {},
  addLog: () => {},
  showToast: () => {},
  triggerHaptic: () => {},
  renderAll: () => {},
  saveDb: () => {}
});
assert(storyBox.PURR_SIM_STORY.getOutsideForageState().stage1.cap === 3, "Stage 1 starts at 3/day");
doraLvl = 4;
assert(storyBox.PURR_SIM_STORY.getOutsideForageState().stage1.cap === 4, "Stage 1 scales to 4/day at Dora Lv 4");
doraLvl = 6;
assert(storyBox.PURR_SIM_STORY.getOutsideForageState().stage1.cap === 5, "Stage 1 scales to 5/day at Dora Lv 6");
spendAllow = false;
assert(storyBox.PURR_SIM_STORY.exploreOutside(1).ok === false && stFlags.daily_beyond_forage === "0", "OOE cancel does not increment Stage 1 counter");
spendAllow = true;
doraLvl = 1;
for (let i = 0; i < 3; i++) assert(storyBox.PURR_SIM_STORY.exploreOutside(1).ok === true, `Stage 1 explore #${i + 1}/3 succeeds`);
assert(storyBox.PURR_SIM_STORY.exploreOutside(1).capped === true, "Stage 1 blocks 4th explore at 3/day cap");
assert(storyBox.PURR_SIM_STORY.exploreOutside(2).ok === true && spendLog[spendLog.length - 1] === 3, "Stage 2 succeeds at base cost 3");
assert(storyBox.PURR_SIM_STORY.exploreOutside(2).capped === true, "Stage 2 blocks 2nd explore at 1/day cap");
assert(read("sim-rhythm.js").includes('"daily_beyond_forage", "daily_deep_forage"'), "sim-rhythm.js resets both Beyond forage counters overnight");

const wn64 = CFG.RELEASE_NOTES["6.4.0-spring-mvp"].highlights;
assert(wn64.some((h) => /Custom Compost/i.test(h.title)) && wn64.some((h) => /Beyond-the-Yard Caps/i.test(h.title)), "v6.4.0 What's New includes graded Compost & Beyond-the-Yard Caps");
assert(read("docs/ROADMAP.md").includes("US-6.10"), "docs/ROADMAP.md lists US-6.10 under v6.4.0");

// 12. Directional Water stoplight labels + soaked-bed watering guard
assert(CFG.getStoplightTier("water", 10).label === "Dry", "water=10 => Dry");
assert(CFG.getStoplightTier("water", 35).label === "Thirsty", "water=35 => Thirsty");
assert(CFG.getStoplightTier("water", 65).label === "Good", "water=65 => Good");
assert(CFG.getStoplightTier("water", 90).label === "Too Wet", "water=90 => Too Wet");
assert(CFG.getStoplightTier("water", 95).label === "Soaked", "water=95 => Soaked");
assert(CFG.getStoplightTier("water", 100).label === "Soaked", "water=100 => Soaked");

const gBox = { window: {}, console, Math, Object, Array, Number, String, JSON, Boolean, Set, Map };
gBox.window = gBox;
vm.createContext(gBox);
loadScript("sim-garden.js", gBox);
let gSpendCount = 0;
let gLastToast = "";
let gFlowerSlots = [{ crop_id: "CROP_TOMATO", remnant_id: "", growth_stage: 4, watered_today: 1 }];
gBox.PURR_SIM_GARDEN.init({
  qOne: () => ({ plot_id: "PLOT_1", name: "Bed 2", water: 100, tested_today: 1 }),
  qAll: () => gFlowerSlots,
  clamp: CFG.clamp,
  PLANT_PACK: { stageActionMultipliers: { water: [{ water: 20 }, { water: 20 }, { water: 20 }, { water: 20 }, { water: 20 }, { water: 20 }] } },
  getWateringBaseCost: () => 3,
  spendStamina: () => { gSpendCount++; return true; },
  withTx: (fn) => fn(),
  execSql: (sql) => {
    if (sql.includes("SET watered_today = 1")) gFlowerSlots.forEach((s) => { s.watered_today = 1; });
  },
  awardXp: () => null,
  showToast: (msg) => { gLastToast = msg; },
  triggerHaptic: () => {},
  renderAll: () => {},
  saveDb: () => {}
});
const soakedBlocked = gBox.PURR_SIM_GARDEN.applyPlotAction("PLOT_1", "water");
assert(soakedBlocked === false && gSpendCount === 0 && /already soaked/i.test(gLastToast),
  "Soaked bed with watered flowering crop spends 0 stamina and warns");
gFlowerSlots = [{ crop_id: "CROP_TOMATO", remnant_id: "", growth_stage: 4, watered_today: 0 }];
const flowerOk = gBox.PURR_SIM_GARDEN.applyPlotAction("PLOT_1", "water");
assert(flowerOk === true && gSpendCount === 1 && gFlowerSlots[0].watered_today === 1,
  "Unwatered flowering crop on soaked bed still gets daily watered_today=1 bonus");

// 13. Part 5 first_harvest 4-card zero-scroll deck + One-Screen Modal rule
const ovBox = { window: {}, console, Math, Object, Array, Number, String, JSON, Boolean, Set, Map };
ovBox.window = ovBox;
vm.createContext(ovBox);
loadScript("spring-data.js", ovBox);
loadScript("ui-overviews.js", ovBox);
loadScript("purr-actions.js", ovBox);
let ovHtml = "";
const ovFlags = {};
ovBox.PURR_UI_OVERVIEWS.init({
  SPRING: ovBox.PURR_SPRING_DATA, esc: CFG.esc, getSpriteSvg: () => "<svg></svg>",
  getFlag: (k, d = "0") => ovFlags[k] || d, setFlag: (k, v) => { ovFlags[k] = v; },
  saveDb: () => {}, setModalReopen: () => {}, setModalOnClose: () => {},
  openModal: (_t, html) => { ovHtml = html; }, closeModal: () => {}
});
ovBox.PURR_ACTIONS.bind({ overviewStep: ovBox.PURR_UI_OVERVIEWS.stepOverviewSlide, stepOverviewSlide: ovBox.PURR_UI_OVERVIEWS.stepOverviewSlide, closeModal: () => {} });
ovBox.PURR_UI_OVERVIEWS.openOverviewModal("first_harvest", true, false);
for (let i = 0; i < 4; i++) {
  assert(ovHtml.includes(`Card ${i + 1} of 4`), `first_harvest renders Card ${i + 1} of 4`);
  assert(!jargonRe.test(ovHtml.replace(/<[^>]+>/g, " ")), `first_harvest Card ${i + 1} has zero dev jargon`);
  assert(!/[—–]/.test(ovHtml), `first_harvest Card ${i + 1} has zero em/en dashes`);
  if (i === 2) {
    assert(["Stg 2/5", "Ready", "CD 1d", "Chop", "./growing-guide.html", 'target="_blank" rel="noopener noreferrer"'].every((t) => ovHtml.includes(t)), "Card 3 has all 4 live lifecycle pills & growing-guide link");
  }
  for (const m of ovHtml.matchAll(/data-action="([^"]+)"/g)) assert(typeof ovBox.PURR_ACTIONS.get(m[1]) === "function", `first_harvest action "${m[1]}" registered`);
  if (i === 3) assert(ovHtml.includes("Got It"), "first_harvest Card 4 shows Got It");
  else ovBox.PURR_UI_OVERVIEWS.stepOverviewSlide("next");
}
assert(ovBox.PURR_UI_OVERVIEWS.openOverviewModal("first_harvest", false, true) && ovHtml.includes("Card 1 of 4"), "Log Book re-open starts on Card 1 of 4");
assert(read("AGENTS.md").includes("One-Screen Focused Modals"), "AGENTS.md records One-Screen Focused Modals rule");
const gg = read("growing-guide.html");
assert(gg.includes('http-equiv="Content-Security-Policy"') && gg.includes("The biggest mindset shift when thinking of permaculture principles is that the soil is living and everything is connected.") && gg.includes("independent game inspired by real-world ecological gardening"), "growing-guide.html has CSP, verbatim Apply It opening & attribution");
assert(!jargonRe.test(gg.replace(/<[^>]+>/g, " ")), "growing-guide.html has zero dev jargon");

// 14. Dynamic water icon & effect-first bed amendment buttons
const plotsSrc = read("ui-tabs-plots.js");
assert(read("purr-sprites.js").includes("watering_can:"), "purr-sprites.js defines watering_can micro-icon");
assert(plotsSrc.includes('ITEM_WATERING_CAN') && plotsSrc.includes('"watering_can" : "water_drop"'), "ui-tabs-plots.js swaps water_drop -> watering_can on ITEM_WATERING_CAN");
for (const lbl of ["+Mulch +OM", "+NPK +OM -Clay", "+OM -Clay +Hold", "+P +K -Clay"]) assert(plotsSrc.includes(lbl), `bed button shows ${lbl}`);
assert(!/data-kind="(mulch|compost|biochar|wood_ash)"[^>]*\+Water/i.test(plotsSrc), "amendment buttons never show +Water");
assert(["Add Leaf Mulch", "Add Compost", "Add Charged Biochar", "Add Wood Ash"].every((a) => plotsSrc.includes(`aria-label="${a}`)), "amendment buttons keep full aria-labels");

// 15. Check plants-midwest-6a.js untouched vs origin/main (skip safely in shallow CI clones)
let hasOriginMain = false;
try { execSync("git rev-parse --verify origin/main", { stdio: "ignore" }); hasOriginMain = true; } catch (_) {}
if (hasOriginMain) assert(execSync("git diff origin/main -- plants-midwest-6a.js", { encoding: "utf8" }).trim() === "", "plants-midwest-6a.js is untouched");
else console.log("SKIP: origin/main ref absent in shallow clone");

if (failures > 0) { console.error(`\nFAILED with ${failures} error(s).`); process.exit(1); }
console.log("\nALL v6.4.0 CHECKS PASSED!");
