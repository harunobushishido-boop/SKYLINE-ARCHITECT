import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Compass,
  Sparkles,
  X,
} from 'lucide-react';
import { CityState, SimSpeed, ToolId } from '../sim/types';
import { TUTORIAL_STEPS, computeTutorialProgress } from '../sim/tutorial';

interface TutorialGuideProps {
  city: CityState;
  onSelectTool: (tool: ToolId) => void;
  onChangeSpeed: (speed: SimSpeed) => void;
  onComplete: () => void;
  onDismiss: () => void;
}

export const TutorialGuide: React.FC<TutorialGuideProps> = ({
  city,
  onSelectTool,
  onChangeSpeed,
  onComplete,
  onDismiss,
}) => {
  const progress = computeTutorialProgress(city);
  const [stepIndex, setStepIndex] = useState<number>(progress.suggestedStepIndex);
  const [collapsed, setCollapsed] = useState(false);

  // Auto-advance forward as the player achieves steps
  useEffect(() => {
    setStepIndex((prev) => {
      if (progress.suggestedStepIndex > prev) {
        return progress.suggestedStepIndex;
      }
      return prev;
    });
  }, [progress.suggestedStepIndex]);

  const step = TUTORIAL_STEPS[stepIndex] ?? TUTORIAL_STEPS[0];
  const isDone = progress.completedStepFlags[step.id];

  const renderLiveStatusText = () => {
    if (step.id === 'roads') {
      return `進捗: 道路 ${Math.min(3, progress.roadCount)} / 3 マス`;
    }
    if (step.id === 'lifelines') {
      return `電力:${progress.hasPower ? 'OK' : '未'} · 水道:${progress.hasWater ? 'OK' : '未'} · ごみ:${progress.hasWaste ? 'OK' : '未'}`;
    }
    if (step.id === 'zones') {
      return `進捗: 区画 ${Math.min(4, progress.zonedCount)} / 4 マス`;
    }
    if (step.id === 'growth') {
      return `進捗: 人口 ${progress.population} / 10 人`;
    }
    if (step.id === 'advanced') {
      return progress.hasAdvancedFeature ? '達成済み！次のステップへ進めます' : '公園・駐車場・駅・病院のいずれかを配置';
    }
    return 'すべての基本ステップを完了しました';
  };

  if (collapsed) {
    return (
      <div
        data-testid="tutorial-guide-collapsed"
        className="pointer-events-auto fixed top-14 sm:top-3 left-2.5 sm:left-1/2 sm:-translate-x-1/2 z-20 max-w-[calc(100vw-104px)] sm:max-w-[380px]"
      >
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl border shadow-xl"
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.94)',
            borderColor: 'rgba(56, 189, 248, 0.7)',
            color: '#f8fafc',
          }}
        >
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="flex items-center gap-2 text-xs font-bold cursor-pointer min-h-7"
          >
            <Compass className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="truncate max-w-[200px] sm:max-w-[260px]">
              ガイド {step.stepNumber}/{TUTORIAL_STEPS.length}: {step.title}
            </span>
            <ChevronDown className="w-4 h-4 text-sky-300 shrink-0" />
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="チュートリアルを閉じる"
            className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="ゲームチュートリアル"
      data-testid="tutorial-guide"
      className="pointer-events-auto fixed top-14 sm:top-3 left-2.5 right-[88px] sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-[430px] z-20 rounded-2xl border shadow-2xl overflow-hidden"
      style={{
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: 'rgba(56, 189, 248, 0.72)',
        color: '#f8fafc',
      }}
    >
      {/* Progress Track */}
      <div className="h-1.5 w-full bg-slate-800 flex">
        {TUTORIAL_STEPS.map((s, idx) => (
          <div
            key={s.id}
            className="flex-1 transition-colors duration-300"
            style={{
              backgroundColor:
                progress.completedStepFlags[s.id]
                  ? '#10b981'
                  : idx === stepIndex
                    ? '#38bdf8'
                    : 'transparent',
            }}
          />
        ))}
      </div>

      <div className="p-3 sm:p-3.5 space-y-2.5">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>
                市長ガイド · STEP {step.stepNumber} / {TUTORIAL_STEPS.length}
              </span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-white mt-0.5 leading-snug">
              {step.title}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="チュートリアルを折り畳む"
              title="小さく折り畳む"
              className="min-w-9 min-h-9 sm:min-w-7 sm:min-h-7 rounded-lg hover:bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-testid="tutorial-dismiss-btn"
              onClick={onDismiss}
              aria-label="チュートリアルを閉じる"
              title="チュートリアルをスキップ"
              className="min-w-9 min-h-9 sm:min-w-7 sm:min-h-7 rounded-lg hover:bg-slate-800 text-slate-300 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <p className="text-[11.5px] sm:text-xs text-slate-200 leading-relaxed">{step.description}</p>

        {/* Live objective checklist row */}
        <div
          className="px-2.5 py-2 rounded-xl border flex flex-wrap items-center justify-between gap-1.5 text-[11px]"
          style={{
            backgroundColor: isDone ? 'rgba(6, 78, 59, 0.45)' : 'rgba(30, 41, 59, 0.85)',
            borderColor: isDone ? 'rgba(52, 211, 153, 0.6)' : 'rgba(71, 85, 105, 0.75)',
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {isDone ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <Circle className="w-4 h-4 text-sky-400 shrink-0" />
            )}
            <span className="font-bold text-slate-100 truncate">{step.checklistLabel}</span>
          </div>
          <span className="text-[10.5px] font-semibold tabular-nums text-sky-200 shrink-0">
            {renderLiveStatusText()}
          </span>
        </div>

        {/* Footer action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              aria-label="前のステップ"
              className="min-h-9 px-2 rounded-lg border border-slate-700 bg-slate-800/90 hover:bg-slate-700 disabled:opacity-40 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={stepIndex >= TUTORIAL_STEPS.length - 1}
              onClick={() => setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
              aria-label="次のステップ"
              className="min-h-9 px-2 rounded-lg border border-slate-700 bg-slate-800/90 hover:bg-slate-700 disabled:opacity-40 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {step.recommendedTool && (
              <button
                type="button"
                data-testid="tutorial-action-btn"
                onClick={() => onSelectTool(step.recommendedTool!)}
                className="min-h-9 px-2.5 sm:px-3 rounded-lg border text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                style={{
                  backgroundColor: '#0284c7',
                  borderColor: '#7dd3fc',
                  color: '#ffffff',
                }}
              >
                {step.actionLabel}
              </button>
            )}
            {step.recommendedSpeed && (
              <button
                type="button"
                data-testid="tutorial-speed-btn"
                onClick={() => onChangeSpeed(step.recommendedSpeed!)}
                className="min-h-9 px-3 rounded-lg border text-xs font-bold cursor-pointer transition-colors"
                style={{
                  backgroundColor: '#059669',
                  borderColor: '#34d399',
                  color: '#ffffff',
                }}
              >
                {step.actionLabel}
              </button>
            )}
            {step.id === 'complete' ? (
              <button
                type="button"
                data-testid="tutorial-finish-btn"
                onClick={onComplete}
                className="min-h-9 px-3.5 rounded-lg border text-xs font-extrabold cursor-pointer"
                style={{
                  backgroundColor: '#059669',
                  borderColor: '#34d399',
                  color: '#ffffff',
                }}
              >
                ガイドを完了する
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
                className="min-h-9 px-2.5 rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
              >
                次へ
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
