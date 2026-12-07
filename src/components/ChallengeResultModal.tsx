import React from 'react';
import { AlertTriangle, Award, Compass, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { ChallengeResult } from '../sim/types';

interface ChallengeResultModalProps {
  cityName: string;
  result: ChallengeResult;
  bestPopulation: number;
  onRetryChallenge: () => void;
  onContinueEndless: () => void;
  onBackToTitle: () => void;
}

export const ChallengeResultModal: React.FC<ChallengeResultModalProps> = ({
  cityName,
  result,
  bestPopulation,
  onRetryChallenge,
  onContinueEndless,
  onBackToTitle,
}) => {
  const isVictory = result.outcome === 'victory';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.82)' }}
      role="dialog"
      aria-modal="true"
      aria-label="チャレンジモード結果"
      data-testid="challenge-result-modal"
    >
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'rgba(15, 23, 42, 0.98)',
          borderColor: isVictory ? 'rgba(251, 191, 36, 0.7)' : 'rgba(248, 113, 113, 0.7)',
          color: '#f8fafc',
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: isVictory ? 'rgba(217, 119, 6, 0.25)' : 'rgba(185, 28, 28, 0.28)',
              border: isVictory ? '1px solid #fbbf24' : '1px solid #f87171',
            }}
          >
            {isVictory ? (
              <Trophy className="w-6 h-6 text-amber-300" />
            ) : (
              <AlertTriangle className="w-6 h-6 text-red-400" />
            )}
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
              {isVictory ? '60日間チャレンジ完走' : '財政破綻（3日連続赤字）'}
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
              {cityName} — {isVictory ? '任期満了！街の発展を成し遂げました' : '任期途中で破産終了しました'}
            </h2>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-700/80 text-center space-y-1">
          <div className="text-[11px] font-bold text-slate-400">最終都市評価スコア</div>
          <div className="text-3xl font-black tabular-nums text-amber-300">
            {result.score.toLocaleString()} pts
          </div>
          {result.isNewRecord && (
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-xs font-extrabold text-emerald-300 mt-1">
              <Sparkles className="w-3.5 h-3.5" />
              最高人口記録を更新！ ({bestPopulation.toLocaleString()}人)
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center tabular-nums">
          <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700">
            <div className="text-[10px] text-slate-400">最終人口</div>
            <div className="text-sm font-extrabold text-white">{result.finalPopulation.toLocaleString()}人</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700">
            <div className="text-[10px] text-slate-400">残余資金</div>
            <div className="text-sm font-extrabold text-emerald-300">${result.finalFunds.toLocaleString()}</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700">
            <div className="text-[10px] text-slate-400">市民幸福度</div>
            <div className="text-sm font-extrabold text-sky-300">{result.finalHappiness}%</div>
          </div>
          <div className="p-2.5 rounded-lg bg-slate-800/80 border border-slate-700">
            <div className="text-[10px] text-slate-400">市長支持率</div>
            <div className="text-sm font-extrabold text-amber-300">{result.finalApproval}%</div>
          </div>
        </div>

        <div className="text-xs text-slate-300 flex items-center justify-between px-1">
          <span className="flex items-center gap-1">
            <Award className="w-4 h-4 text-amber-400" />
            歴代最高人口記録
          </span>
          <span className="font-extrabold tabular-nums text-white">{bestPopulation.toLocaleString()} 人</span>
        </div>

        <div className="flex flex-col gap-2 pt-1">
          {isVictory && (
            <button
              type="button"
              onClick={onContinueEndless}
              className="w-full py-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 border border-sky-300/60 text-sm font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              このままエンドレスモードで発展を続ける
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRetryChallenge}
              className="py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 border border-emerald-400/60 text-xs font-extrabold text-white flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              チャレンジ再挑戦
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 flex items-center justify-center cursor-pointer"
            >
              タイトルへ戻る
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
