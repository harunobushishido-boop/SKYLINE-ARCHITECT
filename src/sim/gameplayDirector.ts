import {
  applyToolOnTiles,
  computeLinePath,
  createInitialCityState,
  isWaterTile,
  mergeBuildingsAt,
  stepSimulationDay,
  upgradeFacilitiesBatch,
} from './engine';
import { CityEventInfo, CityState, RoadElevation, TimeOfDayMode, ToolId } from './types';

export const SHOWCASE_DURATION = 28.0;

export interface ShowcaseCameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

export interface ShowcaseChapter {
  id: string;
  label: string;
  time: number;
}

export const SHOWCASE_CHAPTERS: ShowcaseChapter[] = [
  { id: 'roads', label: '01.道路・運河・高架', time: 0.0 },
  { id: 'growth', label: '02.街発展・観覧車', time: 5.5 },
  { id: 'merge', label: '03.横合体・LvUP', time: 11.4 },
  { id: 'rail', label: '04.鉄道・ライトアップ', time: 16.5 },
  { id: 'finale', label: '05.花火・夜景9:16', time: 21.8 },
];

interface DirectorScriptEvent {
  at: number;
  toolLabel: string;
  caption: string;
  apply: (state: CityState) => void;
}

function buildDirectorEvents(): DirectorScriptEvent[] {
  const events: DirectorScriptEvent[] = [];

  // 0.25s -> 1.25s: Ground avenues laid cleanly so every zoned tile directly borders a road with pipes/cables
  const mainNS = computeLinePath({ x: 15, z: 13 }, { x: 15, z: 22 });
  const mainEW = computeLinePath({ x: 12, z: 18 }, { x: 23, z: 18 });
  const loopN = computeLinePath({ x: 15, z: 13 }, { x: 20, z: 13 });
  const loopE = computeLinePath({ x: 20, z: 13 }, { x: 20, z: 22 });
  const loopS = computeLinePath({ x: 15, z: 22 }, { x: 20, z: 22 });

  const roadChunks = [mainNS, mainEW, loopN, loopE, loopS];
  roadChunks.forEach((coords, i) => {
    events.push({
      at: 0.25 + i * 0.22,
      toolLabel: '一般道路 (配管・送電線同時)',
      caption: '始点と終点を2クリックするだけで大通り＆上下水道・電線を一括敷設',
      apply: (s) => {
        applyToolOnTiles(s, 'road', coords, 0, true);
      },
    });
  });

  // 1.5s: Unlock west riverside sector & build +10m elevated cable-stayed bridge + light-up across the river
  events.push({
    at: 1.5,
    toolLabel: 'エリア拡張 + 高架道路 (+10m)',
    caption: '川を越える +10m 斜張橋ルートを建設！',
    apply: (s) => {
      s.funds = Math.max(s.funds, 120000);
      applyToolOnTiles(s, 'expand_area', [{ x: 6, z: 18 }]);
      applyToolOnTiles(s, 'expand_area', [{ x: 18, z: 26 }]);
      applyToolOnTiles(s, 'expand_area', [{ x: 6, z: 26 }]);
      applyToolOnTiles(s, 'road', [{ x: 4, z: 20 }], 0, true);
      applyToolOnTiles(s, 'road', [{ x: 5, z: 20 }], 1 as RoadElevation, true);
      const deck: Array<{ x: number; z: number }> = [];
      for (let x = 6; x <= 21; x++) deck.push({ x, z: 20 });
      applyToolOnTiles(s, 'road', deck, 2 as RoadElevation, true);
      applyToolOnTiles(s, 'road', [{ x: 22, z: 20 }], 1 as RoadElevation, true);
      applyToolOnTiles(s, 'road', [{ x: 22, z: 19 }, { x: 22, z: 18 }], 0, true);
    },
  });

  // 2.4s: Abundant Power, Water & Waste Lifelines + Canal & Waterbus!
  // Zero-warning guarantee: >450 MW power, >330 kL water, >280t waste BEFORE any zones spawn!
  events.push({
    at: 2.4,
    toolLabel: 'クリーン発電・水道・ごみ・運河整備',
    caption: '余裕ある電力・水道・ごみ施設と運河＆水上バスを先行整備！',
    apply: (s) => {
      s.funds = Math.max(s.funds, 120000);
      applyToolOnTiles(s, 'road', [{ x: 13, z: 13 }, { x: 14, z: 13 }, { x: 11, z: 13 }], 0, true);
      applyToolOnTiles(s, 'geothermal_plant', [{ x: 13, z: 12 }]); // +150 MW, +25 kL
      applyToolOnTiles(s, 'solar_plant', [{ x: 14, z: 12 }]); // +95 MW
      applyToolOnTiles(s, 'wind_turbine', [{ x: 11, z: 12 }]); // +45 MW
      applyToolOnTiles(s, 'water_tower', [{ x: 12, z: 13 }, { x: 12, z: 12 }]); // +180 kL
      applyToolOnTiles(s, 'sewage_plant', [{ x: 22, z: 17 }]); // +75 kL (adjacent to road 22,18)
      applyToolOnTiles(s, 'garbage_dump', [{ x: 12, z: 14 }]); // +160t, +24 MW
      applyToolOnTiles(s, 'recycling_center', [{ x: 13, z: 14 }]); // +120t
      // Dig a canal branch from west river into south waterfront and connect piped road along z=22
      for (let x = 7; x <= 14; x++) {
        if (!isWaterTile(s.grid[24][x])) {
          applyToolOnTiles(s, 'canal_dig', [{ x, z: 24 }]);
        }
      }
      applyToolOnTiles(s, 'road', computeLinePath({ x: 11, z: 22 }, { x: 15, z: 22 }), 0, true);
      applyToolOnTiles(s, 'waterbus_stop', [{ x: 14, z: 23 }]);
      applyToolOnTiles(s, 'waterbus_stop', [{ x: 11, z: 23 }]);
    },
  });

  // 3.55s: Zones strictly touching ground roads so 100% of tiles have road + power + water + waste access
  events.push({
    at: 3.55,
    toolLabel: '住宅・商業・工業区画を指定',
    caption: '道路沿いに住宅・商業・工業をバランス良くゾーニング',
    apply: (s) => {
      applyToolOnTiles(s, 'zone_residential', [
        { x: 16, z: 14 }, { x: 17, z: 14 }, { x: 18, z: 14 }, { x: 19, z: 14 },
        { x: 16, z: 17 }, { x: 19, z: 17 },
        { x: 14, z: 15 }, { x: 14, z: 16 }, { x: 14, z: 17 },
      ]);
      applyToolOnTiles(s, 'zone_commercial', [
        { x: 16, z: 19 }, { x: 19, z: 19 },
        { x: 16, z: 21 }, { x: 17, z: 21 }, { x: 18, z: 21 }, { x: 19, z: 21 },
      ]);
      applyToolOnTiles(s, 'zone_industrial', [
        { x: 12, z: 19 }, { x: 13, z: 19 },
      ]);
    },
  });

  events.push({
    at: 4.55,
    toolLabel: '公園・駐車場 & 大観覧車パーク',
    caption: '噴水広場・駐車場・回る大観覧車パークを街の中心に配置！',
    apply: (s) => {
      applyToolOnTiles(s, 'parking_lot', [{ x: 18, z: 17 }]);
      applyToolOnTiles(s, 'fountain_plaza', [{ x: 17, z: 17 }]);
      applyToolOnTiles(s, 'ferris_wheel', [{ x: 21, z: 17 }]);
    },
  });

  // 5.5s .. 10.6s: Real simulation days -> buildings rise + citizens move in + Day 4 Periodic Event!
  for (let i = 0; i < 8; i++) {
    events.push({
      at: 5.5 + i * 0.68,
      toolLabel: i === 2 ? '定期イベント: 観光パレード' : 'シミュレーション進行中',
      caption:
        i === 2
          ? '定期イベント「桜と光の観光パレード」発生！特別建物「回転木馬」解放'
          : '住宅・ショップが立ち上がり、車・バス・水上バスが運行開始',
      apply: (s) => {
        stepSimulationDay(s);
        if (i === 3 && s.unlockedSpecialTools.includes('merry_go_round')) {
          applyToolOnTiles(s, 'merry_go_round', [{ x: 21, z: 16 }]);
        }
      },
    });
  }

  // 11.4s: Civic Services + Manual Horizontal Merge (2x1 Hospital & 2x1 High-rise Residential) + Batch Upgrade!
  events.push({
    at: 11.4,
    toolLabel: '横合体「2×1 総合病院＆高層マンション」',
    caption: '横に並んだ建物を2つ選んで手動合体！大型医療キャンパス＆超高層ビル誕生',
    apply: (s) => {
      applyToolOnTiles(s, 'school', [{ x: 21, z: 15 }]);
      applyToolOnTiles(s, 'police_station', [{ x: 18, z: 16 }]);
      applyToolOnTiles(s, 'fire_station', [{ x: 19, z: 16 }]);
      applyToolOnTiles(s, 'hospital', [{ x: 17, z: 19 }]);
      applyToolOnTiles(s, 'hospital', [{ x: 18, z: 19 }]);
      mergeBuildingsAt(s, 17, 19, 18, 19);

      // Upgrade utility & civic facilities first so power/water/waste never run short
      upgradeFacilitiesBatch(s);
      for (let d = 0; d < 4; d++) {
        stepSimulationDay(s);
      }

      for (const [rx, rz] of [
        [16, 14],
        [17, 14],
      ]) {
        const tile = s.grid[rz]?.[rx];
        if (tile && !isWaterTile(tile)) {
          tile.zone = 'residential';
          tile.structure = 'residential';
          tile.level = 3;
          tile.ruined = false;
          tile.hasPower = true;
          tile.hasWater = true;
          tile.hasWasteService = true;
        }
      }
      mergeBuildingsAt(s, 16, 14, 17, 14);
      stepSimulationDay(s);
    },
  });

  // 15.2s: Railway Tracks + River Rail Truss Bridge + Train Stations + Bridge Light-up!
  events.push({
    at: 15.2,
    toolLabel: '鉄道線路・鉄橋 & 橋ライトアップ',
    caption: '鉄道駅と鉄橋を接続し、高架橋に夜間ライトアップを実装！',
    apply: (s) => {
      applyToolOnTiles(s, 'road', computeLinePath({ x: 20, z: 22 }, { x: 20, z: 25 }), 0, true);
      applyToolOnTiles(s, 'road', [{ x: 17, z: 24 }, { x: 18, z: 24 }, { x: 19, z: 24 }, { x: 21, z: 24 }], 0, true);
      const railLine: Array<{ x: number; z: number }> = [];
      for (let x = 5; x <= 23; x++) railLine.push({ x, z: 25 });
      applyToolOnTiles(s, 'rail_track', railLine);
      applyToolOnTiles(s, 'train_station', [{ x: 17, z: 25 }, { x: 21, z: 25 }]);
      const lightCoords: Array<{ x: number; z: number }> = [];
      for (let x = 6; x <= 21; x++) lightCoords.push({ x, z: 20 });
      applyToolOnTiles(s, 'bridge_lightup', lightCoords);
      stepSimulationDay(s);
    },
  });

  // 18.8s: Sky Observation Tower + Waterfront Food Stall Street
  events.push({
    at: 18.8,
    toolLabel: '特別建物「スカイ展望タワー」',
    caption: '都市博覧会イベントで展望タワー解禁＆屋台通りで観光客が急増！',
    apply: (s) => {
      let guard = 0;
      while (!s.unlockedSpecialTools.includes('sky_tower' as ToolId) && guard < 12) {
        stepSimulationDay(s);
        guard++;
      }
      applyToolOnTiles(s, 'sky_tower', [{ x: 21, z: 14 }]);
      applyToolOnTiles(s, 'food_stall_street', [{ x: 21, z: 19 }]);
      stepSimulationDay(s);
      s.fireworksTonight = true;
    },
  });

  return events;
}

