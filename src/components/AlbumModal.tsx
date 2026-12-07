import React, { useState } from 'react';
import { Camera, Download, Heart, Image, X } from 'lucide-react';
import { AlbumEntry } from '../sim/types';

interface AlbumModalProps {
  cityName: string;
  entries: AlbumEntry[];
  weddingPostcardCount: number;
  onCaptureNightPhoto: () => void;
  onClose: () => void;
}

export const AlbumModal: React.FC<AlbumModalProps> = ({
  cityName,
  entries,
  weddingPostcardCount,
  onCaptureNightPhoto,
  onClose,
}) => {
  const [selected, setSelected] = useState<AlbumEntry | null>(entries[entries.length - 1] ?? null);

  const downloadImage = (entry: AlbumEntry) => {
    if (!entry.imageDataUrl) return;
    const a = document.createElement('a');
    a.href = entry.imageDataUrl;
    a.download = `skyline-${entry.kind}-day${entry.day}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.76)' }}
      role="dialog"
      aria-modal="true"
      aria-label="記念写真・絵葉書アルバム"
      data-testid="album-modal"
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-2xl border shadow-2xl overflow-hidden flex flex-col"
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.98)',
          borderColor: 'rgba(56, 189, 248, 0.55)',
          color: '#f8fafc',
        }}
      >
        <div
          className="flex items-center justify-between px-4 sm:px-5 py-3 border-b"
          style={{ backgroundColor: 'rgba(11, 18, 32, 0.95)', borderColor: 'rgba(71, 85, 105, 0.7)' }}
        >
          <div className="flex items-center gap-2.5">
            <Image className="w-5 h-5 text-sky-400" />
            <div>
              <h2 className="text-sm sm:text-base font-extrabold">{cityName} — 夜景写真 &amp; 挙式絵葉書アルバム</h2>
              <p className="text-[11px] text-slate-400">
                収録 {entries.length}点（挙式絵葉書 {weddingPostcardCount}枚）
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="album-capture-btn"
              onClick={onCaptureNightPhoto}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 border border-sky-300/60 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>今すぐ撮影</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="アルバムを閉じる"
              className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {selected && (
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/80 flex flex-col sm:flex-row gap-3 items-start">
              {selected.imageDataUrl ? (
                <img
                  src={selected.imageDataUrl}
                  alt={selected.title}
                  className="w-full sm:w-64 aspect-video object-cover rounded-lg border border-slate-700 shrink-0"
                />
              ) : (
                <div className="w-full sm:w-64 aspect-video rounded-lg border border-pink-400/50 bg-gradient-to-br from-pink-950/80 via-slate-900 to-sky-950/80 flex flex-col items-center justify-center p-3 text-center shrink-0">
                  <Heart className="w-8 h-8 text-pink-400 mb-1" />
                  <div className="text-xs font-extrabold text-pink-200">{selected.title}</div>
                  <div className="text-[10px] text-slate-300 mt-0.5">{selected.day}日目 記念発行</div>
                </div>
              )}
              <div className="flex-1 space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-extrabold bg-sky-500/20 border border-sky-400/50 text-sky-200">
                  {selected.kind === 'wedding_postcard' ? '船上ウェディング絵葉書' : '市長撮影・夜景スナップ'} · {selected.day}日目
                </div>
                <h3 className="text-sm font-extrabold text-white">{selected.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{selected.caption}</p>
                {selected.imageDataUrl && (
                  <button
                    type="button"
                    onClick={() => downloadImage(selected)}
                    className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PNG画像を保存
                  </button>
                )}
              </div>
            </div>
          )}

          {entries.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400 space-y-2">
              <Camera className="w-8 h-8 mx-auto text-slate-500" />
              <p>まだ写真や絵葉書がありません。「夜景撮影」ボタンや「港の式場」の船上挙式で思い出が保存されます。</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {[...entries].reverse().map((entry) => {
                const isSel = selected?.id === entry.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelected(entry)}
                    className="p-2 rounded-xl border text-left transition-colors cursor-pointer space-y-1.5"
                    style={{
                      backgroundColor: isSel ? 'rgba(14, 165, 233, 0.22)' : 'rgba(15, 23, 42, 0.85)',
                      borderColor: isSel ? '#38bdf8' : 'rgba(71, 85, 105, 0.7)',
                    }}
                  >
                    {entry.imageDataUrl ? (
                      <img
                        src={entry.imageDataUrl}
                        alt={entry.title}
                        className="w-full aspect-video object-cover rounded border border-slate-700"
                      />
                    ) : (
                      <div className="w-full aspect-video rounded border border-pink-400/40 bg-gradient-to-br from-pink-950/70 to-sky-950/70 flex items-center justify-center">
                        <Heart className="w-6 h-6 text-pink-300" />
                      </div>
                    )}
                    <div className="text-[11px] font-bold text-white truncate">{entry.title}</div>
                    <div className="text-[10px] text-slate-400 truncate">{entry.day}日目</div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
