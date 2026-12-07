import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  Film,
  FolderOpen,
  HelpCircle,
  Home,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { ManualSaveSlotInfo, SavedCitySummary } from '../sim/storage';
import { CityState } from '../sim/types';

interface PauseModalProps {
  city: CityState;
  bestPopulation: number;
  activeSlotIndex: number | null;
  lastSavedAt: number | null;
  manualSlots: ManualSaveSlotInfo[];
  protectedSummary: SavedCitySummary | null;
  onResume: () => void;
  onResetCity: () => void;
  onExportSave: () => void;
  onImportSave: (file: File) => void;
  onSaveSlot: (slotIndex: number, allowOverwrite?: boolean) => 'saved' | 'confirm' | 'error';
  onLoadSlot: (slotIndex: number) => void;
  onDeleteSlot: (slotIndex: number) => void;
  onRestoreProtected: () => void;
  onOpenTutorial: () => void;
  onOpenTrailer: () => void;
  onBackToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  city,
  bestPopulation,
  activeSlotIndex,
  lastSavedAt,
  manualSlots,
  protectedSummary,
  onResume,
  onResetCity,
  onExportSave,
  onImportSave,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onRestoreProtected,
  onOpenTutorial,
  onOpenTrailer,
  onBackToTitle,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [confirmOverwriteSlotId, setConfirmOverwriteSlotId] = useState<number | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleSaveSlotClick = (slotIndex: number) => {
    const res = onSaveSlot(slotIndex, confirmOverwriteSlotId === slotIndex);
    if (res === 'confirm') {
      setConfirmOverwriteSlotId(slotIndex);
    } else {
      setConfirmOverwriteSlotId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
      data-testid="pause-modal"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl p-4 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.98)',
          borderColor: 'rgba(56, 189, 248, 0.5)',
          color: '#f8fafc',
        }}
      >
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-sky-400">
            {city.gameMode === 'challenge' ? 'CHALLENGE PAUSED' : 'GAME PAUSED'}
          </div>
          <h2 id="pause-modal-title" className="text-xl font-extrabold mt-1">
            {city.cityName} — 市政メニュー
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            {activeSlotIndex !== null && (
              <span
                data-testid="active-slot-indicator"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-[11px] text-sky-200 font-bold"
              >
                <Save className="w-3 h-3" />
                スロット {activeSlotIndex} に自動同期中
              </span>
            )}
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/50 text-[11px] text-amber-200 font-bold">
              <Award className="w-3 h-3 text-amber-300" />
              最高人口記録 {bestPopulation.toLocaleString()}人
            </span>
            {lastSavedAt !== null && (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                自動セーブ済み（{new Date(lastSavedAt).toLocaleTimeString('ja-JP')}）
              </span>
            )}
          </div>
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

        {/* Manual Save Slots (Protected against accidental overwrite) */}
        <div
          data-testid="manual-save-slots"
          className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/80 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5" />
              セーブスロット（上書き保護付き）
            </span>
            <span className="text-[10px] text-slate-400">既存データは確認後に保存</span>
          </div>

          <div className="space-y-1.5">
            {manualSlots.map((slot) => {
              const isConfirming = confirmOverwriteSlotId === slot.slotIndex;
              const isActive = activeSlotIndex === slot.slotIndex;
              return (
                <div
                  key={slot.slotIndex}
                  data-testid={`manual-slot-${slot.slotIndex}`}
                  className="p-2 rounded-lg border flex flex-col gap-1.5"
                  style={{
                    backgroundColor: isActive ? 'rgba(14, 116, 174, 0.22)' : 'rgba(30, 41, 59, 0.85)',
                    borderColor: isActive ? '#38bdf8' : 'rgba(51, 65, 85, 0.9)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100">
                        スロット {slot.slotIndex}
                        {isActive ? '（使用中）' : ''}
                        {slot.summary ? ` · ${slot.summary.cityName}` : '（空き）'}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums truncate">
                        {slot.summary
                          ? `${slot.summary.day}日目 · 人口 ${slot.summary.population.toLocaleString()}人 · $${slot.summary.funds.toLocaleString()}`
                          : 'セーブデータなし'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        data-testid={`save-slot-btn-${slot.slotIndex}`}
                        onClick={() => handleSaveSlotClick(slot.slotIndex)}
                        className="min-h-8 px-2.5 py-1 rounded text-[11px] font-bold bg-sky-600 hover:bg-sky-500 text-white cursor-pointer"
                      >
                        {isConfirming ? '上書き確定' : '保存'}
                      </button>
                      {slot.summary && (
                        <>
                          <button
                            type="button"
                            data-testid={`load-slot-btn-${slot.slotIndex}`}
                            onClick={() => {
                              setConfirmOverwriteSlotId(null);
                              onLoadSlot(slot.slotIndex);
                            }}
                            className="min-h-8 px-2.5 py-1 rounded text-[11px] font-bold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer flex items-center gap-1"
                          >
                            <FolderOpen className="w-3 h-3" />
                            読込
                          </button>
                          <button
                            type="button"
                            data-testid={`delete-slot-btn-${slot.slotIndex}`}
                            onClick={() => {
                              setConfirmOverwriteSlotId(null);
                              onDeleteSlot(slot.slotIndex);
                            }}
                            aria-label={`スロット${slot.slotIndex}を削除`}
                            className="min-h-8 min-w-8 p-1.5 rounded bg-slate-700 hover:bg-red-700 text-slate-200 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  {isConfirming && slot.summary && (
                    <div className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-amber-950/70 border border-amber-400/60 text-[10.5px] text-amber-200">
                      <span>既存のセーブを上書きしますか？</span>
                      <button
                        type="button"
                        onClick={() => setConfirmOverwriteSlotId(null)}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold cursor-pointer"
                      >
                        キャンセル
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {protectedSummary && (
          <button
            type="button"
            data-testid="restore-protected-pause-btn"
            onClick={onRestoreProtected}
            className="w-full py-2 px-3 rounded-lg border border-amber-400/60 bg-amber-950/45 hover:bg-amber-900/55 text-amber-100 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
              保護された前の都市を復元
            </span>
            <span className="text-[11px] text-amber-200 tabular-nums">
              {protectedSummary.cityName} · {protectedSummary.day}日目
            </span>
          </button>
        )}

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full min-h-11 py-2.5 rounded-lg font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: '#0284c7', color: '#ffffff', border: '1px solid #7dd3fc' }}
          >
            <Play className="w-4 h-4 fill-current" />
            開発を再開する
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onOpenTutorial}
              className="min-h-10 py-2 px-2.5 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-emerald-200 cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-emerald-300" />
              チュートリアル
            </button>
            <button
              type="button"
              onClick={onOpenTrailer}
              className="min-h-10 py-2 px-2.5 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-200 cursor-pointer"
            >
              <Film className="w-3.5 h-3.5 text-sky-300" />
              実プレイ映像 (9:16)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportSave}
              className="min-h-10 py-2 px-2.5 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-sky-300" />
              書き出し (JSON)
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-10 py-2 px-2.5 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 cursor-pointer"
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

          {confirmResetOpen ? (
            <div
              data-testid="reset-confirm-box"
              className="rounded-lg border border-red-400/60 bg-red-950/50 p-3 space-y-2"
            >
              <div className="flex items-start gap-2 text-xs text-red-100 font-semibold leading-snug">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>
                  現在の自動セーブを初期化して新しいマップでやり直しますか？（最高人口記録と手動スロットは保持されます）
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="confirm-reset-btn"
                  onClick={() => {
                    setConfirmResetOpen(false);
                    onResetCity();
                  }}
                  className="min-h-9 py-1.5 px-2 rounded-md text-xs font-extrabold bg-red-600 hover:bg-red-500 text-white cursor-pointer"
                >
                  本当にリセット
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="min-h-9 py-1.5 px-2 rounded-md text-xs font-bold bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
                >
                  キャンセル
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              data-testid="open-reset-confirm-btn"
              onClick={() => setConfirmResetOpen(true)}
              className="w-full min-h-10 py-2.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              新しいマップでやり直す（既存記録保護）
            </button>
          )}
          <button
            type="button"
            onClick={onBackToTitle}
            className="w-full min-h-10 py-2.5 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            タイトル画面へ戻る
          </button>
        </div>
      </div>
    </div>
  );
};
