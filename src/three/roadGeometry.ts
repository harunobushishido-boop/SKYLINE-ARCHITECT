import * as THREE from 'three';
import { CABLE_SPAN } from '../sim/constants';
import { GRID_SIZE, TILE_SIZE, TileState } from '../sim/types';
import { WATER_LEVEL, gridToWorldCenter, inBounds, isWaterTile } from '../sim/engine';

const HALF_TILE = TILE_SIZE / 2; // 2.0
const BRIDGE_DATUM_Y = 2.48;

function computeContiguousBridgeSpanLength(
  grid: TileState[][],
  x: number,
  z: number,
  dx: number,
  dz: number,
): number {
  const isBridgeTile = (tx: number, tz: number) => {
    if (!inBounds(tx, tz)) return false;
    const t = grid[tz][tx];
    return Boolean(t.elevatedRoad && (t.elevatedRoad.elevation === 2 || isWaterTile(t)));
  };
  if (!isBridgeTile(x, z)) return 0;
  let neg = 0;
  while (isBridgeTile(x - dx * (neg + 1), z - dz * (neg + 1))) neg++;
  let pos = 0;
  while (isBridgeTile(x + dx * (pos + 1), z + dz * (pos + 1))) pos++;
  return neg + 1 + pos;
}

const DIRS_4 = [
  { dx: 0, dz: -1 }, // 0: North
  { dx: 1, dz: 0 },  // 1: East
  { dx: 0, dz: 1 },  // 2: South
  { dx: -1, dz: 0 }, // 3: West
];

/**
 * Bilinear interpolation of the grid terrain height matching terrainMesh vertices.
 */
export function sampleSmoothTerrainHeight(grid: TileState[][], wx: number, wz: number): number {
  const half = (GRID_SIZE * TILE_SIZE) / 2;
  const fx = (wx + half) / TILE_SIZE - 0.5;
  const fz = (wz + half) / TILE_SIZE - 0.5;
  const x0 = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(fx)));
  const z0 = Math.max(0, Math.min(GRID_SIZE - 1, Math.floor(fz)));
  const x1 = Math.max(0, Math.min(GRID_SIZE - 1, x0 + 1));
  const z1 = Math.max(0, Math.min(GRID_SIZE - 1, z0 + 1));
  const tx = Math.max(0, Math.min(1, fx - x0));
  const tz = Math.max(0, Math.min(1, fz - z0));

  const h00 = grid[z0][x0].terrainHeight;
  const h10 = grid[z0][x1].terrainHeight;
  const h01 = grid[z1][x0].terrainHeight;
  const h11 = grid[z1][x1].terrainHeight;
  const hx0 = h00 * (1 - tx) + h10 * tx;
  const hx1 = h01 * (1 - tx) + h11 * tx;
  return hx0 * (1 - tz) + hx1 * tz;
}

export function getGroundRoadSurfaceY(grid: TileState[][], wx: number, wz: number): number {
  return sampleSmoothTerrainHeight(grid, wx, wz) + 0.09;
}

/**
 * Computes world-space deck Y for every elevatedRoad tile across the grid so ramps and bridges
 * transition cleanly across rivers, hills, and ground intersections without kinks or steps.
 */
