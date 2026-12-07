import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  WATERBUS_SPD,
  WALK_SPEED,
} from '../sim/constants';
import {
  CarRoute,
  CityState,
  GRID_SIZE,
  GameScreenState,
  InfoViewMode,
  LayerMode,
  RoadElevation,
  SECTOR_COUNT,
  SECTOR_SIZE,
  TILE_SIZE,
  TOOL_SPECS,
  TileState,
  TimeOfDayMode,
  ToolId,
} from '../sim/types';
import {
  GridCoord,
  WATER_LEVEL,
  canMergeBuildings,
  computeLinePath,
  computeRectCoords,
  getRoadCostForElevation,
  getSectorForTile,
  getSectorPurchaseCost,
  gridToWorldCenter,
  inBounds,
  isSectorPurchasable,
  isTileUnlocked,
  isWaterTile,
  previewToolCost,
  worldToGrid,
} from '../sim/engine';
import {
  canDigCanalAt,
  computeCanalMask,
  computeSubwayMask,
  hasCruisePierBuilt,
  isOceanAdjacentLand,
  isWaterAdjacentLand,
} from '../sim/systems12';
import { createProceduralTextures } from './textures';
import { createModelFactory } from './models';
import {
  computeElevatedDeckHeightMap,
  getGroundRoadSurfaceY,
  sampleSmoothTerrainHeight,
  sampleTileRoadSurfaceY,
} from './roadGeometry';

export type MobileTouchMode = 'build' | 'pan';

export type CameraViewMode =
  | 'orbit'
  | 'waterbus_pov'
  | 'follow_citizen'
  | 'follow_student'
  | 'fireworks_heli_pov';

export interface CityViewportHandle {
  captureNightPhoto: () => string | null;
}

export interface CameraStepAction {
  id: number;
  type: 'zoomIn' | 'zoomOut' | 'rotateLeft' | 'rotateRight';
}

export interface CameraOverridePose {
  position: [number, number, number];
  target: [number, number, number];
}

interface CityViewportProps {
  cityState: CityState;
  screenState: GameScreenState;
  activeTool: ToolId;
  roadElevation: RoadElevation;
  layerMode?: LayerMode;
  embedUtilities: boolean;
  infoView: InfoViewMode;
  timeOfDay: TimeOfDayMode;
  selectedTile: GridCoord | null;
  mergeFirstTile?: GridCoord | null;
  cameraViewMode?: CameraViewMode;
  cameraResetTrigger: number;
  mobileTouchMode?: MobileTouchMode;
  cameraAction?: CameraStepAction | null;
  preserveDrawingBuffer?: boolean;
  interactive?: boolean;
  cameraOverride?: CameraOverridePose | null;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
  onViewportReady?: (handle: CityViewportHandle | null) => void;
  onApplyTool: (tool: ToolId, coords: GridCoord[]) => void;
  onSelectTile: (coord: GridCoord | null) => void;
}

interface HoverPreviewInfo {
  screenX: number;
  screenY: number;
  label: string;
  costText: string;
  telemetryText?: string;
  angleText?: string;
  affordable: boolean;
}

interface SmokeParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  scale: number;
}

interface CarAgent {
  route: CarRoute;
  pendingRoute: CarRoute | null;
  routeKey: string;
  progress: number;
  dwellTimer: number;
  dwellDoneTurnaround: boolean;
  isExtra: boolean;
  mesh: THREE.Group;
  laneSign: number;
}

interface TrainAgent {
  routeIdx: number;
  progress: number;
  mesh: THREE.Group;
  cars: THREE.Group[];
  speed: number;
}

interface WaterbusAgent {
  routeIdx: number;
  progress: number;
  direction: number;
  mesh: THREE.Group;
  speed: number;
}

interface SubwayAgent {
  routeIdx: number;
  progress: number;
  mesh: THREE.Group;
  cars: THREE.Group[];
  speed: number;
}

const _vec3 = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scaleVec = new THREE.Vector3();
const _color = new THREE.Color();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

const MAX_SMOKE = 140;
const MAX_GHOSTS = 220;
const MAX_RAIN = 260;
const MAX_FIREWORKS = 180;
const MAX_WAKE = 64;
const FIREWORK_COLORS = [0xf43f5e, 0xfbbf24, 0x38bdf8, 0xa855f7, 0x34d399, 0xf97316];

const DIRS_4: GridCoord[] = [
  { x: 0, z: -1 },
  { x: 1, z: 0 },
  { x: 0, z: 1 },
  { x: -1, z: 0 },
];

function computeConduitMask(
  grid: TileState[][],
  x: number,
  z: number,
  field: 'hasWaterPipe' | 'hasPowerCable',
): number {
  if (!grid[z][x][field]) return 0;
  let mask = 0;
  for (let i = 0; i < DIRS_4.length; i++) {
    const nx = x + DIRS_4[i].x;
    const nz = z + DIRS_4[i].z;
    if (inBounds(nx, nz) && grid[nz][nx][field]) {
      mask |= 1 << i;
    }
  }
  return mask;
}

