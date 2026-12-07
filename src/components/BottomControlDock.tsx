import React, { useEffect, useState } from 'react';
import {
  Anchor,
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpen,
  Building2,
  Bus,
  Cable,
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  Combine,
  Compass,
  Droplets,
  Eraser,
  Eye,
  Factory,
  Fish,
  Flame,
  Flower2,
  GraduationCap,
  Grid3X3,
  Hammer,
  Heart,
  HeartPulse,
  Home,
  Landmark,
  Layers,
  LayoutGrid,
  Lightbulb,
  Maximize2,
  Megaphone,
  Minus,
  MousePointer,
  Mountain,
  Palette,
  ParkingSquare,
  Pipette,
  Plane,
  Recycle,
  Route,
  Shield,
  Ship,
  ShoppingBag,
  Sparkles,
  Sun,
  Thermometer,
  TrainFront,
  TramFront,
  Trash2,
  Trees,
  Trophy,
  Utensils,
  Waves,
  Waypoints,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  InfoViewMode,
  LayerMode,
  RCIDemand,
  RoadElevation,
  TOOL_SPECS,
  ToolCategory,
  ToolId,
} from '../sim/types';
import { getRoadCostForElevation, getRoadUpkeepForElevation } from '../sim/engine';
import { ToolCardThumb } from './ToolCardThumb';

interface BottomControlDockProps {
  population: number;
  rci: RCIDemand;
  activeTool: ToolId;
  roadElevation: RoadElevation;
  layerMode: LayerMode;
  embedUtilities: boolean;
  funds: number;
  infoView: InfoViewMode;
  unlockedSpecialTools?: ToolId[];
  nextEventDay?: number;
  hasCruisePier?: boolean;
  campaignStageEligibility?: { ok: boolean; reason?: string };
  mergeHintText?: string | null;
  onSelectTool: (tool: ToolId) => void;
  onChangeRoadElevation: (elev: RoadElevation) => void;
  onChangeLayerMode: (mode: LayerMode) => void;
  onToggleEmbedUtilities: () => void;
  onChangeInfoView: (mode: InfoViewMode) => void;
  onResetCamera: () => void;
}

const CATEGORIES: Array<{
  id: ToolCategory;
  label: string;
  accent: string;
  icon: React.FC<{ className?: string; style?: React.CSSProperties }>;
}> = [
  { id: 'road', label: '道路・鉄道', accent: '#38bdf8', icon: Route },
  { id: 'zone', label: '区画', accent: '#4ade80', icon: LayoutGrid },
  { id: 'merge', label: '合体', accent: '#facc15', icon: Combine },
  { id: 'utility', label: '電気・水道・衛生', accent: '#fbbf24', icon: Zap },
  { id: 'civic', label: '公共・医療', accent: '#fb923c', icon: Landmark },
  { id: 'park', label: '公園・観光', accent: '#34d399', icon: Trees },
  { id: 'canal', label: '運河・水運', accent: '#0ea5e9', icon: Waves },
  { id: 'subway', label: '地下鉄', accent: '#a855f7', icon: TramFront },
  { id: 'tourism', label: '空・港・式場', accent: '#f472b6', icon: Plane },
  { id: 'terrain', label: '地形・花畑', accent: '#22c55e', icon: Mountain },
  { id: 'expand', label: '拡張', accent: '#c084fc', icon: Maximize2 },
  { id: 'inspect', label: '調査', accent: '#2dd4bf', icon: MousePointer },
  { id: 'bulldoze', label: '撤去', accent: '#f59e0b', icon: Hammer },
];

interface SubPanelItem {
  key: string;
  toolId: ToolId;
  label: string;
  cost: number;
  shortDesc: string;
  roadElevation?: RoadElevation;
}