const DIRECTOR_EVENTS = buildDirectorEvents();

interface CameraKeyframe {
  t: number;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_KEYFRAMES: CameraKeyframe[] = [
  { t: 0.0, position: [38, 34, 42], target: [0, 1, 2] },
  { t: 3.0, position: [12, 32, 46], target: [-6, 2, 6] },
  { t: 6.0, position: [28, 26, 36], target: [4, 2, 0] },
  { t: 10.5, position: [32, 22, 26], target: [6, 3, -2] },
  { t: 14.5, position: [24, 24, 32], target: [4, 5, -2] },
  { t: 18.0, position: [-8, 24, 44], target: [-2, 2, 8] },
  { t: 21.5, position: [30, 22, 24], target: [6, 5, -2] },
  { t: 25.0, position: [44, 24, -18], target: [2, 5, 0] },
  { t: 28.0, position: [24, 22, -44], target: [0, 5, 0] },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function sampleDirectorCamera(t: number): ShowcaseCameraPose {
  const clamped = Math.max(0, Math.min(SHOWCASE_DURATION, t));
  for (let i = 0; i < CAMERA_KEYFRAMES.length - 1; i++) {
    const k0 = CAMERA_KEYFRAMES[i];
    const k1 = CAMERA_KEYFRAMES[i + 1];
    if (clamped >= k0.t && clamped <= k1.t) {
      const span = Math.max(0.001, k1.t - k0.t);
      const raw = (clamped - k0.t) / span;
      const smooth = raw * raw * (3 - 2 * raw);
      return {
        position: [
          lerp(k0.position[0], k1.position[0], smooth),
          lerp(k0.position[1], k1.position[1], smooth),
          lerp(k0.position[2], k1.position[2], smooth),
        ],
        target: [
          lerp(k0.target[0], k1.target[0], smooth),
          lerp(k0.target[1], k1.target[1], smooth),
          lerp(k0.target[2], k1.target[2], smooth),
        ],
      };
    }
  }
  const last = CAMERA_KEYFRAMES[CAMERA_KEYFRAMES.length - 1];
  return { position: [...last.position], target: [...last.target] };
}

export interface ShowcaseDirectorSession {
  stepTo: (timeSec: number) => {
    city: CityState;
    timeOfDay: TimeOfDayMode;
    camera: ShowcaseCameraPose;
    toolLabel: string;
    caption: string;
    chapterId: string;
    activeEvent: CityEventInfo | null;
    revisionUpdated: boolean;
  };
}

export function createShowcaseDirectorSession(): ShowcaseDirectorSession {
  let state = createInitialCityState('アオゾラ市');
  let appliedCount = 0;
  let lastTime = -1;
  let toolLabel = '一般道路';
  let caption = '何もない川辺の土地から、立体都市づくりスタート！';

  const resetAndReplayTo = (timeSec: number) => {
    state = createInitialCityState('アオゾラ市');
    appliedCount = 0;
    toolLabel = '一般道路';
    caption = '何もない川辺の土地から、立体都市づくりスタート！';
    for (let i = 0; i < DIRECTOR_EVENTS.length; i++) {
      const ev = DIRECTOR_EVENTS[i];
      if (ev.at <= timeSec) {
        ev.apply(state);
        toolLabel = ev.toolLabel;
        caption = ev.caption;
        appliedCount = i + 1;
      } else {
        break;
      }
    }
  };

  return {
    stepTo: (timeSec: number) => {
      const t = Math.max(0, Math.min(SHOWCASE_DURATION, timeSec));
      let revisionUpdated = false;
      if (t < lastTime) {
        resetAndReplayTo(t);
        revisionUpdated = true;
      } else {
        while (appliedCount < DIRECTOR_EVENTS.length && DIRECTOR_EVENTS[appliedCount].at <= t) {
          const ev = DIRECTOR_EVENTS[appliedCount];
          ev.apply(state);
          toolLabel = ev.toolLabel;
          caption = ev.caption;
          appliedCount++;
          revisionUpdated = true;
        }
      }
      lastTime = t;

      let timeOfDay: TimeOfDayMode = 'day';
      if (t >= 23.6) {
        timeOfDay = 'night';
        state.fireworksTonight = true;
        toolLabel = '9:16 夜景花火＆ライトアップ';
        caption = '今すぐプレイ！橋ライトアップ＆夜花火が彩る立体都市';
      } else if (t >= 21.0) {
        timeOfDay = 'sunset';
        toolLabel = '夕暮れスカイライン展望';
        caption = '高架・鉄橋・観覧車・展望タワーが夕焼けに染まる';
      }

      let chapterId = SHOWCASE_CHAPTERS[0].id;
      for (const ch of SHOWCASE_CHAPTERS) {
        if (t >= ch.time) chapterId = ch.id;
      }

      return {
        city: state,
        timeOfDay,
        camera: sampleDirectorCamera(t),
        toolLabel,
        caption,
        chapterId,
        activeEvent: state.activeEvent,
        revisionUpdated,
      };
    },
  };
}
