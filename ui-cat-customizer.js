// Purr-maculture v6.5.0-spring-mvp - Optional 1-Cat-at-a-Time Customizer Modal (US-4.29)
// Zero em dashes, zero en dashes, zero inline style=, zero inline on* handlers
(function () {
  "use strict";

  let ctx = null;
  let activeCatId = "CAT_HOPE";
  let returnTo = "settings";
  let customOpen = false;
  let draftMap = {};

  function getCrewMod() {
    return (ctx && ctx.CREW) || (typeof window !== "undefined" ? window.PURR_CREW : null);
  }

  function loadDraftsFromDb() {
    const CR = getCrewMod();
    draftMap = {};
    const rows = ctx.qAll("SELECT cat_id, name, pronouns, coat_preset, coat_custom_json FROM cats ORDER BY rowid ASC");
    for (const r of rows) {
      const def = (CR && CR.CANONICAL_CATS[r.cat_id]) || { name: r.name, pronouns: "she", coat_preset: "tuxedo_black" };
      const custom = CR ? CR.parseCustomJson(r.coat_custom_json) : {};
      draftMap[r.cat_id] = {
        cat_id: r.cat_id,
        name: r.name || def.name,
        pronouns: r.pronouns || def.pronouns,
        coat_preset: r.coat_preset || def.coat_preset,
        custom: {
          pattern: custom.pattern || "tuxedo",
          head: custom.head || "charcoal",
          accent: custom.accent || "white",
          eye: custom.eye || "gold"
        }
      };
    }
  }

  function getActiveDraft() {
    if (!draftMap[activeCatId]) loadDraftsFromDb();
    return draftMap[activeCatId] || Object.values(draftMap)[0];
  }

  function persistCatDraft(d) {
    if (!d || !ctx) return;
    const CR = getCrewMod();
    const def = (CR && CR.CANONICAL_CATS[d.cat_id]) || { name: d.name, pronouns: "she", coat_preset: "tuxedo_black" };
    const safeName = CR ? CR.sanitizeCatName(d.name, def.name) : String(d.name || def.name).trim().slice(0, 12) || def.name;
    d.name = safeName;
    ctx.execSql(
      "UPDATE cats SET name = ?, pronouns = ?, coat_preset = ?, coat_custom_json = ? WHERE cat_id = ?",
      [safeName, d.pronouns || def.pronouns, d.coat_preset || def.coat_preset, JSON.stringify(d.custom || {}), d.cat_id]
    );
  }

  function renderPreviewSvg(draft) {
    const CR = getCrewMod();
    const row = {
      cat_id: draft.cat_id,
      coat_preset: draft.coat_preset,
      coat_custom_json: JSON.stringify(draft.custom || {})
    };
    const key = (CR && CR.CANONICAL_CATS[draft.cat_id] && CR.CANONICAL_CATS[draft.cat_id].sprite_key) || "cat_hope";
    if (typeof window !== "undefined" && window.PURR_SPRITES && window.PURR_SPRITES.renderCatForRow) {
      return window.PURR_SPRITES.renderCatForRow(key, row);
    }
    return ctx.getSpriteSvg(key);
  }

  function renderCustomizer() {
    const CR = getCrewMod();
    const esc = ctx.esc;
    const d = getActiveDraft();
    if (!d || !CR) return;
    const def = CR.CANONICAL_CATS[d.cat_id] || CR.CANONICAL_CATS.CAT_HOPE;

    const tabsHtml = Object.values(CR.CANONICAL_CATS).map((c) => {
      const dr = draftMap[c.cat_id];
      const lbl = dr ? dr.name : c.name;
      return `<button type="button" class="cat-cust-tab ${c.cat_id === d.cat_id ? "is-active" : ""}" data-action="cat-custom-select" data-cat-id="${esc(c.cat_id)}">${esc(lbl)}</button>`;
    }).join("");

    const pronounPills = ["she", "he", "they"].map((p) => {
      const meta = CR.getCatPronouns(p);
      return `<button type="button" class="cust-pill ${d.pronouns === p ? "is-active" : ""}" data-action="cat-custom-pronouns" data-pronouns="${p}">${esc(meta.label)}</button>`;
    }).join("");

    const presetPills = CR.COAT_PRESET_LIST.map((pr) =>
      `<button type="button" class="cust-swatch-btn ${d.coat_preset === pr.id && !customOpen ? "is-active" : ""}" data-action="cat-custom-preset" data-preset="${esc(pr.id)}" aria-label="${esc(pr.label)}"><span class="cust-swatch-dot ${esc(pr.swatchCls)}"></span><span class="cust-swatch-lbl">${esc(pr.label)}</span></button>`
    ).join("");

    const customToggle = `<button type="button" class="cust-pill ${customOpen || d.coat_preset === "custom" ? "is-active" : ""}" data-action="cat-custom-toggle-mode">Custom</button>`;

    let customHtml = "";
    if (customOpen || d.coat_preset === "custom") {
      const patPills = CR.CUSTOM_PATTERNS.map((pt) =>
        `<button type="button" class="cust-pill ${d.custom.pattern === pt.id ? "is-active" : ""}" data-action="cat-custom-part" data-part="pattern" data-val="${esc(pt.id)}">${esc(pt.label)}</button>`
      ).join("");
      const mainDots = CR.MAIN_COLORS.map((c) =>
        `<button type="button" class="cust-color-dot ${esc(c.cls)} ${d.custom.head === c.id ? "is-active" : ""}" data-action="cat-custom-part" data-part="head" data-val="${esc(c.id)}" aria-label="Main coat ${esc(c.label)}"></button>`
      ).join("");
      const accDots = CR.ACCENT_COLORS.map((c) =>
        `<button type="button" class="cust-color-dot ${esc(c.cls)} ${d.custom.accent === c.id ? "is-active" : ""}" data-action="cat-custom-part" data-part="accent" data-val="${esc(c.id)}" aria-label="Markings ${esc(c.label)}"></button>`
      ).join("");
      const eyeDots = CR.EYE_COLORS.map((c) =>
        `<button type="button" class="cust-color-dot ${esc(c.cls)} ${d.custom.eye === c.id ? "is-active" : ""}" data-action="cat-custom-part" data-part="eye" data-val="${esc(c.id)}" aria-label="Eyes ${esc(c.label)}"></button>`
      ).join("");
      customHtml = `
        <div class="cust-custom-box">
          <div class="cust-row"><span class="cust-row-lbl">Pattern</span><div class="cust-pill-row">${patPills}</div></div>
          <div class="cust-row"><span class="cust-row-lbl">Coat</span><div class="cust-dot-row">${mainDots}</div></div>
          <div class="cust-row"><span class="cust-row-lbl">Marks</span><div class="cust-dot-row">${accDots}</div></div>
          <div class="cust-row"><span class="cust-row-lbl">Eyes</span><div class="cust-dot-row">${eyeDots}</div></div>
        </div>
      `;
    }

    ctx.setModalReopen(() => renderCustomizer());
    ctx.openModal("Customize Your Cats", `
      <div class="cat-cust-wrap">
        <div class="cat-cust-tabs">${tabsHtml}</div>
        <div class="cat-cust-hero">
          <div class="cat-cust-portrait">${renderPreviewSvg(d)}</div>
          <div class="cat-cust-fields">
            <label class="cust-field-lbl" for="cat-cust-name-input">Name (max 12 chars)</label>
            <input id="cat-cust-name-input" class="cust-name-input" type="text" maxlength="12" value="${esc(d.name)}" placeholder="${esc(def.name)}" data-change-action="cat-custom-name" />
            <div class="cust-pill-row">${pronounPills}</div>
          </div>
        </div>
        <div class="cust-section-hdr"><span>Coat Look</span>${customToggle}</div>
        ${(customOpen || d.coat_preset === "custom") ? customHtml : `<div class="cust-swatch-grid">${presetPills}</div>`}
        <div class="u-nav-row u-mt-6">
          <button type="button" class="act-btn secondary compact" data-action="cat-custom-reset">Reset Default Crew</button>
          <button type="button" class="act-btn primary u-flex-1" data-action="cat-custom-done">Done</button>
        </div>
      </div>
    `, false);
  }

  function openCatCustomizer(from = "settings", catId = "CAT_HOPE") {
    returnTo = from || "settings";
    activeCatId = catId || "CAT_HOPE";
    loadDraftsFromDb();
    const d = getActiveDraft();
    customOpen = !!(d && d.coat_preset === "custom");
    renderCustomizer();
    return true;
  }

  function selectCat(catId) {
    if (!draftMap[catId]) return false;
    activeCatId = catId;
    const d = getActiveDraft();
    customOpen = !!(d && d.coat_preset === "custom");
    renderCustomizer();
    return true;
  }

  function setName(val) {
    const d = getActiveDraft();
    const CR = getCrewMod();
    const def = (CR && CR.CANONICAL_CATS[d.cat_id]) || { name: d.name };
    d.name = CR ? CR.sanitizeCatName(val, def.name) : String(val || def.name).trim().slice(0, 12) || def.name;
    persistCatDraft(d);
    if (ctx.saveDb) ctx.saveDb();
    renderCustomizer();
    return true;
  }

  function setPronouns(pronoun) {
    const d = getActiveDraft();
    if (!["she", "he", "they"].includes(pronoun)) return false;
    d.pronouns = pronoun;
    persistCatDraft(d);
    if (ctx.saveDb) ctx.saveDb();
    renderCustomizer();
    return true;
  }

  function setPreset(presetId) {
    const d = getActiveDraft();
    const CR = getCrewMod();
    if (!CR || !CR.COAT_PRESETS[presetId]) return false;
    d.coat_preset = presetId;
    customOpen = false;
    persistCatDraft(d);
    if (ctx.saveDb) ctx.saveDb();
    renderCustomizer();
    return true;
  }

  function toggleCustomMode() {
    const d = getActiveDraft();
    customOpen = !customOpen;
    if (customOpen) {
      const CR = getCrewMod();
      const pr = CR && CR.COAT_PRESETS[d.coat_preset];
      if (pr) d.custom.pattern = pr.pattern || d.custom.pattern;
      d.coat_preset = "custom";
      persistCatDraft(d);
      if (ctx.saveDb) ctx.saveDb();
    }
    renderCustomizer();
    return true;
  }

  function setCustomPart(part, val) {
    const d = getActiveDraft();
    if (!["pattern", "head", "accent", "eye"].includes(part)) return false;
    d.coat_preset = "custom";
    d.custom = Object.assign({}, d.custom, { [part]: val });
    customOpen = true;
    persistCatDraft(d);
    if (ctx.saveDb) ctx.saveDb();
    renderCustomizer();
    return true;
  }

  function resetDefaultCrew() {
    const CR = getCrewMod();
    if (!CR) return false;
    ctx.withTx(() => {
      for (const def of Object.values(CR.CANONICAL_CATS)) {
        ctx.execSql(
          "UPDATE cats SET name = ?, pronouns = ?, coat_preset = ?, coat_custom_json = '{}' WHERE cat_id = ?",
          [def.name, def.pronouns, def.coat_preset, def.cat_id]
        );
      }
    });
    loadDraftsFromDb();
    customOpen = false;
    if (ctx.saveDb) ctx.saveDb();
    if (ctx.renderAll) ctx.renderAll();
    if (ctx.showToast) ctx.showToast("Crew reset to default looks and names.");
    renderCustomizer();
    return true;
  }

  function finishCustomizer() {
    const inputEl = typeof document !== "undefined" ? document.getElementById("cat-cust-name-input") : null;
    if (inputEl) {
      const d = getActiveDraft();
      const CR = getCrewMod();
      const def = (CR && CR.CANONICAL_CATS[d.cat_id]) || { name: d.name };
      d.name = CR ? CR.sanitizeCatName(inputEl.value, def.name) : String(inputEl.value || def.name).trim().slice(0, 12) || def.name;
      persistCatDraft(d);
    }
    if (ctx.saveDb) ctx.saveDb();
    if (ctx.renderAll) ctx.renderAll();
    if (returnTo === "intro" && ctx.stepIntro) {
      ctx.stepIntro(0);
    } else if (returnTo === "settings" && ctx.openSettings) {
      ctx.openSettings();
    } else {
      ctx.closeModal();
    }
    return true;
  }

  window.PURR_CAT_CUSTOMIZER = {
    init(c) { ctx = c; },
    openCatCustomizer,
    selectCat,
    setName,
    setPronouns,
    setPreset,
    toggleCustomMode,
    setCustomPart,
    resetDefaultCrew,
    finishCustomizer
  };
})();
