import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Compass,
  Film,
  FolderOpen,
  Play,
  Save,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { ManualSaveSlotInfo, SavedCitySummary } from '../sim/storage';
import { GameMode } from '../sim/types';

interface TitleOverlayProps {
  savedSummary: SavedCitySummary | null;
  protectedSummary: SavedCitySummary | null;
  manualSlots: ManualSaveSlotInfo[];
  bestPopulation: number;
  recoveryBanner?: string | null;
  onDismissRecoveryBanner?: () => void;
  onStartInSlot: (slotIndex: number, cityName: string, allowOverwrite: boolean, gameMode: GameMode) => void;
  onResumeSaved: () => void;
  onResumeProtected: () => void;
  onLoadSlot: (slotIndex: number) => void;
  onOpenTrailer: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  savedSummary,
  protectedSummary,
  manualSlots,
  bestPopulation,
  recoveryBanner = null,
  onDismissRecoveryBanner,
  onStartInSlot,
  onResumeSaved,
  onResumeProtected,
  onLoadSlot,
  onOpenTrailer,
}) => {
  const [slotPickerOpen, setSlotPickerOpen] = useState(false);
  const [newCityName, setNewCityName] = useState('アオゾラ市');
  const [selectedMode, setSelectedMode] = useState<GameMode>('endless');
  const [confirmOverwriteSlot, setConfirmOverwriteSlot] = useState<number | null>(null);

  const firstEmptySlot = useMemo(
    () => manualSlots.find((s) => s.summary === null)?.slotIndex ?? null,
    [manualSlots],
  );
  const occupiedSlots = manualSlots.filter((s) => s.summary !== null);

  const handleOpenNewCityPicker = () => {
    setConfirmOverwriteSlot(null);
    setSlotPickerOpen(true);
  };

  const handlePickSlotForNewGame = (slot: ManualSaveSlotInfo) => {
    const trimmed = newCityName.trim() || 'アオゾラ市';
    if (slot.summary !== null) {
      if (confirmOverwriteSlot !== slot.slotIndex) {
        setConfirmOverwriteSlot(slot.slotIndex);
        return;
      }
      onStartInSlot(slot.slotIndex, trimmed, true, selectedMode);
    } else {
      onStartInSlot(slot.slotIndex, trimmed, false, selectedMode);
    }
    setSlotPickerOpen(false);
    setConfirmOverwriteSlot(null);
  };

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-6 md:p-12 overflow-y-auto pointer-events-none"
      style={{
        background:
          'linear-gradient(105deg, rgba(11, 18, 32, 0.88) 0%, rgba(11, 18, 32, 0.58) 42%, rgba(11, 18, 32, 0.08) 78%)',
      }}
    >
      <div className="max-w-xl mt-2 sm:mt-4 md:mt-8 pointer-events-auto">
        {recoveryBanner && (
          <div
            data-testid="recovery-banner"
            className="mb-3 px-3 py-2 rounded-xl border border-amber-400/70 bg-amber-950/90 text-xs font-bold text-amber-100 flex items-center justify-between gap-2 shadow-lg"
          >
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
              {recoveryBanner}
            </span>
            {onDismissRecoveryBanner && (
              <button
                type="button"
                onClick={onDismissRecoveryBanner}
                aria-label="復旧通知を閉じる"
                className="p-1 hover:bg-amber-900 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Bespoke inline SVG city-crest title emblem */}
        <svg
          viewBox="0 0 460 156"
          className="w-full max-w-[380px] sm:max-w-[440px] h-auto mb-3 sm:mb-4"
          role="img"
          aria-label="Skyline Architect ロゴ"
        >
          <defs>
            <linearGradient id="crestSky" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          <rect x="6" y="34" width="14" height="44" rx="1.5" fill="#1e293b" stroke="#38bdf8" strokeWidth="1.8" />
          <rect x="24" y="14" width="18" height="64" rx="1.5" fill="url(#crestSky)" />
          <rect x="46" y="26" width="15" height="52" rx="1.5" fill="#0f172a" stroke="#7dd3fc" strokeWidth="1.6" />
          <polygon points="33,4 42,14 24,14" fill="#bae6fd" />
          <line x1="2" y1="80" x2="72" y2="80" stroke="#38bdf8" strokeWidth="2.5" strokeLinecap="round" />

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
          <line x1="8" y1="126" x2="350" y2="126" stroke="rgba(148,163,184,0.45)" strokeWidth="1.2" />
          <text
            x="8"
            y="146"
            fill="#cbd5e1"
            fontSize="11.5"
            fontWeight="600"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            運河・水上バス · 地下鉄 · 2×1建物合体 · 斜張橋ライトアップ · 選挙・観光
          </text>
        </svg>

        {bestPopulation > 0 && (
          <div
            data-testid="title-best-population"
            className="mb-3 inline-flex items-center gap-2 px-3 py-1 rounded-lg border border-amber-400/50 bg-slate-900/90 text-xs font-extrabold text-amber-200"
          >
            <Award className="w-4 h-4 text-amber-400" />
            <span>歴代最高人口記録: {bestPopulation.toLocaleString()} 人</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 flex-wrap">
          {savedSummary && (
            <button
              type="button"
              data-resume="true"
              onClick={onResumeSaved}
              className="min-h-12 inline-flex flex-col items-start px-5 py-2.5 rounded-lg text-left transition-transform active:scale-95 cursor-pointer shadow-xl"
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
                {savedSummary.cityName} · {savedSummary.gameMode === 'challenge' ? 'チャレンジ' : 'エンドレス'} ·{' '}
                {savedSummary.day}日目 · 人口 {savedSummary.population.toLocaleString()}人
              </span>
            </button>
          )}

          {protectedSummary && (
            <button
              type="button"
              data-testid="resume-protected-btn"
              onClick={onResumeProtected}
              className="min-h-12 inline-flex flex-col items-start px-4 py-2.5 rounded-lg text-left transition-transform active:scale-95 cursor-pointer shadow-xl"
              style={{
                backgroundColor: 'rgba(120, 53, 15, 0.9)',
                color: '#fef3c7',
                border: '1px solid rgba(251, 191, 36, 0.7)',
              }}
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                <ShieldCheck className="w-4 h-4 text-amber-300" />
                保護された前の都市を復元
              </span>
              <span className="text-[10.5px] text-amber-200 tabular-nums mt-0.5">
                {protectedSummary.cityName} · {protectedSummary.day}日目 · 人口 {protectedSummary.population.toLocaleString()}人
              </span>
            </button>
          )}

          <button
            type="button"
            data-start="true"
            onClick={handleOpenNewCityPicker}
            className="min-h-12 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-lg text-sm md:text-base font-bold tracking-wide transition-transform active:scale-95 cursor-pointer shadow-xl"
            style={{
              backgroundColor: savedSummary ? 'rgba(15, 23, 42, 0.92)' : '#0284c7',
              color: '#ffffff',
              border: savedSummary ? '1px solid rgba(148, 163, 184, 0.7)' : '1px solid #7dd3fc',
            }}
          >
            <Play className="w-5 h-5 fill-current" />
            新しい街をつくる（モード＆スロット選択）
          </button>

          <button
            type="button"
            data-testid="open-trailer-btn"
            onClick={onOpenTrailer}
            className="min-h-11 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs sm:text-sm font-bold transition-transform active:scale-95 cursor-pointer shadow-lg"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.88)',
              color: '#bae6fd',
              border: '1px solid rgba(56, 189, 248, 0.55)',
            }}
          >
            <Film className="w-4 h-4 text-sky-400" />
            実プレイ紹介映像 (9:16)
          </button>
        </div>

        {/* Mode + Initial Save Slot Picker Panel */}
        {slotPickerOpen && (
          <div
            data-testid="initial-slot-picker"
            className="mt-4 p-4 rounded-2xl border shadow-2xl space-y-3"
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.97)',
              borderColor: 'rgba(56, 189, 248, 0.65)',
              color: '#f8fafc',
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
                  <Save className="w-3.5 h-3.5" />
                  ゲームモード選択 ＆ 初期スロット保存
                </div>
                <h2 className="text-sm sm:text-base font-extrabold mt-0.5">
                  ルールと保存先スロットを選んで開始
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSlotPickerOpen(false)}
                aria-label="スロット選択を閉じる"
                className="min-w-9 min-h-9 p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Game Mode Selector */}
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="ゲームモード">
              <button
                type="button"
                data-testid="mode-select-endless"
                onClick={() => setSelectedMode('endless')}
                aria-checked={selectedMode === 'endless'}
                role="radio"
                className="p-2.5 rounded-xl border text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor: selectedMode === 'endless' ? 'rgba(2, 132, 199, 0.28)' : 'rgba(30, 41, 59, 0.85)',
                  borderColor: selectedMode === 'endless' ? '#38bdf8' : 'rgba(71, 85, 105, 0.75)',
                }}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                  <Compass className="w-4 h-4 text-sky-300" />
                  エンドレス（既定）
                </div>
                <div className="text-[10.5px] text-slate-300 mt-0.5">
                  期限なしで自由に大都市を設計するサンドボックス
                </div>
              </button>

              <button
                type="button"
                data-testid="mode-select-challenge"
                onClick={() => setSelectedMode('challenge')}
                aria-checked={selectedMode === 'challenge'}
                role="radio"
                className="p-2.5 rounded-xl border text-left transition-colors cursor-pointer"
                style={{
                  backgroundColor: selectedMode === 'challenge' ? 'rgba(217, 119, 6, 0.28)' : 'rgba(30, 41, 59, 0.85)',
                  borderColor: selectedMode === 'challenge' ? '#fbbf24' : 'rgba(71, 85, 105, 0.75)',
                }}
              >
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                  <Trophy className="w-4 h-4 text-amber-300" />
                  チャレンジ（60日間）
                </div>
                <div className="text-[10.5px] text-slate-300 mt-0.5">
                  60日間で約120秒の高スコア競争（3日赤字で破産終了）
                </div>
              </button>
            </div>

            <div>
              <label htmlFor="new-city-name-input" className="block text-[11px] font-semibold text-slate-300 mb-1">
                新しい都市名
              </label>
              <input
                id="new-city-name-input"
                type="text"
                maxLength={24}
                value={newCityName}
                onChange={(e) => setNewCityName(e.target.value)}
                placeholder="例: アオゾラ市"
                className="w-full px-3 py-2 rounded-lg border text-sm font-bold outline-none"
                style={{
                  backgroundColor: '#090f1d',
                  borderColor: 'rgba(56, 189, 248, 0.6)',
                  color: '#f8fafc',
                }}
              />
            </div>

            <div className="space-y-2">
              {manualSlots.map((slot) => {
                const isOccupied = slot.summary !== null;
                const isConfirming = confirmOverwriteSlot === slot.slotIndex;
                const isRecommended = !isOccupied && firstEmptySlot === slot.slotIndex;

                return (
                  <div
                    key={slot.slotIndex}
                    data-testid={`start-slot-row-${slot.slotIndex}`}
                    className="p-2.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    style={{
                      backgroundColor: isRecommended ? 'rgba(14, 116, 174, 0.25)' : 'rgba(30, 41, 59, 0.88)',
                      borderColor: isConfirming
                        ? 'rgba(251, 191, 36, 0.85)'
                        : isRecommended
                          ? '#38bdf8'
                          : 'rgba(71, 85, 105, 0.75)',
                    }}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                        <span>スロット {slot.slotIndex}</span>
                        {isRecommended && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-500/30 border border-sky-400/60 text-[10px] text-sky-200">
                            おすすめ（空き）
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-300 tabular-nums truncate mt-0.5">
                        {slot.summary
                          ? `保存済み: ${slot.summary.cityName} · ${slot.summary.day}日目 · 人口 ${slot.summary.population.toLocaleString()}人`
                          : '空きスロット（すぐ開始して自動保存）'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {isConfirming && (
                        <button
                          type="button"
                          onClick={() => setConfirmOverwriteSlot(null)}
                          className="min-h-9 px-2.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-[11px] font-bold text-slate-200 cursor-pointer"
                        >
                          取消
                        </button>
                      )}
                      <button
                        type="button"
                        data-testid={`confirm-start-slot-${slot.slotIndex}`}
                        onClick={() => handlePickSlotForNewGame(slot)}
                        className="min-h-10 px-3 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                        style={{
                          backgroundColor: isConfirming
                            ? '#d97706'
                            : isOccupied
                              ? '#334155'
                              : '#0284c7',
                          border: isConfirming
                            ? '1px solid #fcd34d'
                            : isOccupied
                              ? '1px solid #64748b'
                              : '1px solid #7dd3fc',
                          color: '#ffffff',
                        }}
                      >
                        {isConfirming ? (
                          <>
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>上書きして開始</span>
                          </>
                        ) : isOccupied ? (
                          <span>ここを上書き</span>
                        ) : (
                          <span>保存して開始</span>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {occupiedSlots.length > 0 && !slotPickerOpen && (
          <div className="mt-3 flex flex-wrap gap-2">
            {occupiedSlots.map((slot) => (
              <button
                key={slot.slotIndex}
                type="button"
                data-testid={`title-slot-${slot.slotIndex}`}
                onClick={() => onLoadSlot(slot.slotIndex)}
                className="min-h-10 px-3 py-1.5 rounded-md border text-left text-[11px] bg-slate-900/90 hover:bg-slate-800 border-slate-600/80 text-slate-200 cursor-pointer"
              >
                <span className="font-bold text-sky-300">スロット{slot.slotIndex}: </span>
                <span className="font-semibold">{slot.summary!.cityName}</span>
                <span className="text-slate-400 tabular-nums ml-1.5">
                  ({slot.summary!.day}日目 / {slot.summary!.population}人)
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Single flat control hint line */}
      <div className="mt-4 text-[11px] sm:text-xs md:text-sm font-medium text-slate-300 tracking-wide">
        PC: 左ドラッグ 建設 · 右ドラッグ 回転 · Shift+ドラッグ 移動 / スマホ: 右ボタンで建設・移動切替 &amp; 拡大・回転
      </div>
    </div>
  );
};
