import React, { useState } from 'react';
import {
  ChevronRight,
  Hammer,
  Hand,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CameraStepAction, MobileTouchMode } from '../three/CityViewport';

interface MobileCameraPadProps {
  touchMode: MobileTouchMode;
  onToggleTouchMode: () => void;
  onCameraAction: (type: CameraStepAction['type']) => void;
}

export const MobileCameraPad: React.FC<MobileCameraPadProps> = ({
  touchMode,
  onToggleTouchMode,
  onCameraAction,
}) => {
  const [expanded, setExpanded] = useState(true);
  const isPan = touchMode === 'pan';

  return (
    <div
      data-testid="mobile-camera-pad"
      className="pointer-events-auto lg:hidden fixed right-2.5 top-16 z-20 flex flex-col items-end gap-1.5"
    >
      {/* 1-tap Primary Touch Mode Toggle: Build vs 1-Finger Pan */}
      <button
        type="button"
        data-testid="mobile-touch-mode-btn"
        onClick={(e) => {
          e.currentTarget.blur();
          onToggleTouchMode();
        }}
        aria-pressed={isPan}
        aria-label={isPan ? '現在: 1本指で画面移動中（タップで建設に戻す）' : '現在: 1本指で建設中（タップで画面移動に切替）'}
        className="min-h-[44px] px-3 rounded-xl border shadow-xl flex items-center gap-1.5 text-xs font-extrabold transition-all active:scale-95 cursor-pointer"
        style={{
          backgroundColor: isPan ? 'rgba(2, 132, 199, 0.95)' : 'rgba(20, 27, 37, 0.92)',
          borderColor: isPan ? '#7dd3fc' : 'rgba(71, 85, 105, 0.85)',
          color: '#f8fafc',
        }}
      >
        {isPan ? (
          <>
            <Hand className="w-4 h-4 text-sky-200 shrink-0" />
            <span>移動中</span>
          </>
        ) : (
          <>
            <Hammer className="w-4 h-4 text-amber-300 shrink-0" />
            <span>建設中</span>
          </>
        )}
      </button>

      {expanded ? (
        <div
          className="rounded-xl border shadow-xl p-1 flex flex-col gap-1"
          style={{
            backgroundColor: 'rgba(20, 27, 37, 0.9)',
            borderColor: 'rgba(71, 85, 105, 0.78)',
            color: '#f8fafc',
          }}
        >
          <button
            type="button"
            data-testid="mobile-cam-zoom-in"
            onClick={() => onCameraAction('zoomIn')}
            aria-label="マップを拡大"
            className="w-11 h-11 rounded-lg bg-slate-800/90 hover:bg-slate-700 active:scale-95 flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-4 h-4 text-sky-300" />
          </button>
          <button
            type="button"
            data-testid="mobile-cam-zoom-out"
            onClick={() => onCameraAction('zoomOut')}
            aria-label="マップを縮小"
            className="w-11 h-11 rounded-lg bg-slate-800/90 hover:bg-slate-700 active:scale-95 flex items-center justify-center cursor-pointer"
          >
            <ZoomOut className="w-4 h-4 text-sky-300" />
          </button>
          <div className="h-px bg-slate-700/80 mx-1" />
          <button
            type="button"
            data-testid="mobile-cam-rotate-left"
            onClick={() => onCameraAction('rotateLeft')}
            aria-label="視点を左に45度回転"
            className="w-11 h-11 rounded-lg bg-slate-800/90 hover:bg-slate-700 active:scale-95 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-amber-300" />
          </button>
          <button
            type="button"
            data-testid="mobile-cam-rotate-right"
            onClick={() => onCameraAction('rotateRight')}
            aria-label="視点を右に45度回転"
            className="w-11 h-11 rounded-lg bg-slate-800/90 hover:bg-slate-700 active:scale-95 flex items-center justify-center cursor-pointer"
          >
            <RotateCw className="w-4 h-4 text-amber-300" />
          </button>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            aria-label="カメラ操作ボタンを折り畳む"
            className="w-11 h-7 rounded-lg bg-slate-900/80 hover:bg-slate-800 flex items-center justify-center text-slate-400 cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          aria-label="カメラ操作ボタンを開く"
          className="w-11 h-11 rounded-xl border border-slate-600/80 bg-slate-900/90 text-sky-300 shadow-lg flex items-center justify-center cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