export function computeElevatedDeckHeightMap(grid: TileState[][]): Float32Array {
  const map = new Float32Array(GRID_SIZE * GRID_SIZE);

  for (let z = 0; z < GRID_SIZE; z++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const tile = grid[z][x];
      if (!tile.elevatedRoad) continue;
      const idx = z * GRID_SIZE + x;
      const groundBase = isWaterTile(tile) ? 0 : tile.terrainHeight;
      if (tile.elevatedRoad.elevation === 2) {
        map[idx] = Math.max(BRIDGE_DATUM_Y, groundBase + 2.05);
      } else {
        map[idx] = Math.max(1.28, groundBase + 1.15);
      }
    }
  }

  // Smooth elevated level-2 decks gently across terrain hills
  for (let iter = 0; iter < 4; iter++) {
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const tile = grid[z][x];
        if (!tile.elevatedRoad || tile.elevatedRoad.elevation !== 2) continue;
        let sum = map[z * GRID_SIZE + x];
        let cnt = 1;
        for (let i = 0; i < 4; i++) {
          if (tile.elevatedRoad.neighborHeights[i] === 2) {
            const nx = x + DIRS_4[i].dx;
            const nz = z + DIRS_4[i].dz;
            if (inBounds(nx, nz)) {
              sum += map[nz * GRID_SIZE + nx];
              cnt++;
            }
          }
        }
        const groundBase = isWaterTile(tile) ? 0 : tile.terrainHeight;
        map[z * GRID_SIZE + x] = Math.max(BRIDGE_DATUM_Y, groundBase + 2.05, sum / cnt);
      }
    }
  }

  // Solve elevation-1 ramps via inverse-distance neighbor relaxation (0.5-tile edges get weight 2, 1-tile centers get weight 1)
  for (let iter = 0; iter < 24; iter++) {
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const tile = grid[z][x];
        if (!tile.elevatedRoad || tile.elevatedRoad.elevation !== 1) continue;
        let sum = 0;
        let wSum = 0;
        for (let i = 0; i < 4; i++) {
          const nbElev = tile.elevatedRoad.neighborHeights[i];
          if (nbElev === -1) continue;
          const nx = x + DIRS_4[i].dx;
          const nz = z + DIRS_4[i].dz;
          if (!inBounds(nx, nz)) continue;
          if (nbElev === 0) {
            const { wx, wz } = gridToWorldCenter(x, z);
            const edgeSurface = getGroundRoadSurfaceY(
              grid,
              wx + DIRS_4[i].dx * HALF_TILE,
              wz + DIRS_4[i].dz * HALF_TILE,
            );
            sum += edgeSurface * 2;
            wSum += 2;
          } else if (nbElev === 2) {
            sum += map[nz * GRID_SIZE + nx] * 2;
            wSum += 2;
          } else {
            sum += map[nz * GRID_SIZE + nx];
            wSum += 1;
          }
        }
        if (wSum > 0) {
          const groundBase = isWaterTile(tile) ? 0 : tile.terrainHeight;
          map[z * GRID_SIZE + x] = Math.max(groundBase + 0.12, sum / wSum);
        }
      }
    }
  }

  return map;
}

export function getElevatedEdgeY(
  grid: TileState[][],
  elevDeckY: Float32Array,
  x: number,
  z: number,
  dirIdx: number,
): number | null {
  const tile = grid[z][x];
  if (!tile.elevatedRoad) return null;
  const nbElev = tile.elevatedRoad.neighborHeights[dirIdx];
  if (nbElev === -1) return null;
  const nx = x + DIRS_4[dirIdx].dx;
  const nz = z + DIRS_4[dirIdx].dz;
  if (!inBounds(nx, nz)) return null;

  const selfElev = tile.elevatedRoad.elevation;
  const selfY = elevDeckY[z * GRID_SIZE + x];
  const { wx, wz } = gridToWorldCenter(x, z);

  if (selfElev === 1 && nbElev === 0) {
    // Exact border match to sloped ground road top surface
    return getGroundRoadSurfaceY(grid, wx + DIRS_4[dirIdx].dx * HALF_TILE, wz + DIRS_4[dirIdx].dz * HALF_TILE);
  }
  if (selfElev === 1 && nbElev === 2) {
    return elevDeckY[nz * GRID_SIZE + nx];
  }
  if (selfElev === 2 && nbElev === 1) {
    return selfY;
  }
  return (selfY + elevDeckY[nz * GRID_SIZE + nx]) * 0.5;
}

/**
 * Smooth quadratic Bernstein curve passing through (hStart at t=0, hMid at t=0.5, hEnd at t=1).
 * Simplifies to an exact straight line when hMid == (hStart + hEnd) / 2.
 */
function evalQuadraticSpan(t: number, hStart: number, hMid: number, hEnd: number): number {
  const p1 = 2 * hMid - 0.5 * (hStart + hEnd);
  const mt = 1 - t;
  return mt * mt * hStart + 2 * mt * t * p1 + t * t * hEnd;
}

/**
 * Samples the exact deck Y height on a road or elevated tile at world (wx, wz) for car physics.
 */
