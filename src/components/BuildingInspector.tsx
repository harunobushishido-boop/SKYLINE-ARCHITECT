import React from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Combine,
  Droplets,
  Frown,
  Hammer,
  Layers,
  Lightbulb,
  Smile,
  TramFront,
  Trash2,
  TrendingUp,
  Users,
  Waves,
  X,
  Zap,
} from 'lucide-react';
import { StructureType, TileInspectorInfo } from '../sim/types';

interface BuildingInspectorProps {
  info: TileInspectorInfo;
  funds: number;
  sameTypeUpgradePreview: { count: number; totalCost: number } | null;
  mergeNeighborTarget?: { x: number; z: number } | null;
  onClose: () => void;
  onUpgradeFacility: (x: number, z: number) => void;
  onBulkUpgradeSameType: (structure: StructureType) => void;
  onQuickHorizontalMerge?: (bx: number, bz: number) => void;
  onBulldoze: (x: number, z: number) => void;
}

export const BuildingInspector: React.FC<BuildingInspectorProps> = ({
  info,
  funds,
  sameTypeUpgradePreview,
  mergeNeighborTarget = null,
  onClose,
  onUpgradeFacility,
  onBulkUpgradeSameType,
  onQuickHorizontalMerge,
  onBulldoze,
}) => {
  const canAffordUpgrade = info.upgradeCost !== null && funds >= info.upgradeCost;
  const showSameTypeBulk =
    sameTypeUpgradePreview !== null &&
    (info.upgradeCost === null ? sameTypeUpgradePreview.count >= 1 : sameTypeUpgradePreview.count >= 2);
  const canAffordBulkSame =
    sameTypeUpgradePreview !== null && funds >= sameTypeUpgradePreview.totalCost;

  return (
    <aside
      aria-label="建物詳細インスペクター"
      data-testid="building-inspector"
      className="pointer-events-auto w-[calc(100vw-24px)] sm:w-76 rounded-lg border shadow-2xl overflow-hidden"
      style={{
        backgroundColor: 'rgba(24, 30, 39, 0.96)',
        borderColor: 'rgba(250, 204, 21, 0.65)',
        color: '#f8fafc',
      }}
    >
      {/* Header */}
      <div
        className="flex items-start justify-between px-3.5 py-2.5 border-b"
        style={{ backgroundColor: 'rgba(18, 24, 32, 0.95)', borderColor: 'rgba(71, 85, 105, 0.7)' }}
      >
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
            {info.categoryLabel} · {info.subtitle}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
            <h2 className="text-sm font-extrabold text-white">{info.title}</h2>
            {info.mergedSpan && (
              <span
                data-testid="inspector-merged-badge"
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-sky-500/25 border border-sky-400/60 text-[10px] font-extrabold text-sky-200"
              >
                <Layers className="w-2.5 h-2.5" />
                {info.mergedSpan} 合体
              </span>
            )}
            {info.hasCanal && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/60 text-[10px] font-extrabold text-cyan-200">
                <Waves className="w-2.5 h-2.5" />
                運河
              </span>
            )}
            {info.hasSubwayTunnel && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-purple-500/25 border border-purple-400/60 text-[10px] font-extrabold text-purple-200">
                <TramFront className="w-2.5 h-2.5" />
                地下鉄接続
              </span>
            )}
            {info.isBridgeLightUp && (
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/60 text-[10px] font-extrabold text-amber-200">
                <Lightbulb className="w-2.5 h-2.5" />
                ライトアップ済
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="インスペクターを閉じる"
          className="min-w-10 min-h-10 sm:min-w-0 sm:min-h-0 p-1.5 sm:p-1 rounded hover:bg-slate-700 text-slate-300 flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-3 space-y-2.5 text-xs max-h-[42vh] sm:max-h-[calc(100vh-140px)] overflow-y-auto">
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2 rounded bg-slate-900/80 border border-slate-700/80">
            <div className="text-[10px] text-slate-400">建物レベル</div>
            <div className="font-bold text-sm tabular-nums text-sky-300" data-testid="inspector-level">
              {info.level > 0 ? `Lv.${info.level} / ${info.maxLevel}` : '—'}
            </div>
          </div>
          <div className="p-2 rounded bg-slate-900/80 border border-slate-700/80">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Users className="w-3 h-3 text-emerald-400" />
              {info.occupantLabel}
            </div>
            <div className="font-bold text-sm tabular-nums text-white">
              {info.occupants > 0 ? `${info.occupants} 人` : '—'}
            </div>
          </div>
        </div>

        {info.performanceText && (
          <div className="px-2.5 py-1.5 rounded bg-sky-950/60 border border-sky-500/40 text-[11px] font-bold text-sky-200">
            {info.performanceText}
          </div>
        )}

        {mergeNeighborTarget && onQuickHorizontalMerge && !info.ruined && (
          <button
            type="button"
            data-testid="inspector-quick-merge-btn"
            onClick={() => onQuickHorizontalMerge(mergeNeighborTarget.x, mergeNeighborTarget.z)}
            className="w-full py-1.5 px-2.5 rounded-lg border font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: 'rgba(180, 83, 9, 0.85)',
              borderColor: '#fbbf24',
              color: '#fffbeb',
            }}
          >
            <Combine className="w-3.5 h-3.5" />
            <span>横の同種建物 ({mergeNeighborTarget.x + 1}, {mergeNeighborTarget.z + 1}) と2×1合体</span>
          </button>
        )}

        {/* Money-based Facility Upgrade Card */}
        {(info.upgradeCost !== null || showSameTypeBulk) && !info.ruined && (
          <div className="p-2.5 rounded-lg bg-emerald-950/45 border border-emerald-500/50 space-y-1.5">
            {info.upgradeCost !== null && info.upgradeBenefit && (
              <>
                <div className="text-[11px] font-semibold text-emerald-200">
                  強化効果: {info.upgradeBenefit}
                </div>
                <button
                  type="button"
                  data-testid="upgrade-facility-btn"
                  onClick={() => onUpgradeFacility(info.x, info.z)}
                  disabled={!canAffordUpgrade}
                  className="w-full py-1.5 px-2.5 rounded font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                  style={{
                    backgroundColor: canAffordUpgrade ? '#059669' : '#334155',
                    color: '#ffffff',
                    border: canAffordUpgrade ? '1px solid #34d399' : '1px solid #475569',
                  }}
                >
                  <ArrowUpCircle className="w-3.5 h-3.5" />
                  <span>
                    Lv.{info.level + 1} へアップグレード (${info.upgradeCost.toLocaleString()})
                  </span>
                </button>
              </>
            )}

            {showSameTypeBulk && sameTypeUpgradePreview && (
              <button
                type="button"
                data-testid="bulk-upgrade-same-btn"
                onClick={() => onBulkUpgradeSameType(info.structure)}
                disabled={!canAffordBulkSame}
                className="w-full py-1.5 px-2.5 rounded font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                style={{
                  backgroundColor: canAffordBulkSame ? 'rgba(2, 132, 199, 0.88)' : '#334155',
                  color: '#ffffff',
                  border: canAffordBulkSame ? '1px solid #7dd3fc' : '1px solid #475569',
                }}
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                <span>
                  同種を一括LvUP ({sameTypeUpgradePreview.count}件 · ${sameTypeUpgradePreview.totalCost.toLocaleString()})
                </span>
              </button>
            )}
          </div>
        )}

        {info.upgradeCost === null &&
          info.maxLevel === 3 &&
          info.level === 3 &&
          info.structure !== 'residential' &&
          info.structure !== 'commercial' &&
          info.structure !== 'industrial' && (
            <div className="px-2.5 py-1 rounded bg-amber-950/50 border border-amber-400/40 text-[11px] font-bold text-amber-200 text-center">
              最大レベル (Lv.3) 到達済み
            </div>
          )}

        {(info.structure === 'residential' ||
          info.structure === 'commercial' ||
          info.structure === 'industrial') &&
          info.maxLevel > 1 &&
          info.level > 0 &&
          info.level < info.maxLevel &&
          !info.ruined && (
            <div>
              <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                <span>改築・レベルアップ進捗</span>
                <span className="tabular-nums font-semibold">{info.upgradeProgress}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all"
                  style={{ width: `${info.upgradeProgress}%` }}
                />
              </div>
            </div>
          )}

        <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
          <div
            className="flex items-center gap-1 px-1.5 py-1.5 rounded border"
            style={{
              backgroundColor:
                !info.requiresPower || info.hasPower
                  ? 'rgba(16, 185, 129, 0.14)'
                  : 'rgba(239, 68, 68, 0.18)',
              borderColor:
                !info.requiresPower || info.hasPower
                  ? 'rgba(52, 211, 153, 0.45)'
                  : 'rgba(248, 113, 113, 0.55)',
            }}
          >
            <Zap className="w-3 h-3 text-amber-300 shrink-0" />
            <span className="font-semibold truncate">
              {!info.requiresPower ? '電力不要' : info.hasPower ? '電力OK' : '停電'}
            </span>
          </div>
          <div
            className="flex items-center gap-1 px-1.5 py-1.5 rounded border"
            style={{
              backgroundColor:
                !info.requiresWater || info.hasWater
                  ? 'rgba(14, 165, 233, 0.14)'
                  : 'rgba(239, 68, 68, 0.18)',
              borderColor:
                !info.requiresWater || info.hasWater
                  ? 'rgba(56, 189, 248, 0.45)'
                  : 'rgba(248, 113, 113, 0.55)',
            }}
          >
            <Droplets className="w-3 h-3 text-sky-400 shrink-0" />
            <span className="font-semibold truncate">
              {!info.requiresWater ? '水道不要' : info.hasWater ? '水道OK' : '断水'}
            </span>
          </div>
          <div
            data-testid="inspector-waste-badge"
            className="flex items-center gap-1 px-1.5 py-1.5 rounded border"
            style={{
              backgroundColor:
                !info.requiresWaste || info.hasWasteService
                  ? 'rgba(16, 185, 129, 0.14)'
                  : 'rgba(239, 68, 68, 0.22)',
              borderColor:
                !info.requiresWaste || info.hasWasteService
                  ? 'rgba(52, 211, 153, 0.45)'
                  : 'rgba(248, 113, 113, 0.65)',
            }}
          >
            <Trash2 className="w-3 h-3 text-orange-300 shrink-0" />
            <span className="font-semibold truncate">
              {!info.requiresWaste ? 'ごみ不要' : info.hasWasteService ? 'ごみOK' : 'ごみ溢'}
            </span>
          </div>
        </div>

        <div className="space-y-1.5 pt-1 border-t border-slate-700/80 tabular-nums">
          <div className="flex justify-between">
            <span className="text-slate-400 flex items-center gap-1">
              <Smile className="w-3.5 h-3.5 text-emerald-400" />
              幸福度
            </span>
            <span className="font-bold">{info.happiness}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400 flex items-center gap-1">
              <Frown className="w-3.5 h-3.5 text-rose-400" />
              住民不満度
            </span>
            <span
              data-testid="inspector-dissatisfaction"
              className="font-bold"
              style={{
                color:
                  info.dissatisfaction >= 55
                    ? '#f87171'
                    : info.dissatisfaction >= 35
                      ? '#facc15'
                      : '#cbd5e1',
              }}
            >
              {info.dissatisfaction}%
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
              周辺地価
            </span>
            <span className="font-bold">{info.landValue} / 100</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">騒音・汚染度</span>
            <span
              className="font-bold"
              style={{ color: info.pollution >= 30 ? '#f87171' : '#cbd5e1' }}
            >
              {info.pollution}%
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">地下水道管 / 送電線</span>
            <span className="font-bold">
              <span style={{ color: info.hasWaterPipe ? '#38bdf8' : '#94a3b8' }}>
                水道管:{info.hasWaterPipe ? '済' : '未'}
              </span>
              {' / '}
              <span style={{ color: info.hasPowerCable ? '#facc15' : '#94a3b8' }}>
                電線:{info.hasPowerCable ? '済' : '未'}
              </span>
            </span>
          </div>
          {(info.categoryLabel === '交通インフラ' ||
            info.categoryLabel === '立体交通インフラ' ||
            info.categoryLabel === '鉄道交通インフラ') && (
            <div className="flex justify-between">
              <span className="text-slate-400">交通量 / 渋滞</span>
              <span
                className="font-bold"
                style={{ color: info.congested ? '#f87171' : '#4ade80' }}
              >
                {info.trafficLoad}% {info.congested ? '(渋滞中)' : '(快適)'}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-slate-400">収支貢献 (日額)</span>
            <span
              className="font-bold"
              style={{ color: info.taxContribution >= info.upkeepCost ? '#4ade80' : '#fbbf24' }}
            >
              {info.taxContribution > 0
                ? `+$${info.taxContribution}`
                : info.upkeepCost > 0
                  ? `-$${info.upkeepCost}`
                  : '$0'}
            </span>
          </div>
        </div>

        <div className="p-2 rounded bg-slate-900/90 border border-slate-700/80 flex items-start gap-2 text-[11px] text-slate-200">
          {info.ruined ||
          (info.requiresPower && !info.hasPower) ||
          (info.requiresWater && !info.hasWater) ||
          (info.requiresWaste && !info.hasWasteService) ||
          info.congested ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <span>{info.environmentVerdict}</span>
        </div>

        <button
          type="button"
          onClick={() => onBulldoze(info.x, info.z)}
          className="w-full py-1.5 rounded border border-red-500/50 bg-red-950/60 hover:bg-red-900/70 text-red-200 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Hammer className="w-3.5 h-3.5" />
          この施設・区画を撤去
        </button>
      </div>
    </aside>
  );
};
