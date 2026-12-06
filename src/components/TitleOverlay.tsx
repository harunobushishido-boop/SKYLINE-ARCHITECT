import React from 'react';
import { FolderOpen, Play } from 'lucide-react';
import { SavedCitySummary } from '../sim/storage';

interface TitleOverlayProps {
  savedSummary: SavedCitySummary | null;
  onStart: () => void;
  onResumeSaved: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ savedSummary, onStart, onResumeSaved }) => {
  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-8 md:p-12 pointer-events-none"
      style={{
        background:
          'linear-gradient(105deg, rgba(11, 18, 32, 0.88) 0%, rgba(11, 18, 32, 0.58) 38%, rgba(11, 18, 32, 0.05) 75%)',
      }}
    >
      <div className="max-w-lg mt-6 md:mt-14 pointer-events-auto">
        {/* Bespoke inline SVG city-crest title emblem */}
        <svg
          viewBox="0 0 460 156"
          className="w-full max-w-[440px] h-auto mb-5"
          role="img"
          aria-label="Skyline Architect ロゴ"
        >
          <defs>
            <linearGradient id="crestSky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          {/* Architectural skyline silhouette emblem */}
          <rect x="6" y="34" width="14" height="44" rx="1.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.8" />
          <rect x="24" y="14" width="18" height="64" rx="1.5" fill="url(#crestSky)" />
          <rect x="46" y="26" width="15" height="52" rx="1.5" fill="#0f172a" stroke="#7dd3fc" strokeWidth="1.6" />
          <polygon points="33,4 42,14 24,14" fill="#bae6fd" />
          <line x1="2" y1="80" x2="72" y2="80" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />

          {/* Title Typography */}
          <text
            x="84"
            y="45"
            fill="#f8fafc"
            fontSize="32"
            fontWeight="800"
            letterSpacing="2"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            SKYLINE
          </text>
          <text
            x="84"
            y="76"
            fill="#38bdf8"
            fontSize="24"
            fontWeight="700"
            letterSpacing="4"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            ARCHITECT
          </text>
          <text
            x="8"
            y="112"
            fill="#e2e8f0"
            fontSize="16"
            fontWeight="600"
            letterSpacing="1.5"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            3D 都市開発シミュレーション
          </text>
          <line x1="8" y1="126" x2="290" y2="126" stroke="rgba(148,163,184,0.45)" strokeWidth="1.2" />
          <text
            x="8"
            y="146"
            fill="#cbd5e1"
            fontSize="12"
            fontWeight="600"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            36×36 地形高低差 · 上下水道 · 立体交差 · 条例予算 · 自動セーブ対応
          </text>
        </svg>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          {savedSummary && (
            <button
              type="button"
              data-resume="true"
              onClick={onResumeSaved}
              className="inline-flex flex-col items-start px-6 py-2.5 rounded-lg text-left transition-transform active:scale-95 cursor-pointer shadow-xl"
              style={{
                backgroundColor: '#0284c7',
                color: '#ffffff',
                border: '1px solid #7dd3fc',
              }}
            >
              <span className="inline-flex items-center gap-2 text-sm font-extrabold tracking-wide">
                <FolderOpen className="w-4 h-4" />
                つづきから再開（自動セーブ）
              </span>
              <span className="text-[11px] text-sky-100 tabular-nums mt-0.5">
                {savedSummary.cityName} · {savedSummary.day}日目 · 人口 {savedSummary.population.toLocaleString()}人 · $
                {savedSummary.funds.toLocaleString()}
              </span>
            </button>
          )}

          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-lg text-sm md:text-base font-bold tracking-wide transition-transform active:scale-95 cursor-pointer shadow-xl"
            style={{
              backgroundColor: savedSummary ? 'rgba(15, 23, 42, 0.92)' : '#0284c7',
              color: '#ffffff',
              border: savedSummary ? '1px solid rgba(148, 163, 184, 0.7)' : '1px solid #7dd3fc',
            }}
          >
            <Play className="w-5 h-5 fill-current" />
            新しい街をつくる
          </button>
        </div>
      </div>

      {/* Single flat control hint line */}
      <div className="text-xs md:text-sm font-medium text-slate-300 tracking-wide">
        左クリック 建設・選択 · 右ドラッグ 回転 · 中/Shiftドラッグ 移動 · ホイール ズーム · Esc 一時停止
      </div>
    </div>
  );
};
