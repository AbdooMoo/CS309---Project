const VERSION_TABLE = [
  null,
  { size: 21, totalData: 19, eccPerBlock: 7, blocks: [19], align: [], rem: 0 },
  { size: 25, totalData: 34, eccPerBlock: 10, blocks: [34], align: [6, 18], rem: 7 },
  { size: 29, totalData: 55, eccPerBlock: 15, blocks: [55], align: [6, 22], rem: 7 },
  { size: 33, totalData: 80, eccPerBlock: 20, blocks: [80], align: [6, 26], rem: 7 },
  { size: 37, totalData: 108, eccPerBlock: 26, blocks: [108], align: [6, 30], rem: 7 },
  { size: 41, totalData: 136, eccPerBlock: 18, blocks: [68, 68], align: [6, 34], rem: 7 },
  { size: 45, totalData: 156, eccPerBlock: 20, blocks: [78, 78], align: [6, 22, 38], rem: 0 },
  { size: 49, totalData: 194, eccPerBlock: 24, blocks: [97, 97], align: [6, 24, 42], rem: 0 },
  { size: 53, totalData: 232, eccPerBlock: 30, blocks: [116, 116], align: [6, 26, 46], rem: 0 },
  { size: 57, totalData: 274, eccPerBlock: 18, blocks: [68, 68, 69, 69], align: [6, 28, 50], rem: 0 },
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i += 1) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i += 1) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j += 1) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data, eccLen) {
  const gen = rsGeneratorPoly(eccLen);
  const res = new Uint8Array(eccLen);
  for (let i = 0; i < data.length; i += 1) {
    const factor = data[i] ^ res[0];
    res.copyWithin(0, 1);
    res[eccLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < eccLen; j += 1) {
        res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return Array.from(res);
}

function encodeBytes(text) {
  const bytes = Array.from(new TextEncoder().encode(text));
  let version = 1;
  while (version < VERSION_TABLE.length) {
    const cap = VERSION_TABLE[version].totalData;
    const headerBytes = version <= 9 ? 2 : 3;
    if (bytes.length + headerBytes <= cap) break;
    version += 1;
  }
  if (version >= VERSION_TABLE.length) {
    version = VERSION_TABLE.length - 1;
  }
  const spec = VERSION_TABLE[version];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i -= 1) {
      bits.push((val >>> i) & 1);
    }
  };

  pushBits(0b0100, 4);
  pushBits(bytes.length, version <= 9 ? 8 : 16);
  for (const b of bytes) {
    pushBits(b, 8);
  }

  const maxBits = spec.totalData * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < termLen; i += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let val = 0;
    for (let j = 0; j < 8; j += 1) val = (val << 1) | bits[i + j];
    codewords.push(val);
  }
  const pads = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < spec.totalData) {
    codewords.push(pads[padIdx]);
    padIdx ^= 1;
  }

  const dataBlocks = [];
  const eccBlocks = [];
  let offset = 0;
  for (const len of spec.blocks) {
    const block = codewords.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(block);
    eccBlocks.push(rsComputeEcc(block, spec.eccPerBlock));
  }

  const finalBytes = [];
  const maxDataLen = Math.max(...spec.blocks);
  for (let i = 0; i < maxDataLen; i += 1) {
    for (const block of dataBlocks) {
      if (i < block.length) finalBytes.push(block[i]);
    }
  }
  for (let i = 0; i < spec.eccPerBlock; i += 1) {
    for (const block of eccBlocks) {
      finalBytes.push(block[i]);
    }
  }

  const totalBits = [];
  for (const b of finalBytes) {
    for (let i = 7; i >= 0; i -= 1) totalBits.push((b >>> i) & 1);
  }
  for (let i = 0; i < spec.rem; i += 1) totalBits.push(0);

  return { version, spec, bits: totalBits };
}

function drawFinder(grid, isFunc, row, col, size) {
  for (let dr = -1; dr <= 7; dr += 1) {
    for (let dc = -1; dc <= 7; dc += 1) {
      const r = row + dr;
      const c = col + dc;
      if (r < 0 || r >= size || c < 0 || c >= size) continue;
      const onOuter = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const onInner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      const isDark = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (onOuter || onInner);
      grid[r][c] = isDark ? 1 : 0;
      isFunc[r][c] = true;
    }
  }
}

function drawAlignment(grid, isFunc, row, col) {
  for (let dr = -2; dr <= 2; dr += 1) {
    for (let dc = -2; dc <= 2; dc += 1) {
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      grid[row + dr][col + dc] = dist === 2 || dist === 0 ? 1 : 0;
      isFunc[row + dr][col + dc] = true;
    }
  }
}

