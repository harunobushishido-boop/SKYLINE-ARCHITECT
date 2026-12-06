import React from 'react';
import { Banknote, Coins, Leaf, ShieldCheck, TrainFront, X } from 'lucide-react';
import { CityOrdinances, CityState, ZoneType } from '../sim/types';
import { DEFAULT_ORDINANCES, DEFAULT_TAX_RATES, LOAN_UNIT_AMOUNT, LOAN_UNIT_INTEREST } from '../sim/engine';

interface BudgetModalProps {
  city: CityState;
  onClose: () => void;
  onChangeTax: (sector: ZoneType, rate: number) => void;
  onToggleOrdinance: (key: keyof CityOrdinances) => void;
  onTakeLoan: () => void;
  onRepayLoan: () => void;
}

const TAX_SECTORS: Array<{ key: ZoneType; label: string; color: string }> = [
  { key: 'residential', label: '住宅税率', color: '#4ade80' },
  { key: 'commercial', label: '商業税率', color: '#38bdf8' },
  { key: 'industrial', label: '工業税率', color: '#facc15' },
];

const ORDINANCE_LIST: Array<{
  key: keyof CityOrdinances;
  title: string;
  desc: string;
  cost: number;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    key: 'freeTransit',
    title: '無料公共交通・市バス優遇',
    desc: '道路の渋滞を15%緩和し市民の幸福度を +6 上昇',
    cost: 25,
    icon: TrainFront,
  },
  {
    key: 'ecoConservation',
    title: '省エネ・エコ推進条例',
    desc: '電力・水道の消費を15%削減し公害発生を20%抑制',
    cost: 20,
    icon: Leaf,
  },
  {
    key: 'beautification',
    title: '街並み美化・防犯条例',
    desc: '市全体の地価を +8、幸福度を +5 引き上げる',
    cost: 30,
    icon: ShieldCheck,
  },
];

export const BudgetModal: React.FC<BudgetModalProps> = ({
  city,
  onClose,
  onChangeTax,
  onToggleOrdinance,
  onTakeLoan,
  onRepayLoan,
}) => {
  const taxRates = city.taxRates ?? DEFAULT_TAX_RATES;
  const ordinances = city.ordinances ?? DEFAULT_ORDINANCES;
  const loanBalance = city.loanBalance ?? 0;
  const loanInterest = loanBalance > 0 ? Math.round((loanBalance / LOAN_UNIT_AMOUNT) * LOAN_UNIT_INTEREST) : 0;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="予算・税率・都市条例"
      data-testid="budget-modal"
    >
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.98)',
          borderColor: 'rgba(56, 189, 248, 0.55)',
          color: '#f8fafc',
        }}
      >
        <div
          className="flex items-center justify-between px-5 py-3.5 border-b"
          style={{ backgroundColor: 'rgba(11, 18, 32, 0.95)', borderColor: 'rgba(71, 85, 105, 0.7)' }}
        >
          <div className="flex items-center gap-2.5">
            <Coins className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="text-base font-extrabold">{city.cityName} — 予算・税率・都市条例</h2>
              <p className="text-[11px] text-slate-400">税率の調整、条例の施行、市債の発行を行えます</p>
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

        <div className="p-5 space-y-5 max-h-[78vh] overflow-y-auto">
          {/* Daily Budget Overview */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/80">
              <div className="text-[11px] text-slate-400">日次税収</div>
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

          {/* Tax Rate Controls */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">区画別税率 (標準 9%)</h3>
              <span className="text-[11px] text-slate-400">低税率は需要と幸福度を押し上げ、高税率は税収を増やします</span>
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

          {/* City Ordinances */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-sky-300">都市条例</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {ORDINANCE_LIST.map((ord) => {
                const Icon = ord.icon;
                const enabled = ordinances[ord.key];
                return (
                  <button
                    key={ord.key}
                    type="button"
                    onClick={() => onToggleOrdinance(ord.key)}
                    aria-pressed={enabled}
                    className="p-3 rounded-xl border text-left flex flex-col justify-between gap-2 transition-colors cursor-pointer"
                    style={{
                      backgroundColor: enabled ? 'rgba(14, 165, 233, 0.22)' : 'rgba(15, 23, 42, 0.85)',
                      borderColor: enabled ? '#38bdf8' : 'rgba(71, 85, 105, 0.75)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Icon className="w-4 h-4 text-sky-300 shrink-0" />
                        <span className="text-xs font-bold text-white">{ord.title}</span>
                      </div>
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-extrabold shrink-0"
                        style={{
                          backgroundColor: enabled ? '#0284c7' : '#1e293b',
                          color: enabled ? '#ffffff' : '#94a3b8',
                        }}
                      >
                        {enabled ? '施行中' : '停止'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-relaxed">{ord.desc}</p>
                    <div className="text-[11px] font-semibold text-amber-300 tabular-nums">
                      維持費: ${ord.cost}/日
                    </div>
                  </button>
                );
              })}
            </div>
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
