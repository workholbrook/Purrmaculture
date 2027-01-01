// Purr-maculture v6.2.0-c2a-spring-mvp - Top HUD, Yard, Stash, EOD Banner & Bottom Dock Tabs
// Zero em dashes, zero en dashes, zero inline on* attributes, US-4.40 remedies & BUG-11 '?' guards
(function () {
  "use strict";

  let ctx = null;

  function renderEodReadyBanner() {
    if (!ctx.isDayReadyForWetFood()) return "";
    return `
      <div class="eod-ready-banner">
        <div>
          <strong>All Main Chores Done for Today!</strong>
          <span>Serve Wet Food to rest the crew and grow your plants overnight.</span>
        </div>
        <button class="act-btn compact" data-action="serve-wet-food">Wet Food</button>
      </div>
    `;
  }

  function renderTopHud() {
    const day = ctx.getIntFlag("day", 1);
    const season = ctx.getFlag("season", "Spring");
    const abbr = ctx.SEASON_ABBR[season] || season.slice(0, 3).toUpperCase();
    const discCount = ctx.qOne("SELECT COUNT(*) AS c FROM discovered_plants").c;
    const totalSpecies = ctx.PLANT_PACK.crops.filter((c) => c.slot_type !== "SYSTEM").length;
    const frostActive = season === "Spring" && day <= 5;
    const verLabel = ctx.APP_VERSION_SHORT || "6.2C2A";

    const el = document.getElementById("top-hud");
    if (!el) return;
    el.innerHTML = `
      <span class="hud-pill">${ctx.esc(abbr)} D${day}</span>
      ${frostActive ? `<button class="hud-pill frost" data-action="open-frost-watch">Frost</button>` : ""}
      <button class="hud-pill btn" data-action="open-plant-library">&#x1F513; ${discCount}/${totalSpecies}</button>
      <span class="hud-spacer"></span>
      <button class="hud-pill btn" data-action="open-log-book" data-tab="log" aria-label="Log Book">&#x1F4D6; Log</button>
      <button class="hud-pill btn" data-action="open-settings">${ctx.esc(verLabel)} &#9881;</button>
    `;
  }

  function renderYardTab(g) {
    const esc = ctx.esc;
    const totalDay = ctx.getIntFlag("total_day", 1);
    const feederDone = ctx.getFlag("feeder_checked_today", "0") === "1";
    const cleared = ctx.getFlag("GARDEN_CLEARED", "0") === "1";
    const tr = ctx.qOne("SELECT unlocked FROM cats WHERE cat_id = 'CAT_TREEGLE'");
    const trUnlocked = tr && tr.unlocked === 1;
    const compostFixed = ctx.getFlag("COMPOST_FIXED", "0") === "1";
    const cfBuilt = ctx.getFlag("COLD_FRAME_BUILT", "0") === "1";
    const fpCleared = ctx.getFlag("FIRE_PIT_CLEARED", "0") === "1";
    const curing = ctx.getFlag("compost_curing", "0") === "1";
    const compostReady = ctx.getFlag("compost_ready", "0") === "1";
    const bioStage = ctx.getIntFlag("biochar_stage", 0);
    const bioActs = ctx.getIntFlag("biochar_stage_actions", 0);
    const bioDone = ctx.getFlag("biochar_done_today", "0") === "1";
    const pulse = (act) => (g.showPulse && g.targetAction === act) ? "pulse-target" : "";

    const Q = ctx.QUALITY;
    const leafQty = Q ? Q.getTotalCompostBrowns() : ctx.getItemQty("ITEM_LEAVES");
    const greenQty = Q ? Q.getTotalCompostGreens() : (ctx.COMPOST_GREEN_IDS ? ctx.COMPOST_GREEN_IDS.reduce((sum, id) => sum + ctx.getItemQty(id), 0) : ctx.getItemQty("ITEM_COMPOST_GREENS"));
    const dryLeafOnlyQty = ctx.getItemQty("ITEM_LEAVES");
    const fmt = ctx.formatActionCost || ((o) => `${o.label}${o.energyCost ? ` (${o.energyCost}⚡)` : ""}`);
    const hopeName = (ctx.getCatName && ctx.getCatName("CAT_HOPE")) || "Hope";
    const trName = (ctx.getCatName && ctx.getCatName("CAT_TREEGLE")) || "Treegle";
    const birdKey = ctx.getBirdSpriteKey ? ctx.getBirdSpriteKey(ctx.getFlag("weather_bird", "") || ctx.getFlag("weather_key", "")) : "bird_chickadee";
    const compHelp = compostFixed ? `<button class="help-btn" data-action="open-field-guide" data-guide-id="compost" aria-label="Compost Guide">?</button>` : "";
    const compDaysLeft = ctx.getIntFlag("compost_days_left", 0);
    const compCureTxt = compDaysLeft <= 1 ? "Curing · Ready tomorrow" : `Curing · ${compDaysLeft} days left`;
    const buildCompostCard = () => {
      if (compostFixed && curing && !compostReady) {
        return `<div class="card compost-minimized"><div class="card-head"><div class="card-title-row"><span class="sprite-box sm">${ctx.getSpriteSvg("station_compost_bin")}</span><div><h3 class="card-title u-title-sm">Cedar Compost Bin</h3><p class="card-sub">${esc(compCureTxt)}</p></div></div><div class="u-chip-row-tight"><span class="badge amber">Curing</span>${compHelp}</div></div></div>`;
      }
      const badgeCls = compostFixed ? "green" : "neutral";
      const badgeTxt = !compostFixed ? "Broken" : compostReady ? "Gather!" : "Ready";
      const sub = !compostFixed ? "Rebuild cedar boards." : compostReady ? "Batch ready to gather." : "Layer Browns + Greens.";
      const leafIcon = ctx.renderResIcon ? ctx.renderResIcon("group_browns") : "";
      const greenIcon = ctx.renderResIcon ? ctx.renderResIcon("group_greens") : "";
      const costChips = compostFixed && !compostReady ? `<div class="cost-chip-row compost-cost-chips"><span class="cost-inline">${leafIcon} ${leafQty}</span><span class="cost-inline">${greenIcon} ${greenQty}</span></div>` : "";
      const btn = !compostFixed
        ? `<button class="act-btn primary ${pulse("rebuild_compost")}" data-action="rebuild-compost">${fmt({ label: "Rebuild", energyCost: ctx.calcCost(2, "heavy") })}</button>`
        : compostReady
        ? `<button class="act-btn primary ${pulse("gather_compost")}" data-action="gather-compost">${fmt({ label: "Gather Compost", energyCost: ctx.calcCost(1, "heavy") })}</button>`
        : `<button class="act-btn primary ${pulse("layer_compost")}" data-action="layer-compost">${fmt({ label: "Layer Compost", energyCost: ctx.calcCost(2, "heavy") })}</button>`;
      return `<div class="card ${(!compostFixed || compostReady) ? "priority-spotlight" : ""}" data-yard-station="compost"><div class="card-head"><div class="card-title-row"><span class="sprite-box">${ctx.getSpriteSvg("station_compost_bin")}</span><div>${compostReady ? `<span class="compost-ready-cue">Compost Ready to Gather!</span>` : ""}<h3 class="card-title">Cedar Compost Bin</h3><p class="card-sub">${esc(sub)}</p></div></div><div class="u-chip-row-tight"><span class="badge ${badgeCls}">${esc(badgeTxt)}</span>${compHelp}</div></div><div class="btn-row compost-action-row">${btn}${costChips}</div></div>`;
    };

    let html = renderEodReadyBanner();

    if (ctx.getFlag("pending_gate_id", "")) {
      html += `<div class="card priority-spotlight" data-yard-station="decision"><div class="card-head"><div><span class="next-step-badge">DECISION</span><h3 class="card-title">Crew Story Fork Ready</h3></div><button class="act-btn warn compact ${pulse("decision")}" data-action="open-decision-gate">Decide</button></div></div>`;
    }

    if (!feederDone) {
      if (totalDay === 1) {
        html += `<div class="card feeder-day1-card priority-spotlight" data-yard-station="feeder"><div class="card-head"><div class="card-title-row"><span class="sprite-box">${ctx.getSpriteSvg("station_bird_feeder")}</span><div><span class="next-step-badge">START HERE</span><h3 class="card-title">East Porch Bird Feeder</h3><p class="card-sub">Welcome to Spring Day 1! Watch the birds with ${esc(hopeName)} to read today's weather.</p></div></div></div><div class="feeder-day1-hero"><div class="feeder-bird-strip"><span class="bird-icon-inline">${ctx.getSpriteSvg(birdKey)}</span><span class="bird-icon-inline">${ctx.getSpriteSvg("bird_cardinal")}</span><span class="bird-icon-inline">${ctx.getSpriteSvg("bird_goldfinch")}</span></div><p class="card-sub">Morning songbirds clue you into frost risk, sun, and rain before you dig or sow.</p></div><div class="btn-row"><button class="act-btn primary ${pulse("feeder")}" data-action="check-feeder">${fmt({ label: "Check Feeder", energyCost: ctx.calcCost(1, "plan") })}</button></div></div>`;
      } else {
        html += `<div class="card priority-spotlight" data-yard-station="feeder"><div class="card-head"><div class="card-title-row"><span class="sprite-box">${ctx.getSpriteSvg("station_bird_feeder")}</span><div><h3 class="card-title">East Porch Bird Feeder</h3><p class="card-sub">Check morning weather &amp; seeds.</p></div></div><button class="act-btn primary compact ${pulse("feeder")}" data-action="check-feeder">${fmt({ label: "Check", energyCost: ctx.calcCost(1, "plan") })}</button></div></div>`;
      }
    } else {
      const frostActive = ctx.getFlag("season", "Spring") === "Spring" && ctx.getIntFlag("day", 1) <= 5;
      html += ctx.formatWeatherBlock
        ? ctx.formatWeatherBlock({ birdKey, weatherKey: ctx.getFlag("weather_key", ""), headline: ctx.getFlag("weather_headline", ""), sun: ctx.getFlag("weather_sun", "7"), rain: ctx.getFlag("weather_rain", "0"), frostActive })
        : `<div class="tip-banner wx-visual-bar"><span class="wx-bird-portrait">${ctx.getSpriteSvg(birdKey)}</span><span>${esc(ctx.getFlag("weather_headline", ""))}</span></div>`;
    }

    const compostPromoted = trUnlocked && compostReady;
    if (compostPromoted) html += buildCompostCard();

    if (!cleared) {
      html += `<div class="card priority-spotlight" data-yard-station="clear_fog"><div class="card-head"><div><span class="next-step-badge">DAY 1</span><h3 class="card-title">Overgrown Yard Edge</h3><p class="card-sub">Find Cold Frame parts &amp; wake ${(ctx.getCatName && esc(ctx.getCatName("CAT_DORA"))) || "Dora"}.</p></div><button class="act-btn primary compact ${pulse("clear_fog")}" data-action="clear-garden-fog">${fmt({ label: "Clear", energyCost: ctx.calcCost(2, "plan") })}</button></div></div>`;
    } else if (!trUnlocked) {
      html += `<div class="card priority-spotlight" data-yard-station="call_treegle"><div class="card-head"><div class="card-title-row"><span class="sprite-box">${ctx.getSpriteSvg("cat_dora")}</span><div><h3 class="card-title">Call ${esc(trName)} Outside</h3><p class="card-sub">Scout for leaves &amp; call ${esc(trName)} to build.</p></div></div><button class="act-btn primary compact ${pulse("call_treegle")}" data-action="scout-treegle">${fmt({ label: "Call", energyCost: ctx.calcCost(2, "scout") })}</button></div></div>`;
    }

    if (cleared && !cfBuilt) {
      const cfHelp = ctx.getFlag("guide_seen_cold_frame", "0") === "1" ? `<button class="help-btn" data-action="open-field-guide" data-guide-id="cold_frame" aria-label="Bed 1 Guide">?</button>` : "";
      html += `<div class="card ${trUnlocked ? "priority-spotlight" : ""}" data-yard-station="cold_frame"><div class="card-head"><div class="card-title-row"><span class="sprite-box">${ctx.getSpriteSvg("bed_broken")}</span><div><h3 class="card-title">Bed 1 (Broken Frame)</h3><p class="card-sub">${trUnlocked ? `${esc(trName)} can rebuild your Day 1 garden bed.` : `Needs ${esc(trName)}'s paws to rebuild.`}</p></div></div>${cfHelp}</div><div class="btn-row"><button class="act-btn primary ${pulse("build_cold_frame")}" data-action="rebuild-cold-frame">${fmt({ label: "Rebuild Bed 1", energyCost: ctx.calcCost(2, "heavy") })}</button></div></div>`;
    }

    if (trUnlocked && !compostPromoted) html += buildCompostCard();

    if (trUnlocked && totalDay >= 3) {
      const bioStepBadge = bioDone ? "Done" : `${bioStage + 1}/3`;
      const bioChip = bioDone ? "Done" : bioStage === 0 ? "Idle" : bioStage === 1 ? `Lit ${bioActs}/4` : `Tended ${bioActs}/4`;
      const lowFuel = bioStage === 0 && dryLeafOnlyQty < 2;
      const bioStepHtml = bioStage === 0
        ? fmt({ label: "Light", energyCost: ctx.calcCost(2, "heavy") })
        : bioStage === 1
        ? fmt({ label: "Tend", energyCost: ctx.calcCost(1, "heavy") })
        : fmt({ label: "Quench", energyCost: ctx.calcCost(2, "soil") });
      const stepLocked = (bioStage === 1 || bioStage === 2) && bioActs < 1;
      const bioHelp = fpCleared ? `<button class="help-btn" data-action="open-field-guide" data-guide-id="biochar" aria-label="Biochar Guide">?</button>` : "";
      const bioBtnCls = lowFuel ? "act-btn secondary bed-action-btn--empty" : `act-btn ${bioStage > 0 && !stepLocked ? "warn" : "primary"}`;
      html += `<div class="card ${bioStage > 0 && bioActs >= 2 ? "priority-spotlight" : ""}" data-yard-station="fire_pit"><div class="card-head"><div class="card-title-row"><span class="sprite-box">${ctx.getSpriteSvg("station_fire_pit")}</span><div><h3 class="card-title">Fire Pit (Biochar)</h3><p class="card-sub">${!fpCleared ? "Clear stones for Biochar." : "Wait 1-4 · Burnout 5"}</p></div></div><div class="u-chip-row-tight"><span class="badge ${bioStage > 0 ? (bioActs >= 4 ? "red" : "amber") : "neutral"}">${esc(bioChip)}</span>${fpCleared && !bioDone ? `<span class="badge neutral">${esc(bioStepBadge)}</span>` : ""}${bioHelp}</div></div><div class="btn-row">${!fpCleared ? `<button class="act-btn primary ${pulse("clear_fire_pit")}" data-action="clear-fire-pit">${fmt({ label: "Clear Pit", energyCost: ctx.calcCost(2, "heavy") })}</button>` : `<button class="${bioBtnCls} ${pulse("step_biochar")}" data-action="step-biochar" aria-label="${lowFuel ? "Need 2 Dry Leaves to light Fire Pit" : bioStepHtml}" title="${lowFuel ? "Need 2 Dry Leaves to light Fire Pit" : ""}" ${bioDone || stepLocked || lowFuel ? "disabled" : ""}>${stepLocked ? "Wait 1 Action" : bioStepHtml}</button>`}</div></div>`;
    }

    const forageUsed = ctx.getIntFlag("daily_forage_scouts", 0);
    const forageLeft = Math.max(0, ctx.DAILY_FORAGE_CAP - forageUsed);
    const critter = ctx.getTodayCritter();
    const swapDone = ctx.getFlag("neighbor_swap_done_today", "0") === "1";
    const outsideStage = ctx.getOutsideStage ? ctx.getOutsideStage() : 0;
    const swapPay = ctx.findSwapPayment ? ctx.findSwapPayment("auto") : null;
    const swapIcon = swapPay ? (swapPay.option.id === "leaves" ? "item_dry_leaves" : swapPay.option.id === "ash" ? "item_wood_ash" : "item_fresh_greens") : "";
    const swapHave = swapPay ? ctx.getItemQty(swapPay.itemId) : 0;
    const swapBtnHtml = swapDone ? "Swapped"
      : swapPay ? fmt({ label: "Swap", resIcon: swapIcon, resQty: swapPay.qty, haveQty: swapHave, energyCost: ctx.calcCost(2, "scout") })
      : "Swap (Need 2L/Herbs/Ash)";
    const altSwapButtons = !swapDone ? (ctx.FENCE_SWAP_OPTIONS || []).map((opt) => {
      const ok = ctx.findSwapPayment ? ctx.findSwapPayment(opt.id) : null;
      if (!ok || (swapPay && swapPay.option.id === opt.id)) return "";
      const iconKey = opt.id === "leaves" ? "item_dry_leaves" : opt.id === "ash" ? "item_wood_ash" : "item_fresh_greens";
      return `<button class="act-btn secondary compact" data-action="neighbor-swap" data-mode="${esc(opt.id)}">${fmt({ label: "Swap", resIcon: iconKey, resQty: ok.qty, haveQty: ctx.getItemQty(ok.itemId), energyCost: ctx.calcCost(2, "scout") })}</button>`;
    }).filter(Boolean).join("") : "";

    html += `<div class="card"><div class="card-head"><div class="card-title-row"><span class="sprite-box">${ctx.getSpriteSvg(critter.sprite_key)}</span><div><h3 class="card-title">Yard Forage &amp; Fence Swap</h3><p class="card-sub"><strong>${esc(critter.name)}:</strong> ${esc(critter.line)}</p></div></div><span class="badge ${forageLeft > 0 ? "green" : "neutral"}">Forage ${forageLeft}/${ctx.DAILY_FORAGE_CAP}</span></div><div class="btn-row"><button class="act-btn primary" data-action="explore-yard" ${forageLeft <= 0 ? "disabled" : ""}>${forageLeft <= 0 ? `Foraged (${ctx.DAILY_FORAGE_CAP}/${ctx.DAILY_FORAGE_CAP})` : fmt({ label: "Forage", energyCost: ctx.calcCost(2, "scout") })}</button><button class="act-btn secondary" data-action="neighbor-swap" data-mode="auto" ${swapDone || !swapPay ? "disabled" : ""}>${swapBtnHtml}</button></div>${altSwapButtons ? `<div class="u-chip-row u-mt-6">${altSwapButtons}</div>` : ""}</div>`;
    if (outsideStage >= 1) {
      const fState = ctx.getOutsideForageState ? ctx.getOutsideForageState() : {
        maxStage: outsideStage,
        stage1: { cap: 3, used: ctx.getIntFlag("daily_beyond_forage", 0), left: Math.max(0, 3 - ctx.getIntFlag("daily_beyond_forage", 0)), baseCost: 2, nextLevel: 4 },
        stage2: { cap: 1, used: ctx.getIntFlag("daily_deep_forage", 0), left: Math.max(0, 1 - ctx.getIntFlag("daily_deep_forage", 0)), baseCost: 3 }
      };
      const s1 = fState.stage1;
      const s2 = fState.stage2;
      const nextHint = s1.nextLevel ? ` · Next +1/day at Dora Lv ${s1.nextLevel}` : "";
      const stageDesc = outsideStage >= 2
        ? `Mailboxes & Deeper Block${nextHint}`
        : `Front Yard Edge & Mailboxes${nextHint}`;
      const pillsHtml = `<div class="u-chip-row-tight u-wrap-pills"><span class="badge ${s1.left > 0 ? "green" : "neutral"}">Explore ${s1.left}/${s1.cap}</span>${outsideStage >= 2 ? `<span class="badge ${s2.left > 0 ? "blue" : "neutral"}">Deep ${s2.left}/${s2.cap}</span>` : ""}</div>`;
      html += `
        <div class="card">
          <div class="card-head">
            <div class="card-title-row">
              <span class="sprite-box">${ctx.getSpriteSvg(outsideStage >= 2 ? "critter_rocky" : "critter_felix")}</span>
              <div>
                <h3 class="card-title">Beyond-the-Yard Forage</h3>
                <p class="card-sub">${esc(stageDesc)}</p>
              </div>
            </div>
            ${pillsHtml}
          </div>
          <div class="btn-row">
            <button class="act-btn primary compact" data-action="explore-outside" data-stage="1" ${s1.left <= 0 ? "disabled" : ""}>${s1.left <= 0 ? `Explored (${s1.cap}/${s1.cap})` : fmt({ label: "Mailboxes", energyCost: ctx.calcCost(s1.baseCost, "scout") })}</button>
            ${outsideStage >= 2 ? `<button class="act-btn warn compact" data-action="explore-outside" data-stage="2" ${s2.left <= 0 ? "disabled" : ""}>${s2.left <= 0 ? `Explored (${s2.cap}/${s2.cap})` : fmt({ label: "Deep Edge", energyCost: ctx.calcCost(s2.baseCost, "scout") })}</button>` : ""}
          </div>
        </div>
      `;
    }
    return html;
  }

  // US-4.40 & US-4.45: Compact remedy brew labels with live energy costs
  function renderStashTab() {
    const esc = ctx.esc;
    const rawItems = ctx.qAll("SELECT * FROM inventory WHERE qty > 0 ORDER BY category ASC, name ASC");
    const items = rawItems.slice().sort((a, b) => {
      const rank = (it) => {
        if (it.item_id === "ITEM_YARROW_TEA" || it.item_id === "ITEM_PLANTAIN_TEA") return 0;
        if (it.item_id === "ITEM_WINDOW_PANE" || it.item_id === "ITEM_RASPBERRY_START") return 0;
        const t = JSON.parse(it.tags_json || "{}");
        if (t.catSnack) return 1;
        if (it.category === "Amendment") return 2;
        if (it.category === "Supply") return 3;
        return 4;
      };
      return rank(a) - rank(b) || a.name.localeCompare(b.name);
    });

    const tummyActive = ctx.getFlag("DORA_TUMMY_UPSET", "0") === "1";
    const gigglesCat = ctx.qOne("SELECT name, debuff_turns FROM cats WHERE debuff = 'Catmint Giggles' AND debuff_turns > 0 LIMIT 1");
    const gigglesActive = !!gigglesCat;
    const remedies = ctx.DEBUFF_REMEDIES;
    const brewCost = ctx.calcCost(1, "soil");
    const fmt = ctx.formatActionCost || ((o) => `${o.label}${o.energyCost ? ` (${o.energyCost}⚡)` : ""}`);
    const doraName = (ctx.getCatName && ctx.getCatName("CAT_DORA")) || "Dora";
    const yarrowHave = ctx.getItemQty("ITEM_YARROW");
    const plantainHave = ctx.getItemQty("ITEM_PLANTAIN");

    const alertLines = [];
    if (tummyActive) alertLines.push(`<strong>${esc(doraName)}'s Upset Tummy (+1⚡ cost):</strong> ${esc(remedies.tummy.shortHint)}`);
    if (gigglesActive) alertLines.push(`<strong>${esc(gigglesCat.name)}'s Catmint Giggles (${gigglesCat.debuff_turns} left):</strong> ${esc(remedies.giggles.shortHint)}`);
    const remedyAlert = alertLines.length
      ? `<div class="remedy-alert-box">${alertLines.join("<br>")}</div>`
      : "";

    let html = `
      <div class="card">
        <div class="card-head">
          <div class="card-title-row">
            <span class="sprite-box">${ctx.getSpriteSvg("item_tea")}</span>
            <div><h3 class="card-title">${esc((ctx.getCatName && ctx.getCatName("CAT_DOC")) || "Doc")}'s Instant Remedies</h3><p class="card-sub">Brew foraged wild herbs into quick teas.</p></div>
          </div>
        </div>
        ${remedyAlert}
        <div class="u-stack-sm">
          <button class="act-btn primary compact ${gigglesActive ? "remedy-needed" : ""}" data-action="craft-tea" data-kind="yarrow">${fmt({ label: "Yarrow Tea", resIcon: "item_fresh_greens", resQty: 1, haveQty: yarrowHave, energyCost: brewCost })}</button>
          <button class="act-btn primary compact ${tummyActive ? "remedy-needed" : ""}" data-action="craft-tea" data-kind="plantain">${fmt({ label: "Plantain Tea", resIcon: "item_fresh_greens", resQty: 1, haveQty: plantainHave, energyCost: brewCost })}</button>
        </div>
      </div>
    `;

    if (!items.length) {
      return html + `<div class="card"><p class="card-sub">Stash empty. Forage in the Yard for leaves and herbs.</p></div>`;
    }

    const Q = ctx.QUALITY;
    let htmlHerbHeaderShown = false;
    const renderGroups = [];
    const groupByBase = new Map();
    for (const it of items) {
      const isCompostTier = it.base_item_id === "ITEM_COMPOST" || it.item_id === "ITEM_COMPOST" || it.item_id === "ITEM_COMPOST_LOW" || it.item_id === "ITEM_COMPOST_HIGH";
      const baseKey = isCompostTier ? "ITEM_COMPOST" : (it.base_item_id || "");
      if (baseKey) {
        if (!groupByBase.has(baseKey)) {
          const g = { key: baseKey, lead: it, totalQty: 0, piles: [], isCompost: isCompostTier };
          groupByBase.set(baseKey, g);
          renderGroups.push(g);
        }
        const g = groupByBase.get(baseKey);
        g.totalQty += Number(it.qty) || 0;
        const tNum = Number(it.quality_tier) || (it.item_id === "ITEM_COMPOST_LOW" ? 1 : it.item_id === "ITEM_COMPOST_HIGH" ? 3 : 2);
        const tMeta = Q && Q.getTierMeta ? Q.getTierMeta(tNum) : { label: "Good", cls: "okay" };
        g.piles.push({ tier: tNum, label: tMeta.label, cls: tMeta.cls, qty: Number(it.qty) || 0 });
      } else {
        renderGroups.push({ key: it.item_id, lead: it, totalQty: Number(it.qty) || 0, piles: [], isCompost: false });
      }
    }
    html += `<div class="card"><h3 class="card-title">Backyard Stash</h3>`;
    for (const grp of renderGroups) {
      const it = grp.lead;
      const tags = JSON.parse(it.tags_json || "{}");
      const isHerbCat = it.category === "Herb" || it.category === "Yard Herb";
      if (isHerbCat && !htmlHerbHeaderShown) {
        htmlHerbHeaderShown = true;
        html += `<div class="stash-group-hdr"><span class="sprite-box sm">${ctx.getSpriteSvg("group_herbs")}</span><span>Herbs &amp; Wild Greens</span></div>`;
      }
      const tagBadges = [];
      if (grp.piles.length) {
        grp.piles.sort((a, b) => b.tier - a.tier);
        for (const pl of grp.piles) {
          tagBadges.push(`<span class="badge q-badge q-${esc(pl.cls)} is-compact">${esc(pl.label)} x${pl.qty}</span>`);
        }
      }
      if (tags.cultivated) tagBadges.push(`<span class="badge green">Cultivated</span>`);
      if (tags.wild) tagBadges.push(`<span class="badge amber">Wild</span>`);
      if (tags.forageOnly) tagBadges.push(`<span class="badge neutral">Forage</span>`);
      if (tags.mulchSource) tagBadges.push(`<span class="badge blue">Mulch</span>`);
      if (tags.tool) tagBadges.push(`<span class="badge green">Tool</span>`);
      if (tags.upgrade) tagBadges.push(`<span class="badge blue">Upgrade</span>`);

      const isYarrowTea = it.item_id === "ITEM_YARROW_TEA";
      const isPlantainTea = it.item_id === "ITEM_PLANTAIN_TEA";
      const isWindowPane = it.item_id === "ITEM_WINDOW_PANE";
      const isBerryStart = it.item_id === "ITEM_RASPBERRY_START";
      const isRemedyNeeded = (isYarrowTea && gigglesActive) || (isPlantainTea && tummyActive);
      const canUse = isYarrowTea || isPlantainTea || isWindowPane || isBerryStart || tags.catSnack;
      const useLabel = isWindowPane ? "Upgrade Bed"
        : isBerryStart ? "Plant in Berry Patch"
        : isYarrowTea ? remedies.giggles.useLabel
        : isPlantainTea ? remedies.tummy.useLabel
        : `Eat (+${tags.snackStamina || 2}⚡)`;
      const actionAttr = isWindowPane
        ? `data-action="open-window-upgrade" data-spotlight="window-pane-btn"`
        : `data-action="use-stash-item" data-item-id="${esc(it.item_id)}"`;

      html += `
        <div class="stash-row ${isRemedyNeeded ? "remedy-row-active" : ""}">
          <div class="u-media-row-tight u-min-w0">
            <span class="sprite-box sm">${ctx.getSpriteSvg(it.sprite_key)}</span>
            <div class="u-min-w0">
              <strong>${esc(it.name)}</strong> <span class="badge neutral">x${grp.totalQty}</span>
              <div class="u-chip-row u-mt-2">${tagBadges.join("")}</div>
            </div>
          </div>
          ${canUse ? `<button class="act-btn ${isRemedyNeeded || isWindowPane || isBerryStart ? "primary" : "secondary"} compact" ${actionAttr}>${esc(useLabel)}</button>` : ""}
        </div>
      `;
    }
    html += `</div>`;
    return html;
  }

  function renderBottomDock(g) {
    const esc = ctx.esc;
    const activeCatId = ctx.getActiveCatId();
    const activeTab = ctx.getActiveTab();
    const cats = ctx.qAll("SELECT * FROM cats ORDER BY rowid ASC");
    const unlockedCats = cats.filter((c) => c.unlocked === 1);
    const activeCat = ctx.getActiveCat();
    const kCap = ctx.getIntFlag("kibble_cap", 0);
    const kRem = Math.max(0, kCap - ctx.getIntFlag("kibble_used", 0));
    const showTutorial = g.showPulse;

    const allSpentAtLeast4 = unlockedCats.length > 0 && unlockedCats.every((c) => (c.max_stamina - c.stamina) >= 4);
    const activeExhausted = !!(activeCat && activeCat.stamina <= 0);
    const mustSwitchForColdFrame = (g.targetAction === "build_cold_frame" && activeCatId === "CAT_DORA");
    const readyBackupCatIds = new Set(
      activeExhausted ? unlockedCats.filter((c) => c.stamina >= 1 && c.cat_id !== activeCatId).map((c) => c.cat_id) : []
    );
    const optimalKibble = showTutorial && kRem > 0 && allSpentAtLeast4 && readyBackupCatIds.size === 0;
    const readySkill = !!ctx.qOne("SELECT skill_id FROM crew_skills WHERE status = 'READY_TO_UNLOCK' LIMIT 1");
    const eodReady = ctx.isDayReadyForWetFood();

    const catButtons = cats.map((c) => {
      const tummy = c.cat_id === "CAT_DORA" && ctx.getFlag("DORA_TUMMY_UPSET", "0") === "1";
      let debuffChip = "";
      const teaCue = `<span class="debuff-cue-icon" aria-hidden="true">${ctx.getSpriteSvg("item_tea")}</span>`;
      if (tummy) {
        debuffChip = `<span class="cat-debuff-chip" role="button" tabindex="0" data-action="show-debuff-hint" data-cat-id="${esc(c.cat_id)}" data-debuff="tummy" title="Tap for cure hint">${teaCue}<span>Tummy</span></span>`;
      } else if (c.debuff) {
        debuffChip = `<span class="cat-debuff-chip amber" role="button" tabindex="0" data-action="show-debuff-hint" data-cat-id="${esc(c.cat_id)}" data-debuff="giggles" title="Tap for cure hint">${teaCue}<span>Giggles &middot; ${c.debuff_turns}</span></span>`;
      }
      const isSelected = c.cat_id === activeCatId;
      // US-4.48 (Guardrail 5): Calm during normal play; red exhausted + green available ONLY when selected cat has 0 energy
      const isExhaustedActive = isSelected && c.unlocked === 1 && c.stamina <= 0;
      const isAvailableBackup = activeExhausted && !isSelected && c.unlocked === 1 && c.stamina >= 1;
      const needSwitchPulse = c.unlocked === 1 && !isSelected && (mustSwitchForColdFrame && c.cat_id === "CAT_TREEGLE");
      return `
        <button class="cat-btn ${isSelected ? "active" : ""} ${c.unlocked ? "" : "locked"} ${isExhaustedActive ? "exhausted-active" : ""} ${isAvailableBackup ? "available" : ""} ${needSwitchPulse ? "pulse-target" : ""}" data-action="select-cat" data-cat-id="${esc(c.cat_id)}">
          <span class="cat-name">${esc(c.name)}</span>
          <span class="cat-stat">${c.unlocked ? `${c.stamina}/${c.max_stamina}⚡` : "Locked"}</span>
          ${debuffChip}
        </button>
      `;
    }).join("");

    const tabPulse = (tab) => (showTutorial && g.targetTab === tab && activeTab !== tab) ? "pulse-target" : "";
    const dock = document.getElementById("bottom-dock");
    if (!dock) return;
    dock.innerHTML = `
      <div class="dock-inner">
        ${g.text ? `<div class="guided-strip"><span>${esc(g.text)}</span></div>` : ""}
        <div class="cat-bar">${catButtons}</div>
        <div class="nav-action-row">
          <button class="tab-btn ${activeTab === "yard" ? "active" : ""} ${tabPulse("yard")}" data-action="switch-tab" data-tab="yard">Yard</button>
          <button class="tab-btn ${activeTab === "plots" ? "active" : ""} ${tabPulse("plots")}" data-action="switch-tab" data-tab="plots">Plots</button>
          <button class="tab-btn ${activeTab === "stash" ? "active" : ""}" data-action="switch-tab" data-tab="stash">Stash</button>
          <button class="tab-btn ${activeTab === "crew" ? "active" : ""} ${tabPulse("crew")}" data-action="switch-tab" data-tab="crew">Crew${readySkill ? '<span class="tab-dot"></span>' : ""}</button>
        </div>
        <div class="day-controls">
          <button class="kibble-btn ${optimalKibble ? "optimal pulse-target" : ""}" data-action="eat-kibble" ${kRem <= 0 ? "disabled" : ""}>
            ${kCap <= 0 ? "Kibble (Day 5)" : optimalKibble ? `Graze Kibble (${kRem}/${kCap})` : `Kibble (${kRem}/${kCap})`}
          </button>
          <button class="sleep-btn ${eodReady ? "ready-glow" : ""}" data-action="serve-wet-food">Wet Food (End Day)</button>
        </div>
      </div>
    `;
  }

  window.PURR_UI_TABS_YARD = {
    init(c) { ctx = c; },
    renderEodReadyBanner,
    renderTopHud,
    renderYardTab,
    renderStashTab,
    renderBottomDock
  };
})();
