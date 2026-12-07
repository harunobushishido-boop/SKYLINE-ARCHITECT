import * as THREE from 'three';
import { InfoViewMode, StructureType, TILE_SIZE, TileState, ToolId } from '../sim/types';
import { WATER_LEVEL, gridToWorldCenter } from '../sim/engine';
import { ProceduralTextureCache } from './textures';
import {
  buildElevatedRoadGroup,
  buildSlopedGroundRoadGeometries,
  sampleSmoothTerrainHeight,
} from './roadGeometry';

export interface TileMeshExtras {
  canalMask?: number;
  subwayMask?: number;
  weddingActive?: boolean;
  queueCount?: number;
}

export interface ModelFactory {
  createTileMeshGroup: (
    tile: TileState,
    pipeMask: number,
    cableMask: number,
    grid: TileState[][],
    elevDeckY: Float32Array,
    extras?: TileMeshExtras,
  ) => THREE.Group;
  disposeGroupGeometries: (group: THREE.Group) => void;
  createCarMesh: (colorIndex: number) => THREE.Group;
  createTrainMesh: (carCount: number, colorIndex: number, colorHexOverride?: number) => THREE.Group;
  createWaterbusMesh: () => THREE.Group;
  createAirplaneMesh: () => THREE.Group;
  createHelicopterMesh: () => THREE.Group;
  createGhostMesh: (structure: ToolId | StructureType) => THREE.Group;
  createWarningSprites: (
    hasPowerIssue: boolean,
    hasWaterIssue: boolean,
    hasWasteIssue?: boolean,
    hasDissatIssue?: boolean,
  ) => THREE.Group;
  applyVisualMode: (
    group: THREE.Group,
    tile: TileState,
    mode: InfoViewMode,
    showConduits?: boolean,
    showSubway?: boolean,
  ) => void;
  dispose: () => void;
}

const CAR_COLORS = [0xb91c1c, 0x1d4ed8, 0xd97706, 0xe2e8f0, 0x0f766e, 0x334155];
const HOUSE_WALL_COLORS = [0xf5ebd6, 0xe8edf2, 0xf2dfc4, 0xdbe6ec];
const HOUSE_ROOF_COLORS = [0x8c2f23, 0x374151, 0x7c3a22, 0x28514e];
const AWNING_COLORS = [0xb91c1c, 0x1d4ed8, 0x047857, 0xb45309];

