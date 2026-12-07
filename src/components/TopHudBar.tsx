import React from 'react';
import { Coins, Compass, HelpCircle, Moon, Music, Pause, Sun, Sunset, Volume2, VolumeX } from 'lucide-react';
import { TimeOfDayMode } from '../sim/types';

interface TopHudBarProps {
  muted: boolean;
  bgmEnabled?: boolean;
  timeOfDay: TimeOfDayMode;
  onToggleMute: () => void;
  onToggleBgm?: () => void;
  onCycleTimeOfDay: () => void;
  onOpenBudget: () => void;
  onOpenTutorial: () => void;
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
  bgmEnabled = false,
  timeOfDay,
  onToggleMute,
  onToggleBgm,
  onCycleTimeOfDay,
  onOpenBudget,
  onOpenTutorial,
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
        title="予算・税率・都市条例・観光外交"
        data-testid="open-budget-btn"
        className="h-10 sm:h-8 min-w-10 px-2.5 rounded-md border shadow-lg flex items-center justify-center gap-1.5 text-xs font-bold hover:brightness-110 transition cursor-pointer"
        style={btnStyle}
      >
        <Coins className="w-4 h-4 text-amber-300" />
        <span className="hidden sm:inline">予算・条例</span>
      </button>
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onOpenTutorial();
        }}
        aria-label="チュートリアルを開く"
        title="チュートリアル・操作ガイド"
        data-testid="open-tutorial-btn"
        className="w-10 h-10 sm:w-8 sm:h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
        style={btnStyle}
      >
        <HelpCircle className="w-4 h-4 text-emerald-200" />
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
        className="w-10 h-10 sm:w-8 sm:h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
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
      {onToggleBgm && (
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleBgm();
          }}
          aria-pressed={bgmEnabled}
          aria-label={bgmEnabled ? 'BGMを停止' : 'ピアノBGMを再生'}
          title={bgmEnabled ? 'ピアノBGM ON' : 'ピアノBGM OFF'}
          className="w-10 h-10 sm:w-8 sm:h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
          style={{
            ...btnStyle,
            backgroundColor: bgmEnabled ? '#0284c7' : 'rgba(30, 41, 59, 0.9)',
          }}
        >
          <Music className="w-4 h-4" style={{ color: bgmEnabled ? '#fde047' : '#94a3b8' }} />
        </button>
      )}
      <button
        type="button"
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleMute();
        }}
        aria-label={muted ? 'サウンドをオンにする' : 'サウンドをミュートにする'}
        title={muted ? 'サウンド ON' : 'サウンド OFF'}
        className="w-10 h-10 sm:w-8 sm:h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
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
        className="w-10 h-10 sm:w-8 sm:h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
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
        className="w-10 h-10 sm:w-8 sm:h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
        style={btnStyle}
      >
        <Pause className="w-4 h-4" />
      </button>
    </div>
  );
};
