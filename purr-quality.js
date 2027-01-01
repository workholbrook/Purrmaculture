// Purr-maculture v6.4.0-spring-mvp - 3-Tier Item Quality, Compost Matrix & Sprite Backfill Map
// Zero em dashes, zero en dashes, ZERO DOM mutations, safe in headless Node tests
(function () {
  "use strict";

  let ctx = null;

  const TIER_META = {
    1: { tier: 1, label: "Low", pips: 1, cls: "bad" },
    2: { tier: 2, label: "Good", pips: 2, cls: "okay" },
    3: { tier: 3, label: "Rich", pips: 3, cls: "good" }
  };

  // Compost potency scaling by quality tier (Low modest, Good baseline, Rich stronger)
  const COMPOST_POTENCY = {
    1: { om: 8, n: 6, p: 4, k: 4, clay: -1, label: "Low Compost (+8 OM, +6/+4/+4)" },
    2: { om: 14, n: 10, p: 6, k: 6, clay: -2, label: "Good Compost (+14 OM, +10/+6/+6)" },
    3: { om: 22, n: 16, p: 10, k: 10, clay: -3, label: "Rich Compost (+22 OM, +16/+10/+10)" }
  };

  const COMPOST_TIERS = [
    { tier: 1, item_id: "ITEM_COMPOST_LOW", name: "Compost" },
    { tier: 2, item_id: "ITEM_COMPOST", name: "Compost" },
    { tier: 3, item_id: "ITEM_COMPOST_HIGH", name: "Compost" }
  ];

  // Declarative 3-tier inventory seed definitions (kept out of db-schema.js to stay <= 490L)
  const QUALITY_SEED_ITEMS = [
    {
      item_id: "ITEM_COMPOST_LOW",
      base_item_id: "ITEM_COMPOST",
      quality_tier: 1,
      name: "Compost",
      category: "Amendment",
      qty: 0,
      sprite_key: "item_compost",
      tags: { amendment: true, qualityTier: 1 },
      desc: "Unbalanced batch. Adds a modest boost to organic matter and nutrients."
    },
    {
      item_id: "ITEM_COMPOST_HIGH",
      base_item_id: "ITEM_COMPOST",
      quality_tier: 3,
      name: "Compost",
      category: "Amendment",
      qty: 0,
      sprite_key: "item_compost",
      tags: { amendment: true, qualityTier: 3 },
      desc: "Full balanced 3 Greens + 3 Browns blend. Big boost to soil life and nutrients."
    }
  ];

  // Idempotent inventory.sprite_key backfill map for returning saves (zero item_herb fallbacks)
  const INVENTORY_SPRITE_BACKFILL = {
    ITEM_LEAVES: "item_dry_leaves",
    ITEM_COMPOST_GREENS: "item_fresh_greens",
    ITEM_HARDWOOD_TWIGS: "item_twigs",
    ITEM_TWIGS: "item_twigs",
    ITEM_PLANTAIN: "crop_plantain",
    ITEM_PLANTAIN_SEED: "crop_plantain",
    ITEM_CHICKWEED: "crop_chickweed",
    ITEM_CHICKWEED_SEED: "crop_chickweed",
    ITEM_NASTURTIUM: "crop_nasturtium",
    ITEM_NASTURTIUM_SEED: "crop_nasturtium",
    ITEM_MARIGOLD: "crop_marigold",
    ITEM_MARIGOLD_SEED: "crop_marigold",
    ITEM_KALE: "crop_kale",
    ITEM_KALE_SEED: "crop_kale",
    ITEM_LETTUCE: "crop_lettuce",
    ITEM_LETTUCE_SEED: "crop_lettuce",
    ITEM_SPINACH: "crop_spinach",
    ITEM_SPINACH_SEED: "crop_spinach",
    ITEM_RADISH: "crop_radish",
    ITEM_RADISH_SEED: "crop_radish",
    ITEM_PEA: "crop_pea",
    ITEM_PEA_SEED: "crop_pea",
    ITEM_CLOVER: "crop_clover",
    ITEM_CLOVER_SEED: "crop_clover",
    ITEM_DANDELION: "crop_dandelion",
    ITEM_DANDELION_SEED: "crop_dandelion",
    ITEM_YARROW: "crop_yarrow",
    ITEM_YARROW_SEED: "crop_yarrow",
    ITEM_CATMINT: "crop_catmint",
    ITEM_CATMINT_SEED: "crop_catmint",
    ITEM_CREEPING_CHARLIE: "crop_creeping_charlie",
    ITEM_DAIKON: "crop_daikon",
    ITEM_DAIKON_SEED: "crop_daikon",
    ITEM_CARROT: "crop_carrot",
    ITEM_CARROT_SEED: "crop_carrot",
    ITEM_SNAP_BEAN: "crop_bush_bean",
    ITEM_DRY_BEAN: "crop_bush_bean",
    ITEM_BEAN_SEED: "crop_bush_bean",
    ITEM_POLE_SNAP_BEAN: "crop_pole_bean",
    ITEM_DRY_POLE_BEAN: "crop_pole_bean",
    ITEM_POLE_BEAN_SEED: "crop_pole_bean",
    ITEM_SUMMER_SQUASH: "crop_summer_squash",
    ITEM_SQUASH_SEED: "crop_summer_squash",
    ITEM_GREEN_ONION: "crop_green_onion",
    ITEM_ONION_SEED: "crop_green_onion",
    ITEM_RASPBERRY: "crop_raspberry",
    ITEM_RASPBERRY_START: "crop_raspberry",
    ITEM_SUNFLOWER: "crop_sunflower",
    ITEM_SUNFLOWER_SEED: "crop_sunflower",
    ITEM_WATERING_CAN: "item_watering_can",
    ITEM_WINDOW_PANE: "item_window_pane"
  };

  // Compostable Browns & Greens registries
  const COMPOST_BROWN_IDS = ["ITEM_LEAVES", "ITEM_HARDWOOD_TWIGS", "ITEM_STRAW", "ITEM_CARDBOARD"];
  const COMPOST_GREEN_PRIORITY = ["ITEM_COMPOST_GREENS"];
  const TEA_HERB_IDS = ["ITEM_YARROW", "ITEM_PLANTAIN"];

  function getTierMeta(tier) {
    return TIER_META[Number(tier)] || TIER_META[2];
  }

  function getCompostItemIdForTier(tier) {
    const t = Number(tier) || 2;
    const hit = COMPOST_TIERS.find((x) => x.tier === t);
    return hit ? hit.item_id : "ITEM_COMPOST";
  }

  function getCompostPotency(tier) {
    return COMPOST_POTENCY[Number(tier)] || COMPOST_POTENCY[2];
  }

  // US-3.26 + US-3.29 multi-day curing: cureDays equals batch yield (0, 1, 2, or 3 days)
  function computeCompostBatch(greenCount, brownCount) {
    const g = Math.max(0, Math.min(3, Math.floor(Number(greenCount) || 0)));
    const b = Math.max(0, Math.min(3, Math.floor(Number(brownCount) || 0)));
    const total = g + b;
    if (total === 0) {
      return { valid: false, tier: 0, yieldQty: 0, cureDays: 0, label: "Add at least 1 Green or Brown", g, b, total };
    }
    if (g === 0 || b === 0) {
      const m = getTierMeta(1);
      return { valid: true, tier: 1, yieldQty: 1, cureDays: 1, tierLabel: m.label, cls: m.cls, g, b, total, label: "Low (+1)" };
    }
    if (g === 3 && b === 3) {
      const m = getTierMeta(3);
      return { valid: true, tier: 3, yieldQty: 3, cureDays: 3, tierLabel: m.label, cls: m.cls, g, b, total, label: "Rich (+3)" };
    }
    const y = Math.min(g, b);
    const m = getTierMeta(2);
    return { valid: true, tier: 2, yieldQty: y, cureDays: y, tierLabel: m.label, cls: m.cls, g, b, total, label: `Good (+${y})` };
  }

  function resolveItemId(baseId, tier) {
    if (baseId === "ITEM_COMPOST") return getCompostItemIdForTier(tier);
    return baseId;
  }

  function addQualityItem(baseId, qty, tier = 2) {
    if (!ctx || !ctx.qOne || !ctx.execSql) return false;
    const itemId = resolveItemId(baseId, tier);
    const t = Math.max(1, Math.min(3, Number(tier) || 2));
    const delta = Number(qty) || 0;
    const cur = ctx.qOne("SELECT item_id, qty FROM inventory WHERE item_id = ?", [itemId]);
    if (!cur) {
      const meta = getTierMeta(t);
      const name = baseId === "ITEM_COMPOST"
        ? (COMPOST_TIERS.find((x) => x.tier === t) || COMPOST_TIERS[1]).name
        : `${meta.label} ${ctx.formatItemName ? ctx.formatItemName(baseId) : baseId}`;
      const spriteKey = baseId === "ITEM_COMPOST" ? "item_compost" : "item_leaves";
      ctx.execSql(
        "INSERT INTO inventory (item_id, name, category, qty, sprite_key, tags_json, desc_text, base_item_id, quality_tier) VALUES (?, ?, 'Amendment', ?, ?, ?, '', ?, ?)",
        [itemId, name, Math.max(0, delta), spriteKey, JSON.stringify({ amendment: true, qualityTier: t }), baseId, t]
      );
      return true;
    }
    ctx.execSql("UPDATE inventory SET qty = MAX(0, qty + ?), base_item_id = ?, quality_tier = ? WHERE item_id = ?", [delta, baseId, t, itemId]);
    return true;
  }

  function getQualityStock(baseId = "ITEM_COMPOST") {
    if (!ctx || !ctx.qAll) return { total: 0, tiers: [], byTier: { 1: 0, 2: 0, 3: 0 } };
    const rows = ctx.qAll(
      "SELECT item_id, name, qty, quality_tier, sprite_key FROM inventory WHERE (base_item_id = ? OR item_id = ?) ORDER BY quality_tier ASC",
      [baseId, baseId]
    );
    const byTier = { 1: 0, 2: 0, 3: 0 };
    let total = 0;
    const tiers = [];
    for (const r of rows) {
      const t = Number(r.quality_tier) || (r.item_id === "ITEM_COMPOST_LOW" ? 1 : r.item_id === "ITEM_COMPOST_HIGH" ? 3 : 2);
      const q = Math.max(0, Number(r.qty) || 0);
      byTier[t] = (byTier[t] || 0) + q;
      total += q;
      if (q > 0) tiers.push({ item_id: r.item_id, name: r.name, qty: q, tier: t, sprite_key: r.sprite_key || "item_compost" });
    }
    return { total, tiers, byTier };
  }

  function renderTierBadge(tier, compact = false) {
    const m = getTierMeta(tier);
    const esc = (ctx && ctx.esc) ? ctx.esc : (s) => String(s || "");
    let pips = "";
    for (let i = 1; i <= 3; i++) {
      pips += `<span class="q-pip ${i <= m.pips ? "on" : ""}" aria-hidden="true"></span>`;
    }
    return `<span class="badge q-badge q-${esc(m.cls)} ${compact ? "is-compact" : ""}" data-quality-tier="${m.tier}"><span class="q-pips">${pips}</span>${esc(m.label)}</span>`;
  }

  function getTotalCompostBrowns() {
    if (!ctx || !ctx.getItemQty) return 0;
    return COMPOST_BROWN_IDS.reduce((sum, id) => sum + ctx.getItemQty(id), 0);
  }

  function getTotalCompostGreens() {
    if (!ctx || !ctx.getItemQty) return 0;
    const ids = ctx.COMPOST_GREEN_IDS || COMPOST_GREEN_PRIORITY;
    return ids.reduce((sum, id) => sum + ctx.getItemQty(id), 0);
  }

  function formatGradedCompost(tier) {
    const m = getTierMeta(tier);
    return `${m.label} Compost`;
  }

  function runSchemaBackfill() {
    if (!ctx || !ctx.execSql) return;
    for (const it of QUALITY_SEED_ITEMS) {
      ctx.execSql(
        "INSERT OR IGNORE INTO inventory (item_id, name, category, qty, sprite_key, tags_json, desc_text, base_item_id, quality_tier) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [it.item_id, it.name, it.category, it.qty, it.sprite_key, JSON.stringify(it.tags || {}), it.desc || "", it.base_item_id, it.quality_tier]
      );
    }
    ctx.execSql("UPDATE inventory SET name = 'Compost', base_item_id = 'ITEM_COMPOST', quality_tier = 2 WHERE item_id = 'ITEM_COMPOST'");
    ctx.execSql("UPDATE inventory SET name = 'Compost', base_item_id = 'ITEM_COMPOST', quality_tier = 1 WHERE item_id = 'ITEM_COMPOST_LOW'");
    ctx.execSql("UPDATE inventory SET name = 'Compost', base_item_id = 'ITEM_COMPOST', quality_tier = 3 WHERE item_id = 'ITEM_COMPOST_HIGH'");
    for (const [itemId, sk] of Object.entries(INVENTORY_SPRITE_BACKFILL)) {
      ctx.execSql("UPDATE inventory SET sprite_key = ? WHERE item_id = ?", [sk, itemId]);
    }
  }

  window.PURR_QUALITY = {
    init(c) { ctx = c; },
    TIER_META,
    COMPOST_POTENCY,
    COMPOST_TIERS,
    QUALITY_SEED_ITEMS,
    INVENTORY_SPRITE_BACKFILL,
    COMPOST_BROWN_IDS,
    COMPOST_GREEN_PRIORITY,
    TEA_HERB_IDS,
    getTierMeta,
    formatGradedCompost,
    getCompostItemIdForTier,
    getCompostPotency,
    computeCompostBatch,
    addQualityItem,
    getQualityStock,
    renderTierBadge,
    getTotalCompostBrowns,
    getTotalCompostGreens,
    runSchemaBackfill
  };
})();