export function createModelFactory(textures: ProceduralTextureCache): ModelFactory {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared realistic PBR materials
  const matConcrete = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd0d7df,
      map: textures.concreteFacadeMap,
      roughness: 0.84,
      metalness: 0.04,
    }),
  );
  const matDarkConcrete = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c6673,
      map: textures.concreteFacadeMap,
      roughness: 0.9,
      metalness: 0.05,
    }),
  );
  const matRoofGravel = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7b838e,
      map: textures.roofGravelMap,
      roughness: 0.93,
      metalness: 0.02,
    }),
  );
  const matGlass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      map: textures.glassFacadeMap,
      roughness: 0.14,
      metalness: 0.45,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.35,
    }),
  );
  const matSteel = trackMat(new THREE.MeshStandardMaterial({ color: 0x9aa6b4, roughness: 0.28, metalness: 0.82 }));
  const matDarkSteel = trackMat(new THREE.MeshStandardMaterial({ color: 0x2b3544, roughness: 0.44, metalness: 0.72 }));
  const matCorrugated = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      bumpMap: textures.corrugatedBump,
      bumpScale: 0.09,
      roughness: 0.54,
      metalness: 0.46,
    }),
  );
  const matBrick = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a38c,
      map: textures.brickFacadeMap,
      roughness: 0.86,
      metalness: 0.02,
    }),
  );
  const matFireRed = trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.18 }));
  const matPoliceBlue = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.38, metalness: 0.25 }));
  const matBeaconBlue = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.1,
    }),
  );
  const matBeaconRed = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf87171,
      emissive: 0xef4444,
      emissiveIntensity: 1.25,
      roughness: 0.15,
      metalness: 0.1,
    }),
  );
  const matSignalGreen = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 1.2, roughness: 0.2 }),
  );
  const matTreeTrunk = trackMat(new THREE.MeshStandardMaterial({ color: 0x563922, roughness: 0.92, metalness: 0.0 }));
  const matFoliageA = trackMat(new THREE.MeshStandardMaterial({ color: 0x2d5e34, roughness: 0.85, metalness: 0.0 }));
  const matFoliageB = trackMat(new THREE.MeshStandardMaterial({ color: 0x3e7744, roughness: 0.82, metalness: 0.0 }));
  const matParkLawn = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6f9e58,
      map: textures.grassMap,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const matWater = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.09,
      metalness: 0.15,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      emissive: 0x075985,
      emissiveIntensity: 0.18,
    }),
  );
  const matWhiteClean = trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.48, metalness: 0.08 }));
  const matCopper = trackMat(new THREE.MeshStandardMaterial({ color: 0xc26d27, roughness: 0.28, metalness: 0.82 }));
  const matNeonCyan = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9, roughness: 0.22 }),
  );
  const matNeonAmber = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.85, roughness: 0.22 }),
  );
  const matRuined = trackMat(new THREE.MeshStandardMaterial({ color: 0x393432, roughness: 0.96, metalness: 0.04 }));
  const matZoneRes = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8, transparent: true, opacity: 0.52 }),
  );
  const matZoneCom = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.8, transparent: true, opacity: 0.52 }),
  );
  const matZoneInd = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.8, transparent: true, opacity: 0.52 }),
  );
  const matLampWarm = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfde047,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    }),
  );
  const matHeadlight = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfefce8,
      emissive: 0xfef08a,
      emissiveIntensity: 0.95,
      roughness: 0.15,
    }),
  );
  const matTire = trackMat(new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.88, metalness: 0.05 }));
  const matWindshield = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x111c2d,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    }),
  );

  // Pre-cached building & vehicle material pools (prevents per-tile/per-car shader bloat)
  const houseWallMats = HOUSE_WALL_COLORS.map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0.02 })),
  );
  const houseRoofMats = HOUSE_ROOF_COLORS.map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.66, metalness: 0.06 })),
  );
  const aptFacadeMats = [0xe4d5bc, 0xd49b82, 0xcbd5e1, 0xd4be9b].map((c) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: c,
        map: textures.windowGridMap,
        roughness: 0.74,
        metalness: 0.04,
      }),
    ),
  );
  const towerFacadeMats = [0xe2cfa7, 0xc78971, 0xd8d1c7, 0xaab9c5].map((c) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        color: c,
        map: textures.windowGridMap,
        roughness: 0.7,
        metalness: 0.05,
      }),
    ),
  );
  const awningMats = AWNING_COLORS.map((c) =>
    trackMat(new THREE.MeshStandardMaterial({ color: c, roughness: 0.62, metalness: 0.05 })),
  );
  const carBodyMats = CAR_COLORS.map((c) =>
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: c,
        roughness: 0.22,
        metalness: 0.38,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      }),
    ),
  );
  const vanBodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      roughness: 0.28,
      metalness: 0.22,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
    }),
  );
  const matBusBody = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0d9488,
      roughness: 0.24,
      metalness: 0.28,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    }),
  );
  const matSolarPanel = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x172554,
      roughness: 0.18,
      metalness: 0.55,
      clearcoat: 0.85,
      clearcoatRoughness: 0.08,
    }),
  );
  const matEcoGreen = trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65, metalness: 0.06 }));
  const matGold = trackMat(new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.78 }));
  const matBallast = trackMat(new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.94, metalness: 0.04 }));
  const matRailSteel = trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.85 }));
  const matSleeperWood = trackMat(new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.9, metalness: 0.02 }));
  const matFlowerPink = trackMat(new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.7 }));
  const matFlowerYellow = trackMat(new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 }));
  const matFlowerBlue = trackMat(new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.7 }));
  const trainLiveryMats = [0x0284c7, 0x059669, 0xdc2626].map((c) =>
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: c,
        roughness: 0.2,
        metalness: 0.32,
        clearcoat: 0.95,
        clearcoatRoughness: 0.08,
      }),
    ),
  );
  const matBrakeIdle = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.1,
      roughness: 0.2,
    }),
  );
  const matBrakeGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 2.2,
      roughness: 0.18,
    }),
  );

  // Underground water pipe & power cable materials (visible X-Ray style in Utility view or pipe/cable build mode)
  const matPipeActive = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      depthTest: false,
      transparent: true,
      opacity: 0.96,
    }),
  );
  const matPipeDry = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0284c7,
      depthTest: false,
      transparent: true,
      opacity: 0.88,
    }),
  );
  const matCableActive = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      depthTest: false,
      transparent: true,
      opacity: 0.96,
    }),
  );
  const matCableDead = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      depthTest: false,
      transparent: true,
      opacity: 0.85,
    }),
  );
  const matSubwayTube = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      depthTest: false,
      transparent: true,
      opacity: 0.94,
    }),
  );
  const matSubwayHub = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      depthTest: false,
      transparent: true,
      opacity: 0.96,
    }),
  );
  const matBridgeLightUp = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.65,
      roughness: 0.2,
    }),
  );
  const matWoodDeck = trackMat(new THREE.MeshStandardMaterial({ color: 0x9c6b3f, roughness: 0.82, metalness: 0.02 }));
  const matCanalStone = trackMat(new THREE.MeshStandardMaterial({ color: 0xc4ccd6, roughness: 0.8, metalness: 0.04 }));
  const matLightBeam = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const matSurfaceXray = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      roughness: 0.7,
    }),
  );

  // Road materials cached per mask (0..15) with aggregate roughness variation
  const roadNormalMats = textures.roadTextures.map((tex) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughnessMap: textures.asphaltRoughMap,
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.04,
      }),
    ),
  );
  const matElevAsphalt = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262c35,
      roughnessMap: textures.asphaltRoughMap,
      roughness: 0.86,
      metalness: 0.05,
    }),
  );
  const matElevHighway = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.elevHighwayMap,
      roughnessMap: textures.asphaltRoughMap,
      color: 0xffffff,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );
  const matBridgeGirder = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      map: textures.concreteFacadeMap,
      roughness: 0.84,
      metalness: 0.08,
    }),
  );

  // Utility & Traffic overlay materials
  const matUtilConnected = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      roughness: 0.45,
    }),
  );
  const matUtilMissing = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      roughness: 0.45,
    }),
  );
  const matUtilBldgConnected = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.55,
      depthWrite: true,
      roughness: 0.4,
    }),
  );
  const matUtilBldgMissing = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf87171,
      emissive: 0xdc2626,
      emissiveIntensity: 0.65,
      transparent: true,
      opacity: 0.6,
      depthWrite: true,
      roughness: 0.4,
    }),
  );
  const matTrafficGreen = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.45, roughness: 0.55 }),
  );
  const matTrafficYellow = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.55, roughness: 0.55 }),
  );
  const matTrafficRed = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 0.75, roughness: 0.5 }),
  );

  // Shared geometries + custom architectural profiles (cooling tower hyperboloid, rounded foliage clusters)
  const geoRoadTile = trackGeo(new THREE.BoxGeometry(TILE_SIZE, 0.1, TILE_SIZE));
  const geoZonePad = trackGeo(new THREE.PlaneGeometry(TILE_SIZE * 0.88, TILE_SIZE * 0.88));
  geoZonePad.rotateX(-Math.PI / 2);
  const geoBox = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const geoCyl = trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 12));
  const geoSphere = trackGeo(new THREE.IcosahedronGeometry(0.5, 1));
  const geoCone4 = trackGeo(new THREE.ConeGeometry(0.75, 1, 4));
  geoCone4.rotateY(Math.PI / 4);
  const geoConePine = trackGeo(new THREE.ConeGeometry(0.55, 1, 9));
  const geoTorusRing = trackGeo(new THREE.TorusGeometry(1, 0.055, 8, 28));
  const geoConicalRoof = trackGeo(new THREE.ConeGeometry(0.56, 1, 16));

  // Hyperboloid Cooling Tower profile (LatheGeometry)
  const coolingPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const r = 0.62 + 0.38 * Math.pow(t - 0.72, 2) * 2.1;
    coolingPts.push(new THREE.Vector2(r, t * 3.5));
  }
  const geoCoolingTower = trackGeo(new THREE.LatheGeometry(coolingPts, 18));

  const addPart = (
    group: THREE.Group,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    sx: number,
    sy: number,
    sz: number,
    px: number,
    py: number,
    pz: number,
    ry = 0,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat);
    m.scale.set(sx, sy, sz);
    m.position.set(px, py, pz);
    if (ry !== 0) m.rotation.y = ry;
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.origMaterial = mat;
    group.add(m);
    return m;
  };

  // Multi-tiered realistic park tree (trunk + organic foliage canopy clusters)
  const addTree = (group: THREE.Group, px: number, pz: number, scale = 1) => {
    addPart(group, geoCyl, matTreeTrunk, 0.14 * scale, 0.7 * scale, 0.14 * scale, px, 0.35 * scale, pz);
    addPart(group, geoSphere, matFoliageA, 0.92 * scale, 0.85 * scale, 0.92 * scale, px, 0.98 * scale, pz);
    addPart(group, geoSphere, matFoliageB, 0.7 * scale, 0.72 * scale, 0.7 * scale, px + 0.16 * scale, 1.32 * scale, pz - 0.1 * scale);
    addPart(group, geoSphere, matFoliageA, 0.6 * scale, 0.58 * scale, 0.6 * scale, px - 0.15 * scale, 1.24 * scale, pz + 0.12 * scale);
  };

  const addConduitMesh = (
    parent: THREE.Group,
    mask: number,
    kind: 'pipe' | 'cable',
    mat: THREE.Material,
    offsetZ: number,
    yLocal: number,
  ) => {
    const radius = kind === 'pipe' ? 0.38 : 0.24;
    const cx = kind === 'pipe' ? -0.42 : 0.42;
    const cz = offsetZ;

    const hub = new THREE.Mesh(geoCyl, mat);
    hub.scale.set(radius * 1.45, radius * 1.1, radius * 1.45);
    hub.position.set(cx, yLocal, cz);
    hub.userData.origMaterial = mat;
    hub.userData.conduitKind = kind;
    hub.renderOrder = 30;
    parent.add(hub);

    const arms: Array<{ bit: number }> = [{ bit: 1 }, { bit: 4 }, { bit: 2 }, { bit: 8 }];
    for (const a of arms) {
      if ((mask & a.bit) !== 0 || mask === 0) {
        const segLen = mask === 0 ? 1.4 : 2.18;
        const m = new THREE.Mesh(geoBox, mat);
        if (a.bit === 1 || a.bit === 4) {
          m.scale.set(radius, radius * 0.9, segLen);
          m.position.set(cx, yLocal, a.bit === 1 ? -segLen / 2 : segLen / 2);
        } else {
          m.scale.set(segLen, radius * 0.9, radius);
          m.position.set(a.bit === 2 ? segLen / 2 : -segLen / 2, yLocal, cz);
        }
        m.userData.origMaterial = mat;
        m.userData.conduitKind = kind;
        m.renderOrder = 30;
        parent.add(m);
        if (mask === 0) break;
      }
    }
  };

  const addRailTrackMesh = (
    group: THREE.Group,
    tile: TileState,
    tileBaseY: number,
  ) => {
    const mask = tile.railMask || 0;
    const isWater = tile.terrainHeight <= WATER_LEVEL;
    const isCrossing = tile.structure === 'road';
    const isStation = tile.structure === 'train_station';
    const railY = isWater ? 0.28 : isCrossing ? 0.08 : 0.14;

    if (isWater) {
      // Concrete river piers + steel truss deck for railway water bridge
      addPart(group, geoCyl, matDarkConcrete, 0.72, 1.8, 0.72, 0, -0.7, 0);
      addPart(group, geoBox, matDarkSteel, TILE_SIZE * 0.48, 0.16, TILE_SIZE, 0, 0.16, 0);
      for (const sx of [-1.05, 1.05]) {
        addPart(group, geoBox, matRailSteel, 0.1, 0.9, TILE_SIZE, sx, 0.65, 0);
        addPart(group, geoBox, matRailSteel, 0.12, 0.1, TILE_SIZE, sx, 1.1, 0);
        for (const sz of [-1.4, 0, 1.4]) {
          addPart(group, geoBox, matRailSteel, 0.1, 0.9, 0.12, sx, 0.65, sz);
        }
      }
      if ((mask & (2 | 8)) !== 0 && (mask & (1 | 4)) === 0) {
        // Rotate E-W bridge trusses if pure horizontal track
        const ewBridge = new THREE.Group();
        addPart(ewBridge, geoBox, matDarkSteel, TILE_SIZE, 0.16, TILE_SIZE * 0.48, 0, 0.16, 0);
        for (const sz of [-1.05, 1.05]) {
          addPart(ewBridge, geoBox, matRailSteel, TILE_SIZE, 0.1, 0.12, 0, 1.1, sz);
          for (const sx of [-1.4, 0, 1.4]) {
            addPart(ewBridge, geoBox, matRailSteel, 0.12, 0.9, 0.1, sx, 0.65, sz);
          }
        }
        group.add(ewBridge);
      }
    } else if (!isCrossing && !isStation) {
      // Crushed stone ballast embankment seated firmly into terrain
      addPart(group, geoBox, matBallast, 1.45, 0.24, 1.45, 0, 0.02, 0);
      if ((mask & 1) !== 0) addPart(group, geoBox, matBallast, 1.38, 0.24, 1.35, 0, 0.02, -1.32);
      if ((mask & 4) !== 0) addPart(group, geoBox, matBallast, 1.38, 0.24, 1.35, 0, 0.02, 1.32);
      if ((mask & 2) !== 0) addPart(group, geoBox, matBallast, 1.35, 0.24, 1.38, 1.32, 0.02, 0);
      if ((mask & 8) !== 0) addPart(group, geoBox, matBallast, 1.35, 0.24, 1.38, -1.32, 0.02, 0);
      if (mask === 0) addPart(group, geoBox, matBallast, 3.6, 0.24, 1.38, 0, 0.02, 0);
    }

    const gauge = 0.44;
    const drawArm = (dx: number, dz: number, len: number) => {
      const horiz = dx !== 0;
      const cx = dx * (len / 2);
      const cz = dz * (len / 2);
      // Timber sleepers
      if (!isCrossing) {
        const steps = Math.max(2, Math.round(len / 0.48));
        for (let i = 0; i < steps; i++) {
          const t = (i + 0.5) / steps;
          const sx = dx * len * t;
          const sz = dz * len * t;
          addPart(
            group,
            geoBox,
            matSleeperWood,
            horiz ? 0.16 : 1.05,
            0.06,
            horiz ? 1.05 : 0.16,
            sx,
            railY,
            sz,
          );
        }
      }
      // Twin steel rails
      for (const offset of [-gauge / 2, gauge / 2]) {
        addPart(
          group,
          geoBox,
          matRailSteel,
          horiz ? len : 0.09,
          0.07,
          horiz ? 0.09 : len,
          cx + (horiz ? 0 : offset),
          railY + 0.04,
          cz + (horiz ? offset : 0),
        );
      }
    };

    if (mask === 0) {
      drawArm(-1, 0, 1.8);
      drawArm(1, 0, 1.8);
    } else {
      if ((mask & 1) !== 0) drawArm(0, -1, 2.02);
      if ((mask & 4) !== 0) drawArm(0, 1, 2.02);
      if ((mask & 2) !== 0) drawArm(1, 0, 2.02);
      if ((mask & 8) !== 0) drawArm(-1, 0, 2.02);
    }

    // Center rail joiner plate
    addPart(group, geoBox, matSleeperWood, 0.9, 0.05, 0.9, 0, railY, 0);

    // Railroad level crossing warning crossbucks & red/white gate bars
    if (isCrossing) {
      for (const [cx, cz] of [
        [-1.35, -1.35],
        [1.35, 1.35],
      ]) {
        addPart(group, geoCyl, matDarkSteel, 0.08, 1.15, 0.08, cx, 0.58 + tileBaseY * 0, cz);
        addPart(group, geoBox, matWhiteClean, 0.65, 0.1, 0.06, cx, 1.05, cz, Math.PI / 4);
        addPart(group, geoBox, matFireRed, 0.65, 0.1, 0.06, cx, 1.05, cz, -Math.PI / 4);
        const gateDir = cx < 0 ? 1 : -1;
        addPart(group, geoBox, matFireRed, 1.1, 0.07, 0.07, cx + gateDir * 0.55, 0.58, cz);
        addPart(group, geoBox, matWhiteClean, 0.36, 0.08, 0.08, cx + gateDir * 0.55, 0.58, cz);
      }
    }
  };

  const createTileMeshGroup: ModelFactory['createTileMeshGroup'] = (
    tile,
    pipeMask,
    cableMask,
    grid,
    elevDeckY,
    extras,
  ) => {
    const group = new THREE.Group();
    const dynamicGeos: THREE.BufferGeometry[] = [];
    const trackDynamicGeo = (g: THREE.BufferGeometry) => {
      dynamicGeos.push(g);
      return g;
    };
    group.userData.dynamicGeos = dynamicGeos;
    group.userData.smokeEmitters = [] as THREE.Vector3[];

    const tileBaseY = tile.terrainHeight <= WATER_LEVEL ? 0 : tile.terrainHeight;
    const { wx, wz } = gridToWorldCenter(tile.x, tile.z);
    const canalMask = extras?.canalMask ?? (tile.canalMask || 0);
    const subwayMask = extras?.subwayMask ?? (tile.subwayMask || 0);
    const weddingActive = Boolean(extras?.weddingActive);
    const queueCount = extras?.queueCount ?? 0;

    // Underground Water Pipe & Power Cable Sub-Group (visible in Utility/Underground view or pipe/cable build mode)
    if (tile.hasWaterPipe || tile.hasPowerCable) {
      const conduitGroup = new THREE.Group();
      conduitGroup.userData.isConduitGroup = true;
      conduitGroup.visible = false;
      const isWater = tile.terrainHeight <= WATER_LEVEL;
      const conduitY = isWater ? tile.terrainHeight + 0.25 : 0.24;

      if (tile.hasWaterPipe) {
        addConduitMesh(
          conduitGroup,
          pipeMask,
          'pipe',
          tile.connectedToWaterGrid ? matPipeActive : matPipeDry,
          -0.25,
          conduitY,
        );
      }
      if (tile.hasPowerCable) {
        addConduitMesh(
          conduitGroup,
          cableMask,
          'cable',
          tile.connectedToPowerGrid ? matCableActive : matCableDead,
          0.25,
          conduitY + 0.04,
        );
      }
      group.add(conduitGroup);
    }

    // Underground Subway Tunnel Sub-Group (visible in Underground info view / subway layer)
    if (tile.hasSubwayTunnel || tile.structure === 'subway_station' || tile.structure === 'interchange_station') {
      const subGroup = new THREE.Group();
      subGroup.userData.isSubwayGroup = true;
      subGroup.visible = false;
      const subY = (tile.terrainHeight <= WATER_LEVEL ? tile.terrainHeight : 0) - 0.65;
      const isStation = tile.structure === 'subway_station' || tile.structure === 'interchange_station';
      const hubMat = isStation ? matSubwayHub : matSubwayTube;

      const hub = new THREE.Mesh(geoCyl, hubMat);
      const hubScale = tile.structure === 'interchange_station' ? 1.35 : isStation ? 0.95 : 0.56;
      hub.scale.set(hubScale, 0.44, hubScale);
      hub.position.set(0, subY, 0);
      hub.userData.origMaterial = hubMat;
      hub.userData.conduitKind = 'subway';
      hub.renderOrder = 32;
      subGroup.add(hub);

      const subArms = [{ bit: 1, dx: 0, dz: -1 }, { bit: 2, dx: 1, dz: 0 }, { bit: 4, dx: 0, dz: 1 }, { bit: 8, dx: -1, dz: 0 }];
      for (const a of subArms) {
        if ((subwayMask & a.bit) !== 0 || subwayMask === 0) {
          const segLen = subwayMask === 0 ? 1.5 : 2.15;
          const tube = new THREE.Mesh(geoBox, matSubwayTube);
          if (a.dx === 0) {
            tube.scale.set(0.42, 0.34, segLen);
            tube.position.set(0, subY, a.dz * (segLen * 0.5));
          } else {
            tube.scale.set(segLen, 0.34, 0.42);
            tube.position.set(a.dx * (segLen * 0.5), subY, 0);
          }
          tube.userData.origMaterial = matSubwayTube;
          tube.userData.conduitKind = 'subway';
          tube.renderOrder = 32;
          subGroup.add(tube);
          if (subwayMask === 0) break;
        }
      }
      group.add(subGroup);
    }

    // Carved Canal Quay Embankment & Arched Canal Bridge (when tile.hasCanal)
    if (tile.hasCanal) {
      const quayY = WATER_LEVEL - tileBaseY + 0.12;
      const wallH = 1.15;
      if ((canalMask & 1) === 0) addPart(group, geoBox, matCanalStone, TILE_SIZE, wallH, 0.28, 0, quayY - 0.32, -TILE_SIZE / 2 + 0.14);
      if ((canalMask & 4) === 0) addPart(group, geoBox, matCanalStone, TILE_SIZE, wallH, 0.28, 0, quayY - 0.32, TILE_SIZE / 2 - 0.14);
      if ((canalMask & 2) === 0) addPart(group, geoBox, matCanalStone, 0.28, wallH, TILE_SIZE, TILE_SIZE / 2 - 0.14, quayY - 0.32, 0);
      if ((canalMask & 8) === 0) addPart(group, geoBox, matCanalStone, 0.28, wallH, TILE_SIZE, -TILE_SIZE / 2 + 0.14, quayY - 0.32, 0);
      // Warm canal bank lamps on corners
      addPart(group, geoCyl, matDarkSteel, 0.08, 0.72, 0.08, -1.78, quayY + 0.45, -1.78);
      addPart(group, geoSphere, matLampWarm, 0.16, 0.16, 0.16, -1.78, quayY + 0.85, -1.78);

      if (tile.structure === 'road') {
        // Arched road bridge deck spanning cleanly over the canal water
        const bridgeY = WATER_LEVEL - tileBaseY + 0.65;
        const deckMat = roadNormalMats[tile.roadMask & 15];
        addPart(group, geoBox, deckMat, TILE_SIZE, 0.14, 2.75, 0, bridgeY, 0);
        addPart(group, geoBox, matCanalStone, TILE_SIZE, 0.28, 0.18, 0, bridgeY + 0.14, -1.35);
        addPart(group, geoBox, matCanalStone, TILE_SIZE, 0.28, 0.18, 0, bridgeY + 0.14, 1.35);
        addPart(group, geoBox, matDarkConcrete, 0.45, 0.95, 2.8, -1.75, bridgeY - 0.45, 0);
        addPart(group, geoBox, matDarkConcrete, 0.45, 0.95, 2.8, 1.75, bridgeY - 0.45, 0);
      }
    }

    // Unbuilt zone pad
    if (tile.structure === 'none' && tile.zone) {
      const mat =
        tile.zone === 'residential' ? matZoneRes : tile.zone === 'commercial' ? matZoneCom : matZoneInd;
      const pad = new THREE.Mesh(geoZonePad, mat);
      pad.position.y = 0.04;
      pad.receiveShadow = true;
      pad.userData.origMaterial = mat;
      group.add(pad);
      return group;
    }

    if (tile.structure === 'road' && !tile.hasCanal) {
      const roadMat = roadNormalMats[tile.roadMask & 15];
      const { topGeo, skirtGeo } = buildSlopedGroundRoadGeometries(grid, tile.x, tile.z, tileBaseY);
      trackDynamicGeo(topGeo);
      trackDynamicGeo(skirtGeo);

      const roadMesh = new THREE.Mesh(topGeo, roadMat);
      roadMesh.receiveShadow = true;
      roadMesh.userData.origMaterial = roadMat;
      roadMesh.userData.isRoadSurface = true;
      roadMesh.userData.isGroundRoad = true;
      group.add(roadMesh);

      const skirt = new THREE.Mesh(skirtGeo, matDarkConcrete);
      skirt.userData.origMaterial = matDarkConcrete;
      group.add(skirt);

      // Check connection count for Traffic Signals vs Streetlamps
      const m = tile.roadMask;
      const connCount = ((m & 1) ? 1 : 0) + ((m & 2) ? 1 : 0) + ((m & 4) ? 1 : 0) + ((m & 8) ? 1 : 0);

      if (!tile.elevatedRoad) {
        if (connCount >= 3) {
          // Cantilever traffic signal poles anchored cleanly to local terrain slope
          for (const [sx, sz, armX, armZ] of [
            [-1.62, 1.62, -0.82, 1.62],
            [1.62, -1.62, 0.82, -1.62],
          ]) {
            const localGroundY = sampleSmoothTerrainHeight(grid, wx + sx, wz + sz) - tileBaseY;
            addPart(group, geoCyl, matDarkSteel, 0.08, 1.35, 0.08, sx, localGroundY + 0.72, sz);
            addPart(group, geoBox, matDarkSteel, 1.65, 0.07, 0.07, armX, localGroundY + 1.36, armZ);
            addPart(group, geoBox, matDarkSteel, 0.18, 0.34, 0.14, armX * 0.65, localGroundY + 1.24, armZ);
            addPart(
              group,
              geoBox,
              sx < 0 ? matBeaconRed : matSignalGreen,
              0.1,
              0.1,
              0.16,
              armX * 0.65,
              localGroundY + 1.3,
              armZ,
            );
          }
        } else if ((tile.x + tile.z) % 2 === 0) {
          // Warm CS2 sidewalk streetlamps anchored to local slope height
          const cornerX = m === (2 | 8) ? 0 : -1.64;
          const cornerZ = m === (1 | 4) ? 0 : 1.64;
          const localGroundY = sampleSmoothTerrainHeight(grid, wx + cornerX, wz + cornerZ) - tileBaseY;
          addPart(group, geoCyl, matDarkSteel, 0.07, 1.22, 0.07, cornerX, localGroundY + 0.66, cornerZ);
          addPart(group, geoBox, matDarkSteel, 0.38, 0.06, 0.08, cornerX * 0.82, localGroundY + 1.26, cornerZ * 0.82);
          addPart(group, geoBox, matLampWarm, 0.16, 0.06, 0.11, cornerX * 0.74, localGroundY + 1.22, cornerZ * 0.74);
        }
      }
    }

    if (tile.elevatedRoad) {
      const elevGroup = buildElevatedRoadGroup(
        grid,
        elevDeckY,
        tile.x,
        tile.z,
        tileBaseY,
        {
          matHighway: matElevHighway,
          matAsphaltPlain: matElevAsphalt,
          matGirder: matBridgeGirder,
          matConcrete,
          matDarkConcrete,
          matSteel,
          matPylonWhite: matWhiteClean,
          matLightUp: matBridgeLightUp,
        },
        geoBox,
        geoCyl,
        trackDynamicGeo,
      );
      group.add(elevGroup);
    }

    if (tile.hasRail) {
      addRailTrackMesh(group, tile, tileBaseY);
    }

    if (tile.structure === 'road' || tile.structure === 'none' || tile.merged?.role === 'part') {
      return group;
    }

    // Determine multi-tile building container (origin of 2x1 / 1x2 / 2x2 merge centers between spanned tiles)
    const spanX = tile.merged?.role === 'origin' ? tile.merged.spanX : 1;
    const spanZ = tile.merged?.role === 'origin' ? tile.merged.spanZ : 1;
    const bldgOffsetX = ((spanX - 1) * TILE_SIZE) / 2;
    const bldgOffsetZ = ((spanZ - 1) * TILE_SIZE) / 2;
    const bldg = spanX > 1 || spanZ > 1 ? new THREE.Group() : group;
    if (bldg !== group) {
      bldg.position.set(bldgOffsetX, 0, bldgOffsetZ);
      group.add(bldg);
    }

    // Sloped-terrain concrete parcel apron & deep foundation plinth under every building
    addPart(bldg, geoBox, matDarkConcrete, spanX * TILE_SIZE - 0.16, 1.8, spanZ * TILE_SIZE - 0.16, 0, -0.84, 0);
    addPart(bldg, geoBox, matConcrete, spanX * TILE_SIZE - 0.24, 0.12, spanZ * TILE_SIZE - 0.24, 0, 0.06, 0);

    const v = tile.variant;

    if (tile.structure === 'residential' && spanX === 2 && spanZ === 2) {
      // 2x2 Mega Luxury Twin Residential Skyscraper Complex
      const towerMat = towerFacadeMats[v % towerFacadeMats.length];
      addPart(bldg, geoBox, matParkLawn, 7.2, 0.18, 7.2, 0, 0.12, 0);
      addPart(bldg, geoBox, matDarkConcrete, 6.4, 0.9, 6.2, 0, 0.56, 0);
      addPart(bldg, geoBox, towerMat, 2.55, 10.8, 2.55, -1.65, 6.0, -1.1);
      addPart(bldg, geoBox, towerMat, 2.55, 12.2, 2.55, 1.65, 6.7, 1.1);
      addPart(bldg, geoBox, matGlass, 3.6, 0.85, 1.65, 0, 6.4, 0);
      addPart(bldg, geoBox, matEcoGreen, 3.3, 0.16, 1.4, 0, 6.9, 0);
      for (const fl of [3.2, 6.4, 9.6]) {
        addPart(bldg, geoBox, matConcrete, 2.74, 0.16, 2.74, -1.65, fl, -1.1);
        addPart(bldg, geoBox, matConcrete, 2.74, 0.16, 2.74, 1.65, fl, 1.1);
      }
      addPart(bldg, geoBox, matNeonCyan, 2.7, 0.18, 2.7, 1.65, 12.75, 1.1);
      addPart(bldg, geoBox, matRoofGravel, 2.4, 0.1, 2.4, -1.65, 11.45, -1.1);
      addPart(bldg, geoCyl, matSteel, 0.52, 0.8, 0.52, -1.65, 11.85, -1.1);
      addTree(bldg, -2.5, 2.3, 0.95);
      addTree(bldg, 2.5, -2.3, 0.95);
      addTree(bldg, -2.6, 0.8, 0.78);
    } else if (tile.structure === 'residential' && spanX === 2 && spanZ === 1) {
      // 2x1 Merged Twin Grand Residence Complex with Skybridge & Roof Garden
      const towerMat = towerFacadeMats[v % towerFacadeMats.length];
      const h = 4.6 + Math.max(0, (tile.level || 1) - 1) * 2.2;
      addPart(bldg, geoBox, matParkLawn, 7.2, 0.16, 3.4, 0, 0.12, 0);
      addPart(bldg, geoBox, matDarkConcrete, 6.8, 0.75, 2.9, 0, 0.52, 0);
      addPart(bldg, geoBox, towerMat, 2.55, h, 2.35, -1.85, h / 2 + 0.85, 0);
      addPart(bldg, geoBox, towerMat, 2.55, h + 1.1, 2.35, 1.85, (h + 1.1) / 2 + 0.85, 0);
      addPart(bldg, geoBox, matGlass, 1.65, 0.9, 1.35, 0, h * 0.65 + 0.8, 0);
      addPart(bldg, geoBox, matEcoGreen, 1.5, 0.14, 1.2, 0, h * 0.65 + 1.32, 0);
      addPart(bldg, geoBox, matNeonCyan, 2.66, 0.16, 2.46, 1.85, h + 1.98, 0);
      addTree(bldg, 0, 1.05, 0.82);
    } else if (tile.structure === 'commercial' && spanX === 2 && spanZ === 2) {
      // 2x2 Mega-Mall & Corporate Twin Skyscraper Atrium
      addPart(bldg, geoBox, matDarkConcrete, 7.2, 1.45, 7.0, 0, 0.8, 0);
      addPart(bldg, geoBox, matGlass, 5.4, 1.75, 4.6, 0, 1.8, 0);
      addPart(bldg, geoBox, matNeonCyan, 6.2, 0.2, 0.18, 0, 2.15, 3.52);
      addPart(bldg, geoBox, matGlass, 2.75, 11.6, 2.65, -1.7, 7.4, -1.25);
      addPart(bldg, geoBox, matGlass, 2.75, 13.4, 2.65, 1.7, 8.3, 1.05);
      addPart(bldg, geoBox, matGlass, 3.8, 1.1, 1.7, 0, 8.2, -0.1);
      addPart(bldg, geoBox, matNeonAmber, 3.9, 0.16, 1.8, 0, 7.65, -0.1);
      addPart(bldg, geoBox, matNeonCyan, 2.86, 0.22, 2.76, 1.7, 14.9, 1.05);
      addPart(bldg, geoBox, matNeonAmber, 2.86, 0.22, 2.76, -1.7, 13.1, -1.25);
      addPart(bldg, geoCyl, matSteel, 0.16, 3.2, 0.16, 1.7, 16.5, 1.05);
    } else if (tile.structure === 'commercial' && spanX === 2 && spanZ === 1) {
      // 2x1 Merged Flagship Grand Department Atrium & Twin Business Towers
      const h = 5.2 + Math.max(0, (tile.level || 1) - 1) * 2.2;
      addPart(bldg, geoBox, matDarkConcrete, 7.2, 1.25, 3.2, 0, 0.72, 0);
      addPart(bldg, geoBox, matGlass, 6.4, 1.3, 2.6, 0, 1.65, 0.15);
      addPart(bldg, geoBox, matNeonAmber, 6.6, 0.18, 0.14, 0, 1.9, 1.48);
      addPart(bldg, geoBox, matGlass, 2.6, h, 2.3, -1.85, h / 2 + 1.3, 0);
      addPart(bldg, geoBox, matGlass, 2.6, h + 1.4, 2.3, 1.85, (h + 1.4) / 2 + 1.3, 0);
      addPart(bldg, geoBox, matNeonCyan, 2.7, 0.18, 2.4, 1.85, h + 2.72, 0);
      addPart(bldg, geoCyl, matSteel, 0.12, 1.8, 0.12, 1.85, h + 3.6, 0);
    } else if (tile.structure === 'industrial' && spanX === 2 && spanZ === 2) {
      // 2x2 Large High-Tech Automated Manufacturing Plant Complex
      addPart(bldg, geoBox, matConcrete, 7.3, 0.24, 7.3, 0, 0.18, 0);
      addPart(bldg, geoBox, matCorrugated, 5.8, 3.4, 3.6, 0, 1.9, -1.35);
      addPart(bldg, geoBox, matDarkSteel, 6.0, 0.28, 3.8, 0, 3.7, -1.35);
      addPart(bldg, geoBox, matSolarPanel, 5.2, 0.12, 2.8, 0, 3.9, -1.35);
      addPart(bldg, geoBox, matBrick, 3.2, 2.8, 2.4, -1.65, 1.6, 1.8);
      addPart(bldg, geoBox, matCopper, 2.4, 0.34, 6.2, 1.85, 4.3, 0);
      addPart(bldg, geoCyl, matSteel, 1.25, 3.4, 1.25, 2.2, 1.9, 1.9);
      addPart(bldg, geoCyl, matDarkSteel, 0.5, 6.6, 0.5, -2.5, 3.5, -2.4);
      addPart(bldg, geoCyl, matDarkSteel, 0.45, 5.8, 0.45, -1.5, 3.1, -2.5);
      group.userData.smokeEmitters = [
        new THREE.Vector3(-2.5 + bldgOffsetX, 6.85, -2.4 + bldgOffsetZ),
        new THREE.Vector3(-1.5 + bldgOffsetX, 6.05, -2.5 + bldgOffsetZ),
      ];
    } else if (tile.structure === 'industrial' && spanX === 2 && spanZ === 1) {
      // 2x1 Merged Double-Bay Automated Factory & Logistics Hub
      addPart(bldg, geoBox, matConcrete, 7.25, 0.22, 3.4, 0, 0.18, 0);
      addPart(bldg, geoBox, matCorrugated, 6.4, 2.8, 2.55, 0, 1.6, -0.2);
      addPart(bldg, geoBox, matDarkSteel, 6.55, 0.24, 2.7, 0, 3.05, -0.2);
      addPart(bldg, geoBox, matSolarPanel, 5.6, 0.1, 1.9, 0, 3.2, -0.2);
      addPart(bldg, geoCyl, matDarkSteel, 0.42, 5.2, 0.42, -2.4, 2.75, -0.9);
      addPart(bldg, geoCyl, matDarkSteel, 0.42, 4.6, 0.42, -1.4, 2.45, -0.9);
      addPart(bldg, geoCyl, matSteel, 0.95, 2.8, 0.95, 2.4, 1.55, 0.65);
      group.userData.smokeEmitters = [
        new THREE.Vector3(-2.4 + bldgOffsetX, 5.4, -0.9 + bldgOffsetZ),
        new THREE.Vector3(-1.4 + bldgOffsetX, 4.8, -0.9 + bldgOffsetZ),
      ];
    } else if (tile.structure === 'hospital' && (spanX > 1 || spanZ > 1)) {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      if (spanX === 2 && spanZ === 2) {
        // 2x2 Super Medical Center Campus
        const h = 4.6 + (lvl - 1) * 1.3;
        addPart(bldg, geoBox, matParkLawn, 7.2, 0.16, 7.2, 0, 0.12, 0);
        addPart(bldg, geoBox, matWhiteClean, 6.6, h, 2.3, 0, h / 2 + 0.24, -1.85);
        addPart(bldg, geoBox, matWhiteClean, 2.45, h - 0.5, 3.4, -2.05, (h - 0.5) / 2 + 0.24, 1.15);
        addPart(bldg, geoBox, matWhiteClean, 2.45, h - 0.5, 3.4, 2.05, (h - 0.5) / 2 + 0.24, 1.15);
        addPart(bldg, geoBox, matGlass, 2.6, h - 1.1, 2.2, 0, (h - 1.1) / 2 + 0.24, 0.7);
        // Connecting sky-bridge
        addPart(bldg, geoBox, matGlass, 2.6, 0.95, 1.4, 0, h - 1.1, 2.0);
        // Prominent Red Crosses & dual rooftop helipad
        addPart(bldg, geoBox, matFireRed, 1.45, 0.36, 0.14, 0, h - 0.5, 1.86);
        addPart(bldg, geoBox, matFireRed, 0.36, 1.45, 0.14, 0, h - 0.5, 1.86);
        addPart(bldg, geoCyl, matDarkSteel, 1.65, 0.14, 1.65, 1.65, h + 0.32, -1.85);
        addPart(bldg, geoBox, matLampWarm, 0.65, 0.06, 0.16, 1.65, h + 0.42, -1.85);
        addPart(bldg, geoCyl, matDarkSteel, 1.65, 0.14, 1.65, -1.65, h + 0.32, -1.85);
        const beacon = addPart(bldg, geoBox, matBeaconRed, 0.34, 0.34, 0.34, 0, h + 0.46, -1.85);
        group.userData.beacon = beacon;
        addTree(bldg, -2.9, 2.9, 0.85);
        addTree(bldg, 2.9, 2.9, 0.85);
      } else {
        // 2x1 or 1x2 Merged General Hospital Campus (rotate 90deg for 1x2)
        if (spanX === 1 && spanZ === 2) {
          bldg.rotation.y = Math.PI / 2;
        }
        const h = 3.4 + (lvl - 1) * 1.15;
        addPart(bldg, geoBox, matWhiteClean, 6.9, h, 2.0, 0, h / 2 + 0.2, -0.45);
        addPart(bldg, geoBox, matGlass, 3.4, h - 0.5, 1.35, 0, (h - 0.5) / 2 + 0.2, 0.75);
        addPart(bldg, geoBox, matRoofGravel, 6.65, 0.1, 1.85, 0, h + 0.24, -0.45);
        // Emergency ambulance canopy
        addPart(bldg, geoBox, matPoliceBlue, 2.1, 0.16, 1.25, -2.0, 1.35, 0.92);
        addPart(bldg, geoBox, matFireRed, 1.15, 0.28, 0.12, 0, h - 0.4, 1.46);
        addPart(bldg, geoBox, matFireRed, 0.28, 1.15, 0.12, 0, h - 0.4, 1.46);
        addPart(bldg, geoCyl, matDarkSteel, 1.4, 0.12, 1.4, 2.15, h + 0.32, -0.45);
        addPart(bldg, geoBox, matLampWarm, 0.55, 0.06, 0.14, 2.15, h + 0.4, -0.45);
        const beacon = addPart(bldg, geoBox, matBeaconRed, 0.28, 0.28, 0.28, -2.4, h + 0.42, -0.45);
        group.userData.beacon = beacon;
      }
    } else if (spanX === 2 && spanZ === 1) {
      // 2x1 Merged Civic / Park / Tourism / Parking Grand Complex
      const st = tile.structure;
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      if (st === 'park_small') {
        addPart(bldg, geoBox, matParkLawn, 7.2, 0.18, 3.4, 0, 0.14, 0);
        addPart(bldg, geoBox, matConcrete, 6.8, 0.2, 0.65, 0, 0.15, 0);
        addPart(bldg, geoCyl, matWhiteClean, 1.5, 0.22, 1.5, 0, 0.28, 0);
        addPart(bldg, geoCyl, matWater, 1.2, 0.25, 1.2, 0, 0.3, 0);
        const jet = addPart(bldg, geoCyl, matWater, 0.24, 1.1, 0.24, 0, 0.95, 0);
        group.userData.fountainJet = jet;
        addTree(bldg, -2.6, -1.0, 1.0);
        addTree(bldg, -2.2, 1.0, 0.85);
        addTree(bldg, 2.6, -1.0, 0.95);
        addTree(bldg, 2.2, 1.0, 0.9);
      } else if (st === 'school' || st === 'library') {
        const wallM = st === 'school' ? matBrick : matWhiteClean;
        const h = 2.0 + (lvl - 1) * 0.45;
        addPart(bldg, geoBox, matParkLawn, 7.1, 0.16, 3.4, 0, 0.12, 0);
        addPart(bldg, geoBox, wallM, 6.4, h, 1.5, 0, h / 2 + 0.2, -0.5);
        addPart(bldg, geoBox, wallM, 1.5, h, 2.3, -2.4, h / 2 + 0.2, 0.3);
        addPart(bldg, geoBox, wallM, 1.5, h, 2.3, 2.4, h / 2 + 0.2, 0.3);
        addPart(bldg, geoBox, matGlass, 2.2, h - 0.3, 1.1, 0, (h - 0.3) / 2 + 0.2, 0.55);
        addPart(bldg, geoCyl, st === 'school' ? matFireRed : matCopper, 1.15, 1.0, 1.15, 0, h + 0.72, -0.3);
        addTree(bldg, -1.2, 1.25, 0.7);
        addTree(bldg, 1.2, 1.25, 0.7);
      } else if (st === 'police_station' || st === 'fire_station') {
        const isFire = st === 'fire_station';
        const h = 2.2 + (lvl - 1) * 0.55;
        addPart(bldg, geoBox, isFire ? matBrick : matWhiteClean, 6.6, h, 2.45, 0, h / 2 + 0.18, 0);
        addPart(bldg, geoBox, isFire ? matFireRed : matPoliceBlue, 6.8, 0.36, 2.6, 0, h + 0.2, 0);
        addPart(bldg, geoBox, matGlass, 3.2, 1.1, 0.14, 0, 1.1, 1.28);
        const beacon = addPart(bldg, geoBox, isFire ? matBeaconRed : matBeaconBlue, 0.48, 0.38, 0.48, 0, h + 0.52, 0.3);
        group.userData.beacon = beacon;
      } else if (st === 'parking_lot' || st === 'parking_plaza') {
        const decks = st === 'parking_plaza' ? lvl + 2 : 1;
        for (let d = 0; d < decks; d++) {
          const dy = 0.22 + d * 0.72;
          addPart(bldg, geoBox, matConcrete, 6.9, 0.14, 3.15, 0, dy, 0);
          for (const cx of [-2.4, -0.8, 0.8, 2.4]) {
            addPart(bldg, geoBox, carBodyMats[(d + Math.abs(Math.round(cx))) % carBodyMats.length], 0.5, 0.26, 0.86, cx, dy + 0.22, 0.7);
            addPart(bldg, geoBox, carBodyMats[(d + 2 + Math.abs(Math.round(cx))) % carBodyMats.length], 0.5, 0.26, 0.86, cx, dy + 0.22, -0.7);
          }
        }
        addPart(bldg, geoBox, matPoliceBlue, 0.9, decks * 0.72 + 0.4, 0.9, 2.8, (decks * 0.72) / 2 + 0.2, 1.0);
      } else if (st === 'food_stall_street' || st === 'gallery_street') {
        const isFood = st === 'food_stall_street';
        addPart(bldg, geoBox, matConcrete, 7.2, 0.18, 3.4, 0, 0.14, 0);
        for (let k = 0; k < 4; k++) {
          const sx = -2.4 + k * 1.6;
          addPart(bldg, geoBox, isFood ? matWoodDeck : matWhiteClean, 1.25, 1.45, 1.9, sx, 0.9, -0.2);
          addPart(bldg, geoBox, awningMats[k % awningMats.length], 1.38, 0.22, 0.8, sx, 1.55, 0.85);
          addPart(bldg, geoSphere, matLampWarm, 0.22, 0.24, 0.22, sx, 1.9, 0.75);
        }
      } else {
        // 2x1 Recycling / General Complex
        addPart(bldg, geoBox, matConcrete, 7.2, 0.2, 3.4, 0, 0.14, 0);
        addPart(bldg, geoBox, matCorrugated, 5.8, 1.95, 2.1, -0.3, 1.15, -0.35);
        addPart(bldg, geoBox, matEcoGreen, 6.0, 0.24, 2.25, -0.3, 2.22, -0.35);
        addPart(bldg, geoBox, matSolarPanel, 4.8, 0.1, 1.4, -0.3, 2.4, -0.35);
        addPart(bldg, geoCyl, matNeonCyan, 0.75, 1.45, 0.75, 2.5, 0.9, 0.7);
      }
    } else if (tile.structure === 'residential') {
      const wallMat = houseWallMats[v % houseWallMats.length];
      const roofMat = houseRoofMats[v % houseRoofMats.length];

      if (tile.level === 1) {
        // Suburban detached house with yard lawn, driveway, garage, porch, eaves, & chimney
        addPart(group, geoBox, matParkLawn, 3.5, 0.14, 3.5, 0, 0.07, 0);
        addPart(group, geoBox, matConcrete, 1.0, 0.16, 1.5, 0.85, 0.08, 1.0);
        addPart(group, geoBox, wallMat, 2.35, 1.28, 2.0, -0.1, 0.76, -0.1);
        // Garage wing
        addPart(group, geoBox, wallMat, 1.05, 1.05, 1.45, 0.95, 0.64, 0.15);
        addPart(group, geoBox, matWhiteClean, 0.75, 0.72, 0.08, 0.95, 0.5, 0.88);
        // Overhanging pitched roof + eaves
        addPart(group, geoCone4, roofMat, 2.75, 1.08, 2.35, -0.1, 1.92, -0.1);
        addPart(group, geoBox, matBrick, 0.34, 0.88, 0.34, -0.75, 2.04, -0.5);
        // Windows, porch overhang & yard hedge
        addPart(group, geoBox, matGlass, 0.58, 0.48, 0.08, -0.62, 0.86, 0.92);
        addPart(group, geoBox, matDarkConcrete, 0.42, 0.78, 0.08, -0.08, 0.54, 0.92);
        addPart(group, geoBox, roofMat, 0.9, 0.12, 0.5, -0.08, 1.04, 1.12);
        addTree(group, -1.3, 1.15, 0.62);
      } else if (tile.level === 2) {
        // Mid-rise masonry apartment with courtyard shrubs, balconies, gravel roof & HVAC
        const facadeMat = aptFacadeMats[v % aptFacadeMats.length];
        addPart(group, geoBox, matBrick, 2.9, 0.95, 2.6, 0, 0.58, 0);
        addPart(group, geoBox, facadeMat, 2.8, 3.1, 2.45, 0, 2.55, 0);
        // Parapet trim + tar-gravel flat roof + mechanical penthouse
        addPart(group, geoBox, matConcrete, 2.94, 0.22, 2.6, 0, 4.16, 0);
        addPart(group, geoBox, matRoofGravel, 2.74, 0.08, 2.4, 0, 4.26, 0);
        for (let b = 0; b < 2; b++) {
          addPart(group, geoBox, matConcrete, 1.95, 0.13, 0.46, 0, 1.85 + b * 1.15, 1.38);
          addPart(group, geoBox, matSteel, 1.95, 0.24, 0.06, 0, 2.04 + b * 1.15, 1.58);
        }
        addPart(group, geoBox, matDarkSteel, 0.78, 0.52, 0.68, -0.45, 4.54, -0.25);
        addPart(group, geoBox, matGlass, 1.05, 0.12, 0.55, 0, 0.96, 1.48);
        addPart(group, geoBox, matFoliageA, 0.46, 0.38, 0.46, -1.4, 0.3, 1.35);
        addPart(group, geoBox, matFoliageB, 0.46, 0.38, 0.46, 1.4, 0.3, 1.35);
      } else {
        // High-rise residential tower with podium, floor ledges, parapet, water tank, HVAC & solar array
        const towerMat = towerFacadeMats[v % towerFacadeMats.length];
        addPart(group, geoBox, matDarkConcrete, 3.55, 0.65, 3.4, 0, 0.38, 0);
        addPart(group, geoBox, towerMat, 2.82, 6.8, 2.32, 0, 4.05, 0);
        for (let floor = 1; floor <= 4; floor++) {
          addPart(group, geoBox, matConcrete, 3.04, 0.14, 2.58, 0, 1.0 + floor * 1.35, 0);
        }
        addPart(group, geoBox, matDarkConcrete, 2.98, 0.26, 2.48, 0, 7.56, 0);
        addPart(group, geoBox, matRoofGravel, 2.76, 0.08, 2.26, 0, 7.68, 0);
        addPart(group, geoBox, wallMat, 1.45, 0.92, 1.18, 0.22, 8.15, 0);
        addPart(group, geoBox, matSteel, 0.78, 0.48, 0.65, -0.62, 7.94, -0.3);
        addPart(group, geoCyl, matSteel, 0.46, 0.68, 0.46, 0.88, 8.04, -0.58);
        addPart(group, geoBox, matGlass, 1.55, 0.12, 0.72, 0, 1.15, 1.38);
        addPart(group, geoBox, matFoliageA, 0.46, 0.42, 1.45, -1.48, 0.85, 0.35);
        addPart(group, geoBox, matFoliageB, 0.46, 0.42, 1.45, 1.48, 0.85, 0.35);
      }
    } else if (tile.structure === 'commercial') {
      const awningMat = awningMats[v % awningMats.length];
      if (tile.level === 1) {
        addPart(group, geoBox, matBrick, 2.65, 1.55, 2.25, 0, 0.9, 0);
        addPart(group, geoBox, matGlass, 2.2, 0.88, 0.12, 0, 0.72, 1.14);
        addPart(group, geoBox, awningMat, 2.52, 0.2, 0.65, 0, 1.34, 1.34);
        addPart(group, geoBox, matDarkSteel, 2.78, 0.2, 2.38, 0, 1.76, 0);
        addPart(group, geoBox, matRoofGravel, 2.55, 0.08, 2.15, 0, 1.86, 0);
        addPart(group, geoBox, matSteel, 0.65, 0.38, 0.55, -0.5, 2.06, -0.35);
        addPart(group, geoBox, awningMat, 1.55, 0.45, 0.16, 0, 2.08, 1.02);
      } else if (tile.level === 2) {
        addPart(group, geoBox, matDarkConcrete, 3.32, 0.7, 3.12, 0, 0.4, 0);
        addPart(group, geoBox, matGlass, 2.78, 4.15, 2.58, 0, 2.8, 0);
        // Architectural vertical aluminum fins
        for (const fx of [-1.42, 0, 1.42]) {
          addPart(group, geoBox, matSteel, 0.12, 4.15, 2.68, fx, 2.8, 0);
        }
        addPart(group, geoBox, matSteel, 2.9, 0.25, 2.7, 0, 4.98, 0);
        addPart(group, geoBox, matRoofGravel, 2.68, 0.08, 2.48, 0, 5.1, 0);
        addPart(group, geoBox, matDarkSteel, 1.35, 0.68, 1.15, 0, 5.42, 0);
        addPart(group, geoBox, matNeonCyan, 2.0, 0.22, 0.12, 0, 4.5, 1.34);
      } else {
        // Stepped glass corporate skyscraper with structural columns, crown & communication spire
        addPart(group, geoBox, matDarkConcrete, 3.55, 1.05, 3.35, 0, 0.58, 0);
        addPart(group, geoBox, matGlass, 2.82, 6.45, 2.62, 0, 4.3, 0);
        for (const cx of [-1.42, 1.42]) {
          for (const cz of [-1.32, 1.32]) {
            addPart(group, geoBox, matSteel, 0.2, 6.5, 0.2, cx, 4.32, cz);
          }
        }
        addPart(group, geoBox, matGlass, 2.05, 2.25, 1.95, 0, 8.65, 0);
        addPart(group, geoBox, matRoofGravel, 1.9, 0.08, 1.8, 0, 9.8, 0);
        addPart(group, geoBox, matNeonCyan, 2.92, 0.16, 2.72, 0, 2.7, 0);
        addPart(group, geoBox, matNeonAmber, 2.92, 0.16, 2.72, 0, 5.5, 0);
        addPart(group, geoBox, matNeonCyan, 2.12, 0.2, 2.02, 0, 9.65, 0);
        addPart(group, geoCyl, matSteel, 0.14, 2.2, 0.14, 0, 10.8, 0);
      }
    } else if (tile.structure === 'industrial') {
      if (tile.level === 1) {
        addPart(group, geoBox, matCorrugated, 2.75, 1.65, 2.25, 0, 0.94, 0);
        addPart(group, geoCone4, matDarkSteel, 2.9, 0.78, 2.45, 0, 2.14, 0);
        addPart(group, geoBox, matSteel, 0.95, 1.02, 0.12, 0, 0.68, 1.15);
        addPart(group, geoCyl, matDarkSteel, 0.26, 1.45, 0.26, 0.88, 2.15, -0.5);
      } else if (tile.level === 2) {
        addPart(group, geoBox, matCorrugated, 1.45, 2.25, 2.82, -0.8, 1.24, 0);
        addPart(group, geoBox, matCorrugated, 1.45, 2.25, 2.82, 0.8, 1.24, 0);
        addPart(group, geoBox, matDarkSteel, 1.56, 0.2, 2.94, -0.8, 2.45, 0);
        addPart(group, geoBox, matDarkSteel, 1.56, 0.2, 2.94, 0.8, 2.45, 0);
        addPart(group, geoCyl, matSteel, 0.78, 2.65, 0.78, 1.2, 1.52, -1.0);
        addPart(group, geoBox, matCopper, 0.56, 0.56, 0.56, -1.1, 0.45, 1.38);
      } else {
        addPart(group, geoBox, matBrick, 2.82, 2.55, 2.42, -0.2, 1.42, 0.2);
        addPart(group, geoBox, matCorrugated, 1.82, 3.45, 1.52, 0.6, 1.86, -0.6);
        addPart(group, geoCyl, matDarkSteel, 0.44, 4.95, 0.44, -1.1, 2.62, -1.0);
        addPart(group, geoCyl, matDarkSteel, 0.38, 4.45, 0.38, -0.3, 2.38, -1.1);
        addPart(group, geoBox, matCopper, 2.22, 0.26, 0.26, 0, 2.94, -0.8);
        group.userData.smokeEmitters = [
          new THREE.Vector3(-1.1, 5.15, -1.0),
          new THREE.Vector3(-0.3, 4.65, -1.1),
        ];
      }
    } else if (tile.structure === 'wind_turbine') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      const padSize = lvl === 3 ? 2.8 : lvl === 2 ? 2.5 : 2.25;
      const towerH = lvl === 3 ? 7.4 : lvl === 2 ? 6.05 : 4.85;
      const towerR = lvl === 3 ? 0.36 : lvl === 2 ? 0.32 : 0.28;
      const bladeLen = lvl === 3 ? 3.1 : lvl === 2 ? 2.6 : 2.15;
      const nacelleY = towerH + 0.25;

      addPart(group, geoBox, matConcrete, padSize, 0.24, padSize, 0, 0.14, 0);
      addPart(group, geoCyl, matWhiteClean, towerR, towerH, towerR, 0, towerH / 2 + 0.22, 0);
      addPart(group, geoBox, matWhiteClean, 0.58 + lvl * 0.08, 0.52 + lvl * 0.06, 1.05 + lvl * 0.14, 0, nacelleY, 0.1);
      addPart(group, geoBox, matDarkSteel, 0.55, 0.48, 0.45, 0.65, 0.4, 0.6);
      if (lvl >= 2) {
        addPart(group, geoCyl, matNeonCyan, towerR * 1.18, 0.22, towerR * 1.18, 0, towerH * 0.55, 0);
        addPart(group, geoBox, matNeonCyan, 0.68, 0.12, 0.9, 0, nacelleY + 0.34, 0.1);
      }
      if (lvl >= 3) {
        addPart(group, geoBox, matCopper, 0.62, 0.62, 0.62, -0.78, 0.48, 0.72);
        const beacon = addPart(group, geoBox, matBeaconRed, 0.18, 0.18, 0.18, 0, nacelleY + 0.48, -0.2);
        group.userData.beacon = beacon;
      }
      const rotor = new THREE.Group();
      rotor.position.set(0, nacelleY, 0.68 + lvl * 0.08);
      for (let b = 0; b < 3; b++) {
        const blade = new THREE.Mesh(geoBox, matWhiteClean);
        blade.scale.set(0.18 + lvl * 0.02, bladeLen, 0.06);
        const angle = (b * Math.PI * 2) / 3;
        blade.position.set(Math.sin(angle) * (bladeLen * 0.47), Math.cos(angle) * (bladeLen * 0.47), 0);
        blade.rotation.z = -angle;
        blade.castShadow = true;
        blade.userData.origMaterial = matWhiteClean;
        rotor.add(blade);
      }
      group.add(rotor);
      group.userData.rotor = rotor;
    } else if (tile.structure === 'coal_plant') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matBrick, 2.05, 2.15 + (lvl - 1) * 0.45, 2.65, -0.7, 1.24 + (lvl - 1) * 0.22, 0.2);
      addPart(group, geoCoolingTower, matConcrete, 1, 1 + (lvl - 1) * 0.12, 1, 0.95, 0.12, -0.38);
      addPart(group, geoCyl, matDarkSteel, 0.4, 4.8 + (lvl - 1) * 0.55, 0.4, -1.1, 2.55 + (lvl - 1) * 0.28, -1.0);
      addPart(group, geoBox, matCopper, 0.72, 0.82, 0.72, 0.95, 0.62, 1.15);
      const emitters = [
        new THREE.Vector3(-1.1, 4.95 + (lvl - 1) * 0.55, -1.0),
        new THREE.Vector3(0.95, 3.68 + (lvl - 1) * 0.35, -0.38),
      ];
      if (lvl >= 2) {
        addPart(group, geoCyl, matDarkSteel, 0.36, 5.1, 0.36, -0.35, 2.7, -1.05);
        emitters.push(new THREE.Vector3(-0.35, 5.25, -1.05));
      }
      if (lvl >= 3) {
        addPart(group, geoCoolingTower, matConcrete, 0.85, 0.95, 0.85, 0.95, 0.12, 0.82);
        addPart(group, geoCyl, matSteel, 0.88, 0.65, 0.88, -0.7, 3.15, 0.2);
        addPart(group, geoBox, matNeonCyan, 1.4, 0.14, 0.14, -0.7, 3.05, 1.54);
      }
      group.userData.smokeEmitters = emitters;
    } else if (tile.structure === 'water_tower') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      const legH = lvl === 3 ? 3.2 : lvl === 2 ? 2.9 : 2.65;
      const tankScale = lvl === 3 ? 1.24 : lvl === 2 ? 1.12 : 1.0;
      for (const lx of [-0.66, 0.66]) {
        for (const lz of [-0.66, 0.66]) {
          addPart(group, geoCyl, matDarkSteel, 0.14, legH, 0.14, lx, legH / 2 + 0.12, lz);
        }
      }
      addPart(group, geoCyl, matSteel, 1.94 * tankScale, 1.68 * tankScale, 1.94 * tankScale, 0, legH + 0.78, 0);
      addPart(group, geoCyl, matPoliceBlue, 2.02 * tankScale, 0.28, 2.02 * tankScale, 0, legH + 0.82, 0);
      addPart(group, geoConePine, matDarkSteel, 2.08 * tankScale, 0.85, 2.08 * tankScale, 0, legH + 1.95, 0);
      addPart(group, geoCyl, matSteel, 0.25, legH, 0.25, 0, legH / 2 + 0.12, 0);
      if (lvl >= 2) {
        addPart(group, geoBox, matWhiteClean, 1.5, 0.78, 1.2, 0, 0.5, 0);
      }
      if (lvl >= 3) {
        addPart(group, geoCyl, matNeonCyan, 2.1 * tankScale, 0.14, 2.1 * tankScale, 0, legH + 1.4, 0);
        addPart(group, geoBox, matSolarPanel, 1.2, 0.08, 0.75, 0, 0.94, 0);
      }
    } else if (tile.structure === 'sewage_plant') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.5, 0.2, 3.5, 0, 0.12, 0);
      // Primary circular clarifier basin
      addPart(group, geoCyl, matSteel, 1.38, 0.68, 1.38, -0.78, 0.52, -0.68);
      addPart(group, geoCyl, matWater, 1.18, 0.7, 1.18, -0.78, 0.54, -0.68);
      addPart(group, geoBox, matDarkSteel, 1.22, 0.1, 0.18, -0.78, 0.92, -0.68);
      // Control & bio-filter house
      addPart(group, geoBox, matWhiteClean, 1.55, 1.15 + (lvl - 1) * 0.25, 1.18, 0.72, 0.72 + (lvl - 1) * 0.12, 0.78);
      addPart(group, geoBox, matPoliceBlue, 1.62, 0.16, 1.24, 0.72, 1.36 + (lvl - 1) * 0.25, 0.78);
      addPart(group, geoCyl, matSteel, 0.22, 0.95, 0.22, -0.82, 0.6, 0.85);
      if (lvl >= 2) {
        // Secondary clarifier tank
        addPart(group, geoCyl, matSteel, 1.28, 0.76, 1.28, 0.82, 0.56, -0.72);
        addPart(group, geoCyl, matEcoGreen, 1.08, 0.78, 1.08, 0.82, 0.58, -0.72);
        addPart(group, geoBox, matSteel, 1.6, 0.14, 0.24, 0, 0.98, -0.7);
      }
      if (lvl >= 3) {
        // UV bio-reactor dome + glowing purification ring
        addPart(group, geoCyl, matGlass, 1.05, 1.25, 1.05, -0.78, 0.84, 0.76);
        addPart(group, geoCyl, matNeonCyan, 1.12, 0.14, 1.12, -0.78, 1.48, 0.76);
      }
    } else if (tile.structure === 'garbage_dump') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matDarkConcrete, 3.52, 0.18, 3.52, 0, 0.12, 0);
      // Main sorting & thermal incineration hall
      addPart(group, geoBox, matCorrugated, 2.25, 1.55 + (lvl - 1) * 0.35, 1.95, -0.35, 0.95 + (lvl - 1) * 0.17, -0.45);
      addPart(group, geoBox, matCopper, 2.34, 0.2, 2.02, -0.35, 1.78 + (lvl - 1) * 0.35, -0.45);
      // Waste hopper & crane containers
      addPart(group, geoBox, matFireRed, 0.68, 0.56, 0.88, -0.92, 0.48, 0.98);
      addPart(group, geoBox, matNeonAmber, 0.68, 0.56, 0.88, -0.08, 0.48, 0.98);
      // Exhaust filter stack
      const stackH = 3.2 + (lvl - 1) * 0.7;
      addPart(group, geoCyl, matDarkSteel, 0.36, stackH, 0.36, 1.08, stackH / 2 + 0.18, -0.82);
      const emitters = [new THREE.Vector3(1.08, stackH + 0.22, -0.82)];
      if (lvl >= 2) {
        addPart(group, geoBox, matSteel, 0.92, 1.15, 0.95, 1.05, 0.74, 0.72);
        addPart(group, geoBox, matNeonAmber, 0.98, 0.14, 1.02, 1.05, 1.36, 0.72);
      }
      if (lvl >= 3) {
        addPart(group, geoCyl, matDarkSteel, 0.32, stackH + 0.35, 0.32, 0.45, (stackH + 0.35) / 2 + 0.18, -1.02);
        addPart(group, geoBox, matSolarPanel, 1.85, 0.08, 1.35, -0.35, 2.58, -0.45);
        emitters.push(new THREE.Vector3(0.45, stackH + 0.56, -1.02));
      }
      group.userData.smokeEmitters = emitters;
    } else if (tile.structure === 'park_small') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matParkLawn, 3.35, 0.18, 3.35, 0, 0.14, 0);
      addPart(group, geoBox, matConcrete, 0.68, 0.2, 3.35, 0, 0.14, 0);
      addTree(group, -0.98, -0.88, 1.0);
      addTree(group, 1.02, 0.78, 0.92);
      addTree(group, 0.95, -0.92, 0.78);
      addPart(group, geoBox, matTreeTrunk, 0.82, 0.22, 0.34, -0.58, 0.32, 0.92);
      addPart(group, geoBox, matLampWarm, 0.18, 0.22, 0.18, 0.42, 1.28, 0.15);
      addPart(group, geoCyl, matDarkSteel, 0.08, 1.12, 0.08, 0.42, 0.68, 0.15);
      if (lvl >= 2) {
        addTree(group, -1.05, 0.95, 0.88);
        addPart(group, geoBox, matConcrete, 3.2, 0.19, 0.52, 0, 0.14, 0);
      }
      if (lvl >= 3) {
        // Park gazebo pavilion
        addPart(group, geoCyl, matWhiteClean, 0.92, 0.14, 0.92, 0, 0.28, 0);
        addPart(group, geoCone4, matCopper, 1.12, 0.56, 1.12, 0, 1.38, 0);
        addPart(group, geoCyl, matWhiteClean, 0.12, 0.88, 0.12, 0, 0.74, 0);
      }
    } else if (tile.structure === 'fountain_plaza') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoCyl, matWhiteClean, 2.25 + (lvl - 1) * 0.22, 0.28, 2.25 + (lvl - 1) * 0.22, 0, 0.26, 0);
      addPart(group, geoCyl, matWater, 1.88 + (lvl - 1) * 0.18, 0.3, 1.88 + (lvl - 1) * 0.18, 0, 0.29, 0);
      addPart(group, geoCyl, matWhiteClean, 0.56, 0.92 + (lvl - 1) * 0.25, 0.56, 0, 0.66 + (lvl - 1) * 0.12, 0);
      const jet = addPart(group, geoCyl, matWater, 0.26 + (lvl - 1) * 0.05, 0.92 + (lvl - 1) * 0.35, 0.26 + (lvl - 1) * 0.05, 0, 1.38 + (lvl - 1) * 0.25, 0);
      group.userData.fountainJet = jet;
      addTree(group, -1.35, -1.35, 0.78);
      addTree(group, 1.35, -1.35, 0.78);
      addTree(group, -1.35, 1.35, 0.78);
      addTree(group, 1.35, 1.35, 0.78);
      if (lvl >= 2) {
        addPart(group, geoCyl, matNeonCyan, 2.02, 0.08, 2.02, 0, 0.42, 0);
      }
      if (lvl >= 3) {
        addPart(group, geoBox, matLampWarm, 0.18, 0.45, 0.18, -1.25, 0.55, 0);
        addPart(group, geoBox, matLampWarm, 0.18, 0.45, 0.18, 1.25, 0.55, 0);
      }
    } else if (tile.structure === 'police_station') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      const h = 1.85 + (lvl - 1) * 0.75;
      addPart(group, geoBox, matWhiteClean, 2.95, h, 2.55, 0, h / 2 + 0.18, 0);
      addPart(group, geoBox, matPoliceBlue, 3.06, 0.36, 2.66, 0, h + 0.12, 0);
      addPart(group, geoBox, matRoofGravel, 2.8, 0.08, 2.4, 0, h + 0.3, 0);
      addPart(group, geoBox, matGlass, 1.85, 0.72 + (lvl - 1) * 0.45, 0.1, 0, 1.08 + (lvl - 1) * 0.25, 1.3);
      const beacon = addPart(group, geoBox, matBeaconBlue, 0.44, 0.36, 0.44, 0, h + 0.48, 0.4);
      group.userData.beacon = beacon;
      addPart(group, geoCyl, matSteel, 0.08, 1.05 + (lvl - 1) * 0.5, 0.08, -0.82, h + 0.75, -0.5);
    } else if (tile.structure === 'fire_station') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      const h = 1.8 + (lvl - 1) * 0.55;
      addPart(group, geoBox, matBrick, 2.88, h, 2.48, 0, h / 2 + 0.18, 0);
      addPart(group, geoBox, matFireRed, 3.0, 0.32, 2.6, 0, h + 0.22, 0);
      addPart(group, geoBox, matRoofGravel, 2.74, 0.08, 2.34, 0, h + 0.38, 0);
      addPart(group, geoBox, matFireRed, 0.92, 1.12, 0.12, -0.65, 0.75, 1.26);
      addPart(group, geoBox, matFireRed, 0.92, 1.12, 0.12, 0.65, 0.75, 1.26);
      const towerH = 3.25 + (lvl - 1) * 0.8;
      addPart(group, geoBox, matBrick, 0.88, towerH, 0.88, -0.95, towerH / 2 + 0.18, -0.75);
      const beacon = addPart(group, geoBox, matBeaconRed, 0.4, 0.32, 0.4, -0.95, towerH + 0.34, -0.75);
      group.userData.beacon = beacon;
    } else if (tile.structure === 'solar_plant') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.45, 0.18, 3.45, 0, 0.12, 0);
      const rows = lvl >= 2 ? [-1.05, 0, 1.05] : [-0.95, 0.15];
      for (const rz of rows) {
        for (const rx of [-1.02, 0, 1.02]) {
          addPart(group, geoCyl, matDarkSteel, 0.1, 0.45, 0.1, rx, 0.38, rz);
          const panel = addPart(group, geoBox, matSolarPanel, 0.88, 0.08, 0.86, rx, 0.62, rz);
          panel.rotation.x = 0.42;
        }
      }
      addPart(group, geoBox, matSteel, 1.35, 0.72 + (lvl - 1) * 0.25, 0.62, -0.75, 0.54 + (lvl - 1) * 0.12, 1.15);
      addPart(group, geoBox, matNeonCyan, 0.28 + (lvl - 1) * 0.18, 0.24, 0.14, 0.1, 0.56, 1.15);
      addPart(group, geoBox, matCopper, 0.62, 0.54, 0.54, 0.95, 0.45, 1.15);
      if (lvl >= 3) {
        // Upper solar canopy & glowing central inverter tower
        addPart(group, geoBox, matSolarPanel, 2.8, 0.1, 1.4, 0, 1.65, -0.45);
        addPart(group, geoCyl, matSteel, 0.12, 1.5, 0.12, -1.1, 0.9, -0.45);
        addPart(group, geoCyl, matSteel, 0.12, 1.5, 0.12, 1.1, 0.9, -0.45);
        addPart(group, geoCyl, matNeonCyan, 0.42, 1.25, 0.42, 0.95, 0.82, 1.1);
      }
    } else if (tile.structure === 'recycling_center') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.45, 0.18, 3.45, 0, 0.12, 0);
      addPart(group, geoBox, matCorrugated, 2.35 + (lvl - 1) * 0.28, 1.55 + (lvl - 1) * 0.35, 1.85, -0.25, 0.95 + (lvl - 1) * 0.17, -0.45);
      addPart(group, geoBox, matEcoGreen, 2.48 + (lvl - 1) * 0.28, 0.2, 1.98, -0.25, 1.78 + (lvl - 1) * 0.35, -0.45);
      addPart(group, geoBox, matSolarPanel, 1.8 + (lvl - 1) * 0.3, 0.08, 0.9, -0.25, 1.92 + (lvl - 1) * 0.35, -0.45);
      addPart(group, geoCyl, matPoliceBlue, 0.54, 0.82, 0.54, -0.95, 0.58, 1.05);
      addPart(group, geoCyl, matEcoGreen, 0.54, 0.82, 0.54, 0.0, 0.58, 1.05);
      addPart(group, geoCyl, matNeonAmber, 0.54, 0.82, 0.54, 0.95, 0.58, 1.05);
      if (lvl >= 3) {
        addPart(group, geoCyl, matNeonCyan, 0.65, 1.25, 0.65, 1.15, 0.82, -0.5);
      }
    } else if (tile.structure === 'school') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matParkLawn, 3.45, 0.16, 3.45, 0, 0.11, 0);
      const bh = 1.45 + (lvl - 1) * 0.45;
      addPart(group, geoBox, matBrick, 2.95, bh, 1.15, 0, bh / 2 + 0.18, -0.75);
      addPart(group, geoBox, matBrick, 0.95, bh - 0.1, 1.55, -1.0, (bh - 0.1) / 2 + 0.18, 0.35);
      addPart(group, geoBox, matBrick, 0.95, bh - 0.1, 1.55, 1.0, (bh - 0.1) / 2 + 0.18, 0.35);
      addPart(group, geoBox, matRoofGravel, 3.05, 0.12, 1.25, 0, bh + 0.22, -0.75);
      // Central clock & bell tower
      const spireH = 2.45 + (lvl - 1) * 0.55;
      addPart(group, geoBox, matWhiteClean, 0.82, spireH, 0.82, 0, spireH / 2 + 0.18, -0.65);
      addPart(group, geoCone4, matFireRed, 1.05, 0.72, 1.05, 0, spireH + 0.5, -0.65);
      addPart(group, geoBox, matLampWarm, 0.38, 0.38, 0.08, 0, spireH - 0.15, -0.22);
      addTree(group, -1.25, 1.32, 0.68);
      addTree(group, 1.25, 1.32, 0.68);
    } else if (tile.structure === 'hospital') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.5, 0.2, 3.5, 0, 0.13, 0);
      const h = 2.6 + (lvl - 1) * 1.15;
      addPart(group, geoBox, matWhiteClean, 3.05, h, 1.65, 0, h / 2 + 0.2, -0.35);
      addPart(group, geoBox, matGlass, 1.65, h - 0.5, 1.25, 0, (h - 0.5) / 2 + 0.2, 0.72);
      addPart(group, geoBox, matRoofGravel, 2.92, 0.1, 1.52, 0, h + 0.24, -0.35);
      // Red cross signage & rooftop helipad
      addPart(group, geoBox, matFireRed, 0.66, 0.18, 0.1, 0, h - 0.35, 1.36);
      addPart(group, geoBox, matFireRed, 0.18, 0.66, 0.1, 0, h - 0.35, 1.36);
      addPart(group, geoCyl, matDarkSteel, 1.15, 0.12, 1.15, 0.85, h + 0.34, -0.35);
      addPart(group, geoBox, matLampWarm, 0.45, 0.06, 0.12, 0.85, h + 0.42, -0.35);
      const beacon = addPart(group, geoBox, matBeaconRed, 0.24, 0.24, 0.24, -1.1, h + 0.44, -0.35);
      group.userData.beacon = beacon;
    } else if (tile.structure === 'bus_depot') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matDarkConcrete, 3.45, 0.18, 3.45, 0, 0.12, 0);
      addPart(group, geoBox, matBusBody, 2.75, 1.25 + (lvl - 1) * 0.3, 1.35, 0, 0.82 + (lvl - 1) * 0.15, -0.65);
      addPart(group, geoBox, matGlass, 2.85, 0.16, 1.85, 0, 1.48 + (lvl - 1) * 0.3, -0.2);
      addPart(group, geoCyl, matSteel, 0.14, 1.3 + (lvl - 1) * 0.3, 0.14, -1.15, 0.82 + (lvl - 1) * 0.15, 0.65);
      addPart(group, geoCyl, matSteel, 0.14, 1.3 + (lvl - 1) * 0.3, 0.14, 1.15, 0.82 + (lvl - 1) * 0.15, 0.65);
      // Parked city bus(es) in front bays
      addPart(group, geoBox, matBusBody, 0.58, 0.42, 1.35, -0.55, 0.46, 0.85);
      addPart(group, geoBox, matWhiteClean, 0.56, 0.16, 1.3, -0.55, 0.72, 0.85);
      if (lvl >= 2) {
        addPart(group, geoBox, matBusBody, 0.58, 0.42, 1.35, 0.45, 0.46, 0.85);
        addPart(group, geoBox, matWhiteClean, 0.56, 0.16, 1.3, 0.45, 0.72, 0.85);
      }
      if (lvl >= 3) {
        addPart(group, geoBox, matSolarPanel, 2.4, 0.08, 1.2, 0, 2.2, -0.65);
      }
      addPart(group, geoBox, matNeonCyan, 0.34, 0.24, 0.12, 0.95, 1.66 + (lvl - 1) * 0.3, 0.45);
    } else if (tile.structure === 'geothermal_plant') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.5, 0.18, 3.5, 0, 0.12, 0);
      // Warm geothermal mineral pool & heat-exchanger hall
      addPart(group, geoCyl, matWater, 1.45, 0.32, 1.45, -0.85, 0.24, 0.78);
      addPart(group, geoBox, matSteel, 1.9, 1.45 + (lvl - 1) * 0.35, 1.5, 0.65, 0.88 + (lvl - 1) * 0.18, -0.65);
      addPart(group, geoBox, matCopper, 2.0, 0.22, 1.6, 0.65, 1.66 + (lvl - 1) * 0.35, -0.65);
      // Steam separator & condenser stacks
      const towerH = 2.9 + (lvl - 1) * 0.55;
      addPart(group, geoCyl, matSteel, 0.65, towerH, 0.65, -0.92, towerH / 2 + 0.16, -0.78);
      addPart(group, geoCyl, matNeonCyan, 0.72, 0.16, 0.72, -0.92, towerH * 0.65, -0.78);
      addPart(group, geoCyl, matCopper, 0.32, 1.65, 0.32, 0.85, 0.95, 0.92);
      group.userData.smokeEmitters = [new THREE.Vector3(-0.92, towerH + 0.22, -0.78)];
    } else if (tile.structure === 'train_station') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      // Raised passenger platforms flanking rail tracks
      addPart(group, geoBox, matConcrete, 3.65, 0.42, 1.05, 0, 0.28, -1.18);
      addPart(group, geoBox, matConcrete, 3.65, 0.42, 1.05, 0, 0.28, 1.18);
      // Concourse station hall & glass platform canopies
      addPart(group, geoBox, matBrick, 2.85, 1.55 + (lvl - 1) * 0.4, 0.92, 0, 1.08 + (lvl - 1) * 0.2, -1.2);
      addPart(group, geoBox, matGlass, 3.5, 0.12, 1.35, 0, 1.9 + (lvl - 1) * 0.4, -0.92);
      addPart(group, geoBox, matGlass, 3.5, 0.12, 1.15, 0, 1.72 + (lvl - 1) * 0.3, 1.12);
      addPart(group, geoBox, matLampWarm, 1.15, 0.26, 0.12, 0, 1.55 + (lvl - 1) * 0.3, -0.7);
      // Overhead catenary portal
      addPart(group, geoBox, matSteel, 0.14, 2.05, 2.75, -1.45, 1.15, 0);
      addPart(group, geoBox, matSteel, 0.14, 2.05, 2.75, 1.45, 1.15, 0);
      if (lvl >= 2) {
        addPart(group, geoBox, matNeonCyan, 2.4, 0.14, 0.14, 0, 2.05 + (lvl - 1) * 0.4, -1.2);
      }
      if (lvl >= 3) {
        addPart(group, geoBox, matGlass, 1.85, 0.85, 0.85, 0, 2.45, -1.2);
      }
    } else if (tile.structure === 'parking_lot') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      // Paved asphalt lot with white parking stalls & wheel stops
      addPart(group, geoBox, matDarkConcrete, 3.65, 0.14, 3.65, 0, 0.1, 0);
      for (const sx of [-1.25, -0.45, 0.35, 1.15]) {
        addPart(group, geoBox, matWhiteClean, 0.06, 0.04, 1.05, sx, 0.19, -0.95);
        addPart(group, geoBox, matWhiteClean, 0.06, 0.04, 1.05, sx, 0.19, 0.95);
      }
      // Parked miniature colorful cars
      const slotCoords: Array<[number, number]> = [
        [-0.85, -0.95],
        [-0.05, -0.95],
        [0.75, -0.95],
        [-0.85, 0.95],
        [0.75, 0.95],
      ];
      const maxCars = lvl === 1 ? 3 : lvl === 2 ? 4 : 5;
      for (let i = 0; i < maxCars; i++) {
        const [cx, cz] = slotCoords[i];
        addPart(group, geoBox, carBodyMats[(i + tile.variant) % carBodyMats.length], 0.48, 0.24, 0.84, cx, 0.3, cz);
        addPart(group, geoBox, matGlass, 0.38, 0.14, 0.46, cx, 0.46, cz);
      }
      // Ticket gate booth & light pole
      addPart(group, geoBox, matPoliceBlue, 0.55, 0.65, 0.55, -1.42, 0.48, 0.0);
      addPart(group, geoBox, matNeonCyan, 0.25, 0.28, 0.08, -1.42, 0.95, 0.0);
      if (lvl >= 2) {
        // EV charging pedestals
        addPart(group, geoBox, matSignalGreen, 0.16, 0.55, 0.16, 1.45, 0.42, -0.95);
        addPart(group, geoBox, matSignalGreen, 0.16, 0.55, 0.16, 1.45, 0.42, 0.95);
      }
      if (lvl >= 3) {
        // Solar carport canopy over north stalls
        addPart(group, geoBox, matSteel, 0.12, 1.05, 0.12, -1.35, 0.65, -1.35);
        addPart(group, geoBox, matSteel, 0.12, 1.05, 0.12, 1.35, 0.65, -1.35);
        addPart(group, geoBox, matGlass, 3.1, 0.1, 1.25, 0, 1.2, -0.95);
      }
    } else if (tile.structure === 'parking_plaza') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      const decks = lvl + 1;
      for (let d = 0; d < decks; d++) {
        const dy = 0.22 + d * 0.72;
        addPart(group, geoBox, matConcrete, 3.3, 0.14, 3.15, 0, dy, 0);
        addPart(group, geoBox, matSteel, 3.34, 0.18, 0.08, 0, dy + 0.16, 1.54);
        addPart(group, geoBox, matSteel, 3.34, 0.18, 0.08, 0, dy + 0.16, -1.54);
        // Parked cars on deck
        addPart(group, geoBox, carBodyMats[(d * 2) % carBodyMats.length], 0.5, 0.26, 0.88, -0.85, dy + 0.2, 0.65);
        addPart(group, geoBox, carBodyMats[(d * 2 + 1) % carBodyMats.length], 0.5, 0.26, 0.88, 0.55, dy + 0.2, -0.65);
      }
      const totalH = decks * 0.72 + 0.25;
      addPart(group, geoBox, matPoliceBlue, 0.82, totalH, 0.82, 1.15, totalH / 2 + 0.1, 1.05);
      addPart(group, geoBox, matNeonCyan, 0.45, 0.35, 0.1, 1.15, totalH - 0.1, 1.48);
    } else if (tile.structure === 'university') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matParkLawn, 3.55, 0.16, 3.55, 0, 0.11, 0);
      const bh = 1.85 + (lvl - 1) * 0.45;
      addPart(group, geoBox, matBrick, 3.25, bh, 1.25, 0, bh / 2 + 0.18, -0.92);
      addPart(group, geoBox, matBrick, 1.05, bh - 0.15, 1.75, -1.08, (bh - 0.15) / 2 + 0.18, 0.48);
      addPart(group, geoBox, matBrick, 1.05, bh - 0.15, 1.75, 1.08, (bh - 0.15) / 2 + 0.18, 0.48);
      // Grand central copper dome & portico columns
      addPart(group, geoCyl, matWhiteClean, 1.08, bh + 0.65, 1.08, 0, (bh + 0.65) / 2 + 0.18, -0.85);
      addPart(group, geoSphere, matCopper, 1.12, 0.95, 1.12, 0, bh + 0.95, -0.85);
      addPart(group, geoBox, matLampWarm, 0.42, 0.42, 0.08, 0, bh + 0.22, -0.28);
      addTree(group, 0, 1.0, 0.78);
    } else if (tile.structure === 'library') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.45, 0.28, 3.45, 0, 0.2, 0);
      const h = 1.65 + (lvl - 1) * 0.4;
      addPart(group, geoBox, matWhiteClean, 2.85, h, 2.25, 0, h / 2 + 0.34, -0.15);
      // Classical columns along facade
      for (const cx of [-1.1, -0.38, 0.38, 1.1]) {
        addPart(group, geoCyl, matWhiteClean, 0.18, h, 0.18, cx, h / 2 + 0.34, 1.12);
      }
      addPart(group, geoBox, matConcrete, 2.95, 0.2, 0.55, 0, h + 0.4, 1.05);
      addPart(group, geoCyl, matGlass, 1.45, 0.85 + (lvl - 1) * 0.2, 1.45, 0, h + 0.72, -0.15);
      addPart(group, geoBox, matLampWarm, 1.85, 0.52, 0.08, 0, h * 0.65, 0.99);
    } else if (tile.structure === 'city_hall') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matWhiteClean, 3.55, 0.34, 3.55, 0, 0.22, 0);
      const h = 2.0 + (lvl - 1) * 0.55;
      addPart(group, geoBox, matWhiteClean, 3.2, h, 2.1, 0, h / 2 + 0.36, -0.2);
      for (const cx of [-1.2, -0.4, 0.4, 1.2]) {
        addPart(group, geoCyl, matWhiteClean, 0.2, h, 0.2, cx, h / 2 + 0.36, 0.98);
      }
      addPart(group, geoCyl, matWhiteClean, 1.25, 1.15, 1.25, 0, h + 0.85, -0.2);
      addPart(group, geoSphere, matGold, 1.28, 1.15, 1.28, 0, h + 1.55, -0.2);
      addPart(group, geoCyl, matGold, 0.12, 0.85, 0.12, 0, h + 2.35, -0.2);
    } else if (tile.structure === 'botanical_garden') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matParkLawn, 3.5, 0.18, 3.5, 0, 0.13, 0);
      addPart(group, geoCyl, matWhiteClean, 2.65, 0.4, 2.65, 0, 0.35, 0);
      // Translucent glass geodesic conservatory dome
      const domeSize = 2.38 + (lvl - 1) * 0.2;
      addPart(group, geoSphere, matGlass, domeSize, domeSize * 0.92, domeSize, 0, 1.15, 0);
      addPart(group, geoCyl, matSteel, domeSize + 0.08, 0.12, domeSize + 0.08, 0, 0.58, 0);
      addTree(group, 0, 0, 0.9);
      addTree(group, -1.25, 1.18, 0.62);
      addTree(group, 1.25, -1.18, 0.62);
    } else if (tile.structure === 'stadium') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.65, 0.2, 3.65, 0, 0.14, 0);
      const bowlH = 1.25 + (lvl - 1) * 0.35;
      addPart(group, geoCyl, matWhiteClean, 3.45, bowlH, 3.15, 0, bowlH / 2 + 0.2, 0);
      addPart(group, geoCyl, matParkLawn, 2.35, bowlH + 0.06, 2.05, 0, bowlH / 2 + 0.2, 0);
      addPart(group, geoCyl, matNeonCyan, 3.52, 0.14, 3.22, 0, bowlH + 0.22, 0);
      for (const [fx, fz] of [
        [-1.45, -1.35],
        [1.45, -1.35],
        [-1.45, 1.35],
        [1.45, 1.35],
      ]) {
        addPart(group, geoCyl, matSteel, 0.1, 2.25 + (lvl - 1) * 0.35, 0.1, fx, 1.35, fz);
        addPart(group, geoBox, matLampWarm, 0.38, 0.24, 0.18, fx * 0.9, 2.48 + (lvl - 1) * 0.35, fz * 0.9);
      }
    } else if (tile.structure === 'ferris_wheel') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.45, 0.18, 3.45, 0, 0.13, 0);
      addPart(group, geoBox, matNeonAmber, 1.6, 0.45, 0.85, 0, 0.42, 0.95);
      // A-frame support legs
      const hubY = 2.75 + (lvl - 1) * 0.35;
      for (const lz of [-0.45, 0.45]) {
        const legL = addPart(group, geoBox, matWhiteClean, 0.16, hubY * 1.12, 0.16, -0.6, hubY * 0.52, lz);
        legL.rotation.z = -0.22;
        const legR = addPart(group, geoBox, matWhiteClean, 0.16, hubY * 1.12, 0.16, 0.6, hubY * 0.52, lz);
        legR.rotation.z = 0.22;
      }
      // Rotating ferris wheel with glowing circular rim and 12 colorful gondolas
      const wheelGroup = new THREE.Group();
      wheelGroup.position.set(0, hubY, 0);
      const radius = 1.7 + (lvl - 1) * 0.22;
      const outerRimF = new THREE.Mesh(geoTorusRing, matWhiteClean);
      outerRimF.scale.set(radius, radius, 1);
      outerRimF.position.z = 0.2;
      outerRimF.userData.origMaterial = matWhiteClean;
      wheelGroup.add(outerRimF);
      const outerRimB = new THREE.Mesh(geoTorusRing, matNeonCyan);
      outerRimB.scale.set(radius * 0.92, radius * 0.92, 1);
      outerRimB.position.z = -0.2;
      outerRimB.userData.origMaterial = matNeonCyan;
      wheelGroup.add(outerRimB);
      const hubCore = new THREE.Mesh(geoCyl, matNeonAmber);
      hubCore.scale.set(0.45, 0.6, 0.45);
      hubCore.rotation.x = Math.PI / 2;
      hubCore.userData.origMaterial = matNeonAmber;
      wheelGroup.add(hubCore);

      const numGondolas = 12;
      for (let i = 0; i < numGondolas; i++) {
        const a = (i / numGondolas) * Math.PI * 2;
        const spoke = new THREE.Mesh(geoBox, matSteel);
        spoke.scale.set(0.055, radius * 2, 0.055);
        spoke.rotation.z = a;
        spoke.userData.origMaterial = matSteel;
        wheelGroup.add(spoke);

        const gx = Math.cos(a) * radius;
        const gy = Math.sin(a) * radius;
        const matG = carBodyMats[i % carBodyMats.length];
        const gondola = new THREE.Mesh(geoBox, matG);
        gondola.scale.set(0.32, 0.34, 0.46);
        gondola.position.set(gx, gy, 0);
        gondola.castShadow = true;
        gondola.userData.origMaterial = matG;
        wheelGroup.add(gondola);
      }
      group.add(wheelGroup);
      group.userData.ferrisWheel = wheelGroup;
    } else if (tile.structure === 'merry_go_round') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.4, 0.18, 3.4, 0, 0.13, 0);
      addPart(group, geoCyl, matGold, 2.55, 0.22, 2.55, 0, 0.32, 0);
      const carousel = new THREE.Group();
      carousel.position.set(0, 0.42, 0);
      const roofH = 1.45 + (lvl - 1) * 0.2;
      const centerPole = new THREE.Mesh(geoCyl, matGold);
      centerPole.scale.set(0.36, 1.85, 0.36);
      centerPole.position.y = 0.92;
      centerPole.userData.origMaterial = matGold;
      carousel.add(centerPole);
      const canopy = new THREE.Mesh(geoConicalRoof, matFireRed);
      canopy.scale.set(2.55, roofH, 2.55);
      canopy.position.y = 1.78 + roofH * 0.32;
      canopy.castShadow = true;
      canopy.userData.origMaterial = matFireRed;
      carousel.add(canopy);
      const rim = new THREE.Mesh(geoTorusRing, matLampWarm);
      rim.scale.set(1.38, 1.38, 1);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.72;
      rim.userData.origMaterial = matLampWarm;
      carousel.add(rim);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 0.95;
        const px = Math.cos(a) * r;
        const pz = Math.sin(a) * r;
        const pole = new THREE.Mesh(geoCyl, matGold);
        pole.scale.set(0.06, 1.65, 0.06);
        pole.position.set(px, 0.85, pz);
        pole.userData.origMaterial = matGold;
        carousel.add(pole);
        const steed = new THREE.Mesh(geoBox, carBodyMats[i % carBodyMats.length]);
        steed.scale.set(0.24, 0.24, 0.46);
        steed.position.set(px, 0.52 + (i % 2) * 0.2, pz);
        steed.rotation.y = a;
        steed.userData.origMaterial = carBodyMats[i % carBodyMats.length];
        carousel.add(steed);
      }
      group.add(carousel);
      group.userData.carousel = carousel;
      addTree(group, -1.3, -1.3, 0.58);
      addTree(group, 1.3, 1.3, 0.58);
    } else if (tile.structure === 'sky_tower') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      const h = 7.4 + (lvl - 1) * 1.4;
      addPart(group, geoBox, matConcrete, 3.45, 0.22, 3.45, 0, 0.14, 0);
      addPart(group, geoBox, matGlass, 1.9, 0.85, 1.9, 0, 0.65, 0);
      // Tripod inclined steel-white legs
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = addPart(group, geoCyl, matWhiteClean, 0.28, h * 0.65, 0.28, Math.cos(a) * 0.52, h * 0.32, Math.sin(a) * 0.52);
        leg.rotation.z = Math.cos(a) * 0.14;
        leg.rotation.x = -Math.sin(a) * 0.14;
      }
      // Central glass shaft & observation decks
      addPart(group, geoCyl, matGlass, 0.56, h, 0.56, 0, h * 0.5 + 0.2, 0);
      addPart(group, geoCyl, matWhiteClean, 2.25, 0.52, 2.25, 0, h * 0.72, 0);
      const deckRing = addPart(group, geoTorusRing, matNeonCyan, 1.15, 1.15, 1, 0, h * 0.72, 0);
      deckRing.rotation.x = Math.PI / 2;
      addPart(group, geoCyl, matGlass, 1.65, 0.45, 1.65, 0, h * 0.86, 0);
      addPart(group, geoCyl, matWhiteClean, 0.14, 2.35, 0.14, 0, h + 1.1, 0);
      const beacon = addPart(group, geoSphere, matBeaconRed, 0.28, 0.28, 0.28, 0, h + 2.3, 0);
      group.userData.beacon = beacon;
    } else if (tile.structure === 'opera_house') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      const scaleH = 1 + (lvl - 1) * 0.16;
      addPart(group, geoBox, matConcrete, 3.55, 0.28, 3.55, 0, 0.16, 0);
      addPart(group, geoBox, matBrick, 2.5, 0.65, 2.7, 0, 0.55, 0);
      // Iconic soaring curved white sail shells
      const sails: Array<[number, number, number, number, number]> = [
        [-0.55, 1.45 * scaleH, -0.4, -0.32, 1.65],
        [0.45, 1.65 * scaleH, 0.05, -0.26, 1.9],
        [-0.1, 1.25 * scaleH, 0.65, -0.22, 1.4],
      ];
      for (const [sx, sy, sz, tilt, sh] of sails) {
        const shell = addPart(group, geoSphere, matWhiteClean, 1.45, sh * 1.4, 0.75, sx, sy, sz);
        shell.rotation.x = tilt;
        const win = addPart(group, geoBox, matLampWarm, 1.0, sh * 0.55, 0.12, sx, sy - 0.35, sz + 0.28);
        win.rotation.x = tilt;
      }
      addPart(group, geoBox, matWater, 0.9, 0.08, 2.8, 1.25, 0.31, 0);
    } else if (tile.structure === 'dome_pavilion') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.45, 0.2, 3.45, 0, 0.13, 0);
      addPart(group, geoCyl, matWhiteClean, 2.6, 0.65, 2.6, 0, 0.54, 0);
      const dome = addPart(group, geoSphere, matGlass, 2.35, 1.85 + (lvl - 1) * 0.25, 2.35, 0, 1.25, 0);
      dome.castShadow = true;
      const halo = addPart(group, geoTorusRing, matNeonAmber, 1.22, 1.22, 1, 0, 0.92, 0);
      halo.rotation.x = Math.PI / 2;
      addPart(group, geoCyl, matGold, 0.16, 0.95, 0.16, 0, 2.35 + (lvl - 1) * 0.2, 0);
      addTree(group, -1.3, 1.25, 0.62);
      addTree(group, 1.3, -1.25, 0.62);
    } else if (tile.structure === 'clock_tower') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.25, 0.22, 3.25, 0, 0.15, 0);
      const th = 4.6 + (lvl - 1) * 0.9;
      addPart(group, geoBox, matBrick, 1.35, th, 1.35, 0, th / 2 + 0.22, 0);
      addPart(group, geoBox, matWhiteClean, 1.48, 1.05, 1.48, 0, th - 0.18, 0);
      // 4 glowing clock faces
      addPart(group, geoCyl, matLampWarm, 0.85, 0.1, 0.85, 0, th - 0.15, 0.75).rotation.x = Math.PI / 2;
      addPart(group, geoCyl, matLampWarm, 0.85, 0.1, 0.85, 0, th - 0.15, -0.75).rotation.x = Math.PI / 2;
      addPart(group, geoCyl, matLampWarm, 0.85, 0.1, 0.85, 0.75, th - 0.15, 0).rotation.z = Math.PI / 2;
      addPart(group, geoCyl, matLampWarm, 0.85, 0.1, 0.85, -0.75, th - 0.15, 0).rotation.z = Math.PI / 2;
      addPart(group, geoCone4, matCopper, 1.65, 1.45, 1.65, 0, th + 1.02, 0);
      addPart(group, geoCyl, matGold, 0.1, 0.65, 0.1, 0, th + 1.9, 0);
      addTree(group, -1.15, 1.1, 0.65);
      addTree(group, 1.15, -1.1, 0.65);
    } else if (tile.structure === 'flower_garden') {
      addPart(group, geoBox, matParkLawn, 3.5, 0.16, 3.5, 0, 0.11, 0);
      addPart(group, geoBox, matConcrete, 0.6, 0.18, 3.4, 0, 0.12, 0);
      const flowerMats = [matFlowerPink, matFlowerYellow, matFlowerBlue];
      for (const fx of [-1.05, 1.05]) {
        for (let r = 0; r < 3; r++) {
          const fz = -0.95 + r * 0.95;
          addPart(group, geoBox, flowerMats[(r + (fx > 0 ? 1 : 0)) % flowerMats.length], 0.95, 0.22, 0.58, fx, 0.26, fz);
        }
      }
      addPart(group, geoBox, matTreeTrunk, 0.1, 1.25, 0.1, -0.45, 0.75, 0);
      addPart(group, geoBox, matTreeTrunk, 0.1, 1.25, 0.1, 0.45, 0.75, 0);
      addPart(group, geoBox, matTreeTrunk, 1.25, 0.12, 0.8, 0, 1.42, 0);
      addTree(group, 0, -1.2, 0.62);
    } else if (tile.structure === 'promenade') {
      addPart(group, geoBox, matWoodDeck, 3.6, 0.18, 3.6, 0, 0.14, 0);
      addPart(group, geoBox, matWhiteClean, 3.6, 0.18, 0.1, 0, 0.35, -1.7);
      addPart(group, geoBox, matWhiteClean, 3.6, 0.18, 0.1, 0, 0.35, 1.7);
      addPart(group, geoBox, matTreeTrunk, 0.85, 0.2, 0.35, -0.8, 0.32, 0.85);
      addPart(group, geoBox, matTreeTrunk, 0.85, 0.2, 0.35, 0.8, 0.32, -0.85);
      addPart(group, geoCyl, matDarkSteel, 0.08, 1.15, 0.08, 0, 0.75, 1.45);
      addPart(group, geoSphere, matLampWarm, 0.22, 0.22, 0.22, 0, 1.38, 1.45);
      addTree(group, -1.15, -1.05, 0.65);
    } else if (tile.structure === 'lighthouse') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      const h = 4.2 + (lvl - 1) * 0.7;
      addPart(group, geoBox, matCanalStone, 3.2, 0.32, 3.2, 0, 0.2, 0);
      addPart(group, geoBox, matBrick, 1.5, 0.95, 1.8, -0.6, 0.75, 0.45);
      addPart(group, geoCyl, matWhiteClean, 1.25, h * 0.45, 1.25, 0.2, h * 0.22 + 0.35, -0.15);
      addPart(group, geoCyl, matFireRed, 1.08, h * 0.35, 1.08, 0.2, h * 0.58 + 0.35, -0.15);
      addPart(group, geoCyl, matWhiteClean, 0.94, h * 0.25, 0.94, 0.2, h * 0.86 + 0.35, -0.15);
      addPart(group, geoCyl, matGlass, 1.02, 0.58, 1.02, 0.2, h + 0.48, -0.15);
      addPart(group, geoCone4, matFireRed, 1.22, 0.68, 1.22, 0.2, h + 1.08, -0.15);
      const beamRotor = new THREE.Group();
      beamRotor.position.set(0.2, h + 0.48, -0.15);
      const beamCone = new THREE.Mesh(geoConePine, matLightBeam);
      beamCone.scale.set(2.4, 6.2, 2.4);
      beamCone.rotation.z = -Math.PI / 2;
      beamCone.position.set(3.2, 0, 0);
      beamCone.userData.origMaterial = matLightBeam;
      beamRotor.add(beamCone);
      group.add(beamRotor);
      group.userData.lighthouseBeam = beamRotor;
    } else if (tile.structure === 'waterbus_stop') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matWoodDeck, 3.65, 0.22, 3.65, 0, 0.16, 0);
      addPart(group, geoBox, matPoliceBlue, 2.6, 1.15 + (lvl - 1) * 0.25, 0.9, 0, 0.78, -1.1);
      addPart(group, geoBox, matGlass, 2.8, 0.14, 1.5, 0, 1.48 + (lvl - 1) * 0.25, -0.55);
      addPart(group, geoBox, matNeonCyan, 2.3, 0.18, 0.12, 0, 1.62 + (lvl - 1) * 0.25, 0.12);
      // Bollards + waiting passengers representing queue
      addPart(group, geoCyl, matGold, 0.18, 0.42, 0.18, -1.45, 0.42, 1.45);
      addPart(group, geoCyl, matGold, 0.18, 0.42, 0.18, 1.45, 0.42, 1.45);
      const qShow = Math.max(0, Math.min(8, queueCount));
      for (let q = 0; q < qShow; q++) {
        const qx = -1.1 + (q % 4) * 0.72;
        const qz = 0.45 + Math.floor(q / 4) * 0.62;
        addPart(group, geoBox, carBodyMats[q % carBodyMats.length], 0.18, 0.36, 0.18, qx, 0.46, qz);
        addPart(group, geoSphere, matLampWarm, 0.13, 0.13, 0.13, qx, 0.7, qz);
      }
    } else if (tile.structure === 'subway_station' || tile.structure === 'interchange_station') {
      const isXfer = tile.structure === 'interchange_station';
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matConcrete, 3.6, 0.2, 3.6, 0, 0.14, 0);
      addPart(group, geoBox, matDarkConcrete, 2.4, 0.12, 2.4, 0, 0.24, 0);
      addPart(group, geoBox, matGlass, isXfer ? 3.2 : 2.5, 1.45 + (lvl - 1) * 0.25, isXfer ? 2.4 : 1.75, 0, 0.96, 0);
      addPart(group, geoBox, isXfer ? matNeonAmber : matPoliceBlue, isXfer ? 3.32 : 2.6, 0.22, isXfer ? 2.5 : 1.85, 0, 1.76 + (lvl - 1) * 0.25, 0);
      addPart(group, geoBox, matNeonCyan, 1.8, 0.22, 0.14, 0, 1.98 + (lvl - 1) * 0.25, 0.95);
      if (isXfer) {
        addPart(group, geoCyl, matGold, 0.22, 2.5, 0.22, -1.25, 1.35, 1.15);
        addPart(group, geoSphere, matNeonCyan, 0.36, 0.36, 0.36, -1.25, 2.68, 1.15);
      }
    } else if (tile.structure === 'airport') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matDarkConcrete, 3.7, 0.18, 3.7, 0, 0.13, 0);
      // Runway strip & markings
      addPart(group, geoBox, matElevAsphalt, 3.65, 0.08, 1.35, 0, 0.22, 0.95);
      for (const rx of [-1.2, -0.4, 0.4, 1.2]) {
        addPart(group, geoBox, matWhiteClean, 0.42, 0.04, 0.12, rx, 0.27, 0.95);
      }
      // Terminal concourse + control tower
      addPart(group, geoBox, matGlass, 2.2, 1.25 + (lvl - 1) * 0.25, 1.25, -0.55, 0.82, -0.95);
      addPart(group, geoBox, matWhiteClean, 2.32, 0.16, 1.35, -0.55, 1.5 + (lvl - 1) * 0.25, -0.95);
      const twH = 3.6 + (lvl - 1) * 0.6;
      addPart(group, geoCyl, matConcrete, 0.56, twH, 0.56, 1.15, twH / 2 + 0.18, -1.05);
      addPart(group, geoCyl, matGlass, 1.05, 0.52, 1.05, 1.15, twH + 0.38, -1.05);
      const beacon = addPart(group, geoBox, matBeaconRed, 0.22, 0.22, 0.22, 1.15, twH + 0.78, -1.05);
      group.userData.beacon = beacon;
      // Parked regional jet
      addPart(group, geoBox, matWhiteClean, 1.35, 0.28, 0.28, 0, 0.42, 0.95);
      addPart(group, geoBox, matPoliceBlue, 0.35, 0.06, 1.25, 0.1, 0.4, 0.95);
    } else if (tile.structure === 'heliport') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matDarkConcrete, 3.5, 0.22, 3.5, 0, 0.15, 0);
      addPart(group, geoCyl, matElevAsphalt, 2.8, 0.26, 2.8, 0, 0.28, 0);
      // H markings
      addPart(group, geoBox, matNeonAmber, 0.24, 0.05, 1.4, -0.45, 0.43, 0);
      addPart(group, geoBox, matNeonAmber, 0.24, 0.05, 1.4, 0.45, 0.43, 0);
      addPart(group, geoBox, matNeonAmber, 0.9, 0.05, 0.24, 0, 0.43, 0);
      for (const [lx, lz] of [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]]) {
        addPart(group, geoSphere, matBeaconBlue, 0.18, 0.18, 0.18, lx, 0.34, lz);
      }
      if (lvl >= 2) {
        addPart(group, geoBox, matGlass, 1.2, 0.85, 0.9, -1.05, 0.65, -1.15);
      }
      // Mini parked heli
      addPart(group, geoBox, matFireRed, 0.46, 0.36, 0.95, 0, 0.64, 0);
      const padRotor = addPart(group, geoBox, matSteel, 1.55, 0.05, 0.1, 0, 0.9, 0);
      group.userData.rotor = padRotor;
    } else if (tile.structure === 'cruise_pier') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matWoodDeck, 3.6, 0.26, 3.6, 0, 0.18, 0);
      addPart(group, geoBox, matGlass, 2.8, 1.35 + (lvl - 1) * 0.25, 1.15, 0, 0.92, -1.05);
      addPart(group, geoBox, matWhiteClean, 3.0, 0.22, 1.3, 0, 1.65 + (lvl - 1) * 0.25, -1.05);
      // Docked white luxury cruise ship alongside pier
      addPart(group, geoBox, matWhiteClean, 3.4, 0.62, 1.05, 0, 0.48, 0.95);
      addPart(group, geoBox, matGlass, 2.8, 0.45, 0.86, 0, 0.98, 0.95);
      addPart(group, geoBox, matWhiteClean, 2.2, 0.38, 0.72, 0, 1.36, 0.95);
      addPart(group, geoCyl, matFireRed, 0.28, 0.56, 0.28, -0.5, 1.72, 0.95);
      addPart(group, geoBox, matNeonCyan, 2.9, 0.1, 0.92, 0, 1.18, 0.95);
    } else if (tile.structure === 'fishing_harbor') {
      addPart(group, geoBox, matWoodDeck, 3.55, 0.22, 3.55, 0, 0.16, 0);
      addPart(group, geoBox, matCorrugated, 1.9, 1.15, 1.4, -0.65, 0.82, -0.85);
      addPart(group, geoBox, matPoliceBlue, 2.0, 0.2, 1.5, -0.65, 1.48, -0.85);
      // Harbor crane & trawler boat
      addPart(group, geoBox, matGold, 0.22, 1.75, 0.22, 1.05, 1.05, -0.6);
      addPart(group, geoBox, matGold, 1.1, 0.16, 0.16, 0.75, 1.88, -0.1);
      addPart(group, geoBox, matFireRed, 1.45, 0.34, 0.72, 0.35, 0.36, 1.05);
      addPart(group, geoBox, matWhiteClean, 0.55, 0.36, 0.55, 0.15, 0.66, 1.05);
    } else if (tile.structure === 'food_stall_street') {
      addPart(group, geoBox, matConcrete, 3.55, 0.18, 3.55, 0, 0.13, 0);
      for (let k = 0; k < 3; k++) {
        const sx = -1.1 + k * 1.1;
        addPart(group, geoBox, matWoodDeck, 0.85, 1.25, 1.5, sx, 0.8, -0.25);
        addPart(group, geoBox, awningMats[k % awningMats.length], 0.95, 0.18, 0.65, sx, 1.38, 0.55);
        addPart(group, geoSphere, matLampWarm, 0.2, 0.22, 0.2, sx, 1.68, 0.45);
      }
      addPart(group, geoBox, matTreeTrunk, 0.65, 0.25, 0.55, -0.8, 0.32, 1.15);
      addPart(group, geoBox, matTreeTrunk, 0.65, 0.25, 0.55, 0.8, 0.32, 1.15);
    } else if (tile.structure === 'gallery_street') {
      addPart(group, geoBox, matConcrete, 3.55, 0.18, 3.55, 0, 0.13, 0);
      addPart(group, geoBox, matWhiteClean, 2.9, 1.65, 1.75, 0, 1.02, -0.45);
      addPart(group, geoBox, matGlass, 2.5, 1.05, 0.14, 0, 0.85, 0.46);
      addPart(group, geoBox, matCopper, 0.55, 1.15, 0.55, -0.95, 0.82, 1.05);
      addPart(group, geoBox, matNeonAmber, 0.45, 0.85, 0.45, 0.95, 0.68, 1.05);
      addPart(group, geoBox, matNeonCyan, 2.4, 0.16, 0.14, 0, 1.92, 0.42);
    } else if (tile.structure === 'sightseeing_bus_stop') {
      addPart(group, geoBox, matConcrete, 3.5, 0.16, 3.5, 0, 0.12, 0);
      addPart(group, geoBox, matFireRed, 2.4, 1.25, 0.85, 0, 0.8, -0.9);
      addPart(group, geoBox, matGold, 2.55, 0.16, 1.1, 0, 1.5, -0.8);
      // Parked red double-decker tour bus
      addPart(group, geoBox, matFireRed, 1.75, 0.82, 0.68, 0, 0.62, 0.65);
      addPart(group, geoBox, matGlass, 1.6, 0.32, 0.64, 0, 1.15, 0.65);
    } else if (tile.structure === 'wedding_venue') {
      const lvl = Math.max(1, Math.min(3, tile.level || 1));
      addPart(group, geoBox, matWhiteClean, 3.55, 0.22, 3.55, 0, 0.15, 0);
      // Harbor chapel + spire
      addPart(group, geoBox, matWhiteClean, 2.1, 1.95 + (lvl - 1) * 0.35, 1.6, -0.55, 1.18, -0.65);
      addPart(group, geoCone4, matGold, 1.05, 1.25, 1.05, -0.55, 2.85 + (lvl - 1) * 0.35, -0.65);
      addPart(group, geoBox, matFlowerPink, 1.25, 0.22, 0.35, -0.55, 0.38, 0.45);
      // Ceremonial wedding ship docked at quay
      const shipGroup = new THREE.Group();
      addPart(shipGroup, geoBox, matWhiteClean, 1.35, 0.45, 2.6, 1.1, 0.46, 0.15);
      addPart(shipGroup, geoBox, weddingActive ? matLampWarm : matGlass, 0.95, 0.36, 1.5, 1.1, 0.86, 0.15);
      addPart(shipGroup, geoBox, weddingActive ? matNeonAmber : matFlowerPink, 1.42, 0.14, 2.68, 1.1, 0.72, 0.15);
      group.add(shipGroup);
      group.userData.weddingShip = shipGroup;
      addTree(group, -1.35, 1.25, 0.65);
    } else if (tile.structure === 'campaign_stage') {
      addPart(group, geoBox, matConcrete, 3.5, 0.18, 3.5, 0, 0.13, 0);
      addPart(group, geoBox, matPoliceBlue, 2.5, 0.48, 1.8, 0, 0.42, -0.3);
      addPart(group, geoBox, matFireRed, 2.6, 0.18, 0.16, 0, 0.72, 0.62);
      addPart(group, geoCyl, matSteel, 0.1, 1.75, 0.1, -1.15, 1.1, -1.05);
      addPart(group, geoCyl, matSteel, 0.1, 1.75, 0.1, 1.15, 1.1, -1.05);
      addPart(group, geoBox, matLampWarm, 2.5, 0.25, 0.16, 0, 2.05, -1.05);
      addPart(group, geoBox, matGold, 0.42, 0.68, 0.42, 0, 0.92, 0.1);
    }

    return group;
  };

  const createCarMesh = (colorIndex: number): THREE.Group => {
    const car = new THREE.Group();
    const isCityBus = colorIndex === 6;
    const isDeliveryVan = !isCityBus && colorIndex % 5 === 4;
    const bodyMat = isCityBus ? matBusBody : isDeliveryVan ? vanBodyMat : carBodyMats[colorIndex % carBodyMats.length];

    if (isCityBus) {
      addPart(car, geoBox, matDarkSteel, 0.54, 0.14, 1.38, 0, 0.14, 0);
      addPart(car, geoBox, bodyMat, 0.56, 0.34, 1.34, 0, 0.36, 0);
      addPart(car, geoBox, matWindshield, 0.52, 0.2, 1.22, 0, 0.56, 0);
      addPart(car, geoBox, matWhiteClean, 0.54, 0.08, 1.3, 0, 0.7, 0);
      addPart(car, geoBox, matHeadlight, 0.1, 0.06, 0.04, -0.18, 0.24, 0.68);
      addPart(car, geoBox, matHeadlight, 0.1, 0.06, 0.04, 0.18, 0.24, 0.68);
      const brakeL = addPart(car, geoBox, matBrakeIdle, 0.12, 0.08, 0.04, -0.18, 0.26, -0.68);
      const brakeR = addPart(car, geoBox, matBrakeIdle, 0.12, 0.08, 0.04, 0.18, 0.26, -0.68);
      car.userData.brakeMeshes = [brakeL, brakeR];
      car.userData.brakeIdleMat = matBrakeIdle;
      car.userData.brakeGlowMat = matBrakeGlow;
      for (const wx of [-0.27, 0.27]) {
        for (const wz of [-0.42, 0.42]) {
          const w = addPart(car, geoCyl, matTire, 0.18, 0.09, 0.18, wx, 0.09, wz);
          w.rotation.z = Math.PI / 2;
        }
      }
      return car;
    }

    if (isDeliveryVan) {
      addPart(car, geoBox, matDarkSteel, 0.5, 0.14, 1.08, 0, 0.14, 0);
      addPart(car, geoBox, bodyMat, 0.52, 0.44, 0.72, 0, 0.42, -0.18);
      addPart(car, geoBox, matPoliceBlue, 0.5, 0.26, 0.32, 0, 0.3, 0.35);
      addPart(car, geoBox, matWindshield, 0.44, 0.16, 0.08, 0, 0.36, 0.49);
    } else {
      addPart(car, geoBox, matDarkSteel, 0.48, 0.1, 0.96, 0, 0.12, 0);
      addPart(car, geoBox, bodyMat, 0.5, 0.22, 0.94, 0, 0.22, 0);
      addPart(car, geoBox, matWindshield, 0.42, 0.18, 0.48, 0, 0.4, -0.04);
      addPart(car, geoBox, bodyMat, 0.41, 0.05, 0.34, 0, 0.5, -0.05);
    }

    addPart(car, geoBox, matHeadlight, 0.1, 0.06, 0.04, -0.16, 0.22, 0.48);
    addPart(car, geoBox, matHeadlight, 0.1, 0.06, 0.04, 0.16, 0.22, 0.48);
    const brakeL = addPart(car, geoBox, matBrakeIdle, 0.12, 0.07, 0.04, -0.16, 0.23, -0.49);
    const brakeR = addPart(car, geoBox, matBrakeIdle, 0.12, 0.07, 0.04, 0.16, 0.23, -0.49);
    car.userData.brakeMeshes = [brakeL, brakeR];
    car.userData.brakeIdleMat = matBrakeIdle;
    car.userData.brakeGlowMat = matBrakeGlow;

    for (const wx of [-0.25, 0.25]) {
      for (const wz of [-0.28, 0.28]) {
        const w = addPart(car, geoCyl, matTire, 0.16, 0.08, 0.16, wx, 0.08, wz);
        w.rotation.z = Math.PI / 2;
      }
    }
    return car;
  };

  const createTrainMesh = (carCount: number, colorIndex: number, colorHexOverride?: number): THREE.Group => {
    const train = new THREE.Group();
    const livery =
      colorHexOverride !== undefined
        ? trackMat(new THREE.MeshStandardMaterial({ color: colorHexOverride, emissive: colorHexOverride, emissiveIntensity: 0.45, roughness: 0.25 }))
        : trainLiveryMats[colorIndex % trainLiveryMats.length];
    const cars: THREE.Group[] = [];
    const totalCars = Math.max(2, Math.min(4, carCount));

    for (let i = 0; i < totalCars; i++) {
      const car = new THREE.Group();
      const isLead = i === 0;
      addPart(car, geoBox, matDarkSteel, 0.62, 0.16, 1.92, 0, 0.12, 0);
      addPart(car, geoBox, matWhiteClean, 0.66, 0.46, 1.88, 0, 0.44, 0);
      addPart(car, geoBox, livery, 0.68, 0.14, 1.9, 0, 0.34, 0);
      addPart(car, geoBox, matWindshield, 0.68, 0.18, 1.56, 0, 0.5, 0);
      addPart(car, geoBox, matSteel, 0.56, 0.08, 1.7, 0, 0.7, 0);
      if (isLead) {
        addPart(car, geoBox, matHeadlight, 0.14, 0.1, 0.06, -0.18, 0.28, 0.96);
        addPart(car, geoBox, matHeadlight, 0.14, 0.1, 0.06, 0.18, 0.28, 0.96);
        addPart(car, geoBox, matWindshield, 0.56, 0.2, 0.08, 0, 0.48, 0.94);
      }
      cars.push(car);
      train.add(car);
    }
    train.userData.cars = cars;
    return train;
  };

  const createWaterbusMesh = (): THREE.Group => {
    const wb = new THREE.Group();
    addPart(wb, geoBox, matWhiteClean, 0.92, 0.34, 2.15, 0, 0.18, 0);
    addPart(wb, geoBox, matPoliceBlue, 0.96, 0.12, 2.2, 0, 0.28, 0);
    addPart(wb, geoBox, matGlass, 0.78, 0.38, 1.38, 0, 0.54, 0.05);
    addPart(wb, geoBox, matWhiteClean, 0.8, 0.08, 1.44, 0, 0.76, 0.05);
    addPart(wb, geoBox, matNeonCyan, 0.82, 0.08, 0.12, 0, 0.82, 0.74);
    addPart(wb, geoBox, matHeadlight, 0.16, 0.08, 0.06, 0, 0.32, 1.08);
    return wb;
  };

  const createAirplaneMesh = (): THREE.Group => {
    const plane = new THREE.Group();
    addPart(plane, geoBox, matWhiteClean, 0.42, 0.38, 2.6, 0, 0, 0);
    addPart(plane, geoBox, matPoliceBlue, 2.9, 0.08, 0.65, 0, 0, 0.15);
    addPart(plane, geoBox, matFireRed, 0.08, 0.68, 0.42, 0, 0.4, -1.05);
    addPart(plane, geoBox, matPoliceBlue, 0.95, 0.06, 0.32, 0, 0.1, -1.05);
    addPart(plane, geoBox, matBeaconRed, 0.12, 0.12, 0.12, 1.4, 0.04, 0.15);
    addPart(plane, geoBox, matSignalGreen, 0.12, 0.12, 0.12, -1.4, 0.04, 0.15);
    return plane;
  };

  const createHelicopterMesh = (): THREE.Group => {
    const heli = new THREE.Group();
    addPart(heli, geoBox, matFireRed, 0.56, 0.48, 1.45, 0, 0, 0.1);
    addPart(heli, geoBox, matGlass, 0.48, 0.34, 0.62, 0, 0.05, 0.55);
    addPart(heli, geoBox, matWhiteClean, 0.16, 0.16, 1.25, 0, 0.08, -0.95);
    addPart(heli, geoBox, matGold, 0.08, 0.4, 0.14, 0, 0.28, -1.48);
    const rotor = new THREE.Group();
    rotor.position.set(0, 0.36, 0.1);
    addPart(rotor, geoBox, matSteel, 2.4, 0.04, 0.12, 0, 0, 0);
    addPart(rotor, geoBox, matSteel, 0.12, 0.04, 2.4, 0, 0, 0);
    heli.add(rotor);
    heli.userData.rotor = rotor;
    return heli;
  };

  const createGhostMesh: ModelFactory['createGhostMesh'] = (kind) => {
    const group = new THREE.Group();
    const isDelete = kind === 'bulldoze' || kind === 'dezone';
    const color =
      kind === 'zone_residential'
        ? 0x22c55e
        : kind === 'zone_commercial'
          ? 0x3b82f6
          : kind === 'zone_industrial'
            ? 0xeab308
            : isDelete
              ? 0xef4444
              : kind === 'rail_track'
                ? 0xf59e0b
                : 0x38bdf8;
    const ghostMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const base = new THREE.Mesh(geoBox, ghostMat);
    const isFlat =
      kind === 'road' ||
      kind === 'rail_track' ||
      kind === 'canal_dig' ||
      kind === 'subway_tunnel' ||
      kind === 'promenade' ||
      kind === 'flower_garden' ||
      kind.startsWith('zone_') ||
      kind.startsWith('terrain_') ||
      isDelete;
    const h = isFlat ? 0.18 : 2.2;
    base.scale.set(TILE_SIZE * 0.92, h, TILE_SIZE * 0.92);
    base.position.y = h / 2 + 0.03;
    group.add(base);
    return group;
  };

  const matWarnPower = trackMat(
    new THREE.SpriteMaterial({ map: textures.powerWarnMap, transparent: true, depthTest: false }),
  );
  const matWarnWater = trackMat(
    new THREE.SpriteMaterial({ map: textures.waterWarnMap, transparent: true, depthTest: false }),
  );
  const matWarnWaste = trackMat(
    new THREE.SpriteMaterial({ map: textures.wasteWarnMap, transparent: true, depthTest: false }),
  );
  const matWarnAngry = trackMat(
    new THREE.SpriteMaterial({ map: textures.angryWarnMap, transparent: true, depthTest: false }),
  );

  const createWarningSprites = (
    hasPowerIssue: boolean,
    hasWaterIssue: boolean,
    hasWasteIssue = false,
    hasDissatIssue = false,
  ): THREE.Group => {
    const group = new THREE.Group();
    const mats: THREE.SpriteMaterial[] = [];
    if (hasPowerIssue) mats.push(matWarnPower);
    if (hasWaterIssue) mats.push(matWarnWater);
    if (hasWasteIssue) mats.push(matWarnWaste);
    if (hasDissatIssue) mats.push(matWarnAngry);

    const n = mats.length;
    for (let i = 0; i < n; i++) {
      const sp = new THREE.Sprite(mats[i]);
      sp.scale.set(1.15, 1.15, 1);
      sp.position.set((i - (n - 1) / 2) * 1.12, 0, 0);
      sp.renderOrder = 20;
      group.add(sp);
    }
    return group;
  };

  const applyVisualMode = (
    group: THREE.Group,
    tile: TileState,
    mode: InfoViewMode,
    showConduits = false,
    showSubway = false,
  ) => {
    const conduitVisible = mode === 'utility' || mode === 'underground' || showConduits;
    const subwayVisible = mode === 'underground' || showSubway;
    group.children.forEach((child) => {
      if (child.userData.isConduitGroup) {
        child.visible = conduitVisible;
      } else if (child.userData.isSubwayGroup) {
        child.visible = subwayVisible;
      }
    });

    group.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.userData.conduitKind) return;
      const orig = obj.userData.origMaterial as THREE.Material | undefined;
      if (!orig) return;

      if (tile.ruined && mode === 'normal' && !obj.userData.isElevatedDeck) {
        obj.material = matRuined;
        return;
      }

      if (mode === 'normal') {
        obj.material = orig;
      } else if (mode === 'underground') {
        obj.material = matSurfaceXray;
      } else if (mode === 'utility') {
        if (obj.userData.isElevatedDeck && tile.elevatedRoad) {
          const ok = tile.elevatedRoad.connectedToPowerGrid && tile.elevatedRoad.connectedToWaterGrid;
          obj.material = ok ? matUtilConnected : matUtilMissing;
        } else if (tile.structure === 'road' && obj.userData.isGroundRoad) {
          const ok = tile.connectedToPowerGrid && tile.connectedToWaterGrid;
          obj.material = ok ? matUtilConnected : matUtilMissing;
        } else {
          const ok = tile.hasPower && tile.hasWater;
          obj.material = ok ? matUtilBldgConnected : matUtilBldgMissing;
        }
      } else if (mode === 'traffic') {
        if (obj.userData.isElevatedDeck && tile.elevatedRoad) {
          const load = tile.elevatedRoad.trafficLoad;
          obj.material = load >= 70 ? matTrafficRed : load >= 35 ? matTrafficYellow : matTrafficGreen;
        } else if (tile.structure === 'road' && obj.userData.isGroundRoad) {
          obj.material =
            tile.trafficLoad >= 70
              ? matTrafficRed
              : tile.trafficLoad >= 35
                ? matTrafficYellow
                : matTrafficGreen;
        } else {
          obj.material = orig;
        }
      }
    });
  };

  const disposeGroupGeometries = (group: THREE.Group) => {
    const dyn = group.userData.dynamicGeos as THREE.BufferGeometry[] | undefined;
    if (dyn) {
      for (const g of dyn) g.dispose();
    }
  };

  return {
    createTileMeshGroup,
    disposeGroupGeometries,
    createCarMesh,
    createTrainMesh,
    createWaterbusMesh,
    createAirplaneMesh,
    createHelicopterMesh,
    createGhostMesh,
    createWarningSprites,
    applyVisualMode,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
