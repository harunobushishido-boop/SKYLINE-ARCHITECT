import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudRain,
  CloudSun,
  Droplets,
  Edit3,
  FastForward,
  Frown,
  Meh,
  Pause,
  Play,
  Smile,
  Snowflake,
  Sun,
  ThumbsUp,
  Trash2,
  Users,
  Vote,
  Zap,
} from 'lucide-react';
import { ROUND_DAYS } from '../sim/constants';
import { getWeatherLabel } from '../sim/systems12';
import { CityState, SimSpeed } from '../sim/types';

interface BottomStatusBarProps {
  city: CityState;
  speed: SimSpeed;
  lastSavedAt: number | null;
  onChangeSpeed: (speed: SimSpeed) => void;
  onRenameCity: (name: string) => void;
}

function formatDateAndSeason(day: number): { dateStr: string; season: string; temp: number; isWinter: boolean; isSummer: boolean } {
  const year = 2026 + Math.floor((day - 1) / 360);
  const dayOfYear = (day - 1) % 360;
  const month = Math.floor(dayOfYear / 30) + 1;
  const d = (dayOfYear % 30) + 1;
  const season = month >= 3 && month <= 5 ? '春' : month >= 6 && month <= 8 ? '夏' : month >= 9 && month <= 11 ? '秋' : '冬';
  const temp = season === '夏' ? 26 : season === '春' ? 20 : season === '秋' ? 17 : 7;
  return {
    dateStr: `${year}年 ${month}月 ${d}日`,
    season,
    temp,
    isWinter: season === '冬',
    isSummer: season === '夏',
  };
}

