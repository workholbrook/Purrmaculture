// Purr-maculture v6.2.0-c2b-spring-mvp - US-1.9 5-Part Just-in-Time Overview Modals
// BUG-11 compliant (hidden in Log Book until unlocked), zero inline styles/handlers, zero em/en dashes
(function () {
  "use strict";

  let ctx = null;

  const OVERVIEW_ORDER = ["cozy_start", "first_bed", "weed_sort", "cold_frame_dora", "first_harvest"];
  let activeOverview = null;
  let activeSlideIdx = 0;

  function getOverviews() {
    return (ctx && ctx.SPRING && ctx.SPRING.overviewModals) || {};
  }

  function renderPreviewChip(chip) {
    const esc = ctx.esc;
    if (chip.kind === "sprite") {
      return `<div class="ov-preview-item"><span class="sprite-box sm" data-sprite-key="${esc(chip.key)}">${ctx.getSpriteSvg(chip.key)}</span><span class="ov-preview-label">${esc(chip.label || "")}</span></div>`;
    }
    if (chip.kind === "micro") {
      const svg = ctx.getMicroIconSvg ? ctx.getMicroIconSvg(chip.key) : "";
      return `<div class="ov-preview-item"><span class="ov-micro-box ${esc(chip.tone || "")}" data-sprite-key="${esc(chip.key)}">${svg}</span><span class="ov-preview-label">${esc(chip.label || "")}</span></div>`;
    }
    if (chip.kind === "stoplight") {
      return `<span class="stoplight-pill ${esc(chip.cls || "good")}"><span class="stoplight-dot"></span>${esc(chip.label)}</span>`;
    }
    if (chip.kind === "slot") {
      return `<span class="slot-pill ${esc(chip.cls || "primary")} ov-slot-sample">${esc(chip.label)}</span>`;
    }
    return `<span class="badge ${esc(chip.tone || "neutral")}">${esc(chip.label)}</span>`;
  }

  function renderOverviewSlideDeck(ov, markFirstTime) {
    const esc = ctx.esc;
    const slides = ov.slides || [];
    const total = slides.length;
    activeSlideIdx = Math.max(0, Math.min(total - 1, activeSlideIdx));
    const slide = slides[activeSlideIdx];
    const isLast = activeSlideIdx === total - 1;
    const previewHtml = (slide.preview || []).map(renderPreviewChip).join("");
    const dotsHtml = slides.map((_, i) => `<span class="intro-dot ${i === activeSlideIdx ? "active" : ""}"></span>`).join("");

    const navBack = activeSlideIdx > 0
      ? `<button class="act-btn secondary" data-action="overview-step" data-dir="prev">Back</button>`
      : "";
    const navNext = isLast
      ? `<button class="act-btn primary u-flex-1" data-action="close-modal">${esc(ov.cta || "Got It")}</button>`
      : `<button class="act-btn primary u-flex-1" data-action="overview-step" data-dir="next">Next (${activeSlideIdx + 2}/${total})</button>`;

    const onCloseChain = (markFirstTime && ov.id === "first_bed" && ctx.startSpotlightTour && ctx.getFlag("spotlight_seen_planting_first_visit", "0") !== "1")
      ? () => { if (!ctx.isModalOpen()) ctx.startSpotlightTour("planting_first_visit", false); }
      : null;

    const customHtml = slide.customKind === "sample_tile"
      ? renderSamplePlantTile()
      : slide.customKind === "pill_key"
      ? renderShorthandPillKey()
      : "";
    const slideBody = customHtml
      ? `${customHtml}${slide.text ? `<p class="ov-slide-copy u-mt-6">${esc(slide.text)}</p>` : ""}`
      : `<div class="ov-slide-tray">${previewHtml}</div><p class="ov-slide-copy">${esc(slide.text)}</p>`;

    ctx.openModal(ov.title, `
      <div class="ov-slide-meta">
        <span class="badge amber">${esc(ov.badge)}</span>
        <span class="badge neutral">Card ${activeSlideIdx + 1} of ${total}</span>
      </div>
      <div class="ov-slide-card">
        <div class="u-title-sm ov-slide-title">${esc(slide.title)}</div>
        ${slideBody}
      </div>
      <div class="intro-dots">${dotsHtml}</div>
      <div class="u-nav-row">${navBack}${navNext}</div>
    `, true);

    if (onCloseChain && ctx.setModalOnClose) {
      ctx.setModalOnClose(onCloseChain);
    }
  }

  function stepOverviewSlide(dir) {
    if (!activeOverview || !Array.isArray(activeOverview.ov.slides)) return false;
    const total = activeOverview.ov.slides.length;
    if (dir === "prev") activeSlideIdx = Math.max(0, activeSlideIdx - 1);
    else activeSlideIdx = Math.min(total - 1, activeSlideIdx + 1);
    renderOverviewSlideDeck(activeOverview.ov, activeOverview.markFirstTime);
    return true;
  }

  function renderSamplePlantTile() {
    const clipSvg = ctx.getMicroIconSvg ? ctx.getMicroIconSvg("chop_clippers") : "";
    return `
      <div class="ov-example-wrap">
        <div class="ov-lifecycle-list">
          <div class="ov-lifecycle-row"><span class="badge neutral ov-lc-pill">Stg 2/5</span><span><strong>Stage 2 of 5:</strong> Still growing. Keep water steady.</span></div>
          <div class="ov-lifecycle-row"><span class="badge green ov-lc-pill">Ready</span><span><strong>Ripe now!</strong> Tap to harvest food or seeds.</span></div>
          <div class="ov-lifecycle-row"><span class="badge amber ov-lc-pill">CD 1d</span><span><strong>Cooldown:</strong> Resting 1 to 2 days before next harvest.</span></div>
          <div class="ov-lifecycle-row"><span class="badge chop-pill ov-lc-pill">${clipSvg}<span>Chop</span></span><span><strong>Done growing:</strong> Chop &amp; Drop for free root mulch.</span></div>
        </div>
        <div class="privacy-link-row ov-guide-link-row"><a class="privacy-link-subtle" href="./growing-guide.html" target="_blank" rel="noopener noreferrer">Full Growing Guide &amp; Real-World Tips</a></div>
      </div>
    `;
  }

  function renderShorthandPillKey() {
    const esc = ctx.esc;
    const winPill = ctx.renderWindowPill
      ? ctx.renderWindowPill({ state: "IDEAL", rangeText: "SPR D6-14", label: "Ideal Spring Day 6 to 14" })
      : `<span class="badge green">SPR D6-14</span>`;
    const synPill = ctx.renderGuildPill
      ? ctx.renderGuildPill("synergy", "Helps Kale")
      : `<span class="badge green">+Kale</span>`;
    const soilPill = ctx.renderPill
      ? ctx.renderPill("soil", "green", "Soil+", "soil")
      : `<span class="badge green">Soil+</span>`;
    const crowdPill = ctx.renderCrowdPill
      ? ctx.renderCrowdPill()
      : `<span class="badge red">Crowds</span>`;

    return `
      <div class="ov-example-wrap">
        <div class="u-chip-row u-mb-6">${winPill}${synPill}${soilPill}${crowdPill}</div>
        <div class="ov-callouts">
          <div class="ov-callout"><strong>${esc("SPR D6-14")}:</strong> Ideal planting window (calendar icon).</div>
          <div class="ov-callout"><strong>${esc("+Kale / !Fennel")}:</strong> Helpful pair or clash.</div>
          <div class="ov-callout"><strong>${esc("Soil+ / Same Fam / Crowds")}:</strong> Rotation boost, repeat family, or crowded helper spot.</div>
        </div>
      </div>
    `;
  }

  function renderAnnotatedExampleCard() {
    return `${renderSamplePlantTile()}<div class="card-sub u-note-bold u-mt-8 u-mb-4">Shorthand Pill Key</div>${renderShorthandPillKey()}`;
  }

  function openOverviewModal(overviewId, markFirstTime = true, requireUnlocked = false) {
    const map = getOverviews();
    const ov = map[overviewId];
    if (!ov || !ctx) return false;
    const seen = ctx.getFlag(ov.flagKey, "0") === "1";
    if (requireUnlocked && !seen) return false;
    if (markFirstTime && seen) return false;

    if (!seen) {
      ctx.setFlag(ov.flagKey, "1");
      if (overviewId === "first_bed") {
        // Suppress duplicate plot_detail / BUG-12 modal spam on the same first bed tap
        ctx.setFlag("guide_seen_plot_detail", "1");
        ctx.setFlag("seen_unlock_planting_guilds", "1");
      }
      ctx.saveDb();
    }

    ctx.setModalReopen(() => openOverviewModal(overviewId, false, false));

    if (Array.isArray(ov.slides) && ov.slides.length) {
      activeOverview = { ov, markFirstTime };
      activeSlideIdx = 0;
      renderOverviewSlideDeck(ov, markFirstTime);
      return true;
    }

    activeOverview = null;
    let onCloseChain = null;
    if (markFirstTime && overviewId === "cozy_start" && ctx.startSpotlightTour && ctx.getFlag("spotlight_seen_yard_day1_guide", "0") !== "1") {
      onCloseChain = () => {
        if (!ctx.isModalOpen()) ctx.startSpotlightTour("yard_day1_guide", false);
      };
    }

    const listHtml = (ov.items || []).map((it) => `
      <div class="ov-item">
        <strong>${ctx.esc(it.label)}:</strong> ${ctx.esc(it.text)}
      </div>
    `).join("");

    const exampleHtml = ov.showExampleCard ? renderAnnotatedExampleCard() : "";

    ctx.openModal(ov.title, `
      ${ctx.renderSpriteHeader(ov.icon, "amber", ov.badge, ov.summary, "u-mb-8")}
      <div class="ov-list">${listHtml}</div>
      ${exampleHtml}
      <button class="act-btn primary u-full u-mt-8" data-action="close-modal">${ctx.esc(ov.cta || "Got It")}</button>
    `, true);

    if (onCloseChain && ctx.setModalOnClose) {
      ctx.setModalOnClose(onCloseChain);
    }
    return true;
  }

  function maybeOpenOverview(overviewId) {
    if (!ctx || (ctx.isModalOpen && ctx.isModalOpen())) return false;
    const ov = getOverviews()[overviewId];
    if (!ov || ctx.getFlag(ov.flagKey, "0") === "1") return false;
    return openOverviewModal(overviewId, true, false);
  }

  function hasReadyHarvestCrop() {
    if (!ctx || !ctx.qAll || !ctx.H) return false;
    const plots = ctx.qAll("SELECT * FROM plots WHERE unlocked = 1");
    for (const p of plots) {
      const slots = ctx.qAll("SELECT * FROM plot_plants WHERE plot_id = ? AND crop_id NOT IN ('CROP_EMPTY','CROP_WEEDY')", [p.plot_id]);
      for (const s of slots) {
        const plant = ctx.H.getPlantById(s.crop_id);
        if (!plant || ctx.H.isSlotExhausted(plant, s)) continue;
        const prev = ctx.H.getHarvestPreview(plant, s, ctx.getEffectiveSpotSoil(p, s));
        if (prev && prev.canHarvest) return true;
      }
    }
    return false;
  }

  function maybeOpenFirstHarvestOverview() {
    if (!ctx || (ctx.isModalOpen && ctx.isModalOpen())) return false;
    if (ctx.getFlag("seen_overview_first_harvest", "0") === "1") return false;
    if (!hasReadyHarvestCrop()) return false;
    return openOverviewModal("first_harvest", true, false);
  }

  function buildUnlockedOverviewsHtml() {
    const map = getOverviews();
    const unlocked = OVERVIEW_ORDER.map((id) => map[id]).filter((ov) => ov && ctx.getFlag(ov.flagKey, "0") === "1");
    if (!unlocked.length) return "";
    const esc = ctx.esc;
    return `<div class="card-sub u-section-hdr">Getting Started Overviews</div>` + unlocked.map((ov) => `
      <div class="seed-option ideal">
        <div class="card-head">
          <div class="u-media-row-tight">
            <span class="sprite-box">${ctx.getSpriteSvg(ov.icon)}</span>
            <div><strong>${esc(ov.title)}</strong><div class="card-sub">${esc(ov.badge)}</div></div>
          </div>
          <button class="act-btn secondary compact" data-action="open-overview-modal" data-overview-id="${esc(ov.id)}" data-require-unlocked="1">Read</button>
        </div>
      </div>
    `).join("");
  }

  window.PURR_UI_OVERVIEWS = {
    init(c) { ctx = c; },
    OVERVIEW_ORDER,
    openOverviewModal,
    stepOverviewSlide,
    maybeOpenOverview,
    hasReadyHarvestCrop,
    maybeOpenFirstHarvestOverview,
    buildUnlockedOverviewsHtml,
    renderAnnotatedExampleCard
  };
})();
