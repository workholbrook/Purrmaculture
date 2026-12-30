import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const ROWS = 4;
const COLS = 4;

const SPRITE_META = [
  { key: 'bird_cardinal', row: 0, col: 0, ax: 0.5, ay: 1.0, tags: ['bird', 'cardinal', 'weather'], check: true, reason: 'Verify bottom-center perch anchor offset.' },
  { key: 'bird_chickadee', row: 0, col: 1, ax: 0.5, ay: 1.0, tags: ['bird', 'chickadee', 'weather'], check: true, reason: 'Verify white cheek and belly stayed opaque.' },
  { key: 'bird_goldfinch', row: 0, col: 2, ax: 0.5, ay: 1.0, tags: ['bird', 'goldfinch', 'weather'], check: true, reason: 'Inspect fine dandelion seedhead wisps on checkerboard.' },
  { key: 'bird_bluejay', row: 0, col: 3, ax: 0.5, ay: 1.0, tags: ['bird', 'bluejay', 'weather'], check: true, reason: 'Confirm clean seam above critter_chipmunk_log ears.' },
  { key: 'critter_chipmunk_alert', row: 1, col: 0, ax: 0.5, ay: 1.0, tags: ['chipmunk', 'yard_critter'], check: false, reason: 'Check whiskers and cream chest.' },
  { key: 'critter_chipmunk_forage', row: 1, col: 1, ax: 0.5, ay: 1.0, tags: ['chipmunk', 'forage', 'yard_critter'], check: true, reason: 'Confirm scattered seeds and leaves were retained.' },
  { key: 'critter_chipmunk_run', row: 1, col: 2, ax: 0.5, ay: 1.0, tags: ['chipmunk', 'run', 'yard_critter'], check: true, reason: 'Check wide horizontal tail margin.' },
  { key: 'critter_chipmunk_log', row: 1, col: 3, ax: 0.5, ay: 1.0, tags: ['chipmunk', 'log', 'yard_critter'], check: true, reason: 'Verify no bleed from bird_bluejay tail.' },
  { key: 'critter_squirrel_sit', row: 2, col: 0, ax: 0.5, ay: 1.0, tags: ['squirrel', 'yard_critter'], check: false, reason: 'Check bottom grass blades.' },
  { key: 'critter_squirrel_forage', row: 2, col: 1, ax: 0.5, ay: 1.0, tags: ['squirrel', 'forage', 'yard_critter'], check: true, reason: 'Confirm scattered crumbs and leaves were retained.' },
  { key: 'critter_squirrel_leap', row: 2, col: 2, ax: 0.5, ay: 0.5, tags: ['squirrel', 'leap', 'yard_critter'], check: true, reason: 'Widest pose; uses center pivot.' },
  { key: 'critter_squirrel_acorn', row: 2, col: 3, ax: 0.5, ay: 1.0, tags: ['squirrel', 'acorn', 'yard_critter'], check: false, reason: 'Clean margins.' },
  { key: 'critter_rabbit', row: 3, col: 0, ax: 0.5, ay: 1.0, tags: ['rabbit', 'yard_critter'], check: true, reason: 'Verify white tail stayed opaque.' },
  { key: 'bird_mourning_dove', row: 3, col: 1, ax: 0.5, ay: 1.0, tags: ['bird', 'dove', 'yard_critter'], check: false, reason: 'Clean margins.' },
  { key: 'critter_toad', row: 3, col: 2, ax: 0.5, ay: 1.0, tags: ['toad', 'amphibian', 'yard_critter'], check: false, reason: 'Clean margins.' },
  { key: 'critter_box_turtle', row: 3, col: 3, ax: 0.5, ay: 1.0, tags: ['turtle', 'reptile', 'yard_critter'], check: false, reason: 'Clean margins.' }
];

