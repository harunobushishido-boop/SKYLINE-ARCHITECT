import React, { useRef } from 'react';
import { CheckCircle2, Download, Home, Play, RotateCcw, Upload } from 'lucide-react';
import { CityState } from '../sim/types';

interface PauseModalProps {
  city: CityState;
  lastSavedAt: number | null;
  onResume: () => void;
  onResetCity: () => void;
  onExportSave: () => void;
  onImportSave: (file: File) => void;
  onBackToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  city,
  lastSavedAt,
  onResume,
  onResetCity,
  onExportSave,
  onImportSave,
  onBackToTitle,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border shadow-2xl p-6 space-y-5"
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.98)',
          borderColor: 'rgba(56, 189, 248, 0.5)',
          color: '#f8fafc',
        }}
      >
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-sky-400">
            GAME PAUSED
          </div>
          <h2 id="pause-modal-title" className="text-xl font-extrabold mt-1">
            {city.cityName} — 市政メニュー
          </h2>
          {lastSavedAt !== null && (
            <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              自動セーブ済み（{new Date(lastSavedAt).toLocaleTimeString('ja-JP')}）
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="p-2.5 rounded-lg bg-slate-800/90 border border-slate-700">
            <div className="text-[10px] text-slate-400">経過日数</div>
            <div className="text-sm font-bold tabular-nums mt-0.5">{city.day} 日目</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-800/90 border border-slate-700">
            <div className="text-[10px] text-slate-400">人口</div>
            <div className="text-sm font-bold tabular-nums mt-0.5">
              {city.metrics.population.toLocaleString()}
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-800/90 border border-slate-700">
            <div className="text-[10px] text-slate-400">資金</div>
            <div className="text-sm font-bold tabular-nums mt-0.5 text-amber-300">
              ${city.funds.toLocaleString()}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-2.5 rounded-lg font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: '#0284c7', color: '#ffffff', border: '1px solid #7dd3fc' }}
          >
            <Play className="w-4 h-4 fill-current" />
            開発を再開する
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportSave}
              className="py-2 px-2.5 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-sky-300" />
              書き出し (JSON)
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="py-2 px-2.5 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-emerald-300" />
              読込 (JSON)
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onImportSave(file);
                  e.target.value = '';
                }
              }}
            />
          </div>

          <button
            type="button"
            onClick={onResetCity}
            className="w-full py-2.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            新しいマップでやり直す ($50,000)
          </button>
          <button
            type="button"
            onClick={onBackToTitle}
            className="w-full py-2.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            タイトル画面へ戻る
          </button>
        </div>
      </div>
    </div>
  );
};
