import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CityOrdinances,
  CityState,
  GameScreenState,
  InfoViewMode,
  RoadElevation,
  SimSpeed,
  TOOL_SPECS,
  TimeOfDayMode,
  ToolId,
  ZoneType,
} from './sim/types';
import {
  GridCoord,
  applyToolOnTiles,
  createInitialCityState,
  createTitleShowcaseState,
  getTileInspectorInfo,
  repayCityLoan,
  setCityTaxRate,
  stepSimulationDay,
  takeCityLoan,
  toggleCityOrdinance,
  upgradeFacilityAt,
} from './sim/engine';
import {
  SavedCitySummary,
  clearAutoSave,
  deserializeCityState,
  getAutoSaveSummary,
  loadAutoSave,
  saveAutoSave,
  serializeCityState,
} from './sim/storage';
import { CityViewport } from './three/CityViewport';
import { TitleOverlay } from './components/TitleOverlay';
import { TopHudBar } from './components/TopHudBar';
import { InfoViewSwitcher } from './components/InfoViewSwitcher';
import { BottomControlDock } from './components/BottomControlDock';
import { BottomStatusBar } from './components/BottomStatusBar';
import { BuildingInspector } from './components/BuildingInspector';
import { BudgetModal } from './components/BudgetModal';
import { PauseModal } from './components/PauseModal';
import { sfx } from './audio/sfx';

