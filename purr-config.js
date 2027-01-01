// Purr-maculture v6.4.0-spring-mvp - Shared Config, Helpers, Single esc() & Lookup Tables
// Zero em dashes, zero en dashes, zero DOM mutations, TD-04 single-quote safe esc()
(function () {
  "use strict";

  const APP_VERSION = "6.5.0-spring-mvp";
  const APP_VERSION_SHORT = "6.5.0";
  const SCHEMA_VERSION = "6.5";
  const REGION_ID = "midwest-6a";
  const GLOBAL_MIN_CLAY_PCT = 15;
  const DAILY_FORAGE_CAP = 5;
  const MAX_CAT_STAMINA_CAP = 16;
  const STORAGE_KEY = "purrmaculture_save_v6";
  const STORAGE_REV_KEY = STORAGE_KEY + "_rev";
  const THEME_STORAGE_KEY = "purrmaculture_theme_mode";
  const THEME_MODES = [
    { id: "system", label: "System", icon: "system", hint: "Follow device" },
    { id: "light", label: "Light", icon: "sun", hint: "Warm paper" },
    { id: "dark", label: "Dark", icon: "moon", hint: "Cozy night" }
  ];
  const IDB_NAME = "PurrmacultureDB";
  const IDB_STORE = "saves";
  const IDB_TIMEOUT_MS = 200;

  // Configurable External & Playtest Flags (US-4.22, US-10.2, US-11.2, US-11.5)
  const ENABLE_PLAYTEST_MODAL = true;
  const PLAYTEST_EMAIL = "work.holbrook@gmail.com";
  const PLAYTEST_NOTEBOOK_URL = "https://notebook.google.com/notebook/a3837665-a995-40c8-99c1-faf7d1e937c2";
  const ROADMAP_WEBSITE_URL = "";
  const ENABLE_EXTERNAL_TIP_JAR = false;

  const SEASON_ORDER = ["Spring", "Summer", "Autumn", "Winter"];
  const SEASON_RANK = { Spring: 1, Summer: 2, Autumn: 3, Winter: 4 };
  const SEASON_ABBR = { Spring: "SPR", Summer: "SUM", Autumn: "AUT", Winter: "WIN" };

  // US-3.22: Flexible Fence Swap trade options (Dry Leaves default, alternates when leaves run low)
  const FENCE_SWAP_OPTIONS = [
    { id: "leaves", label: "2 Dry Leaves", qty: 2, itemIds: ["ITEM_LEAVES"] },
    { id: "herbs", label: "2 Wild Herbs", qty: 2, itemIds: ["ITEM_PLANTAIN", "ITEM_DANDELION", "ITEM_YARROW", "ITEM_CHICKWEED"] },
    { id: "greens", label: "2 Greens/Harvest", qty: 2, itemIds: ["ITEM_CLOVER", "ITEM_COMPOST_GREENS", "ITEM_KALE", "ITEM_DAIKON", "ITEM_TOMATO"] },
    { id: "ash", label: "1 Wood Ash", qty: 1, itemIds: ["ITEM_WOOD_ASH"] }
  ];

  const DOMAIN_PREFERRED_CAT = {
    plan: "CAT_HOPE",
    scout: "CAT_DORA",
    heavy: "CAT_TREEGLE",
    soil: "CAT_DOC"
  };

  // US-4.40: Declarative debuff remedy metadata (shared by dock, Stash, Crew & hints)
  const DEBUFF_REMEDIES = {
    tummy: {
      id: "tummy",
      name: "Upset Tummy",
      chipLabel: "Tummy",
      herbId: "ITEM_PLANTAIN",
      teaId: "ITEM_PLANTAIN_TEA",
      craftKind: "plantain",
      brewLabel: "Plantain Tea -> Cures Dora's Tummy",
      useLabel: "Plantain Tea -> Cures Dora's Tummy (+2⚡)",
      shortHint: "Brew & use Plantain Tea in Stash to cure (+2⚡).",
      hint: "Dora has an Upset Tummy (+1⚡ per action). Brew Plantain Tea (-1 Plantain) and use it in Stash to cure her (+2⚡)!"
    },
    giggles: {
      id: "giggles",
      name: "Catmint Giggles",
      chipLabel: "Giggles",
      herbId: "ITEM_YARROW",
      teaId: "ITEM_YARROW_TEA",
      craftKind: "yarrow",
      brewLabel: "Yarrow Tea -> Clears Catmint Giggles",
      useLabel: "Yarrow Tea -> Clears Catmint Giggles (+2⚡)",
      shortHint: "Brew & sip Yarrow Tea in Stash to clear (+2⚡).",
      hint: "Catmint Giggles may distract this cat (-1⚡). Brew Yarrow Tea (-1 Yarrow) and sip it in Stash to clear it (+2⚡)!"
    }
  };

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const roundInt = (v) => Math.round(Number(v) || 0);
  const roundOne = (v) => Math.round((Number(v) || 0) * 10) / 10;

  // TD-04: Single shared HTML escaping helper (escapes &, <, >, ", and ')
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getPlantPack(regionId = REGION_ID) {
    if (typeof window !== "undefined" && window.PURR_PLANT_REGIONS && window.PURR_PLANT_REGIONS[regionId]) {
      return window.PURR_PLANT_REGIONS[regionId];
    }
    return (typeof window !== "undefined" && window.PURR_PLANT_DATA) ? window.PURR_PLANT_DATA : null;
  }

  function ensurePackHelpers(pack) {
    const H = pack && pack.helpers ? pack.helpers : null;
    if (!H) return null;
    if (typeof H.isSlotExhausted !== "function") {
      H.isSlotExhausted = (plant, slot) => !!(
        plant && slot && plant.slot_type !== "SYSTEM" &&
        (Number(slot.harvests_this_cycle) || 0) >= (plant.max_harvests_per_cycle || 1)
      );
    }
    if (typeof H.getHarvestLabels !== "function") {
      H.getHarvestLabels = () => ({ primaryVerb: "Eat", seedVerb: "Seeds", actionLabel: "Harvest" });
    }
    return H;
  }

  function getSpringData() {
    return (typeof window !== "undefined" && window.PURR_SPRING_DATA) ? window.PURR_SPRING_DATA : null;
  }

  function getStoryExpansion() {
    return (typeof window !== "undefined" && window.PURR_SPRING_STORY_EXPANSION) ? window.PURR_SPRING_STORY_EXPANSION : null;
  }

  function getStoplightTier(metric, val) {
    const v = Number(val) || 0;
    if (metric === "water") {
      if (v >= 95) return { label: "Soaked", cls: "okay" };
      if (v > 82) return { label: "Too Wet", cls: "okay" };
      if (v >= 45) return { label: "Good", cls: "good" };
      if (v >= 28) return { label: "Thirsty", cls: "okay" };
      return { label: "Dry", cls: "bad" };
    }
    if (metric === "clay") {
      if (v <= 28) return { label: "Good", cls: "good" };
      if (v <= 45) return { label: "Okay", cls: "okay" };
      return { label: "Bad", cls: "bad" };
    }
    if (metric === "om") {
      if (v >= 45) return { label: "Good", cls: "good" };
      if (v >= 25) return { label: "Okay", cls: "okay" };
      return { label: "Bad", cls: "bad" };
    }
    if (v >= 50) return { label: "Good", cls: "good" };
    if (v >= 30) return { label: "Okay", cls: "okay" };
    return { label: "Bad", cls: "bad" };
  }

  function formatItemName(itemId) {
    return String(itemId || "").replace(/^ITEM_/, "").replace(/_/g, " ")
      .toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  function getRemedyById(id) {
    return DEBUFF_REMEDIES[id] || null;
  }

  // Extensible bed upgrade display labels shared across Plots UI and modals
  const BED_UPGRADE_LABELS = {
    cold_frame: "Cold Frame",
    trellis: "Trellis",
    shade_cloth: "Shade Cloth",
    drip_line: "Drip Line"
  };

  // US-4.53: Strictly player-facing release notes (zero internal IDs, filenames, or dev jargon)
  const RELEASE_NOTES = {
    "6.5.0-spring-mvp": {
      version: "6.5.0",
      title: "What's New in v6.5.0",
      subtitle: "Cat Crew Customizer, Multi-Day Compost & New Art",
      highlights: [
        {
          iconType: "sprite",
          iconKey: "cat_hope",
          title: "Customize Your Cats",
          blurb: "Pick names, pronouns, and coats anytime (thanks, Jeremy Porter!)."
        },
        {
          iconType: "sprite",
          iconKey: "station_compost_bin",
          title: "1 to 3 Day Compost Curing",
          blurb: "Larger balanced batches yield more and take longer to cure."
        },
        {
          iconType: "sprite",
          iconKey: "crop_pole_bean",
          title: "Climbing Pole Beans",
          blurb: "A new warm-season bean joins your Spring garden seed catalog."
        },
        {
          iconType: "sprite",
          iconKey: "bed_cold_frame",
          title: "Illustrated Beds & Stations",
          blurb: "New hand-inked beds, weeds, salvage tools, and sunlit intro scenes."
        },
        {
          iconType: "sprite",
          iconKey: "station_bird_feeder",
          title: "Parchment Morning Dispatch",
          blurb: "Wake up to a warm paper-style morning note with your daily chores."
        }
      ]
    },
    "6.4.0-spring-mvp": {
      version: "6.4.0",
      title: "What's New in v6.4.0",
      subtitle: "Graded Compost, Forage Caps & Fresh Art",
      highlights: [
        {
          iconType: "sprite",
          iconKey: "group_browns",
          title: "Custom Compost & Grades",
          blurb: "Mix Greens and Browns to craft Low, Good, or Rich Compost."
        },
        {
          iconType: "sprite",
          iconKey: "group_greens",
          title: "Scannable Morning Digest",
          blurb: "Gather ready compost inline and spot grouped ready beds fast."
        },
        {
          iconType: "sprite",
          iconKey: "cat_dora",
          title: "Beyond-the-Yard Caps",
          blurb: "Near trips start at 3/day (up to 5); deep outings 1/day."
        },
        {
          iconType: "sprite",
          iconKey: "group_herbs",
          title: "Fresh Spring Artwork",
          blurb: "New hand-inked pictures for herbs, crops, soil mounds, and bundles."
        },
        {
          iconType: "sprite",
          iconKey: "cat_hope",
          title: "Human Art & Plant Ideas",
          blurb: "Share hand-drawn art or plant ideas! See Playtesting notes."
        }
      ]
    },
    "6.3.1-spring-mvp": {
      version: "6.3.1",
      title: "What's New in v6.3.1",
      subtitle: "Upgradable Beds & Early-Spring Pacing",
      highlights: [
        {
          iconType: "sprite",
          iconKey: "cold_frame",
          title: "Upgradable Beds 1-5",
          blurb: "Every bed now shows clean upgrade badges when covered."
        },
        {
          iconType: "sprite",
          iconKey: "item_window_pane",
          title: "Day 1 Glass Tutorial",
          blurb: "Rebuild Bed 1 and scout a window pane with Treegle."
        },
        {
          iconType: "sprite",
          iconKey: "crop_tomato",
          title: "Warm Cold-Frame Seeds",
          blurb: "Find cozy warm crop choices for your covered beds."
        },
        {
          iconType: "sprite",
          iconKey: "cat_hope",
          title: "Calmer Story Pacing",
          blurb: "One big story beat per day gives your crew breathing room."
        }
      ]
    },
    "6.3.0-spring-mvp": {
      version: "6.3.0",
      title: "What's New in v6.3.0",
      subtitle: "Plots, Skill Choice & Cozy Polish",
      highlights: [
        {
          iconType: "sprite",
          iconKey: "cat_hope",
          title: "Hope's New Skill Choice",
          blurb: "Unlock a handy garden upgrade once all five beds grow!"
        },
        {
          iconType: "sprite",
          iconKey: "crop_kale",
          title: "Faster Bed Tapping",
          blurb: "Plant, weed, or tend crops right from closed beds."
        },
        {
          iconType: "micro",
          iconKey: "chop_clippers",
          title: "Clearer Garden Cues",
          blurb: "Spot chop-ready plants, water bonuses, and resting cats fast."
        },
        {
          iconType: "micro",
          iconKey: "soil",
          title: "Quick Bedtime Jumps",
          blurb: "Jump straight from Wet Food reminders to waiting chores."
        }
      ],
      details: {
        updates: [
          "Hope's Late-Spring Skill Choice: Once Beds 1 to 5 are open, planted, and each harvested at least once on Days 10 to 12, choose a team-wide upgrade! Pick Quick Harvest (1-tap harvest or chop on closed beds) or Bulk Bed Actions (Harvest All & Chop & Drop All inside open beds, saving 1 energy when tending 4+ plants at once). Hope also gains +2 Max Energy.",
          "Interactive Collapsed Beds: Tap any empty spot, crop, or leftover weed pill right on a closed garden bed without needing to open the bed first.",
          "Compact Resource & Live Energy Badges: Action buttons now show clean icon counters and live cat-adjusted energy costs that update as you switch cats.",
          "Clearer Cat Dock Energy States: When your selected cat is at 0 energy, their dock card highlights in red while available crew members show a calm green outline.",
          "Clippers Chop Cue: Finished plants now display a friendly Chop label with a pruning clippers icon and soft amber border, plus a small blue droplet cue when flowering crops enjoy a watering bonus.",
          "One-Tap End-of-Day Jump Links: The Wet Food confirmation list now includes direct jump buttons to take you straight to the exact waiting bed or yard task.",
          "Clear Soil Prep Beds & Auto-Snap: Freshly sorted beds show a calm Soil Prep - Plant Tomorrow state, and switching to Plots gently opens the next bed that needs attention."
        ],
        fixes: "Improved first-bed guide reliability, natural Chippy visit spacing, cleaner Primary Seed Picker recommendations, and fuller playtest summary exports.",
        comingNext: [
          "Interactive Greens & Browns Compost Mixer",
          "3-Tier Harvest Quality",
          "Dedicated Plant & Herb Sprites",
          "Scannable Morning Digest"
        ]
      }
    }
  };

  // Ordered oldest -> newest release registry for returning-player catch-up & archive switcher
  const RELEASE_NOTES_LIST = [
    Object.assign({ id: "6.3.0-spring-mvp", anchorId: "v6-3-0" }, RELEASE_NOTES["6.3.0-spring-mvp"]),
    Object.assign({ id: "6.3.1-spring-mvp", anchorId: "v6-3-1" }, RELEASE_NOTES["6.3.1-spring-mvp"]),
    Object.assign({ id: "6.4.0-spring-mvp", anchorId: "v6-4-0" }, RELEASE_NOTES["6.4.0-spring-mvp"]),
    Object.assign({ id: "6.5.0-spring-mvp", anchorId: "v6-5-0" }, RELEASE_NOTES["6.5.0-spring-mvp"])
  ];

  // SemVer comparator: compares numeric major.minor.patch; pre-release suffixes (e.g. 6.2.0-c2b) rank older than clean releases
  function compareVersions(a, b) {
    const parse = (raw) => {
      const s = String(raw || "").trim().replace(/^v/i, "").replace(/-spring-mvp$/i, "");
      if (!s) return { nums: [0, 0, 0], pre: "0" };
      const [core, pre = ""] = s.split("-", 2);
      const parts = core.split(".").map((n) => parseInt(n, 10) || 0);
      while (parts.length < 3) parts.push(0);
      return { nums: parts.slice(0, 3), pre };
    };
    const pa = parse(a);
    const pb = parse(b);
    for (let i = 0; i < 3; i += 1) {
      if (pa.nums[i] !== pb.nums[i]) return pa.nums[i] < pb.nums[i] ? -1 : 1;
    }
    if (pa.pre === pb.pre) return 0;
    if (!pa.pre && pb.pre) return 1;
    if (pa.pre && !pb.pre) return -1;
    return pa.pre < pb.pre ? -1 : 1;
  }

  // Returns ordered missed releases strictly newer than lastSeenVersion (capped to most recent 3)
  function getMissedReleases(lastSeenVersion) {
    const last = String(lastSeenVersion || "").trim();
    const missed = !last
      ? RELEASE_NOTES_LIST.slice()
      : RELEASE_NOTES_LIST.filter((r) => compareVersions(r.version, last) > 0);
    return missed.length > 3 ? missed.slice(missed.length - 3) : missed;
  }

  const PLANT_LABEL_OVERRIDES = {
    CROP_YARROW: "Yarrow"
  };

  function getPlantDisplayLabel(plant, fallback = "") {
    if (!plant) return String(fallback || "");
    if (plant.crop_id && PLANT_LABEL_OVERRIDES[plant.crop_id]) {
      return PLANT_LABEL_OVERRIDES[plant.crop_id];
    }
    return String(plant.label || plant.name || fallback || "");
  }

  window.PURR_CONFIG = {
    APP_VERSION,
    APP_VERSION_SHORT,
    SCHEMA_VERSION,
    REGION_ID,
    GLOBAL_MIN_CLAY_PCT,
    DAILY_FORAGE_CAP,
    MAX_CAT_STAMINA_CAP,
    STORAGE_KEY,
    STORAGE_REV_KEY,
    THEME_STORAGE_KEY,
    THEME_MODES,
    IDB_NAME,
    IDB_STORE,
    IDB_TIMEOUT_MS,
    ENABLE_PLAYTEST_MODAL,
    PLAYTEST_EMAIL,
    PLAYTEST_NOTEBOOK_URL,
    ROADMAP_WEBSITE_URL,
    ENABLE_EXTERNAL_TIP_JAR,
    SEASON_ORDER,
    SEASON_RANK,
    SEASON_ABBR,
    FENCE_SWAP_OPTIONS,
    DOMAIN_PREFERRED_CAT,
    DEBUFF_REMEDIES,
    BED_UPGRADE_LABELS,
    PLANT_LABEL_OVERRIDES,
    getPlantDisplayLabel,
    RELEASE_NOTES,
    RELEASE_NOTES_LIST,
    compareVersions,
    getMissedReleases,
    clamp,
    roundInt,
    roundOne,
    esc,
    getPlantPack,
    ensurePackHelpers,
    getSpringData,
    getStoryExpansion,
    getStoplightTier,
    formatItemName,
    getRemedyById
  };
})();
