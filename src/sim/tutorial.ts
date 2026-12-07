import { CityState, ToolId } from './types';

export type TutorialStepId =
  | 'roads'
  | 'lifelines'
  | 'zones'
  | 'growth'
  | 'advanced'
  | 'complete';

export interface TutorialStepSpec {
  id: TutorialStepId;
  stepNumber: number;
  title: string;
  description: string;
  checklistLabel: string;
  actionLabel?: string;
  recommendedTool?: ToolId;
  recommendedSpeed?: 1 | 2;
}

export const TUTORIAL_STORAGE_KEY = 'skyline_architect_tutorial_done_v1';

export const TUTORIAL_STEPS: TutorialStepSpec[] = [
  {
    id: 'roads',
    stepNumber: 1,
    title: 'まずは道路を敷設しよう',
    description:
      '下の「道路・鉄道」から一般道路を選び、地図をドラッグ（または始点→終点を2回クリック/タップ）して3マス以上の道を引きましょう。',
    checklistLabel: '道路を3マス以上敷設する',
    actionLabel: '道路ツールを選ぶ',
    recommendedTool: 'road',
  },
  {
    id: 'lifelines',
    stepNumber: 2,
    title: '電気・水道・ごみ処理を揃えよう',
    description:
      '「電気・水道・衛生」タブから発電施設・給水塔・ごみ処理場を1つずつ道路沿いに配置しましょう。ごみ処理が不足すると不満度が上がり廃墟化します。',
    checklistLabel: '発電・給水・ごみ処理の3つを揃える',
    actionLabel: '発電・インフラを見る',
    recommendedTool: 'wind_turbine',
  },
  {
    id: 'zones',
    stepNumber: 3,
    title: '住宅・商業・工業区画を塗ろう',
    description:
      '「区画」タブの住宅・商業・工業区画を道路沿いにドラッグで指定しましょう。道路の「配管同時 ON」なら電気・水道も自動接続されます。',
    checklistLabel: '区画を4マス以上指定する',
    actionLabel: '住宅区画を選ぶ',
    recommendedTool: 'zone_residential',
  },
  {
    id: 'growth',
    stepNumber: 4,
    title: '時間を進めて住民を迎えよう',
    description:
      '画面左下の「2x / 3x」ボタンで時間を進めると建物が建ち、車が家や職場・駐車場を往復します。人口10人以上を目指しましょう！',
    checklistLabel: '人口を10人以上にする',
    actionLabel: '2倍速で進める',
    recommendedSpeed: 2,
  },
  {
    id: 'advanced',
    stepNumber: 5,
    title: '合体・鉄道・一括アップグレード',
    description:
      '満足度が高いと2×2の大型ビルや病院へ自動合体！さらに線路と駅で電車を走らせたり、「予算・条例」から一括アップグレードもできます。',
    checklistLabel: '施設追加（公園/駐車場/病院/駅）またはLvUPする',
    actionLabel: '鉄道駅を見る',
    recommendedTool: 'train_station',
  },
  {
    id: 'complete',
    stepNumber: 6,
    title: '市長チュートリアル完了！',
    description:
      '基本操作は完璧です！右上の「？」からいつでも見直せるほか、スマホでは画面右の「移動中/建設中」切替や拡大・回転ボタンが便利です。',
    checklistLabel: '素晴らしい都市づくりを始めましょう',
  },
];

export interface TutorialProgress {
  roadCount: number;
  hasPower: boolean;
  hasWater: boolean;
  hasWaste: boolean;
  zonedCount: number;
  population: number;
  hasAdvancedFeature: boolean;
  completedStepFlags: Record<TutorialStepId, boolean>;
  suggestedStepIndex: number;
}

export function computeTutorialProgress(city: CityState): TutorialProgress {
  let roadCount = 0;
  let zonedCount = 0;
  let hasAdvancedFeature = false;

  for (let z = 0; z < city.grid.length; z++) {
    const row = city.grid[z];
    for (let x = 0; x < row.length; x++) {
      const t = row[x];
      if (t.structure === 'road' || t.elevatedRoad !== null) {
        roadCount++;
      }
      if (t.zone !== null) {
        zonedCount++;
      }
      if (
        t.merged !== null ||
        t.level >= 2 ||
        t.hasRail ||
        t.structure === 'train_station' ||
        t.structure === 'hospital' ||
        t.structure === 'parking_lot' ||
        t.structure === 'parking_plaza' ||
        t.structure === 'park_small' ||
        t.structure === 'fountain_plaza' ||
        t.structure === 'school'
      ) {
        hasAdvancedFeature = true;
      }
    }
  }

  const hasPower = city.metrics.powerProduced > 0;
  const hasWater = city.metrics.waterProduced > 0;
  const hasWaste = city.metrics.wasteCapacity > 0;
  const population = city.metrics.population;

  const completedStepFlags: Record<TutorialStepId, boolean> = {
    roads: roadCount >= 3,
    lifelines: hasPower && hasWater && hasWaste,
    zones: zonedCount >= 4,
    growth: population >= 10,
    advanced: hasAdvancedFeature,
    complete: roadCount >= 3 && hasPower && hasWater && hasWaste && zonedCount >= 4 && population >= 10 && hasAdvancedFeature,
  };

  let suggestedStepIndex = TUTORIAL_STEPS.length - 1;
  for (let i = 0; i < TUTORIAL_STEPS.length - 1; i++) {
    if (!completedStepFlags[TUTORIAL_STEPS[i].id]) {
      suggestedStepIndex = i;
      break;
    }
  }

  return {
    roadCount,
    hasPower,
    hasWater,
    hasWaste,
    zonedCount,
    population,
    hasAdvancedFeature,
    completedStepFlags,
    suggestedStepIndex,
  };
}
