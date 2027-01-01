// Purr-maculture v6.3.1-spring-mvp - Visual What's New Catch-Up Stepper & Release Archive Switcher
// Zero em dashes, zero en dashes, zero inline on* handlers, zero inline style mutations
(function () {
  "use strict";

  let ctx = null;
  let catchUpQueue = [];
  let catchUpIdx = 0;

  function getReleaseList() {
    if (ctx && Array.isArray(ctx.RELEASE_NOTES_LIST) && ctx.RELEASE_NOTES_LIST.length) {
      return ctx.RELEASE_NOTES_LIST;
    }
    const notesMap = (ctx && ctx.RELEASE_NOTES) || {};
    const cur = notesMap[ctx && ctx.APP_VERSION];
    return cur ? [Object.assign({ id: ctx.APP_VERSION, anchorId: "v" + String(cur.version || "").replace(/\./g, "-") }, cur)] : [];
  }

  function renderHighlightCard(item) {
    const esc = ctx.esc;
    const isMicro = item.iconType === "micro";
    const iconHtml = isMicro && ctx.getMicroIconSvg
      ? ctx.getMicroIconSvg(item.iconKey)
      : ctx.getSpriteSvg(item.iconKey);
    return `
      <div class="wn-highlight-card">
        <span class="wn-icon-box ${isMicro ? "is-micro" : ""}" data-sprite-key="${esc(item.iconKey)}">${iconHtml}</span>
        <div class="wn-highlight-text">
          <div class="wn-highlight-title">${esc(item.title)}</div>
          <div class="wn-highlight-blurb">${esc(item.blurb)}</div>
        </div>
      </div>
    `;
  }

  function renderVersionSwitcher(activeVersion) {
    const esc = ctx.esc;
    const list = getReleaseList().slice(-3).reverse();
    if (list.length <= 1) return "";
    return `
      <div class="filter-row wn-pill-bar u-mb-8" role="group" aria-label="Recent release versions">
        ${list.map((r) => {
          const isActive = r.version === activeVersion;
          return `<button type="button" class="filter-pill ${isActive ? "active" : ""}" data-action="open-whats-new" data-version="${esc(r.version)}" aria-pressed="${isActive ? "true" : "false"}">v${esc(r.version)}</button>`;
        }).join("")}
      </div>
    `;
  }

  function stampVersion(ver) {
    if (!ctx || !ctx.setFlag) return;
    ctx.setFlag("last_seen_app_version", ver);
    if (ctx.saveDb) ctx.saveDb();
  }

  function renderModalForEntry(rn, opts = {}) {
    const esc = ctx.esc;
    const isCatchUp = !!opts.isCatchUp;
    const total = Number(opts.total) || 1;
    const idx = Number(opts.idx) || 0;
    const nextEntry = opts.nextEntry || null;
    const cardsHtml = (rn.highlights || []).map(renderHighlightCard).join("");
    const stepPill = (isCatchUp && total > 1)
      ? `<span class="badge amber">Update ${idx + 1} of ${total}</span> `
      : "";
    const switcherHtml = renderVersionSwitcher(rn.version);
    const anchor = rn.anchorId || ("v" + String(rn.version || "").replace(/\./g, "-"));

    const ctaHtml = (isCatchUp && nextEntry)
      ? `<button class="act-btn primary u-full" data-action="whats-new-next">Next Update (v${esc(nextEntry.version)})</button>`
      : `<button class="act-btn primary u-full" data-action="close-modal">Let's Garden!</button>`;

    ctx.setModalReopen(null);
    ctx.openModal(rn.title, `
      ${switcherHtml}
      <div class="u-mb-8">${stepPill}<strong class="u-name-sm">${esc(rn.subtitle)}</strong></div>
      <div class="wn-highlight-list">${cardsHtml}</div>
      <div class="u-stack-sm u-mt-10">${ctaHtml}</div>
      <div class="privacy-link-row"><a class="privacy-link-subtle" href="./changelog.html#${esc(anchor)}" target="_blank" rel="noopener noreferrer">Full Patch &amp; Technical Details</a></div>
    `, true);

    if (ctx.setModalOnClose) {
      ctx.setModalOnClose(() => {
        catchUpQueue = [];
        catchUpIdx = 0;
        stampVersion(ctx.APP_VERSION);
      });
    }
  }

  function openWhatsNewModal(autoCheck = false, targetVersion = "") {
    if (!ctx) return false;
    const list = getReleaseList();
    if (!list.length) return false;

    if (autoCheck) {
      if (ctx.getFlag("splash_seen", "0") !== "1") return false;
      if (ctx.isModalOpen && ctx.isModalOpen()) return false;
      const lastSeen = ctx.getFlag("last_seen_app_version", "");
      const missed = ctx.getMissedReleases ? ctx.getMissedReleases(lastSeen) : [];
      if (!missed.length) return false;
      catchUpQueue = missed;
      catchUpIdx = 0;
      const cur = catchUpQueue[0];
      const next = catchUpQueue.length > 1 ? catchUpQueue[1] : null;
      renderModalForEntry(cur, { isCatchUp: true, idx: 0, total: catchUpQueue.length, nextEntry: next });
      return true;
    }

    catchUpQueue = [];
    catchUpIdx = 0;
    const picked = (targetVersion && list.find((r) => r.version === targetVersion || r.id === targetVersion))
      || list[list.length - 1];
    renderModalForEntry(picked, { isCatchUp: false });
    return true;
  }

  function advanceWhatsNewCatchUp() {
    if (!catchUpQueue.length) {
      if (ctx && ctx.closeModal) ctx.closeModal();
      return false;
    }
    const cur = catchUpQueue[catchUpIdx];
    if (cur) stampVersion(cur.id || cur.version);
    catchUpIdx += 1;
    if (catchUpIdx >= catchUpQueue.length) {
      catchUpQueue = [];
      catchUpIdx = 0;
      stampVersion(ctx.APP_VERSION);
      if (ctx && ctx.closeModal) ctx.closeModal();
      return false;
    }
    const nextEntry = catchUpIdx + 1 < catchUpQueue.length ? catchUpQueue[catchUpIdx + 1] : null;
    renderModalForEntry(catchUpQueue[catchUpIdx], {
      isCatchUp: true,
      idx: catchUpIdx,
      total: catchUpQueue.length,
      nextEntry
    });
    return true;
  }

  window.PURR_WHATS_NEW = {
    init(c) { ctx = c; },
    openWhatsNewModal,
    advanceWhatsNewCatchUp
  };
})();
