import * as THREE from 'three';
import { InfoViewMode, StructureType, TILE_SIZE, TileState } from '../sim/types';
import { WATER_LEVEL, gridToWorldCenter } from '../sim/engine';
import { ProceduralTextureCache } from './textures';
import {
  buildElevatedRoadGroup,
  buildSlopedGroundRoadGeometries,
  sampleSmoothTerrainHeight,
} from './roadGeometry';

export interface ModelFactory {
  createTileMeshGroup: (
    tile: TileState,
    pipeMask: number,
    cableMask: number,
    grid: TileState[][],
    elevDeckY: Float32Array,
  ) => THREE.Group;
  disposeGroupGeometries: (group: THREE.Group) => void;
  createCarMesh: (colorIndex: number) => THREE.Group;
  createGhostMesh: (structure: StructureType | 'zone_residential' | 'zone_commercial' | 'zone_industrial' | 'bulldoze' | 'dezone') => THREE.Group;
  createWarningSprites: (hasPowerIssue: boolean, hasWaterIssue: boolean) => THREE.Group;
  applyVisualMode: (group: THREE.Group, tile: TileState, mode: InfoViewMode, showConduits?: boolean) => void;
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

  const createTileMeshGroup: ModelFactory['createTileMeshGroup'] = (
    tile,
    pipeMask,
    cableMask,
    grid,
    elevDeckY,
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

    // Underground Water Pipe & Power Cable Sub-Group (visible in Utility view or pipe/cable build mode)
    if (tile.hasWaterPipe || tile.hasPowerCable) {
      const conduitGroup = new THREE.Group();
      conduitGroup.userData.isConduitGroup = true;
      conduitGroup.visible = false;
      const isWaterTile = tile.terrainHeight <= WATER_LEVEL;
      const conduitY = isWaterTile ? tile.terrainHeight + 0.25 : 0.24;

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

    if (tile.structure === 'road') {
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
        },
        geoBox,
        geoCyl,
        trackDynamicGeo,
      );
      group.add(elevGroup);
    }

    if (tile.structure === 'road' || tile.structure === 'none') {
      return group;
    }

    // Sloped-terrain concrete parcel apron & deep foundation plinth under every building
    addPart(group, geoBox, matDarkConcrete, 3.84, 1.8, 3.84, 0, -0.84, 0);
    addPart(group, geoBox, matConcrete, 3.76, 0.12, 3.76, 0, 0.06, 0);

    const v = tile.variant;

    if (tile.structure === 'residential') {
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
    }

    return group;
  };

  const createCarMesh = (colorIndex: number): THREE.Group => {
    const car = new THREE.Group();
    const isCityBus = colorIndex === 6;
    const isDeliveryVan = !isCityBus && colorIndex % 5 === 4;
    const bodyMat = isCityBus ? matBusBody : isDeliveryVan ? vanBodyMat : carBodyMats[colorIndex % carBodyMats.length];

    if (isCityBus) {
      // Municipal City Bus (longer body, panoramic windows, cream roof)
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
      // Urban delivery box van / service truck
      addPart(car, geoBox, matDarkSteel, 0.5, 0.14, 1.08, 0, 0.14, 0);
      addPart(car, geoBox, bodyMat, 0.52, 0.44, 0.72, 0, 0.42, -0.18);
      addPart(car, geoBox, matPoliceBlue, 0.5, 0.26, 0.32, 0, 0.3, 0.35);
      addPart(car, geoBox, matWindshield, 0.44, 0.16, 0.08, 0, 0.36, 0.49);
    } else {
      // Realistic clearcoat passenger sedan / SUV
      addPart(car, geoBox, matDarkSteel, 0.48, 0.1, 0.96, 0, 0.12, 0);
      addPart(car, geoBox, bodyMat, 0.5, 0.22, 0.94, 0, 0.22, 0);
      addPart(car, geoBox, matWindshield, 0.42, 0.18, 0.48, 0, 0.4, -0.04);
      addPart(car, geoBox, bodyMat, 0.41, 0.05, 0.34, 0, 0.5, -0.05);
    }

    // Warm glowing front headlights (+Z) & glowing red rear brake lights (-Z)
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
              : 0x38bdf8;
    const ghostMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const base = new THREE.Mesh(geoBox, ghostMat);
    const h = kind === 'road' || kind.startsWith('zone_') || isDelete ? 0.18 : 2.2;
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

  const createWarningSprites = (hasPowerIssue: boolean, hasWaterIssue: boolean): THREE.Group => {
    const group = new THREE.Group();
    if (hasPowerIssue) {
      const sp = new THREE.Sprite(matWarnPower);
      sp.scale.set(1.25, 1.25, 1);
      sp.position.set(hasWaterIssue ? -0.65 : 0, 0, 0);
      sp.renderOrder = 20;
      group.add(sp);
    }
    if (hasWaterIssue) {
      const sp = new THREE.Sprite(matWarnWater);
      sp.scale.set(1.25, 1.25, 1);
      sp.position.set(hasPowerIssue ? 0.65 : 0, 0, 0);
      sp.renderOrder = 20;
      group.add(sp);
    }
    return group;
  };

  const applyVisualMode = (group: THREE.Group, tile: TileState, mode: InfoViewMode, showConduits = false) => {
    const conduitVisible = mode === 'utility' || showConduits;
    group.children.forEach((child) => {
      if (child.userData.isConduitGroup) {
        child.visible = conduitVisible;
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
    createGhostMesh,
    createWarningSprites,
    applyVisualMode,
    dispose: () => {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
    },
  };
}