export default function App() {
  const autostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const [screenState, setScreenState] = useState<GameScreenState>(autostart ? 'playing' : 'title');
  const screenStateRef = useRef<GameScreenState>(screenState);
  screenStateRef.current = screenState;

  const showcaseRef = useRef<CityState | null>(null);
  if (!showcaseRef.current) {
    showcaseRef.current = createTitleShowcaseState();
  }

  const [savedSummary, setSavedSummary] = useState<SavedCitySummary | null>(() => getAutoSaveSummary());
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(() => savedSummary?.savedAt ?? null);

  const [city, setCity] = useState<CityState>(() => createInitialCityState('アオゾラ市'));
  const cityStateRef = useRef(city);
  cityStateRef.current = city;
  const [, setSimTick] = useState(0);
  const [activeTool, setActiveTool] = useState<ToolId>('road');
  const [roadElevation, setRoadElevation] = useState<RoadElevation>(0);
  const [embedUtilities, setEmbedUtilities] = useState(true);
  const [infoView, setInfoView] = useState<InfoViewMode>('normal');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayMode>('day');
  const [speed, setSpeed] = useState<SimSpeed>(1);
  const [selectedTile, setSelectedTile] = useState<GridCoord | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [cameraResetTrigger, setCameraResetTrigger] = useState(0);
  const [toast, setToast] = useState<{ msg: string; tone: 'error' | 'info' } | null>(null);
  const toastTimerRef = useRef<number>(0);

  const showToast = useCallback((msg: string, tone: 'error' | 'info' = 'error') => {
    setToast({ msg, tone });
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), tone === 'info' ? 3200 : 2400);
  }, []);

  const persistCityNow = useCallback((state: CityState) => {
    const summary = saveAutoSave(state);
    if (summary) {
      setLastSavedAt(summary.savedAt);
      setSavedSummary(summary);
    }
  }, []);

  useEffect(() => {
    document.body.dataset.state = screenState;
  }, [screenState]);

  // Persist on tab close / reload when in an active game session
  useEffect(() => {
    const handleUnloadSave = () => {
      if (screenStateRef.current !== 'title') {
        saveAutoSave(cityStateRef.current);
      }
    };
    window.addEventListener('beforeunload', handleUnloadSave);
    window.addEventListener('pagehide', handleUnloadSave);
    return () => {
      window.removeEventListener('beforeunload', handleUnloadSave);
      window.removeEventListener('pagehide', handleUnloadSave);
    };
  }, []);

  const handleStartGame = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    sfx.playPlace('ui');
    const fresh = createInitialCityState('アオゾラ市');
    cityStateRef.current = fresh;
    setCity(fresh);
    setSelectedTile(null);
    setBudgetOpen(false);
    setInfoView('normal');
    setActiveTool('road');
    setRoadElevation(0);
    setSpeed(1);
    setCameraResetTrigger((c) => c + 1);
    persistCityNow(fresh);
    setScreenState('playing');
  }, [persistCityNow]);

  const handleResumeSaved = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const loaded = loadAutoSave();
    if (!loaded) {
      showToast('自動セーブデータが見つかりませんでした', 'error');
      setSavedSummary(null);
      return;
    }
    sfx.playPlace('ui');
    cityStateRef.current = loaded.state;
    setCity(loaded.state);
    setLastSavedAt(loaded.summary.savedAt);
    setSavedSummary(loaded.summary);
    setSelectedTile(null);
    setBudgetOpen(false);
    setInfoView('normal');
    setCameraResetTrigger((c) => c + 1);
    setScreenState('playing');
    showToast(`${loaded.summary.cityName}（${loaded.summary.day}日目）を再開しました`, 'info');
  }, [showToast]);

  const handleResetCity = useCallback(() => {
    sfx.playPlace('ui');
    clearAutoSave();
    const fresh = createInitialCityState('アオゾラ市');
    cityStateRef.current = fresh;
    setCity(fresh);
    setSelectedTile(null);
    setBudgetOpen(false);
    setInfoView('normal');
    setActiveTool('road');
    setRoadElevation(0);
    setSpeed(1);
    setCameraResetTrigger((c) => c + 1);
    persistCityNow(fresh);
    setScreenState('playing');
  }, [persistCityNow]);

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
        taxRates: { ...prev.taxRates },
        ordinances: { ...prev.ordinances },
        achievedMilestones: [...prev.achievedMilestones],
      };
      const { topologyChanged, milestoneReached } = stepSimulationDay(next);
      if (topologyChanged) {
        sfx.playPlace('levelup');
      }
      if (milestoneReached) {
        sfx.playPlace('levelup');
        showToast(
          `マイルストーン達成「${milestoneReached.title}」ボーナス +$${milestoneReached.reward.toLocaleString()}`,
          'info',
        );
      }
      cityStateRef.current = next;
      setCity(next);
      setSimTick((t) => t + 1);
      persistCityNow(next);
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [screenState, speed, persistCityNow, showToast]);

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

      if (e.key === 'Escape' && budgetOpen) {
        e.preventDefault();
        setBudgetOpen(false);
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setBudgetOpen(false);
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
  }, [screenState, budgetOpen, handleStartGame]);

  const handleApplyTool = useCallback(
    (tool: ToolId, coords: GridCoord[]) => {
      const prev = cityStateRef.current;
      const next: CityState = {
        ...prev,
        grid: prev.grid,
        unlockedSectors: prev.unlockedSectors.map((row) => [...row]),
        metrics: { ...prev.metrics },
        rci: { ...prev.rci },
        taxRates: { ...prev.taxRates },
        ordinances: { ...prev.ordinances },
        achievedMilestones: [...prev.achievedMilestones],
      };
      const result = applyToolOnTiles(next, tool, coords, roadElevation, embedUtilities);
      if (!result.applied) {
        if (result.reason) {
          showToast(result.reason, 'error');
          sfx.playPlace('error');
        }
        return;
      }
      if (tool === 'road') sfx.playPlace('road');
      else if (tool.startsWith('zone_') || tool === 'dezone') sfx.playPlace('zone');
      else if (tool === 'bulldoze') sfx.playPlace('bulldoze');
      else if (tool === 'expand_area') {
        sfx.playPlace('levelup');
        showToast('新しいエリアを購入し町を拡張しました！', 'info');
      } else sfx.playPlace('building');
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next);
    },
    [showToast, roadElevation, embedUtilities, persistCityNow],
  );

  const handleBulldozeTile = useCallback(
    (x: number, z: number) => {
      handleApplyTool('bulldoze', [{ x, z }]);
      setSelectedTile(null);
    },
    [handleApplyTool],
  );

  const handleUpgradeFacility = useCallback(
    (x: number, z: number) => {
      const prev = cityStateRef.current;
      const next: CityState = {
        ...prev,
        grid: prev.grid,
        metrics: { ...prev.metrics },
        rci: { ...prev.rci },
        taxRates: { ...prev.taxRates },
        ordinances: { ...prev.ordinances },
        achievedMilestones: [...prev.achievedMilestones],
      };
      const res = upgradeFacilityAt(next, x, z);
      if (!res.upgraded) {
        if (res.reason) showToast(res.reason, 'error');
        sfx.playPlace('error');
        return;
      }
      sfx.playPlace('levelup');
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next);
      showToast(`施設を Lv.${res.newLevel} へアップグレードしました！ (-$${res.cost.toLocaleString()})`, 'info');
    },
    [persistCityNow, showToast],
  );

  const handleChangeTax = useCallback(
    (sector: ZoneType, rate: number) => {
      const prev = cityStateRef.current;
      const next: CityState = {
        ...prev,
        metrics: { ...prev.metrics },
        rci: { ...prev.rci },
        taxRates: { ...prev.taxRates },
        ordinances: { ...prev.ordinances },
      };
      setCityTaxRate(next, sector, rate);
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next);
    },
    [persistCityNow],
  );

  const handleToggleOrdinance = useCallback(
    (key: keyof CityOrdinances) => {
      sfx.playPlace('ui');
      const prev = cityStateRef.current;
      const next: CityState = {
        ...prev,
        metrics: { ...prev.metrics },
        rci: { ...prev.rci },
        taxRates: { ...prev.taxRates },
        ordinances: { ...prev.ordinances },
      };
      toggleCityOrdinance(next, key);
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next);
    },
    [persistCityNow],
  );

  const handleTakeLoan = useCallback(() => {
    const prev = cityStateRef.current;
    const next: CityState = {
      ...prev,
      metrics: { ...prev.metrics },
      rci: { ...prev.rci },
      taxRates: { ...prev.taxRates },
      ordinances: { ...prev.ordinances },
    };
    const res = takeCityLoan(next);
    if (!res.ok) {
      if (res.reason) showToast(res.reason, 'error');
      sfx.playPlace('error');
      return;
    }
    sfx.playPlace('building');
    cityStateRef.current = next;
    setCity(next);
    persistCityNow(next);
    showToast('市債を発行し +$10,000 を調達しました', 'info');
  }, [persistCityNow, showToast]);

  const handleRepayLoan = useCallback(() => {
    const prev = cityStateRef.current;
    const next: CityState = {
      ...prev,
      metrics: { ...prev.metrics },
      rci: { ...prev.rci },
      taxRates: { ...prev.taxRates },
      ordinances: { ...prev.ordinances },
    };
    const res = repayCityLoan(next);
    if (!res.ok) {
      if (res.reason) showToast(res.reason, 'error');
      sfx.playPlace('error');
      return;
    }
    sfx.playPlace('ui');
    cityStateRef.current = next;
    setCity(next);
    persistCityNow(next);
    showToast('市債 $10,000 を返済しました', 'info');
  }, [persistCityNow, showToast]);

  const handleRenameCity = useCallback(
    (name: string) => {
      const prev = cityStateRef.current;
      const next: CityState = { ...prev, cityName: name };
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next);
    },
    [persistCityNow],
  );

  const handleExportSave = useCallback(() => {
    const raw = serializeCityState(cityStateRef.current, Date.now());
    const blob = new Blob([raw], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (cityStateRef.current.cityName || 'skyline-city').replace(/[^\w\u3040-\u30ff\u4e00-\u9faf-]+/g, '_');
    a.href = url;
    a.download = `skyline-architect-${safeName}-day${cityStateRef.current.day}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    sfx.playPlace('ui');
    showToast('セーブデータを書き出しました', 'info');
  }, [showToast]);

  const handleImportSave = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const decoded = deserializeCityState(text);
        if (!decoded) {
          showToast('無効なセーブデータ形式です', 'error');
          sfx.playPlace('error');
          return;
        }
        sfx.playPlace('levelup');
        cityStateRef.current = decoded.state;
        setCity(decoded.state);
        setSelectedTile(null);
        setBudgetOpen(false);
        setCameraResetTrigger((c) => c + 1);
        persistCityNow(decoded.state);
        setScreenState('playing');
        showToast(`${decoded.summary.cityName} を読み込みました`, 'info');
      } catch {
        showToast('セーブデータの読み込みに失敗しました', 'error');
        sfx.playPlace('error');
      }
    },
    [persistCityNow, showToast],
  );

  const handleToggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      sfx.muted = next;
      return next;
    });
  }, []);

  const handleCycleTimeOfDay = useCallback(() => {
    sfx.playPlace('ui');
    setTimeOfDay((t) => (t === 'day' ? 'sunset' : t === 'sunset' ? 'night' : 'day'));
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
        timeOfDay={screenState === 'title' ? 'day' : timeOfDay}
        selectedTile={selectedTile}
        cameraResetTrigger={cameraResetTrigger}
        onApplyTool={handleApplyTool}
        onSelectTile={setSelectedTile}
      />

      {/* Title Screen */}
      {screenState === 'title' && (
        <TitleOverlay
          savedSummary={savedSummary}
          onStart={handleStartGame}
          onResumeSaved={handleResumeSaved}
        />
      )}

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
                timeOfDay={timeOfDay}
                onToggleMute={handleToggleMute}
                onCycleTimeOfDay={handleCycleTimeOfDay}
                onOpenBudget={() => {
                  sfx.playPlace('ui');
                  setBudgetOpen(true);
                }}
                onResetCamera={() => setCameraResetTrigger((c) => c + 1)}
                onOpenPause={() => setScreenState('paused')}
              />
              {inspectorInfo && (
                <BuildingInspector
                  info={inspectorInfo}
                  funds={city.funds}
                  onClose={() => setSelectedTile(null)}
                  onUpgradeFacility={handleUpgradeFacility}
                  onBulldoze={handleBulldozeTile}
                />
              )}
            </div>
          </div>

          {/* Toast feedback */}
          {toast && (
            <div
              role="status"
              className="pointer-events-none self-center mb-48 px-4 py-2 rounded-lg border text-xs font-bold shadow-xl"
              style={{
                backgroundColor:
                  toast.tone === 'info' ? 'rgba(14, 116, 174, 0.96)' : 'rgba(127, 29, 29, 0.95)',
                borderColor: toast.tone === 'info' ? '#7dd3fc' : '#f87171',
                color: '#f8fafc',
              }}
            >
              {toast.msg}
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
              lastSavedAt={lastSavedAt}
              onChangeSpeed={(sp) => {
                sfx.playPlace('ui');
                setSpeed(sp);
              }}
              onRenameCity={handleRenameCity}
            />
          </div>
        </div>
      )}

      {screenState === 'playing' && (
        <div className="sr-only" data-testid="active-tool-name">
          {TOOL_SPECS[activeTool].name}
        </div>
      )}

      {/* Budget & Ordinances Modal */}
      {screenState === 'playing' && budgetOpen && (
        <BudgetModal
          city={city}
          onClose={() => setBudgetOpen(false)}
          onChangeTax={handleChangeTax}
          onToggleOrdinance={handleToggleOrdinance}
          onTakeLoan={handleTakeLoan}
          onRepayLoan={handleRepayLoan}
        />
      )}

      {/* Pause Modal */}
      {screenState === 'paused' && (
        <PauseModal
          city={city}
          lastSavedAt={lastSavedAt}
          onResume={() => setScreenState('playing')}
          onResetCity={handleResetCity}
          onExportSave={handleExportSave}
          onImportSave={handleImportSave}
          onBackToTitle={() => {
            persistCityNow(cityStateRef.current);
            setSelectedTile(null);
            setBudgetOpen(false);
            setScreenState('title');
          }}
        />
      )}
    </main>
  );
}
