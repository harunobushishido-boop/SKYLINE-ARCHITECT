import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Banknote,
  BookOpen,
  Coins,
  Droplets,
  Globe2,
  Megaphone,
  Plane,
  RefreshCw,
  Sparkles,
  TrainFront,
  Users,
  X,
} from 'lucide-react';
import {
  BROCHURE_COST,
  BROCHURE_UNLOCK_POSTCARDS,
  HELI_FLIGHT_COST,
  SISTER_CITY_COST,
} from '../sim/constants';
import {
  ALL_ORDINANCE_KEYS,
  ORDINANCE_CATALOG,
} from '../sim/systems12';
import { CityOrdinances, CityState, OrdinanceKey, StructureType, ZoneType } from '../sim/types';
import {
  BulkUpgradePreview,
  DEFAULT_ORDINANCES,
  DEFAULT_TAX_RATES,
  LOAN_UNIT_AMOUNT,
  LOAN_UNIT_INTEREST,
} from '../sim/engine';

interface BudgetModalProps {
  city: CityState;
  bulkUpgradePreview: BulkUpgradePreview;
  onClose: () => void;
  onChangeTax: (sector: ZoneType, rate: number) => void;
  onToggleOrdinance: (key: keyof CityOrdinances) => void;
  onHoldHearing: (key: OrdinanceKey) => void;
  onRepealAndReplace: (oldKey: OrdinanceKey, newKey: OrdinanceKey) => void;
  onDistributeBrochure: () => void;
  onFormSisterCity: () => void;
  onBookNightHeli: (specialFireworks: boolean) => void;
  onTakeLoan: () => void;
  onRepayLoan: () => void;
  onBulkUpgrade: (targetStructure?: StructureType) => void;
}

const TAX_SECTORS: Array<{ key: ZoneType; label: string; color: string }> = [
  { key: 'residential', label: '住宅税率', color: '#4ade80' },
  { key: 'commercial', label: '商業税率', color: '#38bdf8' },
  { key: 'industrial', label: '工業税率', color: '#facc15' },
];

