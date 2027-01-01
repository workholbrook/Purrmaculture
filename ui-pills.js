// Purr-maculture v6.2.0-c2b-spring-mvp - Shared Rule-of-3 Icon & Shorthand Pill Helper (US-4.18)
// Zero em dashes, zero en dashes, zero inline styles, compact micro-SVG labels for 360px phones
(function () {
  "use strict";

  let ctx = null;

  const PILL_TONE_ICON = {
    window: "cal",
    cf: "cf",
    synergy: "plus",
    clash: "warn",
    soil: "soil",
    fam: "fam",
    crowd: "crowd",
    info: "spark"
  };

  function shortSeasonRange(raw) {
    const abbr = (ctx && ctx.SEASON_ABBR) || { Spring: "SPR", Summer: "SUM", Autumn: "AUT", Winter: "WIN" };
    let text = String(raw || "").trim();
    for (const [full, code] of Object.entries(abbr)) {
      text = text.replace(new RegExp(full, "gi"), code);
    }
    text = text.replace(/\bDay\s*/gi, "D").replace(/\s+to\s+/gi, "-").replace(/\s*,\s*/g, "/");
    return text.replace(/\s+/g, " ").trim();
  }

  function shortCropName(raw) {
    let text = String(raw || "").trim()
      .replace(/^Helps\s+/i, "")
      .replace(/^Bad\s+Neighbor\s+(?:with\s+)?/i, "")
      .replace(/^Protects\s+/i, "")
      .replace(/^Clashes\s+(?:with\s+)?/i, "")
      .replace(/\s*\([^)]*\)\s*/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const parts = text.split(" ");
    if (parts.length > 2 || text.length > 14) {
      return parts[0].slice(0, 12);
    }
    return text;
  }

  function renderPill(kind, tone, label, iconKey = "", title = "") {
    const esc = ctx.esc;
    const iKey = iconKey || PILL_TONE_ICON[kind] || "spark";
    const iconHtml = ctx.getMicroIconSvg ? ctx.getMicroIconSvg(iKey) : "";
    const titleAttr = title ? ` title="${esc(title)}"` : "";
    return `<span class="badge micro-pill ${esc(tone)}" data-pill-kind="${esc(kind)}"${titleAttr}>${iconHtml}<span>${esc(label)}</span></span>`;
  }

  function renderWindowPill(winObj, fallbackRange = "") {
    if (!winObj) {
      const txt = fallbackRange ? shortSeasonRange(fallbackRange) : "Forage";
      return renderPill("window", "neutral", txt, "cal", fallbackRange || "Seasonal forage");
    }
    const range = shortSeasonRange(winObj.rangeText || winObj.label || "");
    if (winObj.isColdFrameBoost) {
      const lbl = range ? `CF ${range}` : "CF Early";
      return renderPill("cf", "blue", lbl, "cf", winObj.label);
    }
    if (winObj.state === "IDEAL") {
      return renderPill("window", "green", range || "Now", "cal", winObj.label);
    }
    if (winObj.state === "BEFORE") {
      return renderPill("window", "blue", range ? `Early ${range}` : "Early", "cal", winObj.label);
    }
    return renderPill("window", "amber", range ? `Late ${range}` : "Late", "cal", winObj.label);
  }

  function renderGuildPill(type, rawLabel) {
    const isGood = type === "synergy" || type === "SYNERGY";
    const name = shortCropName(rawLabel);
    if (isGood) {
      return renderPill("synergy", "green", `+${name}`, "plus", rawLabel);
    }
    return renderPill("clash", "red", `!${name}`, "warn", rawLabel);
  }

  function renderEfficiencyPill(badge) {
    if (!badge || !badge.text) return "";
    const txt = String(badge.text);
    if (/crowd/i.test(txt)) return renderPill("crowd", "red", "Crowds", "crowd", txt);
    if (/soil\s*builder/i.test(txt)) return renderPill("soil", "green", "Soil+", "soil", txt);
    if (/low\s*yield/i.test(txt)) return renderPill("info", "amber", "Low Fit", "warn", txt);
    if (/companion/i.test(txt)) return renderPill("info", "neutral", "Helper", "spark", txt);
    return renderPill("info", badge.tone === "good" ? "green" : badge.tone === "red" ? "red" : badge.tone === "warn" ? "amber" : "neutral", txt, "spark", txt);
  }

  function renderRotationPill(rotation) {
    if (!rotation || rotation.status === "NEUTRAL") return "";
    if (rotation.status === "BONUS") {
      return renderPill("soil", "green", "Soil+", "soil", rotation.note || "Rotation bonus (+6 N)");
    }
    return renderPill("fam", "amber", "Same Fam", "fam", rotation.note || "Same plant family as last crop");
  }

  function renderCrowdPill() {
    return renderPill("crowd", "red", "Crowds", "crowd", "Main crop in a Companion spot crowds the bed");
  }

  function renderPillLegend() {
    const rows = [
      [renderWindowPill({ state: "IDEAL", rangeText: "SPR D6-14", label: "Ideal window" }), "Best season & day range"],
      [renderGuildPill("synergy", "Helps Kale"), "Good neighbor pair"],
      [renderGuildPill("clash", "Bad Neighbor with Fennel"), "Clashing neighbor pair"],
      [renderPill("soil", "green", "Soil+", "soil"), "Rotation boost or soil builder"],
      [renderPill("fam", "amber", "Same Fam", "fam"), "Same family as previous crop"],
      [renderCrowdPill(), "Main crop crowding helper spot"]
    ];
    return `<div class="pill-legend">${rows.map(([p, desc]) => `<div class="pill-legend-row">${p}<span>${ctx.esc(desc)}</span></div>`).join("")}</div>`;
  }

  // US-4.45: Rule-of-3 compact button label formatter: e.g. "Mulch · -1 [leaf] (77) · 1⚡"
  function formatActionCost(opts) {
    const o = opts || {};
    const esc = ctx.esc;
    const parts = [];
    if (o.label) parts.push(esc(o.label));
    if (o.resIcon && o.resQty > 0) {
      const iconHtml = ctx.renderResIcon ? ctx.renderResIcon(o.resIcon) : "";
      const qtyPart = typeof o.haveQty === "number" ? ` (${o.haveQty})` : "";
      parts.push(`<span class="btn-cost-res">-${o.resQty} ${iconHtml}${qtyPart}</span>`);
    } else if (o.resText) {
      parts.push(esc(o.resText));
    }
    if (typeof o.energyDelta === "number" && o.energyDelta > 0) {
      parts.push(`+${o.energyDelta}⚡`);
    } else if (typeof o.energyCost === "number" && o.energyCost > 0) {
      parts.push(`${o.energyCost}⚡`);
    }
    return parts.join(" &middot; ");
  }

  // v6.5.0a: 2-row visual Weather Bar block (no literal "Weather:" prefix)
  function formatWeatherBlock(opts) {
    const o = opts || {};
    const esc = ctx.esc;
    const headline = String(o.headline || "");
    const wxKey = String(o.weatherKey || "");
    const sun = String(o.sun || "7");
    const rain = String(o.rain || "0");
    const frostActive = !!o.frostActive;
    const tempMatch = headline.match(/\b(\d+F)\b/i);
    const tempTxt = tempMatch ? tempMatch[1] : "";
    const condTxt = headline.replace(/\b\d+F\b\s*[\u00B7\-]*\s*/i, "").trim() || headline;
    const skyKey = ctx.getWeatherSpriteKey ? ctx.getWeatherSpriteKey(wxKey, headline) : "wx_sunny_morning";
    const birdHtml = `<span class="wx-bird-portrait">${ctx.getSpriteSvg(o.birdKey || "bird_chickadee")}</span>`;
    const skyHtml = `<span class="wx-sky-icon">${ctx.getSpriteSvg(skyKey)}</span>`;
    const sunIcon = `<span class="wx-metric-icon">${ctx.getSpriteSvg("wx_sun_hours")}</span>`;
    const dropIcon = `<span class="wx-metric-icon">${ctx.getSpriteSvg("ui_water_drop")}</span>`;
    const frostPill = frostActive
      ? `<span class="wx-pill wx-pill--frost"><span class="wx-metric-icon">${ctx.getSpriteSvg("wx_frost")}</span>Frost</span>`
      : "";
    return `
      <div class="tip-banner wx-visual-bar">
        ${birdHtml}
        <div class="wx-info-col">
          <div class="wx-row-top">${skyHtml}${tempTxt ? `<strong class="wx-temp">${esc(tempTxt)}</strong>` : ""}<span class="wx-cond">${esc(condTxt)}</span></div>
          <div class="wx-row-pills"><span class="wx-pill">${sunIcon}${esc(sun)}h</span><span class="wx-pill wx-pill--rain">${dropIcon}+${esc(rain)}%</span>${frostPill}</div>
        </div>
      </div>
    `;
  }

  // v6.5.0a: Count-free visual bed action tile (>= 44px touch target, muted red empty state)
  function renderBedActionTile(opts) {
    const o = opts || {};
    const esc = ctx.esc;
    const isEmpty = !!o.isEmpty;
    const isDisabled = !!o.disabled || isEmpty;
    const cls = [
      "bed-action-tile",
      o.kind ? `bed-action-tile--${esc(o.kind)}` : "",
      isEmpty ? "bed-action-btn--empty" : "",
      o.isSoaked ? "bed-action-btn--soaked" : ""
    ].filter(Boolean).join(" ");
    const iconHtml = o.iconHtml || (o.iconKey && ctx.getSpriteSvg ? ctx.getSpriteSvg(o.iconKey) : "");
    const costHtml = o.isSoaked
      ? `<span class="bat-cost">Full</span>`
      : `<span class="bat-cost">${esc(o.cost)}⚡</span>`;
    return `<button type="button" class="${cls}" data-action="apply-plot-action" data-plot-id="${esc(o.plotId)}" data-kind="${esc(o.kind)}" aria-label="${esc(o.ariaLabel || o.label)}" title="${esc(o.title || o.ariaLabel || o.label)}" ${isDisabled ? "disabled" : ""}><span class="bat-icon">${iconHtml}</span><span class="bat-lbl">${esc(o.label)}</span>${costHtml}</button>`;
  }

  window.PURR_UI_PILLS = {
    init(c) { ctx = c; },
    shortSeasonRange,
    shortCropName,
    renderPill,
    renderWindowPill,
    renderGuildPill,
    renderEfficiencyPill,
    renderRotationPill,
    renderCrowdPill,
    renderPillLegend,
    formatActionCost,
    formatWeatherBlock,
    renderBedActionTile
  };
})();
