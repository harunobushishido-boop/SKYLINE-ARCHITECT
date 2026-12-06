import React from 'react';
import { Coins, Compass, Moon, Pause, Sun, Sunset, Volume2, VolumeX } from 'lucide-react';
import { TimeOfDayMode } from '../sim/types';

interface TopHudBarProps {
  muted: boolean;
  timeOfDay: TimeOfDayMode;
  onToggleMute: () => void;
  onCycleTimeOfDay: () => void;
  onOpenBudget: () => void;
  onResetCamera: () => void;
  onOpenPause: () => void;
}

const TIME_LABEL: Record<TimeOfDayMode, string> = {
  day: '昼間',
  sunset: '夕方',
  night: '夜間',
};

export const TopHudBar: React.FC<TopHudBarProps> = ({
  muted,
  timeOfDay,
  onToggleMute,
  onCycleTimeOfDay,
  onOpenBudget,
  onResetCamera,
  onOpenPause,
}) => {
  const btnStyle: React.CSSProperties = {
    backgroundColor: 'rgba(14, 116, 174, 0.92)',
    borderColor: '#38bdf8',
    color: '#ffffff',
  };

  return (
    <div className="pointer-events-auto flex items-center gap-1.5">
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onOpenBudget();
        }}
        aria-label="予算・税率・条例"
        title="予算・税率・都市条例"
        data-testid="open-budget-btn"
        className="h-8 px-2.5 rounded-md border shadow-lg flex items-center gap-1.5 text-xs font-bold hover:brightness-110 transition cursor-pointer"
        style={btnStyle}
      >
        <Coins className="w-4 h-4 text-amber-300" />
        <span className="hidden sm:inline">予算・条例</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onCycleTimeOfDay();
        }}
        aria-label={`時間帯を切り替え（現在: ${TIME_LABEL[timeOfDay]}）`}
        title={`時間帯切替: ${TIME_LABEL[timeOfDay]}`}
        data-testid="cycle-time-btn"
        className="w-8 h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
        style={btnStyle}
      >
        {timeOfDay === 'day' ? (
          <Sun className="w-4 h-4 text-amber-200" />
        ) : timeOfDay === 'sunset' ? (
          <Sunset className="w-4 h-4 text-orange-300" />
        ) : (
          <Moon className="w-4 h-4 text-sky-200" />
        )}
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleMute();
        }}
        aria-label={muted ? 'サウンドをオンにする' : 'サウンドをミュートにする'}
        title={muted ? 'サウンド ON' : 'サウンド OFF'}
        className="w-8 h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
        style={btnStyle}
      >
        {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onResetCamera();
        }}
        aria-label="カメラを初期位置にリセット"
        title="カメラ位置リセット"
        className="w-8 h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
        style={btnStyle}
      >
        <Compass className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onOpenPause();
        }}
        aria-label="メニューを開く"
        title="ポーズメニュー (Esc)"
        className="w-8 h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
        style={btnStyle}
      >
        <Pause className="w-4 h-4" />
      </button>
    </div>
  );
};
