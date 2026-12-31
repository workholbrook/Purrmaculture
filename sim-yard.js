// Purr-maculture v6.2.0-c2a-spring-mvp - Yard & Station Simulation Actions (ZERO DOM calls)
// Zero em dashes, zero en dashes, zero inline onclicks
(function () {
  "use strict";

  let ctx = null;

  function checkBirdFeeder() {
    if (ctx.getFlag("feeder_checked_today", "0") === "1") return false;
    if (!ctx.spendStamina(1, "plan", false, "Checking Bird Feeder")) return false;
    const day = ctx.getIntFlag("day", 1);
    const season = ctx.getFlag("season", "Spring");
    const seasonPool = ctx.SPRING.weatherPool.filter((w) => !w.seasons || w.seasons.includes(season));
    const filtered = seasonPool.filter((w) => (season === "Spring" && day <= 5) ? w.earlySpringPreferred : true);
    const pool = filtered.length ? filtered : (seasonPool.length ? seasonPool : ctx.SPRING.weatherPool);
    const pick = pool[(day + ctx.getIntFlag("total_day", 1)) % pool.length] || pool[0];

    ctx.withTx(() => {
      ctx.setFlag("feeder_checked_today", "1");
      ctx.setFlag("weather_id", pick.id);
      ctx.setFlag("weather_key", pick.weather_key);
      ctx.setFlag("weather_bird", pick.bird_sprite || pick.bird || "");
      ctx.setFlag("weather_headline", pick.headline);
      ctx.setFlag("weather_sun", pick.sun);
      ctx.setFlag("weather_rain", pick.rain);
      if (pick.rain > 0) {
        ctx.execSql("UPDATE plots SET water = MIN(100, ROUND(water + ?)) WHERE unlocked = 1", [pick.rain]);
      }
      ctx.awardXp("feeder", "SKILL_YARD_PATTERNS");
      ctx.addLog("Weather", `${pick.bird}: ${pick.headline}`, pick.detail);
      ctx.triggerDiscoveryRoll("BIRD_FEEDER");
    });
    ctx.triggerHaptic(14);
    ctx.applyWeatherAtmosphere();
    ctx.showToast(`${pick.bird}: ${pick.short_label}`);
    ctx.renderAll();
    ctx.saveDb();
    return true;
  }

  function checkBirdFeederFromMorning() {
    if (checkBirdFeeder()) {
      ctx.openMorningBriefingModal([]);
    }
  }

  function clearGardenFog() {
    if (ctx.getFlag("GARDEN_CLEARED", "0") === "1") return false;
    if (!ctx.spendStamina(2, "plan", false, "Clearing Yard Edge")) return false;
    ctx.withTx(() => {
      ctx.setFlag("GARDEN_CLEARED", "1");
      ctx.execSql("UPDATE cats SET unlocked = 1 WHERE cat_id = 'CAT_DORA'");
      ctx.execSql("UPDATE cats SET debuff = 'Catmint Giggles', debuff_turns = 3 WHERE cat_id = 'CAT_HOPE'");
      ctx.addItemQty("ITEM_COLD_FRAME_PARTS", 1);
      ctx.addItemQty("ITEM_LEAVES", 3);
      ctx.setActiveCatId("CAT_DORA");
      ctx.awardXp("story_gate", "SKILL_YARD_PATTERNS");
      ctx.addLog("Story", ctx.SPRING.catmintBreezeEvent.title, ctx.SPRING.catmintBreezeEvent.body);
    });
    ctx.triggerHaptic(18);
    ctx.showToast("Dora joined! +Cold Frame parts, +3 Leaves.");
    ctx.renderAll();
    ctx.saveDb();
    return true;
  }

  function scoutForTreegle() {
    const tr = ctx.qOne("SELECT unlocked FROM cats WHERE cat_id = 'CAT_TREEGLE'");
    if (tr && tr.unlocked === 1) return false;
    if (!ctx.spendStamina(2, "scout", false, "Calling Treegle")) return false;
    ctx.withTx(() => {
      ctx.execSql("UPDATE cats SET unlocked = 1 WHERE cat_id = 'CAT_TREEGLE'");
      ctx.addItemQty("ITEM_LEAVES", 3);
      ctx.addItemQty("ITEM_COMPOST_GREENS", 2);
      ctx.setActiveCatId("CAT_TREEGLE");
      ctx.awardXp("story_gate", "SKILL_ROOT_HANDLING");
      ctx.addLog("Crew", "Treegle Joined!", "Dora called Treegle outside to rebuild the Compost Bin and Cold Frame.");
    });
    ctx.triggerHaptic(18);
    ctx.showToast("Treegle joined! +3 Leaves, +2 Greens.");
    ctx.renderAll();
    ctx.saveDb();
    return true;
  }

  function rebuildCompostBin() {
    if (ctx.getFlag("COMPOST_FIXED", "0") === "1") return false;
    if (!ctx.spendStamina(2, "heavy", false, "Rebuilding Compost Bin")) return false;
    ctx.withTx(() => {
      ctx.setFlag("COMPOST_FIXED", "1");
      ctx.awardXp("compost_set", "SKILL_TAPROOT_SPADE");
      ctx.addLog("Compost", "Rebuilt Cedar Compost Bin", "Layer 1 Dry Leaves + 1 Fresh Greens, sleep overnight, then tap Gather Compost.");
    });
    ctx.triggerHaptic(16);
    ctx.showToast("Compost Bin rebuilt!");
    ctx.renderAll();
    ctx.saveDb();
    ctx.openFieldGuide("compost", true, false);
    return true;
  }

  function rebuildColdFrame() {
    if (ctx.getFlag("COLD_FRAME_BUILT", "0") === "1") return false;
    const tr = ctx.qOne("SELECT unlocked FROM cats WHERE cat_id = 'CAT_TREEGLE'");
    const active = ctx.getActiveCat();
    if (!tr || tr.unlocked !== 1) {
      if (ctx.openColdFrameHelpModal) ctx.openColdFrameHelpModal(false);
      else ctx.showToast("Dora says: I should ask Treegle for help rebuilding Bed 1!", "warn", 4500);
      return false;
    }
    if (active && active.cat_id === "CAT_DORA") {
      if (ctx.openColdFrameHelpModal) ctx.openColdFrameHelpModal(true);
      else ctx.showToast("Dora says: I should ask Treegle for help! Switch to Treegle to rebuild Bed 1.", "warn", 4500);
      return false;
    }
    if (ctx.getItemQty("ITEM_COLD_FRAME_PARTS") < 1) {
      ctx.showToast("Clear the yard edge first for Bed 1 cedar boards.", "warn");
      return false;
    }
    if (!ctx.spendStamina(2, "heavy", false, "Rebuilding Bed 1")) return false;
    ctx.withTx(() => {
      ctx.addItemQty("ITEM_COLD_FRAME_PARTS", -1);
      ctx.setFlag("COLD_FRAME_BUILT", "1");
      ctx.execSql("UPDATE plots SET unlocked = 1, is_cold_frame = 0, protects_frost = 0, prep_ready_day = 0, upgrades_json = '[]' WHERE plot_id = 'PLOT_COLD_FRAME'");
      ctx.awardXp("story_gate", "SKILL_MULCH_RETENTION");
      ctx.addLog("Garden", "Bed 1 Rebuilt!", "Bed 1 cedar frame is standing. Doc notes the Frost Watch chill and suggests scouting Yard Forage for salvaged glass.");
    });
    ctx.triggerHaptic(18);
    ctx.showToast("Bed 1 rebuilt! Scout Yard Forage for salvaged glass.");
    ctx.renderAll();
    ctx.saveDb();
    ctx.openFieldGuide("cold_frame", true, false);
    return true;
  }

  function layerCompost() {
    if (ctx.openCompostModal) return ctx.openCompostModal();
    const greenId = ctx.findAvailableGreen();
    if (ctx.getItemQty("ITEM_LEAVES") < 1 || !greenId) {
      ctx.showToast("Need 1 Dry Leaves + 1 Fresh Greens.", "warn");
      return false;
    }
    return layerCompostCustom([greenId], ["ITEM_LEAVES"]);
  }

  function layerCompostCustom(greenIds, brownIds, opts = {}) {
    if (ctx.getFlag("compost_ready", "0") === "1") {
      ctx.showToast("Gather your cured Compost first!", "warn");
      return false;
    }
    if (ctx.getFlag("compost_curing", "0") === "1") {
      ctx.showToast("Compost already curing overnight.", "warn");
      return false;
    }
    const gList = Array.isArray(greenIds) ? greenIds.filter(Boolean).slice(0, 3) : [];
    const bList = Array.isArray(brownIds) ? brownIds.filter(Boolean).slice(0, 3) : [];
    if (gList.length + bList.length < 1) {
      ctx.showToast("Pick at least 1 Green or Brown to layer.", "warn");
      return false;
    }
    const needCounts = {};
    for (const id of gList.concat(bList)) needCounts[id] = (needCounts[id] || 0) + 1;
    for (const [id, qty] of Object.entries(needCounts)) {
      if (ctx.getItemQty(id) < qty) {
        ctx.showToast(`Not enough ${ctx.formatItemName(id)}.`, "warn");
        return false;
      }
    }
    if (!ctx.spendStamina(2, "heavy", false, "Layering Compost")) return false;
    const Q = ctx.QUALITY;
    const batch = Q ? Q.computeCompostBatch(gList.length, bList.length) : { tier: 2, yieldQty: 2, cureDays: 2, tierLabel: "Good" };
    const cureDays = Math.max(1, Number(batch.cureDays) || 1);
    const readyMsg = cureDays <= 1 ? "Ready tomorrow." : `Ready in ${cureDays} days.`;
    let docJustJoined = false;
    ctx.withTx(() => {
      for (const [id, qty] of Object.entries(needCounts)) ctx.addItemQty(id, -qty);
      ctx.setFlag("compost_curing", "1");
      ctx.setFlag("compost_days_left", String(cureDays));
      ctx.setFlag("compost_batch_tier", String(batch.tier));
      ctx.setFlag("compost_batch_yield", String(batch.yieldQty));
      ctx.bumpDailyStat("compost", 1);
      const doc = ctx.qOne("SELECT unlocked FROM cats WHERE cat_id = 'CAT_DOC'");
      if (doc && doc.unlocked === 0) {
        ctx.execSql("UPDATE cats SET unlocked = 1 WHERE cat_id = 'CAT_DOC'");
        ctx.setActiveCatId("CAT_DOC");
        docJustJoined = true;
        ctx.addLog("Crew", "Doc Joined!", "Warm compost scent draws Doc outside for Paw Soil Tests and herbal teas.");
        ctx.showToast(`Compost curing (${batch.tierLabel} +${batch.yieldQty})! ${readyMsg} Doc joined.`);
      } else {
        ctx.showToast(`Compost layered (${batch.tierLabel} +${batch.yieldQty})! ${readyMsg}`);
      }
      ctx.awardXp("compost_set", "SKILL_TAPROOT_SPADE");
    });
    if (opts && typeof opts.onCommitted === "function") opts.onCommitted();
    ctx.triggerHaptic(16);
    ctx.renderAll();
    ctx.saveDb();
    if (docJustJoined) ctx.maybeOpenUnlockModal("soil_test_npk");
    return true;
  }

  function gatherCompost(fromMorning = false) {
    if (ctx.getFlag("compost_ready", "0") !== "1") return false;
    if (!ctx.spendStamina(1, "heavy", false, "Gathering Compost")) return false;
    const hadInvasive = ctx.getFlag("compost_has_invasive", "0") === "1";
    const batchTier = Math.max(1, Math.min(3, ctx.getIntFlag("compost_batch_tier", 2) || 2));
    const queuedYield = Math.max(1, ctx.getIntFlag("compost_batch_yield", 2) || 2);
    const Q = ctx.QUALITY;
    const tierMeta = Q ? Q.getTierMeta(batchTier) : { label: "Good" };
    const finalQty = hadInvasive ? 1 : queuedYield;
    const finalTier = hadInvasive ? Math.min(batchTier, 1) : batchTier;
    const finalMeta = Q ? Q.getTierMeta(finalTier) : tierMeta;

    ctx.withTx(() => {
      ctx.setFlag("compost_ready", "0");
      ctx.setFlag("compost_days_left", "0");
      ctx.setFlag("compost_has_invasive", "0");
      ctx.setFlag("compost_batch_tier", "2");
      ctx.setFlag("compost_batch_yield", "2");
      if (Q && Q.addQualityItem) {
        Q.addQualityItem("ITEM_COMPOST", finalQty, finalTier);
      } else {
        ctx.addItemQty("ITEM_COMPOST", finalQty);
      }
      if (hadInvasive) {
        ctx.addLog("Compost Lesson", "Invasive Runners Sprouted!", "Live invasive weeds survived the cool cedar compost pile, cutting this batch to +1 Low Compost. Pull and discard invasives next time!");
      } else {
        ctx.addLog("Compost", `Gathered ${finalMeta.label} Compost`, `Collected +${finalQty} ${finalMeta.label} Compost from the cedar bin.`);
      }
      ctx.awardXp("compost_gather", "SKILL_TAPROOT_SPADE");
    });

    ctx.triggerHaptic(16);
    ctx.renderAll();
    ctx.saveDb();
    if (hadInvasive) {
      ctx.openModal("Watch Out: Invasive Runners Sprouted!", `
        <div class="warn-banner">
          <strong>Cool Compost Lesson:</strong> Live invasive roots or runners tossed into the cedar bin survived overnight and sprouted tangles!
        </div>
        <p class="u-note">
          You salvaged <strong>+1 Low Compost</strong> instead of +${queuedYield}. In the real world, backyard compost bins rarely get hot enough to kill creeping weeds like Creeping Charlie or Thistle. Always <strong>Pull &amp; Discard</strong> live invasives instead!
        </p>
        <button class="act-btn primary u-full" data-action="close-modal">Good Catch</button>
      `);
    } else {
      ctx.showToast(`Gathered +${finalQty} ${finalMeta.label} Compost!`);
      if (fromMorning && ctx.openMorningBriefingModal) {
        ctx.openMorningBriefingModal([], { compostGathered: `+${finalQty} ${finalMeta.label}` });
      }
    }
    return true;
  }

  function clearFirePit() {
    if (ctx.getIntFlag("total_day", 1) < 3) {
      ctx.showToast("Fire Pit opens on Day 3.", "warn");
      return false;
    }
    if (!ctx.spendStamina(2, "heavy", false, "Clearing Fire Pit")) return false;
    ctx.withTx(() => {
      ctx.setFlag("FIRE_PIT_CLEARED", "1");
      ctx.addItemQty("ITEM_HARDWOOD_TWIGS", 2);
      ctx.awardXp("biochar_step", "SKILL_MULCH_RETENTION");
      ctx.addLog("Fire Pit", "Fire Pit Cleared", "Ready for 3-step Biochar burns. Wait 1 action between steps; coals burn out at action 5.");
    });
    ctx.triggerHaptic(16);
    ctx.showToast("Fire Pit cleared (+2 Twigs)!");
    ctx.renderAll();
    ctx.saveDb();
    ctx.openFieldGuide("biochar", true, false);
    return true;
  }

  function stepBiochar() {
    if (ctx.getFlag("biochar_done_today", "0") === "1") {
      ctx.showToast("Biochar done for today.", "warn");
      return false;
    }
    const stage = ctx.getIntFlag("biochar_stage", 0);
    const acts = ctx.getIntFlag("biochar_stage_actions", 0);

    if (stage === 0) {
      if (ctx.getItemQty("ITEM_LEAVES") < 2) { ctx.showToast("Need 2 Dry Leaves to light Fire Pit.", "warn"); return false; }
      if (!ctx.spendStamina(2, "heavy", true, "Lighting Biochar")) return false;
      ctx.withTx(() => {
        ctx.addItemQty("ITEM_LEAVES", -2);
        ctx.setFlag("biochar_stage", "1");
        ctx.setFlag("biochar_stage_actions", "0");
        ctx.awardXp("biochar_step", "SKILL_MULCH_RETENTION");
        ctx.addLog("Fire Pit", "Biochar Lit (1/3)", "Do 1 to 4 actions, then Tend Airflow.");
      });
      ctx.triggerHaptic(16);
      ctx.showToast("Biochar Lit (1/3). Do 1-4 actions, then Tend.");
    } else if (stage === 1) {
      if (acts < 1) { ctx.showToast("Do 1 other action before Tending.", "warn"); return false; }
      if (!ctx.spendStamina(1, "heavy", true, "Tending Biochar")) return false;
      ctx.withTx(() => {
        ctx.setFlag("biochar_stage", "2");
        ctx.setFlag("biochar_stage_actions", "0");
        ctx.awardXp("biochar_step", "SKILL_MULCH_RETENTION");
      });
      ctx.triggerHaptic(14);
      ctx.showToast("Tended (2/3). Do 1-4 actions, then Quench.");
    } else if (stage === 2) {
      if (acts < 1) { ctx.showToast("Do 1 other action before Quenching.", "warn"); return false; }
      if (!ctx.spendStamina(2, "soil", true, "Quenching Biochar")) return false;
      ctx.withTx(() => {
        ctx.setFlag("biochar_stage", "0");
        ctx.setFlag("biochar_stage_actions", "0");
        ctx.setFlag("biochar_done_today", "1");
        ctx.addItemQty("ITEM_BIOCHAR", 2);
        ctx.addItemQty("ITEM_WOOD_ASH", 1);
        ctx.bumpDailyStat("biochar", 1);
        ctx.awardXp("biochar_quench", "SKILL_MULCH_RETENTION");
        ctx.addLog("Fire Pit", "Biochar Collected", "+2 Charged Biochar and +1 Clean Wood Ash.");
      });
      ctx.triggerHaptic([14, 24, 18]);
      ctx.showToast("Quenched! +2 Biochar, +1 Wood Ash.");
    }
    ctx.renderAll();
    ctx.saveDb();
    return true;
  }

  function exploreYard() {
    const used = ctx.getIntFlag("daily_forage_scouts", 0);
    if (used >= ctx.DAILY_FORAGE_CAP) {
      ctx.showToast(`Yard fully scouted today (${ctx.DAILY_FORAGE_CAP}/${ctx.DAILY_FORAGE_CAP}). Check back tomorrow!`, "warn");
      return false;
    }
    if (!ctx.spendStamina(2, "scout", false, "Foraging Yard")) return false;
    const season = ctx.getFlag("season", "Spring");
    const totalDay = ctx.getIntFlag("total_day", 1);
    const pool = ctx.PLANT_PACK.yardForagePool.filter((f) => f.seasons.includes(season) && totalDay >= f.min_total_day);
    // US-3.22 + US-3.25: Balanced Dry Leaves & Fresh Greens drops (no Greens wall after Day 2)
    const lowLeaves = ctx.getItemQty("ITEM_LEAVES") < 4;
    const lowGreens = ctx.getItemQty("ITEM_COMPOST_GREENS") < 3;
    let pick = null;
    if (Math.random() < (lowLeaves ? 0.55 : 0.30)) {
      pick = pool.find((f) => f.item_id === "ITEM_LEAVES") || null;
    }
    if (!pick) pick = pool[Math.floor(Math.random() * pool.length)] || ctx.PLANT_PACK.yardForagePool[0];
    const bonusLeaves = pick.item_id === "ITEM_LEAVES" ? 1 : (Math.random() < 0.5 ? 1 : 0);
    const bonusGreens = (lowGreens || Math.random() < 0.5) ? (lowGreens ? 2 : 1) : 0;
    const usedAfter = used + 1;
    let earnedPt = null;
    let foundPane1 = false;
    let foundPane2 = false;
    const bed1Rebuilt = ctx.getFlag("COLD_FRAME_BUILT", "0") === "1";
    const pane1Done = ctx.getFlag("window_pane_1_found", "0") === "1";
    const pane2Done = ctx.getFlag("window_pane_2_found", "0") === "1";
    ctx.withTx(() => {
      ctx.setFlag("daily_forage_scouts", usedAfter);
      ctx.addItemQty(pick.item_id, pick.qty);
      if (bonusLeaves > 0) ctx.addItemQty("ITEM_LEAVES", bonusLeaves);
      if (bonusGreens > 0) ctx.addItemQty("ITEM_COMPOST_GREENS", bonusGreens);
      if (pick.crop_id) {
        ctx.execSql("INSERT OR IGNORE INTO discovered_plants (crop_id, unlocked_day, source) VALUES (?, ?, 'YARD_FORAGE')",
          [pick.crop_id, totalDay]);
      }
      // Guardrail 2: 1st Salvaged Window Pane guaranteed on Day 1 once Bed 1 rebuilt (carries over if Day 1 forage exhausted early)
      if (!pane1Done && bed1Rebuilt) {
        const carryOver = totalDay >= 2;
        const guaranteeNow = carryOver || usedAfter >= 2 || usedAfter >= ctx.DAILY_FORAGE_CAP;
        if (guaranteeNow || Math.random() < 0.7) {
          ctx.setFlag("window_pane_1_found", "1");
          ctx.setFlag("last_major_story_day", String(totalDay));
          foundPane1 = true;
        }
      } else if (pane1Done && !pane2Done && totalDay >= 2 && totalDay <= 4) {
        // 2nd Salvaged Window Pane strictly Days 2-4, guaranteed on Day 4 Yard Forage at latest (short modal, no repeated tutorial)
        if (totalDay === 4 || Math.random() < 0.45) {
          ctx.addItemQty("ITEM_WINDOW_PANE", 1);
          ctx.setFlag("window_pane_2_found", "1");
          ctx.addLog("Forage", "Found Second Salvaged Window Pane!", "Check Stash to upgrade another unlocked bed with Frost Protection.");
          foundPane2 = true;
        }
      }
      earnedPt = ctx.awardXp("forage", "SKILL_ROOT_HANDLING");
      ctx.addLog("Forage", `Found ${pick.title} (+${pick.qty})`, pick.edu);
      ctx.triggerDiscoveryRoll("YARD_FORAGE");
    });
    ctx.triggerHaptic(14);
    const bNote = ((bonusLeaves > 0 && pick.item_id !== "ITEM_LEAVES") ? ` +${bonusLeaves} Leaves` : "") +
      ((bonusGreens > 0 && pick.item_id !== "ITEM_COMPOST_GREENS") ? ` +${bonusGreens} Greens` : "");
    ctx.showToast(`Foraged +${pick.qty + (pick.item_id === "ITEM_LEAVES" ? bonusLeaves : 0)} ${pick.title}${bNote} (${usedAfter}/${ctx.DAILY_FORAGE_CAP})`);
    ctx.renderAll();
    ctx.saveDb();
    if (foundPane1 && ctx.openStoryEvent) {
      ctx.openStoryEvent("SB_04");
      return true;
    }
    if (foundPane2) {
      if (ctx.openSecondWindowPaneModal) ctx.openSecondWindowPaneModal();
      return true;
    }
    if (ctx.maybeTriggerYardForageStory && ctx.maybeTriggerYardForageStory()) return true;
    if (earnedPt) ctx.maybeOpenUnlockModal("skill_points");
    else ctx.maybeOpenUnlockModal("fence_swap");
    return true;
  }

  function getTodayCritter() {
    const list = ctx.SPRING.critterVisitors;
    return list[(ctx.getIntFlag("total_day", 1) - 1) % list.length] || list[0];
  }

  function neighborSwap(preferredMode = "auto") {
    if (ctx.getFlag("neighbor_swap_done_today", "0") === "1") { ctx.showToast("Already swapped today.", "warn"); return false; }
    const pay = ctx.findSwapPayment ? ctx.findSwapPayment(preferredMode) : null;
    if (!pay) {
      ctx.showToast("Need 2 Dry Leaves, 2 Wild Herbs, 2 Greens, or 1 Wood Ash to swap.", "warn");
      return false;
    }
    if (!ctx.spendStamina(2, "scout", false, "Fence Swap")) return false;
    const critter = getTodayCritter();
    let earnedPt = null;
    ctx.withTx(() => {
      ctx.addItemQty(pay.itemId, -pay.qty);
      ctx.setFlag("neighbor_swap_done_today", "1");
      const disc = ctx.triggerDiscoveryRoll("NEIGHBOR_SWAP");
      if (!disc.foundNew) {
        ctx.addItemQty("ITEM_CLOVER_SEED", 1);
        ctx.addItemQty("ITEM_COMPOST", 1);
        ctx.showToast(`${critter.name} traded ${pay.qty} ${ctx.formatItemName(pay.itemId)} for +1 Compost & +1 Clover!`);
      }
      earnedPt = ctx.awardXp("neighbor_swap", "SKILL_ROOT_HANDLING");
    });
    ctx.triggerHaptic(14);
    ctx.renderAll();
    ctx.saveDb();
    if (earnedPt) ctx.maybeOpenUnlockModal("skill_points");
    return true;
  }

  window.PURR_SIM_YARD = {
    init(c) { ctx = c; },
    checkBirdFeeder,
    checkBirdFeederFromMorning,
    clearGardenFog,
    scoutForTreegle,
    rebuildCompostBin,
    rebuildColdFrame,
    layerCompost,
    layerCompostCustom,
    gatherCompost,
    clearFirePit,
    stepBiochar,
    exploreYard,
    getTodayCritter,
    neighborSwap
  };
})();