export function sampleTileRoadSurfaceY(
  grid: TileState[][],
  elevDeckY: Float32Array,
  x: number,
  z: number,
  isElevated: boolean,
  wx: number,
  wz: number,
): number {
  if (!isElevated || !inBounds(x, z) || !grid[z][x].elevatedRoad) {
    return getGroundRoadSurfaceY(grid, wx, wz);
  }
  const tile = grid[z][x];
  const center = gridToWorldCenter(x, z);
  const lx = wx - center.wx;
  const lz = wz - center.wz;
  const centerY = elevDeckY[z * GRID_SIZE + x];

  const edgeN = getElevatedEdgeY(grid, elevDeckY, x, z, 0);
  const edgeE = getElevatedEdgeY(grid, elevDeckY, x, z, 1);
  const edgeS = getElevatedEdgeY(grid, elevDeckY, x, z, 2);
  const edgeW = getElevatedEdgeY(grid, elevDeckY, x, z, 3);

  const straightNS = edgeN !== null && edgeS !== null && edgeE === null && edgeW === null;
  const straightEW = edgeE !== null && edgeW !== null && edgeN === null && edgeS === null;

  if (straightNS && edgeN !== null && edgeS !== null) {
    const t = Math.max(0, Math.min(1, (lz + HALF_TILE) / TILE_SIZE));
    return evalQuadraticSpan(t, edgeN, centerY, edgeS);
  }
  if (straightEW && edgeW !== null && edgeE !== null) {
    const t = Math.max(0, Math.min(1, (lx + HALF_TILE) / TILE_SIZE));
    return evalQuadraticSpan(t, edgeW, centerY, edgeE);
  }

  const edgeArr = [edgeN, edgeE, edgeS, edgeW];
  const activeEdges: number[] = [];
  for (let i = 0; i < 4; i++) {
    if (edgeArr[i] !== null) activeEdges.push(i);
  }

  if (activeEdges.length === 2) {
    const iA = activeEdges[0];
    const iB = activeEdges[1];
    const hA = edgeArr[iA]!;
    const hB = edgeArr[iB]!;
    const p0x = DIRS_4[iA].dx * HALF_TILE;
    const p0z = DIRS_4[iA].dz * HALF_TILE;
    const p2x = DIRS_4[iB].dx * HALF_TILE;
    const p2z = DIRS_4[iB].dz * HALF_TILE;
    const vx = p2x - p0x;
    const vz = p2z - p0z;
    const vLen2 = vx * vx + vz * vz;
    if (vLen2 > 1e-4) {
      const t = Math.max(0, Math.min(1, ((lx - p0x) * vx + (lz - p0z) * vz) / vLen2));
      return evalQuadraticSpan(t, hA, centerY, hB);
    }
  }

  // Fallback for 3/4-way junctions or dead-ends: blend towards active directional edge
  if (Math.abs(lx) >= Math.abs(lz)) {
    if (lx > 0 && edgeE !== null) {
      const u = Math.max(0, Math.min(1, lx / HALF_TILE));
      return centerY + (edgeE - centerY) * u;
    }
    if (lx < 0 && edgeW !== null) {
      const u = Math.max(0, Math.min(1, -lx / HALF_TILE));
      return centerY + (edgeW - centerY) * u;
    }
  } else {
    if (lz > 0 && edgeS !== null) {
      const u = Math.max(0, Math.min(1, lz / HALF_TILE));
      return centerY + (edgeS - centerY) * u;
    }
    if (lz < 0 && edgeN !== null) {
      const u = Math.max(0, Math.min(1, -lz / HALF_TILE));
      return centerY + (edgeN - centerY) * u;
    }
  }
  return centerY;
}

/**
 * Builds a terrain-conforming 4x4 subdivided ground road surface + sloped retaining skirt
 * so ground roads hug hills seamlessly with zero stair-stepping.
 */
