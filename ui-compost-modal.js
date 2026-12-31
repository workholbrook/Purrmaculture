// Purr-maculture v6.4.0-spring-mvp - Interactive Compost Layering Modal (US-3.26)
// Zero em dashes, zero en dashes, zero inline on* handlers, zero inline style= attributes
(function () {
  "use strict";

  let ctx = null;
  let draftGreens = [];
  let draftBrowns = [];
  let greensOpen = true;
  let brownsOpen = true;

  function resetDraft() {
    draftGreens = [];
    draftBrowns = [];
    greensOpen = true;
    brownsOpen = true;
  }

  function countPicked(arr, itemId) {
    let n = 0;
    for (const id of arr) if (id === itemId) n++;
    return n;
  }

  function buildGreenRows() {
    const Q = ctx.QUALITY;
    const ids = ctx.COMPOST_GREEN_IDS || ["ITEM_COMPOST_GREENS"];
    const rows = [];
    const seen = new Set();
    const order = ["ITEM_COMPOST_GREENS"].concat(ids.filter((id) => id !== "ITEM_COMPOST_GREENS"));
    for (const id of order) {
      if (seen.has(id)) continue;
      seen.add(id);
      const inv = ctx.qOne("SELECT item_id, name, category, qty, sprite_key FROM inventory WHERE item_id = ?", [id]);
      if (!inv || inv.qty <= 0) continue;
      const isFound = id === "ITEM_COMPOST_GREENS";
      const isTea = Q && Q.TEA_HERB_IDS && Q.TEA_HERB_IDS.includes(id);
      const isGarden = !isFound && (inv.category === "Produce" || inv.category === "Herb");
      rows.push({
        item_id: inv.item_id,
        name: inv.name,
        sprite_key: inv.sprite_key || "group_greens",
        have: inv.qty,
        picked: countPicked(draftGreens, inv.item_id),
        sourceTag: isFound ? "Found" : (isGarden ? "Garden" : "Wild"),
        isTea: !!isTea
      });
    }
    return rows;
  }

  function buildBrownRows() {
    const Q = ctx.QUALITY;
    const ids = (Q && Q.COMPOST_BROWN_IDS) || ["ITEM_LEAVES"];
    const rows = [];
    for (const id of ids) {
      const inv = ctx.qOne("SELECT item_id, name, qty, sprite_key FROM inventory WHERE item_id = ?", [id]);
      if (!inv || inv.qty <= 0) continue;
      rows.push({
        item_id: inv.item_id,
        name: inv.name,
        sprite_key: inv.sprite_key || "group_browns",
        have: inv.qty,
        picked: countPicked(draftBrowns, inv.item_id),
        sourceTag: id === "ITEM_LEAVES" ? "Found" : "Supply",
        isTea: false
      });
    }
    return rows;
  }

  function renderIngredientRow(bucket, row, atBucketCap) {
    const esc = ctx.esc;
    const remain = row.have - row.picked;
    const canAdd = !atBucketCap && remain > 0;
    const canSub = row.picked > 0;
    const srcCls = row.sourceTag === "Found" ? "green" : row.sourceTag === "Garden" ? "blue" : "neutral";
    const teaCue = row.isTea ? `<span class="badge amber">Tea</span>` : "";
    return `
      <div class="compost-pick-row ${row.picked > 0 ? "is-picked" : ""}">
        <div class="u-media-row-tight u-min-w0">
          <span class="sprite-box sm">${ctx.getSpriteSvg(row.sprite_key)}</span>
          <div class="u-min-w0">
            <div class="compost-pick-name">${esc(row.name)}</div>
            <div class="u-chip-row u-mt-2">
              <span class="badge ${srcCls}">${esc(row.sourceTag)}</span>
              ${teaCue}
              <span class="card-sub">Have ${row.have}</span>
            </div>
          </div>
        </div>
        <div class="compost-qty-controls">
          <button class="act-btn secondary compact compost-step-btn" data-action="compost-remove" data-bucket="${bucket}" data-item-id="${esc(row.item_id)}" ${canSub ? "" : "disabled"} aria-label="Remove one ${esc(row.name)}">-</button>
          <span class="compost-picked-num">${row.picked}</span>
          <button class="act-btn primary compact compost-step-btn" data-action="compost-add" data-bucket="${bucket}" data-item-id="${esc(row.item_id)}" ${canAdd ? "" : "disabled"} aria-label="Add one ${esc(row.name)}">+</button>
        </div>
      </div>
    `;
  }

  function renderAccordion(bucket, title, iconKey, count, isOpen, rows, emptyMsg) {
    const esc = ctx.esc;
    const atCap = count >= 3;
    const bodyHtml = !isOpen ? "" : (
      rows.length
        ? `<div class="compost-pick-list">${rows.map((r) => renderIngredientRow(bucket, r, atCap)).join("")}</div>`
        : `<p class="card-sub compost-empty-msg">${esc(emptyMsg)}</p>`
    );
    return `
      <div class="compost-group-card">
        <button class="compost-group-toggle" data-action="compost-toggle-group" data-bucket="${bucket}" aria-expanded="${isOpen ? "true" : "false"}">
          <span class="u-media-row-tight">
            <span class="sprite-box sm">${ctx.getSpriteSvg(iconKey)}</span>
            <strong>${esc(title)} (${count}/3)</strong>
          </span>
          <span class="badge ${count > 0 ? "green" : "neutral"}">${isOpen ? "Hide" : "Show"}</span>
        </button>
        ${bodyHtml}
      </div>
    `;
  }

  function renderCompostModal() {
    const esc = ctx.esc;
    const Q = ctx.QUALITY;
    const greenRows = buildGreenRows();
    const brownRows = buildBrownRows();
    const preview = Q ? Q.computeCompostBatch(draftGreens.length, draftBrowns.length)
      : { valid: (draftGreens.length + draftBrowns.length) > 0, tier: 2, yieldQty: 1, cureDays: 1, label: "Good (+1)", cls: "okay" };
    const cureText = preview.cureDays <= 1 ? "Ready tomorrow morning!" : `Ready in ${preview.cureDays} days!`;
    const tierBadge = preview.valid && Q ? Q.renderTierBadge(preview.tier) : "";
    const energyCost = ctx.calcCost(2, "heavy");
    const treegleQuick = ctx.renderQuickCatBanner ? ctx.renderQuickCatBanner("CAT_TREEGLE", "Treegle saves energy layering compost!") : "";
    const submitLabel = preview.valid
      ? `Start Curing · ${preview.label} · ${energyCost}⚡`
      : "Pick at least 1 item to mix";

    ctx.setModalReopen(() => renderCompostModal());
    ctx.openModal("Layer Cedar Compost Bin", `
      ${treegleQuick}
      <div class="compost-preview-box ${preview.valid ? `is-${esc(preview.cls)}` : ""}">
        <div class="compost-preview-top">
          <strong>Live Mix Preview</strong>
          ${preview.valid ? `${tierBadge} <span class="badge neutral">+${preview.yieldQty} batch</span>` : `<span class="badge neutral">0/6</span>`}
        </div>
        <div class="card-sub">
          ${preview.valid
            ? `${draftGreens.length} Greens + ${draftBrowns.length} Browns. ${cureText}`
            : "Add up to 3 Greens and 3 Browns. Balance both for richer compost!"}
        </div>
      </div>
      ${renderAccordion("greens", "Greens", "group_greens", draftGreens.length, greensOpen, greenRows, "No Greens yet. Forage in the Yard to gather Fresh Greens.")}
      ${renderAccordion("browns", "Browns", "group_browns", draftBrowns.length, brownsOpen, brownRows, "No Browns yet. Forage Dry Leaves in the Yard.")}
      <div class="compost-matrix-note card-sub">
        <strong>Compost Tip:</strong> Balanced mixes make better compost. The batch size you layer sets both your compost output and how many days it takes to cure.
      </div>
      <div class="u-stack-sm u-mt-10">
        <button class="act-btn primary u-full" data-action="compost-submit" ${preview.valid ? "" : "disabled"}>${esc(submitLabel)}</button>
        <button class="act-btn secondary u-full" data-action="close-modal">Cancel</button>
      </div>
    `);
  }

  function openCompostModal() {
    if (ctx.getFlag("compost_ready", "0") === "1") {
      ctx.showToast("Gather your cured Compost first!", "warn");
      return false;
    }
    if (ctx.getFlag("compost_curing", "0") === "1") {
      ctx.showToast("Compost already curing overnight.", "warn");
      return false;
    }
    resetDraft();
    renderCompostModal();
    return true;
  }

  function toggleGroup(bucket) {
    if (bucket === "greens") greensOpen = !greensOpen;
    else brownsOpen = !brownsOpen;
    renderCompostModal();
    return true;
  }

  function addIngredient(bucket, itemId) {
    const arr = bucket === "greens" ? draftGreens : draftBrowns;
    if (arr.length >= 3) return false;
    const have = ctx.getItemQty(itemId);
    if (countPicked(arr, itemId) >= have) return false;
    arr.push(itemId);
    renderCompostModal();
    return true;
  }

  function removeIngredient(bucket, itemId) {
    const arr = bucket === "greens" ? draftGreens : draftBrowns;
    const idx = arr.lastIndexOf(itemId);
    if (idx === -1) return false;
    arr.splice(idx, 1);
    renderCompostModal();
    return true;
  }

  function submitCompostMix() {
    if (draftGreens.length + draftBrowns.length < 1) {
      ctx.showToast("Pick at least 1 Green or Brown to layer.", "warn");
      return false;
    }
    if (typeof ctx.layerCompostCustom !== "function") {
      ctx.showToast("Compost mixer is not ready yet.", "warn");
      return false;
    }
    return ctx.layerCompostCustom(draftGreens.slice(), draftBrowns.slice(), {
      onCommitted() {
        resetDraft();
        if (ctx.closeModal) ctx.closeModal();
      }
    });
  }

  window.PURR_UI_COMPOST_MODAL = {
    init(c) { ctx = c; },
    openCompostModal,
    renderCompostModal,
    toggleGroup,
    addIngredient,
    removeIngredient,
    submitCompostMix
  };
})();