// Maps legacy PM sprite keys in spring-data.js / purr-sprites.js to default poses on this sheet.
const KEY_ALIASES = {
  bird_blue_jay: 'bird_bluejay',
  critter_chipmunk: 'critter_chipmunk_alert',
  critter_squirrel: 'critter_squirrel_sit',
  critter_turtle: 'critter_box_turtle'
};

function toRelPosix(p) {
  const clean = path.posix.normalize(String(p || '.').replace(/\\/g, '/'));
  if (clean.startsWith('./') || clean.startsWith('../') || clean.startsWith('/')) return clean;
  return `./${clean}`;
}

function joinRelPosix(dir, file) {
  return toRelPosix(path.posix.join(String(dir || '.').replace(/\\/g, '/'), file));
}

function parseArgs(argv) {
  const opts = {
    input: './assets/raw/yard-critters-4x4.png',
    out: './assets/sprites',
    atlas: './assets/sprites/atlas.yard-critters.json',
    cacheV: '631',
    pad: 4,
    quality: 90,
    whiteTol: 18,
    feather: 30,
    minAlpha: 10,
    minArea: 2
  };
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i];
    const v = argv[i + 1];
    if (!v) break;
    if (k === '--input') opts.input = v;
    else if (k === '--out') opts.out = v;
    else if (k === '--atlas') opts.atlas = v;
    else if (k === '--cache-v') opts.cacheV = String(v).replace(/^\?v=/, '');
    else if (k === '--pad') opts.pad = Math.max(0, Number(v) | 0);
    else if (k === '--quality') opts.quality = Math.min(100, Math.max(1, Number(v) | 0));
    else if (k === '--white-tol') opts.whiteTol = Number(v);
    else if (k === '--feather') opts.feather = Number(v);
    else if (k === '--min-alpha') opts.minAlpha = Number(v) | 0;
    else if (k === '--min-area') opts.minArea = Math.max(1, Number(v) | 0);
  }
  return opts;
}

function detectRealAlpha(data, width, height) {
  let edgeTrans = 0;
  let edgeTotal = 0;
  let anyTrans = 0;
  const total = width * height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a < 250) anyTrans++;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        edgeTotal++;
        if (a < 250) edgeTrans++;
      }
    }
  }
  return edgeTrans / edgeTotal > 0.05 || anyTrans / total > 0.02;
}

function isNearWhite(r, g, b, tol) {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  return 255 - minC <= tol && maxC - minC <= Math.max(12, tol * 0.8);
}

