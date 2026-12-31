import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const toRelPosix = (p) => {
  const clean = path.posix.normalize(String(p || '.').replace(/\\/g, '/'));
  return (clean.startsWith('./') || clean.startsWith('../') || clean.startsWith('/')) ? clean : `./${clean}`;
};
const joinRelPosix = (dir, file) => toRelPosix(path.posix.join(String(dir || '.').replace(/\\/g, '/'), file));

function parseArgs(argv) {
  const opts = { spec: '', input: '', out: '', atlas: '', cacheV: '', pad: null, quality: null, whiteTol: 20, feather: 30, minAlpha: 10, minArea: 2, qaName: '' };
  for (let i = 0; i < argv.length; i += 2) {
    const k = argv[i], v = argv[i + 1];
    if (v === undefined) break;
    if (k === '--spec') opts.spec = v;
    else if (k === '--input') opts.input = v;
    else if (k === '--out') opts.out = v;
    else if (k === '--atlas') opts.atlas = v;
    else if (k === '--cache-v') opts.cacheV = String(v).replace(/^\?v=/, '');
    else if (k === '--pad') opts.pad = Math.max(0, Number(v) | 0);
    else if (k === '--quality') opts.quality = Math.min(100, Math.max(1, Number(v) | 0));
    else if (k === '--white-tol') opts.whiteTol = Number(v);
    else if (k === '--feather') opts.feather = Number(v);
    else if (k === '--min-alpha') opts.minAlpha = Number(v) | 0;
    else if (k === '--min-area') opts.minArea = Math.max(1, Number(v) | 0);
    else if (k === '--qa-name') opts.qaName = v;
  }
  return opts;
}

function expandSpritesFromSpec(spec) {
  if (Array.isArray(spec.sprites) && spec.sprites.length > 0) {
    return spec.sprites.map((s) => ({
      key: s.key, row: s.row, col: s.col,
      ax: s.ax ?? spec.defaultAnchorX ?? 0.5, ay: s.ay ?? spec.defaultAnchorY ?? 1.0,
      tags: s.tags || spec.defaultTags || [], check: Boolean(s.check), reason: s.reason || ''
    }));
  }
  const out = [];
  for (const colDef of (spec.columns || [])) {
    for (const rowDef of (spec.rows || [])) {
      const ov = (spec.overrides && spec.overrides[`${rowDef.row},${colDef.col}`]) || {};
      out.push({
        key: ov.key || `${colDef.prefix}_${rowDef.suffix}`,
        row: rowDef.row, col: colDef.col,
        ax: ov.ax ?? rowDef.ax ?? spec.defaultAnchorX ?? 0.5,
        ay: ov.ay ?? rowDef.ay ?? spec.defaultAnchorY ?? 1.0,
        tags: [...new Set([...(spec.defaultTags || []), ...(colDef.tags || []), ...(rowDef.tags || []), ...(ov.tags || [])])],
        check: Boolean(ov.check ?? rowDef.check),
        reason: ov.reason || rowDef.reason || ''
      });
    }
  }
  return out;
}

function detectRealAlpha(data, width, height) {
  let edgeTrans = 0, edgeTotal = 0, anyTrans = 0;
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
  return edgeTrans / edgeTotal > 0.05 || anyTrans / (width * height) > 0.02;
}

function sampleBorderColor(data, width, height) {
  const rs = [], gs = [], bs = [];
  const pushPx = (x, y) => { const o = (y * width + x) * 4; rs.push(data[o]); gs.push(data[o + 1]); bs.push(data[o + 2]); };
  for (let x = 0; x < width; x += Math.max(1, Math.floor(width / 64))) { pushPx(x, 0); pushPx(x, height - 1); }
  for (let y = 1; y < height - 1; y += Math.max(1, Math.floor(height / 64))) { pushPx(0, y); pushPx(width - 1, y); }
  const med = (arr) => arr.slice().sort((a, b) => a - b)[Math.floor(arr.length / 2)];
  return [med(rs), med(gs), med(bs)];
}

const colorDist = (r, g, b, ref) => Math.max(Math.abs(r - ref[0]), Math.abs(g - ref[1]), Math.abs(b - ref[2]));

