import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  Edit3,
  FastForward,
  Frown,
  Meh,
  Pause,
  Play,
  Smile,
  Sun,
  CloudSun,
  Snowflake,
  Users,
  Zap,
} from 'lucide-react';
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
  const powerOk = metrics.powerProduced > metrics.powerConsumed || metrics.powerConsumed === 0;
  const waterOk = metrics.waterProduced > metrics.waterConsumed || metrics.waterConsumed === 0;
  const { dateStr, season, temp, isWinter, isSummer } = formatDateAndSeason(city.day);

  const moodIndex = metrics.happiness >= 75 ? 3 : metrics.happiness >= 55 ? 2 : metrics.happiness >= 35 ? 1 : 0;

  return (
    <footer
      className="pointer-events-auto w-full h-9 px-3 border-t flex items-center justify-between gap-2 text-xs select-none"
      style={{
        backgroundColor: 'rgba(20, 25, 32, 0.96)',
        borderColor: 'rgba(71, 85, 105, 0.65)',
        color: '#f8fafc',
      }}
    >
      {/* Far Left: Speed Controls + Date + Weather */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-0.5 rounded bg-slate-900/90 p-0.5 border border-slate-700/80" role="group" aria-label="ゲームスピード">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeSpeed(0);
            }}
            aria-label="一時停止"
            aria-pressed={speed === 0}
            className="px-1.5 py-0.5 rounded cursor-pointer transition-colors"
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
            className="px-1.5 py-0.5 rounded text-[11px] font-bold flex items-center gap-0.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: speed === 1 ? '#0284c7' : 'transparent',
              color: speed === 1 ? '#ffffff' : '#cbd5e1',
            }}
          >
            <Play className="w-2.5 h-2.5 fill-current" />1x
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeSpeed(2);
            }}
            aria-label="2倍速"
            aria-pressed={speed === 2}
            className="px-1.5 py-0.5 rounded text-[11px] font-bold flex items-center gap-0.5 cursor-pointer transition-colors"
            style={{
              backgroundColor: speed === 2 ? '#0284c7' : 'transparent',
              color: speed === 2 ? '#ffffff' : '#cbd5e1',
            }}
          >
            <FastForward className="w-2.5 h-2.5 fill-current" />2x
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onChangeSpeed(3);
            }}
            aria-label="3倍速"
            aria-pressed={speed === 3}
            className="px-1.5 py-0.5 rounded text-[11px] font-bold cursor-pointer transition-colors"
            style={{
              backgroundColor: speed === 3 ? '#0284c7' : 'transparent',
              color: speed === 3 ? '#ffffff' : '#cbd5e1',
            }}
          >
            ▶▶▶ 3x
          </button>
        </div>

        <span className="font-semibold tabular-nums text-slate-200 hidden sm:inline" data-testid="hud-date">
          {dateStr}
        </span>

        <div className="hidden md:flex items-center gap-1.5 pl-2 border-l border-slate-700/80 text-slate-300">
          {isWinter ? (
            <Snowflake className="w-3.5 h-3.5 text-sky-300" />
          ) : isSummer ? (
            <Sun className="w-3.5 h-3.5 text-amber-300" />
          ) : (
            <CloudSun className="w-3.5 h-3.5 text-amber-200" />
          )}
          <span className="tabular-nums font-semibold">{temp}°</span>
          <span className="text-[11px] text-slate-400">{season}</span>
        </div>
      </div>

      {/* Center-Left: Editable City Name */}
      <div className="flex items-center justify-center">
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
              className="flex items-center gap-1.5 px-3 py-0.5 rounded border border-slate-700/80 bg-slate-900/75 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <span className="font-bold tracking-wide text-slate-100">{city.cityName}</span>
              <Edit3 className="w-3 h-3 text-slate-400" />
            </button>
            {lastSavedAt !== null && (
              <span
                className="hidden xl:inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400/90 tabular-nums"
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

      {/* Center-Right & Far Right: Population, Power/Water, Funds, Happiness Mood */}
      <div className="flex items-center gap-3 sm:gap-4 shrink-0">
        <div className="flex items-center gap-1.5" title="総人口">
          <Users className="w-3.5 h-3.5 text-sky-400" />
          <span className="font-bold tabular-nums text-slate-100" data-testid="hud-population">
            {metrics.population.toLocaleString()} 人
          </span>
        </div>

        <div className="hidden lg:flex items-center gap-2.5 pl-2 border-l border-slate-700/80 text-[11px] tabular-nums">
          <span
            className="flex items-center gap-1 font-semibold"
            style={{ color: powerOk ? '#cbd5e1' : '#f87171' }}
            title="消費電力 / 総発電量"
          >
            <Zap className="w-3 h-3 text-amber-300" />
            {metrics.powerConsumed}/{metrics.powerProduced} MW
          </span>
          <span
            className="flex items-center gap-1 font-semibold"
            style={{ color: waterOk ? '#cbd5e1' : '#f87171' }}
            title="消費水量 / 総給水量"
          >
            <Droplets className="w-3 h-3 text-sky-400" />
            {metrics.waterConsumed}/{metrics.waterProduced} kL
          </span>
        </div>

        <div className="flex items-center gap-1.5 pl-2 border-l border-slate-700/80" title="総資金と1日あたりの収支">
          <span className="px-1 py-0.5 rounded bg-emerald-600/80 text-[10px] font-extrabold text-white leading-none">
            $
          </span>
          <span className="font-bold tabular-nums text-slate-100" data-testid="hud-funds">
            ${city.funds.toLocaleString()}
          </span>
          <span
            className="text-[11px] font-semibold tabular-nums hidden sm:inline"
            style={{ color: metrics.dailyNetIncome >= 0 ? '#4ade80' : '#f87171' }}
          >
            {netSign}${Math.abs(metrics.dailyNetIncome).toLocaleString()}/日
          </span>
        </div>

        {/* CS2 Mood Faces + Happiness % */}
        <div
          className="hidden sm:flex items-center gap-1 pl-2 border-l border-slate-700/80"
          title={`市民の幸福度: ${metrics.happiness}%`}
        >
          <Frown className="w-3.5 h-3.5" style={{ color: moodIndex === 0 ? '#f87171' : '#475569' }} />
          <Meh className="w-3.5 h-3.5" style={{ color: moodIndex === 1 ? '#facc15' : '#475569' }} />
          <Smile className="w-3.5 h-3.5" style={{ color: moodIndex >= 2 ? '#4ade80' : '#475569' }} />
          <span
            className="ml-0.5 font-bold tabular-nums text-[11px]"
            style={{
              color: metrics.happiness >= 70 ? '#4ade80' : metrics.happiness >= 45 ? '#facc15' : '#f87171',
            }}
          >
            {metrics.happiness}%
          </span>
        </div>
      </div>
    </footer>
  );
};
