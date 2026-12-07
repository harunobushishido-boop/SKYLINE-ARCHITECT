import React, { useState } from 'react';
import { Car, Eye, Info, Layers, Zap } from 'lucide-react';
import { InfoViewMode } from '../sim/types';

interface InfoViewSwitcherProps {
  mode: InfoViewMode;
  onChangeMode: (mode: InfoViewMode) => void;
}

const VIEWS: Array<{ id: InfoViewMode; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'normal', label: '通常ビュー', icon: Eye },
  { id: 'utility', label: '電力・水道ビュー', icon: Zap },
  { id: 'traffic', label: '渋滞・地価ビュー', icon: Car },
  { id: 'underground', label: '地下ビュー (地下鉄)', icon: Layers },
];

export const InfoViewSwitcher: React.FC<InfoViewSwitcherProps> = ({ mode, onChangeMode }) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="pointer-events-auto flex flex-col items-start gap-2">
      {/* CS2 Top-Left Blue Square (i) Info View Toggle */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            setOpen((v) => !v);
          }}
          aria-expanded={open}
          aria-label="情報ビュー切り替え"
          title="情報ビューを開く"
          className="w-10 h-10 sm:w-8 sm:h-8 rounded-md border shadow-lg flex items-center justify-center hover:brightness-110 transition cursor-pointer"
          style={{
            backgroundColor: open || mode !== 'normal' ? '#0284c7' : 'rgba(14, 116, 174, 0.92)',
            borderColor: '#7dd3fc',
            color: '#ffffff',
          }}
        >
          <Info className="w-4 h-4" />
        </button>

        {mode !== 'normal' && !open && (
          <div
            className="px-2.5 py-1 rounded-md border text-[11px] font-bold shadow-md flex items-center gap-1.5"
            style={{
              backgroundColor: 'rgba(20, 25, 32, 0.92)',
              borderColor: 'rgba(56, 189, 248, 0.65)',
              color: '#bae6fd',
            }}
          >
            <span>{VIEWS.find((v) => v.id === mode)?.label}</span>
            <button
              type="button"
              onClick={() => onChangeMode('normal')}
              aria-label="通常ビューに戻す"
              className="text-slate-400 hover:text-white cursor-pointer ml-1"
            >
              ×
            </button>
          </div>
        )}
      </div>

      {/* Expandable Info View Menu */}
      {open && (
        <nav
          aria-label="情報ビュー一覧"
          className="flex flex-col gap-1.5 p-2 rounded-lg border shadow-2xl w-44"
          style={{
            backgroundColor: 'rgba(24, 30, 39, 0.95)',
            borderColor: 'rgba(71, 85, 105, 0.75)',
          }}
        >
          <div className="px-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            情報ビュー
          </div>
          {VIEWS.map((v) => {
            const Icon = v.icon;
            const active = mode === v.id;
            return (
              <button
                key={v.id}
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onChangeMode(v.id);
                }}
                aria-pressed={active}
                className="flex items-center gap-2 px-2.5 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer text-left"
                style={{
                  backgroundColor: active ? '#0284c7' : 'rgba(36, 44, 56, 0.9)',
                  color: active ? '#ffffff' : '#cbd5e1',
                  border: active ? '1px solid #7dd3fc' : '1px solid rgba(51, 65, 85, 0.7)',
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{v.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};