// Outer-edge BFS flood-fill fallback keeps enclosed whites (petals, puffballs, ash, labels) intact.
function removeOuterBackground(data, width, height, tol, feather) {
  const ref = sampleBorderColor(data, width, height);
  const total = width * height;
  const bg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0, tail = 0;
  const trySeed = (x, y) => {
    const idx = y * width + x, o = idx * 4;
    if (!bg[idx] && colorDist(data[o], data[o + 1], data[o + 2], ref) <= tol) { bg[idx] = 1; queue[tail++] = idx; }
  };
  for (let x = 0; x < width; x++) { trySeed(x, 0); trySeed(x, height - 1); }
  for (let y = 1; y < height - 1; y++) { trySeed(0, y); trySeed(width - 1, y); }

  while (head < tail) {
    const idx = queue[head++], x = idx % width, y = (idx - x) / width;
    const ns = [x > 0 ? idx - 1 : -1, x + 1 < width ? idx + 1 : -1, y > 0 ? idx - width : -1, y + 1 < height ? idx + width : -1];
    for (let i = 0; i < 4; i++) {
      const n = ns[i];
      if (n < 0 || bg[n]) continue;
      const o = n * 4;
      if (colorDist(data[o], data[o + 1], data[o + 2], ref) <= tol) { bg[n] = 1; queue[tail++] = n; }
    }
  }
  for (let i = 0; i < total; i++) if (bg[i]) data[i * 4 + 3] = 0;

  const limit = tol + feather;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (bg[idx]) continue;
      const touches = (x > 0 && bg[idx - 1]) || (x + 1 < width && bg[idx + 1]) || (y > 0 && bg[idx - width]) || (y + 1 < height && bg[idx + width]);
      if (!touches) continue;
      const o = idx * 4;
      const dist = colorDist(data[o], data[o + 1], data[o + 2], ref);
      if (dist <= limit) data[o + 3] = Math.round(data[o + 3] * Math.max(0.08, Math.min(1, (dist - tol) / Math.max(1, feather))));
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
    let head = 0, tail = 0, area = 0, minX = width, maxX = 0, minY = height, maxY = 0, sumX = 0, sumY = 0;
    queue[tail++] = start; labels[start] = id;
    while (head < tail) {
      const idx = queue[head++], x = idx % width, y = (idx - x) / width;
      area++; sumX += x; sumY += y;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const n = ny * width + nx;
          if (labels[n] === -1 && data[n * 4 + 3] >= minAlpha) { labels[n] = id; queue[tail++] = n; }
        }
      }
    }
    totalInk += area;
    comps.push({ id, area, minX, maxX, minY, maxY, cx: sumX / area, cy: sumY / area, slot: -1 });
  }
  return { labels, comps, totalInk };
}

const bboxDistance = (a, b) => Math.hypot(Math.max(0, a.minX - b.maxX, b.minX - a.maxX), Math.max(0, a.minY - b.maxY, b.minY - a.maxY));

// Assigns primary bodies across the full grid first (preventing unselected-column bleed),
// then merges detached flecks (mulch, seeds, crumbs, puffball wisps) to the nearest body.
function assignComponentsToGrid(comps, totalInk, width, height, rows, cols, minArea, maxAttachRatio) {
  const cellW = width / cols, cellH = height / rows, totalSlots = rows * cols;
  const slotBoxes = new Array(totalSlots).fill(null);
  const used = new Set();
  const minPrimaryFloor = Math.max(40, totalInk * 0.0008);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const slot = r * cols + c, x0 = c * cellW, x1 = (c + 1) * cellW, y0 = r * cellH, y1 = (r + 1) * cellH;
      const targetX = x0 + cellW * 0.5, targetY = y0 + cellH * 0.5;
      const inside = comps.filter((comp) => !used.has(comp.id) && comp.area >= minPrimaryFloor && comp.cx >= x0 && comp.cx < x1 && comp.cy >= y0 && comp.cy < y1);
      let best = null;
      if (inside.length > 0) { inside.sort((a, b) => b.area - a.area); best = inside[0]; }
      else {
        let bestDist = Infinity;
        for (const comp of comps) {
          if (used.has(comp.id) || comp.area < minPrimaryFloor) continue;
          const d = Math.hypot((comp.cx - targetX) / cellW, (comp.cy - targetY) / cellH);
          if (d < bestDist) { bestDist = d; best = comp; }
        }
      }
      if (!best) continue;
      used.add(best.id); best.slot = slot;
      slotBoxes[slot] = { minX: best.minX, maxX: best.maxX, minY: best.minY, maxY: best.maxY };
    }
  }
  const maxAttachDist = maxAttachRatio * Math.max(width, height);
  for (const comp of comps) {
    if (comp.slot !== -1 || comp.area < minArea) continue;
    let bestSlot = -1, bestDist = Infinity;
    for (let s = 0; s < totalSlots; s++) {
      if (!slotBoxes[s]) continue;
      const d = bboxDistance(comp, slotBoxes[s]);
      if (d < bestDist) { bestDist = d; bestSlot = s; }
    }
    if (bestSlot !== -1 && bestDist <= maxAttachDist) {
      comp.slot = bestSlot;
      const b = slotBoxes[bestSlot];
      b.minX = Math.min(b.minX, comp.minX); b.maxX = Math.max(b.maxX, comp.maxX);
      b.minY = Math.min(b.minY, comp.minY); b.maxY = Math.max(b.maxY, comp.maxY);
    }
  }
  return slotBoxes;
}