export function buildSlopedGroundRoadGeometries(
  grid: TileState[][],
  x: number,
  z: number,
  tileBaseY: number,
): { topGeo: THREE.BufferGeometry; skirtGeo: THREE.BufferGeometry } {
  const { wx, wz } = gridToWorldCenter(x, z);
  const N = 4;
  const stride = N + 1;
  const topPos: number[] = [];
  const topUv: number[] = [];
  const topIdx: number[] = [];

  const gridY: number[][] = [];
  for (let iz = 0; iz <= N; iz++) {
    const row: number[] = [];
    const lz = -HALF_TILE + (iz / N) * TILE_SIZE;
    const v = 1 - iz / N;
    for (let ix = 0; ix <= N; ix++) {
      const lx = -HALF_TILE + (ix / N) * TILE_SIZE;
      const u = ix / N;
      const ly = sampleSmoothTerrainHeight(grid, wx + lx, wz + lz) - tileBaseY + 0.085;
      row.push(ly);
      topPos.push(lx, ly, lz);
      topUv.push(u, v);
    }
    gridY.push(row);
  }

  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const a = iz * stride + ix;
      const b = a + 1;
      const c = (iz + 1) * stride + ix;
      const d = c + 1;
      topIdx.push(a, c, b, b, c, d);
    }
  }

  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
  topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(topUv, 2));
  topGeo.setIndex(topIdx);
  topGeo.computeVertexNormals();

  // Retaining embankment skirt around the 4 tile edges
  const skPos: number[] = [];
  const skIdx: number[] = [];
  const drop = 0.65;

  const pushSide = (pts: Array<[number, number, number]>) => {
    const base = skPos.length / 3;
    for (let k = 0; k < pts.length; k++) {
      const [px, py, pz] = pts[k];
      skPos.push(px, py, pz);
      skPos.push(px, py - drop, pz);
    }
    for (let k = 0; k < pts.length - 1; k++) {
      const i0 = base + k * 2;
      const i1 = i0 + 1;
      const i2 = i0 + 2;
      const i3 = i0 + 3;
      skIdx.push(i0, i1, i2, i2, i1, i3);
    }
  };

  // North edge (right to left, facing -Z)
  pushSide(Array.from({ length: stride }, (_, ix) => [HALF_TILE - (ix / N) * TILE_SIZE, gridY[0][N - ix], -HALF_TILE]));
  // East edge (bottom to top, facing +X)
  pushSide(Array.from({ length: stride }, (_, iz) => [HALF_TILE, gridY[N - iz][N], HALF_TILE - (iz / N) * TILE_SIZE]));
  // South edge (left to right, facing +Z)
  pushSide(Array.from({ length: stride }, (_, ix) => [-HALF_TILE + (ix / N) * TILE_SIZE, gridY[N][ix], HALF_TILE]));
  // West edge (top to bottom, facing -X)
  pushSide(Array.from({ length: stride }, (_, iz) => [-HALF_TILE, gridY[iz][0], -HALF_TILE + (iz / N) * TILE_SIZE]));

  const skirtGeo = new THREE.BufferGeometry();
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skPos, 3));
  skirtGeo.setIndex(skIdx);
  skirtGeo.computeVertexNormals();

  return { topGeo, skirtGeo };
}

function computeSampleNormals(
  samples: Array<{ cx: number; cy: number; cz: number }>,
  fallbackDirX: number,
  fallbackDirZ: number,
): Array<{ px: number; pz: number }> {
  const n = samples.length;
  const out: Array<{ px: number; pz: number }> = [];
  for (let i = 0; i < n; i++) {
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(n - 1, i + 1)];
    let tx = next.cx - prev.cx;
    let tz = next.cz - prev.cz;
    const len = Math.hypot(tx, tz);
    if (len > 1e-5) {
      tx /= len;
      tz /= len;
    } else {
      tx = fallbackDirX;
      tz = fallbackDirZ;
    }
    out.push({ px: tz, pz: -tx });
  }
  return out;
}

function buildCurvedRibGeometry(
  samples: Array<{ cx: number; cy: number; cz: number }>,
  dirX: number,
  dirZ: number,
  widthTop: number,
  widthBot: number,
  yTopOff: number,
  yBotOff: number,
  uvRepeatLen = 1,
  groundClipY?: number[],
): THREE.BufferGeometry {
  const perps = computeSampleNormals(samples, dirX, dirZ);
  const ht = widthTop * 0.5;
  const hb = widthBot * 0.5;

  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    u0 = 0,
    v0 = 0,
    u1 = 1,
    v1 = 1,
  ) => {
    const b = pos.length / 3;
    pos.push(...p0, ...p1, ...p2, ...p3);
    uv.push(u0, v0, u1, v0, u0, v1, u1, v1);
    idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  };

  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const pa = perps[i];
    const pb = perps[i + 1];
    const v0 = (i / (samples.length - 1)) * uvRepeatLen;
    const v1 = ((i + 1) / (samples.length - 1)) * uvRepeatLen;

    const ayT = a.cy + yTopOff;
    const byT = b.cy + yTopOff;
    const ayB = groundClipY ? groundClipY[i] : a.cy + yBotOff;
    const byB = groundClipY ? groundClipY[i + 1] : b.cy + yBotOff;

    const aTL: [number, number, number] = [a.cx - pa.px * ht, ayT, a.cz - pa.pz * ht];
    const aTR: [number, number, number] = [a.cx + pa.px * ht, ayT, a.cz + pa.pz * ht];
    const bTL: [number, number, number] = [b.cx - pb.px * ht, byT, b.cz - pb.pz * ht];
    const bTR: [number, number, number] = [b.cx + pb.px * ht, byT, b.cz + pb.pz * ht];

    const aBL: [number, number, number] = [a.cx - pa.px * hb, ayB, a.cz - pa.pz * hb];
    const aBR: [number, number, number] = [a.cx + pa.px * hb, ayB, a.cz + pa.pz * hb];
    const bBL: [number, number, number] = [b.cx - pb.px * hb, byB, b.cz - pb.pz * hb];
    const bBR: [number, number, number] = [b.cx + pb.px * hb, byB, b.cz + pb.pz * hb];

    // Top face
    pushQuad(aTL, aTR, bTL, bTR, 0, v0, 1, v1);
    // Bottom face
    pushQuad(aBR, aBL, bBR, bBL, 0, v0, 1, v1);
    // Left wall
    pushQuad(aBL, aTL, bBL, bTL, 0, v0, 1, v1);
    // Right wall
    pushQuad(aTR, aBR, bTR, bBR, 0, v0, 1, v1);
  }

  // Front & back end caps (facing outward)
  const first = samples[0];
  const last = samples[samples.length - 1];
  const pFirst = perps[0];
  const pLast = perps[samples.length - 1];
  const fyB = groundClipY ? groundClipY[0] : first.cy + yBotOff;
  const lyB = groundClipY ? groundClipY[samples.length - 1] : last.cy + yBotOff;
  pushQuad(
    [first.cx + pFirst.px * ht, first.cy + yTopOff, first.cz + pFirst.pz * ht],
    [first.cx - pFirst.px * ht, first.cy + yTopOff, first.cz - pFirst.pz * ht],
    [first.cx + pFirst.px * hb, fyB, first.cz + pFirst.pz * hb],
    [first.cx - pFirst.px * hb, fyB, first.cz - pFirst.pz * hb],
  );
  pushQuad(
    [last.cx - pLast.px * ht, last.cy + yTopOff, last.cz - pLast.pz * ht],
    [last.cx + pLast.px * ht, last.cy + yTopOff, last.cz + pLast.pz * ht],
    [last.cx - pLast.px * hb, lyB, last.cz - pLast.pz * hb],
    [last.cx + pLast.px * hb, lyB, last.cz + pLast.pz * hb],
  );

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

