// Purr-maculture v6.2.0-c2a-spring-mvp - Plots & Crew Tab Renderers
// Zero em dashes, zero en dashes, zero inline on* attributes, data-action="noop" on .plot-head-actions
(function () {
  "use strict";

  let ctx = null;

  // US-4.52 + US-2.7 Option A: Every collapsed slot pill is an interactive sibling <button> outside bed toggle
  function renderSlotPill(p, s, prepBlocked = false, forkBranch = "", hasRemnants = false) {
    const esc = ctx.esc;
    if (s.remnant_id) {
      const rem = ctx.SPRING.weedRemnantCatalog[s.remnant_id];
      return `<button type="button" class="slot-pill remnant" data-action="open-weed-sort" data-slot-id="${esc(s.slot_id)}">Sort: ${esc(rem ? rem.name.split(" ")[0] : "Weed")}</button>`;
    }
    const cls = s.slot_type === "PRIMARY" ? "primary" : "companion";
    if (s.crop_id === "CROP_EMPTY") {
      if (hasRemnants) {
        return `<button type="button" class="slot-pill prepped" data-action="noop" aria-disabled="true" disabled>Sort first</button>`;
      }
      if (prepBlocked) {
        return `<button type="button" class="slot-pill prepped" data-action="noop" aria-disabled="true" disabled>Prep</button>`;
      }
      return `<button type="button" class="slot-pill empty" data-action="open-seed-picker" data-slot-id="${esc(s.slot_id)}">+ Empty</button>`;
    }
    const c = ctx.H.getPlantById(s.crop_id);
    const label = ctx.getPlantDisplayLabel ? ctx.getPlantDisplayLabel(c, s.crop_id) : (c ? c.label : s.crop_id);
    const days = ctx.H.formatGrowthDays(c, s.days_grown);
    const isChop = ctx.H.isSlotExhausted(c, s);
    if (isChop) {
      const clipSvg = ctx.getMicroIconSvg ? ctx.getMicroIconSvg("chop_clippers") : "";
      const act = forkBranch === "QUICK_CLOSED" ? "quick-chop-slot" : "open-plant-actions";
      return `<button type="button" class="slot-pill chop" data-action="${act}" data-slot-id="${esc(s.slot_id)}">${esc(label)} &middot; ${clipSvg}Chop</button>`;
    }
    const prev = ctx.H.getHarvestPreview(c, s, ctx.getEffectiveSpotSoil(p, s));
    if (prev.canHarvest) {
      const act = forkBranch === "QUICK_CLOSED" ? "quick-harvest-slot" : "open-plant-actions";
      return `<button type="button" class="slot-pill ready" data-action="${act}" data-slot-id="${esc(s.slot_id)}">${esc(label)} &#x2605;</button>`;
    }
    const tag = prev.tier === "COOLDOWN" ? ` CD${s.harvest_cooldown_left}d` : ` ${days.grownDays}d`;
    return `<button type="button" class="slot-pill ${cls}" data-action="open-plant-actions" data-slot-id="${esc(s.slot_id)}">${esc(label)}${tag}</button>`;
  }

  function renderSlotTile(p, s, displayIdx, g, prepBlocked = false, hasRemnants = false) {
    const esc = ctx.esc;
    const isTargetSlot = (g.showPulse && g.targetSlotId === s.slot_id);
    if (s.remnant_id) {
      const rem = ctx.SPRING.weedRemnantCatalog[s.remnant_id];
      return `
        <div class="plant-tile remnant ${isTargetSlot ? "pulse-target" : ""}" data-action="open-weed-sort" data-slot-id="${esc(s.slot_id)}">
          <div class="tile-top">
            <span class="sprite-box sm">${ctx.getSpriteSvg("crop_dandelion")}</span>
            <div class="tile-meta">
              <div class="tile-name">${esc(rem ? rem.name : "Leftover")}</div>
              <div class="tile-sub">${esc(rem ? rem.badge : "Sort")}</div>
            </div>
          </div>
          <div class="tile-chips"><span class="badge amber">Tap to Sort</span></div>
        </div>
      `;
    }

    const cls = s.slot_type === "PRIMARY" ? "primary" : "companion";
    if (s.crop_id === "CROP_EMPTY") {
      if (hasRemnants) {
        return `
          <div class="plant-tile prepped-slot" data-action="noop" aria-disabled="true">
            <div class="tile-top">
              <span class="sprite-box sm">${ctx.getSpriteSvg("crop_empty")}</span>
              <div class="tile-meta">
                <div class="tile-name">Sort bed first</div>
                <div class="tile-sub">Clear leftovers</div>
              </div>
            </div>
            <div class="tile-chips"><span class="badge prep-badge">Locked</span></div>
          </div>
        `;
      }
      if (prepBlocked) {
        return `
          <div class="plant-tile prepped-slot" data-action="noop" aria-disabled="true">
            <div class="tile-top">
              <span class="sprite-box sm">${ctx.getSpriteSvg("crop_empty")}</span>
              <div class="tile-meta">
                <div class="tile-name">Soil Prep</div>
                <div class="tile-sub">Plant tomorrow</div>
              </div>
            </div>
            <div class="tile-chips"><span class="badge prep-badge">Resting Soil</span></div>
          </div>
        `;
      }
      return `
        <div class="plant-tile empty-slot ${isTargetSlot ? "pulse-target" : ""}" data-action="open-seed-picker" data-slot-id="${esc(s.slot_id)}">
          <div class="tile-top">
            <span class="sprite-box sm">${ctx.getSpriteSvg("crop_empty")}</span>
            <div class="tile-meta">
              <div class="tile-name">Empty Spot #${displayIdx}</div>
              <div class="tile-sub">Open Soil</div>
            </div>
          </div>
          <div class="tile-chips"><span class="badge empty-cue">+ Plant Seed</span></div>
        </div>
      `;
    }

    const c = ctx.H.getPlantById(s.crop_id);
    const label = ctx.getPlantDisplayLabel ? ctx.getPlantDisplayLabel(c, s.crop_id) : c.label;
    const prev = ctx.H.getHarvestPreview(c, s, ctx.getEffectiveSpotSoil(p, s));
    const isChop = ctx.H.isSlotExhausted(c, s);
    const isCrowdedSlot = (!isChop && s.slot_type === "COMPANION" && c.slot_type === "PRIMARY");
    const isFloweringWater = (!isChop && !prev.canHarvest && Number(s.growth_stage) === 4 && s.watered_today !== 1);
    const clipSvg = ctx.getMicroIconSvg ? ctx.getMicroIconSvg("chop_clippers") : "";
    const dropSvg = ctx.getMicroIconSvg ? ctx.getMicroIconSvg("water_drop") : "";
    const stageSprite = ctx.getPlantStageSpriteHtml
      ? ctx.getPlantStageSpriteHtml(c.sprite_key, { days_grown: s.days_grown, growth_stage: s.growth_stage, readyToHarvest: prev.canHarvest && !isChop, isSpent: isChop })
      : ctx.getSpriteSvg(c.sprite_key);

    // US-4.50 strict One-Cue Priority Rule
    let tileStateCls = cls;
    let statusChip = "";
    let cornerCue = "";
    if (prev.canHarvest && !isChop) {
      tileStateCls = "harvest-ready";
      statusChip = `<span class="badge green">Ready</span>`;
    } else if (isChop) {
      tileStateCls = "chop-ready";
      statusChip = `<span class="badge chop-pill">${clipSvg}<span>Chop</span></span>`;
    } else if (isFloweringWater) {
      statusChip = `<span class="badge neutral">Stg ${s.growth_stage}/5</span>`;
      cornerCue = `<span class="tile-corner-cue water" aria-label="Water bonus">${dropSvg}</span>`;
    } else if (isCrowdedSlot) {
      statusChip = `<span class="badge neutral">Stg ${s.growth_stage}/5</span>`;
      cornerCue = `<span class="tile-corner-cue crowd" aria-label="Crowded">!</span>`;
    } else if (prev.tier === "COOLDOWN") {
      statusChip = `<span class="badge amber">CD ${s.harvest_cooldown_left}d</span>`;
    } else {
      statusChip = `<span class="badge neutral">Stg ${s.growth_stage}/5</span>`;
    }

    return `
      <div class="plant-tile tile-compact ${tileStateCls}" data-action="open-plant-actions" data-slot-id="${esc(s.slot_id)}">
        ${cornerCue}
        <div class="tile-top">
          <span class="sprite-box sm">${stageSprite}</span>
          <div class="tile-meta">
            <div class="tile-name">${esc(label)}</div>
          </div>
        </div>
        <div class="tile-chips">${statusChip}</div>
      </div>
    `;
  }

  function renderPlotsTab(g) {
    const esc = ctx.esc;
    const plots = ctx.qAll("SELECT * FROM plots WHERE unlocked = 1 ORDER BY bed_number ASC, unlock_day ASC");
    const lockedPlots = ctx.qAll("SELECT name, unlock_day FROM plots WHERE unlocked = 0 ORDER BY bed_number ASC, unlock_day ASC");
    const season = ctx.getFlag("season", "Spring");
    const day = ctx.getIntFlag("day", 1);
    const expandedPlotId = ctx.getExpandedPlotId();
    const baseWaterCost = ctx.getWateringBaseCost ? ctx.getWateringBaseCost() : 3;
    const forkBranch = ctx.getSelectedBranch ? ctx.getSelectedBranch() : "";
    const fmt = ctx.formatActionCost || ((o) => `${o.label}${o.energyCost ? ` (${o.energyCost}⚡)` : ""}`);
    const docName = (ctx.getCatName && ctx.getCatName("CAT_DOC")) || "Doc";

    let html = ctx.renderEodReadyBanner();
    if (season === "Spring" && day <= 5) {
      const plotHelp = (plots.length > 0 && ctx.getFlag("guide_seen_plots_overview", "0") === "1")
        ? `<button class="help-btn" data-action="open-field-guide" data-guide-id="plots_overview" aria-label="Plots Guide">?</button>`
        : "";
      html += `
        <div class="tip-banner">
          <span class="u-flex-1"><strong>Early Spring (D1-5):</strong> Sort weeds, test soil with ${esc(docName)}, sow Clover/Daikon/Peas, or use Cold Frame beds.</span>
          ${plotHelp}
        </div>
      `;
    }

    if (!plots.length) {
      const trName = (ctx.getCatName && ctx.getCatName("CAT_TREEGLE")) || "Treegle";
      html += `<div class="card"><h3 class="card-title">No Plots Open Yet</h3><p class="card-sub">Rebuild Bed 1 with ${esc(trName)} in the Yard tab first.</p></div>`;
    }

    for (const p of plots) {
      const slots = ctx.qAll("SELECT * FROM plot_plants WHERE plot_id = ? ORDER BY slot_index ASC", [p.plot_id]);
      const primarySlots = slots.filter((s) => s.slot_type === "PRIMARY");
      const companionSlots = slots.filter((s) => s.slot_type === "COMPANION");
      const livingIds = slots
        .filter((s) => s.crop_id !== "CROP_EMPTY" && s.crop_id !== "CROP_WEEDY" && !ctx.H.isSlotExhausted(ctx.H.getPlantById(s.crop_id), s))
        .map((s) => s.crop_id);
      const guild = ctx.H.evaluatePlotGuild(livingIds);
      const crowded = ctx.isPlotCrowded(slots);
      const isExpanded = (expandedPlotId === p.plot_id);
      const hasRemnants = slots.some((s) => !!s.remnant_id);
      const prepBlocked = !hasRemnants && (ctx.isBedPrepBlocked ? ctx.isBedPrepBlocked(p) : false);

      const bedPulse = (g.showPulse && g.targetPlotId === p.plot_id && g.targetAction !== "soil_test" && !isExpanded) ? "pulse-target" : "";
      const testPulse = (g.showPulse && g.targetAction === "soil_test" && g.targetPlotId === p.plot_id) ? "pulse-target" : "";
      const upgradeLabels = ctx.BED_UPGRADE_LABELS || { cold_frame: "Cold Frame" };
      const plotUpgrades = ctx.getPlotUpgrades ? ctx.getPlotUpgrades(p) : (p.is_cold_frame ? ["cold_frame"] : []);
      const upgradeBadges = plotUpgrades.map((u) => {
        const lbl = upgradeLabels[u] || u;
        return (u === "cold_frame" && ctx.renderPill) ? ctx.renderPill("cf", "blue", lbl, "cf") : `<span class="badge blue">${esc(lbl)}</span>`;
      });
      const guildBadges = [
        ...upgradeBadges,
        prepBlocked ? `<span class="badge prep-badge">Soil Prep &middot; Plant Tomorrow</span>` : "",
        ...guild.synergies.map((gx) => ctx.renderGuildPill ? ctx.renderGuildPill("synergy", gx.label) : `<span class="badge green">+${esc(gx.label)}</span>`),
        ...guild.antagonisms.map((gx) => ctx.renderGuildPill ? ctx.renderGuildPill("clash", gx.label) : `<span class="badge red">!${esc(gx.label)}</span>`),
        crowded ? (ctx.renderCrowdPill ? ctx.renderCrowdPill() : `<span class="badge red">Crowds</span>`) : ""
      ].filter(Boolean).join(" ");

      const collapsedSub = p.tested_today === 1
        ? `Water: ${ctx.getStoplightTier("water", p.water).label} &middot; Clay: ${ctx.getStoplightTier("clay", p.clay).label} &middot; Mulch ${ctx.roundOne(p.mulch_depth_inches)}"`
        : `Untested today &middot; Mulch ${ctx.roundOne(p.mulch_depth_inches)}" &middot; Tap Soil Test`;

      let bodyHtml = "";
      if (isExpanded) {
        const npkHelp = ctx.getFlag("seen_unlock_soil_test_npk", "0") === "1"
          ? `<button class="help-btn" data-action="open-unlock-modal" data-unlock-id="soil_test_npk" aria-label="What is N-P-K?">?</button>`
          : "";
        const soilSection = p.tested_today === 1
          ? `
            <div class="stoplight-grid">
              <div class="stoplight-item"><span>N (Leaves)</span>${ctx.renderStoplightPill(ctx.getStoplightTier("n", p.n))}</div>
              <div class="stoplight-item"><span>P (Roots)</span>${ctx.renderStoplightPill(ctx.getStoplightTier("p", p.p))}</div>
              <div class="stoplight-item"><span>K (Stems)</span>${ctx.renderStoplightPill(ctx.getStoplightTier("k", p.k))}</div>
              <div class="stoplight-item"><span>Water</span>${ctx.renderStoplightPill(ctx.getStoplightTier("water", p.water))}</div>
              <div class="stoplight-item"><span>Clay Soil</span>${ctx.renderStoplightPill(ctx.getStoplightTier("clay", p.clay))}</div>
              <div class="stoplight-item"><span>OM &middot; ${ctx.roundOne(p.mulch_depth_inches)}"</span>${ctx.renderStoplightPill(ctx.getStoplightTier("om", p.organic_matter))}</div>
            </div>
          `
          : `
            <div class="untested-soil-box">
              <span><strong>Soil Hidden:</strong> Tap Soil Test in the top corner to check today's N-P-K, Water, and Clay.</span>
              ${npkHelp}
            </div>
          `;

        const prepNote = prepBlocked
          ? `<div class="soil-prep-note u-mt-6"><strong>Soil Prep &middot; Plant Tomorrow:</strong> Overwintered plants are cleared. Water, mulch, or amend today and plant fresh seeds tomorrow.</div>`
          : "";

        const leavesHave = ctx.getItemQty("ITEM_LEAVES");
        const compostHave = ctx.QUALITY ? ctx.QUALITY.getQualityStock("ITEM_COMPOST").total : ctx.getItemQty("ITEM_COMPOST");
        const biocharHave = ctx.getItemQty("ITEM_BIOCHAR");
        const ashHave = ctx.getItemQty("ITEM_WOOD_ASH");
        const mulchHint = leavesHave < 1
          ? `<div class="tip-banner u-block u-mt-6"><strong>Out of Dry Leaves?</strong> Tap a crop needing Chop and choose <strong>Chop &amp; Drop</strong> for renewable free mulch!</div>`
          : "";

        let bulkHtml = "";
        if (forkBranch === "BULK_OPEN" && ctx.getBulkEligibleSlots && ctx.calcBulkEnergyCost) {
          const { readySlots, chopSlots } = ctx.getBulkEligibleSlots(p.plot_id);
          const bulkBtns = [];
          if (readySlots.length >= 2) {
            const hCost = ctx.calcBulkEnergyCost(readySlots.length, ctx.calcCost(1, "scout"));
            bulkBtns.push(`<button class="act-btn primary compact" data-action="bulk-harvest-bed" data-plot-id="${esc(p.plot_id)}">${fmt({ label: `Harvest All (${readySlots.length})`, energyCost: hCost })}</button>`);
          }
          if (chopSlots.length >= 2) {
            const cCost = ctx.calcBulkEnergyCost(chopSlots.length, ctx.calcCost(1, "heavy"));
            bulkBtns.push(`<button class="act-btn warn compact" data-action="bulk-chop-bed" data-plot-id="${esc(p.plot_id)}">${fmt({ label: `Chop & Drop All (${chopSlots.length})`, energyCost: cCost })}</button>`);
          }
          if (bulkBtns.length) bulkHtml = `<div class="btn-row u-mt-6">${bulkBtns.join("")}</div>`;
        }

        const needsFlowerWater = slots.some((s) => s.crop_id !== "CROP_EMPTY" && !s.remnant_id && Number(s.growth_stage) === 4 && Number(s.watered_today) !== 1);
        const isSoaked = p.tested_today === 1 && Number(p.water) >= 95 && !needsFlowerWater;
        const hasWaterCan = ctx.getItemQty("ITEM_WATERING_CAN") > 0;
        const wIconKey = hasWaterCan ? "watering_can" : "water_drop";
        const wIconSvg = ctx.getMicroIconSvg ? ctx.getMicroIconSvg(wIconKey) : "";
        const wAria = isSoaked ? "Bed is already soaked" : (hasWaterCan ? "Water bed with Salvaged Watering Can" : "Water bed");
        const wCost = ctx.calcCost(baseWaterCost, "heavy");
        const bedActions = `
          <div class="btn-row">
            <button class="act-btn compact bed-action-btn" data-action="apply-plot-action" data-plot-id="${esc(p.plot_id)}" data-kind="water" aria-label="${wAria}" title="${wAria}" ${isSoaked ? "disabled" : ""}>${isSoaked ? "Soaked" : `<span class="bed-water-icon" data-water-icon="${wIconKey}">${wIconSvg}</span> &middot; ${wCost}⚡`}</button>
            <button class="act-btn compact bed-action-btn" data-action="apply-plot-action" data-plot-id="${esc(p.plot_id)}" data-kind="mulch" aria-label="Add Leaf Mulch (+Mulch, +OM)" title="Add Leaf Mulch (+Mulch, +OM)">${fmt({ label: "+Mulch +OM", resIcon: "item_dry_leaves", resQty: 1, haveQty: leavesHave, energyCost: ctx.calcCost(2, "heavy") })}</button>
            <button class="act-btn compact bed-action-btn" data-action="apply-plot-action" data-plot-id="${esc(p.plot_id)}" data-kind="compost" aria-label="Add Compost (+N, +P, +K, +OM, -Clay)" title="Add Compost (+N, +P, +K, +OM, -Clay)">${fmt({ label: "+NPK +OM -Clay", resIcon: "compost", resQty: 1, haveQty: compostHave, energyCost: ctx.calcCost(2, "soil") })}</button>
            <button class="act-btn compact bed-action-btn" data-action="apply-plot-action" data-plot-id="${esc(p.plot_id)}" data-kind="biochar" aria-label="Add Charged Biochar (+N, +P, +K, +OM, -Clay, holds moisture)" title="Add Charged Biochar (+N, +P, +K, +OM, -Clay, holds moisture)">${fmt({ label: "+OM -Clay +Hold", resIcon: "biochar", resQty: 1, haveQty: biocharHave, energyCost: ctx.calcCost(2, "soil") })}</button>
            <button class="act-btn compact bed-action-btn" data-action="apply-plot-action" data-plot-id="${esc(p.plot_id)}" data-kind="wood_ash" aria-label="Add Wood Ash (+P, +K, -Clay)" title="Add Wood Ash (+P, +K, -Clay)">${fmt({ label: "+P +K -Clay", resIcon: "item_wood_ash", resQty: 1, haveQty: ashHave, energyCost: ctx.calcCost(1, "soil") })}</button>
          </div>
          ${bulkHtml}
          ${mulchHint}
        `;
        const pCount = primarySlots.filter((s) => s.crop_id !== "CROP_EMPTY" && !s.remnant_id).length;
        const cCount = companionSlots.filter((s) => s.crop_id !== "CROP_EMPTY" && !s.remnant_id).length;
        bodyHtml = soilSection + prepNote + bedActions + `
          <div class="slot-group-section primary-section">
            <div class="slot-group-header primary-hdr"><span>Primary Spots (Main Crops)</span><span class="slot-group-count">${pCount}/${primarySlots.length} planted</span></div>
            <div class="plant-grid">${primarySlots.map((s, idx) => renderSlotTile(p, s, idx + 1, g, prepBlocked, hasRemnants)).join("")}</div>
          </div>
          <div class="slot-group-section companion-section">
            <div class="slot-group-header companion-hdr"><span>Companion Spots (Helpers)</span><span class="slot-group-count">${cCount}/${companionSlots.length} planted</span></div>
            <div class="plant-grid">${companionSlots.map((s, idx) => renderSlotTile(p, s, idx + 1, g, prepBlocked, hasRemnants)).join("")}</div>
          </div>
        `;
      }

      const soilTestControl = p.tested_today === 1
        ? `<span class="badge green">Tested &#x2713;</span>`
        : `<button class="act-btn primary compact ${testPulse}" data-action="soil-test-plot" data-plot-id="${esc(p.plot_id)}">${fmt({ label: "Soil Test", energyCost: ctx.calcCost(1, "soil") })}</button>`;

      // data-action="noop" prevents clicks inside .plot-head-actions from bubbling to toggle-plot
      const headerRight = `
        <div class="plot-head-actions" data-action="noop">
          ${soilTestControl}
          ${isExpanded
            ? `<button class="icon-close-btn" data-action="toggle-plot" data-plot-id="${esc(p.plot_id)}" aria-label="Close Bed">&#x2715;</button>`
            : `<button class="act-btn secondary compact ${bedPulse}" data-action="toggle-plot" data-plot-id="${esc(p.plot_id)}">Open</button>`}
        </div>
      `;

      const bedSpriteKey = plotUpgrades.includes("cold_frame") ? "bed_cold_frame"
        : hasRemnants ? "bed_weedy"
        : (Number(p.mulch_depth_inches) || 0) >= 1 ? "bed_mulched" : "bed_fixed";
      html += `
        <div class="card plot-card ${prepBlocked ? "soil-prep-card" : ""}" data-plot-card-id="${esc(p.plot_id)}">
          <div class="card-head plot-head-toggle" data-action="toggle-plot" data-plot-id="${esc(p.plot_id)}">
            <div class="card-title-row u-min-w0"><span class="sprite-box sm">${ctx.getSpriteSvg(bedSpriteKey)}</span><div class="u-min-w0"><h3 class="card-title">${esc(p.name)}</h3><p class="card-sub">${collapsedSub}</p></div></div>
            ${headerRight}
          </div>
          ${guildBadges ? `<div class="u-chip-row u-mt-6">${guildBadges}</div>` : ""}
          ${!isExpanded ? `
            <div class="slot-summary-group">
              <div class="slot-summary-row"><span class="slot-summary-label">Primary</span><div class="slot-summary">${primarySlots.map((s) => renderSlotPill(p, s, prepBlocked, forkBranch, hasRemnants)).join("")}</div></div>
              <div class="slot-summary-row"><span class="slot-summary-label">Companion</span><div class="slot-summary">${companionSlots.map((s) => renderSlotPill(p, s, prepBlocked, forkBranch, hasRemnants)).join("")}</div></div>
            </div>
          ` : ""}
          ${bodyHtml}
        </div>
      `;
    }

    // US-3.23: Dedicated Perennial Berry Patch outside rotating annual beds
    const bp = ctx.getBerryPatchState ? ctx.getBerryPatchState() : null;
    if (bp) {
      const hasStart = ctx.getItemQty("ITEM_RASPBERRY_START") > 0;
      const bpBadge = !bp.crop_id ? "Open" : bp.ready_qty > 0 ? "Ripe!" : bp.stage === "ESTABLISHING" ? "Year 1 Roots" : esc(bp.stage);
      const bpSub = !bp.crop_id
        ? "Permanent perennial strip. Plant a bare raspberry cane start (0 fruit Year 1; summer harvests Year 2+)."
        : bp.ready_qty > 0 ? `${bp.ready_qty} Fresh Raspberries ready to harvest!`
        : bp.stage === "ESTABLISHING" ? `Planted Year ${bp.planted_year}. Establishing deep roots (0 fruit in Year 1; fruits Year 2+ Summer).`
        : "Established perennial cane resting until next Summer.";
      html += `
        <div class="card">
          <div class="card-head">
            <div class="card-title-row">
              <span class="sprite-box">${ctx.getSpriteSvg("station_berry_patch")}</span>
              <div><h3 class="card-title">Perennial Berry Patch</h3><p class="card-sub">${bpSub}</p></div>
            </div>
            <span class="badge ${bp.ready_qty > 0 ? "green" : "amber"}">${bpBadge}</span>
          </div>
          ${!bp.crop_id && hasStart ? `<div class="btn-row"><button class="act-btn primary compact" data-action="plant-berry-start">${fmt({ label: "Plant Raspberry Cane", energyCost: ctx.calcCost(2, "scout") })}</button></div>` : ""}
          ${bp.ready_qty > 0 ? `<div class="btn-row"><button class="act-btn primary compact" data-action="harvest-berry-patch">${fmt({ label: `Harvest Raspberries (+${bp.ready_qty})`, energyCost: ctx.calcCost(1, "scout") })}</button></div>` : ""}
        </div>
      `;
    }

    if (lockedPlots.length) {
      html += `
        <div class="card">
          <h3 class="card-title">Upcoming Spring Beds</h3>
          <p class="card-sub">${lockedPlots.map((lp) => `${esc(lp.name)} (Day ${lp.unlock_day})`).join(" &middot; ")}</p>
        </div>
      `;
    }
    return html;
  }

  function renderCrewTab() {
    const esc = ctx.esc;
    const xp = ctx.getIntFlag("crew_xp", 0);
    const lvl = ctx.getIntFlag("crew_xp_level", 1);
    const cats = ctx.qAll("SELECT * FROM cats ORDER BY rowid ASC");
    const skillMap = {};
    for (const r of ctx.qAll("SELECT * FROM crew_skills")) skillMap[r.skill_id] = r;
    const bucketMap = {};
    for (const b of ctx.qAll("SELECT * FROM skill_buckets")) bucketMap[b.bucket_id] = b;
    const skillHelp = ctx.getFlag("seen_unlock_skill_points", "0") === "1"
      ? `<button class="help-btn" data-action="open-unlock-modal" data-unlock-id="skill_points" aria-label="Skill Points Guide">?</button>`
      : "";
    const forkBranch = ctx.getSelectedBranch ? ctx.getSelectedBranch() : "";
    const forkMeta = (forkBranch && ctx.getBranchMeta) ? ctx.getBranchMeta(forkBranch) : null;

    let html = `
      <div class="card">
        <div class="card-head">
          <div><h3 class="card-title">Crew Level ${lvl}</h3><p class="card-sub">XP ${xp} &middot; Spend tree points to unlock +2 Max Energy per skill</p></div>
          ${skillHelp}
        </div>
      </div>
      <div class="card"><h3 class="card-title">Per-Cat Permaculture Skill Trees</h3>
    `;

    const bTh = (ctx.SPRING.xpConfig && ctx.SPRING.xpConfig.bucketLevelThresholds) || [0, 0, 45, 115, 215, 350, 520, 730, 980, 1280, 1650];
    for (const b of ctx.SPRING.skillBuckets) {
      const bState = bucketMap[b.bucket_id] || { xp: 0, level: 1, points_earned: 0, points_spent: 0 };
      const availPts = Math.max(0, (bState.points_earned || 0) - (bState.points_spent || 0));
      const nextLvlXp = bTh[bState.level + 1] || null;
      const ownerCatName = (ctx.getCatName && b.cat_id && ctx.getCatName(b.cat_id)) || b.cat_name;
      const skillRows = ctx.SPRING.skillCatalog.filter((s) => s.bucket_id === b.bucket_id).map((sk) => {
        const st = skillMap[sk.skill_id] || { status: "LOCKED", skill_xp: 0 };
        const tone = st.status === "READY_TO_UNLOCK" ? "amber"
          : (st.status === "UNLOCKED" || st.status === "LEARNING") ? "green"
          : st.status === "MASTERED" ? "blue" : "neutral";
        const bonusTxt = st.status === "MASTERED" ? `+${sk.l3_pct}%`
          : st.status === "LEARNING" ? `+${sk.l2_pct}%`
          : st.status === "UNLOCKED" ? `+${sk.l1_pct}%` : sk.gate_text;
        return `
          <div class="crew-skill-row">
            <div>
              <strong>${esc(sk.name)}</strong>
              <span class="badge ${tone}">${esc(st.status === "READY_TO_UNLOCK" ? "Ready!" : st.status)}</span>
              <span class="badge neutral">${esc(bonusTxt)}</span>
              <div class="card-sub">${esc(sk.desc)}</div>
            </div>
            ${st.status === "READY_TO_UNLOCK" ? `<button class="act-btn primary compact pulse-target" data-action="unlock-skill" data-skill-id="${esc(sk.skill_id)}">Unlock</button>` : ""}
          </div>
        `;
      }).join("");

      const forkRow = (b.bucket_id === "BUCKET_SYSTEMS" && forkMeta)
        ? `
          <div class="crew-skill-row">
            <div>
              <strong>${esc(forkMeta.shortLabel)}</strong>
              <span class="badge green">Team-Wide</span>
              <span class="badge blue">+2 Max Energy</span>
              <div class="card-sub">${esc(forkMeta.desc)}</div>
            </div>
          </div>
        `
        : "";

      html += `
        <div class="bucket-card">
          <div class="card-head">
            <div class="u-media-row-tight">
              <span class="sprite-box sm">${ctx.getSpriteSvg(b.icon)}</span>
              <div><strong>${esc(b.name)}</strong><div class="card-sub">${esc(ownerCatName)}'s Tree &middot; Lv ${bState.level} (${bState.xp}${nextLvlXp ? "/" + nextLvlXp : ""} XP)</div></div>
            </div>
            <span class="badge ${availPts > 0 ? "amber" : "neutral"}">${availPts} Pt${availPts === 1 ? "" : "s"}</span>
          </div>
          ${forkRow}
          ${skillRows}
        </div>
      `;
    }
    html += `</div><div class="card"><h3 class="card-title">The Four-Cat Crew</h3>`;

    const remedies = ctx.DEBUFF_REMEDIES;
    for (const c of cats) {
      const def = ctx.SPRING.cats.find((x) => x.cat_id === c.cat_id);
      const tummy = c.cat_id === "CAT_DORA" && ctx.getFlag("DORA_TUMMY_UPSET", "0") === "1";
      const cureHints = [];
      if (tummy) cureHints.push(`<div class="debuff-cure-hint">Upset Tummy cure: ${esc(remedies.tummy.shortHint)}</div>`);
      if (c.debuff) cureHints.push(`<div class="debuff-cure-hint">${esc(c.debuff)} cure: ${esc(remedies.giggles.shortHint)}</div>`);
      html += `
        <div class="crew-cat-row">
          <span class="sprite-box">${ctx.getSpriteSvg(c.sprite_key)}</span>
          <div class="u-flex-1">
            <strong>${esc(c.name)}</strong> (${c.age_years}y)
            <span class="badge ${c.unlocked ? "green" : "neutral"}">${c.unlocked ? `${c.stamina}/${c.max_stamina}⚡` : "Locked"}</span>
            ${c.debuff ? `<span class="badge amber">${esc(c.debuff)} (${c.debuff_turns})</span>` : ""}
            ${tummy ? `<span class="badge red">Tummy (+1⚡)</span>` : ""}
            ${cureHints.join("")}
            <div class="card-sub">${esc(c.role_title)} (-1⚡ ${esc(c.domain)})</div>
            ${def ? `<div class="card-sub">${esc(def.bio)}</div>` : ""}
          </div>
        </div>
      `;
    }
    return html + `</div>`;
  }

  window.PURR_UI_TABS_PLOTS = {
    init(c) { ctx = c; },
    renderPlotsTab,
    renderCrewTab
  };
})();
