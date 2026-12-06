import React from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Droplets,
  Hammer,
  Smile,
  TrendingUp,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { TileInspectorInfo } from '../sim/types';

interface BuildingInspectorProps {
  info: TileInspectorInfo;
  funds: number;
  onClose: () => void;
  onUpgradeFacility: (x: number, z: number) => void;
  onBulldoze: (x: number, z: number) => void;
}

export const BuildingInspector: React.FC<BuildingInspectorProps> = ({
  info,
  funds,
  onClose,
  onUpgradeFacility,
  onBulldoze,
}) => {
  const canAffordUpgrade = info.upgradeCost !== null && funds >= info.upgradeCost;

  return (
    <aside
      aria-label="建物詳細インスペクター"
      data-testid="building-inspector"
      className="pointer-events-auto w-72 rounded-lg border shadow-2xl overflow-hidden"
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
          <h2 className="text-sm font-extrabold text-white mt-0.5">{info.title}</h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="インスペクターを閉じる"
          className="p-1 rounded hover:bg-slate-700 text-slate-300 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-3 space-y-2.5 text-xs max-h-[calc(100vh-140px)] overflow-y-auto">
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

        {/* Money-based Facility Upgrade Card */}
        {info.upgradeCost !== null && info.upgradeBenefit && !info.ruined && (
          <div className="p-2.5 rounded-lg bg-emerald-950/45 border border-emerald-500/50 space-y-1.5">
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

        <div className="grid grid-cols-2 gap-2">
          <div
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border"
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
            <Zap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="font-semibold">
              {!info.requiresPower ? '電力 不要' : info.hasPower ? '電力 正常' : '電力 不足'}
            </span>
          </div>
          <div
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border"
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
            <Droplets className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="font-semibold">
              {!info.requiresWater ? '水道 不要' : info.hasWater ? '水道 正常' : '水道 不足'}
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
          {(info.categoryLabel === '交通インフラ' || info.categoryLabel === '立体交通インフラ') && (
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