export const BottomStatusBar: React.FC<BottomStatusBarProps> = ({
  city,
  speed,
  lastSavedAt,
  onChangeSpeed,
  onRenameCity,
}) => {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(city.cityName);

  useEffect(() => {
    setDraftName(city.cityName);
  }, [city.cityName]);

  const commitName = () => {
    const trimmed = draftName.trim();
    if (trimmed) onRenameCity(trimmed);
    else setDraftName(city.cityName);
    setEditing(false);
  };

  const { metrics } = city;
  const netSign = metrics.dailyNetIncome >= 0 ? '+' : '-';
  const powerOk = metrics.powerProduced >= metrics.powerConsumed || metrics.powerConsumed === 0;
  const waterOk = metrics.waterProduced >= metrics.waterConsumed || metrics.waterConsumed === 0;
  const wasteOk = metrics.wasteProduced === 0 || metrics.wasteCapacity >= metrics.wasteProduced;
  const { dateStr, season, temp, isWinter, isSummer } = formatDateAndSeason(city.day);

  const moodIndex = metrics.happiness >= 75 ? 3 : metrics.happiness >= 55 ? 2 : metrics.happiness >= 35 ? 1 : 0;
  const weather = city.weather?.current ?? 'clear';
  const weatherLabel = getWeatherLabel(weather);
  const electionDaysLeft = Math.max(0, (city.election?.nextElectionDay ?? 15) - city.day);
  const hasTaxPenalty = (city.election?.taxPenaltyDaysRemaining ?? 0) > 0;
  const approval = metrics.approval ?? 75;

  return (
    <footer
      className="pointer-events-auto w-full h-10 sm:h-9 px-2 sm:px-3 border-t flex items-center justify-between gap-2 text-xs select-none overflow-x-auto"
      style={{
        backgroundColor: 'rgba(20, 25, 32, 0.96)',
        borderColor: 'rgba(71, 85, 105, 0.65)',
        color: '#f8fafc',
      }}
    >
      {/* Far Left: Speed Controls + Date + Weather + Election */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        <div className="flex items-center gap-0.5 rounded bg-slate-900/90 p-0.5 border border-slate-700/80" role="group" aria-label="ゲームスピード">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeSpeed(0);
            }}
            aria-label="一時停止"
            aria-pressed={speed === 0}
            className="min-w-6 min-h-7 sm:min-w-0 sm:min-h-0 px-1.5 py-0.5 rounded cursor-pointer transition-colors flex items-center justify-center"
            style={{
              backgroundColor: speed === 0 ? '#dc2626' : 'transparent',
              color: speed === 0 ? '#ffffff' : '#94a3b8',
            }}
          >
            <Pause className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeSpeed(1);
            }}
            aria-label="1倍速"
            aria-pressed={speed === 1}
            className="min-h-7 sm:min-h-0 px-1.5 py-0.5 rounded text-[11px] font-bold flex items-center gap-0.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: speed === 1 ? '#0284c7' : 'transparent',
              color: speed === 1 ? '#ffffff' : '#cbd5e1',
            }}
          >
            <Play className="w-2.5 h-2.5 fill-current hidden sm:inline" />1x
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeSpeed(2);
            }}
            aria-label="2倍速"
            aria-pressed={speed === 2}
            className="min-h-7 sm:min-h-0 px-1.5 py-0.5 rounded text-[11px] font-bold flex items-center gap-0.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: speed === 2 ? '#0284c7' : 'transparent',
              color: speed === 2 ? '#ffffff' : '#cbd5e1',
            }}
          >
            <FastForward className="w-2.5 h-2.5 fill-current hidden sm:inline" />2x
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeSpeed(3);
            }}
            aria-label="3倍速"
            aria-pressed={speed === 3}
            className="min-h-7 sm:min-h-0 px-1.5 py-0.5 rounded text-[11px] font-bold cursor-pointer transition-colors"
            style={{
              backgroundColor: speed === 3 ? '#0284c7' : 'transparent',
              color: speed === 3 ? '#ffffff' : '#cbd5e1',
            }}
          >
            <span className="hidden sm:inline">▶▶▶ </span>3x
          </button>
        </div>

        {city.gameMode === 'challenge' && (
          <span className="sm:hidden font-bold tabular-nums text-[10.5px] text-amber-300">
            {Math.min(ROUND_DAYS, city.day)}/{ROUND_DAYS}
          </span>
        )}

        <span className="font-semibold tabular-nums text-slate-200 hidden sm:inline" data-testid="hud-date">
          {city.gameMode === 'challenge'
            ? `挑戦 ${Math.min(ROUND_DAYS, city.day)}/${ROUND_DAYS}日`
            : dateStr}
        </span>

        {/* Weather & Season chip */}
        <div
          data-testid="hud-weather"
          className="hidden md:flex items-center gap-1 pl-2 border-l border-slate-700/80 text-slate-300"
          title={`現在の天候: ${weatherLabel}${city.weather?.happinessPenalty ? ` (影響 -${city.weather.happinessPenalty})` : ''}`}
        >
          {weather === 'heavy_rain' ? (
            <CloudRain className="w-3.5 h-3.5 text-sky-400" />
          ) : weather === 'drought' ? (
            <Sun className="w-3.5 h-3.5 text-orange-400" />
          ) : isWinter ? (
            <Snowflake className="w-3.5 h-3.5 text-sky-300" />
          ) : isSummer ? (
            <Sun className="w-3.5 h-3.5 text-amber-300" />
          ) : (
            <CloudSun className="w-3.5 h-3.5 text-amber-200" />
          )}
          <span
            className="text-[11px] font-bold"
            style={{
              color: weather === 'drought' ? '#fb923c' : weather === 'heavy_rain' ? '#7dd3fc' : '#e2e8f0',
            }}
          >
            {weatherLabel}
          </span>
          <span className="hidden xl:inline tabular-nums text-[10.5px] text-slate-400">
            {temp}° {season}
          </span>
        </div>

        {/* Election countdown & Tax Penalty badge */}
        <div
          data-testid="hud-election"
          className="hidden lg:flex items-center gap-1.5 pl-2 border-l border-slate-700/80 text-[11px] tabular-nums"
          title={`次回市長選挙まで ${electionDaysLeft}日（支持率50%以上で勝利）`}
        >
          <Vote className="w-3.5 h-3.5 text-amber-300" />
          <span className="font-semibold text-slate-200">選挙 {electionDaysLeft}日</span>
          {hasTaxPenalty && (
            <span
              data-testid="hud-tax-penalty"
              className="px-1.5 py-0.5 rounded bg-red-900/90 border border-red-400/70 text-[10px] font-extrabold text-red-100"
            >
              税収半減中
            </span>
          )}
        </div>
      </div>

      {/* Center: Editable City Name */}
      <div className="hidden sm:flex items-center justify-center shrink-0">
        {editing ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitName();
            }}
          >
            <label htmlFor="city-name-input" className="sr-only">
              都市名
            </label>
            <input
              id="city-name-input"
              type="text"
              value={draftName}
              maxLength={24}
              autoFocus
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitName}
              className="px-2.5 py-0.5 text-xs font-bold rounded border outline-none text-center"
              style={{
                backgroundColor: '#0f172a',
                borderColor: '#38bdf8',
                color: '#f8fafc',
              }}
            />
          </form>
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label={`都市名を変更: ${city.cityName}`}
              className="flex items-center gap-1.5 px-2.5 py-0.5 rounded border border-slate-700/80 bg-slate-900/75 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <span className="font-bold tracking-wide text-slate-100">{city.cityName}</span>
              <Edit3 className="w-3 h-3 text-slate-400" />
            </button>
            {lastSavedAt !== null && (
              <span
                className="hidden 2xl:inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400/90 tabular-nums"
                title={`最終自動セーブ: ${new Date(lastSavedAt).toLocaleTimeString('ja-JP')}`}
                data-testid="autosave-badge"
              >
                <CheckCircle2 className="w-3 h-3" />
                自動保存{' '}
                {new Date(lastSavedAt).toLocaleTimeString('ja-JP', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Right: Population, Utility, Funds, Approval & Happiness */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <div className="flex items-center gap-1" title="総人口">
          <Users className="w-3.5 h-3.5 text-sky-400" />
          <span className="font-bold tabular-nums text-slate-100" data-testid="hud-population">
            {metrics.population.toLocaleString()} 人
          </span>
        </div>

        <div className="hidden xl:flex items-center gap-2 pl-2 border-l border-slate-700/80 text-[11px] tabular-nums">
          <span
            className="flex items-center gap-0.5 font-semibold"
            style={{ color: powerOk ? '#cbd5e1' : '#f87171' }}
            title="消費電力 / 総発電量"
          >
            <Zap className="w-3 h-3 text-amber-300" />
            {metrics.powerConsumed}/{metrics.powerProduced}MW
          </span>
          <span
            className="flex items-center gap-0.5 font-semibold"
            style={{ color: waterOk ? '#cbd5e1' : '#f87171' }}
            title="消費水量 / 総給水量"
          >
            <Droplets className="w-3 h-3 text-sky-400" />
            {metrics.waterConsumed}/{metrics.waterProduced}kL
          </span>
          <span
            data-testid="hud-waste"
            className="flex items-center gap-0.5 font-semibold"
            style={{ color: wasteOk ? '#cbd5e1' : '#f87171' }}
            title={wasteOk ? 'ごみ発生量 / 処理能力' : 'ごみ処理能力不足！悪臭と廃墟化が発生します'}
          >
            <Trash2 className="w-3 h-3" style={{ color: wasteOk ? '#fb923c' : '#f87171' }} />
            {metrics.wasteProduced}/{metrics.wasteCapacity}t
          </span>
        </div>

        <div className="flex items-center gap-1 pl-2 border-l border-slate-700/80" title="総資金と1日あたりの収支">
          <span className="px-1 py-0.5 rounded bg-emerald-600/80 text-[10px] font-extrabold text-white leading-none">
            $
          </span>
          <span className="font-bold tabular-nums text-slate-100" data-testid="hud-funds">
            ${city.funds.toLocaleString()}
          </span>
          <span
            className="text-[11px] font-semibold tabular-nums hidden md:inline"
            style={{ color: metrics.dailyNetIncome >= 0 ? '#4ade80' : '#f87171' }}
          >
            {netSign}${Math.abs(metrics.dailyNetIncome).toLocaleString()}/日
          </span>
        </div>

        {/* Mobile compact utility/approval/happiness */}
        <div className="flex sm:hidden items-center gap-1.5 pl-1.5 border-l border-slate-700/80 tabular-nums text-[10.5px]">
          {(!powerOk || !waterOk || !wasteOk) && (
            <span className="px-1 py-0.5 rounded bg-red-900/80 border border-red-400/60 text-red-200 font-bold">
              {!wasteOk ? 'ごみ!' : !powerOk ? '電力!' : '水道!'}
            </span>
          )}
          <span className="font-bold text-sky-300">支{approval}%</span>
          <span
            className="font-bold"
            style={{
              color:
                metrics.dissatisfaction >= 50
                  ? '#f87171'
                  : metrics.dissatisfaction >= 30
                    ? '#facc15'
                    : '#4ade80',
            }}
          >
            幸{metrics.happiness}%
          </span>
        </div>

        {/* Desktop Approval % + Mood Faces + Happiness/Dissatisfaction */}
        <div
          className="hidden sm:flex items-center gap-1.5 pl-2 border-l border-slate-700/80 tabular-nums"
          title={`支持率: ${approval}% / 幸福度: ${metrics.happiness}% / 不満度: ${metrics.dissatisfaction}%`}
        >
          <span
            data-testid="hud-approval"
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700/80 text-[10.5px] font-bold"
            style={{ color: approval >= 50 ? '#38bdf8' : '#f87171' }}
          >
            <ThumbsUp className="w-3 h-3" />
            支持 {approval}%
          </span>
          <div className="flex items-center gap-0.5">
            <Frown className="w-3.5 h-3.5" style={{ color: moodIndex === 0 ? '#f87171' : '#475569' }} />
            <Meh className="w-3.5 h-3.5" style={{ color: moodIndex === 1 ? '#facc15' : '#475569' }} />
            <Smile className="w-3.5 h-3.5" style={{ color: moodIndex >= 2 ? '#4ade80' : '#475569' }} />
            <span
              className="ml-0.5 font-bold text-[11px]"
              style={{
                color: metrics.happiness >= 70 ? '#4ade80' : metrics.happiness >= 45 ? '#facc15' : '#f87171',
              }}
            >
              {metrics.happiness}%
            </span>
          </div>
          <span
            data-testid="hud-dissatisfaction"
            className="hidden xl:inline text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-700/80"
            style={{
              color:
                metrics.dissatisfaction >= 50
                  ? '#f87171'
                  : metrics.dissatisfaction >= 30
                    ? '#facc15'
                    : '#94a3b8',
            }}
          >
            不満 {metrics.dissatisfaction}%
          </span>
        </div>
      </div>
    </footer>
  );
};
