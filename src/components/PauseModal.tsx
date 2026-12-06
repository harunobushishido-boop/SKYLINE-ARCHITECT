import React from 'react';
import { Home, Play, RotateCcw } from 'lucide-react';
import { CityState } from '../sim/types';

interface PauseModalProps {
  city: CityState;
  onResume: () => void;
  onResetCity: () => void;
  onBackToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  city,
  onResume,
  onResetCity,
  onBackToTitle,
}) => {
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