const TAB_ITEMS: Record<ToolCategory, SubPanelItem[]> = {
  inspect: [
    { key: 'inspect', toolId: 'inspect', label: '調査・選択', cost: 0, shortDesc: TOOL_SPECS.inspect.shortDesc },
  ],
  road: [
    { key: 'road_0', toolId: 'road', roadElevation: 0, label: '一般道路 (0m)', cost: 40, shortDesc: '地上道路・区画接続' },
    { key: 'road_1', toolId: 'road', roadElevation: 1, label: '立体スロープ (+5m)', cost: 55, shortDesc: '地上と高架橋を接続するスロープ' },
    { key: 'road_2', toolId: 'road', roadElevation: 2, label: '高架橋 (+10m)', cost: 75, shortDesc: '道路や川の上を跨ぐ斜張橋/高架橋' },
    { key: 'bridge_lightup', toolId: 'bridge_lightup', label: TOOL_SPECS.bridge_lightup.name, cost: TOOL_SPECS.bridge_lightup.cost, shortDesc: TOOL_SPECS.bridge_lightup.shortDesc },
    { key: 'rail_track', toolId: 'rail_track', label: TOOL_SPECS.rail_track.name, cost: TOOL_SPECS.rail_track.cost, shortDesc: TOOL_SPECS.rail_track.shortDesc },
    { key: 'train_station', toolId: 'train_station', label: TOOL_SPECS.train_station.name, cost: TOOL_SPECS.train_station.cost, shortDesc: TOOL_SPECS.train_station.shortDesc },
    { key: 'bus_depot', toolId: 'bus_depot', label: TOOL_SPECS.bus_depot.name, cost: TOOL_SPECS.bus_depot.cost, shortDesc: TOOL_SPECS.bus_depot.shortDesc },
    { key: 'parking_lot', toolId: 'parking_lot', label: TOOL_SPECS.parking_lot.name, cost: TOOL_SPECS.parking_lot.cost, shortDesc: TOOL_SPECS.parking_lot.shortDesc },
    { key: 'parking_plaza', toolId: 'parking_plaza', label: TOOL_SPECS.parking_plaza.name, cost: TOOL_SPECS.parking_plaza.cost, shortDesc: TOOL_SPECS.parking_plaza.shortDesc },
  ],
  zone: (['zone_residential', 'zone_commercial', 'zone_industrial', 'dezone'] as ToolId[]).map((id) => ({
    key: id,
    toolId: id,
    label: TOOL_SPECS[id].name,
    cost: TOOL_SPECS[id].cost,
    shortDesc: TOOL_SPECS[id].shortDesc,
  })),
  merge: [
    {
      key: 'merge',
      toolId: 'merge',
      label: TOOL_SPECS.merge.name,
      cost: 0,
      shortDesc: TOOL_SPECS.merge.shortDesc,
    },
  ],
  utility: (
    [
      'water_pipe',
      'power_cable',
      'wind_turbine',
      'solar_plant',
      'geothermal_plant',
      'coal_plant',
      'water_tower',
      'sewage_plant',
      'garbage_dump',
      'recycling_center',
    ] as ToolId[]
  ).map((id) => ({
    key: id,
    toolId: id,
    label: TOOL_SPECS[id].name,
    cost: TOOL_SPECS[id].cost,
    shortDesc: TOOL_SPECS[id].shortDesc,
  })),
  civic: (
    ['school', 'university', 'library', 'hospital', 'police_station', 'fire_station', 'city_hall', 'campaign_stage'] as ToolId[]
  ).map((id) => ({
    key: id,
    toolId: id,
    label: TOOL_SPECS[id].name,
    cost: TOOL_SPECS[id].cost,
    shortDesc: TOOL_SPECS[id].shortDesc,
  })),
  park: (
    [
      'park_small',
      'fountain_plaza',
      'botanical_garden',
      'ferris_wheel',
      'stadium',
      'clock_tower',
      'merry_go_round',
      'sky_tower',
      'opera_house',
      'dome_pavilion',
    ] as ToolId[]
  ).map((id) => ({
    key: id,
    toolId: id,
    label: TOOL_SPECS[id].name,
    cost: TOOL_SPECS[id].cost,
    shortDesc: TOOL_SPECS[id].shortDesc,
  })),
  canal: (['canal_dig', 'promenade', 'lighthouse', 'waterbus_stop'] as ToolId[]).map((id) => ({
    key: id,
    toolId: id,
    label: TOOL_SPECS[id].name,
    cost: TOOL_SPECS[id].cost,
    shortDesc: TOOL_SPECS[id].shortDesc,
  })),
  subway: (['subway_tunnel', 'subway_station', 'interchange_station'] as ToolId[]).map((id) => ({
    key: id,
    toolId: id,
    label: TOOL_SPECS[id].name,
    cost: TOOL_SPECS[id].cost,
    shortDesc: TOOL_SPECS[id].shortDesc,
  })),
  tourism: (
    [
      'airport',
      'heliport',
      'cruise_pier',
      'fishing_harbor',
      'food_stall_street',
      'gallery_street',
      'sightseeing_bus_stop',
      'wedding_venue',
      'bridge_lightup',
    ] as ToolId[]
  ).map((id) => ({
    key: id,
    toolId: id,
    label: TOOL_SPECS[id].name,
    cost: TOOL_SPECS[id].cost,
    shortDesc: TOOL_SPECS[id].shortDesc,
  })),
  terrain: (
    ['terrain_raise', 'terrain_lower', 'terrain_level', 'plant_tree', 'flower_garden'] as ToolId[]
  ).map((id) => ({
    key: id,
    toolId: id,
    label: TOOL_SPECS[id].name,
    cost: TOOL_SPECS[id].cost,
    shortDesc: TOOL_SPECS[id].shortDesc,
  })),
  expand: [
    { key: 'expand_area', toolId: 'expand_area', label: 'エリア拡張', cost: TOOL_SPECS.expand_area.cost, shortDesc: TOOL_SPECS.expand_area.shortDesc },
  ],
  bulldoze: (['bulldoze', 'dezone', 'inspect'] as ToolId[]).map((id) => ({
    key: id,
    toolId: id,
    label: TOOL_SPECS[id].name,
    cost: TOOL_SPECS[id].cost,
    shortDesc: TOOL_SPECS[id].shortDesc,
  })),
};