export const BudgetModal: React.FC<BudgetModalProps> = ({
  city,
  bulkUpgradePreview,
  onClose,
  onChangeTax,
  onToggleOrdinance,
  onHoldHearing,
  onRepealAndReplace,
  onDistributeBrochure,
  onFormSisterCity,
  onBookNightHeli,
  onTakeLoan,
  onRepayLoan,
  onBulkUpgrade,
}) => {
  const taxRates = city.taxRates ?? DEFAULT_TAX_RATES;
  const ordinances = city.ordinances ?? DEFAULT_ORDINANCES;
  const pool = city.activeOrdinancePool ?? ['freeTransit', 'ecoConservation', 'beautification'];
  const reservePool = ALL_ORDINANCE_KEYS.filter((k) => !pool.includes(k));
  const [replacementChoice, setReplacementChoice] = useState<Partial<Record<OrdinanceKey, OrdinanceKey>>>({});

  const loanBalance = city.loanBalance ?? 0;
  const loanInterest = loanBalance > 0 ? Math.round((loanBalance / LOAN_UNIT_AMOUNT) * LOAN_UNIT_INTEREST) : 0;
  const canAffordAllBulk = bulkUpgradePreview.count > 0 && city.funds >= bulkUpgradePreview.totalCost;
  const breakdown = city.metrics.incomeBreakdown;

  const getOrdIcon = (key: OrdinanceKey) => {
    if (key === 'freeTransit') return TrainFront;
    if (key === 'waterSaving') return Droplets;
    if (key === 'nightTourism') return Sparkles;
    return BookOpen;
  };

  const postcards = city.weddingPostcardCount ?? 0;
  const canBrochure = postcards >= BROCHURE_UNLOCK_POSTCARDS && city.funds >= BROCHURE_COST;
  const sisterCities = city.sisterCities ?? [];
  const hasTaxPenalty = (city.election?.taxPenaltyDaysRemaining ?? 0) > 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.74)' }}
      role="dialog"
      aria-modal="true"
      aria-label="予算・税率・条例・観光施策"
      data-testid="budget-modal"
    >
      <div
        className="w-full max-w-3xl rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.98)',
          borderColor: 'rgba(56, 189, 248, 0.55)',
          color: '#f8fafc',
        }}
      >
        <div
          className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b"
          style={{ backgroundColor: 'rgba(11, 18, 32, 0.95)', borderColor: 'rgba(71, 85, 105, 0.7)' }}
        >
          <div className="flex items-center gap-2.5">
            <Coins className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="text-sm sm:text-base font-extrabold">{city.cityName} — 予算・条例公聴会・観光外交</h2>
              <p className="text-[11px] text-slate-400">
                税収内訳、市民公聴会による条例調整、姉妹都市・夜間遊覧フライトを管理します
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="予算メニューを閉じる"
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Challenge Bankruptcy / Election Tax Penalty Alert */}
          {(hasTaxPenalty || (city.gameMode === 'challenge' && (city.negativeFundsDays ?? 0) > 0)) && (
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-400/60 flex flex-wrap items-center gap-2 text-xs text-red-100 font-bold">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              {hasTaxPenalty && (
                <span>前回の市長選挙で支持率50%未満のため税収半減中（残り {city.election.taxPenaltyDaysRemaining}日）</span>
              )}
              {city.gameMode === 'challenge' && (city.negativeFundsDays ?? 0) > 0 && (
                <span>資金赤字継続中: {city.negativeFundsDays} / 3日で破産終了</span>
              )}
            </div>
          )}

          {/* Daily Budget Overview + Income Breakdown */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/80">
                <div className="text-[11px] text-slate-400">日次総収入</div>
                <div className="text-base font-extrabold tabular-nums text-emerald-400 mt-0.5">
                  +${city.metrics.dailyTaxIncome.toLocaleString()}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/80">
                <div className="text-[11px] text-slate-400">維持費・条例・利子</div>
                <div className="text-base font-extrabold tabular-nums text-amber-300 mt-0.5">
                  -${city.metrics.dailyUpkeep.toLocaleString()}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/80">
                <div className="text-[11px] text-slate-400">1日あたり純収支</div>
                <div
                  className="text-base font-extrabold tabular-nums mt-0.5"
                  style={{ color: city.metrics.dailyNetIncome >= 0 ? '#4ade80' : '#f87171' }}
                >
                  {city.metrics.dailyNetIncome >= 0 ? '+' : '-'}$
                  {Math.abs(city.metrics.dailyNetIncome).toLocaleString()}
                </div>
              </div>
            </div>

            {/* Income Breakdown Grid (§12.5) */}
            <div
              data-testid="income-breakdown-panel"
              className="p-3 rounded-xl bg-slate-900/80 border border-slate-700/80 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-[11px] tabular-nums"
            >
              <div>
                <div className="text-slate-400">区画税収</div>
                <div className="font-extrabold text-emerald-300">+${breakdown.tax.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-slate-400">水上バス</div>
                <div className="font-extrabold text-sky-300">+${breakdown.waterbusFares.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-slate-400">航空・ヘリ</div>
                <div className="font-extrabold text-indigo-300">+${breakdown.airHeliFares.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-slate-400">港湾・観光</div>
                <div className="font-extrabold text-pink-300">+${breakdown.sightseeingRevenue.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-slate-400">漁港水揚げ</div>
                <div className="font-extrabold text-amber-300">+${breakdown.fishingHarbor.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-slate-400">施設入場 / 提携+{breakdown.sisterCityBonusPct}%</div>
                <div className="font-extrabold text-teal-300">+${breakdown.landmarkTickets.toLocaleString()}</div>
              </div>
            </div>
          </div>

          {/* Tax Rate Controls */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">区画別税率 (標準 9%)</h3>
              <span className="text-[11px] text-slate-400">低税率は支持率と成長を押し上げます</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {TAX_SECTORS.map((sec) => {
                const rate = taxRates[sec.key];
                return (
                  <div
                    key={sec.key}
                    className="p-3 rounded-xl bg-slate-900/85 border border-slate-700/80 flex flex-col gap-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold" style={{ color: sec.color }}>
                        {sec.label}
                      </span>
                      <span
                        data-testid={`tax-rate-${sec.key}`}
                        className="text-sm font-extrabold tabular-nums text-white"
                      >
                        {rate}%
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onChangeTax(sec.key, rate - 1)}
                        disabled={rate <= 5}
                        aria-label={`${sec.label}を下げる`}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-600 text-xs font-bold cursor-pointer"
                      >
                        -
                      </button>
                      <input
                        type="range"
                        min={5}
                        max={18}
                        value={rate}
                        aria-label={`${sec.label}スライダー`}
                        onChange={(e) => onChangeTax(sec.key, Number(e.target.value))}
                        className="flex-1 accent-sky-400 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => onChangeTax(sec.key, rate + 1)}
                        disabled={rate >= 18}
                        aria-label={`${sec.label}を上げる`}
                        className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-600 text-xs font-bold cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* City Ordinances & Public Hearings (§12.7) */}
          <section className="space-y-2.5" data-testid="ordinances-section">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">
                都市条例 ＆ 市民公聴会
              </h3>
              <span className="text-[11px] text-slate-400">
                公聴会で反対多数になると効果0.5×（撤回して別条例へ差し替え可能・同日再制定不可）
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {pool.map((key) => {
                const ord = ORDINANCE_CATALOG[key];
                const Icon = getOrdIcon(key);
                const enabled = ordinances[key];
                const hearing = city.ordinanceHearings?.[key];
                const repealedToday = city.ordinanceRepealedDay?.[key] === city.day;
                const replaceTarget = replacementChoice[key] ?? reservePool[0] ?? 'waterSaving';

                return (
                  <div
                    key={key}
                    data-testid={`ordinance-card-${key}`}
                    className="p-3 rounded-xl border flex flex-col justify-between gap-2.5"
                    style={{
                      backgroundColor: enabled ? 'rgba(14, 165, 233, 0.16)' : 'rgba(15, 23, 42, 0.85)',
                      borderColor:
                        hearing && hearing.opposed > hearing.inFavor
                          ? 'rgba(248, 113, 113, 0.7)'
                          : enabled
                            ? '#38bdf8'
                            : 'rgba(71, 85, 105, 0.75)',
                    }}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Icon className="w-4 h-4 text-sky-300 shrink-0" />
                          <span className="text-xs font-bold text-white">{ord.label}</span>
                        </div>
                        <button
                          type="button"
                          data-testid={`toggle-ordinance-${key}`}
                          onClick={() => onToggleOrdinance(key)}
                          aria-pressed={enabled}
                          className="px-2 py-0.5 rounded text-[10px] font-extrabold shrink-0 cursor-pointer"
                          style={{
                            backgroundColor: enabled ? '#0284c7' : '#1e293b',
                            color: enabled ? '#ffffff' : '#94a3b8',
                            border: '1px solid rgba(148,163,184,0.45)',
                          }}
                        >
                          {enabled ? '施行中' : '停止'}
                        </button>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{ord.desc}</p>
                      <div className="flex items-center justify-between text-[10.5px] tabular-nums">
                        <span className="font-semibold text-amber-300">維持費: ${ord.upkeep}/日</span>
                        {repealedToday && (
                          <span className="text-rose-300 font-bold">本日撤回済(翌日可)</span>
                        )}
                      </div>
                    </div>

                    {hearing && (
                      <div
                        data-testid={`hearing-result-${key}`}
                        className="p-2 rounded-lg bg-slate-900/90 border border-slate-700/80 text-[10.5px] space-y-1 tabular-nums"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-emerald-300 font-bold">賛成 {hearing.inFavor}</span>
                          <span className="text-rose-300 font-bold">反対 {hearing.opposed}</span>
                          <span
                            className="px-1.5 py-px rounded font-extrabold"
                            style={{
                              backgroundColor: hearing.effectMultiplier < 1 ? '#7f1d1d' : '#065f46',
                              color: '#ffffff',
                            }}
                          >
                            効果 {hearing.effectMultiplier}×
                          </span>
                        </div>
                      </div>
                    )}

                    <div className="space-y-1.5 pt-1 border-t border-slate-700/70">
                      <button
                        type="button"
                        data-testid={`hold-hearing-${key}`}
                        onClick={() => onHoldHearing(key)}
                        className="w-full py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-bold text-sky-200 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Megaphone className="w-3 h-3" />
                        <span>公聴会を開く</span>
                      </button>

                      {hearing?.canRepeal && reservePool.length > 0 && (
                        <div className="flex items-center gap-1" data-testid={`repeal-panel-${key}`}>
                          <select
                            aria-label="代替条例を選択"
                            value={replaceTarget}
                            onChange={(e) =>
                              setReplacementChoice((prev) => ({
                                ...prev,
                                [key]: e.target.value as OrdinanceKey,
                              }))
                            }
                            className="flex-1 min-w-0 px-1.5 py-1 rounded bg-slate-950 border border-slate-600 text-[10.5px] text-slate-100"
                          >
                            {reservePool.map((rk) => (
                              <option key={rk} value={rk}>
                                {ORDINANCE_CATALOG[rk].label}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            data-testid={`repeal-replace-${key}`}
                            onClick={() => onRepealAndReplace(key, replaceTarget)}
                            className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 text-[10.5px] font-extrabold text-white flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                            撤回・切替
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Tourism, Sister Cities & Night Helicopter (§12.6) */}
          <section
            data-testid="tourism-programs-section"
            className="p-3.5 rounded-xl bg-sky-950/35 border border-sky-500/45 space-y-3"
          >
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <Globe2 className="w-4 h-4" />
              観光外交 · パンフレット · 夜の観覧飛行便
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {/* Wedding Tourism Brochure */}
              <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-700 flex flex-col justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-pink-200">観光パンフレット発行</div>
                  <div className="text-[10.5px] text-slate-300 mt-0.5">
                    絵葉書 {postcards}/{BROCHURE_UNLOCK_POSTCARDS}枚 · 発行済 {city.brochuresDistributed ?? 0}回（観光収入 +10%/回）
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="issue-brochure-btn"
                  disabled={!canBrochure}
                  onClick={onDistributeBrochure}
                  className="w-full py-1.5 px-2.5 rounded text-xs font-bold bg-pink-600 hover:bg-pink-500 disabled:bg-slate-700 disabled:opacity-50 text-white cursor-pointer"
                >
                  パンフレット配布 (${BROCHURE_COST})
                </button>
              </div>

              {/* Sister City */}
              <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-700 flex flex-col justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-emerald-200 flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" />
                    姉妹都市提携 ({sisterCities.length}都市)
                  </div>
                  <div className="text-[10.5px] text-slate-300 mt-0.5">
                    1都市ごとに観光収入+12%・人口成長+12% &amp; 交換留学生が街を巡回
                  </div>
                  {sisterCities.length > 0 && (
                    <div className="text-[10px] text-sky-300 truncate mt-0.5">
                      提携先: {sisterCities.map((s) => s.name).join(' / ')}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  data-testid="form-sister-city-btn"
                  disabled={city.funds < SISTER_CITY_COST || sisterCities.length >= 5}
                  onClick={onFormSisterCity}
                  className="w-full py-1.5 px-2.5 rounded text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-700 disabled:opacity-50 text-white cursor-pointer"
                >
                  {sisterCities.length >= 5
                    ? '全提携都市と調印済み'
                    : `姉妹都市を提携 ($${SISTER_CITY_COST.toLocaleString()})`}
                </button>
              </div>

              {/* Night Helicopter Tours */}
              <div className="p-2.5 rounded-lg bg-slate-900/90 border border-slate-700 flex flex-col justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-amber-200 flex items-center gap-1">
                    <Plane className="w-3.5 h-3.5" />
                    夜の観覧飛行便
                  </div>
                  <div className="text-[10.5px] text-slate-300 mt-0.5">
                    稼働ヘリポートから夜間遊覧運航（幸福+12%、花火大会特別便は+20%）
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    data-testid="book-night-heli-btn"
                    onClick={() => onBookNightHeli(false)}
                    className="w-full py-1 px-2 rounded text-[11px] font-bold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                  >
                    夜間遊覧便を運行 (${HELI_FLIGHT_COST})
                  </button>
                  <button
                    type="button"
                    data-testid="book-fireworks-heli-btn"
                    disabled={!city.fireworksTonight}
                    onClick={() => onBookNightHeli(true)}
                    className="w-full py-1 px-2 rounded text-[11px] font-bold bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 disabled:opacity-50 text-white cursor-pointer"
                  >
                    {city.fireworksTonight ? `花火特別遊覧便 ($${HELI_FLIGHT_COST + 300})` : '花火大会の夜のみ実施'}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Bulk Facility Upgrade Section */}
          <section
            data-testid="bulk-upgrade-section"
            className="p-3.5 rounded-xl bg-emerald-950/35 border border-emerald-500/45 space-y-2.5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <ArrowUpCircle className="w-4 h-4" />
                  施設の一括アップグレード
                </h3>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  {bulkUpgradePreview.count > 0
                    ? `強化可能な施設が ${bulkUpgradePreview.count} 件あります（合計費用 $${bulkUpgradePreview.totalCost.toLocaleString()}）`
                    : '現在アップグレード可能な施設はありません（すべてLv.3到達済み）'}
                </p>
              </div>
              <button
                type="button"
                data-testid="bulk-upgrade-all-btn"
                onClick={() => onBulkUpgrade()}
                disabled={!canAffordAllBulk}
                className="px-3.5 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                style={{
                  backgroundColor: canAffordAllBulk ? '#059669' : '#334155',
                  color: '#ffffff',
                  border: canAffordAllBulk ? '1px solid #34d399' : '1px solid #475569',
                }}
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                すべて一括LvUP ({bulkUpgradePreview.count}件 · ${bulkUpgradePreview.totalCost.toLocaleString()})
              </button>
            </div>

            {bulkUpgradePreview.groups.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {bulkUpgradePreview.groups.map((grp) => {
                  const canAffordType = city.funds >= grp.totalCost;
                  return (
                    <button
                      key={grp.structure}
                      type="button"
                      data-testid={`bulk-upgrade-type-${grp.structure}`}
                      onClick={() => onBulkUpgrade(grp.structure)}
                      disabled={!canAffordType}
                      className="px-2.5 py-2 rounded-lg border text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      style={{
                        backgroundColor: 'rgba(15, 23, 42, 0.9)',
                        borderColor: canAffordType ? 'rgba(52, 211, 153, 0.55)' : 'rgba(71, 85, 105, 0.7)',
                      }}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-100 truncate">{grp.name}</div>
                        <div className="text-[10px] text-slate-400">{grp.count}件を次のLvへ</div>
                      </div>
                      <span className="font-extrabold tabular-nums text-emerald-300 shrink-0">
                        ${grp.totalCost.toLocaleString()}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Municipal Loan */}
          <section className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-700/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Banknote className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <div className="text-xs font-bold text-white">
                  市債・緊急融資（現在の残高: ${loanBalance.toLocaleString()} / 上限 $30,000）
                </div>
                <div className="text-[11px] text-slate-400">
                  1口 $10,000 借入可能 · 利子負担 ${loanInterest}/日
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onTakeLoan}
                disabled={loanBalance >= LOAN_UNIT_AMOUNT * 3}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white cursor-pointer"
              >
                +$10,000 借入
              </button>
              <button
                type="button"
                onClick={onRepayLoan}
                disabled={loanBalance < LOAN_UNIT_AMOUNT || city.funds < LOAN_UNIT_AMOUNT}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-600 text-slate-200 cursor-pointer"
              >
                -$10,000 返済
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
