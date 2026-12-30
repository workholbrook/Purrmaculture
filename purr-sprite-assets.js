(function () {
  "use strict";

  const SPRITE_FILES = Object.create(null);
  const SPRITE_ALIASES = {
    bird_blue_jay: "bird_bluejay",
    critter_chipmunk: "critter_chipmunk_alert",
    critter_squirrel: "critter_squirrel_sit",
    critter_turtle: "critter_box_turtle"
  };

  let assetVersion = "";
  let listenersBound = false;
  let wrappedGetSpriteSvg = false;
  let escFn = (v) => String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  // Capture-phase listeners swap to inline SVG fallback with zero inline on* handlers.
  function bindImageListeners() {
    if (listenersBound || typeof document === "undefined") return;
    listenersBound = true;
    document.addEventListener("error", (evt) => {
      const img = evt.target;
      if (!img || img.tagName !== "IMG" || !img.classList.contains("purr-sprite-img")) return;
      img.setAttribute("hidden", "");
      const wrap = img.closest(".purr-sprite-wrap");
      if (wrap) wrap.classList.add("is-fallback");
    }, true);
    document.addEventListener("load", (evt) => {
      const img = evt.target;
      if (!img || img.tagName !== "IMG" || !img.classList.contains("purr-sprite-img")) return;
      const wrap = img.closest(".purr-sprite-wrap");
      if (wrap) wrap.classList.add("is-loaded");
    }, true);
  }

  function resolveKey(key) {
    const raw = String(key || "");
    if (SPRITE_FILES[raw]) return raw;
    const aliased = SPRITE_ALIASES[raw];
    return aliased && SPRITE_FILES[aliased] ? aliased : "";
  }

  function registerAtlas(atlas) {
    if (!atlas || typeof atlas !== "object") return 0;
    if (atlas.aliases && typeof atlas.aliases === "object") {
      Object.assign(SPRITE_ALIASES, atlas.aliases);
    }
    if (!assetVersion && atlas.cache_version) {
      assetVersion = String(atlas.cache_version);
    }
    let count = 0;
    for (const s of (atlas.sprites || [])) {
      if (s && s.sprite_key && s.file) {
        SPRITE_FILES[s.sprite_key] = s.file;
        count++;
      }
    }
    return count;
  }

  async function loadAtlas(url) {
    if (typeof fetch !== "function") return 0;
    try {
      const res = await fetch(url);
      if (!res.ok) return 0;
      const atlas = await res.json();
      return registerAtlas(atlas);
    } catch (_err) {
      return 0;
    }
  }

  function buildSpriteHtml(key, fallbackSvg) {
    const resolved = resolveKey(key);
    if (!resolved) return fallbackSvg;
    const baseSrc = SPRITE_FILES[resolved];
    const src = assetVersion ? `${baseSrc}?v=${encodeURIComponent(assetVersion)}` : baseSrc;
    return `<span class="purr-sprite-wrap" data-sprite-key="${escFn(key)}"><img class="purr-sprite-img" src="${escFn(src)}" alt="" loading="lazy" decoding="async"/><span class="purr-sprite-fallback" aria-hidden="true">${fallbackSvg}</span></span>`;
  }

  // Non-destructive hook around existing PURR_SPRITES.getSpriteSvg so SVG fallback stays intact.
  function attach(opts) {
    const o = opts || {};
    if (typeof o.esc === "function") escFn = o.esc;
    if (o.version) assetVersion = String(o.version);
    bindImageListeners();

    const target = o.sprites || (typeof window !== "undefined" ? window.PURR_SPRITES : null);
    if (target && typeof target.getSpriteSvg === "function" && !wrappedGetSpriteSvg) {
      const origGetSpriteSvg = target.getSpriteSvg.bind(target);
      target.getSpriteSvg = (key) => buildSpriteHtml(key, origGetSpriteSvg(key));
      wrappedGetSpriteSvg = true;
    }
    return target;
  }

  if (typeof window !== "undefined") {
    window.PURR_SPRITE_ASSETS = {
      attach,
      registerAtlas,
      loadAtlas,
      resolveKey,
      buildSpriteHtml
    };
  }
})();