const TOOL_ICON: Record<ToolId, React.FC<{ className?: string }>> = {
  inspect: MousePointer,
  road: Route,
  zone_residential: Home,
  zone_commercial: ShoppingBag,
  zone_industrial: Factory,
  dezone: Eraser,
  merge: Combine,
  water_pipe: Pipette,
  power_cable: Cable,
  wind_turbine: Wind,
  solar_plant: Sun,
  geothermal_plant: Thermometer,
  coal_plant: Zap,
  water_tower: Droplets,
  sewage_plant: Waves,
  garbage_dump: Trash2,
  recycling_center: Recycle,
  park_small: Trees,
  fountain_plaza: Sparkles,
  botanical_garden: Flower2,
  stadium: Trophy,
  ferris_wheel: Compass,
  merry_go_round: Sparkles,
  clock_tower: Clock,
  sky_tower: Landmark,
  opera_house: Building2,
  dome_pavilion: Sparkles,
  school: GraduationCap,
  university: Landmark,
  library: BookOpen,
  hospital: HeartPulse,
  police_station: Shield,
  fire_station: Flame,
  city_hall: Building2,
  campaign_stage: Megaphone,
  bus_depot: Bus,
  train_station: TrainFront,
  rail_track: Waypoints,
  parking_lot: Car,
  parking_plaza: ParkingSquare,
  canal_dig: Waves,
  promenade: Trees,
  lighthouse: Lightbulb,
  waterbus_stop: Ship,
  subway_tunnel: Waypoints,
  subway_station: TramFront,
  interchange_station: TrainFront,
  airport: Plane,
  heliport: Compass,
  cruise_pier: Anchor,
  fishing_harbor: Fish,
  food_stall_street: Utensils,
  gallery_street: Palette,
  sightseeing_bus_stop: Bus,
  wedding_venue: Heart,
  bridge_lightup: Lightbulb,
  terrain_raise: ArrowUpFromLine,
  terrain_lower: ArrowDownToLine,
  terrain_level: Minus,
  plant_tree: Trees,
  flower_garden: Flower2,
  expand_area: Maximize2,
  bulldoze: Hammer,
};

function getMilestone(population: number): { level: number; title: string; nextTarget: number | null } {
  if (population >= 1500) return { level: 5, title: 'メガロポリス', nextTarget: null };
  if (population >= 700) return { level: 4, title: '大都市', nextTarget: 1500 };
  if (population >= 280) return { level: 3, title: '中核都市', nextTarget: 700 };
  if (population >= 80) return { level: 2, title: '小さな町', nextTarget: 280 };
  return { level: 1, title: '開拓村', nextTarget: 80 };
}

function getToolModeLabel(tool: ToolId, roadElev: RoadElevation): string {
  if (tool === 'road') {
    return roadElev > 0 ? '立体連続ドラッグ' : 'L字・直線ドラッグ';
  }
  if (tool === 'merge') return '2棟クリックで横合体';
  if (tool === 'rail_track' || tool === 'canal_dig' || tool === 'subway_tunnel') return '連続ラインドラッグ';
  if (tool === 'water_pipe' || tool === 'power_cable') return '配管・電線ドラッグ';
  if (
    tool.startsWith('zone_') ||
    tool === 'dezone' ||
    tool === 'bulldoze' ||
    tool.startsWith('terrain_') ||
    tool === 'plant_tree' ||
    tool === 'flower_garden' ||
    tool === 'promenade' ||
    tool === 'bridge_lightup'
  ) {
    return '矩形範囲ドラッグ';
  }
  if (tool === 'expand_area') return '区画クリック購入';
  if (tool === 'inspect') return 'クリック調査';
  return '単体配置';
}

