import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CityState,
  GameScreenState,
  InfoViewMode,
  RoadElevation,
  SimSpeed,
  TOOL_SPECS,
  ToolId,
} from './sim/types';
import {
  GridCoord,
  applyToolOnTiles,
  createInitialCityState,
  createTitleShowcaseState,
  getTileInspectorInfo,
  stepSimulationDay,
} from './sim/engine';
import { CityViewport } from './three/CityViewport';
import { TitleOverlay } from './components/TitleOverlay';
import { TopHudBar } from './components/TopHudBar';
import { InfoViewSwitcher } from './components/InfoViewSwitcher';
import { BottomControlDock } from './components/BottomControlDock';
import { BottomStatusBar } from './components/BottomStatusBar';
import { BuildingInspector } from './components/BuildingInspector';
import { PauseModal } from './components/PauseModal';
import { sfx } from './audio/sfx';

export default function App() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [screenState, setScreenState] = useState<GameScreenState>(autostart ? 'playing' : 'title');
  const showcaseRef = useRef<CityState | null>(null);
  if (!showcaseRef.current) {
    showcaseRef.current = createTitleShowcaseState();
  }

  const [city, setCity] = useState<CityState>(() => createInitialCityState('アオゾラ市'));
  const cityStateRef = useRef(city);
  cityStateRef.current = city;
  const [, setSimTick] = useState(0);
  const [activeTool, setActiveTool] = useState<ToolId>('road');
  const [roadElevation, setRoadElevation] = useState<RoadElevation>(0);
  const [embedUtilities, setEmbedUtilities] = useState(true);
  const [infoView, setInfoView] = useState<InfoViewMode>('normal');
  const [speed, setSpeed] = useState<SimSpeed>(1);
  const [selectedTile, setSelectedTile] = useState<GridCoord | null>(null);
  const [muted, setMuted] = useState(false);
  const [cameraResetTrigger, setCameraResetTrigger] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);

  useEffect(() => {
    document.body.dataset.state = screenState;
  }, [screenState]);

  const handleStartGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    sfx.playPlace('ui');
    setScreenState('playing');
  }, []);

  const handleResetCity = useCallback(() => {
    sfx.playPlace('ui');
    const fresh = createInitialCityState('アオゾラ市');
    cityStateRef.current = fresh;
    setCity(fresh);
    setSelectedTile(null);
    setInfoView('normal');
    setActiveTool('road');
    setRoadElevation(0);
    setSpeed(1);
    setCameraResetTrigger((c) => c + 1);
    setScreenState('playing');
  }, []);

  // Simulation day loop
  useEffect(() => {
    if (screenState !== 'playing' || speed === 0) return;
    const intervalMs = speed === 1 ? 2400 : speed === 2 ? 1100 : 450;
    const id = window.setInterval(() => {
      const prev = cityStateRef.current;
      const next: CityState = {
        ...prev,
        grid: prev.grid,
        metrics: { ...prev.metrics },
        rci: { ...prev.rci },
      };
      const { topologyChanged } = stepSimulationDay(next);
      if (topologyChanged) {
        sfx.playPlace('levelup');
      }
      cityStateRef.current = next;
      setCity(next);
      setSimTick((t) => t + 1);
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [screenState, speed]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      if (screenState === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartGame();
        }
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setScreenState((s) => (s === 'playing' ? 'paused' : 'playing'));
        return;
      }

      if (screenState !== 'playing') return;

      if (e.key === ' ') {
        e.preventDefault();
        setSpeed((sp) => (sp === 0 ? 1 : 0));
        return;
      }

      if (e.key === 'PageUp' || e.key === ']') {
        e.preventDefault();
        setActiveTool('road');
        setRoadElevation((el) => Math.min(2, el + 1) as RoadElevation);
        sfx.playPlace('ui');
        return;
      }
      if (e.key === 'PageDown' || e.key === '[') {
        e.preventDefault();
        setActiveTool('road');
        setRoadElevation((el) => Math.max(0, el - 1) as RoadElevation);
        sfx.playPlace('ui');
        return;
      }

      const hotkeyMap: Record<string, ToolId> = {
        q: 'inspect',
        Q: 'inspect',
        '1': 'road',
        '2': 'zone_residential',
        '3': 'zone_commercial',
        '4': 'zone_industrial',
        '5': 'wind_turbine',
        '6': 'coal_plant',
        '7': 'water_tower',
        '8': 'park_small',
        '9': 'fountain_plaza',
        b: 'bulldoze',
        B: 'bulldoze',
        x: 'dezone',
        X: 'dezone',
      };
      if (hotkeyMap[e.key]) {
        setActiveTool(hotkeyMap[e.key]);
        sfx.playPlace('ui');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screenState, handleStartGame]);

  const handleApplyTool = useCallback(
    (tool: ToolId, coords: GridCoord[]) => {
      const prev = cityStateRef.current;
      const next: CityState = {
        ...prev,
        grid: prev.grid,
        unlockedSectors: prev.unlockedSectors.map((row) => [...row]),
        metrics: { ...prev.metrics },
        rci: { ...prev.rci },
      };
      const result = applyToolOnTiles(next, tool, coords, roadElevation, embedUtilities);
      if (!result.applied) {
        if (result.reason) {
          showToast(result.reason);
          sfx.playPlace('error');
        }
        return;
      }
      if (tool === 'road') sfx.playPlace('road');
      else if (tool.startsWith('zone_') || tool === 'dezone') sfx.playPlace('zone');
      else if (tool === 'bulldoze') sfx.playPlace('bulldoze');
      else if (tool === 'expand_area') {
        sfx.playPlace('levelup');
        showToast('新しいエリアを購入し町を拡張しました！');
      } else sfx.playPlace('building');
      cityStateRef.current = next;
      setCity(next);
    },
    [showToast, roadElevation, embedUtilities],
  );

  const handleBulldozeTile = useCallback(
    (x: number, z: number) => {
      handleApplyTool('bulldoze', [{ x, z }]);
      setSelectedTile(null);
    },
    [handleApplyTool],
  );

  const handleToggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      sfx.muted = next;
      return next;
    });
  }, []);

  const displayedCity = screenState === 'title' ? showcaseRef.current : city;
  const inspectorInfo =
    screenState === 'playing' && selectedTile
      ? getTileInspectorInfo(city, selectedTile.x, selectedTile.z)
      : null;

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Isolated 3D WebGL Viewport */}
      <CityViewport
        cityState={displayedCity}
        screenState={screenState}
        activeTool={activeTool}
        roadElevation={roadElevation}
        embedUtilities={embedUtilities}
        infoView={infoView}
        selectedTile={selectedTile}
        cameraResetTrigger={cameraResetTrigger}
        onApplyTool={handleApplyTool}
        onSelectTile={setSelectedTile}
      />

      {/* Title Screen */}
      {screenState === 'title' && <TitleOverlay onStart={handleStartGame} />}

      {/* Playing HUD (Cities: Skylines II Layout) */}
      {screenState !== 'title' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
          {/* Top Corners: Top-Left Blue (i) Info View Toggle & Top-Right Blue Utility Buttons */}
          <div className="flex items-start justify-between px-3 pt-3">
            <div className="flex flex-col gap-2">
              <InfoViewSwitcher
                mode={infoView}
                onChangeMode={(m) => {
                  sfx.playPlace('ui');
                  setInfoView(m);
                }}
              />
              {infoView === 'utility' && (
                <div
                  className="pointer-events-none px-2.5 py-1.5 rounded-md border text-[11px] font-semibold space-y-0.5"
                  style={{
                    backgroundColor: 'rgba(24, 30, 39, 0.94)',
                    borderColor: 'rgba(56, 189, 248, 0.5)',
                    color: '#e2e8f0',
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-sky-400" />
                    インフラ供給中
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-red-400" />
                    電力・水道不足 / 未接続
                  </div>
                </div>
              )}
              {infoView === 'traffic' && (
                <div
                  className="pointer-events-none px-2.5 py-1.5 rounded-md border text-[11px] font-semibold space-y-0.5"
                  style={{
                    backgroundColor: 'rgba(24, 30, 39, 0.94)',
                    borderColor: 'rgba(56, 189, 248, 0.5)',
                    color: '#e2e8f0',
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-emerald-500" />
                    快適交通 / 高地価
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-yellow-400" />
                    やや混雑 / 標準地価
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-red-500" />
                    大渋滞発生
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col items-end gap-3">
              <TopHudBar
                muted={muted}
                onToggleMute={handleToggleMute}
                onResetCamera={() => setCameraResetTrigger((c) => c + 1)}
                onOpenPause={() => setScreenState('paused')}
              />
              {inspectorInfo && (
                <BuildingInspector
                  info={inspectorInfo}
                  onClose={() => setSelectedTile(null)}
                  onBulldoze={handleBulldozeTile}
                />
              )}
            </div>
          </div>

          {/* Toast feedback */}
          {toastMsg && (
            <div
              role="status"
              className="pointer-events-none self-center mb-48 px-4 py-2 rounded-lg border text-xs font-bold shadow-xl"
              style={{
                backgroundColor: 'rgba(127, 29, 29, 0.95)',
                borderColor: '#f87171',
                color: '#fef2f2',
              }}
            >
              {toastMsg}
            </div>
          )}

          {/* Bottom Toolbar + Sub-Panel + Left Tool Options */}
          <BottomControlDock
            population={city.metrics.population}
            rci={city.rci}
            activeTool={activeTool}
            roadElevation={roadElevation}
            embedUtilities={embedUtilities}
            funds={city.funds}
            infoView={infoView}
            onSelectTool={(t) => {
              sfx.playPlace('ui');
              setActiveTool(t);
            }}
            onChangeRoadElevation={(elev) => {
              sfx.playPlace('ui');
              setRoadElevation(elev);
            }}
            onToggleEmbedUtilities={() => {
              sfx.playPlace('ui');
              setEmbedUtilities((v) => !v);
            }}
            onChangeInfoView={(m) => {
              sfx.playPlace('ui');
              setInfoView(m);
            }}
            onResetCamera={() => setCameraResetTrigger((c) => c + 1)}
          />

          {/* Full-width CS2 Bottom Status Bar */}
          <div className="fixed bottom-0 left-0 right-0 z-30">
            <BottomStatusBar
              city={city}
              speed={speed}
              onChangeSpeed={(sp) => {
                sfx.playPlace('ui');
                setSpeed(sp);
              }}
              onRenameCity={(name) => setCity((prev) => ({ ...prev, cityName: name }))}
            />
          </div>
        </div>
      )}

      {screenState === 'playing' && (
        <div className="sr-only" data-testid="active-tool-name">
          {TOOL_SPECS[activeTool].name}
        </div>
      )}

      {/* Pause Modal */}
      {screenState === 'paused' && (
        <PauseModal
          city={city}
          onResume={() => setScreenState('playing')}
          onResetCity={handleResetCity}
          onBackToTitle={() => {
            setSelectedTile(null);
            setScreenState('title');
          }}
        />
      )}
    </main>
  );
}
