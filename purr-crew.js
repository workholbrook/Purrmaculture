// Purr-maculture v6.5.0-spring-mvp - DOM-Free Crew Personalization & 4-Zone Stage Helper (US-4.29)
// Zero em dashes, zero en dashes, zero inline styles, safe in headless Node tests
(function () {
  "use strict";

  let ctx = null;

  const CANONICAL_CATS = {
    CAT_HOPE: { cat_id: "CAT_HOPE", name: "Hope", pronouns: "she", coat_preset: "tuxedo_black", sprite_key: "cat_hope" },
    CAT_DORA: { cat_id: "CAT_DORA", name: "Dora", pronouns: "she", coat_preset: "tabby_small", sprite_key: "cat_dora" },
    CAT_TREEGLE: { cat_id: "CAT_TREEGLE", name: "Treegle", pronouns: "he", coat_preset: "tuxedo_grey", sprite_key: "cat_treegle" },
    CAT_DOC: { cat_id: "CAT_DOC", name: "Doc", pronouns: "he", coat_preset: "tabby_brown", sprite_key: "cat_doc" }
  };

  const CAT_BY_SPRITE = {
    cat_hope: "CAT_HOPE",
    cat_dora: "CAT_DORA",
    cat_treegle: "CAT_TREEGLE",
    cat_doc: "CAT_DOC"
  };

  const PRONOUN_MAP = {
    she: { key: "she", label: "She", subj: "she", Subj: "She", obj: "her", Obj: "Her", poss: "her", Poss: "Her", possInd: "hers", refl: "herself", be: "is", have: "has" },
    he: { key: "he", label: "He", subj: "he", Subj: "He", obj: "him", Obj: "Him", poss: "his", Poss: "His", possInd: "his", refl: "himself", be: "is", have: "has" },
    they: { key: "they", label: "They", subj: "they", Subj: "They", obj: "them", Obj: "Them", poss: "their", Poss: "Their", possInd: "theirs", refl: "themselves", be: "are", have: "have" }
  };

  const COAT_PRESETS = {
    tuxedo_black: {
      id: "tuxedo_black", label: "Black Tux", pattern: "tuxedo",
      head: "#1f2937", ear: "#18181b", earIn: "#f9a8d4", earInOp: 0.6,
      accent: "#ffffff", muzzle: "#ffffff", eye: "#fef08a", pupil: "#111827", nose: "#f472b6",
      swatchCls: "sw-tux-black"
    },
    tabby_small: {
      id: "tabby_small", label: "Amber Tabby", pattern: "tabby",
      head: "#b45309", ear: "#92400e", earIn: "#fde68a", earInOp: 0.7,
      accent: "#451a03", muzzle: "#fef3c7", eye: "#86efac", pupil: "#1f2937", nose: "#f472b6",
      swatchCls: "sw-tabby-small"
    },
    tuxedo_grey: {
      id: "tuxedo_grey", label: "Grey Tux", pattern: "tuxedo",
      head: "#64748b", ear: "#475569", earIn: "#e2e8f0", earInOp: 0.65,
      accent: "#f8fafc", muzzle: "#f8fafc", eye: "#fde68a", pupil: "#1e293b", nose: "#f472b6",
      swatchCls: "sw-tux-grey"
    },
    tabby_brown: {
      id: "tabby_brown", label: "Brown Tabby", pattern: "tabby",
      head: "#78552b", ear: "#5c3d1e", earIn: "#d6c3ab", earInOp: 0.45,
      accent: "#3b2310", muzzle: "#e7d7c1", eye: "#bef264", pupil: "#1f2937", nose: "#b45309",
      swatchCls: "sw-tabby-brown"
    },
    ginger_tabby: {
      id: "ginger_tabby", label: "Ginger", pattern: "tabby",
      head: "#ea580c", ear: "#c2410c", earIn: "#fed7aa", earInOp: 0.7,
      accent: "#9a3412", muzzle: "#ffedd5", eye: "#a3e635", pupil: "#1f2937", nose: "#fb7185",
      swatchCls: "sw-ginger"
    },
    calico_tortie: {
      id: "calico_tortie", label: "Calico", pattern: "calico",
      head: "#f8fafc", ear: "#1f2937", earIn: "#f9a8d4", earInOp: 0.65,
      accent: "#ea580c", muzzle: "#ffffff", eye: "#facc15", pupil: "#111827", nose: "#f472b6",
      swatchCls: "sw-calico"
    },
    solid_black: {
      id: "solid_black", label: "Midnight", pattern: "solid",
      head: "#18181b", ear: "#09090b", earIn: "#52525b", earInOp: 0.55,
      accent: "#27272a", muzzle: "#27272a", eye: "#4ade80", pupil: "#09090b", nose: "#71717a",
      swatchCls: "sw-black"
    },
    cream_siamese: {
      id: "cream_siamese", label: "Cream Point", pattern: "pointed",
      head: "#f5e6c8", ear: "#5c4033", earIn: "#d6b89c", earInOp: 0.55,
      accent: "#6d4c41", muzzle: "#6d4c41", eye: "#38bdf8", pupil: "#0f172a", nose: "#5c4033",
      swatchCls: "sw-siamese"
    }
  };

  const COAT_PRESET_LIST = Object.values(COAT_PRESETS);

  const CUSTOM_PATTERNS = [
    { id: "solid", label: "Solid" },
    { id: "tuxedo", label: "Tuxedo" },
    { id: "tabby", label: "Tabby" },
    { id: "calico", label: "Calico" },
    { id: "pointed", label: "Pointed" }
  ];

  const MAIN_COLORS = [
    { id: "charcoal", label: "Charcoal", hex: "#1f2937", cls: "sw-c-charcoal" },
    { id: "slate", label: "Slate", hex: "#64748b", cls: "sw-c-slate" },
    { id: "brown", label: "Brown", hex: "#78552b", cls: "sw-c-brown" },
    { id: "amber", label: "Amber", hex: "#b45309", cls: "sw-c-amber" },
    { id: "ginger", label: "Ginger", hex: "#ea580c", cls: "sw-c-ginger" },
    { id: "cream", label: "Cream", hex: "#f5e6c8", cls: "sw-c-cream" },
    { id: "snow", label: "Snow", hex: "#f8fafc", cls: "sw-c-snow" },
    { id: "midnight", label: "Midnight", hex: "#18181b", cls: "sw-c-midnight" }
  ];

  const ACCENT_COLORS = [
    { id: "white", label: "White", hex: "#f8fafc", cls: "sw-c-snow" },
    { id: "espresso", label: "Espresso", hex: "#3b2310", cls: "sw-c-espresso" },
    { id: "cocoa", label: "Cocoa", hex: "#6d4c41", cls: "sw-c-cocoa" },
    { id: "rust", label: "Rust", hex: "#c2410c", cls: "sw-c-rust" },
    { id: "slate", label: "Slate", hex: "#475569", cls: "sw-c-slate" },
    { id: "midnight", label: "Black", hex: "#18181b", cls: "sw-c-midnight" }
  ];

  const EYE_COLORS = [
    { id: "gold", label: "Gold", hex: "#fef08a", cls: "sw-e-gold" },
    { id: "green", label: "Green", hex: "#86efac", cls: "sw-e-green" },
    { id: "lime", label: "Moss", hex: "#bef264", cls: "sw-e-lime" },
    { id: "amber", label: "Amber", hex: "#facc15", cls: "sw-e-amber" },
    { id: "sky", label: "Sky", hex: "#38bdf8", cls: "sw-e-sky" },
    { id: "copper", label: "Copper", hex: "#fb923c", cls: "sw-e-copper" }
  ];

  function parseCustomJson(raw) {
    if (!raw) return {};
    if (typeof raw === "object") return raw;
    try {
      const p = JSON.parse(String(raw));
      return (p && typeof p === "object") ? p : {};
    } catch (_) {
      return {};
    }
  }

  function sanitizeCatName(raw, fallbackName = "Hope") {
    const cleaned = String(raw == null ? "" : raw).replace(/\s+/g, " ").trim().slice(0, 12);
    return cleaned || fallbackName;
  }

  function getCatPronouns(key) {
    const k = String(key || "she").toLowerCase();
    return PRONOUN_MAP[k] || PRONOUN_MAP.she;
  }

  function buildCoatSpecFromPalette(pal, isSmall = false) {
    const pat = pal.pattern || "tuxedo";
    const head = pal.head || "#1f2937";
    const accent = pal.accent || "#ffffff";
    const eye = pal.eye || "#fef08a";
    const ear = pat === "pointed" ? accent : (pal.ear || head);
    const muzzle = pal.muzzle || (pat === "solid" ? head : (pat === "pointed" ? accent : "#ffffff"));
    const spec = {
      ear, earTipX: isSmall ? 9 : 10, earIn: pal.earIn || "#f9a8d4", earInOp: pal.earInOp ?? 0.6,
      head, headY: isSmall ? 20.5 : 20, headR: isSmall ? 10.4 : 11,
      muzzleRx: isSmall ? 5.2 : 5.5, muzzleRy: isSmall ? 3.7 : 4, muzzleCol: muzzle,
      eyeY: isSmall ? 18.8 : 18.3, eyeLx: isSmall ? 14.2 : 14, eyeRx: isSmall ? 21.8 : 22,
      eyeR: isSmall ? 1.9 : 1.8, eyeCol: eye, pupilCol: pal.pupil || "#111827",
      pupilR: isSmall ? 0.95 : 0.9, noseY: isSmall ? 23 : 22.8, noseCol: pal.nose || "#f472b6"
    };
    if (pat === "tuxedo") {
      spec.bib = "M18 19 L11 27 A11 11 0 0 0 25 27 Z";
      spec.bibCol = accent;
    } else if (pat === "tabby") {
      spec.stripes = [
        "M14.5 11 L15.5 15 M18 10.4 L18 15.2 M21.5 11 L20.5 15",
        "M8.8 19 L12 19.5 M27.2 19 L24 19.5"
      ];
      spec.stripeCol = accent;
    } else if (pat === "calico") {
      spec.patches = [
        { d: "M8 17 A11 11 0 0 1 17 9.2 L16 18 Z", col: accent },
        { d: "M21 9.8 A11 11 0 0 1 28.5 18 L21 18 Z", col: "#1f2937" }
      ];
    } else if (pat === "pointed") {
      spec.mask = "M12 22.5 A6 4.8 0 0 1 24 22.5 A6 4.8 0 0 1 12 22.5 Z";
      spec.maskCol = accent;
      spec.muzzleCol = accent;
    }
    return spec;
  }

  function getCoatSpecForRow(catRow) {
    const def = (catRow && CANONICAL_CATS[catRow.cat_id]) || CANONICAL_CATS.CAT_HOPE;
    const isSmall = def.cat_id === "CAT_DORA";
    const presetKey = (catRow && catRow.coat_preset) || def.coat_preset;
    const custom = parseCustomJson(catRow && catRow.coat_custom_json);
    if (presetKey === "custom" && custom && (custom.pattern || custom.head)) {
      const mObj = MAIN_COLORS.find((x) => x.id === custom.head || x.hex === custom.head);
      const aObj = ACCENT_COLORS.find((x) => x.id === custom.accent || x.hex === custom.accent);
      const eObj = EYE_COLORS.find((x) => x.id === custom.eye || x.hex === custom.eye);
      return buildCoatSpecFromPalette({
        pattern: custom.pattern || "tuxedo",
        head: mObj ? mObj.hex : (COAT_PRESETS[def.coat_preset].head),
        accent: aObj ? aObj.hex : (COAT_PRESETS[def.coat_preset].accent),
        eye: eObj ? eObj.hex : (COAT_PRESETS[def.coat_preset].eye),
        earIn: "#f9a8d4", earInOp: 0.55, nose: "#f472b6"
      }, isSmall);
    }
    const preset = COAT_PRESETS[presetKey] || COAT_PRESETS[def.coat_preset] || COAT_PRESETS.tuxedo_black;
    return buildCoatSpecFromPalette(preset, isSmall);
  }

  function getCoatSpecForKey(spriteKey) {
    const catId = CAT_BY_SPRITE[spriteKey];
    if (!catId) return null;
    if (ctx && ctx.qOne) {
      try {
        const row = ctx.qOne("SELECT cat_id, coat_preset, coat_custom_json FROM cats WHERE cat_id = ?", [catId]);
        if (row) return getCoatSpecForRow(row);
      } catch (_) {}
    }
    return getCoatSpecForRow(CANONICAL_CATS[catId]);
  }

  function getCrewCache() {
    const out = {};
    for (const [id, def] of Object.entries(CANONICAL_CATS)) {
      out[id] = { cat_id: id, name: def.name, defaultName: def.name, pronouns: def.pronouns, coat_preset: def.coat_preset, coat_custom_json: "{}" };
    }
    if (ctx && ctx.qAll) {
      try {
        for (const r of ctx.qAll("SELECT cat_id, name, pronouns, coat_preset, coat_custom_json FROM cats")) {
          if (out[r.cat_id]) {
            out[r.cat_id].name = r.name || out[r.cat_id].defaultName;
            out[r.cat_id].pronouns = r.pronouns || out[r.cat_id].pronouns;
            out[r.cat_id].coat_preset = r.coat_preset || out[r.cat_id].coat_preset;
            out[r.cat_id].coat_custom_json = r.coat_custom_json || "{}";
          }
        }
      } catch (_) {}
    }
    return out;
  }

  function runCatSchemaBackfill() {
    if (!ctx || !ctx.execSql) return;
    for (const def of Object.values(CANONICAL_CATS)) {
      ctx.execSql(
        "UPDATE cats SET pronouns = COALESCE(NULLIF(pronouns, ''), ?), coat_preset = COALESCE(NULLIF(coat_preset, ''), ?), coat_custom_json = COALESCE(NULLIF(coat_custom_json, ''), '{}') WHERE cat_id = ?",
        [def.pronouns, def.coat_preset, def.cat_id]
      );
    }
  }

  function applyPronounSwap(text, defPronoun, targetPronoun) {
    if (!defPronoun || !targetPronoun || defPronoun === targetPronoun) return text;
    const d = getCatPronouns(defPronoun);
    const t = getCatPronouns(targetPronoun);
    let out = text;
    if (d.key === "she" && t.key === "they") {
      out = out.replace(/\bShe is\b/g, "They are").replace(/\bshe is\b/g, "they are");
      out = out.replace(/\bShe has\b/g, "They have").replace(/\bshe has\b/g, "they have");
      out = out.replace(/\bShe\b/g, "They").replace(/\bshe\b/g, "they");
      out = out.replace(/\bHers\b/g, "Theirs").replace(/\bhers\b/g, "theirs");
      out = out.replace(/\bHerself\b/g, "Themselves").replace(/\bherself\b/g, "themselves");
      out = out.replace(/\bHer\b/g, "Their").replace(/\bher\b(?=[.!?,;:\s]*$)/g, "them");
      out = out.replace(/\bher\b/g, "their");
    } else if (d.key === "he" && t.key === "they") {
      out = out.replace(/\bHe is\b/g, "They are").replace(/\bhe is\b/g, "they are");
      out = out.replace(/\bHe has\b/g, "They have").replace(/\bhe has\b/g, "they have");
      out = out.replace(/\bHe\b/g, "They").replace(/\bhe\b/g, "they");
      out = out.replace(/\bHimself\b/g, "Themselves").replace(/\bhimself\b/g, "themselves");
      out = out.replace(/\bHim\b/g, "Them").replace(/\bhim\b/g, "them");
      out = out.replace(/\bHis\b/g, "Their").replace(/\bhis\b/g, "their");
    } else if (d.key === "she" && t.key === "he") {
      out = out.replace(/\bShe\b/g, "He").replace(/\bshe\b/g, "he");
      out = out.replace(/\bHers\b/g, "His").replace(/\bhers\b/g, "his");
      out = out.replace(/\bHerself\b/g, "Himself").replace(/\bherself\b/g, "himself");
      out = out.replace(/\bHer\b/g, "His").replace(/\bher\b(?=[.!?,;:\s]*$)/g, "him");
      out = out.replace(/\bher\b/g, "his");
    } else if (d.key === "he" && t.key === "she") {
      out = out.replace(/\bHe\b/g, "She").replace(/\bhe\b/g, "she");
      out = out.replace(/\bHimself\b/g, "Herself").replace(/\bhimself\b/g, "herself");
      out = out.replace(/\bHim\b/g, "Her").replace(/\bhim\b/g, "her");
      out = out.replace(/\bHis\b/g, "Her").replace(/\bhis\b/g, "her");
    }
    return out;
  }

  // Capitalized whole-word + possessive cat name replacement (never touches lowercase "hope"/"doc")
  // Applies cat-scoped pronoun agreement only when a single canonical cat appears and no neighbor name is present
  function formatCrewText(rawText) {
    const str = String(rawText == null ? "" : rawText);
    if (!str) return "";
    const crew = getCrewCache();
    const mentioned = [];
    for (const def of Object.values(CANONICAL_CATS)) {
      const re = new RegExp(`\\b${def.name}(?:'s|s')?\\b`);
      if (re.test(str)) mentioned.push(def);
    }
    const hasNeighbor = /\b(Felix|Rocky|Miss Brenda|Brenda|Chippy)\b/.test(str);
    let out = str;
    if (mentioned.length === 1 && !hasNeighbor) {
      const only = mentioned[0];
      const live = crew[only.cat_id];
      if (live && live.pronouns && live.pronouns !== only.pronouns) {
        out = applyPronounSwap(out, only.pronouns, live.pronouns);
      }
    }
    for (const def of Object.values(CANONICAL_CATS)) {
      const liveName = (crew[def.cat_id] && crew[def.cat_id].name) || def.name;
      if (liveName === def.name) continue;
      const re = new RegExp(`\\b${def.name}\\b`, "g");
      out = out.replace(re, liveName);
    }
    return out;
  }

  // Reusable pure-CSS 4-zone porch stage (zero inline style= attributes)
  function renderPorchStage(opts) {
    const o = opts || {};
    const sceneSrc = o.sceneSrc || "./assets/scenes/scene-intro-porch-stage.webp?v=650a";
    const esc = (ctx && ctx.esc) ? ctx.esc : (s) => String(s || "");
    const getSvg = (ctx && ctx.getSpriteSvg) ? ctx.getSpriteSvg : () => "";
    const crew = getCrewCache();
    const slots = [
      { id: "CAT_HOPE", cls: "scene-slot--hope", key: "cat_hope" },
      { id: "CAT_DORA", cls: "scene-slot--dora", key: "cat_dora" },
      { id: "CAT_TREEGLE", cls: "scene-slot--treegle", key: "cat_treegle" },
      { id: "CAT_DOC", cls: "scene-slot--doc", key: "cat_doc" }
    ];
    const catsHtml = slots.map((s) => {
      const c = crew[s.id];
      return `<div class="scene-slot ${s.cls}"><span class="scene-cat-sprite">${getSvg(s.key)}</span><span class="scene-cat-tag">${esc(c ? c.name : s.id)}</span></div>`;
    }).join("");
    return `<div class="scene-stage ${esc(o.extraCls || "")}"><img class="scene-stage-bg" src="${esc(sceneSrc)}" alt="${esc(o.alt || "East Porch at sunrise")}" decoding="async"/>${catsHtml}</div>`;
  }

  window.PURR_CREW = {
    init(c) { ctx = c; },
    CANONICAL_CATS,
    CAT_BY_SPRITE,
    PRONOUN_MAP,
    COAT_PRESETS,
    COAT_PRESET_LIST,
    CUSTOM_PATTERNS,
    MAIN_COLORS,
    ACCENT_COLORS,
    EYE_COLORS,
    parseCustomJson,
    sanitizeCatName,
    getCatPronouns,
    getCoatSpecForRow,
    getCoatSpecForKey,
    getCrewCache,
    runCatSchemaBackfill,
    formatCrewText,
    renderPorchStage
  };
})();