export interface ElevatedMaterials {
  matHighway: THREE.Material;
  matAsphaltPlain: THREE.Material;
  matGirder: THREE.Material;
  matConcrete: THREE.Material;
  matDarkConcrete: THREE.Material;
  matSteel: THREE.Material;
  matPylonWhite: THREE.Material;
  matLightUp?: THREE.Material;
}

/**
 * Builds seamless, kink-free elevated ramps, concrete abutments, box-girder viaducts,
 * and cable-stayed river bridge pylons using world-consistent deck heights.
 */
export function buildElevatedRoadGroup(
  grid: TileState[][],
  elevDeckY: Float32Array,
  x: number,
  z: number,
  tileBaseY: number,
  mats: ElevatedMaterials,
  geoBox: THREE.BufferGeometry,
  geoCyl: THREE.BufferGeometry,
  trackDynamicGeo: (g: THREE.BufferGeometry) => THREE.BufferGeometry,
): THREE.Group {
  const tile = grid[z][x];
  const elev = tile.elevatedRoad!;
  const elevGroup = new THREE.Group();
  elevGroup.userData.isElevatedRoad = true;

  const { wx, wz } = gridToWorldCenter(x, z);
  const centerWorldY = elevDeckY[z * GRID_SIZE + x];
  const centerLocalY = centerWorldY - tileBaseY;

  const edgeN = getElevatedEdgeY(grid, elevDeckY, x, z, 0);
  const edgeE = getElevatedEdgeY(grid, elevDeckY, x, z, 1);
  const edgeS = getElevatedEdgeY(grid, elevDeckY, x, z, 2);
  const edgeW = getElevatedEdgeY(grid, elevDeckY, x, z, 3);

  const registerMesh = (m: THREE.Mesh, mat: THREE.Material, isDeck = false) => {
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.origMaterial = mat;
    m.userData.isElevatedDeck = isDeck;
    elevGroup.add(m);
    return m;
  };

  const addSpanElements = (
    samples: Array<{ cx: number; cy: number; cz: number }>,
    dirX: number,
    dirZ: number,
  ) => {
    const perps = computeSampleNormals(samples, dirX, dirZ);

    // 1. Textured highway asphalt deck surface (slightly thick slab so edges never razor-flicker)
    const deckGeo = trackDynamicGeo(buildCurvedRibGeometry(samples, dirX, dirZ, 2.38, 2.38, 0.01, -0.13, 1));
    registerMesh(new THREE.Mesh(deckGeo, mats.matHighway), mats.matHighway, true);

    // 2. Prestressed concrete tapered box girder underside
    const girderGeo = trackDynamicGeo(buildCurvedRibGeometry(samples, dirX, dirZ, 2.42, 1.58, -0.12, -0.44, 1));
    registerMesh(new THREE.Mesh(girderGeo, mats.matGirder), mats.matGirder, false);

    // 3. Left & Right Concrete Jersey Barriers following local curve normal
    const leftSamples = samples.map((s, idx) => ({
      cx: s.cx - perps[idx].px * 1.15,
      cy: s.cy,
      cz: s.cz - perps[idx].pz * 1.15,
    }));
    const rightSamples = samples.map((s, idx) => ({
      cx: s.cx + perps[idx].px * 1.15,
      cy: s.cy,
      cz: s.cz + perps[idx].pz * 1.15,
    }));
    const barrierL = trackDynamicGeo(buildCurvedRibGeometry(leftSamples, dirX, dirZ, 0.14, 0.2, 0.25, -0.14, 1));
    const barrierR = trackDynamicGeo(buildCurvedRibGeometry(rightSamples, dirX, dirZ, 0.14, 0.2, 0.25, -0.14, 1));
    registerMesh(new THREE.Mesh(barrierL, mats.matConcrete), mats.matConcrete, false);
    registerMesh(new THREE.Mesh(barrierR, mats.matConcrete), mats.matConcrete, false);

    if (tile.isBridgeLightUp && mats.matLightUp) {
      const ledL = trackDynamicGeo(buildCurvedRibGeometry(leftSamples, dirX, dirZ, 0.1, 0.1, 0.33, 0.26, 1));
      const ledR = trackDynamicGeo(buildCurvedRibGeometry(rightSamples, dirX, dirZ, 0.1, 0.1, 0.33, 0.26, 1));
      registerMesh(new THREE.Mesh(ledL, mats.matLightUp), mats.matLightUp, false);
      registerMesh(new THREE.Mesh(ledR, mats.matLightUp), mats.matLightUp, false);
    }

    // 4. Solid concrete ramp abutment wall wherever deck is low to the earth (< 0.95m clearance)
    let minClearance = Infinity;
    const groundFloorY: number[] = [];
    for (const s of samples) {
      const gY = sampleSmoothTerrainHeight(grid, wx + s.cx, wz + s.cz) - tileBaseY;
      const clr = s.cy - gY;
      if (clr < minClearance) minClearance = clr;
      groundFloorY.push(Math.min(s.cy - 0.44, gY - 0.35));
    }
    if (minClearance < 0.95 && !isWaterTile(tile)) {
      const abutGeo = trackDynamicGeo(
        buildCurvedRibGeometry(samples, dirX, dirZ, 1.88, 2.16, -0.42, -0.44, 1, groundFloorY),
      );
      registerMesh(new THREE.Mesh(abutGeo, mats.matDarkConcrete), mats.matDarkConcrete, false);
    }
  };

  const straightNS = edgeN !== null && edgeS !== null && edgeE === null && edgeW === null;
  const straightEW = edgeE !== null && edgeW !== null && edgeN === null && edgeS === null;
  const edgeArr = [edgeN, edgeE, edgeS, edgeW];
  const activeEdges: number[] = [];
  for (let i = 0; i < 4; i++) {
    if (edgeArr[i] !== null) activeEdges.push(i);
  }

  if (straightNS && edgeN !== null && edgeS !== null) {
    const SEGS = 8;
    const h0 = edgeN - tileBaseY;
    const h1 = edgeS - tileBaseY;
    const samples = Array.from({ length: SEGS + 1 }, (_, k) => {
      const t = k / SEGS;
      return {
        cx: 0,
        cy: evalQuadraticSpan(t, h0, centerLocalY, h1),
        cz: -HALF_TILE + t * TILE_SIZE,
      };
    });
    addSpanElements(samples, 0, 1);
  } else if (straightEW && edgeW !== null && edgeE !== null) {
    const SEGS = 8;
    const h0 = edgeW - tileBaseY;
    const h1 = edgeE - tileBaseY;
    const samples = Array.from({ length: SEGS + 1 }, (_, k) => {
      const t = k / SEGS;
      return {
        cx: -HALF_TILE + t * TILE_SIZE,
        cy: evalQuadraticSpan(t, h0, centerLocalY, h1),
        cz: 0,
      };
    });
    addSpanElements(samples, 1, 0);
  } else if (activeEdges.length === 2) {
    // Swept 2-edge L-turn curve with continuous gradient and zero flat plateau kink
    const iA = activeEdges[0];
    const iB = activeEdges[1];
    const dA = DIRS_4[iA];
    const dB = DIRS_4[iB];
    const hA = edgeArr[iA]! - tileBaseY;
    const hB = edgeArr[iB]! - tileBaseY;
    const p0x = dA.dx * HALF_TILE;
    const p0z = dA.dz * HALF_TILE;
    const p2x = dB.dx * HALF_TILE;
    const p2z = dB.dz * HALF_TILE;
    const SEGS = 8;
    const samples = Array.from({ length: SEGS + 1 }, (_, k) => {
      const t = k / SEGS;
      const mt = 1 - t;
      return {
        cx: mt * mt * p0x + t * t * p2x,
        cy: evalQuadraticSpan(t, hA, centerLocalY, hB),
        cz: mt * mt * p0z + t * t * p2z,
      };
    });
    addSpanElements(samples, -dA.dx + dB.dx, -dA.dz + dB.dz);
  } else {
    // 3/4-way Junction or Dead-end: Central Deck Pad + Sloped Connected Arms
    const hub = new THREE.Mesh(geoBox, mats.matAsphaltPlain);
    hub.scale.set(2.4, 0.14, 2.4);
    hub.position.set(0, centerLocalY - 0.06, 0);
    registerMesh(hub, mats.matAsphaltPlain, true);

    const hubGirder = new THREE.Mesh(geoBox, mats.matGirder);
    hubGirder.scale.set(2.44, 0.32, 2.44);
    hubGirder.position.set(0, centerLocalY - 0.28, 0);
    registerMesh(hubGirder, mats.matGirder, false);

    for (let i = 0; i < 4; i++) {
      const dv = DIRS_4[i];
      const ey = edgeArr[i];
      if (ey !== null) {
        const endLocalY = ey - tileBaseY;
        const SEGS = 4;
        const samples = Array.from({ length: SEGS + 1 }, (_, k) => {
          const t = k / SEGS;
          const dist = 1.05 + t * (HALF_TILE - 1.05);
          return {
            cx: dv.dx * dist,
            cy: centerLocalY + (endLocalY - centerLocalY) * t,
            cz: dv.dz * dist,
          };
        });
        addSpanElements(samples, dv.dx, dv.dz);
      } else {
        // End parapet wall on unconnected hub face
        const wall = new THREE.Mesh(geoBox, mats.matConcrete);
        wall.scale.set(dv.dx !== 0 ? 0.16 : 2.42, 0.3, dv.dz !== 0 ? 0.16 : 2.42);
        wall.position.set(dv.dx * 1.15, centerLocalY + 0.12, dv.dz * 1.15);
        registerMesh(wall, mats.matConcrete, false);
      }
    }
  }

  // Bridge Piers, Portal Frames over Ground Roads, & Iconic Cable-Stayed River Pylons
  const terrainAtCenter = sampleSmoothTerrainHeight(grid, wx, wz) - tileBaseY;
  const clearanceAtCenter = centerLocalY - terrainAtCenter;
  const pierBottomY = isWaterTile(tile) ? tile.terrainHeight - tileBaseY - 0.35 : terrainAtCenter - 0.35;

  if (clearanceAtCenter >= 0.92) {
    const pierTopY = centerLocalY - 0.4;
    const pierH = Math.max(0.4, pierTopY - pierBottomY);
    const pierMidY = (pierTopY + pierBottomY) * 0.5;

    if (tile.structure === 'road') {
      // Straddle portal columns framing the lower avenue cleanly without blocking traffic lanes
      for (const px of [-1.62, 1.62]) {
        for (const pz of [-1.62, 1.62]) {
          const col = new THREE.Mesh(geoCyl, mats.matGirder);
          col.scale.set(0.28, pierH, 0.28);
          col.position.set(px, pierMidY, pz);
          registerMesh(col, mats.matGirder, false);
        }
      }
      const cap = new THREE.Mesh(geoBox, mats.matDarkConcrete);
      cap.scale.set(3.48, 0.26, 0.54);
      cap.position.set(0, pierTopY - 0.04, 0);
      registerMesh(cap, mats.matDarkConcrete, false);
    } else if (isWaterTile(tile) || (x + z) % 2 === 0) {
      // Flared concrete bridge pier + footing
      const col = new THREE.Mesh(geoCyl, mats.matGirder);
      col.scale.set(0.76, pierH, 0.76);
      col.position.set(0, pierMidY, 0);
      registerMesh(col, mats.matGirder, false);

      const cap = new THREE.Mesh(geoBox, mats.matDarkConcrete);
      cap.scale.set(straightNS ? 2.25 : 0.78, 0.28, straightNS ? 0.78 : 2.25);
      cap.position.set(0, pierTopY - 0.04, 0);
      registerMesh(cap, mats.matDarkConcrete, false);

      if (isWaterTile(tile)) {
        const footing = new THREE.Mesh(geoBox, mats.matDarkConcrete);
        footing.scale.set(1.3, 0.45, 1.3);
        footing.position.set(0, WATER_LEVEL - tileBaseY - 0.12, 0);
        registerMesh(footing, mats.matDarkConcrete, false);
      }
    }

    // Landmark Cable-Stayed Bridge Pylons whenever contiguous bridge span length >= CABLE_SPAN (3)
    const spanAxisDx = straightEW ? 1 : 0;
    const spanAxisDz = straightNS ? 1 : 0;
    const spanLen =
      straightEW || straightNS ? computeContiguousBridgeSpanLength(grid, x, z, spanAxisDx, spanAxisDz) : 0;
    const prevIsBridge =
      inBounds(x - spanAxisDx, z - spanAxisDz) &&
      Boolean(
        grid[z - spanAxisDz][x - spanAxisDx].elevatedRoad &&
          (grid[z - spanAxisDz][x - spanAxisDz].elevatedRoad!.elevation === 2 ||
            isWaterTile(grid[z - spanAxisDz][x - spanAxisDz])),
      );
    const nextIsBridge =
      inBounds(x + spanAxisDx, z + spanAxisDz) &&
      Boolean(
        grid[z + spanAxisDz][x + spanAxisDx].elevatedRoad &&
          (grid[z + spanAxisDz][x + spanAxisDz].elevatedRoad!.elevation === 2 ||
            isWaterTile(grid[z + spanAxisDz][x + spanAxisDz])),
      );
    const axisCoord = straightEW ? x : z;
    if (
      elev.elevation === 2 &&
      (straightEW || straightNS) &&
      spanLen >= CABLE_SPAN &&
      ((prevIsBridge && nextIsBridge && axisCoord % 2 === 0) ||
        (isWaterTile(tile) && (axisCoord % 2 === 0 || (!prevIsBridge && !nextIsBridge))))
    ) {
      const pylonH = 3.25;
      const pylonTopY = centerLocalY + pylonH;
      const lateralOffsets = straightEW ? [[0, -1.24], [0, 1.24]] : [[-1.24, 0], [1.24, 0]];
      const cableMat = tile.isBridgeLightUp && mats.matLightUp ? mats.matLightUp : mats.matSteel;

      for (const [ox, oz] of lateralOffsets) {
        const mast = new THREE.Mesh(geoBox, mats.matPylonWhite);
        mast.scale.set(0.2, pylonH + 0.4, 0.2);
        mast.position.set(ox, centerLocalY + pylonH * 0.5 - 0.1, oz);
        registerMesh(mast, mats.matPylonWhite, false);

        if (tile.isBridgeLightUp && mats.matLightUp) {
          const beaconCap = new THREE.Mesh(geoBox, mats.matLightUp);
          beaconCap.scale.set(0.24, 0.26, 0.24);
          beaconCap.position.set(ox, pylonTopY + 0.16, oz);
          registerMesh(beaconCap, mats.matLightUp, false);
        }

        // Diagonal steel stay cables anchoring fore & aft along the deck shoulders
        for (const spanSign of [-1, 1]) {
          for (const distFrac of [0.85, 1.65]) {
            const ax = straightEW ? spanSign * distFrac : ox * 0.96;
            const az = straightNS ? spanSign * distFrac : oz * 0.96;
            const sx = ox;
            const sz = oz;
            const sy = pylonTopY - (distFrac > 1.2 ? 0.18 : 0.62);
            const ey = centerLocalY + 0.14;
            const dx = ax - sx;
            const dy = ey - sy;
            const dz = az - sz;
            const len = Math.hypot(dx, dy, dz);

            const cable = new THREE.Mesh(geoCyl, cableMat);
            cable.scale.set(0.032, len, 0.032);
            cable.position.set((sx + ax) * 0.5, (sy + ey) * 0.5, (sz + az) * 0.5);
            const dirVec = new THREE.Vector3(dx, dy, dz).normalize();
            cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirVec);
            registerMesh(cable, cableMat, false);
          }
        }
      }
      // Crossbeam connecting twin bridge towers at top
      const beam = new THREE.Mesh(geoBox, mats.matPylonWhite);
      beam.scale.set(straightEW ? 0.22 : 2.68, 0.22, straightEW ? 2.68 : 0.22);
      beam.position.set(0, pylonTopY - 0.28, 0);
      registerMesh(beam, mats.matPylonWhite, false);
    }
  }

  return elevGroup;
}