function buildOwnerMap(labels, comps, total) {
  const owner = new Int16Array(total).fill(-1);
  for (let i = 0; i < total; i++) if (labels[i] >= 0) owner[i] = comps[labels[i]].slot;
  return owner;
}

function drawCheckerboard(ctx, x, y, w, h, tile = 12) {
  for (let ty = y; ty < y + h; ty += tile) {
    for (let tx = x; tx < x + w; tx += tile) {
      ctx.fillStyle = ((Math.floor((tx - x) / tile) + Math.floor((ty - y) / tile)) % 2 === 0) ? '#FFFFFF' : '#E6E8EB';
      ctx.fillRect(tx, ty, Math.min(tile, x + w - tx), Math.min(tile, y + h - ty));
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.spec) throw new Error('Usage: node scripts/slice-sheet.mjs --spec <path> [--pad 4 --cache-v 631e]');
  const spec = JSON.parse(await readFile(opts.spec, 'utf8'));
  const rows = Number(spec.grid.rows), cols = Number(spec.grid.cols);
  const inputPath = opts.input || spec.input, outDir = opts.out || spec.output_dir;
  const atlasPath = toRelPosix(opts.atlas || spec.atlas);
  const cacheV = opts.cacheV || String(spec.cache_version || '631e').replace(/^\?v=/, '');
  const pad = opts.pad !== null ? opts.pad : Number(spec.padding_px ?? 4);
  const quality = opts.quality !== null ? opts.quality : Number(spec.quality ?? 90);
  const minArea = Number(opts.minArea ?? spec.min_area_px ?? 2);
  const sprites = expandSpritesFromSpec(spec);

  await mkdir(outDir, { recursive: true });
  await mkdir(path.dirname(atlasPath), { recursive: true });
  const img = await loadImage(inputPath);
  const srcCanvas = createCanvas(img.width, img.height);
  const srcCtx = srcCanvas.getContext('2d');
  srcCtx.drawImage(img, 0, 0);
  const data = srcCtx.getImageData(0, 0, img.width, img.height).data;
  const hasRealAlpha = detectRealAlpha(data, img.width, img.height);
  if (!hasRealAlpha) removeOuterBackground(data, img.width, img.height, opts.whiteTol, opts.feather);

  const { labels, comps, totalInk } = findComponents(data, img.width, img.height, opts.minAlpha);
  const slotBoxes = assignComponentsToGrid(comps, totalInk, img.width, img.height, rows, cols, minArea, Number(spec.max_attach_dist_ratio ?? 0.08));
  const owner = buildOwnerMap(labels, comps, img.width * img.height);

  const qaCols = [...new Set(sprites.map((s) => s.col))].sort((a, b) => a - b);
  const qaRows = [...new Set(sprites.map((s) => s.row))].sort((a, b) => a - b);
  const tileW = 240, tileH = 190, gutter = 14, labelH = 38;
  const qaCanvas = createCanvas(qaCols.length * tileW + (qaCols.length + 1) * gutter, qaRows.length * (tileH + labelH) + (qaRows.length + 1) * gutter);
  const qaCtx = qaCanvas.getContext('2d');
  qaCtx.fillStyle = '#F3F4F6';
  qaCtx.fillRect(0, 0, qaCanvas.width, qaCanvas.height);

  const spritesOut = [];
  let totalBytes = 0;
  for (const meta of sprites) {
    const slot = meta.row * cols + meta.col, box = slotBoxes[slot];
    if (!box) throw new Error(`Missing component for ${meta.key} at r${meta.row}c${meta.col}`);
    const x0 = Math.max(0, box.minX - pad), y0 = Math.max(0, box.minY - pad);
    const x1 = Math.min(img.width - 1, box.maxX + pad), y1 = Math.min(img.height - 1, box.maxY + pad);
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    const outCanvas = createCanvas(w, h), outCtx = outCanvas.getContext('2d'), outImg = outCtx.createImageData(w, h), dst = outImg.data;
    for (let y = 0; y < h; y++) {
      const sy = y0 + y;
      for (let x = 0; x < w; x++) {
        const sx = x0 + x, sIdx = sy * img.width + sx, so = sIdx * 4, alpha = data[so + 3];
        if (alpha === 0) continue;
        let keep = owner[sIdx] === slot;
        if (!keep && owner[sIdx] === -1) {
          keep = (sx > 0 && owner[sIdx - 1] === slot) || (sx + 1 < img.width && owner[sIdx + 1] === slot) ||
            (sy > 0 && owner[sIdx - img.width] === slot) || (sy + 1 < img.height && owner[sIdx + img.width] === slot);
        }
        if (!keep) continue;
        const doff = (y * w + x) * 4;
        dst[doff] = data[so]; dst[doff + 1] = data[so + 1]; dst[doff + 2] = data[so + 2]; dst[doff + 3] = alpha;
      }
    }
    outCtx.putImageData(outImg, 0, 0);
    const outFile = joinRelPosix(outDir, `${meta.key}.webp`);
    const webpBuf = await outCanvas.encode('webp', quality);
    await writeFile(outFile, webpBuf);
    totalBytes += webpBuf.length;

    const gx = gutter + qaCols.indexOf(meta.col) * (tileW + gutter);
    const gy = gutter + qaRows.indexOf(meta.row) * (tileH + labelH + gutter);
    drawCheckerboard(qaCtx, gx, gy, tileW, tileH);
    const scale = Math.min((tileW - 24) / w, (tileH - 24) / h), dw = w * scale, dh = h * scale;
    const dx = gx + (tileW - dw) / 2, dy = gy + (tileH - dh) / 2;
    qaCtx.drawImage(outCanvas, dx, dy, dw, dh);
    qaCtx.strokeStyle = meta.check ? '#D97706' : '#059669'; qaCtx.lineWidth = 1.5; qaCtx.strokeRect(dx, dy, dw, dh);
    qaCtx.fillStyle = '#DC2626'; qaCtx.beginPath(); qaCtx.arc(dx + dw * meta.ax, dy + dh * meta.ay, 3.5, 0, Math.PI * 2); qaCtx.fill();
    qaCtx.fillStyle = '#111827'; qaCtx.font = 'bold 11px sans-serif'; qaCtx.textAlign = 'center';
    qaCtx.fillText(meta.key, gx + tileW / 2, gy + tileH + 15);
    qaCtx.fillStyle = '#4B5563'; qaCtx.font = '10px monospace';
    qaCtx.fillText(`${w}x${h}px ${(webpBuf.length / 1024).toFixed(1)}KB`, gx + tileW / 2, gy + tileH + 30);

    spritesOut.push({ sprite_key: meta.key, file: outFile, row: meta.row, col: meta.col, x: x0, y: y0, w, h, estimated: false, anchorX: meta.ax, anchorY: meta.ay, tags: meta.tags, needs_manual_check: meta.check, reason: meta.reason });
  }

  const qaFile = joinRelPosix(outDir, opts.qaName || spec.qa_contact || `_qa-${spec.pack || 'sheet'}-contact.png`);
  await writeFile(qaFile, await qaCanvas.encode('png'));
  const outDirRel = `${toRelPosix(outDir).replace(/\/$/, '')}/`;
  const atlas = {
    sheet: toRelPosix(inputPath), output_dir: outDirRel, cache_version: cacheV, category: spec.category || 'sprite',
    grid: { rows, cols }, coordinates_type: 'pixels', estimated: false, source_width: img.width, source_height: img.height,
    detected_alpha: hasRealAlpha, padding_px: pad, min_area_px: minArea,
    slicing_method: 'connected_components_with_cell_center_primary_and_proximity_merge',
    aliases: spec.aliases || {}, sprites: spritesOut
  };
  await writeFile(atlasPath, `${JSON.stringify(atlas, null, 2)}\n`, 'utf8');
  console.log(`[${spec.pack || atlasPath}] Sliced ${spritesOut.length} sprites (alpha=${hasRealAlpha}, ${img.width}x${img.height}, ${(totalBytes / 1024).toFixed(1)} KB total) -> ${outDirRel}`);
  console.log(`  QA: ${qaFile} | Atlas: ${atlasPath}`);
}

main().catch((err) => { console.error(err); process.exit(1); });
