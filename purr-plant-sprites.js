// Purr-maculture v6.4.0-spring-mvp - Dedicated Rule-of-3 Plant, Herb & Group SVG Fallbacks
// Zero em dashes, zero en dashes, zero generic item_herb fallbacks
(function () {
  "use strict";

  const HERB_SPECS = {
    crop_plantain: { leaf: "#4d7c0f", vein: "#a3e635", accent: "#84cc16", kind: "rosette" },
    crop_chickweed: { leaf: "#22c55e", vein: "#dcfce7", accent: "#f8fafc", kind: "starbloom" },
    crop_nasturtium: { leaf: "#16a34a", vein: "#86efac", accent: "#f97316", kind: "bloom" },
    crop_marigold: { leaf: "#15803d", vein: "#4ade80", accent: "#f59e0b", kind: "bloom" },
    crop_kale: { leaf: "#0f766e", vein: "#5eead4", accent: "#115e59", kind: "frill" },
    crop_lettuce: { leaf: "#65a30d", vein: "#d9f99d", accent: "#84cc16", kind: "head" },
    crop_spinach: { leaf: "#166534", vein: "#86efac", accent: "#15803d", kind: "rosette" },
    crop_radish: { leaf: "#16a34a", vein: "#86efac", accent: "#e11d48", kind: "root" },
    crop_pea: { leaf: "#4ade80", vein: "#15803d", accent: "#fef9c3", kind: "vine" },
    crop_purslane: { leaf: "#65a30d", vein: "#bef264", accent: "#facc15", kind: "starbloom" },
    crop_burdock: { leaf: "#3f6212", vein: "#a3e635", accent: "#a855f7", kind: "rosette" },
    crop_dandelion: { leaf: "#15803d", vein: "#86efac", accent: "#facc15", kind: "bloom" },
    crop_yarrow: { leaf: "#4d7c0f", vein: "#bef264", accent: "#f8fafc", kind: "starbloom" },
    crop_creeping_charlie: { leaf: "#16a34a", vein: "#86efac", accent: "#8b5cf6", kind: "vine" },
    crop_clover: { leaf: "#16a34a", vein: "#86efac", accent: "#f472b6", kind: "starbloom" },
    crop_pole_bean: { leaf: "#16a34a", vein: "#86efac", accent: "#fef9c3", kind: "vine" },
    crop_bush_bean: { leaf: "#15803d", vein: "#86efac", accent: "#dcfce7", kind: "rosette" },
    crop_carrot: { leaf: "#16a34a", vein: "#86efac", accent: "#ea580c", kind: "root" },
    crop_thistle: { leaf: "#3f6212", vein: "#84cc16", accent: "#a855f7", kind: "bloom" },
    crop_sunflower: { leaf: "#15803d", vein: "#4ade80", accent: "#facc15", kind: "bloom" }
  };

  function wrap(key, body) {
    return `<svg viewBox="0 0 36 36" data-sprite-key="${String(key)}">${body}</svg>`;
  }

  function renderGroupIcon(key) {
    if (key === "group_browns") {
      return wrap(key,
        `<path d="M7 24 Q18 11 29 24 Z" fill="#92400e"/>` +
        `<path d="M9 21 L16 14 L22 21 Z" fill="#b45309"/>` +
        `<path d="M16 25 L26 20 L27 25 Z" fill="#d97706"/>` +
        `<line x1="8" y1="25" x2="21" y2="22" stroke="#451a03" stroke-width="2" stroke-linecap="round"/>`
      );
    }
    if (key === "group_greens") {
      return wrap(key,
        `<path d="M6 25 Q18 9 30 25 Z" fill="#15803d"/>` +
        `<path d="M10 22 Q18 14 26 22" fill="none" stroke="#86efac" stroke-width="1.6" stroke-linecap="round"/>` +
        `<circle cx="15" cy="18" r="2.2" fill="#4ade80"/>` +
        `<circle cx="21" cy="19" r="2" fill="#22c55e"/>`
      );
    }
    if (key === "group_herbs") {
      return wrap(key,
        `<path d="M18 29 L12 13" stroke="#15803d" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M18 29 L18 10" stroke="#166534" stroke-width="2" stroke-linecap="round"/>` +
        `<path d="M18 29 L24 13" stroke="#4d7c0f" stroke-width="2" stroke-linecap="round"/>` +
        `<circle cx="18" cy="10" r="3" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>` +
        `<circle cx="24" cy="13" r="2.8" fill="#8b5cf6"/>` +
        `<ellipse cx="12" cy="14" rx="3" ry="5" fill="#4ade80"/>` +
        `<rect x="14" y="23" width="8" height="2.4" rx="1" fill="#b45309"/>`
      );
    }
    return null;
  }

  function renderFallback(key) {
    const grp = renderGroupIcon(key);
    if (grp) return grp;
    const s = HERB_SPECS[key];
    if (!s) return null;
    if (s.kind === "root") {
      return wrap(key,
        `<ellipse cx="18" cy="24" rx="6" ry="5" fill="${s.accent}"/>` +
        `<path d="M18 29 L18 32" stroke="#e2e8f0" stroke-width="1.4" stroke-linecap="round"/>` +
        `<ellipse cx="13" cy="13" rx="4" ry="7" transform="rotate(-18 13 13)" fill="${s.leaf}"/>` +
        `<ellipse cx="23" cy="13" rx="4" ry="7" transform="rotate(18 23 13)" fill="${s.leaf}"/>`
      );
    }
    if (s.kind === "bloom") {
      return wrap(key,
        `<ellipse cx="13" cy="23" rx="5.5" ry="4" fill="${s.leaf}"/>` +
        `<ellipse cx="23" cy="23" rx="5.5" ry="4" fill="${s.leaf}"/>` +
        `<circle cx="18" cy="15" r="6" fill="${s.accent}"/>` +
        `<circle cx="18" cy="15" r="2.2" fill="#fef08a"/>`
      );
    }
    if (s.kind === "starbloom") {
      return wrap(key,
        `<circle cx="18" cy="20" r="8" fill="${s.leaf}"/>` +
        `<circle cx="14" cy="15" r="2.6" fill="${s.accent}"/>` +
        `<circle cx="22" cy="16" r="2.4" fill="${s.accent}"/>` +
        `<circle cx="18" cy="12" r="2.4" fill="${s.accent}"/>`
      );
    }
    if (s.kind === "vine") {
      return wrap(key,
        `<path d="M18 30 C12 24 24 18 18 8" fill="none" stroke="${s.leaf}" stroke-width="2.4" stroke-linecap="round"/>` +
        `<ellipse cx="13" cy="20" rx="4.2" ry="2.6" fill="${s.leaf}"/>` +
        `<ellipse cx="23" cy="15" rx="4.2" ry="2.6" fill="${s.leaf}"/>` +
        `<circle cx="21" cy="10" r="2.4" fill="${s.accent}"/>`
      );
    }
    if (s.kind === "head") {
      return wrap(key,
        `<circle cx="18" cy="19" r="9.5" fill="${s.leaf}"/>` +
        `<circle cx="18" cy="19" r="6" fill="${s.accent}"/>` +
        `<path d="M14 23 Q18 16 22 23" fill="none" stroke="${s.vein}" stroke-width="1.5"/>`
      );
    }
    if (s.kind === "frill") {
      return wrap(key,
        `<path d="M18 28 L18 18" stroke="${s.accent}" stroke-width="2.6"/>` +
        `<circle cx="11" cy="18" r="5" fill="${s.leaf}"/>` +
        `<circle cx="18" cy="12" r="5.5" fill="${s.leaf}"/>` +
        `<circle cx="25" cy="18" r="5" fill="${s.leaf}"/>` +
        `<path d="M11 18 L18 12 L25 18" fill="none" stroke="${s.vein}" stroke-width="1.2"/>`
      );
    }
    // rosette
    return wrap(key,
      `<ellipse cx="11" cy="21" rx="6" ry="3.2" transform="rotate(-24 11 21)" fill="${s.leaf}"/>` +
      `<ellipse cx="25" cy="21" rx="6" ry="3.2" transform="rotate(24 25 21)" fill="${s.leaf}"/>` +
      `<ellipse cx="18" cy="14" rx="4.5" ry="7" fill="${s.accent}"/>` +
      `<line x1="18" y1="26" x2="18" y2="11" stroke="${s.vein}" stroke-width="1.2"/>`
    );
  }

  window.PURR_PLANT_SPRITES = {
    HERB_SPECS,
    renderGroupIcon,
    renderFallback
  };
})();
