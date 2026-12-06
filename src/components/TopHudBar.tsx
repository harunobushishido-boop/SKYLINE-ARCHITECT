import React from 'react';
import { Compass, Pause, Volume2, VolumeX } from 'lucide-react';

interface TopHudBarProps {
  muted: boolean;
  onToggleMute: () => void;
  onResetCamera: () => void;
  onOpenPause: () => void;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  muted,
  onToggleMute,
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
