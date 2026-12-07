import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  Film,
  Hammer,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Square,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import { CityViewport } from '../three/CityViewport';
import {
  SHOWCASE_CHAPTERS,
  SHOWCASE_DURATION,
  createShowcaseDirectorSession,
} from '../sim/gameplayDirector';

interface ShowcasePlayerProps {
  embedded?: boolean;
  onClose?: () => void;
  onPlayNow?: () => void;
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export const ShowcasePlayer: React.FC<ShowcasePlayerProps> = ({
  embedded = false,
  onClose,
  onPlayNow,
}) => {
  const director = useMemo(() => createShowcaseDirectorSession(), []);
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordStatus, setRecordStatus] = useState<string>(
    '実際の3Dプレイ映像を 9:16 (1080×1920) のYouTubeショート用動画として書き出せます',
  );
  const [readyVideoUrl, setReadyVideoUrl] = useState<{ url: string; filename: string } | null>(null);

  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const recordingRef = useRef(recording);
  recordingRef.current = recording;
  const timeRef = useRef(currentTime);
  timeRef.current = currentTime;

  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stopExportRef = useRef<(() => void) | null>(null);

  const frame = useMemo(() => director.stepTo(currentTime), [director, currentTime]);
  const frameRef = useRef(frame);
  frameRef.current = frame;

  // Lightweight upbeat procedural BGM synth
  const ensureAudioEngine = useCallback(() => {
    if (!audioCtxRef.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        const ctx = new AC();
        audioCtxRef.current = ctx;
        mediaDestRef.current = ctx.createMediaStreamDestination();
      }
    }
    if (audioCtxRef.current?.state === 'suspended') {
      void audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  useEffect(() => {
    if (!playing || (!audioEnabled && !recording)) return;
    const ctx = ensureAudioEngine();
    if (!ctx) return;

    const chords = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0],
    ];
    let step = 0;
    const id = window.setInterval(() => {
      if (!playingRef.current) return;
      const now = ctx.currentTime;
      const chord = chords[Math.floor(step / 4) % chords.length];
      const freq = chord[step % chord.length] * (step % 8 === 7 ? 2 : 1);
      step++;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.075, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      if (audioEnabled) {
        gain.connect(ctx.destination);
      }
      if (mediaDestRef.current) {
        gain.connect(mediaDestRef.current);
      }
      osc.start(now);
      osc.stop(now + 0.36);
    }, 310);

    return () => window.clearInterval(id);
  }, [playing, audioEnabled, recording, ensureAudioEngine]);

  // Playback tick loop
  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();

