// Purr-maculture v6.3.0-spring-mvp - Hope's Chooseable Skill Fork & Bulk Bed Actions (US-2.7)
// DOM-free / headless-safe: invokes modal opening via injected ctx.openModal; zero em/en dashes
(function () {
  "use strict";

  let ctx = null;

  const PRIMARY_BED_IDS = ["PLOT_COLD_FRAME", "PLOT_1", "PLOT_2", "PLOT_3", "PLOT_4"];
  const FORK_FLAG = "skill_fork_bed_actions";
  const FORK_SEEN_FLAG = "skill_fork_bed_actions_seen";
  const FORK_ENERGY_FLAG = "skill_fork_bed_actions_energy_granted";
  const HARVESTED_BEDS_FLAG = "harvested_plot_ids_json";

  const BRANCH_META = {
    QUICK_CLOSED: {
      id: "QUICK_CLOSED",
      shortLabel: "Quick Harvest",
      title: "Quick Harvest (Closed Bed)",
      desc: "Tap Ready or Chop pills right on closed beds for instant 1-tap Harvest or Chop & Drop (normal per-plant energy cost)."
    },
    BULK_OPEN: {
      id: "BULK_OPEN",
      shortLabel: "Bulk Bed Actions",
      desc: "Adds Harvest All (N) and Chop & Drop All (N) buttons inside open beds. Saves 1 energy when tending 4+ plants at once."
    }
  };

  function getHarvestedBedSet() {
    if (!ctx) return new Set();
    try {
      const raw = JSON.parse(ctx.getFlag(HARVESTED_BEDS_FLAG, "[]") || "[]");
      if (Array.isArray(raw)) return new Set(raw.filter((id) => PRIMARY_BED_IDS.includes(id)));
    } catch (_) {}
    return new Set();
  }

  function recordBedHarvest(plotId) {
    if (!ctx || !PRIMARY_BED_IDS.includes(plotId)) return false;
    const set = getHarvestedBedSet();
    if (set.has(plotId)) return false;
    set.add(plotId);
    ctx.setFlag(HARVESTED_BEDS_FLAG, JSON.stringify(Array.from(set).sort()));
    return true;
  }

  function getSelectedBranch() {
    if (!ctx) return "";
    const val = ctx.getFlag(FORK_FLAG, "");
    return (val === "QUICK_CLOSED" || val === "BULK_OPEN") ? val : "";
  }

  function getBranchMeta(branchId) {
    const id = branchId || getSelectedBranch();
    return BRANCH_META[id] || null;
  }

  function calcBulkEnergyCost(count, unitCost) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    const u = Math.max(1, Math.floor(Number(unitCost) || 1));
    if (n <= 0) return 0;
    return Math.max(1, n * u - (n > 3 ? 1 : 0));
  }

  function getSkillForkStatus() {
    const totalDay = ctx.getIntFlag("total_day", 1);
    const harvestedSet = getHarvestedBedSet();
    const beds = ctx.qAll("SELECT plot_id, unlocked FROM plots WHERE plot_id IN ('PLOT_COLD_FRAME','PLOT_1','PLOT_2','PLOT_3','PLOT_4')");
    const bedMap = {};
    for (const b of beds) bedMap[b.plot_id] = b;

    const missingUnlocked = [];
    const missingPlanted = [];
    const missingHarvested = [];

    for (const pid of PRIMARY_BED_IDS) {
      const b = bedMap[pid];
      if (!b || b.unlocked !== 1) {
        missingUnlocked.push(pid);
        missingPlanted.push(pid);
        missingHarvested.push(pid);
        continue;
      }
      const plantedRow = ctx.qOne(
        "SELECT COUNT(*) AS c FROM plot_plants WHERE plot_id = ? AND crop_id NOT IN ('CROP_EMPTY','CROP_WEEDY')",
        [pid]
      );
      const isPlantedNow = !!(plantedRow && plantedRow.c > 0);
      if (!isPlantedNow && !harvestedSet.has(pid)) missingPlanted.push(pid);
      if (!harvestedSet.has(pid)) missingHarvested.push(pid);
    }

    const prereqsMet = missingUnlocked.length === 0 && missingPlanted.length === 0 && missingHarvested.length === 0;
    const windowOpen = totalDay >= 10;
    const chosen = getSelectedBranch();
    const eligible = windowOpen && prereqsMet && !chosen;
    return {
      totalDay,
      windowOpen,
      prereqsMet,
      eligible,
      chosen,
      missingUnlocked,
      missingPlanted,
      missingHarvested,
      harvestedCount: harvestedSet.size
    };
  }

  function chooseBranch(branchId) {
    if (branchId !== "QUICK_CLOSED" && branchId !== "BULK_OPEN") return { ok: false, reason: "Invalid branch." };
    const hopeName = ctx.getCatName ? ctx.getCatName("CAT_HOPE") : "Hope";
    const meta = BRANCH_META[branchId];
    let grantedEnergy = false;

    ctx.withTx(() => {
      ctx.setFlag(FORK_FLAG, branchId);
      ctx.setFlag(FORK_SEEN_FLAG, "1");
      if (ctx.getFlag(FORK_ENERGY_FLAG, "0") !== "1") {
        const hope = ctx.qOne("SELECT cat_id, max_stamina, stamina FROM cats WHERE cat_id = 'CAT_HOPE'");
        if (hope) {
          const nextMax = ctx.clamp((hope.max_stamina || 6) + 2, 6, ctx.MAX_CAT_STAMINA_CAP);
          const nextStam = Math.min(nextMax, (hope.stamina || 0) + 2);
          ctx.execSql("UPDATE cats SET max_stamina = ?, stamina = ? WHERE cat_id = 'CAT_HOPE'", [nextMax, nextStam]);
          grantedEnergy = true;
        }
        ctx.setFlag(FORK_ENERGY_FLAG, "1");
      }
      ctx.addLog("Skill", `${hopeName}'s Bed Upgrade: ${meta.shortLabel}`, `${meta.desc} Team-wide ability unlocked.`);
    });

    if (ctx.triggerHaptic) ctx.triggerHaptic([16, 28, 22]);
    if (ctx.showToast) {
      ctx.showToast(grantedEnergy
        ? `Unlocked ${meta.shortLabel}! ${hopeName} +2 Max Energy.`
        : `Switched team upgrade to ${meta.shortLabel}!`);
    }
    if (ctx.closeModal) ctx.closeModal();
    if (ctx.renderAll) ctx.renderAll();
    if (ctx.saveDb) ctx.saveDb();
    return { ok: true, branchId, grantedEnergy };
  }

  function openSkillForkModal(isQa = false) {
    if (!ctx || typeof ctx.openModal !== "function") return false;
    const esc = ctx.esc;
    const hopeName = ctx.getCatName ? ctx.getCatName("CAT_HOPE") : "Hope";
    const chosen = getSelectedBranch();
    const energyAlreadyGranted = ctx.getFlag(FORK_ENERGY_FLAG, "0") === "1";

    if (!isQa) {
      ctx.setFlag(FORK_SEEN_FLAG, "1");
      if (ctx.saveDb) ctx.saveDb();
    }

    const energyNote = energyAlreadyGranted
      ? `${hopeName}'s +2 Max Energy milestone is already applied.`
      : `Choosing either option unlocks it for the whole crew and grants ${hopeName} +2 Max Energy!`;

    ctx.openModal(`${hopeName}'s Bed Actions Upgrade`, `
      ${ctx.renderSpriteHeader ? ctx.renderSpriteHeader("cat_hope", "amber", "Team-Wide Skill Choice", "Choose how your crew tends beds", "u-mb-8") : ""}
      <p class="u-note">${esc(energyNote)}</p>
      <div class="u-stack">
        <button class="decision-choice-btn ${chosen === "QUICK_CLOSED" ? "active" : ""}" data-action="choose-skill-fork" data-branch="QUICK_CLOSED">
          <span class="decision-choice-title">Option A: Quick Harvest (Closed Bed)</span>
          <span class="decision-choice-sub">Tap Ready or Chop pills right on closed beds for instant 1-tap Harvest or Chop &amp; Drop (normal per-plant energy cost).</span>
        </button>
        <button class="decision-choice-btn ${chosen === "BULK_OPEN" ? "active" : ""}" data-action="choose-skill-fork" data-branch="BULK_OPEN">
          <span class="decision-choice-title">Option B: Bulk Bed Actions (Open Bed)</span>
          <span class="decision-choice-sub">Adds Harvest All (N) and Chop &amp; Drop All (N) buttons inside open beds. Saves 1 energy when tending 4 or more plants at once.</span>
        </button>
      </div>
      <div class="tip-banner u-block u-mt-8">
        <strong>No stress:</strong> The option you do not pick today can unlock later in Season 2.
      </div>
    `, isQa || !!chosen);
    return true;
  }

  function maybeOpenSkillFork() {
    if (!ctx || (ctx.isModalOpen && ctx.isModalOpen())) return false;
    const st = getSkillForkStatus();
    if (!st.eligible) return false;
    if (ctx.getFlag(FORK_SEEN_FLAG, "0") === "1" && !st.chosen) {
      return openSkillForkModal(false);
    }
    return openSkillForkModal(false);
  }

  function getBulkEligibleSlots(plotId) {
    if (!ctx) return { readySlots: [], chopSlots: [] };
    const plot = ctx.qOne("SELECT * FROM plots WHERE plot_id = ?", [plotId]);
    if (!plot) return { readySlots: [], chopSlots: [] };
    const slots = ctx.qAll("SELECT * FROM plot_plants WHERE plot_id = ? ORDER BY slot_index ASC", [plotId]);
    const readySlots = [];
    const chopSlots = [];
    for (const s of slots) {
      if (s.remnant_id || s.crop_id === "CROP_EMPTY" || s.crop_id === "CROP_WEEDY") continue;
      const c = ctx.H.getPlantById(s.crop_id);
      if (!c) continue;
      if (ctx.H.isSlotExhausted(c, s)) {
        chopSlots.push(s);
      } else {
        const prev = ctx.H.getHarvestPreview(c, s, ctx.getEffectiveSpotSoil(plot, s));
        if (prev && prev.canHarvest) readySlots.push(s);
      }
    }
    return { readySlots, chopSlots };
  }

  function runBulkAction(plotId, kind) {
    if (!ctx || getSelectedBranch() !== "BULK_OPEN") return { ok: false, reason: "Bulk actions locked." };
    const { readySlots, chopSlots } = getBulkEligibleSlots(plotId);
    const targets = kind === "harvest" ? readySlots : chopSlots;
    if (targets.length < 2) {
      if (ctx.showToast) ctx.showToast(`Need at least 2 plants to ${kind === "harvest" ? "Harvest All" : "Chop & Drop All"}.`, "warn");
      return { ok: false, reason: "Not enough targets." };
    }
    const domain = kind === "harvest" ? "scout" : "heavy";
    const unitCost = ctx.calcCost(1, domain);
    const bulkCost = calcBulkEnergyCost(targets.length, unitCost);
    const cat = ctx.getActiveCat();
    const actionLabel = kind === "harvest" ? `Harvest All (${targets.length})` : `Chop & Drop All (${targets.length})`;

    // Guardrail 2: Pre-check stamina BEFORE entering withTx so zero partial writes ever occur
    if (!cat || cat.stamina < bulkCost) {
      if (ctx.triggerHaptic) ctx.triggerHaptic([12, 20, 12]);
      if (ctx.openOutOfEnergyModal) {
        ctx.openOutOfEnergyModal({
          actionLabel,
          baseCost: bulkCost,
          domain: "",
          preferredCatId: kind === "harvest" ? "CAT_DORA" : "CAT_TREEGLE"
        });
      }
      return { ok: false, reason: "Insufficient energy.", needed: bulkCost };
    }

    // Spend exact bulkCost once, then process each eligible plant atomically inside one withTx()
    let processed = 0;
    let earnedPt = null;
    ctx.withTx(() => {
      ctx.execSql("UPDATE cats SET stamina = MAX(0, stamina - ?) WHERE cat_id = ?", [bulkCost, cat.cat_id]);
      if (cat.debuff_turns > 0) {
        const nextTurns = Math.max(0, cat.debuff_turns - 1);
        ctx.execSql(
          "UPDATE cats SET debuff_turns = ?, debuff = CASE WHEN ? = 0 THEN '' ELSE debuff END WHERE cat_id = ?",
          [nextTurns, nextTurns, cat.cat_id]
        );
      }
      if (ctx.bumpActionSeq) ctx.bumpActionSeq(false);

      for (const s of targets) {
        const res = kind === "harvest"
          ? ctx.harvestSlot(s.slot_id, { skipStamina: true, skipTx: true, skipRender: true, skipSave: true, skipFollowup: true })
          : ctx.chopDropSlot(s.slot_id, { skipStamina: true, skipTx: true, skipRender: true, skipSave: true, skipFollowup: true });
        if (res) {
          processed++;
          if (typeof res === "object" && res.earnedPt) earnedPt = res.earnedPt;
        }
      }
    });

    if (ctx.triggerHaptic) ctx.triggerHaptic([14, 24, 18]);
    if (ctx.showToast) {
      const verb = kind === "harvest" ? "Harvested" : "Chop & Dropped";
      ctx.showToast(`${verb} ${processed} plants (-${bulkCost}⚡)`);
    }
    if (ctx.renderAll) ctx.renderAll();
    if (ctx.saveDb) ctx.saveDb();
    if (earnedPt && ctx.maybeOpenUnlockModal) ctx.maybeOpenUnlockModal("skill_points");
    return { ok: true, count: processed, cost: bulkCost };
  }

  function bulkHarvestBed(plotId) { return runBulkAction(plotId, "harvest"); }
  function bulkChopDropBed(plotId) { return runBulkAction(plotId, "chop"); }

  window.PURR_SKILL_FORK = {
    init(c) { ctx = c; },
    PRIMARY_BED_IDS,
    FORK_FLAG,
    HARVESTED_BEDS_FLAG,
    getHarvestedBedSet,
    recordBedHarvest,
    getSelectedBranch,
    getBranchMeta,
    calcBulkEnergyCost,
    getSkillForkStatus,
    chooseBranch,
    openSkillForkModal,
    maybeOpenSkillFork,
    getBulkEligibleSlots,
    bulkHarvestBed,
    bulkChopDropBed
  };
})();