function formatBits(maskIdx) {
  const data = (0b01 << 3) | maskIdx;
  let rem = data << 10;
  const poly = 0x537;
  for (let i = 14; i >= 10; i -= 1) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function versionBits(version) {
  let rem = version << 12;
  const poly = 0x1f25;
  for (let i = 17; i >= 12; i -= 1) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 12);
  }
  return (version << 12) | rem;
}

function applyFormatAndVersion(grid, isFunc, size, version, maskIdx) {
  const fmt = formatBits(maskIdx);
  for (let i = 0; i <= 5; i += 1) {
    const bit = (fmt >>> i) & 1;
    grid[8][i] = bit;
    isFunc[8][i] = true;
  }
  grid[8][7] = (fmt >>> 6) & 1;
  isFunc[8][7] = true;
  grid[8][8] = (fmt >>> 7) & 1;
  isFunc[8][8] = true;
  grid[7][8] = (fmt >>> 8) & 1;
  isFunc[7][8] = true;
  for (let i = 9; i < 15; i += 1) {
    grid[14 - i][8] = (fmt >>> i) & 1;
    isFunc[14 - i][8] = true;
  }
  for (let i = 0; i < 8; i += 1) {
    grid[8][size - 1 - i] = (fmt >>> i) & 1;
    isFunc[8][size - 1 - i] = true;
  }
  for (let i = 8; i < 15; i += 1) {
    grid[size - 15 + i][8] = (fmt >>> i) & 1;
    isFunc[size - 15 + i][8] = true;
  }
  grid[size - 8][8] = 1;
  isFunc[size - 8][8] = true;

  if (version >= 7) {
    const ver = versionBits(version);
    for (let i = 0; i < 18; i += 1) {
      const bit = (ver >>> i) & 1;
      const a = Math.floor(i / 3);
      const b = size - 11 + (i % 3);
      grid[a][b] = bit;
      isFunc[a][b] = true;
      grid[b][a] = bit;
      isFunc[b][a] = true;
    }
  }
}

const MASK_FNS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function penaltyScore(grid, size) {
  let score = 0;
  for (let r = 0; r < size; r += 1) {
    let runColor = grid[r][0];
    let runLen = 1;
    for (let c = 1; c < size; c += 1) {
      if (grid[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = grid[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c += 1) {
    let runColor = grid[0][c];
    let runLen = 1;
    for (let r = 1; r < size; r += 1) {
      if (grid[r][c] === runColor) {
        runLen += 1;
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5);
        runColor = grid[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5);
  }
  for (let r = 0; r < size - 1; r += 1) {
    for (let c = 0; c < size - 1; c += 1) {
      const v = grid[r][c];
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
        score += 3;
      }
    }
  }
  return score;
}

export function generateQrMatrix(text) {
  const { version, spec, bits } = encodeBytes(text);
  const size = spec.size;
  const base = Array.from({ length: size }, () => new Uint8Array(size));
  const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

  drawFinder(base, isFunc, 0, 0, size);
  drawFinder(base, isFunc, 0, size - 7, size);
  drawFinder(base, isFunc, size - 7, 0, size);

  for (let i = 8; i < size - 8; i += 1) {
    const bit = i % 2 === 0 ? 1 : 0;
    base[6][i] = bit;
    isFunc[6][i] = true;
    base[i][6] = bit;
    isFunc[i][6] = true;
  }

  for (const r of spec.align) {
    for (const c of spec.align) {
      if (isFunc[r][c]) continue;
      drawAlignment(base, isFunc, r, c);
    }
  }

  applyFormatAndVersion(base, isFunc, size, version, 0);

  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (let dx = 0; dx < 2; dx += 1) {
        const c = right - dx;
        if (!isFunc[r][c]) {
          base[r][c] = bitIdx < bits.length ? bits[bitIdx] : 0;
          bitIdx += 1;
        }
      }
    }
    upward = !upward;
  }

  let bestGrid = null;
  let bestScore = Infinity;

  for (let maskIdx = 0; maskIdx < 8; maskIdx += 1) {
    const candidate = base.map((row) => Uint8Array.from(row));
    const maskFn = MASK_FNS[maskIdx];
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        if (!isFunc[r][c] && maskFn(r, c)) {
          candidate[r][c] ^= 1;
        }
      }
    }
    applyFormatAndVersion(candidate, isFunc, size, version, maskIdx);
    const score = penaltyScore(candidate, size);
    if (score < bestScore) {
      bestScore = score;
      bestGrid = candidate;
    }
  }

  return bestGrid;
}