// Outer-edge BFS flood-fill keeps enclosed whites (bellies, dandelion fluff, tail) intact.
function removeOuterWhiteBackground(data, width, height, whiteTol, feather) {
  const total = width * height;
  const bg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * width + x;
    if (bg[idx]) return;
    const o = idx * 4;
    if (isNearWhite(data[o], data[o + 1], data[o + 2], whiteTol)) {
      bg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < width; x++) {
    trySeed(x, 0);
    trySeed(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    trySeed(0, y);
    trySeed(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < width ? idx + 1 : -1,
      y > 0 ? idx - width : -1,
      y + 1 < height ? idx + width : -1
    ];
    for (let i = 0; i < 4; i++) {
      const n = neighbors[i];
      if (n < 0 || bg[n]) continue;
      const o = n * 4;
      if (isNearWhite(data[o], data[o + 1], data[o + 2], whiteTol)) {
        bg[n] = 1;
        queue[tail++] = n;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    if (bg[i]) data[i * 4 + 3] = 0;
  }

  // Gentle 1-pixel edge de-halo on neutral light pixels touching removed background.
  const limit = whiteTol + feather;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (bg[idx]) continue;
      const touchesBg =
        (x > 0 && bg[idx - 1]) ||
        (x + 1 < width && bg[idx + 1]) ||
        (y > 0 && bg[idx - width]) ||
        (y + 1 < height && bg[idx + width]);
      if (!touchesBg) continue;
      const o = idx * 4;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      const dist = 255 - minC;
      const chroma = maxC - minC;
      if (dist <= limit && chroma <= 18) {
        const t = Math.max(0.08, Math.min(1, (dist - whiteTol) / Math.max(1, feather)));
        data[o + 3] = Math.round(data[o + 3] * t);
        data[o] = Math.max(0, Math.min(255, Math.round((r - 255 * (1 - t)) / t)));
        data[o + 1] = Math.max(0, Math.min(255, Math.round((g - 255 * (1 - t)) / t)));
        data[o + 2] = Math.max(0, Math.min(255, Math.round((b - 255 * (1 - t)) / t)));
      }
    }
  }
}

function findComponents(data, width, height, minAlpha) {
  const total = width * height;
  const labels = new Int32Array(total).fill(-1);
  const queue = new Int32Array(total);
  const comps = [];
  let totalInk = 0;

  for (let start = 0; start < total; start++) {
    if (labels[start] !== -1 || data[start * 4 + 3] < minAlpha) continue;
    const id = comps.length;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    labels[start] = id;

    let area = 0;
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    let sumX = 0;
    let sumY = 0;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;
      area++;
      sumX += x;
      sumY += y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const n = ny * width + nx;
          if (labels[n] === -1 && data[n * 4 + 3] >= minAlpha) {
            labels[n] = id;
            queue[tail++] = n;
          }
        }
      }
    }

    totalInk += area;
    comps.push({ id, area, minX, maxX, minY, maxY, cx: sumX / area, cy: sumY / area, cell: -1 });
  }
  return { labels, comps, totalInk };
}

function bboxDistance(a, b) {
  const dx = Math.max(0, a.minX - b.maxX, b.minX - a.maxX);
  const dy = Math.max(0, a.minY - b.maxY, b.minY - a.maxY);
  return Math.hypot(dx, dy);
}

