(function () {
  "use strict";

  const SPRITE_FILES = Object.create(null);
  const PLANT_STAGE_FILES = Object.create(null);
  const SPRITE_ALIASES = {
    bird_blue_jay: "bird_bluejay",
    critter_chipmunk: "critter_chipmunk_alert",
    critter_squirrel: "critter_squirrel_sit",
    critter_turtle: "critter_box_turtle",
    crop_beans: "crop_bush_bean_s3_mature",
    crop_squash: "crop_summer_squash",
    crop_onion: "crop_green_onion",
    cold_frame: "bed_cold_frame",
    compost: "station_compost_bin",
    biochar: "station_fire_pit",
    item_raspberry: "crop_raspberry",
    item_raspberry_start: "crop_raspberry",
    water_drop: "ui_water_drop"
  };

  let assetVersion = "";
  let listenersBound = false;
  let wrappedGetSpriteSvg = false;
  let origGetSpriteSvgFn = null;
  let escFn = (v) => String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  // Capture-phase listeners swap to inline SVG fallback with zero inline on* handlers.
  function bindImageListeners() {
    if (listenersBound || typeof document === "undefined") return;
    listenersBound = true;
    document.addEventListener("error", (evt) => {
      const img = evt.target;
      if (!img || img.tagName !== "IMG" || !img.classList.contains("purr-sprite-img")) return;
      img.setAttribute("hidden", "");
      const wrap = img.closest(".purr-sprite-wrap");
      if (wrap) wrap.classList.add("is-fallback");
    }, true);
    document.addEventListener("load", (evt) => {
      const img = evt.target;
      if (!img || img.tagName !== "IMG" || !img.classList.contains("purr-sprite-img")) return;
      const wrap = img.closest(".purr-sprite-wrap");
      if (wrap) wrap.classList.add("is-loaded");
    }, true);
  }

  function resolveKey(key) {
    const raw = String(key || "");
    if (SPRITE_FILES[raw]) return raw;
    const aliased = SPRITE_ALIASES[raw];
    return aliased && SPRITE_FILES[aliased] ? aliased : "";
  }

  function registerAtlas(atlas) {
    if (!atlas || typeof atlas !== "object") return 0;
    if (atlas.aliases && typeof atlas.aliases === "object") {
      Object.assign(SPRITE_ALIASES, atlas.aliases);
    }
    if (!assetVersion && atlas.cache_version) {
      assetVersion = String(atlas.cache_version);
    }
    let count = 0;
    for (const s of (atlas.sprites || [])) {
      if (s && s.sprite_key && s.file) {
        SPRITE_FILES[s.sprite_key] = s.file;
        const m = String(s.sprite_key).match(/^(.+)_s([0-4])_/);
        if (m) {
          const species = m[1];
          const stageIdx = Number(m[2]);
          if (!PLANT_STAGE_FILES[species]) PLANT_STAGE_FILES[species] = Object.create(null);
          PLANT_STAGE_FILES[species][stageIdx] = s.sprite_key;
        }
        count++;
      }
    }
    return count;
  }

  function resolveSpeciesKey(baseKey) {
    const raw = String(baseKey || "");
    if (PLANT_STAGE_FILES[raw]) return raw;
    const aliased = SPRITE_ALIASES[raw];
    if (aliased) {
      const m = String(aliased).match(/^(.+)_s[0-4]_/);
      if (m && PLANT_STAGE_FILES[m[1]]) return m[1];
      if (PLANT_STAGE_FILES[aliased]) return aliased;
    }
    return "";
  }

  function isNightshadeSpecies(speciesKey) {
    return speciesKey === "crop_cherry_tomato"
      || speciesKey === "crop_heirloom_tomato"
      || speciesKey === "crop_tomatillo"
      || speciesKey === "crop_jalapeno"
      || speciesKey === "crop_poblano";
  }

  const SOWN_SOIL_ARCHETYPES = {
    soil_sown_flat: ["crop_tomato", "crop_cherry_tomato", "crop_heirloom_tomato", "crop_volunteer_tomato", "crop_tomatillo", "crop_pepper", "crop_jalapeno", "crop_poblano"],
    soil_sown_large: ["crop_calendula", "crop_bush_bean", "crop_pole_bean", "crop_pea", "crop_summer_squash", "crop_winter_squash", "crop_luffa", "crop_nasturtium", "crop_sunflower", "crop_corn"],
    soil_sown_furrow: ["crop_daikon", "crop_radish", "crop_carrot", "crop_kale", "crop_collards", "crop_beet", "crop_turnip"],
    soil_sown_bulb: ["crop_garlic", "crop_green_onion", "crop_onion", "crop_potato"],
    soil_sown_crown: ["crop_blackberry", "crop_raspberry", "crop_strawberry", "crop_blueberry", "crop_rhubarb", "crop_asparagus"]
  };
  const SOWN_SOIL_BY_KEY = Object.create(null);
  for (const [soilKey, keys] of Object.entries(SOWN_SOIL_ARCHETYPES)) {
    for (const k of keys) SOWN_SOIL_BY_KEY[k] = soilKey;
  }

  function getSownSoilKey(baseKey) {
    const raw = String(baseKey || "");
    return SOWN_SOIL_BY_KEY[raw] || SOWN_SOIL_BY_KEY[resolveSpeciesKey(raw)] || "soil_sown_fine";
  }

  function resolveStageKey(baseKey, stageInfo) {
    const info = stageInfo || {};
    const daysGrown = Number(info.days_grown ?? info.daysGrown ?? 0);
    const growthStage = Math.max(0, Math.min(5, Number(info.growth_stage ?? info.growthStage ?? 0)));
    const isSpent = Boolean(info.isSpent);
    const readyToHarvest = Boolean(info.readyToHarvest);

    if (daysGrown === 0 && growthStage <= 1 && !isSpent && !readyToHarvest) {
      return getSownSoilKey(baseKey);
    }
    const species = resolveSpeciesKey(baseKey);
    if (!species) return "";
    const stages = PLANT_STAGE_FILES[species];
    if (!stages) return "";

    let idx = 0;
    if (isSpent) idx = 4;
    else if (readyToHarvest) idx = isNightshadeSpecies(species) ? 4 : 3;
    else if (growthStage <= 1) idx = 0;
    else if (growthStage === 2) idx = 1;
    else if (growthStage === 3) idx = 2;
    else if (growthStage === 4) idx = 3;
    else idx = isNightshadeSpecies(species) ? 4 : 3;

    return stages[idx] || stages[3] || stages[4] || "";
  }

  async function loadAtlas(url) {
    if (typeof fetch !== "function") return 0;
    try {
      const res = await fetch(url);
      if (!res.ok) return 0;
      const atlas = await res.json();
      return registerAtlas(atlas);
    } catch (_err) {
      return 0;
    }
  }

  function buildSpriteHtml(key, fallbackSvg) {
    const resolved = resolveKey(key);
    if (!resolved) return fallbackSvg;
    const baseSrc = SPRITE_FILES[resolved];
    const src = assetVersion ? `${baseSrc}?v=${encodeURIComponent(assetVersion)}` : baseSrc;
    return `<span class="purr-sprite-wrap" data-sprite-key="${escFn(key)}"><img class="purr-sprite-img" src="${escFn(src)}" alt="" loading="lazy" decoding="async"/><span class="purr-sprite-fallback" aria-hidden="true">${fallbackSvg}</span></span>`;
  }

  function getPlantStageSpriteHtml(baseKey, stageInfo, fallbackSvg) {
    const stageKey = resolveStageKey(baseKey, stageInfo);
    const getSvg = origGetSpriteSvgFn || (typeof window !== "undefined" && window.PURR_SPRITES ? window.PURR_SPRITES.getSpriteSvg : null);
    if (stageKey && stageKey.startsWith("soil_sown_")) {
      const soilFb = getSvg ? getSvg("crop_sown_soil") : (fallbackSvg || "");
      return SPRITE_FILES[stageKey] ? buildSpriteHtml(stageKey, soilFb) : soilFb;
    }
    const baseFb = fallbackSvg !== undefined ? fallbackSvg : (getSvg ? getSvg(baseKey) : "");
    if (!stageKey || !SPRITE_FILES[stageKey]) return baseFb;
    return buildSpriteHtml(stageKey, baseFb);
  }

  // Non-destructive hook around existing PURR_SPRITES.getSpriteSvg so SVG fallback stays intact.
  function attach(opts) {
    const o = opts || {};
    if (typeof o.esc === "function") escFn = o.esc;
    if (o.version) assetVersion = String(o.version);
    bindImageListeners();

    const target = o.sprites || (typeof window !== "undefined" ? window.PURR_SPRITES : null);
    if (target && typeof target.getSpriteSvg === "function" && !wrappedGetSpriteSvg) {
      const origGetSpriteSvg = target.getSpriteSvg.bind(target);
      origGetSpriteSvgFn = origGetSpriteSvg;
      target.getSpriteSvg = (key) => buildSpriteHtml(key, origGetSpriteSvg(key));
      wrappedGetSpriteSvg = true;
    }
    return target;
  }

  if (typeof window !== "undefined") {
    window.PURR_SPRITE_ASSETS = {
      attach,
      registerAtlas,
      loadAtlas,
      resolveKey,
      resolveStageKey,
      buildSpriteHtml,
      getPlantStageSpriteHtml
    };
  }
})();