export const BottomControlDock: React.FC<BottomControlDockProps> = ({
  population,
  rci,
  activeTool,
  roadElevation,
  layerMode,
  embedUtilities,
  funds,
  infoView,
  unlockedSpecialTools = [],
  nextEventDay = 4,
  hasCruisePier = false,
  campaignStageEligibility = { ok: false },
  mergeHintText = null,
  onSelectTool,
  onChangeRoadElevation,
  onChangeLayerMode,
  onToggleEmbedUtilities,
  onChangeInfoView,
  onResetCamera,
}) => {
  const [activeTab, setActiveTab] = useState<ToolCategory>('road');
  const [subPanelOpen, setSubPanelOpen] = useState(true);

  useEffect(() => {
    const cat = TOOL_SPECS[activeTool].category;
    if (cat === 'inspect') {
      setActiveTab('inspect');
      setSubPanelOpen(false);
    } else if (activeTool !== 'bridge_lightup') {
      setActiveTab(cat);
    }
  }, [activeTool]);

  const handleTabClick = (tab: ToolCategory) => {
    if (tab === 'inspect') {
      onSelectTool('inspect');
      setActiveTab('inspect');
      setSubPanelOpen(false);
      return;
    }
    if (activeTab === tab) {
      setSubPanelOpen((prev) => !prev);
      return;
    }
    setActiveTab(tab);
    setSubPanelOpen(true);
    if (tab === 'subway') {
      onChangeLayerMode('underground');
    } else if (layerMode === 'underground' && tab !== 'utility') {
      onChangeLayerMode('ground');
    }
    const items = TAB_ITEMS[tab];
    if (items.length > 0 && !items.some((i) => i.toolId === activeTool)) {
      onSelectTool(items[0].toolId);
      if (items[0].roadElevation !== undefined) {
        onChangeRoadElevation(items[0].roadElevation);
      }
    }
  };

  const milestone = getMilestone(population);
  const currentItems = TAB_ITEMS[activeTab] || [];
  const activeSpec = TOOL_SPECS[activeTool];
  const displayCost =
    activeTool === 'road' ? getRoadCostForElevation(roadElevation, embedUtilities) : activeSpec.cost;
  const displayUpkeep = activeTool === 'road' ? getRoadUpkeepForElevation(roadElevation) : activeSpec.upkeep;
  const displayName =
    activeTool === 'road'
      ? roadElevation === 2
        ? '高架橋 (+10m)'
        : roadElevation === 1
          ? '立体スロープ (+5m)'
          : '一般道路 (0m)'
      : activeSpec.name;

  const renderHorizontalRci = (label: string, fullLabel: string, value: number, color: string) => {
    const pct = Math.min(100, Math.abs(value)) / 2;
    const positive = value >= 0;
    return (
      <div
        className="flex items-center gap-1.5"
        title={`${fullLabel}: ${value > 0 ? '+' : ''}${value}`}
        aria-label={`${fullLabel}: ${value > 0 ? '+' : ''}${value}`}
      >
        <span className="text-[10px] font-extrabold w-3 text-center leading-none" style={{ color }}>
          {label}
        </span>
        <div
          className="relative w-14 sm:w-16 h-2 rounded-xs overflow-hidden border"
          style={{ backgroundColor: '#0f172a', borderColor: 'rgba(71, 85, 105, 0.7)' }}
        >
          <div className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-500/80" />
          <div
            className="absolute top-0.5 bottom-0.5 rounded-xs transition-all duration-300"
            style={{
              backgroundColor: color,
              width: `${pct}%`,
              left: positive ? '50%' : undefined,
              right: positive ? undefined : '50%',
              opacity: positive ? 1 : 0.65,
            }}
          />
        </div>
      </div>
    );
  };

  const subCategories = CATEGORIES.filter((c) => c.id !== 'inspect');
  const elevLabel = roadElevation === 2 ? '+10m' : roadElevation === 1 ? '+5m' : '0m';

  return (
    <div className="pointer-events-none fixed bottom-10 sm:bottom-9 left-0 right-0 z-20 flex flex-col">
      {(subPanelOpen || activeTool === 'road' || activeTool === 'merge') && (
        <div className="relative w-full px-2 sm:px-3 pb-1.5 sm:pb-2 flex items-end justify-between gap-3 min-h-[1px]">
          {/* Left Floating Tool Options Box */}
          <div
            className="pointer-events-auto hidden lg:flex flex-col gap-1.5 w-60 shrink-0 p-2.5 rounded-lg border shadow-2xl"
            style={{
              backgroundColor: 'rgba(26, 33, 43, 0.95)',
              borderColor: 'rgba(71, 85, 105, 0.75)',
              color: '#f8fafc',
            }}
          >
            <div className="flex items-center justify-between border-b border-slate-700/80 pb-1.5">
              <span className="text-[11px] font-bold text-sky-300 truncate">{displayName}</span>
              <span className="text-[11px] font-bold tabular-nums text-emerald-400 shrink-0">
                {displayCost > 0 ? `$${displayCost.toLocaleString()}` : '無料'}
              </span>
            </div>

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">ツールモード</span>
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200 font-semibold">
                {getToolModeLabel(activeTool, roadElevation)}
              </span>
            </div>

            {/* Layer Switcher: 地上 / 高架 / 地下 */}
            <div className="flex items-center justify-between text-[11px] gap-1" role="group" aria-label="レイヤー切替">
              <span className="text-slate-400 shrink-0">層切替</span>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'ground', label: '地上' },
                    { id: 'elevated', label: '高架' },
                    { id: 'underground', label: '地下' },
                  ] as Array<{ id: LayerMode; label: string }>
                ).map((lm) => {
                  const active = layerMode === lm.id;
                  return (
                    <button
                      key={lm.id}
                      type="button"
                      data-testid={`layer-mode-${lm.id}`}
                      onClick={() => onChangeLayerMode(lm.id)}
                      className="px-2 py-0.5 rounded border text-[10.5px] font-bold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: active ? '#0284c7' : 'rgba(30, 41, 59, 0.9)',
                        borderColor: active ? '#7dd3fc' : 'rgba(71, 85, 105, 0.7)',
                        color: active ? '#ffffff' : '#cbd5e1',
                      }}
                    >
                      {lm.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeTool === 'merge' && (
              <div
                data-testid="merge-guide-box"
                className="px-2 py-1.5 rounded bg-amber-950/60 border border-amber-400/60 text-[10.5px] font-bold text-amber-200 leading-snug"
              >
                {mergeHintText ?? '1つ目の建物をクリック→横に隣接する同種建物で2×1合体'}
              </div>
            )}

            {activeTool === 'road' && (
              <>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400" title="PageUp / PageDown で高さ変更">
                    標高 (PgUp/Dn)
                  </span>
                  <div className="flex items-center gap-1" role="group" aria-label="道路の高さ設定">
                    <button
                      type="button"
                      onClick={() => onChangeRoadElevation(Math.max(0, roadElevation - 1) as RoadElevation)}
                      disabled={roadElevation === 0}
                      aria-label="標高を下げる"
                      title="高さを下げる (PageDown)"
                      className="w-6 h-5 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    <span
                      data-testid="road-elevation-label"
                      className="w-12 text-center font-bold tabular-nums py-0.5 rounded bg-slate-900 border border-slate-700 text-sky-300"
                    >
                      {elevLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeRoadElevation(Math.min(2, roadElevation + 1) as RoadElevation)}
                      disabled={roadElevation === 2}
                      aria-label="標高を上げる"
                      title="高さを上げる (PageUp)"
                      className="w-6 h-5 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onToggleEmbedUtilities}
                  aria-pressed={embedUtilities}
                  data-testid="toggle-embed-utilities"
                  className="flex items-center justify-between px-2 py-1 rounded border text-[11px] font-bold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: embedUtilities ? 'rgba(14, 165, 233, 0.25)' : 'rgba(30, 41, 59, 0.85)',
                    borderColor: embedUtilities ? '#38bdf8' : 'rgba(71, 85, 105, 0.8)',
                    color: embedUtilities ? '#e0f2fe' : '#cbd5e1',
                  }}
                >
                  <span className="flex items-center gap-1">
                    <Droplets className="w-3 h-3 text-sky-400" />
                    上下水・電線同時敷設
                  </span>
                  <span className="text-[10px] text-amber-300">{embedUtilities ? 'ON +$15' : 'OFF'}</span>
                </button>
              </>
            )}

            <div className="flex items-center justify-between text-[11px]">
              <span className="text-slate-400">効果・維持費</span>
              <span className="text-slate-200 font-semibold truncate max-w-[144px]" title={activeSpec.shortDesc}>
                {displayUpkeep > 0 ? `維持 $${displayUpkeep}/日` : activeSpec.shortDesc}
              </span>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-slate-700/80">
              <span className="text-[11px] text-slate-400">スナップ・補助</span>
              <div className="flex items-center gap-1">
                <span
                  title="グリッドスナップ有効"
                  className="px-1.5 py-0.5 rounded bg-sky-600/35 border border-sky-400/60 text-sky-200 text-[10px] font-bold flex items-center gap-1"
                >
                  <Grid3X3 className="w-3 h-3" />
                  格子
                </span>
                <button
                  type="button"
                  onClick={() => onChangeInfoView(infoView === 'utility' ? 'normal' : 'utility')}
                  aria-label="インフラ網表示を切り替え"
                  title="電力・水道管X-Ray表示"
                  className="px-1.5 py-0.5 rounded border text-[10px] font-bold cursor-pointer transition-colors"
                  style={{
                    backgroundColor: infoView === 'utility' ? '#0284c7' : 'rgba(30, 41, 59, 0.9)',
                    borderColor: infoView === 'utility' ? '#7dd3fc' : 'rgba(71, 85, 105, 0.8)',
                    color: infoView === 'utility' ? '#ffffff' : '#cbd5e1',
                  }}
                >
                  水道・電線
                </button>
              </div>
            </div>
          </div>

          {/* Centered Floating Sub-Panel */}
          <div className="flex-1 flex justify-center min-w-0">
            {subPanelOpen && (
              <div
                className="pointer-events-auto rounded-lg border shadow-2xl overflow-hidden max-w-full"
                style={{
                  backgroundColor: 'rgba(26, 33, 43, 0.96)',
                  borderColor: 'rgba(71, 85, 105, 0.8)',
                  color: '#f8fafc',
                }}
              >
                <div
                  className="flex items-center justify-between gap-2 px-2 py-1 border-b"
                  style={{ backgroundColor: 'rgba(18, 24, 32, 0.92)', borderColor: 'rgba(71, 85, 105, 0.7)' }}
                >
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {subCategories.map((c) => {
                      const Icon = c.icon;
                      const active = activeTab === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={(e) => {
                            e.currentTarget.blur();
                            setActiveTab(c.id);
                            if (c.id === 'subway') onChangeLayerMode('underground');
                            else if (layerMode === 'underground' && c.id !== 'utility') onChangeLayerMode('ground');
                            const items = TAB_ITEMS[c.id];
                            if (items.length > 0 && !items.some((it) => it.toolId === activeTool)) {
                              onSelectTool(items[0].toolId);
                              if (items[0].roadElevation !== undefined) {
                                onChangeRoadElevation(items[0].roadElevation);
                              }
                            }
                          }}
                          aria-label={`${c.label}カテゴリ`}
                          title={c.label}
                          className="min-h-9 sm:min-h-0 min-w-9 sm:min-w-0 px-2 sm:px-1.5 py-1 rounded flex items-center justify-center gap-1 text-[10.5px] font-bold cursor-pointer transition-colors shrink-0"
                          style={{
                            backgroundColor: active ? '#0284c7' : 'transparent',
                            color: active ? '#ffffff' : '#94a3b8',
                          }}
                        >
                          <Icon className="w-4 h-4 sm:w-3.5 sm:h-3.5" style={{ color: active ? '#ffffff' : c.accent }} />
                          <span className="hidden xl:inline">{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSubPanelOpen(false)}
                    aria-label="ツールパネルを閉じる"
                    title="パネルを閉じる"
                    className="min-w-9 min-h-9 sm:min-w-0 sm:min-h-0 p-1.5 sm:p-1 rounded hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>
                </div>

                {/* Mobile & Tablet (<lg) Layer + Road Options Bar */}
                <div className="lg:hidden flex items-center justify-between gap-2 px-2 py-1.5 border-b border-slate-700/70 bg-slate-900/70 overflow-x-auto">
                  <div className="flex items-center gap-1 shrink-0" role="group" aria-label="層切替（モバイル）">
                    {(
                      [
                        { id: 'ground', label: '地上' },
                        { id: 'elevated', label: '高架' },
                        { id: 'underground', label: '地下' },
                      ] as Array<{ id: LayerMode; label: string }>
                    ).map((lm) => {
                      const active = layerMode === lm.id;
                      return (
                        <button
                          key={lm.id}
                          type="button"
                          onClick={() => onChangeLayerMode(lm.id)}
                          className="min-h-7 px-2 py-0.5 rounded border text-[10.5px] font-bold cursor-pointer"
                          style={{
                            backgroundColor: active ? '#0284c7' : 'rgba(30, 41, 59, 0.9)',
                            borderColor: active ? '#7dd3fc' : 'rgba(71, 85, 105, 0.7)',
                            color: active ? '#ffffff' : '#cbd5e1',
                          }}
                        >
                          {lm.label}
                        </button>
                      );
                    })}
                  </div>

                  {activeTool === 'road' && (
                    <div className="flex items-center gap-1 shrink-0" data-testid="mobile-road-options">
                      {([0, 1, 2] as RoadElevation[]).map((elev) => {
                        const active = roadElevation === elev;
                        const label = elev === 0 ? '0m' : elev === 1 ? '+5m' : '+10m';
                        return (
                          <button
                            key={elev}
                            type="button"
                            onClick={() => onChangeRoadElevation(elev)}
                            className="min-h-7 px-2 py-0.5 rounded border text-[10.5px] font-bold cursor-pointer"
                            style={{
                              backgroundColor: active ? '#0284c7' : 'rgba(30, 41, 59, 0.9)',
                              borderColor: active ? '#7dd3fc' : 'rgba(71, 85, 105, 0.7)',
                              color: active ? '#ffffff' : '#cbd5e1',
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={onToggleEmbedUtilities}
                        aria-pressed={embedUtilities}
                        className="min-h-7 px-2 py-0.5 rounded border text-[10.5px] font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                        style={{
                          backgroundColor: embedUtilities ? 'rgba(14, 165, 233, 0.25)' : 'rgba(30, 41, 59, 0.9)',
                          borderColor: embedUtilities ? '#38bdf8' : 'rgba(71, 85, 105, 0.7)',
                          color: embedUtilities ? '#e0f2fe' : '#cbd5e1',
                        }}
                      >
                        <Droplets className="w-3 h-3 text-sky-300" />
                        <span>配管{embedUtilities ? 'ON' : 'OFF'}</span>
                      </button>
                    </div>
                  )}

                  {activeTool === 'merge' && mergeHintText && (
                    <span className="text-[10.5px] font-bold text-amber-300 shrink-0">{mergeHintText}</span>
                  )}
                </div>

                <div className="p-1.5 flex items-center gap-1.5 overflow-x-auto max-w-[960px]">
                  {currentItems.map((item) => {
                    const Icon = TOOL_ICON[item.toolId];
                    const isSpecial =
                      item.toolId === 'merry_go_round' ||
                      item.toolId === 'sky_tower' ||
                      item.toolId === 'opera_house' ||
                      item.toolId === 'dome_pavilion';
                    const isSpecialLocked = isSpecial && !unlockedSpecialTools.includes(item.toolId);
                    const isWeddingLocked = item.toolId === 'wedding_venue' && !hasCruisePier;
                    const isCampaignLocked = item.toolId === 'campaign_stage' && !campaignStageEligibility.ok;
                    const isLocked = isSpecialLocked || isWeddingLocked || isCampaignLocked;

                    const selected =
                      activeTool === item.toolId &&
                      (item.roadElevation === undefined || roadElevation === item.roadElevation);
                    const canAfford =
                      !isLocked &&
                      (item.cost <= funds ||
                        item.toolId === 'bulldoze' ||
                        item.toolId === 'dezone' ||
                        item.toolId === 'inspect' ||
                        item.toolId === 'merge');

                    const lockBadge = isSpecialLocked
                      ? 'イベント解放'
                      : isWeddingLocked
                        ? '桟橋で解放'
                        : isCampaignLocked
                          ? '選挙前限定'
                          : isSpecial
                            ? '特別'
                            : null;

                    const tooltipText = isSpecialLocked
                      ? `${item.shortDesc}（次回イベント ${nextEventDay}日目〜で解放）`
                      : isWeddingLocked
                        ? 'クルーズ桟橋を建設すると解放されます'
                        : isCampaignLocked
                          ? campaignStageEligibility.reason ?? item.shortDesc
                          : item.shortDesc;

                    return (
                      <button
                        key={item.key}
                        type="button"
                        data-testid={`tool-card-${item.key}`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onSelectTool(item.toolId);
                          if (item.roadElevation !== undefined) {
                            onChangeRoadElevation(item.roadElevation);
                          }
                        }}
                        aria-pressed={selected}
                        title={tooltipText}
                        className="relative w-[92px] sm:w-[104px] shrink-0 py-1.5 px-1 rounded-md border flex flex-col items-center gap-0.5 transition-all cursor-pointer"
                        style={{
                          backgroundColor: selected
                            ? 'rgba(14, 165, 233, 0.32)'
                            : isSpecial && !isSpecialLocked
                              ? 'rgba(69, 45, 16, 0.85)'
                              : 'rgba(37, 46, 59, 0.92)',
                          borderColor: selected
                            ? '#38bdf8'
                            : isSpecial && !isSpecialLocked
                              ? 'rgba(251, 191, 36, 0.72)'
                              : 'rgba(71, 85, 105, 0.7)',
                          boxShadow: selected ? '0 0 0 1px rgba(56,189,248,0.5)' : 'none',
                          opacity: isLocked ? 0.52 : canAfford ? 1 : 0.6,
                        }}
                      >
                        {lockBadge && (
                          <span
                            className="absolute top-0.5 right-0.5 px-1 py-px rounded text-[8.5px] font-extrabold leading-none"
                            style={{
                              backgroundColor: isLocked ? 'rgba(15, 23, 42, 0.92)' : '#d97706',
                              color: isLocked ? '#fca5a5' : '#fffbeb',
                            }}
                          >
                            {lockBadge}
                          </span>
                        )}
                        <ToolCardThumb toolId={item.toolId} roadElevation={item.roadElevation} />
                        <div className="flex items-center gap-1 max-w-full px-0.5">
                          <Icon className="w-3 h-3 shrink-0 text-sky-300" />
                          <span className="text-[10px] font-bold leading-tight truncate text-slate-100">
                            {item.label}
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold tabular-nums leading-none text-slate-300">
                          {isSpecialLocked
                            ? `${nextEventDay}日目〜`
                            : isWeddingLocked
                              ? '要桟橋'
                              : item.cost > 0
                                ? `$${item.cost.toLocaleString()}`
                                : '無料'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <div className="hidden 2xl:block w-56 shrink-0" />
        </div>
      )}

      {/* Main CS2 Horizontal Icon Toolbar Row */}
      <div
        className="pointer-events-auto w-full px-2 sm:px-3 py-1.5 border-t flex items-center justify-between gap-2"
        style={{
          backgroundColor: 'rgba(24, 30, 39, 0.95)',
          borderColor: 'rgba(71, 85, 105, 0.6)',
          color: '#f8fafc',
        }}
      >
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <div
            className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded bg-slate-900/85 border border-slate-700/80"
            title={
              milestone.nextTarget
                ? `都市マイルストーン Lv.${milestone.level} (次の目標: 人口 ${milestone.nextTarget}人)`
                : `都市マイルストーン Lv.${milestone.level} (最高ランク)`
            }
          >
            <span className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400/70 flex items-center justify-center text-[10px] font-extrabold text-emerald-300">
              {milestone.level}
            </span>
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[11px] font-extrabold tracking-wide text-amber-100">
              {milestone.title}
            </span>
          </div>

          <div
            className="flex flex-col gap-0.5 px-1.5 sm:px-2 py-1 rounded bg-slate-900/85 border border-slate-700/80"
            aria-label="RCI需要メーター"
          >
            {renderHorizontalRci('住', '住宅需要', rci.residential, '#22c55e')}
            {renderHorizontalRci('商', '商業需要', rci.commercial, '#38bdf8')}
            {renderHorizontalRci('工', '工業需要', rci.industrial, '#facc15')}
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto" role="tablist" aria-label="建設カテゴリ">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = activeTab === cat.id && (cat.id === 'inspect' ? activeTool === 'inspect' : true);
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-testid={`cat-tab-${cat.id}`}
                onClick={(e) => {
                  e.currentTarget.blur();
                  handleTabClick(cat.id);
                }}
                title={cat.label}
                className="relative min-h-10 sm:min-h-0 min-w-10 sm:min-w-0 px-2.5 sm:px-2 py-2 sm:py-1.5 rounded-md border flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer shrink-0"
                style={{
                  backgroundColor: isActive ? 'rgba(14, 165, 233, 0.25)' : 'rgba(36, 44, 56, 0.9)',
                  borderColor: isActive ? '#38bdf8' : 'rgba(71, 85, 105, 0.7)',
                  color: isActive ? '#ffffff' : '#cbd5e1',
                }}
              >
                <Icon className="w-4 h-4 shrink-0" style={{ color: cat.accent }} />
                <span className="hidden 2xl:inline">{cat.label}</span>
                {isActive && (
                  <span className="absolute left-1.5 right-1.5 -bottom-1 h-0.5 rounded-full bg-sky-400" />
                )}
              </button>
            );
          })}
        </div>

        <div className="hidden md:flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onChangeInfoView('normal')}
            aria-label="通常ビュー"
            title="通常ビュー"
            className="p-1.5 rounded border cursor-pointer transition-colors"
            style={{
              backgroundColor: infoView === 'normal' ? '#0284c7' : 'rgba(36, 44, 56, 0.9)',
              borderColor: infoView === 'normal' ? '#7dd3fc' : 'rgba(71, 85, 105, 0.7)',
              color: '#f8fafc',
            }}
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeInfoView('utility')}
            aria-label="電力・水道ビュー"
            title="電力・水道ビュー（地下配管X-Ray表示）"
            className="p-1.5 rounded border cursor-pointer transition-colors"
            style={{
              backgroundColor: infoView === 'utility' ? '#0284c7' : 'rgba(36, 44, 56, 0.9)',
              borderColor: infoView === 'utility' ? '#7dd3fc' : 'rgba(71, 85, 105, 0.7)',
              color: '#facc15',
            }}
          >
            <Zap className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeInfoView('traffic')}
            aria-label="渋滞・地価ビュー"
            title="渋滞・地価ビュー"
            className="p-1.5 rounded border cursor-pointer transition-colors"
            style={{
              backgroundColor: infoView === 'traffic' ? '#0284c7' : 'rgba(36, 44, 56, 0.9)',
              borderColor: infoView === 'traffic' ? '#7dd3fc' : 'rgba(71, 85, 105, 0.7)',
              color: '#4ade80',
            }}
          >
            <Car className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onChangeInfoView(infoView === 'underground' ? 'normal' : 'underground')}
            aria-label="地下ビュー"
            title="地下ビュー（地下鉄・トンネル透過）"
            className="p-1.5 rounded border cursor-pointer transition-colors"
            style={{
              backgroundColor: infoView === 'underground' ? '#7e22ce' : 'rgba(36, 44, 56, 0.9)',
              borderColor: infoView === 'underground' ? '#d8b4fe' : 'rgba(71, 85, 105, 0.7)',
              color: '#e9d5ff',
            }}
          >
            <Layers className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetCamera}
            aria-label="カメラリセット"
            title="カメラ位置リセット"
            className="p-1.5 rounded border cursor-pointer transition-colors"
            style={{
              backgroundColor: 'rgba(36, 44, 56, 0.9)',
              borderColor: 'rgba(71, 85, 105, 0.7)',
              color: '#cbd5e1',
            }}
          >
            <Compass className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