    const stepLoop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;
      const next = timeRef.current + dt;
      if (next >= SHOWCASE_DURATION) {
        if (recordingRef.current && stopExportRef.current) {
          timeRef.current = SHOWCASE_DURATION;
          setCurrentTime(SHOWCASE_DURATION);
          stopExportRef.current();
          return;
        }
        timeRef.current = 0;
        setCurrentTime(0);
      } else {
        timeRef.current = next;
        setCurrentTime(next);
      }
      rafId = requestAnimationFrame(stepLoop);
    };
    rafId = requestAnimationFrame(stepLoop);
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  // Composite live 3D 9:16 WebGL canvas + sharp 9:16 HUD onto 1080x1920 recording canvas while recording
  useEffect(() => {
    if (!recording) return;
    let rafId = 0;

    const paintFrame = () => {
      const target = exportCanvasRef.current;
      const glCanvas = webglCanvasRef.current;
      const f = frameRef.current;
      if (target && glCanvas && glCanvas.width > 0 && glCanvas.height > 0) {
        const ctx = target.getContext('2d');
        if (ctx) {
          const W = target.width; // 1080
          const H = target.height; // 1920
          ctx.fillStyle = '#050a14';
          ctx.fillRect(0, 0, W, H);

          // Cover-fit WebGL 9:16 stream cleanly onto 1080x1920
          const srcAsp = glCanvas.width / glCanvas.height;
          const dstAsp = W / H;
          let sx = 0;
          let sy = 0;
          let sw = glCanvas.width;
          let sh = glCanvas.height;
          if (srcAsp > dstAsp) {
            sw = glCanvas.height * dstAsp;
            sx = (glCanvas.width - sw) / 2;
          } else {
            sh = glCanvas.width / dstAsp;
            sy = (glCanvas.height - sh) / 2;
          }
          ctx.drawImage(glCanvas, sx, sy, sw, sh, 0, 0, W, H);

          // 9:16 Top HUD Bar (exact match to live game look)
          ctx.save();
          roundRectPath(ctx, 36, 48, W - 72, 114, 24);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fill();
          ctx.lineWidth = 2.5;
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.stroke();

          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 28px system-ui, sans-serif';
          ctx.fillText(`SKYLINE ARCHITECT · ${f.city.cityName}`, 64, 92);

          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 30px system-ui, sans-serif';
          const statsLine = `${f.city.day}日目   人口 ${f.city.metrics.population.toLocaleString()}人   $${f.city.funds.toLocaleString()}   幸福度 ${f.city.metrics.happiness}%`;
          ctx.fillText(statsLine, 64, 138);

          // Caption box
          roundRectPath(ctx, 36, 178, W - 72, 108, 20);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#bae6fd';
          ctx.font = 'bold 28px system-ui, sans-serif';
          ctx.fillText(f.caption.slice(0, 28), 64, 224);
          if (f.caption.length > 28) {
            ctx.fillText(f.caption.slice(28), 64, 264);
          }

          // Active Event Pill when active
          if (f.activeEvent) {
            roundRectPath(ctx, 56, 304, W - 112, 72, 18);
            ctx.fillStyle = 'rgba(146, 64, 14, 0.92)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
            ctx.stroke();
            ctx.fillStyle = '#fef3c7';
            ctx.font = 'bold 28px system-ui, sans-serif';
            ctx.fillText(`イベント: ${f.activeEvent.title}`, 84, 350);
          }

          // Bottom active tool dock banner
          roundRectPath(ctx, 36, H - 156, W - 72, 92, 22);
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
          ctx.stroke();
          ctx.fillStyle = '#7dd3fc';
          ctx.font = 'bold 24px system-ui, sans-serif';
          ctx.fillText('操作中ツール · 実際のプレイ映像 (9:16)', 64, H - 118);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 32px system-ui, sans-serif';
          ctx.fillText(f.toolLabel, 64, H - 80);
          ctx.restore();
        }
      }
      if (recordingRef.current) {
        rafId = requestAnimationFrame(paintFrame);
      }
    };
    rafId = requestAnimationFrame(paintFrame);
    return () => cancelAnimationFrame(rafId);
  }, [recording]);

  // Cleanup active recorder / URLs on unmount
  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    setRecording(false);
    setPlaying(false);
  }, []);
  stopExportRef.current = stopRecording;

  const startVideoExport = useCallback(() => {
    if (recordingRef.current) {
      stopRecording();
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      setRecordStatus('このブラウザは録画書き出しに未対応です（Chrome/Edge/Safari推奨）');
      return;
    }

    const expCanvas = document.createElement('canvas');
    expCanvas.width = 1080;
    expCanvas.height = 1920;
    exportCanvasRef.current = expCanvas;

    const mimeCandidates = [
      'video/mp4;codecs=avc1,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
    const isMp4 = mimeType.includes('mp4');

    ensureAudioEngine();
    const videoStream = expCanvas.captureStream(30);
    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (mediaDestRef.current) {
      for (const t of mediaDestRef.current.stream.getAudioTracks()) {
        tracks.push(t);
      }
    }
    const combinedStream = new MediaStream(tracks);

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(
        combinedStream,
        mimeType ? { mimeType, videoBitsPerSecond: 6_500_000 } : { videoBitsPerSecond: 6_500_000 },
      );
    } catch {
      setRecordStatus('動画エンコーダの起動に失敗しました');
      return;
    }

    recordedChunksRef.current = [];
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        recordedChunksRef.current.push(ev.data);
      }
    };

    recorder.onstop = () => {
      const outType = mimeType || 'video/webm';
      const ext = isMp4 ? 'mp4' : 'webm';
      const blob = new Blob(recordedChunksRef.current, { type: outType });
      const filename = `skyline-architect-gameplay-9x16.${ext}`;
      const url = URL.createObjectURL(blob);
      setReadyVideoUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return { url, filename };
      });
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setRecordStatus(`9:16 動画保存完了: ${filename}（YouTube Shortsそのままアップロード可能）`);
    };

    timeRef.current = 0;
    setCurrentTime(0);
    setRecording(true);
    setPlaying(true);
    setRecordStatus('9:16 (1080×1920) 実プレイ映像を録画中…（途中で停止保存もできます）');
    recorder.start(250);
  }, [ensureAudioEngine, stopRecording]);

  const handleSaveStandaloneHtml = useCallback(() => {
    const targetUrl =
      typeof window !== 'undefined' ? `${window.location.origin}/?showcase=1&embedded=1` : './index.html?showcase=1';
    const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Skyline Architect — 9:16 公式実プレイ紹介映像</title>
<style>
  html, body { margin: 0; padding: 0; height: 100%; background: #050a14; color: #f8fafc; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .frame { width: min(94vw, 430px); aspect-ratio: 9 / 16; max-height: 90vh; border-radius: 18px; overflow: hidden; border: 2px solid rgba(56,189,248,0.65); box-shadow: 0 24px 70px rgba(0,0,0,0.75); }
  iframe { width: 100%; height: 100%; border: 0; display: block; }
  .bar { margin-top: 10px; font-size: 12px; color: #94a3b8; }
  a { color: #38bdf8; font-weight: 700; text-decoration: none; }
</style>
</head>
<body>
  <div class="frame">
    <iframe src="${targetUrl}" allow="autoplay" title="Skyline Architect 9:16 実プレイ映像"></iframe>
  </div>
  <div class="bar">Skyline Architect 9:16 実プレイ紹介映像 · <a href="${targetUrl.replace('?showcase=1&embedded=1', '')}">本編をプレイ</a></div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'skyline-architect-showcase-9x16.html';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }, []);

  return (
    <div
      data-testid="showcase-player"
      className="w-full h-full flex flex-col md:flex-row items-center justify-start md:justify-center gap-3 sm:gap-5 p-2.5 sm:p-4 overflow-y-auto bg-slate-950 text-slate-100"
    >
      {/* 9:16 Portrait Real Gameplay Stage */}
      <div className="shrink-0 flex flex-col items-center">
        <div
          data-testid="showcase-9x16-stage"
          className={`relative rounded-2xl overflow-hidden border-2 shadow-2xl bg-slate-950 aspect-[9/16] max-w-[92vw] ${
            embedded ? 'h-[min(58dvh,500px)] md:h-[min(76dvh,640px)]' : 'h-[min(54dvh,480px)] md:h-[min(74dvh,640px)]'
          }`}
          style={{
            borderColor: 'rgba(56, 189, 248, 0.72)',
          }}
        >
          {/* ACTUAL LIVE 3D ENGINE */}
          <CityViewport
            cityState={frame.city}
            screenState="playing"
            activeTool="inspect"
            roadElevation={0}
            embedUtilities={false}
            infoView="normal"
            timeOfDay={frame.timeOfDay}
            selectedTile={null}
            cameraResetTrigger={0}
            preserveDrawingBuffer={true}
            interactive={false}
            cameraOverride={frame.camera}
            onCanvasReady={(c) => {
              webglCanvasRef.current = c;
            }}
            onApplyTool={() => {}}
            onSelectTile={() => {}}
          />

          {/* Live 9:16 In-Game Top Stats Overlay */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 right-2.5 flex flex-col gap-1.5 z-10">
            <div
              className="px-2.5 py-2 rounded-xl border"
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.90)',
                borderColor: 'rgba(56, 189, 248, 0.5)',
              }}
            >
              <div className="flex items-center justify-between text-[10px] font-extrabold text-sky-300">
                <span>{frame.city.cityName} · {frame.city.day}日目</span>
                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-sky-200">
                  9:16 実プレイ
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] font-bold tabular-nums text-white">
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3 h-3 text-emerald-400" />
                  {frame.city.metrics.population.toLocaleString()}人
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wallet className="w-3 h-3 text-amber-300" />
                  ${frame.city.funds.toLocaleString()}
                </span>
                <span className="text-sky-200">満足 {frame.city.metrics.happiness}%</span>
              </div>
            </div>

            <div
              className="px-2.5 py-1.5 rounded-lg border text-[11px] font-bold text-slate-100 leading-snug"
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.84)',
                borderColor: 'rgba(148, 163, 184, 0.45)',
              }}
            >
              {frame.caption}
            </div>

            {frame.activeEvent && (
              <div
                className="px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 text-[10.5px] font-extrabold"
                style={{
                  backgroundColor: 'rgba(146, 64, 14, 0.92)',
                  borderColor: 'rgba(251, 191, 36, 0.85)',
                  color: '#fef3c7',
                }}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="truncate">イベント: {frame.activeEvent.title}</span>
              </div>
            )}
          </div>

          {/* Recording badge */}
          {recording && (
            <div className="pointer-events-none absolute top-2 right-2 z-20 px-2 py-1 rounded-md bg-red-600/95 border border-red-200 text-[10px] font-extrabold text-white tabular-nums">
              REC 9:16 {formatSec(currentTime)}
            </div>
          )}

          {/* Live Bottom Active Tool Dock Indicator */}
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 right-2.5 z-10">
            <div
              className="px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.88)',
                borderColor: 'rgba(56, 189, 248, 0.55)',
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Hammer className="w-4 h-4 text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[9.5px] font-bold text-sky-300 leading-none">操作中ツール</div>
                  <div className="text-xs font-extrabold text-white truncate mt-0.5">{frame.toolLabel}</div>
                </div>
              </div>
              <span className="text-[10px] font-bold tabular-nums text-slate-300 shrink-0">
                {formatSec(currentTime)} / {formatSec(SHOWCASE_DURATION)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Showcase Controls & Export Rail */}
      <div className="w-full max-w-md md:w-80 flex flex-col gap-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-sky-300 flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5" />
              <span>9:16 縦型 · 実際の3Dプレイ映像</span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-white mt-0.5">
              Skyline Architect 公式ショート映像
            </h2>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="min-w-9 min-h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Transport + Timeline */}
        <div
          className="p-3 rounded-xl border space-y-2.5"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)', borderColor: 'rgba(71, 85, 105, 0.75)' }}
        >
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              data-testid="showcase-play-pause-btn"
              onClick={() => setPlaying((p) => !p)}
              className="min-h-9 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 border border-sky-300/60 text-xs font-extrabold text-white inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{playing ? '一時停止' : '再生'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                timeRef.current = 0;
                setCurrentTime(0);
                setPlaying(true);
              }}
              className="min-h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>最初から</span>
            </button>
            <button
              type="button"
              onClick={() => {
                ensureAudioEngine();
                setAudioEnabled((a) => !a);
              }}
              className="min-h-9 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              {audioEnabled ? <Volume2 className="w-3.5 h-3.5 text-sky-300" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{audioEnabled ? 'BGM ON' : 'BGM OFF'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={SHOWCASE_DURATION}
              step={0.1}
              value={currentTime}
              onChange={(e) => {
                const v = Number(e.target.value);
                timeRef.current = v;
                setCurrentTime(v);
              }}
              aria-label="プレイ映像タイムライン"
              className="flex-1 accent-sky-400 cursor-pointer"
            />
            <span className="text-[11px] font-bold tabular-nums text-slate-300 shrink-0">
              {formatSec(currentTime)} / {formatSec(SHOWCASE_DURATION)}
            </span>
          </div>

          {/* Chapters */}
          <div className="flex flex-wrap gap-1">
            {SHOWCASE_CHAPTERS.map((ch) => {
              const active = frame.chapterId === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    timeRef.current = ch.time;
                    setCurrentTime(ch.time);
                    setPlaying(true);
                  }}
                  className="px-2 py-1 rounded-md border text-[10.5px] font-bold whitespace-nowrap cursor-pointer"
                  style={{
                    backgroundColor: active ? 'rgba(2, 132, 199, 0.35)' : 'rgba(30, 41, 59, 0.9)',
                    borderColor: active ? '#38bdf8' : 'rgba(71, 85, 105, 0.6)',
                    color: active ? '#e0f2fe' : '#cbd5e1',
                  }}
                >
                  {ch.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* YouTube 9:16 Video & Publishable HTML Download Actions */}
        <div
          className="p-3 rounded-xl border space-y-2"
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.92)', borderColor: 'rgba(56, 189, 248, 0.45)' }}
        >
          <button
            type="button"
            data-testid="showcase-download-video-btn"
            onClick={startVideoExport}
            className="w-full min-h-11 px-3 rounded-lg border text-xs font-extrabold text-white flex items-center justify-center gap-2 cursor-pointer"
            style={{
              backgroundColor: recording ? '#b91c1c' : '#dc2626',
              borderColor: '#fca5a5',
            }}
          >
            {recording ? (
              <>
                <Square className="w-4 h-4 fill-current" />
                <span>録画停止して今すぐ動画保存 (9:16)</span>
              </>
            ) : (
              <>
                <Video className="w-4 h-4" />
                <span>YouTube Shorts用 9:16動画をDL</span>
              </>
            )}
          </button>

          {readyVideoUrl && (
            <a
              href={readyVideoUrl.url}
              download={readyVideoUrl.filename}
              className="w-full min-h-9 px-3 rounded-lg border border-emerald-400/70 bg-emerald-700/80 hover:bg-emerald-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{readyVideoUrl.filename} を再保存</span>
            </a>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="download-showcase-html-btn"
              onClick={handleSaveStandaloneHtml}
              className="flex-1 min-h-9 px-2.5 rounded-lg border border-sky-400/70 bg-sky-700/80 hover:bg-sky-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>公開用HTMLを保存</span>
            </button>
            <a
              href="./showcase.html"
              target="_top"
              className="min-h-9 px-2.5 rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>単体ページ</span>
            </a>
          </div>

          {onPlayNow && (
            <button
              type="button"
              onClick={onPlayNow}
              className="w-full min-h-10 px-3 rounded-lg border border-emerald-400/70 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>この街を今すぐプレイする</span>
            </button>
          )}

          <p className="text-[10.5px] text-amber-200 font-semibold leading-relaxed" aria-live="polite">
            {recordStatus}
          </p>
        </div>
      </div>
    </div>
  );
};