export const CityViewport: React.FC<CityViewportProps> = ({
  cityState,
  screenState,
  activeTool,
  roadElevation,
  layerMode = 'ground',
  embedUtilities,
  infoView,
  timeOfDay,
  selectedTile,
  mergeFirstTile = null,
  cameraViewMode = 'orbit',
  cameraResetTrigger,
  mobileTouchMode = 'build',
  cameraAction = null,
  preserveDrawingBuffer = false,
  interactive = true,
  cameraOverride = null,
  onCanvasReady,
  onViewportReady,
  onApplyTool,
  onSelectTile,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverPreviewInfo | null>(null);
  const [lineAnchor, setLineAnchor] = useState<GridCoord | null>(null);
  const lineAnchorRef = useRef<GridCoord | null>(null);
  const setLineAnchorState = (coord: GridCoord | null) => {
    lineAnchorRef.current = coord;
    setLineAnchor(coord);
  };

  const cityRef = useRef(cityState);
  cityRef.current = cityState;
  const screenRef = useRef(screenState);
  screenRef.current = screenState;
  const toolRef = useRef(activeTool);
  toolRef.current = activeTool;
  const roadElevRef = useRef(roadElevation);
  roadElevRef.current = roadElevation;
  const layerModeRef = useRef<LayerMode>(layerMode);
  layerModeRef.current = layerMode;
  const embedUtilRef = useRef(embedUtilities);
  embedUtilRef.current = embedUtilities;
  const infoViewRef = useRef(infoView);
  infoViewRef.current = infoView;
  const timeOfDayRef = useRef<TimeOfDayMode>(timeOfDay);
  timeOfDayRef.current = timeOfDay;
  const selectedTileRef = useRef(selectedTile);
  selectedTileRef.current = selectedTile;
  const mergeFirstTileRef = useRef<GridCoord | null>(mergeFirstTile);
  mergeFirstTileRef.current = mergeFirstTile;
  const cameraViewModeRef = useRef<CameraViewMode>(cameraViewMode);
  cameraViewModeRef.current = cameraViewMode;
  const mobileTouchModeRef = useRef<MobileTouchMode>(mobileTouchMode);
  mobileTouchModeRef.current = mobileTouchMode;
  const interactiveRef = useRef<boolean>(interactive);
  interactiveRef.current = interactive;
  const cameraOverrideRef = useRef<CameraOverridePose | null>(cameraOverride);
  cameraOverrideRef.current = cameraOverride;
  const onCanvasReadyRef = useRef(onCanvasReady);
  onCanvasReadyRef.current = onCanvasReady;
  const onViewportReadyRef = useRef(onViewportReady);
  onViewportReadyRef.current = onViewportReady;
  const onApplyRef = useRef(onApplyTool);
  onApplyRef.current = onApplyTool;
  const onSelectRef = useRef(onSelectTile);
  onSelectRef.current = onSelectTile;
  const resetCamRef = useRef(false);
  const pendingCamActionsRef = useRef<CameraStepAction['type'][]>([]);

  useEffect(() => {
    if (cameraResetTrigger > 0) {
      resetCamRef.current = true;
    }
  }, [cameraResetTrigger]);

  useEffect(() => {
    if (cameraAction) {
      pendingCamActionsRef.current.push(cameraAction.type);
    }
  }, [cameraAction]);

  useEffect(() => {
    setHoverInfo(null);
  }, [activeTool, roadElevation, embedUtilities, infoView, screenState, mobileTouchMode]);

  useEffect(() => {
    setLineAnchorState(null);
  }, [activeTool, roadElevation, screenState]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer,
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.appendChild(renderer.domElement);
    onCanvasReadyRef.current?.(renderer.domElement);

    const scene = new THREE.Scene();
    const skyHorizonColor = new THREE.Color(0xd7e7f4);
    scene.background = skyHorizonColor;
    scene.fog = new THREE.FogExp2(0xd7e7f4, 0.0021);

    // Atmospheric Rayleigh Sky Dome + Sun Halo
    const sunDir = new THREE.Vector3(72, 64, 52).normalize();
    const skyGeo = new THREE.SphereGeometry(430, 28, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSunDir: { value: sunDir },
        uTopColor: { value: new THREE.Color(0x3a76be) },
        uMidColor: { value: new THREE.Color(0x8bc2ea) },
        uHorizonColor: { value: new THREE.Color(0xd7e7f4) },
        uSunColor: { value: new THREE.Color(0xfff4d6) },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        varying vec3 vWorldDir;
        uniform vec3 uSunDir;
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        void main() {
          vec3 d = normalize(vWorldDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          sky = mix(sky, uTopColor, smoothstep(0.28, 0.85, h));
          float sunAmt = max(dot(d, uSunDir), 0.0);
          sky += uSunColor * (pow(sunAmt, 14.0) * 0.24 + pow(sunAmt, 160.0) * 0.65);
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    // Soft Drifting Cumulus Clouds
    const cloudGeo = new THREE.IcosahedronGeometry(1, 1);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.22,
      roughness: 0.96,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const CLOUD_CLUSTERS = 14;
    const PUFFS_PER_CLOUD = 4;
    const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, CLOUD_CLUSTERS * PUFFS_PER_CLOUD);
    cloudInst.frustumCulled = false;
    const cloudSeeds = Array.from({ length: CLOUD_CLUSTERS }, (_, i) => ({
      x: ((i * 67) % 340) - 170,
      y: 66 + (i % 4) * 4.5,
      z: ((i * 113) % 340) - 170,
      speed: 0.65 + (i % 3) * 0.25,
      scale: 6.5 + (i % 4) * 2.2,
    }));
    scene.add(cloudInst);

    if (!isSoftwareGl) {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
      roomEnv.dispose();
      pmremGenerator.dispose();
    }

    const initialAspect = width / Math.max(1, height);
    const camera = new THREE.PerspectiveCamera(initialAspect < 0.8 ? 50 : 44, initialAspect, 0.5, 560);
    camera.position.set(48, 30, 52);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 14;
    controls.maxDistance = 185;
    controls.minPolarAngle = 0.24;
    controls.maxPolarAngle = Math.PI / 2 - 0.1;
    controls.screenSpacePanning = false;
    controls.mouseButtons = {
      LEFT: null as unknown as THREE.MOUSE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    controls.touches = {
      ONE: null as unknown as THREE.TOUCH,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.target.set(0, 1.5, 0);
    controls.update();

    // Natural Golden-Afternoon 3-Point Daylight Rig
    const hemiLight = new THREE.HemisphereLight(0xa5d8ff, 0x3b4f2b, 0.78);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff0d4, 2.05);
    sunLight.position.set(72, 66, 52);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.radius = 2.5;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 280;
    const d = 84;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.52);
    rimLight.position.set(-60, 32, -68);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const textures = createProceduralTextures(maxAniso);
    const factory = createModelFactory(textures);

    // 4. Sculpted 3D Terrain Heightmap, River Water Plane & Distant Mountains
    const worldSize = GRID_SIZE * TILE_SIZE; // 144
    const segs = GRID_SIZE * 2; // 72x72
    const terrainGeo = new THREE.PlaneGeometry(worldSize, worldSize, segs, segs);
    terrainGeo.rotateX(-Math.PI / 2);
    const vertCount = terrainGeo.attributes.position.count;
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(vertCount * 3), 3));

    const terrainMat = new THREE.MeshStandardMaterial({
      map: textures.grassMap,
      bumpMap: textures.grassBump,
      bumpScale: 0.07,
      vertexColors: true,
      roughness: 0.9,
      metalness: 0.0,
    });
    const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // Solid earth bedrock underneath terrain island
    const bedrockGeo = new THREE.BoxGeometry(worldSize + 6, 2.2, worldSize + 6);
    const bedrockMat = new THREE.MeshStandardMaterial({ color: 0x574c3a, roughness: 0.96, metalness: 0.0 });
    const bedrockMesh = new THREE.Mesh(bedrockGeo, bedrockMat);
    bedrockMesh.position.y = -2.85;
    scene.add(bedrockMesh);

    // Shimmering Coastal & River Water Surface (MeshPhysicalMaterial)
    const waterGeo = new THREE.PlaneGeometry(760, 760);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b6fa4,
      bumpMap: textures.waterBump,
      bumpScale: 0.18,
      roughness: 0.1,
      metalness: 0.16,
      clearcoat: isSoftwareGl ? 0 : 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.45,
      transparent: true,
      opacity: 0.89,
    });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.position.y = WATER_LEVEL;
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    const updateTerrainHeightmap = (state: CityState) => {
      const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
      const colAttr = terrainGeo.attributes.color as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        const vz = posAttr.getZ(i);
        let h = sampleSmoothTerrainHeight(state.grid, vx, vz);
        const gCoord = worldToGrid(vx, vz);
        if (gCoord && state.grid[gCoord.z][gCoord.x].hasCanal) {
          h = WATER_LEVEL - 0.55;
        }
        posAttr.setY(i, h);

        if (h <= WATER_LEVEL - 0.15) {
          _color.setHex(0x6e6246); // submerged riverbed silt
        } else if (h <= WATER_LEVEL + 0.25) {
          _color.setHex(0xc4b082); // sandy & pebble riverbank
        } else if (h >= 2.6) {
          _color.setHex(0x88917d); // highland alpine stone/moss
        } else if (h >= 1.2) {
          _color.setHex(0x88aa72); // sunlit grassy slope
        } else {
          _color.setHex(0xffffff); // pure meadow grass texture tint
        }
        colAttr.setXYZ(i, _color.r, _color.g, _color.b);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
      terrainGeo.computeVertexNormals();
      terrainGeo.computeBoundingBox();
      terrainGeo.computeBoundingSphere();
    };

    // Sculpted Multi-Ridge Alpine Mountain Ring (single procedural terrain ring mesh)
    const radialSegs = 84;
    const ringSegs = 9;
    const alpineGeo = new THREE.BufferGeometry();
    const alpPos: number[] = [];
    const alpCol: number[] = [];
    const alpIdx: number[] = [];
    for (let r = 0; r <= ringSegs; r++) {
      const rt = r / ringSegs; // 0 = inner shoreline foothills, 1 = outer horizon
      const rad = 104 + rt * 105;
      const ridgeEnv = Math.sin(rt * Math.PI);
      for (let a = 0; a <= radialSegs; a++) {
        const th = (a / radialSegs) * Math.PI * 2;
        const rNoise =
          Math.sin(th * 5 + 0.4) * 0.45 +
          Math.cos(th * 9 - 1.1) * 0.35 +
          Math.sin(th * 17 + rt * 4.5) * 0.28 +
          Math.cos(th * 23 - rt * 3.2) * 0.16;
        // Leave an open scenic ocean channel on the South-West bay side
        const bayGap = Math.max(0.28, 1 - 0.72 * Math.exp(-Math.pow((th - 2.35 + Math.PI * 2) % (Math.PI * 2), 2) * 2.5));
        const mh = -3.2 + ridgeEnv * bayGap * Math.max(2, 24 + rNoise * 22);
        const mx = Math.cos(th) * rad;
        const mz = Math.sin(th) * rad;
        alpPos.push(mx, mh, mz);

        if (mh > 25) {
          _color.setHex(0xeef2f6); // snow-capped summit ridge
        } else if (mh > 14) {
          _color.setHex(0x646e68); // alpine granite cliff
        } else if (mh > 1.5) {
          _color.setHex(0x4b6344); // conifer foothill slope
        } else {
          _color.setHex(0x9a8d6e); // rocky shoreline
        }
        alpCol.push(_color.r, _color.g, _color.b);
      }
    }
    const stride = radialSegs + 1;
    for (let r = 0; r < ringSegs; r++) {
      for (let a = 0; a < radialSegs; a++) {
        const i0 = r * stride + a;
        const i1 = i0 + 1;
        const i2 = (r + 1) * stride + a;
        const i3 = i2 + 1;
        alpIdx.push(i0, i2, i1, i1, i2, i3);
      }
    }
    alpineGeo.setAttribute('position', new THREE.Float32BufferAttribute(alpPos, 3));
    alpineGeo.setAttribute('color', new THREE.Float32BufferAttribute(alpCol, 3));
    alpineGeo.setIndex(alpIdx);
    alpineGeo.computeVertexNormals();
    const alpineMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    });
    const alpineMesh = new THREE.Mesh(alpineGeo, alpineMat);
    scene.add(alpineMesh);

    // 4a. 3x3 Sector Boundary Grid & Locked/Purchasable Sector Overlays
    const sectorWorldSize = SECTOR_SIZE * TILE_SIZE; // 48
    const sectorGroup = new THREE.Group();
    scene.add(sectorGroup);

    const sectorOverlayGeo = new THREE.PlaneGeometry(sectorWorldSize - 0.8, sectorWorldSize - 0.8);
    sectorOverlayGeo.rotateX(-Math.PI / 2);
    const sectorBorderGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(sectorWorldSize - 0.4, 0.2, sectorWorldSize - 0.4));

    const sectorOverlays: THREE.Mesh[][] = [];
    const sectorOverlayMats: THREE.MeshBasicMaterial[][] = [];
    const sectorBorders: THREE.LineSegments[][] = [];
    const sectorBorderMats: THREE.LineBasicMaterial[][] = [];

    for (let sz = 0; sz < SECTOR_COUNT; sz++) {
      const rowO: THREE.Mesh[] = [];
      const rowOMat: THREE.MeshBasicMaterial[] = [];
      const rowB: THREE.LineSegments[] = [];
      const rowBMat: THREE.LineBasicMaterial[] = [];
      for (let sx = 0; sx < SECTOR_COUNT; sx++) {
        const cx = (sx - 1) * sectorWorldSize;
        const cz = (sz - 1) * sectorWorldSize;

        const oMat = new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        });
        const overlay = new THREE.Mesh(sectorOverlayGeo, oMat);
        overlay.position.set(cx, 0.45, cz);
        sectorGroup.add(overlay);

        const bMat = new THREE.LineBasicMaterial({
          color: 0x94a3b8,
          transparent: true,
          opacity: 0.45,
        });
        const border = new THREE.LineSegments(sectorBorderGeo, bMat);
        border.position.set(cx, 0.55, cz);
        sectorGroup.add(border);

        rowO.push(overlay);
        rowOMat.push(oMat);
        rowB.push(border);
        rowBMat.push(bMat);
      }
      sectorOverlays.push(rowO);
      sectorOverlayMats.push(rowOMat);
      sectorBorders.push(rowB);
      sectorBorderMats.push(rowBMat);
    }

    let hoveredSector: { sx: number; sz: number } | null = null;
    const updateSectorVisuals = (state: CityState, tool: ToolId) => {
      const isExpand = tool === 'expand_area';
      const isPlaying = screenRef.current === 'playing';
      sectorGroup.visible = isPlaying;
      if (!isPlaying) return;

      for (let sz = 0; sz < SECTOR_COUNT; sz++) {
        for (let sx = 0; sx < SECTOR_COUNT; sx++) {
          const unlocked = Boolean(state.unlockedSectors?.[sz]?.[sx]);
          const purchasable = isSectorPurchasable(state, sx, sz);
          const isHover = hoveredSector?.sx === sx && hoveredSector?.sz === sz;
          const oMesh = sectorOverlays[sz][sx];
          const oMat = sectorOverlayMats[sz][sx];
          const bMesh = sectorBorders[sz][sx];
          const bMat = sectorBorderMats[sz][sx];

          if (unlocked) {
            oMesh.visible = false;
            bMesh.visible = isExpand;
            bMat.color.setHex(0x38bdf8);
            bMat.opacity = 0.5;
          } else if (isExpand && purchasable) {
            oMesh.visible = true;
            oMat.color.setHex(isHover ? 0x34d399 : 0x10b981);
            oMat.opacity = isHover ? 0.36 : 0.18;
            bMesh.visible = true;
            bMat.color.setHex(isHover ? 0xfef08a : 0x34d399);
            bMat.opacity = 0.95;
          } else {
            oMesh.visible = true;
            oMat.color.setHex(0x0f172a);
            oMat.opacity = isExpand ? 0.42 : 0.12;
            bMesh.visible = isExpand;
            bMat.color.setHex(0x64748b);
            bMat.opacity = 0.38;
          }
        }
      }
    };

    // Multi-Species Natural Forest (Faceted Conifers + Deciduous Oaks + Ground AO Discs) + Granite Boulders
    const maxTileTrees = GRID_SIZE * GRID_SIZE * 3;
    const treeTrunkGeo = new THREE.CylinderGeometry(0.11, 0.2, 1.05, 6);
    const treeLowerGeo = new THREE.ConeGeometry(1.05, 1.32, 7);
    const treeMidGeo = new THREE.ConeGeometry(0.84, 1.24, 7);
    const treeTopGeo = new THREE.ConeGeometry(0.56, 1.08, 7);
    const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b2e19, roughness: 0.94 });
    const treeLeafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.0,
      flatShading: true,
    });
    const PINE_PALETTE = [0x193620, 0x204227, 0x284e2e, 0x162e1b, 0x2f532d];
    const treeTrunks = new THREE.InstancedMesh(treeTrunkGeo, treeTrunkMat, maxTileTrees);
    const treeLower = new THREE.InstancedMesh(treeLowerGeo, treeLeafMat, maxTileTrees);
    const treeMid = new THREE.InstancedMesh(treeMidGeo, treeLeafMat, maxTileTrees);
    const treeTop = new THREE.InstancedMesh(treeTopGeo, treeLeafMat, maxTileTrees);
    treeTrunks.frustumCulled = false;
    treeLower.frustumCulled = false;
    treeMid.frustumCulled = false;
    treeTop.frustumCulled = false;

    const oakTrunkGeo = new THREE.CylinderGeometry(0.1, 0.17, 1.0, 6);
    const oakCanopyGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const oakLeafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.0,
      flatShading: true,
    });
    const OAK_PALETTE = [0x2d5a27, 0x3a6b2c, 0x4b7733, 0x264b22];
    const oakTrunks = new THREE.InstancedMesh(oakTrunkGeo, treeTrunkMat, maxTileTrees);
    const oakCanopies = new THREE.InstancedMesh(oakCanopyGeo, oakLeafMat, maxTileTrees);
    oakTrunks.frustumCulled = false;
    oakCanopies.frustumCulled = false;

    const treeAoGeo = new THREE.CircleGeometry(0.85, 8);
    treeAoGeo.rotateX(-Math.PI / 2);
    const treeAoMat = new THREE.MeshBasicMaterial({
      color: 0x102014,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
    });
    const treeAoInst = new THREE.InstancedMesh(treeAoGeo, treeAoMat, maxTileTrees);
    treeAoInst.frustumCulled = false;

    const MAX_ROCKS = 320;
    const rockGeo = new THREE.DodecahedronGeometry(0.45, 0);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x767c84, roughness: 0.92, metalness: 0.04 });
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, MAX_ROCKS);
    rockInst.frustumCulled = false;

    const tileTreeSeeds: Array<{
      x: number;
      z: number;
      k: number;
      dx: number;
      dz: number;
      sc: number;
      yaw: number;
      isOak: boolean;
      colorHex: number;
    }> = [];
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        for (let k = 0; k < 3; k++) {
          const hash = ((x * 73 + z * 139 + k * 53) % 100) / 100;
          const dx = ((x * 31 + k * 47) % 10 - 5) * 0.27;
          const dz = ((z * 43 + k * 29) % 10 - 5) * 0.27;
          const baseShow = k < 2 && hash < 0.56;
          const isOak = (x * 17 + z * 29 + k * 7) % 9 < 2;
          tileTreeSeeds.push({
            x,
            z,
            k,
            dx,
            dz,
            sc: baseShow ? 0.78 + ((x + z + k) % 5) * 0.13 : k === 2 ? 0.92 + ((x + z) % 4) * 0.1 : 0,
            yaw: ((x * 19 + z * 23 + k * 11) % 628) * 0.01,
            isOak,
            colorHex: isOak
              ? OAK_PALETTE[(x * 5 + z + k) % OAK_PALETTE.length]
              : PINE_PALETTE[(x * 3 + z + k) % PINE_PALETTE.length],
          });
        }
      }
    }
    scene.add(treeAoInst);
    scene.add(treeTrunks);
    scene.add(treeLower);
    scene.add(treeMid);
    scene.add(treeTop);
    scene.add(oakTrunks);
    scene.add(oakCanopies);
    scene.add(rockInst);

    // 4b. Roadside Zoning Parcel Grid Overlay
    const parcelCanvas = document.createElement('canvas');
    parcelCanvas.width = 128;
    parcelCanvas.height = 128;
    const pCtx = parcelCanvas.getContext('2d')!;
    pCtx.fillStyle = 'rgba(74, 222, 128, 0.22)';
    pCtx.fillRect(0, 0, 128, 128);
    pCtx.strokeStyle = 'rgba(220, 252, 231, 0.72)';
    pCtx.lineWidth = 4;
    pCtx.strokeRect(2, 2, 124, 124);
    pCtx.lineWidth = 1.5;
    pCtx.strokeStyle = 'rgba(220, 252, 231, 0.35)';
    pCtx.beginPath();
    pCtx.moveTo(64, 0);
    pCtx.lineTo(64, 128);
    pCtx.moveTo(0, 64);
    pCtx.lineTo(128, 64);
    pCtx.stroke();
    const parcelTex = new THREE.CanvasTexture(parcelCanvas);
    parcelTex.colorSpace = THREE.SRGBColorSpace;

    const parcelGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.98, TILE_SIZE * 0.98);
    parcelGeo.rotateX(-Math.PI / 2);
    const parcelMat = new THREE.MeshBasicMaterial({
      map: parcelTex,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    const parcelInst = new THREE.InstancedMesh(parcelGeo, parcelMat, GRID_SIZE * GRID_SIZE);
    parcelInst.frustumCulled = false;
    parcelInst.visible = false;
    scene.add(parcelInst);

    // 5. Land Value Overlay Grid
    const landValueGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.96, TILE_SIZE * 0.96);
    landValueGeo.rotateX(-Math.PI / 2);
    const landValueMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const landValueInst = new THREE.InstancedMesh(landValueGeo, landValueMat, GRID_SIZE * GRID_SIZE);
    landValueInst.visible = false;
    scene.add(landValueInst);

    // 6. Selected Building Yellow-Gold Highlight
    const selectGroup = new THREE.Group();
    selectGroup.visible = false;
    const selectPadGeo = new THREE.PlaneGeometry(TILE_SIZE * 0.98, TILE_SIZE * 0.98);
    selectPadGeo.rotateX(-Math.PI / 2);
    const selectPadMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const selectPad = new THREE.Mesh(selectPadGeo, selectPadMat);
    selectPad.position.y = 0.1;
    selectGroup.add(selectPad);

    const selectBoxGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(TILE_SIZE * 0.92, 1, TILE_SIZE * 0.92));
    const selectBoxMat = new THREE.LineBasicMaterial({ color: 0xfde047 });
    const selectOutline = new THREE.LineSegments(selectBoxGeo, selectBoxMat);
    selectGroup.add(selectOutline);
    scene.add(selectGroup);

    // 6b. 2-Step Horizontal Merge Highlight Group (1st Gold + Left/Right Emerald Candidates)
    const mergeHighlightGroup = new THREE.Group();
    mergeHighlightGroup.visible = false;
    const mergeFirstMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const mergeCandMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const mergeFirstPad = new THREE.Mesh(selectPadGeo, mergeFirstMat);
    const mergeLeftPad = new THREE.Mesh(selectPadGeo, mergeCandMat);
    const mergeRightPad = new THREE.Mesh(selectPadGeo, mergeCandMat);
    const mergeFirstEdge = new THREE.LineSegments(selectBoxGeo, new THREE.LineBasicMaterial({ color: 0xfef08a }));
    const mergeLeftEdge = new THREE.LineSegments(selectBoxGeo, new THREE.LineBasicMaterial({ color: 0x34d399 }));
    const mergeRightEdge = new THREE.LineSegments(selectBoxGeo, new THREE.LineBasicMaterial({ color: 0x34d399 }));
    mergeHighlightGroup.add(mergeFirstPad, mergeLeftPad, mergeRightPad, mergeFirstEdge, mergeLeftEdge, mergeRightEdge);
    scene.add(mergeHighlightGroup);

    // 7. Pooled Ghost Preview Meshes
    const ghostGroup = new THREE.Group();
    scene.add(ghostGroup);
    const ghostPool: THREE.Mesh[] = [];
    const ghostDashPool: THREE.Mesh[] = [];
    const ghostBoxGeo = new THREE.BoxGeometry(TILE_SIZE * 0.96, 1, TILE_SIZE * 0.96);
    const ghostDashGeo = new THREE.BoxGeometry(TILE_SIZE * 0.48, 0.05, 0.24);
    const ghostPoolMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const ghostDashMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    for (let i = 0; i < MAX_GHOSTS; i++) {
      const m = new THREE.Mesh(ghostBoxGeo, ghostPoolMat);
      m.visible = false;
      ghostPool.push(m);
      ghostGroup.add(m);

      const dash = new THREE.Mesh(ghostDashGeo, ghostDashMat);
      dash.visible = false;
      ghostDashPool.push(dash);
      ghostGroup.add(dash);
    }
    const snapRingGeo = new THREE.RingGeometry(1.1, 1.55, 24);
    snapRingGeo.rotateX(-Math.PI / 2);
    const snapRingMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const snapStartRing = new THREE.Mesh(snapRingGeo, snapRingMat);
    const snapEndRing = new THREE.Mesh(snapRingGeo, snapRingMat);
    snapStartRing.visible = false;
    snapEndRing.visible = false;
    ghostGroup.add(snapStartRing);
    ghostGroup.add(snapEndRing);

    // 8. Pooled Smoke Particles
    const smokeGeo = new THREE.SphereGeometry(0.32, 8, 6);
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.95,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const smokeInst = new THREE.InstancedMesh(smokeGeo, smokeMat, MAX_SMOKE);
    smokeInst.frustumCulled = false;
    scene.add(smokeInst);

    const smokeParticles: SmokeParticle[] = Array.from({ length: MAX_SMOKE }, () => ({
      active: false,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      age: 0,
      maxAge: 2.5,
      scale: 0.001,
    }));
    let smokeCursor = 0;
    const smokeSources: THREE.Vector3[] = [];

    // 9. City Tile Meshes & Warning Badges & Vehicles
    const cityRoot = new THREE.Group();
    scene.add(cityRoot);
    const tileMeshes: (THREE.Group | null)[][] = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () => null),
    );
    const tileFingerprints: string[][] = Array.from({ length: GRID_SIZE }, () =>
      Array.from({ length: GRID_SIZE }, () => ''),
    );
    const warningMeshes: THREE.Group[] = [];
    const animatedRotors: THREE.Group[] = [];
    const animatedWheels: THREE.Group[] = [];
    const animatedCarousels: THREE.Group[] = [];
    const animatedBeacons: THREE.Mesh[] = [];
    const animatedJets: THREE.Mesh[] = [];
    const animatedLighthouses: THREE.Group[] = [];

    const carsRoot = new THREE.Group();
    scene.add(carsRoot);
    let carAgents: CarAgent[] = [];

    const trainsRoot = new THREE.Group();
    scene.add(trainsRoot);
    let trainAgents: TrainAgent[] = [];

    const waterbusesRoot = new THREE.Group();
    scene.add(waterbusesRoot);
    let waterbusAgents: WaterbusAgent[] = [];

    const subwaysRoot = new THREE.Group();
    scene.add(subwaysRoot);
    let subwayAgents: SubwayAgent[] = [];

    // Airport airplane + Heliport sightseeing helicopter + Live Tracked Citizen/Student Walker
    const airplaneMesh = factory.createAirplaneMesh();
    airplaneMesh.visible = false;
    scene.add(airplaneMesh);

    const helicopterMesh = factory.createHelicopterMesh();
    helicopterMesh.visible = false;
    scene.add(helicopterMesh);

    const trackedWalkerGroup = new THREE.Group();
    trackedWalkerGroup.visible = false;
    const walkerBodyGeo = new THREE.BoxGeometry(0.24, 0.44, 0.2);
    const walkerHeadGeo = new THREE.SphereGeometry(0.13, 8, 6);
    const walkerPackGeo = new THREE.BoxGeometry(0.2, 0.26, 0.12);
    const walkerBodyMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.6 });
    const walkerHeadMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.65 });
    const walkerPackMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
    const walkerBody = new THREE.Mesh(walkerBodyGeo, walkerBodyMat);
    walkerBody.position.y = 0.28;
    const walkerHead = new THREE.Mesh(walkerHeadGeo, walkerHeadMat);
    walkerHead.position.y = 0.62;
    const walkerPack = new THREE.Mesh(walkerPackGeo, walkerPackMat);
    walkerPack.position.set(0, 0.34, -0.14);
    trackedWalkerGroup.add(walkerBody, walkerHead, walkerPack);
    scene.add(trackedWalkerGroup);

    // Pooled Waterbus Wake Spray, Weather Rain & Night Fireworks InstancedMeshes
    const wakeGeo = new THREE.SphereGeometry(0.16, 6, 4);
    const wakeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72, depthWrite: false });
    const wakeInst = new THREE.InstancedMesh(wakeGeo, wakeMat, MAX_WAKE);
    wakeInst.frustumCulled = false;
    scene.add(wakeInst);
    const wakePool = Array.from({ length: MAX_WAKE }, () => ({ active: false, x: 0, y: -100, z: 0, vx: 0, vz: 0, age: 0, maxAge: 1.0 }));
    let wakeCursor = 0;

    const rainGeo = new THREE.BoxGeometry(0.03, 0.65, 0.03);
    const rainMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.55, depthWrite: false });
    const rainInst = new THREE.InstancedMesh(rainGeo, rainMat, MAX_RAIN);
    rainInst.frustumCulled = false;
    rainInst.visible = false;
    scene.add(rainInst);
    const rainSeeds = Array.from({ length: MAX_RAIN }, (_, i) => ({
      x: ((i * 53) % 100 - 50) * 1.1,
      y: ((i * 37) % 40) + 2,
      z: ((i * 71) % 100 - 50) * 1.1,
      speed: 22 + (i % 7) * 2.5,
    }));

    const fwGeo = new THREE.SphereGeometry(0.24, 6, 5);
    const fwMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false });
    const fireworkInst = new THREE.InstancedMesh(fwGeo, fwMat, MAX_FIREWORKS);
    fireworkInst.frustumCulled = false;
    fireworkInst.visible = false;
    scene.add(fireworkInst);
    const fwBurstDirs = Array.from({ length: 60 }, (_, k) => {
      const phi = Math.acos(1 - (2 * (k + 0.5)) / 60);
      const theta = Math.PI * (1 + Math.sqrt(5)) * k;
      return {
        dx: Math.sin(phi) * Math.cos(theta),
        dy: Math.cos(phi),
        dz: Math.sin(phi) * Math.sin(theta),
      };
    });

    // Animated Procedural Riverboats gliding along the winding western river
    const boatHullGeo = new THREE.BoxGeometry(0.65, 0.26, 1.55);
    const boatCabinGeo = new THREE.BoxGeometry(0.46, 0.28, 0.65);
    const boatStackGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.28, 8);
    const boatHullMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
    const boatTrimMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 });
    const boatAccentMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 });
    const riverBoats = [0, 1].map((idx) => {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(boatHullGeo, idx === 0 ? boatHullMat : boatTrimMat);
      hull.castShadow = true;
      hull.position.y = 0.08;
      g.add(hull);
      const cabin = new THREE.Mesh(boatCabinGeo, idx === 0 ? boatTrimMat : boatHullMat);
      cabin.castShadow = true;
      cabin.position.set(0, 0.34, -0.1);
      g.add(cabin);
      const stack = new THREE.Mesh(boatStackGeo, boatAccentMat);
      stack.position.set(0, 0.56, -0.18);
      g.add(stack);
      scene.add(g);
      return {
        group: g,
        phase: idx * 0.48,
        speed: idx === 0 ? 0.022 : -0.018,
      };
    });

    // Sidewalk pedestrians (InstancedMesh for software-WebGL efficiency)
    const MAX_PEDESTRIANS = 48;
    const pedBodyGeo = new THREE.BoxGeometry(0.14, 0.3, 0.14);
    const pedHeadGeo = new THREE.SphereGeometry(0.085, 6, 5);
    const pedBodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
    const pedHeadMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.68 });
    const pedBodies = new THREE.InstancedMesh(pedBodyGeo, pedBodyMat, MAX_PEDESTRIANS);
    const pedHeads = new THREE.InstancedMesh(pedHeadGeo, pedHeadMat, MAX_PEDESTRIANS);
    pedBodies.frustumCulled = false;
    pedHeads.frustumCulled = false;
    scene.add(pedBodies);
    scene.add(pedHeads);
    const PED_COLORS = [0x38bdf8, 0xf43f5e, 0xfbbf24, 0xa78bfa, 0x34d399, 0xf1f5f9, 0xf97316];
    const pedSpots: Array<{
      x0: number;
      z0: number;
      x1: number;
      z1: number;
      y: number;
      speed: number;
      seed: number;
      colorHex: number;
    }> = [];

    let syncedRevision = -1;
    let syncedTerrainRevision = -1;
    let syncedCanalKey = '';
    let syncedDay = -1;
    let syncedCityRef: CityState | null = null;
    let syncedInfoView: InfoViewMode | null = null;
    let syncedRoutesRef: CityState['activeCarRoutes'] | null = null;
    let syncedTrainRoutesRef: CityState['activeTrainRoutes'] | null = null;
    let syncedWaterbusRoutesRef: CityState['waterbusRoutes'] | null = null;
    let syncedSubwayRoutesRef: CityState['subwayRoutes'] | null = null;
    let syncedShowConduits = false;
    let syncedShowSubway = false;
    let syncedUndergroundTerrain = false;
    let syncedWarningKey = '';
    let hasAirport = false;
    let hasHeliport = false;
    let heliOriginWorld = { wx: 0, wz: 0 };
    let currentElevDeckY: Float32Array = new Float32Array(GRID_SIZE * GRID_SIZE);

    const shouldShowConduits = (mode: InfoViewMode, tool: ToolId) =>
      screenRef.current === 'playing' &&
      (mode === 'utility' || mode === 'underground' || tool === 'water_pipe' || tool === 'power_cable');

    const shouldShowSubway = (mode: InfoViewMode, tool: ToolId, layer: LayerMode) =>
      screenRef.current === 'playing' &&
      (mode === 'underground' || layer === 'underground' || tool.startsWith('subway_'));

    const syncCityMeshes = (forceViewUpdate = false) => {
      const state = cityRef.current;
      const mode = infoViewRef.current;
      const tool = toolRef.current;
      const layer = layerModeRef.current;
      const showConduits = shouldShowConduits(mode, tool);
      const showSubway = shouldShowSubway(mode, tool, layer);
      const citySwitched = state !== syncedCityRef;
      const revChanged = state.revision !== syncedRevision || citySwitched;
      const terrainChanged = state.terrainRevision !== syncedTerrainRevision || citySwitched;
      const dayChanged = state.day !== syncedDay;
      const viewChanged =
        mode !== syncedInfoView ||
        showConduits !== syncedShowConduits ||
        showSubway !== syncedShowSubway ||
        forceViewUpdate;

      if (showSubway !== syncedUndergroundTerrain) {
        syncedUndergroundTerrain = showSubway;
        terrainMat.transparent = showSubway;
        terrainMat.opacity = showSubway ? 0.34 : 1.0;
        terrainMat.depthWrite = !showSubway;
        terrainMat.needsUpdate = true;
        waterMat.opacity = showSubway ? 0.44 : 0.89;
      }

      if (revChanged || terrainChanged) {
        let canalKey = '';
        for (let z = 0; z < GRID_SIZE; z++) {
          for (let x = 0; x < GRID_SIZE; x++) {
            if (state.grid[z][x].hasCanal) canalKey += `${x},${z};`;
          }
        }
        if (terrainChanged || canalKey !== syncedCanalKey) {
          syncedCanalKey = canalKey;
          updateTerrainHeightmap(state);
          syncedTerrainRevision = state.terrainRevision;
        }
      }

      if (revChanged || dayChanged || terrainChanged || viewChanged) {
        updateSectorVisuals(state, tool);
      }

      const structureChanged = revChanged || terrainChanged;
      const weddingActive = (state.weddingActiveDays ?? 0) > 0;

      if (structureChanged) {
        currentElevDeckY = computeElevatedDeckHeightMap(state.grid);

        smokeSources.length = 0;
        animatedRotors.length = 0;
        animatedWheels.length = 0;
        animatedCarousels.length = 0;
        animatedBeacons.length = 0;
        animatedJets.length = 0;
        animatedLighthouses.length = 0;
        hasAirport = false;
        hasHeliport = false;

        for (let z = 0; z < GRID_SIZE; z++) {
          for (let x = 0; x < GRID_SIZE; x++) {
            const tile = state.grid[z][x];
            if (tile.structure === 'airport' && !tile.ruined) hasAirport = true;
            if (tile.structure === 'heliport' && !tile.ruined) {
              if (!hasHeliport) {
                heliOriginWorld = gridToWorldCenter(x, z);
              }
              hasHeliport = true;
            }

            const pipeMask = tile.hasWaterPipe ? computeConduitMask(state.grid, x, z, 'hasWaterPipe') : 0;
            const cableMask = tile.hasPowerCable ? computeConduitMask(state.grid, x, z, 'hasPowerCable') : 0;
            const canalMask = tile.hasCanal ? computeCanalMask(state.grid, x, z) : 0;
            const subwayMask =
              tile.hasSubwayTunnel || tile.structure === 'subway_station' || tile.structure === 'interchange_station'
                ? computeSubwayMask(state.grid, x, z)
                : 0;
            const queueCount =
              tile.structure === 'waterbus_stop' ? state.waterbusStopsQueue?.[`${x},${z}`] ?? 0 : 0;
            const elevDeckStr = tile.elevatedRoad ? currentElevDeckY[z * GRID_SIZE + x].toFixed(2) : '';
            const elevFp = tile.elevatedRoad
              ? `${tile.elevatedRoad.elevation}:${tile.elevatedRoad.mask}:${tile.elevatedRoad.neighborHeights.join(',')}:${elevDeckStr}`
              : '';
            const mergeFp = tile.merged ? `${tile.merged.role}${tile.merged.spanX}x${tile.merged.spanZ}` : '';
            const tRevTag = tile.structure === 'road' || tile.elevatedRoad || tile.hasRail ? state.terrainRevision : 0;
            const fp = `${tile.structure}:${tile.zone ?? ''}:${tile.level}:${tile.variant}:${tile.roadMask}:${tile.hasRail ? tile.railMask : -1}:${mergeFp}:${tile.ruined ? 1 : 0}:${elevFp}:${tile.hasWaterPipe ? pipeMask + (tile.connectedToWaterGrid ? 16 : 0) : -1}:${tile.hasPowerCable ? cableMask + (tile.connectedToPowerGrid ? 16 : 0) : -1}:${tile.hasCanal ? canalMask : -1}:${tile.hasSubwayTunnel ? subwayMask : -1}:${tile.isBridgeLightUp ? 1 : 0}:${weddingActive && tile.structure === 'wedding_venue' ? 1 : 0}:${queueCount}:${tile.terrainHeight}:${tRevTag}`;

            const tileBaseY = isWaterTile(tile) ? 0 : tile.terrainHeight;

            if (fp !== tileFingerprints[z][x]) {
              const old = tileMeshes[z][x];
              if (old) {
                factory.disposeGroupGeometries(old);
                cityRoot.remove(old);
              }
              tileFingerprints[z][x] = fp;

              if (
                tile.structure !== 'none' ||
                tile.zone !== null ||
                tile.elevatedRoad !== null ||
                tile.hasRail ||
                tile.hasWaterPipe ||
                tile.hasPowerCable ||
                tile.hasCanal ||
                tile.hasSubwayTunnel
              ) {
                const grp = factory.createTileMeshGroup(
                  tile,
                  pipeMask,
                  cableMask,
                  state.grid,
                  currentElevDeckY,
                  { canalMask, subwayMask, weddingActive, queueCount },
                );
                const { wx, wz } = gridToWorldCenter(x, z);
                grp.position.set(wx, tileBaseY, wz);
                cityRoot.add(grp);
                tileMeshes[z][x] = grp;
              } else {
                tileMeshes[z][x] = null;
              }
            }

            const grp = tileMeshes[z][x];
            if (grp) {
              factory.applyVisualMode(grp, tile, mode, showConduits, showSubway);

              const emitters = grp.userData.smokeEmitters as THREE.Vector3[] | undefined;
              if (emitters && emitters.length > 0 && !tile.ruined) {
                const { wx, wz } = gridToWorldCenter(x, z);
                for (const em of emitters) {
                  smokeSources.push(new THREE.Vector3(wx + em.x, tileBaseY + em.y, wz + em.z));
                }
              }
              if (grp.userData.rotor && !tile.ruined) {
                animatedRotors.push(grp.userData.rotor as THREE.Group);
              }
              if (grp.userData.ferrisWheel && !tile.ruined) {
                animatedWheels.push(grp.userData.ferrisWheel as THREE.Group);
              }
              if (grp.userData.carousel && !tile.ruined) {
                animatedCarousels.push(grp.userData.carousel as THREE.Group);
              }
              if (grp.userData.beacon && !tile.ruined) {
                animatedBeacons.push(grp.userData.beacon as THREE.Mesh);
              }
              if (grp.userData.fountainJet && !tile.ruined) {
                animatedJets.push(grp.userData.fountainJet as THREE.Mesh);
              }
              if (grp.userData.lighthouseBeam && !tile.ruined) {
                animatedLighthouses.push(grp.userData.lighthouseBeam as THREE.Group);
              }
            }
          }
        }
        syncedRevision = state.revision;

        // Collect bustling sidewalk pedestrian segments next to buildings & parks
        pedSpots.length = 0;
        for (let z = 0; z < GRID_SIZE && pedSpots.length < MAX_PEDESTRIANS; z++) {
          for (let x = 0; x < GRID_SIZE && pedSpots.length < MAX_PEDESTRIANS; x++) {
            const tile = state.grid[z][x];
            if (tile.structure !== 'road' || tile.elevatedRoad || tile.ruined) continue;
            let hasNeighborActivity = false;
            for (const d of DIRS_4) {
              const nx = x + d.x;
              const nz = z + d.z;
              if (inBounds(nx, nz)) {
                const nt = state.grid[nz][nx];
                if (nt.structure !== 'none' && nt.structure !== 'road' && !nt.ruined) {
                  hasNeighborActivity = true;
                  break;
                }
              }
            }
            if (!hasNeighborActivity) continue;
            const { wx, wz } = gridToWorldCenter(x, z);
            const horiz = (tile.roadMask & 2) !== 0 || (tile.roadMask & 8) !== 0;
            const sideSign = (x + z) % 2 === 0 ? 1 : -1;
            const offset = 1.66 * sideSign;
            const x0 = horiz ? wx - 1.6 : wx + offset;
            const z0 = horiz ? wz + offset : wz - 1.6;
            const x1 = horiz ? wx + 1.6 : wx + offset;
            const z1 = horiz ? wz + offset : wz + 1.6;
            const y = isWaterTile(tile) ? 0.14 : getGroundRoadSurfaceY(state.grid, (x0 + x1) * 0.5, (z0 + z1) * 0.5) + 0.04;
            pedSpots.push({
              x0,
              z0,
              x1,
              z1,
              y,
              speed: 0.22 + ((x * 7 + z * 11) % 5) * 0.035,
              seed: (x * 0.37 + z * 0.53) % 2,
              colorHex: PED_COLORS[(x + z * 3) % PED_COLORS.length],
            });
          }
        }
      } else if (viewChanged || (dayChanged && (mode !== 'normal' || showConduits || showSubway))) {
        for (let z = 0; z < GRID_SIZE; z++) {
          for (let x = 0; x < GRID_SIZE; x++) {
            const grp = tileMeshes[z][x];
            if (grp) factory.applyVisualMode(grp, state.grid[z][x], mode, showConduits, showSubway);
          }
        }
      }

      // Diff utility, garbage, & dissatisfaction warning badges only when structure or day changes
      if (structureChanged || dayChanged || viewChanged) {
        let nextWarnKey = screenRef.current === 'title' ? 'title' : '';
        const pendingWarns: Array<{
          x: number;
          z: number;
          tileBaseY: number;
          level: number;
          isMega: boolean;
          noP: boolean;
          noW: boolean;
          noWaste: boolean;
          highDissat: boolean;
        }> = [];
        if (screenRef.current !== 'title') {
          for (let z = 0; z < GRID_SIZE; z++) {
            for (let x = 0; x < GRID_SIZE; x++) {
              const tile = state.grid[z][x];
              if (tile.structure === 'none' || tile.structure === 'road') continue;
              if (tile.merged?.role === 'part') continue;
              const isZone =
                tile.structure === 'residential' ||
                tile.structure === 'commercial' ||
                tile.structure === 'industrial';
              const spec = isZone
                ? TOOL_SPECS[`zone_${tile.structure}` as ToolId]
                : TOOL_SPECS[tile.structure as ToolId];
              const reqPower = Boolean(spec && spec.powerUse > 0);
              const reqWater = Boolean(spec && spec.waterUse > 0);
              const noP = reqPower && !tile.hasPower;
              const noW = reqWater && !tile.hasWater;
              const noWaste = isZone && !tile.hasWasteService;
              const highDissat = isZone && !tile.ruined && tile.happiness < 35;
              if (noP || noW || noWaste || highDissat) {
                const tileBaseY = isWaterTile(tile) ? 0 : tile.terrainHeight;
                const isMega = Boolean(tile.merged && tile.merged.spanX === 2 && tile.merged.spanZ === 2);
                nextWarnKey += `${x},${z}:${noP ? 1 : 0}${noW ? 1 : 0}${noWaste ? 1 : 0}${highDissat ? 1 : 0}${isMega ? 'M' : ''};`;
                pendingWarns.push({ x, z, tileBaseY, level: tile.level, isMega, noP, noW, noWaste, highDissat });
              }
            }
          }
        }
        if (nextWarnKey !== syncedWarningKey) {
          syncedWarningKey = nextWarnKey;
          for (const w of warningMeshes) {
            cityRoot.remove(w);
          }
          warningMeshes.length = 0;
          for (const pw of pendingWarns) {
            const warn = factory.createWarningSprites(pw.noP, pw.noW, pw.noWaste, pw.highDissat);
            const { wx, wz } = gridToWorldCenter(pw.x, pw.z);
            const yHeight = pw.tileBaseY + (pw.isMega ? 15.2 : pw.level === 3 ? 9.6 : pw.level === 2 ? 5.2 : 3.2);
            warn.position.set(wx, yHeight, wz);
            warn.userData.baseY = yHeight;
            cityRoot.add(warn);
            warningMeshes.push(warn);
          }
        }
      }
      syncedDay = state.day;

      // Land value overlay in traffic view
      if (viewChanged || (mode === 'traffic' && (structureChanged || dayChanged))) {
        landValueInst.visible = mode === 'traffic';
        if (mode === 'traffic') {
          for (let z = 0; z < GRID_SIZE; z++) {
            for (let x = 0; x < GRID_SIZE; x++) {
              const tile = state.grid[z][x];
              const idx = z * GRID_SIZE + x;
              const { wx, wz } = gridToWorldCenter(x, z);
              const ly = Math.max(WATER_LEVEL + 0.05, tile.terrainHeight) + 0.03;
              _vec3.set(wx, ly, wz);
              _quat.identity();
              _scaleVec.set(1, 1, 1);
              _mat4.compose(_vec3, _quat, _scaleVec);
              landValueInst.setMatrixAt(idx, _mat4);

              if (tile.pollution > 25) {
                _color.setHex(0xb45309);
              } else if (tile.landValue >= 65) {
                _color.setHex(0x10b981);
              } else if (tile.landValue >= 45) {
                _color.setHex(0x84cc16);
              } else {
                _color.setHex(0xfacc15);
              }
              landValueInst.setColorAt(idx, _color);
            }
          }
          landValueInst.instanceMatrix.needsUpdate = true;
          if (landValueInst.instanceColor) landValueInst.instanceColor.needsUpdate = true;
        }
      }
      syncedInfoView = mode;
      syncedShowConduits = showConduits;
      syncedShowSubway = showSubway;

      // Multi-species forest canopy + ground AO discs + riverbank/hillside boulders (only when structure or terrain changes)
      if (structureChanged) {
        let pineIdx = 0;
        let oakIdx = 0;
        let aoIdx = 0;
        let rockIdx = 0;
        for (let i = 0; i < tileTreeSeeds.length; i++) {
          const seed = tileTreeSeeds[i];
          const tile = state.grid[seed.z][seed.x];
          const isExtraSlot = seed.k === 2;
          const allowTree =
            tile.structure === 'none' &&
            tile.zone === null &&
            tile.elevatedRoad === null &&
            !isWaterTile(tile) &&
            tile.treeDensity > 0 &&
            (seed.k < 2 ? seed.sc > 0 : tile.treeDensity >= 2);

          if (allowTree) {
            const { wx, wz } = gridToWorldCenter(seed.x, seed.z);
            const tx = wx + seed.dx;
            const tz = wz + seed.dz;
            const ty = sampleSmoothTerrainHeight(state.grid, tx, tz);
            const sb = tile.treeDensity >= 2 && isExtraSlot ? seed.sc * 1.15 : seed.sc;

            _quat.identity();
            _vec3.set(tx, ty + 0.025, tz);
            _scaleVec.set(sb, 1, sb);
            _mat4.compose(_vec3, _quat, _scaleVec);
            treeAoInst.setMatrixAt(aoIdx++, _mat4);

            _quat.setFromEuler(_euler.set(0, seed.yaw, 0));
            _scaleVec.set(sb, sb, sb);

            if (seed.isOak) {
              _vec3.set(tx, ty + 0.45 * sb, tz);
              _mat4.compose(_vec3, _quat, _scaleVec);
              oakTrunks.setMatrixAt(oakIdx, _mat4);

              _vec3.set(tx, ty + 1.55 * sb, tz);
              _scaleVec.set(sb * 1.05, sb * 0.88, sb * 1.05);
              _mat4.compose(_vec3, _quat, _scaleVec);
              oakCanopies.setMatrixAt(oakIdx, _mat4);
              _color.setHex(seed.colorHex);
              oakCanopies.setColorAt(oakIdx, _color);
              oakIdx++;
            } else {
              _vec3.set(tx, ty + 0.45 * sb, tz);
              _mat4.compose(_vec3, _quat, _scaleVec);
              treeTrunks.setMatrixAt(pineIdx, _mat4);

              _vec3.set(tx, ty + 1.25 * sb, tz);
              _mat4.compose(_vec3, _quat, _scaleVec);
              treeLower.setMatrixAt(pineIdx, _mat4);

              _vec3.set(tx, ty + 1.9 * sb, tz);
              _mat4.compose(_vec3, _quat, _scaleVec);
              treeMid.setMatrixAt(pineIdx, _mat4);

              _vec3.set(tx, ty + 2.48 * sb, tz);
              _mat4.compose(_vec3, _quat, _scaleVec);
              treeTop.setMatrixAt(pineIdx, _mat4);

              _color.setHex(seed.colorHex);
              treeLower.setColorAt(pineIdx, _color);
              _color.offsetHSL(0.005, 0.02, 0.03);
              treeMid.setColorAt(pineIdx, _color);
              _color.offsetHSL(0.005, 0.02, 0.03);
              treeTop.setColorAt(pineIdx, _color);
              pineIdx++;
            }
          }

          if (
            seed.k === 0 &&
            rockIdx < MAX_ROCKS &&
            tile.structure === 'none' &&
            tile.zone === null &&
            tile.elevatedRoad === null &&
            (tile.terrainHeight >= 1.65 || (tile.terrainHeight >= WATER_LEVEL - 0.1 && tile.terrainHeight <= WATER_LEVEL + 0.35)) &&
            (seed.x * 37 + seed.z * 59) % 5 === 0
          ) {
            const { wx, wz } = gridToWorldCenter(seed.x, seed.z);
            const rx = wx - seed.dx * 1.1;
            const rz = wz - seed.dz * 1.1;
            const ry = sampleSmoothTerrainHeight(state.grid, rx, rz);
            const rScale = 0.65 + ((seed.x + seed.z) % 4) * 0.25;
            _vec3.set(rx, ry + 0.14 * rScale, rz);
            _quat.setFromEuler(_euler.set(seed.x * 0.4, seed.z * 0.7, 0.2));
            _scaleVec.set(rScale * 1.25, rScale * 0.72, rScale);
            _mat4.compose(_vec3, _quat, _scaleVec);
            rockInst.setMatrixAt(rockIdx++, _mat4);
          }
        }
        treeTrunks.count = pineIdx;
        treeLower.count = pineIdx;
        treeMid.count = pineIdx;
        treeTop.count = pineIdx;
        oakTrunks.count = oakIdx;
        oakCanopies.count = oakIdx;
        treeAoInst.count = aoIdx;
        rockInst.count = rockIdx;
        treeTrunks.instanceMatrix.needsUpdate = true;
        treeLower.instanceMatrix.needsUpdate = true;
        treeMid.instanceMatrix.needsUpdate = true;
        treeTop.instanceMatrix.needsUpdate = true;
        oakTrunks.instanceMatrix.needsUpdate = true;
        oakCanopies.instanceMatrix.needsUpdate = true;
        treeAoInst.instanceMatrix.needsUpdate = true;
        if (treeLower.instanceColor) treeLower.instanceColor.needsUpdate = true;
        if (treeMid.instanceColor) treeMid.instanceColor.needsUpdate = true;
        if (treeTop.instanceColor) treeTop.instanceColor.needsUpdate = true;
        if (oakCanopies.instanceColor) oakCanopies.instanceColor.needsUpdate = true;
        rockInst.instanceMatrix.needsUpdate = true;
      }

      // Roadside parcel grids on unlocked ground land
      if (structureChanged || viewChanged) {
        const showParcels =
          screenRef.current === 'playing' &&
          mode === 'normal' &&
          ((toolRef.current === 'road' && roadElevRef.current === 0) ||
            toolRef.current.startsWith('zone_') ||
            toolRef.current === 'dezone');
        parcelInst.visible = showParcels;
        if (showParcels) {
          for (let z = 0; z < GRID_SIZE; z++) {
            for (let x = 0; x < GRID_SIZE; x++) {
              const idx = z * GRID_SIZE + x;
              const tile = state.grid[z][x];
              let nearRoad = false;
              if (tile.structure === 'none' && !isWaterTile(tile) && isTileUnlocked(state, x, z)) {
                for (let dz = -1; dz <= 1 && !nearRoad; dz++) {
                  for (let dx = -1; dx <= 1; dx++) {
                    if (dx === 0 && dz === 0) continue;
                    const nx = x + dx;
                    const nz = z + dz;
                    if (nx >= 0 && nx < GRID_SIZE && nz >= 0 && nz < GRID_SIZE && state.grid[nz][nx].structure === 'road') {
                      nearRoad = true;
                      break;
                    }
                  }
                }
              }
              if (nearRoad) {
                const { wx, wz } = gridToWorldCenter(x, z);
                _vec3.set(wx, tile.terrainHeight + 0.04, wz);
                _quat.identity();
                _scaleVec.set(1, 1, 1);
                _mat4.compose(_vec3, _quat, _scaleVec);
              } else {
                _vec3.set(0, -100, 0);
                _scaleVec.set(0.001, 0.001, 0.001);
                _quat.identity();
                _mat4.compose(_vec3, _quat, _scaleVec);
              }
              parcelInst.setMatrixAt(idx, _mat4);
            }
          }
          parcelInst.instanceMatrix.needsUpdate = true;
        }
      }

      // Sync cars + preserve active cars so they finish their round trip back home without disappearing
      if (state.activeCarRoutes !== syncedRoutesRef || citySwitched) {
        syncedRoutesRef = state.activeCarRoutes;
        const isPathValidOnGrid = (route: CarRoute) =>
          route.path.length >= 2 &&
          route.path.every((step) => {
            const gt = state.grid[step.z]?.[step.x];
            if (!gt) return false;
            return step.elevation && step.elevation > 0 ? Boolean(gt.elevatedRoad) : gt.structure === 'road';
          });

        if (citySwitched) {
          for (const ag of carAgents) carsRoot.remove(ag.mesh);
          carAgents = [];
        }

        const nextPrimaryMap = new Map<string, CarRoute>();
        state.activeCarRoutes.forEach((r, idx) => {
          const rk = r.routeKey ?? `r-${idx}`;
          if (!nextPrimaryMap.has(rk)) nextPrimaryMap.set(rk, r);
        });

        const keptAgents: CarAgent[] = [];
        const matchedKeys = new Set<string>();

        for (const ag of carAgents) {
          if (ag.isExtra || !isPathValidOnGrid(ag.route)) {
            carsRoot.remove(ag.mesh);
            continue;
          }
          const updated = nextPrimaryMap.get(ag.routeKey);
          if (updated) {
            ag.pendingRoute = updated;
          }
          matchedKeys.add(ag.routeKey);
          keptAgents.push(ag);
        }

        state.activeCarRoutes.forEach((route, idx) => {
          if (route.path.length < 2) return;
          const rk = route.routeKey ?? `r-${idx}`;
          const maxSeg = Math.max(1, route.path.length - 1);
          let congestedSteps = 0;
          let firstCongestedStep = -1;
          for (let s = 0; s < route.path.length; s++) {
            const p = route.path[s];
            const t = state.grid[p.z][p.x];
            const load = p.elevation && t.elevatedRoad ? t.elevatedRoad.trafficLoad : t.trafficLoad;
            if (load >= 60) {
              if (firstCongestedStep === -1) firstCongestedStep = s;
              congestedSteps++;
            }
          }

          if (!matchedKeys.has(rk)) {
            const primaryMesh = factory.createCarMesh(route.colorIndex);
            carsRoot.add(primaryMesh);
            keptAgents.push({
              route,
              pendingRoute: null,
              routeKey: rk,
              progress: firstCongestedStep >= 0 ? firstCongestedStep % maxSeg : (idx * 0.63) % maxSeg,
              dwellTimer: 0,
              dwellDoneTurnaround: false,
              isExtra: false,
              mesh: primaryMesh,
              laneSign: 1,
            });
            matchedKeys.add(rk);
          }

          const extraCars = congestedSteps >= 2 ? 3 : congestedSteps === 1 ? 1 : 0;
          for (let c = 0; c < extraCars && keptAgents.length < 56; c++) {
            const m = factory.createCarMesh((route.colorIndex + c + 1) % 6);
            carsRoot.add(m);
            const anchor = ((firstCongestedStep >= 0 ? firstCongestedStep : 1) - 0.27 * (c + 1) + maxSeg) % maxSeg;
            keptAgents.push({
              route,
              pendingRoute: null,
              routeKey: `${rk}#ex${c}`,
              progress: anchor,
              dwellTimer: 0,
              dwellDoneTurnaround: false,
              isExtra: true,
              mesh: m,
              laneSign: 1,
            });
          }
        });
        carAgents = keptAgents;
      }

      // Sync commuter trains onto connected rail corridors
      const nextTrainRoutes = state.activeTrainRoutes ?? [];
      if (nextTrainRoutes !== syncedTrainRoutesRef || citySwitched) {
        syncedTrainRoutesRef = nextTrainRoutes;
        for (const ta of trainAgents) trainsRoot.remove(ta.mesh);
        const newTrains: TrainAgent[] = [];

        nextTrainRoutes.forEach((route, idx) => {
          const tMesh = factory.createTrainMesh(route.carCount, route.colorIndex);
          trainsRoot.add(tMesh);
          const cars = (tMesh.userData.cars as THREE.Group[]) ?? [];
          newTrains.push({
            routeIdx: idx,
            progress: (idx * 1.4) % Math.max(1, route.path.length - 1),
            mesh: tMesh,
            cars,
            speed: route.speed,
          });
        });
        trainAgents = newTrains;
      }

      // Sync waterbuses onto connected river & canal routes
      const nextWbRoutes = state.waterbusRoutes ?? [];
      if (nextWbRoutes !== syncedWaterbusRoutesRef || citySwitched) {
        syncedWaterbusRoutesRef = nextWbRoutes;
        for (const wb of waterbusAgents) waterbusesRoot.remove(wb.mesh);
        const newWb: WaterbusAgent[] = [];
        nextWbRoutes.forEach((route, idx) => {
          const wbMesh = factory.createWaterbusMesh();
          waterbusesRoot.add(wbMesh);
          newWb.push({
            routeIdx: idx,
            progress: (idx * 1.2) % Math.max(1, route.path.length - 1),
            direction: 1,
            mesh: wbMesh,
            speed: route.speed || WATERBUS_SPD,
          });
        });
        waterbusAgents = newWb;
      }

      // Sync subway lines onto connected underground corridors
      const nextSubwayRoutes = state.subwayRoutes ?? [];
      if (nextSubwayRoutes !== syncedSubwayRoutesRef || citySwitched) {
        syncedSubwayRoutesRef = nextSubwayRoutes;
        for (const sa of subwayAgents) subwaysRoot.remove(sa.mesh);
        const newSubways: SubwayAgent[] = [];
        nextSubwayRoutes.forEach((route, idx) => {
          const colorHexNum = new THREE.Color(route.colorHex || '#0ea5e9').getHex();
          const sMesh = factory.createTrainMesh(route.carCount, idx, colorHexNum);
          subwaysRoot.add(sMesh);
          const cars = (sMesh.userData.cars as THREE.Group[]) ?? [];
          newSubways.push({
            routeIdx: idx,
            progress: (idx * 1.7) % Math.max(1, route.path.length - 1),
            mesh: sMesh,
            cars,
            speed: route.speed,
          });
        });
        subwayAgents = newSubways;
      }

      syncedCityRef = state;
    };

    // 10. Pointer / Drag / Raycast Interaction
    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2();
    let isDraggingBuild = false;
    let dragStartCoord: GridCoord | null = null;
    let currentHoverCoord: GridCoord | null = null;
    let pointerDownClient = { x: 0, y: 0 };
    let lastParcelTool: ToolId | null = null;
    let lastEmbedState = embedUtilities;

    let lastHoverKey = '';
    const commitHoverInfo = (next: HoverPreviewInfo | null) => {
      const nextKey = next
        ? `${Math.round(next.screenX / 3)},${Math.round(next.screenY / 3)},${next.label},${next.costText},${next.telemetryText ?? ''},${next.angleText ?? ''},${next.affordable ? 1 : 0}`
        : '';
      if (nextKey === lastHoverKey) return;
      lastHoverKey = nextKey;
      setHoverInfo(next);
    };

    const _topPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -5.5);
    const _botPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 2.0);
    const _rayPt = new THREE.Vector3();
    const _hitTop = new THREE.Vector3();
    const _hitBot = new THREE.Vector3();

    const getHoverGridCoord = (clientX: number, clientY: number, rect: DOMRect): GridCoord | null => {
      mouseNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      mouseNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(mouseNdc, camera);

      const ray = raycaster.ray;
      if (Math.abs(ray.direction.y) >= 1e-4 && ray.intersectPlane(_topPlane, _hitTop) && ray.intersectPlane(_botPlane, _hitBot)) {
        const grid = cityRef.current.grid;
        let tPrev = 0;
        for (let s = 1; s <= 14; s++) {
          const t = s / 14;
          _rayPt.lerpVectors(_hitTop, _hitBot, t);
          if (_rayPt.y <= sampleSmoothTerrainHeight(grid, _rayPt.x, _rayPt.z)) {
            let lo = tPrev;
            let hi = t;
            for (let b = 0; b < 4; b++) {
              const mid = (lo + hi) * 0.5;
              _rayPt.lerpVectors(_hitTop, _hitBot, mid);
              if (_rayPt.y <= sampleSmoothTerrainHeight(grid, _rayPt.x, _rayPt.z)) hi = mid;
              else lo = mid;
            }
            _rayPt.lerpVectors(_hitTop, _hitBot, (lo + hi) * 0.5);
            const gHit = worldToGrid(_rayPt.x, _rayPt.z);
            if (gHit) return gHit;
            break;
          }
          tPrev = t;
        }
      }
      if (ray.intersectPlane(_groundPlane, _rayPt)) {
        return worldToGrid(_rayPt.x, _rayPt.z);
      }
      return null;
    };

    const updateGhostPreview = (clientX: number, clientY: number) => {
      if (screenRef.current !== 'playing') {
        for (const g of ghostPool) g.visible = false;
        for (const dMesh of ghostDashPool) dMesh.visible = false;
        snapStartRing.visible = false;
        snapEndRing.visible = false;
        commitHoverInfo(null);
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      const coord = getHoverGridCoord(clientX, clientY, rect);
      currentHoverCoord = coord;

      if (!coord) {
        hoveredSector = null;
        updateSectorVisuals(cityRef.current, toolRef.current);
        for (const g of ghostPool) g.visible = false;
        for (const dMesh of ghostDashPool) dMesh.visible = false;
        snapStartRing.visible = false;
        snapEndRing.visible = false;
        commitHoverInfo(null);
        return;
      }

      const tool = toolRef.current;
      const roadElev = roadElevRef.current;
      const embedUtil = embedUtilRef.current;
      if (tool !== lastParcelTool || embedUtil !== lastEmbedState) {
        lastParcelTool = tool;
        lastEmbedState = embedUtil;
        syncCityMeshes(true);
      }

      // Sector expansion highlight mode
      if (tool === 'expand_area') {
        for (const g of ghostPool) g.visible = false;
        for (const dMesh of ghostDashPool) dMesh.visible = false;
        snapStartRing.visible = false;
        snapEndRing.visible = false;
        const sec = getSectorForTile(coord.x, coord.z);
        hoveredSector = sec;
        updateSectorVisuals(cityRef.current, tool);

        const unlocked = cityRef.current.unlockedSectors[sec.sz][sec.sx];
        const purchasable = isSectorPurchasable(cityRef.current, sec.sx, sec.sz);
        const cost = getSectorPurchaseCost(sec.sx, sec.sz);
        commitHoverInfo({
          screenX: clientX - rect.left + 18,
          screenY: clientY - rect.top - 16,
          label: `エリア (${sec.sx + 1}, ${sec.sz + 1})`,
          costText: unlocked ? '開放済み' : purchasable ? `$${cost.toLocaleString()}` : '未隣接',
          telemetryText: unlocked
            ? 'すでに建設可能です'
            : purchasable
              ? 'クリックで12×12エリアを開放'
              : '開放済みエリアに隣接していません',
          affordable: purchasable && cost <= cityRef.current.funds,
        });
        return;
      }
      hoveredSector = null;

      if (tool === 'inspect' || tool === 'merge') {
        for (const g of ghostPool) g.visible = false;
        for (const dMesh of ghostDashPool) dMesh.visible = false;
        snapStartRing.visible = false;
        snapEndRing.visible = false;
        const t = cityRef.current.grid[coord.z][coord.x];
        if (tool === 'merge') {
          const first = mergeFirstTileRef.current;
          const valid = first
            ? canMergeBuildings(cityRef.current, first.x, first.z, coord.x, coord.z)
            : null;
          ghostPool[0].visible = true;
          const { wx, wz } = gridToWorldCenter(coord.x, coord.z);
          const smoothY = isWaterTile(t) ? 0 : sampleSmoothTerrainHeight(cityRef.current.grid, wx, wz);
          ghostPool[0].position.set(wx, smoothY + 0.16, wz);
          ghostPool[0].scale.set(1, 0.24, 1);
          ghostPoolMat.color.setHex(
            first ? (valid?.ok ? 0x10b981 : 0xef4444) : t.structure !== 'none' ? 0xf59e0b : 0x64748b,
          );
          commitHoverInfo({
            screenX: clientX - rect.left + 18,
            screenY: clientY - rect.top - 16,
            label: first
              ? valid?.ok
                ? '2つ目: 合体OK！クリックで2×1合体'
                : '2つ目: 合体不可'
              : '1つ目の建物を選択',
            costText: first ? (valid?.ok ? '無料合体' : '不可') : '合体モード',
            telemetryText: first
              ? valid?.ok
                ? '横に隣接する同種施設を2×1複合化'
                : valid?.reason
              : '住宅・商業・工業・病院などをクリック',
            affordable: first ? Boolean(valid?.ok) : true,
          });
          return;
        }
        if (
          t.structure !== 'none' ||
          t.zone !== null ||
          t.elevatedRoad !== null ||
          t.hasRail ||
          t.hasWaterPipe ||
          t.hasPowerCable ||
          t.hasCanal ||
          t.hasSubwayTunnel
        ) {
          ghostPool[0].visible = true;
          const { wx, wz } = gridToWorldCenter(coord.x, coord.z);
          const smoothY = isWaterTile(t) ? 0 : sampleSmoothTerrainHeight(cityRef.current.grid, wx, wz);
          const gy = t.elevatedRoad ? currentElevDeckY[coord.z * GRID_SIZE + coord.x] + 0.08 : smoothY + 0.12;
          ghostPool[0].position.set(wx, gy, wz);
          ghostPool[0].scale.set(1, 0.16, 1);
          ghostPoolMat.color.setHex(0xfacc15);
        }
        commitHoverInfo(null);
        return;
      }

      const isLineTool =
        tool === 'road' ||
        tool === 'rail_track' ||
        tool === 'water_pipe' ||
        tool === 'power_cable' ||
        tool === 'canal_dig' ||
        tool === 'subway_tunnel';
      const activeLineStart = isLineTool
        ? isDraggingBuild && dragStartCoord
          ? dragStartCoord
          : lineAnchorRef.current
        : null;

      let coords: GridCoord[] = [coord];
      if (activeLineStart) {
        coords = computeLinePath(activeLineStart, coord);
      } else if (isDraggingBuild && dragStartCoord) {
        if (
          tool === 'zone_residential' ||
          tool === 'zone_commercial' ||
          tool === 'zone_industrial' ||
          tool === 'dezone' ||
          tool === 'bulldoze' ||
          tool === 'terrain_raise' ||
          tool === 'terrain_lower' ||
          tool === 'terrain_level' ||
          tool === 'plant_tree' ||
          tool === 'flower_garden' ||
          tool === 'promenade' ||
          tool === 'bridge_lightup'
        ) {
          coords = computeRectCoords(dragStartCoord, coord);
        }
      }

      const isDelete = tool === 'bulldoze' || tool === 'dezone';
      const isRoad = tool === 'road';
      const isRail = tool === 'rail_track';
      const isPipe = tool === 'water_pipe';
      const isCable = tool === 'power_cable';
      const isCanal = tool === 'canal_dig';
      const isSubway = tool === 'subway_tunnel';
      const isTerrain = tool.startsWith('terrain_') || tool === 'plant_tree' || tool === 'flower_garden';
      const unlockedTarget = isTileUnlocked(cityRef.current, coord.x, coord.z);

      const ghostColor = !unlockedTarget
        ? 0x64748b
        : tool === 'zone_residential'
          ? 0x22c55e
          : tool === 'zone_commercial' || isPipe || isCanal
            ? 0x38bdf8
            : tool === 'zone_industrial' || isCable
              ? 0xfacc15
              : isSubway
                ? 0x8b5cf6
                : tool === 'terrain_raise' || tool === 'plant_tree'
                  ? 0x34d399
                  : tool === 'terrain_lower'
                    ? 0x0284c7
                    : tool === 'terrain_level' || tool === 'bridge_lightup'
                      ? 0xfbbf24
                      : isDelete
                        ? 0xef4444
                        : 0x0ea5e9;
      ghostPoolMat.color.setHex(ghostColor);

      const ghostHeight =
        isRoad || isRail || isPipe || isCable || isCanal || isSubway || isTerrain || tool.startsWith('zone_') || isDelete || tool === 'promenade' || tool === 'bridge_lightup'
          ? 0.16
          : 2.2;
      for (let i = 0; i < MAX_GHOSTS; i++) {
        if (i < coords.length) {
          const gc = coords[i];
          const t = cityRef.current.grid[gc.z][gc.x];
          const { wx, wz } = gridToWorldCenter(gc.x, gc.z);
          const smoothY = sampleSmoothTerrainHeight(cityRef.current.grid, wx, wz);
          const baseY = isWaterTile(t) ? (isPipe || isCable ? t.terrainHeight + 0.15 : isRail ? 0.25 : 0) : smoothY;
          const ghostYBase = isRoad
            ? roadElev === 2
              ? Math.max(2.48, baseY + 2.05)
              : roadElev === 1
                ? Math.max(1.32, baseY + 1.15)
                : baseY + 0.08
            : baseY + 0.05;
          ghostPool[i].visible = true;
          ghostPool[i].position.set(wx, ghostYBase + ghostHeight / 2, wz);
          ghostPool[i].scale.set(1, ghostHeight, 1);

          if (isRoad || isRail || isPipe || isCable || isCanal || isSubway) {
            const next = coords[i + 1] ?? coords[i - 1];
            const horizontal = !next || next.z === gc.z;
            ghostDashPool[i].visible = true;
            ghostDashPool[i].position.set(wx, ghostYBase + ghostHeight + 0.03, wz);
            ghostDashPool[i].rotation.y = horizontal ? 0 : Math.PI / 2;
          } else {
            ghostDashPool[i].visible = false;
          }
        } else {
          ghostPool[i].visible = false;
          ghostDashPool[i].visible = false;
        }
      }

      if ((isRoad || isRail || isPipe || isCable || isCanal || isSubway) && coords.length > 0) {
        const c0 = coords[0];
        const cN = coords[coords.length - 1];
        const t0 = cityRef.current.grid[c0.z][c0.x];
        const tN = cityRef.current.grid[cN.z][cN.x];
        const w0 = gridToWorldCenter(c0.x, c0.z);
        const wN = gridToWorldCenter(cN.x, cN.z);
        const b0 = isWaterTile(t0) ? 0 : sampleSmoothTerrainHeight(cityRef.current.grid, w0.wx, w0.wz);
        const bN = isWaterTile(tN) ? 0 : sampleSmoothTerrainHeight(cityRef.current.grid, wN.wx, wN.wz);
        const y0 = isRoad ? (roadElev === 2 ? Math.max(2.48, b0 + 2.05) : roadElev === 1 ? Math.max(1.32, b0 + 1.15) : b0 + 0.08) : b0 + 0.05;
        const yN = isRoad ? (roadElev === 2 ? Math.max(2.48, bN + 2.05) : roadElev === 1 ? Math.max(1.32, bN + 1.15) : bN + 0.08) : bN + 0.05;
        snapStartRing.visible = true;
        snapStartRing.position.set(w0.wx, y0 + 0.2, w0.wz);
        snapEndRing.visible = coords.length > 1;
        snapEndRing.position.set(wN.wx, yN + 0.2, wN.wz);
      } else {
        snapStartRing.visible = false;
        snapEndRing.visible = false;
      }

      const preview = previewToolCost(cityRef.current, tool, coords, roadElev, embedUtil);
      const net = preview.totalCost - preview.refund;
      const affordable = net <= cityRef.current.funds;
      const spec = TOOL_SPECS[tool];

      let costText = `$${net.toLocaleString()}`;
      if (!unlockedTarget) {
        costText = '未開放';
      } else if (tool === 'bulldoze') {
        costText = net <= 0 ? `+$${Math.abs(net).toLocaleString()} 返金` : `-$${net.toLocaleString()}`;
      } else if (tool === 'dezone') {
        costText = '無料';
      }

      let telemetryText: string | undefined;
      let angleText: string | undefined;
      if (!unlockedTarget) {
        telemetryText = '「拡張」タブでエリア購入が必要';
      } else if (isRoad) {
        const elevLabel = roadElev === 2 ? '+10m 高架橋' : roadElev === 1 ? '+5m スロープ' : '0m 地上';
        const utilSuffix = embedUtil ? ' · 上下水/電線内蔵' : '';
        if (coords.length > 1) {
          telemetryText = `${coords.length * 16} m · ${elevLabel}${utilSuffix}`;
          const hasTurn = activeLineStart && activeLineStart.x !== coord.x && activeLineStart.z !== coord.z;
          angleText = hasTurn ? '∠ 90°' : '∠ 180°';
        } else {
          telemetryText = `${elevLabel}${utilSuffix}`;
        }
      } else if (isRail) {
        const hoverTile = cityRef.current.grid[coord.z][coord.x];
        const railNote =
          hoverTile.structure === 'road'
            ? '踏切として道路と交差可'
            : isWaterTile(hoverTile)
              ? '河川上に鉄道鉄橋を架設'
              : '鉄道駅同士を線路で接続';
        telemetryText = coords.length > 1 ? `${coords.length * 16} m · ${railNote}` : railNote;
      } else if (isPipe || isCable) {
        telemetryText = coords.length > 1 ? `${coords.length * 16} m · 道路下・地中・川底敷設可` : '道路の上からもドラッグ敷設可';
      } else if (isCanal) {
        const canDig = canDigCanalAt(cityRef.current.grid, coord.x, coord.z);
        telemetryText = canDig
          ? '海・川・既存運河に接続OK（道路交差は橋になります）'
          : '海・川・既存運河に隣接するマスから掘り始めてください';
      } else if (isSubway) {
        telemetryText = '地下トンネル（川・道路・建物の下も敷設可能）';
      } else if (tool === 'lighthouse') {
        telemetryText = isOceanAdjacentLand(cityRef.current.grid, coord.x, coord.z)
          ? '海辺隣接 OK（夜間の幸福度+6%）'
          : '外海・海岸沿いの陸地に隣接させてください';
      } else if (tool === 'promenade' || tool === 'cruise_pier' || tool === 'fishing_harbor') {
        telemetryText = isWaterAdjacentLand(cityRef.current.grid, coord.x, coord.z)
          ? '水辺隣接 OK'
          : '川・海・運河に隣接する陸地を選んでください';
      } else if (tool === 'wedding_venue') {
        telemetryText = hasCruisePierBuilt(cityRef.current)
          ? 'クルーズ桟橋建設済み・配置可'
          : '先に「クルーズ桟橋」の建設が必要です';
      } else if (tool === 'bridge_lightup') {
        const hoverTile = cityRef.current.grid[coord.z][coord.x];
        telemetryText =
          hoverTile.elevatedRoad !== null || (hoverTile.structure === 'road' && hoverTile.hasCanal)
            ? 'この橋・高架を夜間ライトアップ化'
            : '高架道路または運河橋を選択してください';
      } else if (isTerrain) {
        const hVal = cityRef.current.grid[coord.z][coord.x].terrainHeight;
        telemetryText = `現在標高 ${hVal.toFixed(1)} m`;
      } else if (
        tool === 'wind_turbine' ||
        tool === 'coal_plant' ||
        tool === 'geothermal_plant' ||
        tool === 'water_tower'
      ) {
        const g = cityRef.current.grid;
        const hasRoadNeighbor = DIRS_4.some((d) => {
          const nx = coord.x + d.x;
          const nz = coord.z + d.z;
          return inBounds(nx, nz) && g[nz][nx].structure === 'road';
        });
        telemetryText = hasRoadNeighbor ? '道路接続 OK' : '道路や配管に隣接して配置';
      }

      const roadDisplayLabel =
        isRoad && roadElev === 2
          ? '高架橋 (+10m)'
          : isRoad && roadElev === 1
            ? '立体スロープ (+5m)'
            : spec.name;

      commitHoverInfo({
        screenX: clientX - rect.left + 18,
        screenY: clientY - rect.top - 16,
        label: coords.length > 1 ? `${roadDisplayLabel} ×${coords.length}` : roadDisplayLabel,
        costText,
        telemetryText,
        angleText,
        affordable: unlockedTarget && affordable,
      });
    };

    let pendingPointer: { x: number; y: number } | null = null;
    const activeTouchPointers = new Set<number>();
    let isDraggingPov = false;
    let povLastClient = { x: 0, y: 0 };
    let povLookYaw = 0;
    let povLookPitch = 0;

    const onPointerDown = (e: PointerEvent) => {
      if (screenRef.current !== 'playing' || !interactiveRef.current) return;
      if (cameraViewModeRef.current !== 'orbit') {
        isDraggingPov = true;
        povLastClient = { x: e.clientX, y: e.clientY };
        controls.enabled = false;
        return;
      }
      if (e.pointerType === 'touch') {
        activeTouchPointers.add(e.pointerId);
        // Never allow camera rotation on touchscreens; allow 1-finger pan in inspect or explicit pan mode, and 2-finger dolly-pan always
        controls.enableRotate = false;
        const touchPan = toolRef.current === 'inspect' || mobileTouchModeRef.current === 'pan';
        controls.touches.ONE = touchPan ? THREE.TOUCH.PAN : (null as unknown as THREE.TOUCH);
        controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
        if (activeTouchPointers.size >= 2) {
          isDraggingBuild = false;
          dragStartCoord = null;
          onPointerLeave();
          return;
        }
        if (mobileTouchModeRef.current === 'pan' && toolRef.current !== 'inspect') {
          isDraggingBuild = false;
          dragStartCoord = null;
          pointerDownClient = { x: e.clientX, y: e.clientY };
          onPointerLeave();
          return;
        }
      } else {
        controls.enableRotate = true;
      }

      if (e.button === 0 && e.shiftKey) {
        controls.mouseButtons.LEFT = THREE.MOUSE.PAN;
        return;
      }
      controls.mouseButtons.LEFT = null as unknown as THREE.MOUSE;

      if (e.button === 0) {
        pendingPointer = null;
        pointerDownClient = { x: e.clientX, y: e.clientY };
        updateGhostPreview(e.clientX, e.clientY);
        if (currentHoverCoord && toolRef.current !== 'inspect' && toolRef.current !== 'merge') {
          isDraggingBuild = true;
          dragStartCoord = currentHoverCoord;
          updateGhostPreview(e.clientX, e.clientY);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (screenRef.current !== 'playing') return;
      if (isDraggingPov && cameraViewModeRef.current !== 'orbit') {
        const dx = e.clientX - povLastClient.x;
        const dy = e.clientY - povLastClient.y;
        povLastClient = { x: e.clientX, y: e.clientY };
        povLookYaw = Math.max(-1.6, Math.min(1.6, povLookYaw - dx * 0.005));
        povLookPitch = Math.max(-0.5, Math.min(0.6, povLookPitch - dy * 0.004));
        return;
      }
      if (e.pointerType === 'touch' && activeTouchPointers.size >= 2) return;
      if (e.pointerType === 'touch' && mobileTouchModeRef.current === 'pan' && toolRef.current !== 'inspect') {
        return;
      }
      pendingPointer = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isDraggingPov) {
        isDraggingPov = false;
        return;
      }
      if (e.pointerType === 'touch') {
        activeTouchPointers.delete(e.pointerId);
        if (activeTouchPointers.size > 0) {
          isDraggingBuild = false;
          dragStartCoord = null;
          return;
        }
      }
      controls.mouseButtons.LEFT = null as unknown as THREE.MOUSE;
      if (e.target !== domEl && !isDraggingBuild) {
        isDraggingBuild = false;
        dragStartCoord = null;
        onPointerLeave();
        return;
      }
      if (e.button === 2 && lineAnchorRef.current) {
        const distRight = Math.hypot(e.clientX - pointerDownClient.x, e.clientY - pointerDownClient.y);
        if (distRight < 8) {
          setLineAnchorState(null);
        }
      }

      if (screenRef.current !== 'playing' || e.button !== 0 || e.shiftKey) {
        isDraggingBuild = false;
        dragStartCoord = null;
        return;
      }

      const distMoved = Math.hypot(e.clientX - pointerDownClient.x, e.clientY - pointerDownClient.y);
      const tool = toolRef.current;

      if (tool === 'merge' && distMoved < 10 && currentHoverCoord) {
        onApplyRef.current('merge', [currentHoverCoord]);
        isDraggingBuild = false;
        dragStartCoord = null;
        return;
      }

      const isSingleClickPlaceTool =
        tool !== 'road' &&
        tool !== 'rail_track' &&
        tool !== 'water_pipe' &&
        tool !== 'power_cable' &&
        tool !== 'canal_dig' &&
        tool !== 'subway_tunnel' &&
        tool !== 'promenade' &&
        tool !== 'bridge_lightup' &&
        tool !== 'bulldoze' &&
        tool !== 'dezone' &&
        tool !== 'expand_area' &&
        !tool.startsWith('terrain_') &&
        tool !== 'plant_tree' &&
        tool !== 'flower_garden' &&
        !tool.startsWith('zone_');

      if ((tool === 'inspect' && distMoved < 10) || (distMoved < 6 && currentHoverCoord && isSingleClickPlaceTool)) {
        if (currentHoverCoord) {
          const tile = cityRef.current.grid[currentHoverCoord.z][currentHoverCoord.x];
          if (tool === 'inspect' || tile.structure !== 'none' || tile.elevatedRoad !== null || tile.hasRail) {
            if (
              tile.structure !== 'none' ||
              tile.zone !== null ||
              tile.elevatedRoad !== null ||
              tile.hasRail ||
              tile.hasWaterPipe ||
              tile.hasPowerCable ||
              tile.hasCanal ||
              tile.hasSubwayTunnel
            ) {
              onSelectRef.current(currentHoverCoord);
              isDraggingBuild = false;
              dragStartCoord = null;
              return;
            }
          }
        }
      }

      const isLineTool =
        tool === 'road' ||
        tool === 'rail_track' ||
        tool === 'water_pipe' ||
        tool === 'power_cable' ||
        tool === 'canal_dig' ||
        tool === 'subway_tunnel';

      if (isDraggingBuild && dragStartCoord && currentHoverCoord) {
        if (isLineTool) {
          const draggedAcrossTiles =
            distMoved >= 8 ||
            dragStartCoord.x !== currentHoverCoord.x ||
            dragStartCoord.z !== currentHoverCoord.z;

          if (draggedAcrossTiles) {
            onApplyRef.current(tool, computeLinePath(dragStartCoord, currentHoverCoord));
            setLineAnchorState(null);
          } else if (!lineAnchorRef.current) {
            // 1st click/tap sets start anchor so user can click a second location (or click same tile again for 1 tile)
            setLineAnchorState(currentHoverCoord);
          } else if (
            lineAnchorRef.current.x === currentHoverCoord.x &&
            lineAnchorRef.current.z === currentHoverCoord.z
          ) {
            // Clicking the anchored tile a second time builds a single tile
            onApplyRef.current(tool, [currentHoverCoord]);
            setLineAnchorState(null);
          } else {
            // 2nd click/tap on destination connects start -> end cleanly
            onApplyRef.current(tool, computeLinePath(lineAnchorRef.current, currentHoverCoord));
            setLineAnchorState(null);
          }
        } else {
          let coords: GridCoord[] = [currentHoverCoord];
          if (
            tool === 'zone_residential' ||
            tool === 'zone_commercial' ||
            tool === 'zone_industrial' ||
            tool === 'dezone' ||
            tool === 'bulldoze' ||
            tool === 'terrain_raise' ||
            tool === 'terrain_lower' ||
            tool === 'terrain_level' ||
            tool === 'plant_tree' ||
            tool === 'flower_garden' ||
            tool === 'promenade' ||
            tool === 'bridge_lightup'
          ) {
            coords = computeRectCoords(dragStartCoord, currentHoverCoord);
          }
          onApplyRef.current(tool, coords);
        }
      } else if (tool === 'inspect' && distMoved < 10 && currentHoverCoord) {
        const tile = cityRef.current.grid[currentHoverCoord.z][currentHoverCoord.x];
        onSelectRef.current(
          tile.structure !== 'none' ||
            tile.zone !== null ||
            tile.elevatedRoad !== null ||
            tile.hasRail ||
            tile.hasWaterPipe ||
            tile.hasPowerCable ||
            tile.hasCanal ||
            tile.hasSubwayTunnel
            ? currentHoverCoord
            : null,
        );
      }

      isDraggingBuild = false;
      dragStartCoord = null;
      if (e.target === domEl) {
        updateGhostPreview(e.clientX, e.clientY);
      } else {
        onPointerLeave();
      }
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        activeTouchPointers.delete(e.pointerId);
      }
      onPointerLeave();
    };

    const onPointerLeave = () => {
      pendingPointer = null;
      isDraggingBuild = false;
      dragStartCoord = null;
      hoveredSector = null;
      for (const g of ghostPool) g.visible = false;
      for (const dMesh of ghostDashPool) dMesh.visible = false;
      snapStartRing.visible = false;
      snapEndRing.visible = false;
      commitHoverInfo(null);
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onWindowPointerMove = (e: PointerEvent) => {
      if (e.target !== domEl && !isDraggingBuild) {
        onPointerLeave();
      }
    };

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };

    const domEl = renderer.domElement;
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointermove', onWindowPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    domEl.addEventListener('pointercancel', onPointerCancel);
    domEl.addEventListener('pointerleave', onPointerLeave);
    domEl.addEventListener('contextmenu', onContextMenu);
    domEl.addEventListener('webglcontextlost', onContextLost);
    domEl.addEventListener('webglcontextrestored', onContextRestored);

    let lastW = width;
    let lastH = height;
    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      if (w <= 0 || h <= 0 || (w === lastW && h === lastH)) return;
      lastW = w;
      lastH = h;
      const asp = w / h;
      camera.aspect = asp;
      camera.fov = asp < 0.8 ? 50 : 44;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (isSoftwareGl && !disposed) {
        renderer.render(scene, camera);
      }
    });
    resizeObserver.observe(container);

    syncCityMeshes(true);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let titleAngle = 0.5;
    let smokeAccum = 0;
    let wakeAccum = 0;
    let prevScreenState: GameScreenState = screenRef.current;
    let savedOrbitPose: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
    let prevCameraMode: CameraViewMode = cameraViewModeRef.current;

    onViewportReadyRef.current?.({
      captureNightPhoto: () => {
        if (disposed) return null;
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png');
      },
    });

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = !contextLost && typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync) gl.flush();
      let pollCount = 0;
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const st = sync && !contextLost ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : null;
        if (st === gl.UNSIGNALED && pollCount < 45) {
          pollCount++;
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 160);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    let syncedTimeWeatherKey = '';
    const applyAtmosphereLighting = (mode: TimeOfDayMode, weather: string) => {
      const twKey = `${mode}:${weather}`;
      if (twKey === syncedTimeWeatherKey) return;
      syncedTimeWeatherKey = twKey;
      const isRain = weather === 'heavy_rain';
      const isDrought = weather === 'drought';
      const fog = scene.fog as THREE.FogExp2;
      if (mode === 'sunset') {
        skyHorizonColor.setHex(isRain ? 0x6b7280 : 0xf3b384);
        fog.color.setHex(isRain ? 0x6b7280 : 0xe8a97e);
        fog.density = isRain ? 0.0036 : 0.0024;
        skyMat.uniforms.uTopColor.value.setHex(isRain ? 0x1e293b : 0x28366b);
        skyMat.uniforms.uMidColor.value.setHex(isRain ? 0x475569 : 0xd97757);
        skyMat.uniforms.uHorizonColor.value.setHex(isRain ? 0x64748b : 0xf6bd88);
        skyMat.uniforms.uSunColor.value.setHex(0xffd089);
        sunDir.set(92, 26, 44).normalize();
        sunLight.position.set(92, 26, 44);
        sunLight.color.setHex(0xffb470);
        sunLight.intensity = isRain ? 1.1 : 1.85;
        hemiLight.color.setHex(0xfdba74);
        hemiLight.groundColor.setHex(0x2b2538);
        hemiLight.intensity = 0.65;
        rimLight.color.setHex(0x818cf8);
        rimLight.intensity = 0.45;
        waterMat.color.setHex(0x0d5c86);
        renderer.toneMappingExposure = 1.04;
      } else if (mode === 'night') {
        skyHorizonColor.setHex(0x0f1b33);
        fog.color.setHex(0x0d182e);
        fog.density = isRain ? 0.0034 : 0.0026;
        skyMat.uniforms.uTopColor.value.setHex(0x040814);
        skyMat.uniforms.uMidColor.value.setHex(0x0c1934);
        skyMat.uniforms.uHorizonColor.value.setHex(0x17284a);
        skyMat.uniforms.uSunColor.value.setHex(0xcbd5e1);
        sunDir.set(-64, 52, -48).normalize();
        sunLight.position.set(-64, 52, -48);
        sunLight.color.setHex(0x7aa2e3);
        sunLight.intensity = 0.72;
        hemiLight.color.setHex(0x3b5998);
        hemiLight.groundColor.setHex(0x090e17);
        hemiLight.intensity = 0.56;
        rimLight.color.setHex(0x38bdf8);
        rimLight.intensity = 0.38;
        waterMat.color.setHex(0x072c48);
        renderer.toneMappingExposure = 1.18;
      } else {
        skyHorizonColor.setHex(isRain ? 0x94a3b8 : isDrought ? 0xf3e4c2 : 0xd7e7f4);
        fog.color.setHex(isRain ? 0x94a3b8 : isDrought ? 0xedd6ae : 0xd7e7f4);
        fog.density = isRain ? 0.0038 : 0.0021;
        skyMat.uniforms.uTopColor.value.setHex(isRain ? 0x334155 : isDrought ? 0x6082a6 : 0x3a76be);
        skyMat.uniforms.uMidColor.value.setHex(isRain ? 0x64748b : isDrought ? 0xd9c29c : 0x8bc2ea);
        skyMat.uniforms.uHorizonColor.value.setHex(isRain ? 0x94a3b8 : isDrought ? 0xf3e4c2 : 0xd7e7f4);
        skyMat.uniforms.uSunColor.value.setHex(isDrought ? 0xffe49c : 0xfff4d6);
        sunDir.set(72, 64, 52).normalize();
        sunLight.position.set(72, 66, 52);
        sunLight.color.setHex(isRain ? 0xcbd5e1 : isDrought ? 0xffe4b0 : 0xfff0d4);
        sunLight.intensity = isRain ? 1.2 : isDrought ? 2.25 : 2.05;
        hemiLight.color.setHex(isRain ? 0x94a3b8 : 0xa5d8ff);
        hemiLight.groundColor.setHex(isDrought ? 0x6b5c34 : 0x3b4f2b);
        hemiLight.intensity = isRain ? 0.68 : 0.78;
        rimLight.color.setHex(0x93c5fd);
        rimLight.intensity = 0.52;
        waterMat.color.setHex(isRain ? 0x0b4f78 : 0x0b6fa4);
        renderer.toneMappingExposure = isDrought ? 1.12 : 1.08;
      }
      skyMat.uniforms.uSunDir.value.copy(sunDir);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const curWeather = cityRef.current.weather?.current ?? 'clear';
      applyAtmosphereLighting(timeOfDayRef.current, curWeather);

      if (pendingPointer) {
        const pp = pendingPointer;
        pendingPointer = null;
        updateGhostPreview(pp.x, pp.y);
      }

      syncCityMeshes();

      const sel = selectedTileRef.current;
      if (sel && screenRef.current === 'playing' && toolRef.current !== 'merge') {
        const selTile = cityRef.current.grid[sel.z][sel.x];
        const originX = selTile.merged ? selTile.merged.originX : sel.x;
        const originZ = selTile.merged ? selTile.merged.originZ : sel.z;
        const originTile = cityRef.current.grid[originZ]?.[originX] ?? selTile;
        const spanX = originTile.merged ? originTile.merged.spanX : 1;
        const spanZ = originTile.merged ? originTile.merged.spanZ : 1;
        const { wx, wz } = gridToWorldCenter(originX, originZ);
        const centerWx = wx + ((spanX - 1) * TILE_SIZE) / 2;
        const centerWz = wz + ((spanZ - 1) * TILE_SIZE) / 2;
        const baseY = originTile.elevatedRoad
          ? currentElevDeckY[originZ * GRID_SIZE + originX]
          : isWaterTile(originTile)
            ? 0
            : sampleSmoothTerrainHeight(cityRef.current.grid, centerWx, centerWz);
        const isMega = spanX === 2 && spanZ === 2;
        const boxH =
          originTile.structure === 'none' || originTile.structure === 'road' || originTile.elevatedRoad
            ? 0.25
            : isMega
              ? 13.5
              : originTile.level === 3
                ? 8.4
                : originTile.level === 2
                  ? 4.4
                  : 2.6;
        selectGroup.visible = true;
        selectGroup.position.set(centerWx, baseY, centerWz);
        selectOutline.scale.set(spanX, boxH, spanZ);
        selectOutline.position.y = boxH / 2 + 0.04;
      } else {
        selectGroup.visible = false;
      }

      // 2-step Horizontal Merge visual guidance
      const mf = mergeFirstTileRef.current;
      if (toolRef.current === 'merge' && mf && screenRef.current === 'playing') {
        const ft = cityRef.current.grid[mf.z]?.[mf.x];
        if (ft && ft.structure !== 'none') {
          mergeHighlightGroup.visible = true;
          const fw = gridToWorldCenter(mf.x, mf.z);
          const fy = isWaterTile(ft) ? 0.1 : sampleSmoothTerrainHeight(cityRef.current.grid, fw.wx, fw.wz) + 0.12;
          mergeFirstPad.position.set(fw.wx, fy, fw.wz);
          mergeFirstEdge.position.set(fw.wx, fy + 2.2, fw.wz);
          mergeFirstEdge.scale.set(1, 4.4, 1);

          const leftOk = mf.x > 0 && canMergeBuildings(cityRef.current, mf.x, mf.z, mf.x - 1, mf.z).ok;
          const rightOk = mf.x < GRID_SIZE - 1 && canMergeBuildings(cityRef.current, mf.x, mf.z, mf.x + 1, mf.z).ok;
          mergeLeftPad.visible = leftOk;
          mergeLeftEdge.visible = leftOk;
          if (leftOk) {
            const lw = gridToWorldCenter(mf.x - 1, mf.z);
            const ly = sampleSmoothTerrainHeight(cityRef.current.grid, lw.wx, lw.wz) + 0.12;
            mergeLeftPad.position.set(lw.wx, ly, lw.wz);
            mergeLeftEdge.position.set(lw.wx, ly + 2.2, lw.wz);
            mergeLeftEdge.scale.set(1, 4.4, 1);
          }
          mergeRightPad.visible = rightOk;
          mergeRightEdge.visible = rightOk;
          if (rightOk) {
            const rw = gridToWorldCenter(mf.x + 1, mf.z);
            const ry = sampleSmoothTerrainHeight(cityRef.current.grid, rw.wx, rw.wz) + 0.12;
            mergeRightPad.position.set(rw.wx, ry, rw.wz);
            mergeRightEdge.position.set(rw.wx, ry + 2.2, rw.wz);
            mergeRightEdge.scale.set(1, 4.4, 1);
          }
        } else {
          mergeHighlightGroup.visible = false;
        }
      } else {
        mergeHighlightGroup.visible = false;
      }

      const tSec = now * 0.001;
      for (const r of animatedRotors) {
        r.rotation.z -= dt * 2.6;
      }
      for (const w of animatedWheels) {
        w.rotation.z += dt * 0.55;
      }
      for (const c of animatedCarousels) {
        c.rotation.y += dt * 1.15;
      }
      for (const b of animatedBeacons) {
        b.rotation.y += dt * 7.5;
      }
      for (const j of animatedJets) {
        j.scale.y = 0.75 + Math.sin(tSec * 6.5) * 0.25;
      }
      for (const lh of animatedLighthouses) {
        lh.visible = timeOfDayRef.current === 'night' || timeOfDayRef.current === 'sunset';
        lh.rotation.y += dt * 1.45;
      }
      for (let i = 0; i < warningMeshes.length; i++) {
        const w = warningMeshes[i];
        w.position.y = (w.userData.baseY as number) + Math.sin(tSec * 3.5 + i) * 0.25;
      }

      // Animate airplane & helicopter
      if (hasAirport) {
        airplaneMesh.visible = true;
        const apAngle = tSec * 0.26;
        const nextApAngle = apAngle + 0.04;
        const ax = Math.cos(apAngle) * 44;
        const az = Math.sin(apAngle) * 44;
        const ay = 26 + Math.sin(tSec * 0.8) * 1.4;
        const nax = Math.cos(nextApAngle) * 44;
        const naz = Math.sin(nextApAngle) * 44;
        airplaneMesh.position.set(ax, ay, az);
        airplaneMesh.rotation.order = 'YXZ';
        airplaneMesh.rotation.y = Math.atan2(nax - ax, naz - az);
        airplaneMesh.rotation.z = 0.24;
      } else {
        airplaneMesh.visible = false;
      }

      if (hasHeliport) {
        helicopterMesh.visible = true;
        const isNightHeli = (cityRef.current.nightHeliActiveDays ?? 0) > 0 || (cityRef.current.fireworksHeliActiveDays ?? 0) > 0;
        const hAngle = tSec * (isNightHeli ? 0.34 : 0.24);
        const nextHAngle = hAngle + 0.05;
        const rad = isNightHeli ? 26 : 18;
        const cx = isNightHeli ? 0 : heliOriginWorld.wx;
        const cz = isNightHeli ? 0 : heliOriginWorld.wz;
        const hx = cx + Math.cos(hAngle) * rad;
        const hz = cz + Math.sin(hAngle) * rad;
        const hy = (isNightHeli ? 15.5 : 11.5) + Math.sin(tSec * 1.3) * 0.8;
        const nhx = cx + Math.cos(nextHAngle) * rad;
        const nhz = cz + Math.sin(nextHAngle) * rad;
        helicopterMesh.position.set(hx, hy, hz);
        helicopterMesh.rotation.order = 'YXZ';
        helicopterMesh.rotation.y = Math.atan2(nhx - hx, nhz - hz);
        helicopterMesh.rotation.x = 0.1;
        const hRotor = helicopterMesh.userData.rotor as THREE.Group | undefined;
        if (hRotor) hRotor.rotation.y += dt * 20;
      } else {
        helicopterMesh.visible = false;
      }

      // Animate live Tracked Citizen / Sister-City Exchange Student walker
      const activeTracker =
        cameraViewModeRef.current === 'follow_student'
          ? cityRef.current.trackedStudent ?? cityRef.current.trackedCitizen
          : cityRef.current.trackedCitizen ?? cityRef.current.trackedStudent;
      if (
        activeTracker &&
        (cameraViewModeRef.current === 'follow_citizen' || cameraViewModeRef.current === 'follow_student')
      ) {
        trackedWalkerGroup.visible = true;
        const hw = gridToWorldCenter(activeTracker.homeX, activeTracker.homeZ);
        const dw = gridToWorldCenter(activeTracker.destX, activeTracker.destZ);
        const distTiles = Math.max(2, Math.abs(activeTracker.destX - activeTracker.homeX) + Math.abs(activeTracker.destZ - activeTracker.homeZ));
        const cycle = (tSec * (WALK_SPEED / distTiles)) % 2;
        const u = cycle <= 1 ? cycle : 2 - cycle;
        const wx = hw.wx + (dw.wx - hw.wx) * u;
        const wz = hw.wz + (dw.wz - hw.wz) * u;
        const wy = Math.max(WATER_LEVEL + 0.08, sampleSmoothTerrainHeight(cityRef.current.grid, wx, wz));
        trackedWalkerGroup.position.set(wx, wy + Math.abs(Math.sin(tSec * 9)) * 0.06, wz);
        trackedWalkerGroup.rotation.y = Math.atan2(dw.wx - hw.wx, dw.wz - hw.wz) + (cycle > 1 ? Math.PI : 0);
        walkerBodyMat.color.setHex(cameraViewModeRef.current === 'follow_student' ? 0xec4899 : 0x0ea5e9);
      } else {
        trackedWalkerGroup.visible = false;
      }

      // Animate Waterbuses along canal & river routes + wake spray
      const wbRoutes = cityRef.current.waterbusRoutes ?? [];
      wakeAccum += dt;
      for (let i = 0; i < waterbusAgents.length; i++) {
        const wb = waterbusAgents[i];
        const route = wbRoutes[wb.routeIdx];
        if (!route || route.path.length < 2) {
          wb.mesh.visible = false;
          continue;
        }
        wb.mesh.visible = true;
        const maxSeg = route.path.length - 1;
        const step = dt * (wb.speed * 0.45);
        if (route.isLoop) {
          wb.progress = (wb.progress + step) % maxSeg;
        } else {
          wb.progress += step * wb.direction;
          if (wb.progress >= maxSeg) {
            wb.progress = maxSeg - 0.001;
            wb.direction = -1;
          } else if (wb.progress <= 0) {
            wb.progress = 0.001;
            wb.direction = 1;
          }
        }
        const segIdx = Math.min(maxSeg - 1, Math.max(0, Math.floor(wb.progress)));
        const frac = wb.progress - segIdx;
        const a = route.path[segIdx];
        const b = route.path[Math.min(segIdx + 1, route.path.length - 1)];
        const ca = gridToWorldCenter(a.x, a.z);
        const cb = gridToWorldCenter(b.x, b.z);
        const dx = (cb.wx - ca.wx) * (route.isLoop ? 1 : wb.direction);
        const dz = (cb.wz - ca.wz) * (route.isLoop ? 1 : wb.direction);
        const wx = ca.wx + (cb.wx - ca.wx) * frac;
        const wz = ca.wz + (cb.wz - ca.wz) * frac;
        const yaw = Math.atan2(dx, dz);
        wb.mesh.position.set(wx, WATER_LEVEL + 0.05 + Math.sin(tSec * 2.5 + i) * 0.03, wz);
        wb.mesh.rotation.order = 'YXZ';
        wb.mesh.rotation.y = yaw;
        wb.mesh.rotation.z = Math.sin(tSec * 2.2 + i) * 0.04;

        if (wakeAccum >= 0.09) {
          const wp = wakePool[wakeCursor];
          wakeCursor = (wakeCursor + 1) % MAX_WAKE;
          wp.active = true;
          wp.x = wx - Math.sin(yaw) * 1.1;
          wp.y = WATER_LEVEL + 0.05;
          wp.z = wz - Math.cos(yaw) * 1.1;
          wp.vx = (Math.random() - 0.5) * 0.4;
          wp.vz = (Math.random() - 0.5) * 0.4;
          wp.age = 0;
          wp.maxAge = 0.85;
        }
      }
      if (wakeAccum >= 0.09) wakeAccum = 0;
      for (let i = 0; i < MAX_WAKE; i++) {
        const wp = wakePool[i];
        if (!wp.active) {
          _vec3B.set(0, -200, 0);
          _scaleVec.set(0.001, 0.001, 0.001);
          _quat.identity();
          _mat4.compose(_vec3B, _quat, _scaleVec);
          wakeInst.setMatrixAt(i, _mat4);
          continue;
        }
        wp.age += dt;
        if (wp.age >= wp.maxAge) {
          wp.active = false;
          continue;
        }
        wp.x += wp.vx * dt;
        wp.z += wp.vz * dt;
        const sc = 0.55 + (wp.age / wp.maxAge) * 1.1;
        _vec3B.set(wp.x, wp.y, wp.z);
        _scaleVec.set(sc, 0.25, sc);
        _quat.identity();
        _mat4.compose(_vec3B, _quat, _scaleVec);
        wakeInst.setMatrixAt(i, _mat4);
      }
      wakeInst.instanceMatrix.needsUpdate = true;

      // Animate Subway trains in underground corridors
      const subRoutes = cityRef.current.subwayRoutes ?? [];
      subwaysRoot.visible = syncedShowSubway;
      if (syncedShowSubway) {
        for (let i = 0; i < subwayAgents.length; i++) {
          const sa = subwayAgents[i];
          const sRoute = subRoutes[sa.routeIdx];
          if (!sRoute || sRoute.path.length < 2) {
            sa.mesh.visible = false;
            continue;
          }
          sa.mesh.visible = true;
          const maxSeg = sRoute.path.length - 1;
          sa.progress = (sa.progress + dt * sRoute.speed * 0.65) % maxSeg;
          for (let c = 0; c < sa.cars.length; c++) {
            const carMesh = sa.cars[c];
            const carProg = (sa.progress - c * 0.55 + maxSeg) % maxSeg;
            const segIdx = Math.floor(carProg);
            const frac = carProg - segIdx;
            const a = sRoute.path[segIdx];
            const b = sRoute.path[Math.min(segIdx + 1, sRoute.path.length - 1)];
            const ca = gridToWorldCenter(a.x, a.z);
            const cb = gridToWorldCenter(b.x, b.z);
            carMesh.position.set(ca.wx + (cb.wx - ca.wx) * frac, -0.68, ca.wz + (cb.wz - ca.wz) * frac);
            carMesh.rotation.order = 'YXZ';
            carMesh.rotation.y = Math.atan2(cb.wx - ca.wx, cb.wz - ca.wz);
          }
        }
      }

      // Rain weather particle animation
      if (curWeather === 'heavy_rain' && screenRef.current !== 'title') {
        rainInst.visible = true;
        for (let i = 0; i < MAX_RAIN; i++) {
          const rs = rainSeeds[i];
          rs.y -= rs.speed * dt;
          if (rs.y < 0) rs.y += 40;
          _vec3B.set(controls.target.x + rs.x, rs.y, controls.target.z + rs.z);
          _quat.setFromEuler(_euler.set(0, 0, 0.14));
          _scaleVec.set(1, 1, 1);
          _mat4.compose(_vec3B, _quat, _scaleVec);
          rainInst.setMatrixAt(i, _mat4);
        }
        rainInst.instanceMatrix.needsUpdate = true;
      } else {
        rainInst.visible = false;
      }

      // Night Fireworks animation (radial 3D sparkling bursts)
      const showFireworks =
        Boolean(cityRef.current.fireworksTonight || (cityRef.current.fireworksHeliActiveDays ?? 0) > 0) &&
        (timeOfDayRef.current === 'night' || timeOfDayRef.current === 'sunset');
      if (showFireworks) {
        fireworkInst.visible = true;
        for (let b = 0; b < 3; b++) {
          const cycle = (tSec * 0.65 + b * 0.34) % 1;
          const originX = (b - 1) * 20 - 8;
          const originY = 17 + (b % 2) * 5;
          const originZ = -12 + b * 12;
          const radius = cycle * 11.5;
          const fall = cycle * cycle * 3.8;
          const sparkScale = Math.max(0.05, (1 - cycle) * 1.45);
          const colHex = FIREWORK_COLORS[(Math.floor(tSec * 0.65 + b * 0.34) + b * 2) % FIREWORK_COLORS.length];
          _color.setHex(colHex);
          for (let k = 0; k < 60; k++) {
            const idx = b * 60 + k;
            const d = fwBurstDirs[k];
            _vec3B.set(originX + d.dx * radius, originY + d.dy * radius - fall, originZ + d.dz * radius);
            _quat.identity();
            _scaleVec.set(sparkScale, sparkScale, sparkScale);
            _mat4.compose(_vec3B, _quat, _scaleVec);
            fireworkInst.setMatrixAt(idx, _mat4);
            fireworkInst.setColorAt(idx, _color);
          }
        }
        fireworkInst.instanceMatrix.needsUpdate = true;
        if (fireworkInst.instanceColor) fireworkInst.instanceColor.needsUpdate = true;
      } else {
        fireworkInst.visible = false;
      }

      // Camera View Mode Control
      const camMode = cameraViewModeRef.current;
      if (camMode !== prevCameraMode) {
        if (prevCameraMode === 'orbit' && camMode !== 'orbit') {
          savedOrbitPose = {
            pos: camera.position.clone(),
            target: controls.target.clone(),
          };
          povLookYaw = 0;
          povLookPitch = 0;
        } else if (camMode === 'orbit' && savedOrbitPose) {
          camera.position.copy(savedOrbitPose.pos);
          controls.target.copy(savedOrbitPose.target);
          savedOrbitPose = null;
          povLookYaw = 0;
          povLookPitch = 0;
        }
        prevCameraMode = camMode;
      }

      if (cameraOverrideRef.current) {
        const ov = cameraOverrideRef.current;
        camera.position.set(ov.position[0], ov.position[1], ov.position[2]);
        camera.lookAt(ov.target[0], ov.target[1], ov.target[2]);
        controls.enabled = false;
      } else if (screenRef.current === 'title') {
        titleAngle += dt * 0.14;
        camera.position.set(Math.cos(titleAngle) * 58, 25, Math.sin(titleAngle) * 58);
        camera.lookAt(0, 3.0, -4);
        controls.enabled = false;
      } else if (camMode !== 'orbit') {
        controls.enabled = false;
        if (camMode === 'waterbus_pov') {
          const leadBoat = waterbusAgents[0]?.mesh.visible ? waterbusAgents[0].mesh : riverBoats[0].group;
          const heading = leadBoat.rotation.y + povLookYaw;
          _vec3.set(leadBoat.position.x, leadBoat.position.y + 1.35, leadBoat.position.z);
          camera.position.copy(_vec3);
          _vec3C.set(
            _vec3.x + Math.sin(heading) * 16,
            _vec3.y + 0.6 + povLookPitch * 8,
            _vec3.z + Math.cos(heading) * 16,
          );
          camera.lookAt(_vec3C);
        } else if (camMode === 'fireworks_heli_pov') {
          const base = helicopterMesh.visible ? helicopterMesh.position : _vec3.set(-18, 16, 18);
          camera.position.set(base.x, base.y - 0.6, base.z);
          const yaw = Math.atan2(-base.x, -base.z) + povLookYaw;
          _vec3C.set(
            base.x + Math.sin(yaw) * 28,
            11 + povLookPitch * 14,
            base.z + Math.cos(yaw) * 28,
          );
          camera.lookAt(_vec3C);
        } else {
          // follow_citizen or follow_student
          const targetPos = trackedWalkerGroup.visible
            ? trackedWalkerGroup.position
            : _vec3.set(0, 1, 0);
          const behindAngle = trackedWalkerGroup.rotation.y + Math.PI + povLookYaw;
          camera.position.set(
            targetPos.x + Math.sin(behindAngle) * 5.2,
            targetPos.y + 3.4 + povLookPitch * 2.5,
            targetPos.z + Math.cos(behindAngle) * 5.2,
          );
          camera.lookAt(targetPos.x, targetPos.y + 0.7, targetPos.z);
        }
      } else {
        if (prevScreenState === 'title' || resetCamRef.current) {
          resetCamRef.current = false;
          const narrow = (container.clientWidth || window.innerWidth) < 640;
          camera.position.set(narrow ? 56 : 48, narrow ? 38 : 30, narrow ? 60 : 52);
          controls.target.set(0, 1.5, 0);
        }
        if (pendingCamActionsRef.current.length > 0) {
          const actions = pendingCamActionsRef.current.splice(0, pendingCamActionsRef.current.length);
          for (const act of actions) {
            _vec3.copy(camera.position).sub(controls.target);
            if (act === 'rotateLeft') {
              _vec3.applyAxisAngle(_upAxis, -Math.PI / 4);
            } else if (act === 'rotateRight') {
              _vec3.applyAxisAngle(_upAxis, Math.PI / 4);
            } else if (act === 'zoomIn') {
              const len = Math.max(controls.minDistance, _vec3.length() * 0.78);
              _vec3.setLength(len);
            } else if (act === 'zoomOut') {
              const len = Math.min(controls.maxDistance, _vec3.length() * 1.28);
              _vec3.setLength(len);
            }
            camera.position.copy(controls.target).add(_vec3);
          }
        }
        const touchPan = toolRef.current === 'inspect' || mobileTouchModeRef.current === 'pan';
        controls.touches.ONE = touchPan ? THREE.TOUCH.PAN : (null as unknown as THREE.TOUCH);
        controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
        controls.enabled = true;
        controls.update();

        // Keep start anchor ring visible when 2-click line placement is waiting for destination click/tap
        if (lineAnchorRef.current && !snapStartRing.visible) {
          const ac = lineAnchorRef.current;
          const at = cityRef.current.grid[ac.z]?.[ac.x];
          if (at) {
            const aw = gridToWorldCenter(ac.x, ac.z);
            const ab = isWaterTile(at) ? 0 : sampleSmoothTerrainHeight(cityRef.current.grid, aw.wx, aw.wz);
            const ay =
              toolRef.current === 'road'
                ? roadElevRef.current === 2
                  ? Math.max(2.48, ab + 2.05)
                  : roadElevRef.current === 1
                    ? Math.max(1.32, ab + 1.15)
                    : ab + 0.08
                : ab + 0.05;
            snapStartRing.visible = true;
            snapStartRing.position.set(aw.wx, ay + 0.2, aw.wz);
          }
        }
      }
      prevScreenState = screenRef.current;

      textures.waterBump.offset.x = (textures.waterBump.offset.x + dt * 0.015) % 1;
      textures.waterBump.offset.y = (textures.waterBump.offset.y + dt * 0.01) % 1;

      // Animate round-trip vehicles: drive outbound -> brief errand/parking dwell -> drive back home cleanly without disappearing
      const grid = cityRef.current.grid;
      for (let i = 0; i < carAgents.length; i++) {
        const ag = carAgents[i];
        const route = ag.route;
        if (!route || route.path.length < 2) {
          ag.mesh.visible = false;
          continue;
        }
        ag.mesh.visible = true;
        const maxSeg = route.path.length - 1;
        const turnaround = route.turnaroundIdx ?? Math.floor(maxSeg / 2);
        const curIdx = Math.min(maxSeg - 1, Math.floor(ag.progress));
        const curNode = route.path[curIdx];
        const nextNode = route.path[Math.min(curIdx + 1, route.path.length - 1)];

        const curTile = grid[curNode.z][curNode.x];
        const nextTile = grid[nextNode.z][nextNode.x];
        const curLoad = curNode.elevation && curTile.elevatedRoad ? curTile.elevatedRoad.trafficLoad : curTile.trafficLoad;
        const nextLoad =
          nextNode.elevation && nextTile.elevatedRoad ? nextTile.elevatedRoad.trafficLoad : nextTile.trafficLoad;
        const localLoad = Math.max(curLoad, nextLoad);

        let speedMult = 1.0;
        if (ag.dwellTimer > 0) {
          ag.dwellTimer = Math.max(0, ag.dwellTimer - dt);
          speedMult = 0;
        } else if (localLoad >= 70) {
          speedMult = 0.03 + 0.11 * Math.max(0, Math.sin(tSec * 2.1 + i * 0.9));
        } else if (localLoad >= 35) {
          speedMult = 0.42;
        }

        if (speedMult > 0) {
          for (let j = 0; j < carAgents.length; j++) {
            if (j === i || carAgents[j].routeKey !== ag.routeKey) continue;
            const gap = (carAgents[j].progress - ag.progress + maxSeg) % maxSeg;
            if (gap > 0 && gap < 0.25) {
              speedMult = 0;
              break;
            }
          }
        }

        const prevProg = ag.progress;
        ag.progress += dt * route.speed * speedMult;

        if (!ag.dwellDoneTurnaround && turnaround > 0 && prevProg < turnaround && ag.progress >= turnaround) {
          ag.progress = turnaround;
          ag.dwellTimer = 0.35;
          ag.dwellDoneTurnaround = true;
        }

        if (ag.progress >= maxSeg) {
          ag.progress %= maxSeg;
          ag.dwellDoneTurnaround = false;
          ag.dwellTimer = 0.3;
          if (ag.pendingRoute && ag.pendingRoute.path.length >= 2) {
            ag.route = ag.pendingRoute;
            ag.pendingRoute = null;
          }
        }

        const activeRoute = ag.route;
        const activeMaxSeg = Math.max(1, activeRoute.path.length - 1);
        const clampedProg = Math.min(activeMaxSeg - 0.0001, Math.max(0, ag.progress));
        const segIdx = Math.floor(clampedProg);
        const frac = clampedProg - segIdx;
        const a = activeRoute.path[segIdx];
        const b = activeRoute.path[Math.min(segIdx + 1, activeRoute.path.length - 1)];
        const ca = gridToWorldCenter(a.x, a.z);
        const cb = gridToWorldCenter(b.x, b.z);

        const dx = cb.wx - ca.wx;
        const dz = cb.wz - ca.wz;
        const len = Math.hypot(dx, dz) || 1;
        const laneOffX = (-dz / len) * 0.48 * ag.laneSign;
        const laneOffZ = (dx / len) * 0.48 * ag.laneSign;

        const cx = ca.wx + dx * frac;
        const cz = ca.wz + dz * frac;
        const activeNode = frac < 0.5 ? a : b;
        const isElev = Boolean(activeNode.elevation && activeNode.elevation > 0);
        const yHere = sampleTileRoadSurfaceY(grid, currentElevDeckY, activeNode.x, activeNode.z, isElev, cx, cz);

        const backFrac = Math.max(0, frac - 0.045);
        const aheadFrac = Math.min(1, frac + 0.045);
        const backNode = backFrac < 0.5 ? a : b;
        const aheadNode = aheadFrac < 0.5 ? a : b;
        const yBack = sampleTileRoadSurfaceY(
          grid,
          currentElevDeckY,
          backNode.x,
          backNode.z,
          Boolean(backNode.elevation && backNode.elevation > 0),
          ca.wx + dx * backFrac,
          ca.wz + dz * backFrac,
        );
        const yAhead = sampleTileRoadSurfaceY(
          grid,
          currentElevDeckY,
          aheadNode.x,
          aheadNode.z,
          Boolean(aheadNode.elevation && aheadNode.elevation > 0),
          ca.wx + dx * aheadFrac,
          ca.wz + dz * aheadFrac,
        );
        const stepDist = Math.max(0.08, (aheadFrac - backFrac) * len);

        ag.mesh.position.set(cx + laneOffX, yHere + 0.03, cz + laneOffZ);
        ag.mesh.rotation.order = 'YXZ';
        ag.mesh.rotation.y = Math.atan2(dx, dz);
        ag.mesh.rotation.x = -Math.atan2(yAhead - yBack, stepDist);

        const brakeMeshes = ag.mesh.userData.brakeMeshes as THREE.Mesh[] | undefined;
        if (brakeMeshes) {
          const targetBrakeMat = (
            ag.dwellTimer <= 0 && (speedMult < 0.28 || localLoad >= 70)
              ? ag.mesh.userData.brakeGlowMat
              : ag.mesh.userData.brakeIdleMat
          ) as THREE.Material;
          for (const bm of brakeMeshes) {
            if (bm.material !== targetBrakeMat) bm.material = targetBrakeMat;
          }
        }
      }

      // Animate articulated commuter trains along active rail corridors
      const tRoutes = cityRef.current.activeTrainRoutes ?? [];
      for (let i = 0; i < trainAgents.length; i++) {
        const ta = trainAgents[i];
        const tRoute = tRoutes[ta.routeIdx];
        if (!tRoute || tRoute.path.length < 2) {
          ta.mesh.visible = false;
          continue;
        }
        ta.mesh.visible = true;
        const maxSeg = tRoute.path.length - 1;
        ta.progress = (ta.progress + dt * tRoute.speed) % maxSeg;

        for (let c = 0; c < ta.cars.length; c++) {
          const carMesh = ta.cars[c];
          const carProg = (ta.progress - c * 0.56 + maxSeg) % maxSeg;
          const segIdx = Math.floor(carProg);
          const frac = carProg - segIdx;
          const a = tRoute.path[segIdx];
          const b = tRoute.path[Math.min(segIdx + 1, tRoute.path.length - 1)];
          const ca = gridToWorldCenter(a.x, a.z);
          const cb = gridToWorldCenter(b.x, b.z);
          const dx = cb.wx - ca.wx;
          const dz = cb.wz - ca.wz;
          const cx = ca.wx + dx * frac;
          const cz = ca.wz + dz * frac;
          const tA = grid[a.z][a.x];
          const tB = grid[b.z][b.x];
          const yA = isWaterTile(tA) ? 0.34 : tA.terrainHeight + 0.19;
          const yB = isWaterTile(tB) ? 0.34 : tB.terrainHeight + 0.19;
          const cy = yA + (yB - yA) * frac;

          carMesh.position.set(cx, cy, cz);
          carMesh.rotation.order = 'YXZ';
          carMesh.rotation.y = Math.atan2(dx, dz);
        }
      }

      // Animate riverboats gliding along the winding western river channel
      for (let bIdx = 0; bIdx < riverBoats.length; bIdx++) {
        const rb = riverBoats[bIdx];
        rb.phase = (rb.phase + dt * rb.speed + 1) % 1;
        const ping = rb.phase <= 0.5 ? rb.phase * 2 : (1 - rb.phase) * 2;
        const gz = 2.5 + ping * 31.0;
        const gx = 7.4 + Math.sin(gz * 0.22) * 1.45 + (bIdx === 0 ? -0.35 : 0.35);
        const half = (GRID_SIZE * TILE_SIZE) / 2;
        const wx = gx * TILE_SIZE - half + TILE_SIZE / 2;
        const wz = gz * TILE_SIZE - half + TILE_SIZE / 2;
        const dGxDz = Math.cos(gz * 0.22) * 1.45 * 0.22;
        const travelSign = rb.phase <= 0.5 ? 1 : -1;
        rb.group.position.set(wx, WATER_LEVEL + 0.03 + Math.sin(tSec * 2.4 + bIdx) * 0.025, wz);
        rb.group.rotation.y = Math.atan2(dGxDz * travelSign, travelSign);
        rb.group.rotation.z = Math.sin(tSec * 2.0 + bIdx * 1.7) * 0.03;
      }

      // Animate sidewalk pedestrians along developed streets
      for (let i = 0; i < MAX_PEDESTRIANS; i++) {
        if (i < pedSpots.length) {
          const sp = pedSpots[i];
          const phase = (tSec * sp.speed + sp.seed) % 2;
          const u = phase <= 1 ? phase : 2 - phase;
          const px = sp.x0 + (sp.x1 - sp.x0) * u;
          const pz = sp.z0 + (sp.z1 - sp.z0) * u;
          const bob = Math.abs(Math.sin(tSec * 8 + i)) * 0.04;
          _vec3B.set(px, sp.y + 0.15 + bob, pz);
          _quat.identity();
          _scaleVec.set(1, 1, 1);
          _mat4.compose(_vec3B, _quat, _scaleVec);
          pedBodies.setMatrixAt(i, _mat4);
          _color.setHex(sp.colorHex);
          pedBodies.setColorAt(i, _color);

          _vec3B.set(px, sp.y + 0.36 + bob, pz);
          _mat4.compose(_vec3B, _quat, _scaleVec);
          pedHeads.setMatrixAt(i, _mat4);
        } else {
          _vec3B.set(0, -100, 0);
          _scaleVec.set(0.001, 0.001, 0.001);
          _quat.identity();
          _mat4.compose(_vec3B, _quat, _scaleVec);
          pedBodies.setMatrixAt(i, _mat4);
          pedHeads.setMatrixAt(i, _mat4);
        }
      }
      pedBodies.instanceMatrix.needsUpdate = true;
      if (pedBodies.instanceColor) pedBodies.instanceColor.needsUpdate = true;
      pedHeads.instanceMatrix.needsUpdate = true;

      // Smoke particles
      smokeAccum += dt;
      if (smokeSources.length > 0 && smokeAccum >= 0.14) {
        smokeAccum = 0;
        const src = smokeSources[Math.floor(tSec * 7) % smokeSources.length];
        const p = smokeParticles[smokeCursor];
        smokeCursor = (smokeCursor + 1) % MAX_SMOKE;
        p.active = true;
        p.x = src.x + (Math.random() - 0.5) * 0.2;
        p.y = src.y;
        p.z = src.z + (Math.random() - 0.5) * 0.2;
        p.vx = 0.45 + Math.random() * 0.35;
        p.vy = 1.65 + Math.random() * 0.6;
        p.vz = -0.25 + (Math.random() - 0.5) * 0.3;
        p.age = 0;
        p.maxAge = 2.2 + Math.random() * 0.8;
        p.scale = 0.55;
      }

      for (let i = 0; i < MAX_SMOKE; i++) {
        const p = smokeParticles[i];
        if (!p.active) {
          _vec3B.set(0, -200, 0);
          _scaleVec.set(0.001, 0.001, 0.001);
          _quat.identity();
          _mat4.compose(_vec3B, _quat, _scaleVec);
          smokeInst.setMatrixAt(i, _mat4);
          continue;
        }
        p.age += dt;
        if (p.age >= p.maxAge) {
          p.active = false;
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const life = p.age / p.maxAge;
        const sc = p.scale * (0.8 + life * 2.2) * (1 - life * 0.45);
        _vec3B.set(p.x, p.y, p.z);
        _scaleVec.set(sc, sc, sc);
        _quat.identity();
        _mat4.compose(_vec3B, _quat, _scaleVec);
        smokeInst.setMatrixAt(i, _mat4);
      }
      smokeInst.instanceMatrix.needsUpdate = true;

      // Drifting cumulus clouds across sky dome
      for (let c = 0; c < CLOUD_CLUSTERS; c++) {
        const cs = cloudSeeds[c];
        const cx = ((cs.x + tSec * cs.speed + 180) % 360) - 180;
        for (let p = 0; p < PUFFS_PER_CLOUD; p++) {
          const idx = c * PUFFS_PER_CLOUD + p;
          const ox = (p - 1.5) * cs.scale * 0.55;
          const oz = ((p % 2) - 0.5) * cs.scale * 0.35;
          const oy = p === 1 || p === 2 ? cs.scale * 0.16 : 0;
          const rScale = cs.scale * (p === 1 || p === 2 ? 0.78 : 0.54);
          _vec3B.set(cx + ox, cs.y + oy, cs.z + oz);
          _quat.identity();
          _scaleVec.set(rScale * 1.45, rScale * 0.55, rScale * 0.95);
          _mat4.compose(_vec3B, _quat, _scaleVec);
          cloudInst.setMatrixAt(idx, _mat4);
        }
      }
      cloudInst.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      domEl.removeEventListener('pointercancel', onPointerCancel);
      domEl.removeEventListener('pointerleave', onPointerLeave);
      domEl.removeEventListener('contextmenu', onContextMenu);
      domEl.removeEventListener('webglcontextlost', onContextLost);
      domEl.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      pedBodyGeo.dispose();
      pedHeadGeo.dispose();
      pedBodyMat.dispose();
      pedHeadMat.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      alpineGeo.dispose();
      alpineMat.dispose();
      rockGeo.dispose();
      rockMat.dispose();
      terrainGeo.dispose();
      terrainMat.dispose();
      bedrockGeo.dispose();
      bedrockMat.dispose();
      waterGeo.dispose();
      waterMat.dispose();
      sectorOverlayGeo.dispose();
      sectorBorderGeo.dispose();
      for (const row of sectorOverlayMats) for (const m of row) m.dispose();
      for (const row of sectorBorderMats) for (const m of row) m.dispose();
      for (let z = 0; z < GRID_SIZE; z++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          const m = tileMeshes[z][x];
          if (m) factory.disposeGroupGeometries(m);
        }
      }
      boatHullGeo.dispose();
      boatCabinGeo.dispose();
      boatStackGeo.dispose();
      boatHullMat.dispose();
      boatTrimMat.dispose();
      boatAccentMat.dispose();
      treeTrunkGeo.dispose();
      treeLowerGeo.dispose();
      treeMidGeo.dispose();
      treeTopGeo.dispose();
      oakTrunkGeo.dispose();
      oakCanopyGeo.dispose();
      treeAoGeo.dispose();
      treeTrunkMat.dispose();
      treeLeafMat.dispose();
      oakLeafMat.dispose();
      treeAoMat.dispose();
      landValueGeo.dispose();
      landValueMat.dispose();
      parcelGeo.dispose();
      parcelMat.dispose();
      parcelTex.dispose();
      selectPadGeo.dispose();
      selectPadMat.dispose();
      selectBoxGeo.dispose();
      selectBoxMat.dispose();
      mergeFirstMat.dispose();
      mergeCandMat.dispose();
      walkerBodyGeo.dispose();
      walkerHeadGeo.dispose();
      walkerPackGeo.dispose();
      walkerBodyMat.dispose();
      walkerHeadMat.dispose();
      walkerPackMat.dispose();
      wakeGeo.dispose();
      wakeMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      fwGeo.dispose();
      fwMat.dispose();
      ghostBoxGeo.dispose();
      ghostDashGeo.dispose();
      ghostPoolMat.dispose();
      ghostDashMat.dispose();
      snapRingGeo.dispose();
      snapRingMat.dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
      factory.dispose();
      textures.dispose();
      renderer.dispose();
      onViewportReadyRef.current?.(null);
      onCanvasReadyRef.current?.(null);
      if (domEl.parentNode === container) {
        container.removeChild(domEl);
      }
    };
  }, [preserveDrawingBuffer]);

  return (
    <div className="relative w-full h-full select-none overflow-hidden">
      <div
        ref={mountRef}
        data-testid="city-canvas-mount"
        className="w-full h-full cursor-crosshair"
      />
      {lineAnchor && screenState === 'playing' && (
        <div
          data-testid="line-anchor-banner"
          className="pointer-events-auto fixed bottom-44 sm:bottom-40 left-1/2 -translate-x-1/2 z-20 max-w-[calc(100vw-24px)] px-3 py-2 rounded-xl border shadow-xl flex items-center gap-2.5 text-xs font-bold"
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.94)',
            borderColor: '#38bdf8',
            color: '#f8fafc',
          }}
        >
          <span className="text-sky-300 truncate">
            始点 ({lineAnchor.x}, {lineAnchor.z}) 選択中 · 終点をクリックで接続（同地点で1マス）
          </span>
          <button
            type="button"
            data-testid="cancel-line-anchor-btn"
            onClick={() => setLineAnchorState(null)}
            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] text-slate-200 shrink-0 cursor-pointer"
          >
            取消
          </button>
        </div>
      )}
      {hoverInfo && screenState === 'playing' && (
        <div
          className="pointer-events-none absolute z-20 flex flex-col gap-1"
          style={{
            left: Math.min(Math.max(12, hoverInfo.screenX), (typeof window !== 'undefined' ? window.innerWidth : 1200) - 250),
            top: Math.min(Math.max(56, hoverInfo.screenY), (typeof window !== 'undefined' ? window.innerHeight : 900) - 270),
          }}
        >
          <div
            className="rounded px-2.5 py-1 text-xs font-semibold shadow-lg border flex items-center gap-2"
            style={{
              backgroundColor: 'rgba(18, 24, 32, 0.94)',
              borderColor: hoverInfo.affordable ? 'rgba(56, 189, 248, 0.7)' : 'rgba(239, 68, 68, 0.85)',
              color: '#f8fafc',
            }}
          >
            <span
              className="tabular-nums font-bold"
              style={{ color: hoverInfo.affordable ? '#4ade80' : '#f87171' }}
            >
              {hoverInfo.costText}
            </span>
            <span className="text-[11px] text-slate-300">{hoverInfo.label}</span>
          </div>
          {(hoverInfo.telemetryText || hoverInfo.angleText) && (
            <div className="flex items-center gap-1.5">
              {hoverInfo.telemetryText && (
                <span
                  className="px-2 py-0.5 rounded text-[11px] font-bold tabular-nums border"
                  style={{
                    backgroundColor: 'rgba(18, 24, 32, 0.94)',
                    borderColor: 'rgba(100, 116, 139, 0.7)',
                    color: '#f8fafc',
                  }}
                >
                  ↔ {hoverInfo.telemetryText}
                </span>
              )}
              {hoverInfo.angleText && (
                <span
                  className="px-2 py-0.5 rounded text-[11px] font-bold tabular-nums border"
                  style={{
                    backgroundColor: 'rgba(18, 24, 32, 0.94)',
                    borderColor: 'rgba(100, 116, 139, 0.7)',
                    color: '#e2e8f0',
                  }}
                >
                  {hoverInfo.angleText}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