// Assigns 16 primary bodies first, then attaches detached seeds, leaves, and wisps to nearest body.
function assignComponentsToCells(comps, totalInk, width, height, minArea) {
  const cellW = width / COLS;
  const cellH = height / ROWS;
  const minPrimaryArea = Math.max(150, totalInk * 0.008);
  const primaryPool = comps.filter((c) => c.area >= minPrimaryArea);
  const pool = primaryPool.length >= SPRITE_META.length ? primaryPool : comps;
  const used = new Set();
  const cellBoxes = new Array(SPRITE_META.length).fill(null);

  for (let i = 0; i < SPRITE_META.length; i++) {
    const meta = SPRITE_META[i];
    const targetX = (meta.col + 0.5) * cellW;
    const targetY = (meta.row + 0.5) * cellH;
    let best = null;
    let bestScore = Infinity;
    for (const c of pool) {
      if (used.has(c.id)) continue;
      const dx = (c.cx - targetX) / cellW;
      const dy = (c.cy - targetY) / cellH;
      const score = Math.hypot(dx, dy);
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (!best) throw new Error(`Missing component for cell ${meta.key}`);
    used.add(best.id);
    best.cell = i;
    cellBoxes[i] = { minX: best.minX, maxX: best.maxX, minY: best.minY, maxY: best.maxY };
  }

  const maxAttachDist = 0.08 * Math.max(width, height);
  for (const c of comps) {
    if (c.cell !== -1 || c.area < minArea) continue;
    let bestCell = -1;
    let bestDist = Infinity;
    for (let i = 0; i < cellBoxes.length; i++) {
      const d = bboxDistance(c, cellBoxes[i]);
      if (d < bestDist) {
        bestDist = d;
        bestCell = i;
      }
    }
    if (bestCell !== -1 && bestDist <= maxAttachDist) {
      c.cell = bestCell;
      const b = cellBoxes[bestCell];
      b.minX = Math.min(b.minX, c.minX);
      b.maxX = Math.max(b.maxX, c.maxX);
      b.minY = Math.min(b.minY, c.minY);
      b.maxY = Math.max(b.maxY, c.maxY);
    }
  }
  return cellBoxes;
}

function buildOwnerMap(labels, comps, width, height) {
  const total = width * height;
  const owner = new Int8Array(total).fill(-1);
  for (let i = 0; i < total; i++) {
    const lbl = labels[i];
    if (lbl >= 0) owner[i] = comps[lbl].cell;
  }
  return owner;
}

function drawCheckerboard(ctx, x, y, w, h, tile = 12) {
  for (let ty = y; ty < y + h; ty += tile) {
    for (let tx = x; tx < x + w; tx += tile) {
      const alt = (((tx - x) / tile) + ((ty - y) / tile)) % 2 === 0;
      ctx.fillStyle = alt ? '#FFFFFF' : '#E6E8EB';
      ctx.fillRect(tx, ty, Math.min(tile, x + w - tx), Math.min(tile, y + h - ty));
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  await mkdir(opts.out, { recursive: true });
  await mkdir(path.dirname(opts.atlas), { recursive: true });

  const img = await loadImage(opts.input);
  const srcCanvas = createCanvas(img.width, img.height);
  const srcCtx = srcCanvas.getContext('2d');
  srcCtx.drawImage(img, 0, 0);

  const imgData = srcCtx.getImageData(0, 0, img.width, img.height);
  const data = imgData.data;
  const hasRealAlpha = detectRealAlpha(data, img.width, img.height);
  if (!hasRealAlpha) {
    removeOuterWhiteBackground(data, img.width, img.height, opts.whiteTol, opts.feather);
  }

  const { labels, comps, totalInk } = findComponents(data, img.width, img.height, opts.minAlpha);
  const cellBoxes = assignComponentsToCells(comps, totalInk, img.width, img.height, opts.minArea);
  const owner = buildOwnerMap(labels, comps, img.width, img.height);

  const tileW = 280;
  const tileH = 220;
  const gutter = 16;
  const labelH = 38;
  const qaW = COLS * tileW + (COLS + 1) * gutter;
  const qaH = ROWS * (tileH + labelH) + (ROWS + 1) * gutter;
  const qaCanvas = createCanvas(qaW, qaH);
  const qaCtx = qaCanvas.getContext('2d');
  qaCtx.fillStyle = '#F3F4F6';
  qaCtx.fillRect(0, 0, qaW, qaH);

  const spritesOut = [];
  for (let i = 0; i < SPRITE_META.length; i++) {
    const meta = SPRITE_META[i];
    const box = cellBoxes[i];
    const x0 = Math.max(0, box.minX - opts.pad);
    const y0 = Math.max(0, box.minY - opts.pad);
    const x1 = Math.min(img.width - 1, box.maxX + opts.pad);
    const y1 = Math.min(img.height - 1, box.maxY + opts.pad);
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;

    const outCanvas = createCanvas(w, h);
    const outCtx = outCanvas.getContext('2d');
    const outImg = outCtx.createImageData(w, h);
    const dst = outImg.data;

    // Copy only owned pixels plus adjacent soft-alpha fringe to prevent neighbor corner bleed.
    for (let y = 0; y < h; y++) {
      const sy = y0 + y;
      for (let x = 0; x < w; x++) {
        const sx = x0 + x;
        const sIdx = sy * img.width + sx;
        const so = sIdx * 4;
        const alpha = data[so + 3];
        if (alpha === 0) continue;
        let keep = owner[sIdx] === i;
        if (!keep && owner[sIdx] === -1) {
          keep =
            (sx > 0 && owner[sIdx - 1] === i) ||
            (sx + 1 < img.width && owner[sIdx + 1] === i) ||
            (sy > 0 && owner[sIdx - img.width] === i) ||
            (sy + 1 < img.height && owner[sIdx + img.width] === i);
        }
        if (!keep) continue;
        const doff = (y * w + x) * 4;
        dst[doff] = data[so];
        dst[doff + 1] = data[so + 1];
        dst[doff + 2] = data[so + 2];
        dst[doff + 3] = alpha;
      }
    }
    outCtx.putImageData(outImg, 0, 0);

    const outFile = joinRelPosix(opts.out, `${meta.key}.webp`);
    const webpBuf = await outCanvas.encode('webp', opts.quality);
    await writeFile(outFile, webpBuf);

    const gx = gutter + meta.col * (tileW + gutter);
    const gy = gutter + meta.row * (tileH + labelH + gutter);
    drawCheckerboard(qaCtx, gx, gy, tileW, tileH);

    const innerPad = 12;
    const scale = Math.min((tileW - innerPad * 2) / w, (tileH - innerPad * 2) / h);
    const dw = w * scale;
    const dh = h * scale;
    const dx = gx + (tileW - dw) / 2;
    const dy = gy + (tileH - dh) / 2;

    qaCtx.drawImage(outCanvas, dx, dy, dw, dh);
    qaCtx.strokeStyle = meta.check ? '#D97706' : '#059669';
    qaCtx.lineWidth = 1.5;
    qaCtx.strokeRect(dx, dy, dw, dh);

    const ax = dx + dw * meta.ax;
    const ay = dy + dh * meta.ay;
    qaCtx.fillStyle = '#DC2626';
    qaCtx.beginPath();
    qaCtx.arc(ax, ay, 3.5, 0, Math.PI * 2);
    qaCtx.fill();

    qaCtx.fillStyle = '#111827';
    qaCtx.font = 'bold 12px sans-serif';
    qaCtx.textAlign = 'center';
    qaCtx.fillText(meta.key, gx + tileW / 2, gy + tileH + 16);
    qaCtx.fillStyle = '#4B5563';
    qaCtx.font = '11px monospace';
    qaCtx.fillText(`${w}x${h}px`, gx + tileW / 2, gy + tileH + 31);

    spritesOut.push({
      sprite_key: meta.key,
      file: outFile,
      row: meta.row,
      col: meta.col,
      x: x0,
      y: y0,
      w,
      h,
      estimated: false,
      anchorX: meta.ax,
      anchorY: meta.ay,
      tags: meta.tags,
      needs_manual_check: meta.check,
      reason: meta.reason
    });
  }

  const qaFile = joinRelPosix(opts.out, '_qa-critters-contact.png');
  await writeFile(qaFile, await qaCanvas.encode('png'));

  const atlasPath = toRelPosix(opts.atlas);
  const outDirRel = `${toRelPosix(opts.out).replace(/\/$/, '')}/`;
  const atlas = {
    sheet: toRelPosix(opts.input),
    output_dir: outDirRel,
    cache_version: opts.cacheV,
    category: 'critter',
    grid: { rows: ROWS, cols: COLS },
    coordinates_type: 'pixels',
    estimated: false,
    source_width: img.width,
    source_height: img.height,
    detected_alpha: hasRealAlpha,
    padding_px: opts.pad,
    min_area_px: opts.minArea,
    slicing_method: 'connected_components_with_proximity_merge',
    aliases: KEY_ALIASES,
    sprites: spritesOut
  };
  await writeFile(atlasPath, `${JSON.stringify(atlas, null, 2)}\n`, 'utf8');

  const swEntries = [
    `${atlasPath}?v=${opts.cacheV}`,
    ...spritesOut.map((s) => `${s.file}?v=${opts.cacheV}`)
  ];
  console.log(`Sliced ${spritesOut.length} sprites (alpha=${hasRealAlpha}, ${img.width}x${img.height}) -> ${outDirRel}`);
  console.log(`QA contact sheet (do not precache) -> ${qaFile}`);
  console.log(`Atlas manifest -> ${atlasPath}`);
  console.log('\nAdd to sw.js precache list:');
  console.log(swEntries.map((e) => `  "${e}",`).join('\n'));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
