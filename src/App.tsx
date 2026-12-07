import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Footprints,
  GraduationCap,
  Image as ImageIcon,
  Plane,
  Ship,
  Sparkles,
  X,
} from 'lucide-react';
import { DAY_MS, GRACE_S, QUEUE_INTERVAL_MS } from './sim/constants';
import {
  CityOrdinances,
  CityState,
  GRID_SIZE,
  GameMode,
  GameScreenState,
  InfoViewMode,
  LayerMode,
  OrdinanceKey,
  RoadElevation,
  SimSpeed,
  StructureType,
  TOOL_SPECS,
  TimeOfDayMode,
  ToolId,
  ZoneType,
} from './sim/types';
import {
  GridCoord,
  MERGEABLE_STRUCTURES,
  addAlbumEntry,
  advanceWaterbusQueues,
  applyToolOnTiles,
  bookNightHeliFlight,
  canBuildCampaignStage,
  canMergeBuildings,
  createInitialCityState,
  createTitleShowcaseState,
  distributeTourismBrochure,
  formSisterCityAgreement,
  getNextPeriodicEventDay,
  getTileInspectorInfo,
  getWeatherLabel,
  hasCruisePierBuilt,
  holdOrdinanceHearing,
  mergeBuildingsAt,
  previewBulkUpgrade,
  repayCityLoan,
  repealAndReplaceOrdinance,
  setCityTaxRate,
  stepSimulationDay,
  takeCityLoan,
  toggleCityOrdinance,
  upgradeFacilitiesBatch,
  upgradeFacilityAt,
} from './sim/engine';
import {
  ManualSaveSlotInfo,
  SavedCitySummary,
  deleteManualSlot,
  deserializeCityState,
  findFirstEmptyManualSlot,
  getAutoSaveSummary,
  getBestPopulationRecord,
  getProtectedSaveSummary,
  listManualSaveSlots,
  loadAutoSave,
  loadFromManualSlot,
  loadProtectedSave,
  preserveExistingAutoSaveBeforeNewGame,
  resetCityPreservingBestPop,
  saveAutoSave,
  saveBestPopulationRecord,
  saveToManualSlot,
  serializeCityState,
} from './sim/storage';
import { TUTORIAL_STORAGE_KEY } from './sim/tutorial';
import {
  CameraStepAction,
  CameraViewMode,
  CityViewport,
  CityViewportHandle,
  MobileTouchMode,
} from './three/CityViewport';
import { TitleOverlay } from './components/TitleOverlay';
import { TopHudBar } from './components/TopHudBar';
import { InfoViewSwitcher } from './components/InfoViewSwitcher';
import { BottomControlDock } from './components/BottomControlDock';
import { BottomStatusBar } from './components/BottomStatusBar';
import { BuildingInspector } from './components/BuildingInspector';
import { BudgetModal } from './components/BudgetModal';
import { PauseModal } from './components/PauseModal';
import { MobileCameraPad } from './components/MobileCameraPad';
import { TutorialGuide } from './components/TutorialGuide';
import { TrailerModal } from './components/TrailerModal';
import { ShowcasePlayer } from './components/ShowcasePlayer';
import { AlbumModal } from './components/AlbumModal';
import { ChallengeResultModal } from './components/ChallengeResultModal';
import { sfx } from './audio/sfx';

function cloneCityForMutation(prev: CityState): CityState {
  const clonedHearings: CityState['ordinanceHearings'] = {};
  for (const [k, v] of Object.entries(prev.ordinanceHearings ?? {})) {
    if (v) clonedHearings[k as OrdinanceKey] = { ...v };
  }
  return {
    ...prev,
    grid: prev.grid.map((row) =>
      row.map((t) => ({
        ...t,
        elevatedRoad: t.elevatedRoad
          ? {
              ...t.elevatedRoad,
              neighborHeights: [...t.elevatedRoad.neighborHeights] as [number, number, number, number],
            }
          : null,
        merged: t.merged ? { ...t.merged } : null,
      })),
    ),
    unlockedSectors: prev.unlockedSectors.map((row) => [...row]),
    metrics: {
      ...prev.metrics,
      incomeBreakdown: { ...prev.metrics.incomeBreakdown },
    },
    rci: { ...prev.rci },
    taxRates: { ...prev.taxRates },
    ordinances: { ...prev.ordinances },
    ordinanceHearings: clonedHearings,
    ordinanceRepealedDay: { ...(prev.ordinanceRepealedDay ?? {}) },
    activeOrdinancePool: [...(prev.activeOrdinancePool ?? ['freeTransit', 'ecoConservation', 'beautification'])],
    achievedMilestones: [...prev.achievedMilestones],
    unlockedSpecialTools: [...(prev.unlockedSpecialTools ?? [])],
    activeEvent: prev.activeEvent ? { ...prev.activeEvent } : null,
    election: {
      ...prev.election,
      history: [...prev.election.history],
    },
    weather: { ...prev.weather },
    waterbusStopsQueue: { ...(prev.waterbusStopsQueue ?? {}) },
    waterbusRoutes: [...(prev.waterbusRoutes ?? [])],
    subwayRoutes: [...(prev.subwayRoutes ?? [])],
    sisterCities: [...(prev.sisterCities ?? [])],
    album: [...(prev.album ?? [])],
    trackedCitizen: prev.trackedCitizen ? { ...prev.trackedCitizen } : null,
    trackedStudent: prev.trackedStudent ? { ...prev.trackedStudent } : null,
    challengeResult: prev.challengeResult ? { ...prev.challengeResult } : null,
  };
}

export default function App() {
  const embeddedShowcase = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('embedded') === '1';
  }, []);
  const [showcaseMode, setShowcaseMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('showcase') === '1';
  });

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
  const [protectedSummary, setProtectedSummary] = useState<SavedCitySummary | null>(() => getProtectedSaveSummary());
  const [manualSlots, setManualSlots] = useState<ManualSaveSlotInfo[]>(() => listManualSaveSlots());
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(() => savedSummary?.savedAt ?? null);
  const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);
  const activeSlotIndexRef = useRef<number | null>(null);
  activeSlotIndexRef.current = activeSlotIndex;

  const [bestPopulation, setBestPopulation] = useState<number>(() => getBestPopulationRecord());
  const [recoveryBanner, setRecoveryBanner] = useState<string | null>(null);

  // Only arm autosave after resuming a save OR once the player selects a slot / makes a real edit
  const autosaveArmedRef = useRef<boolean>(false);
  const challengeGraceStartRef = useRef<number>(Date.now());

  const [city, setCity] = useState<CityState>(() => createInitialCityState('アオゾラ市'));
  const cityStateRef = useRef(city);
  cityStateRef.current = city;
  const [, setSimTick] = useState(0);
  const [activeTool, setActiveTool] = useState<ToolId>('road');
  const [roadElevation, setRoadElevation] = useState<RoadElevation>(0);
  const [layerMode, setLayerMode] = useState<LayerMode>('ground');
  const [embedUtilities, setEmbedUtilities] = useState(true);
  const [infoView, setInfoView] = useState<InfoViewMode>('normal');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDayMode>('day');
  const [speed, setSpeed] = useState<SimSpeed>(1);
  const [selectedTile, setSelectedTile] = useState<GridCoord | null>(null);
  const [mergeFirstTile, setMergeFirstTile] = useState<GridCoord | null>(null);
  const [cameraViewMode, setCameraViewMode] = useState<CameraViewMode>('orbit');
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [mobilePovOpen, setMobilePovOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [bgmEnabled, setBgmEnabled] = useState(false);
  const [cameraResetTrigger, setCameraResetTrigger] = useState(0);
  const [mobileTouchMode, setMobileTouchMode] = useState<MobileTouchMode>('build');
  const [cameraAction, setCameraAction] = useState<CameraStepAction | null>(null);
  const camActionIdRef = useRef(0);
  const viewportHandleRef = useRef<CityViewportHandle | null>(null);

  const [tutorialOpen, setTutorialOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    if (new URLSearchParams(window.location.search).get('notutorial') === '1') return false;
    try {
      return window.localStorage.getItem(TUTORIAL_STORAGE_KEY) !== 'done';
    } catch {
      return true;
    }
  });
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; tone: 'error' | 'info' } | null>(null);
  const toastTimerRef = useRef<number>(0);

  const showToast = useCallback((msg: string, tone: 'error' | 'info' = 'error') => {
    setToast({ msg, tone });
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), tone === 'info' ? 3200 : 2400);
  }, []);

  const refreshSaveMetadata = useCallback(() => {
    setSavedSummary(getAutoSaveSummary());
    setProtectedSummary(getProtectedSaveSummary());
    setManualSlots(listManualSaveSlots());
    setBestPopulation(getBestPopulationRecord());
  }, []);

  // Probe autosave backup recovery status once on mount (without overwriting untouched state)
  useEffect(() => {
    const probed = loadAutoSave();
    if (probed?.recoveredFromBackup) {
      setRecoveryBanner('データが壊れていたのでバックアップから復旧しました');
      refreshSaveMetadata();
    }
  }, [refreshSaveMetadata]);

  const persistCityNow = useCallback((state: CityState, forceArm = false) => {
    const nextBest = saveBestPopulationRecord(Math.max(state.bestPopulation ?? 0, state.metrics?.population ?? 0));
    setBestPopulation((prev) => Math.max(prev, nextBest));
    if (!autosaveArmedRef.current) {
      if (!forceArm) return;
      preserveExistingAutoSaveBeforeNewGame();
      autosaveArmedRef.current = true;
    }
    const summary = saveAutoSave(state);
    if (summary) {
      setLastSavedAt(summary.savedAt);
      setSavedSummary(summary);
    }
    if (activeSlotIndexRef.current !== null) {
      saveToManualSlot(state, activeSlotIndexRef.current, { allowOverwrite: true });
    }
    setProtectedSummary(getProtectedSaveSummary());
    setManualSlots(listManualSaveSlots());
  }, []);

  useEffect(() => {
    document.body.dataset.state = screenState;
  }, [screenState]);

  // Persist on tab close / reload only when autosave is armed
  useEffect(() => {
    const handleUnloadSave = () => {
      if (screenStateRef.current !== 'title' && autosaveArmedRef.current) {
        saveAutoSave(cityStateRef.current);
        if (activeSlotIndexRef.current !== null) {
          saveToManualSlot(cityStateRef.current, activeSlotIndexRef.current, { allowOverwrite: true });
        }
      }
    };
    window.addEventListener('beforeunload', handleUnloadSave);
    window.addEventListener('pagehide', handleUnloadSave);
    return () => {
      window.removeEventListener('beforeunload', handleUnloadSave);
      window.removeEventListener('pagehide', handleUnloadSave);
    };
  }, []);

  const maybeOpenTutorialForNewCity = useCallback(() => {
    try {
      if (new URLSearchParams(window.location.search).get('notutorial') === '1') {
        setTutorialOpen(false);
        return;
      }
      setTutorialOpen(window.localStorage.getItem(TUTORIAL_STORAGE_KEY) !== 'done');
    } catch {
      setTutorialOpen(true);
    }
  }, []);

  const handleStartGameInSlot = useCallback(
    (slotIndex: number, cityName: string, allowOverwrite: boolean, gameMode: GameMode = 'endless') => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      preserveExistingAutoSaveBeforeNewGame();
      const fresh = createInitialCityState(cityName, { gameMode, seed: Date.now() & 0x7fffffff });
      fresh.bestPopulation = getBestPopulationRecord();
      const res = saveToManualSlot(fresh, slotIndex, { allowOverwrite });
      if (!res.saved) {
        sfx.playPlace('error');
        showToast('セーブスロットの初期化に失敗しました', 'error');
        return;
      }
      sfx.playPlace('ui');
      challengeGraceStartRef.current = Date.now();
      activeSlotIndexRef.current = slotIndex;
      setActiveSlotIndex(slotIndex);
      autosaveArmedRef.current = true;
      const summary = saveAutoSave(fresh);
      if (summary) setLastSavedAt(summary.savedAt);
      cityStateRef.current = fresh;
      setCity(fresh);
      setSelectedTile(null);
      setMergeFirstTile(null);
      setCameraViewMode('orbit');
      setBudgetOpen(false);
      setAlbumOpen(false);
      setInfoView('normal');
      setLayerMode('ground');
      setActiveTool('road');
      setRoadElevation(0);
      setMobileTouchMode('build');
      setSpeed(1);
      setCameraResetTrigger((c) => c + 1);
      maybeOpenTutorialForNewCity();
      refreshSaveMetadata();
      setScreenState('playing');
      const modeText = gameMode === 'challenge' ? '【チャレンジモード】' : '';
      showToast(`${modeText}スロット ${slotIndex} に「${fresh.cityName}」を作成・保存しました`, 'info');
    },
    [maybeOpenTutorialForNewCity, refreshSaveMetadata, showToast],
  );

  const handleQuickStartUnusedSlot = useCallback(() => {
    const emptySlot = findFirstEmptyManualSlot();
    if (emptySlot !== null) {
      handleStartGameInSlot(emptySlot, 'アオゾラ市', false, 'endless');
    }
  }, [handleStartGameInSlot]);

  const loadDecodedCity = useCallback(
    (
      decoded: { state: CityState; summary: SavedCitySummary; recoveredFromBackup?: boolean },
      armAutosave: boolean,
      slotIdx: number | null,
      message: string,
    ) => {
      sfx.playPlace('ui');
      challengeGraceStartRef.current = Date.now();
      autosaveArmedRef.current = armAutosave;
      activeSlotIndexRef.current = slotIdx;
      setActiveSlotIndex(slotIdx);
      cityStateRef.current = decoded.state;
      setCity(decoded.state);
      setLastSavedAt(decoded.summary.savedAt);
      setSelectedTile(null);
      setMergeFirstTile(null);
      setCameraViewMode('orbit');
      setBudgetOpen(false);
      setAlbumOpen(false);
      setInfoView('normal');
      setLayerMode('ground');
      setMobileTouchMode('build');
      setSpeed(decoded.state.challengeResult ? 0 : 1);
      setCameraResetTrigger((c) => c + 1);
      if (decoded.recoveredFromBackup) {
        setRecoveryBanner('データが壊れていたのでバックアップから復旧しました');
      }
      if (armAutosave) {
        const s = saveAutoSave(decoded.state);
        if (s) setLastSavedAt(s.savedAt);
      }
      refreshSaveMetadata();
      setScreenState('playing');
      showToast(message, 'info');
    },
    [refreshSaveMetadata, showToast],
  );

  const handleResumeSaved = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const loaded = loadAutoSave();
    if (!loaded) {
      showToast('自動セーブデータが見つかりませんでした', 'error');
      refreshSaveMetadata();
      return;
    }
    const msg = loaded.recoveredFromBackup
      ? 'データが壊れていたのでバックアップから復旧しました'
      : `${loaded.summary.cityName}（${loaded.summary.day}日目）を再開しました`;
    loadDecodedCity(loaded, true, null, msg);
  }, [loadDecodedCity, refreshSaveMetadata, showToast]);

  const handleResumeProtected = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const loaded = loadProtectedSave();
    if (!loaded) {
      showToast('保護されたセーブデータが見つかりませんでした', 'error');
      refreshSaveMetadata();
      return;
    }
    loadDecodedCity(
      loaded,
      true,
      null,
      `保護されていた「${loaded.summary.cityName}」（${loaded.summary.day}日目）を復元しました`,
    );
  }, [loadDecodedCity, refreshSaveMetadata, showToast]);

  const handleResetCity = useCallback(() => {
    sfx.playPlace('ui');
    const prevPop = cityStateRef.current.metrics.population;
    const prevMode = cityStateRef.current.gameMode;
    const preservedBest = resetCityPreservingBestPop(prevPop);
    setBestPopulation(preservedBest);
    autosaveArmedRef.current = false;
    activeSlotIndexRef.current = null;
    setActiveSlotIndex(null);
    challengeGraceStartRef.current = Date.now();
    const fresh = createInitialCityState('アオゾラ市', {
      gameMode: prevMode,
      seed: Date.now() & 0x7fffffff,
    });
    fresh.bestPopulation = preservedBest;
    cityStateRef.current = fresh;
    setCity(fresh);
    setSelectedTile(null);
    setMergeFirstTile(null);
    setCameraViewMode('orbit');
    setBudgetOpen(false);
    setAlbumOpen(false);
    setInfoView('normal');
    setLayerMode('ground');
    setActiveTool('road');
    setRoadElevation(0);
    setMobileTouchMode('build');
    setSpeed(1);
    setCameraResetTrigger((c) => c + 1);
    maybeOpenTutorialForNewCity();
    refreshSaveMetadata();
    setScreenState('playing');
    showToast('新しいマップを開始しました（最高人口記録と手動スロットは保持されます）', 'info');
  }, [maybeOpenTutorialForNewCity, refreshSaveMetadata, showToast]);

  const handleRetryChallenge = useCallback(() => {
    sfx.playPlace('ui');
    const prevPop = cityStateRef.current.metrics.population;
    const preservedBest = saveBestPopulationRecord(Math.max(bestPopulation, prevPop));
    setBestPopulation(preservedBest);
    challengeGraceStartRef.current = Date.now();
    const fresh = createInitialCityState(cityStateRef.current.cityName || 'チャレンジ市', {
      gameMode: 'challenge',
      seed: Date.now() & 0x7fffffff,
    });
    fresh.bestPopulation = preservedBest;
    cityStateRef.current = fresh;
    setCity(fresh);
    setSelectedTile(null);
    setMergeFirstTile(null);
    setCameraViewMode('orbit');
    setBudgetOpen(false);
    setAlbumOpen(false);
    setInfoView('normal');
    setLayerMode('ground');
    setActiveTool('road');
    setRoadElevation(0);
    setSpeed(1);
    setCameraResetTrigger((c) => c + 1);
    persistCityNow(fresh, true);
    showToast('60日チャレンジを再スタートしました！', 'info');
  }, [bestPopulation, persistCityNow, showToast]);

  const handleContinueEndlessFromChallenge = useCallback(() => {
    sfx.playPlace('levelup');
    const next = cloneCityForMutation(cityStateRef.current);
    next.gameMode = 'endless';
    next.challengeResult = null;
    next.negativeFundsDays = 0;
    cityStateRef.current = next;
    setCity(next);
    setSpeed(1);
    persistCityNow(next, true);
    showToast('エンドレスモードとして街の発展を続けます！', 'info');
  }, [persistCityNow, showToast]);

  // Simulation day loop
  useEffect(() => {
    if (screenState !== 'playing' || speed === 0) return;
    const isChallenge = cityStateRef.current.gameMode === 'challenge';
    const intervalMs = isChallenge
      ? speed === 1
        ? DAY_MS
        : speed === 2
          ? 1000
          : 450
      : speed === 1
        ? 2400
        : speed === 2
          ? 1100
          : 450;

    const id = window.setInterval(() => {
      const prev = cityStateRef.current;
      if (prev.challengeResult) return;

      const next = cloneCityForMutation(prev);
      const {
        topologyChanged,
        milestoneReached,
        eventTriggered,
        electionResult,
        weddingTriggered,
        fireworksTriggered,
        challengeCompleted,
      } = stepSimulationDay(next);

      // Enforce 5s Challenge grace period before negative funds can count toward bankruptcy
      const graceElapsedS = (Date.now() - challengeGraceStartRef.current) / 1000;
      let resolvedChallenge = challengeCompleted;
      if (next.gameMode === 'challenge' && graceElapsedS < GRACE_S) {
        next.negativeFundsDays = 0;
        if (next.challengeResult?.outcome === 'bankruptcy') {
          next.challengeResult = null;
          resolvedChallenge = undefined;
        }
      }

      if (next.metrics.population > bestPopulation) {
        const savedBest = saveBestPopulationRecord(next.metrics.population);
        setBestPopulation(savedBest);
      }

      if (topologyChanged) {
        sfx.playPlace('levelup');
      }

      if (resolvedChallenge) {
        sfx.playPlace(resolvedChallenge.outcome === 'victory' ? 'levelup' : 'alert');
        setSpeed(0);
      } else if (electionResult) {
        sfx.playPlace(electionResult.won ? 'levelup' : 'alert');
        showToast(
          electionResult.won
            ? `第${Math.floor(electionResult.day / 15)}回 市長選挙で再選！（支持率 ${electionResult.approval}%）`
            : `市長選挙で支持率不足（${electionResult.approval}%）…3日間 税収半減ペナルティ`,
          electionResult.won ? 'info' : 'error',
        );
      } else if (fireworksTriggered) {
        sfx.playPlace('fireworks');
        showToast('今夜は海上花火大会！観覧ヘリ特別便と屋台通りが活況です', 'info');
      } else if (weddingTriggered) {
        sfx.playPlace('levelup');
        showToast('港の式場で船上挙式を開催！周辺幸福度 +18% ＆ 絵葉書がアルバムに追加', 'info');
      } else if (eventTriggered) {
        sfx.playPlace('levelup');
        showToast(
          eventTriggered.unlockedLabel
            ? `定期イベント「${eventTriggered.title}」開催！特別建物「${eventTriggered.unlockedLabel}」解放 (+$${eventTriggered.bonusFunds.toLocaleString()})`
            : `定期イベント「${eventTriggered.title}」開催！補助金 +$${eventTriggered.bonusFunds.toLocaleString()}`,
          'info',
        );
      } else if (milestoneReached) {
        sfx.playPlace('levelup');
        showToast(
          `マイルストーン達成「${milestoneReached.title}」ボーナス +$${milestoneReached.reward.toLocaleString()}`,
          'info',
        );
      } else if (prev.weather.current !== next.weather.current) {
        showToast(`天候が「${getWeatherLabel(next.weather.current)}」に変化しました`, 'info');
      }

      cityStateRef.current = next;
      setCity(next);
      setSimTick((t) => t + 1);
      if (autosaveArmedRef.current) {
        persistCityNow(next);
      }
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [screenState, speed, city.gameMode, bestPopulation, persistCityNow, showToast]);

  // Waterbus stop queue tick (900ms, cap 10)
  const hasWaterbusStops = useMemo(() => {
    for (let z = 0; z < GRID_SIZE; z++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (city.grid[z][x].structure === 'waterbus_stop' && !city.grid[z][x].ruined) return true;
      }
    }
    return false;
  }, [city]);

  useEffect(() => {
    if (screenState !== 'playing' || speed === 0 || !hasWaterbusStops) return;
    const id = window.setInterval(() => {
      const next = cloneCityForMutation(cityStateRef.current);
      advanceWaterbusQueues(next, QUEUE_INTERVAL_MS);
      cityStateRef.current = next;
      setCity(next);
    }, QUEUE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [screenState, speed, hasWaterbusStops]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      if (e.key === 'Escape' && trailerOpen) {
        e.preventDefault();
        setTrailerOpen(false);
        return;
      }
      if (trailerOpen) return;

      if (e.key === 'Escape' && albumOpen) {
        e.preventDefault();
        setAlbumOpen(false);
        return;
      }
      if (albumOpen) return;

      if (screenState === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleQuickStartUnusedSlot();
        }
        return;
      }

      if (e.key === 'Escape' && budgetOpen) {
        e.preventDefault();
        setBudgetOpen(false);
        return;
      }

      if (e.key === 'Escape' && cameraViewMode !== 'orbit') {
        e.preventDefault();
        setCameraViewMode('orbit');
        return;
      }

      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setBudgetOpen(false);
        setMergeFirstTile(null);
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
        setLayerMode('elevated');
        if (infoView === 'underground') setInfoView('normal');
        setRoadElevation((el) => Math.min(2, el + 1) as RoadElevation);
        sfx.playPlace('ui');
        return;
      }
      if (e.key === 'PageDown' || e.key === '[') {
        e.preventDefault();
        setActiveTool('road');
        setRoadElevation((el) => {
          const nextEl = Math.max(0, el - 1) as RoadElevation;
          setLayerMode(nextEl === 0 ? 'ground' : 'elevated');
          return nextEl;
        });
        if (infoView === 'underground') setInfoView('normal');
        sfx.playPlace('ui');
        return;
      }

      const hotkeyMap: Record<string, ToolId> = {
        q: 'inspect',
        Q: 'inspect',
        m: 'merge',
        M: 'merge',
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
        setMergeFirstTile(null);
        sfx.playPlace('ui');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screenState, budgetOpen, trailerOpen, albumOpen, cameraViewMode, infoView, handleQuickStartUnusedSlot]);

  const handleApplyTool = useCallback(
    (tool: ToolId, coords: GridCoord[]) => {
      const prev = cityStateRef.current;
      const next = cloneCityForMutation(prev);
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
      else if (
        tool === 'canal_dig' ||
        tool === 'promenade' ||
        tool === 'lighthouse' ||
        tool === 'waterbus_stop' ||
        tool === 'cruise_pier' ||
        tool === 'fishing_harbor' ||
        tool === 'bridge_lightup'
      ) {
        sfx.playPlace('bridge');
      } else if (
        tool === 'rail_track' ||
        tool === 'train_station' ||
        tool === 'subway_tunnel' ||
        tool === 'subway_station' ||
        tool === 'interchange_station'
      ) {
        sfx.playPlace('rail');
      } else if (tool === 'expand_area') {
        sfx.playPlace('levelup');
        showToast('新しいエリアを購入し町を拡張しました！', 'info');
      } else {
        sfx.playPlace('building');
      }
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next, true);
    },
    [showToast, roadElevation, embedUtilities, persistCityNow],
  );

  const handleSelectOrMergeTile = useCallback(
    (coord: GridCoord | null) => {
      if (activeTool === 'merge') {
        if (!coord) {
          setMergeFirstTile(null);
          return;
        }
        const cur = cityStateRef.current;
        if (!mergeFirstTile) {
          const tile = cur.grid[coord.z]?.[coord.x];
          if (!tile || tile.structure === 'none' || tile.structure === 'road') {
            sfx.playPlace('error');
            showToast('合体する建物（住宅・商業・工業・病院・公園など）をクリックしてください', 'error');
            return;
          }
          if (!MERGEABLE_STRUCTURES.has(tile.structure)) {
            sfx.playPlace('error');
            showToast('この施設は横合体に対応していません', 'error');
            return;
          }
          if (tile.merged) {
            sfx.playPlace('error');
            showToast('この建物はすでに合体済みです', 'error');
            return;
          }
          if (tile.ruined) {
            sfx.playPlace('error');
            showToast('廃墟は合体できません', 'error');
            return;
          }
          sfx.playPlace('ui');
          setSelectedTile(null);
          setMergeFirstTile(coord);
          showToast('1つ目を選択しました。左右どちらかの隣にある同じ建物をクリックしてください', 'info');
          return;
        }

        if (mergeFirstTile.x === coord.x && mergeFirstTile.z === coord.z) {
          sfx.playPlace('ui');
          setMergeFirstTile(null);
          return;
        }

        const next = cloneCityForMutation(cur);
        const res = mergeBuildingsAt(next, mergeFirstTile.x, mergeFirstTile.z, coord.x, coord.z);
        setMergeFirstTile(null);
        if (!res.merged) {
          sfx.playPlace('error');
          showToast(res.reason ?? '横並びの同じ建物のみ合体できます', 'error');
          return;
        }
        sfx.playPlace('merge');
        cityStateRef.current = next;
        setCity(next);
        persistCityNow(next, true);
        if (res.originX !== undefined && res.originZ !== undefined) {
          setSelectedTile({ x: res.originX, z: res.originZ });
        }
        showToast('2×1 横合体に成功しました！規模・収容力・収益が強化されました', 'info');
        return;
      }

      setMergeFirstTile(null);
      setSelectedTile(coord);
    },
    [activeTool, mergeFirstTile, persistCityNow, showToast],
  );

  const handleQuickHorizontalMerge = useCallback(
    (bx: number, bz: number) => {
      if (!selectedTile) return;
      const next = cloneCityForMutation(cityStateRef.current);
      const res = mergeBuildingsAt(next, selectedTile.x, selectedTile.z, bx, bz);
      if (!res.merged) {
        sfx.playPlace('error');
        showToast(res.reason ?? '合体できませんでした', 'error');
        return;
      }
      sfx.playPlace('merge');
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next, true);
      if (res.originX !== undefined && res.originZ !== undefined) {
        setSelectedTile({ x: res.originX, z: res.originZ });
      }
      showToast('2×1 横合体に成功しました！', 'info');
    },
    [selectedTile, persistCityNow, showToast],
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
      const next = cloneCityForMutation(cityStateRef.current);
      const res = upgradeFacilityAt(next, x, z);
      if (!res.upgraded) {
        if (res.reason) showToast(res.reason, 'error');
        sfx.playPlace('error');
        return;
      }
      sfx.playPlace('levelup');
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next, true);
      showToast(`施設を Lv.${res.newLevel} へアップグレードしました！ (-$${res.cost.toLocaleString()})`, 'info');
    },
    [persistCityNow, showToast],
  );

  const handleBulkUpgrade = useCallback(
    (targetStructure?: StructureType) => {
      const next = cloneCityForMutation(cityStateRef.current);
      const res = upgradeFacilitiesBatch(next, targetStructure);
      if (res.upgradedCount === 0) {
        if (res.reason) showToast(res.reason, 'error');
        sfx.playPlace('error');
        return;
      }
      sfx.playPlace('levelup');
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next, true);
      showToast(
        `${res.upgradedCount}件の施設を一括アップグレードしました！ (-$${res.totalCost.toLocaleString()})`,
        'info',
      );
    },
    [persistCityNow, showToast],
  );

  const handleChangeTax = useCallback(
    (sector: ZoneType, rate: number) => {
      const next = cloneCityForMutation(cityStateRef.current);
      setCityTaxRate(next, sector, rate);
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next, true);
    },
    [persistCityNow],
  );

  const handleToggleOrdinance = useCallback(
    (key: keyof CityOrdinances) => {
      const next = cloneCityForMutation(cityStateRef.current);
      const res = toggleCityOrdinance(next, key);
      if (!res.ok) {
        sfx.playPlace('error');
        if (res.reason) showToast(res.reason, 'error');
        return;
      }
      sfx.playPlace('ui');
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next, true);
    },
    [persistCityNow, showToast],
  );

  const handleHoldHearing = useCallback(
    (key: OrdinanceKey) => {
      const next = cloneCityForMutation(cityStateRef.current);
      const result = holdOrdinanceHearing(next, key);
      sfx.playPlace(result.opposed > result.inFavor ? 'alert' : 'levelup');
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next, true);
      showToast(
        result.opposed > result.inFavor
          ? `公聴会結果：反対多数 (${result.inFavor}対${result.opposed}) — 効果が半減。撤回・差し替えが可能です`
          : `公聴会結果：賛成多数 (${result.inFavor}対${result.opposed}) — 条例がフル効果を発揮します`,
        result.opposed > result.inFavor ? 'error' : 'info',
      );
    },
    [persistCityNow, showToast],
  );

  const handleRepealAndReplace = useCallback(
    (oldKey: OrdinanceKey, newKey: OrdinanceKey) => {
      const next = cloneCityForMutation(cityStateRef.current);
      const res = repealAndReplaceOrdinance(next, oldKey, newKey);
      if (!res.ok) {
        sfx.playPlace('error');
        if (res.reason) showToast(res.reason, 'error');
        return;
      }
      sfx.playPlace('levelup');
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next, true);
      showToast('反対多数の条例を撤回し、代替条例へ差し替えました（同日再制定ロック）', 'info');
    },
    [persistCityNow, showToast],
  );

  const handleDistributeBrochure = useCallback(() => {
    const next = cloneCityForMutation(cityStateRef.current);
    const res = distributeTourismBrochure(next);
    if (!res.ok) {
      sfx.playPlace('error');
      if (res.reason) showToast(res.reason, 'error');
      return;
    }
    sfx.playPlace('levelup');
    cityStateRef.current = next;
    setCity(next);
    persistCityNow(next, true);
    showToast(`観光パンフレットを発行しました！全観光収入 +10%（累計${next.brochuresDistributed}版）`, 'info');
  }, [persistCityNow, showToast]);

  const handleFormSisterCity = useCallback(() => {
    const next = cloneCityForMutation(cityStateRef.current);
    const res = formSisterCityAgreement(next);
    if (!res.ok) {
      sfx.playPlace('error');
      if (res.reason) showToast(res.reason, 'error');
      return;
    }
    sfx.playPlace('levelup');
    cityStateRef.current = next;
    setCity(next);
    persistCityNow(next, true);
    showToast(
      `「${res.sisterCity?.name}」と姉妹都市提携！交換留学生「${res.sisterCity?.studentName}」が到着しました`,
      'info',
    );
  }, [persistCityNow, showToast]);

  const handleBookNightHeli = useCallback(
    (specialFireworks: boolean) => {
      const next = cloneCityForMutation(cityStateRef.current);
      const res = bookNightHeliFlight(next, specialFireworks);
      if (!res.ok) {
        sfx.playPlace('error');
        if (res.reason) showToast(res.reason, 'error');
        return;
      }
      sfx.playPlace(specialFireworks ? 'fireworks' : 'levelup');
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next, true);
      showToast(
        specialFireworks
          ? '花火大会特別遊覧ヘリ便が離陸しました！右下の「ヘリ遊覧」視点から楽しめます'
          : '夜の観覧飛行ヘリ便を運航開始！幸福度 +12%',
        'info',
      );
    },
    [persistCityNow, showToast],
  );

  const handleTakeLoan = useCallback(() => {
    const next = cloneCityForMutation(cityStateRef.current);
    const res = takeCityLoan(next);
    if (!res.ok) {
      if (res.reason) showToast(res.reason, 'error');
      sfx.playPlace('error');
      return;
    }
    sfx.playPlace('building');
    cityStateRef.current = next;
    setCity(next);
    persistCityNow(next, true);
    showToast('市債を発行し +$10,000 を調達しました', 'info');
  }, [persistCityNow, showToast]);

  const handleRepayLoan = useCallback(() => {
    const next = cloneCityForMutation(cityStateRef.current);
    const res = repayCityLoan(next);
    if (!res.ok) {
      if (res.reason) showToast(res.reason, 'error');
      sfx.playPlace('error');
      return;
    }
    sfx.playPlace('ui');
    cityStateRef.current = next;
    setCity(next);
    persistCityNow(next, true);
    showToast('市債 $10,000 を返済しました', 'info');
  }, [persistCityNow, showToast]);

  const handleRenameCity = useCallback(
    (name: string) => {
      const next = cloneCityForMutation(cityStateRef.current);
      next.cityName = name;
      cityStateRef.current = next;
      setCity(next);
      persistCityNow(next, true);
    },
    [persistCityNow],
  );

  const handleCaptureNightPhoto = useCallback(() => {
    const dataUrl = viewportHandleRef.current?.captureNightPhoto() ?? null;
    if (!dataUrl) {
      sfx.playPlace('error');
      showToast('3D画面のキャプチャに失敗しました', 'error');
      return;
    }
    const next = cloneCityForMutation(cityStateRef.current);
    addAlbumEntry(next, {
      kind: 'night_photo',
      title: `${next.cityName} ${timeOfDay === 'night' ? '夜景' : timeOfDay === 'sunset' ? '夕景' : '風景'}スナップ`,
      caption: `${next.day}日目 · 人口 ${next.metrics.population.toLocaleString()}人 · 支持率 ${next.metrics.approval}%`,
      day: next.day,
      imageDataUrl: dataUrl,
    });
    sfx.playPlace('levelup');
    cityStateRef.current = next;
    setCity(next);
    persistCityNow(next, true);
    showToast('景色を撮影してアルバムに保存しました！', 'info');
  }, [persistCityNow, showToast, timeOfDay]);

  const handleSaveSlot = useCallback(
    (slotIndex: number, allowOverwrite = false): 'saved' | 'confirm' | 'error' => {
      const res = saveToManualSlot(cityStateRef.current, slotIndex, { allowOverwrite });
      if (res.needsOverwriteConfirm) {
        sfx.playPlace('ui');
        return 'confirm';
      }
      if (!res.saved) {
        sfx.playPlace('error');
        showToast('セーブスロットの保存に失敗しました', 'error');
        return 'error';
      }
      sfx.playPlace('levelup');
      activeSlotIndexRef.current = slotIndex;
      setActiveSlotIndex(slotIndex);
      autosaveArmedRef.current = true;
      refreshSaveMetadata();
      showToast(`スロット ${slotIndex} に保存しました`, 'info');
      return 'saved';
    },
    [refreshSaveMetadata, showToast],
  );

  const handleLoadSlot = useCallback(
    (slotIndex: number) => {
      const loaded = loadFromManualSlot(slotIndex);
      if (!loaded) {
        showToast(`スロット ${slotIndex} のデータ読み込みに失敗しました`, 'error');
        sfx.playPlace('error');
        refreshSaveMetadata();
        return;
      }
      loadDecodedCity(
        loaded,
        true,
        slotIndex,
        `スロット ${slotIndex}「${loaded.summary.cityName}」を読み込みました`,
      );
    },
    [loadDecodedCity, refreshSaveMetadata, showToast],
  );

  const handleDeleteSlot = useCallback(
    (slotIndex: number) => {
      if (deleteManualSlot(slotIndex)) {
        if (activeSlotIndexRef.current === slotIndex) {
          activeSlotIndexRef.current = null;
          setActiveSlotIndex(null);
        }
        sfx.playPlace('ui');
        refreshSaveMetadata();
        showToast(`スロット ${slotIndex} を削除しました`, 'info');
      }
    },
    [refreshSaveMetadata, showToast],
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
        preserveExistingAutoSaveBeforeNewGame();
        loadDecodedCity(decoded, true, null, `${decoded.summary.cityName} を読み込みました`);
      } catch {
        showToast('セーブデータの読み込みに失敗しました', 'error');
        sfx.playPlace('error');
      }
    },
    [loadDecodedCity, showToast],
  );

  const handleToggleMute = useCallback(() => {
    setMuted((m) => {
      const next = !m;
      sfx.syncMute(next);
      return next;
    });
  }, []);

  const handleToggleBgm = useCallback(() => {
    setBgmEnabled((prev) => {
      const next = !prev;
      sfx.setBgmEnabled(next);
      return next;
    });
  }, []);

  const handleCycleTimeOfDay = useCallback(() => {
    sfx.playPlace('ui');
    setTimeOfDay((t) => (t === 'day' ? 'sunset' : t === 'sunset' ? 'night' : 'day'));
  }, []);

  const handleChangeLayerMode = useCallback(
    (mode: LayerMode) => {
      sfx.playPlace('ui');
      setLayerMode(mode);
      if (mode === 'underground') {
        setInfoView('underground');
        if (activeTool === 'road') {
          setActiveTool('subway_tunnel');
        }
      } else {
        if (infoView === 'underground') setInfoView('normal');
        setRoadElevation(mode === 'elevated' ? 2 : 0);
        if (activeTool === 'subway_tunnel' || activeTool === 'subway_station') {
          setActiveTool('road');
        }
      }
    },
    [activeTool, infoView],
  );

  const displayedCity = screenState === 'title' ? showcaseRef.current : city;
  const inspectorInfo =
    screenState === 'playing' && selectedTile
      ? getTileInspectorInfo(city, selectedTile.x, selectedTile.z)
      : null;

  const mergeNeighborTarget = useMemo(() => {
    if (!inspectorInfo || inspectorInfo.structure === 'none' || inspectorInfo.structure === 'road') {
      return null;
    }
    const candidates = [
      { x: inspectorInfo.x + 1, z: inspectorInfo.z },
      { x: inspectorInfo.x - 1, z: inspectorInfo.z },
    ];
    for (const c of candidates) {
      if (canMergeBuildings(city, inspectorInfo.x, inspectorInfo.z, c.x, c.z).ok) {
        return c;
      }
    }
    return null;
  }, [city, inspectorInfo]);

  const sameTypeUpgradePreview = useMemo(() => {
    if (!inspectorInfo || inspectorInfo.structure === 'none' || inspectorInfo.structure === 'road') {
      return null;
    }
    const preview = previewBulkUpgrade(city, inspectorInfo.structure);
    if (preview.count === 0) return null;
    return { count: preview.count, totalCost: preview.totalCost };
  }, [city, inspectorInfo]);

  const bulkUpgradePreview = useMemo(() => {
    if (!budgetOpen) return { count: 0, totalCost: 0, groups: [] };
    return previewBulkUpgrade(city);
  }, [city, budgetOpen]);

  const hasCruisePier = useMemo(() => hasCruisePierBuilt(city), [city]);
  const campaignStageEligibility = useMemo(() => canBuildCampaignStage(city), [city]);

  const mergeHintText = useMemo(() => {
    if (activeTool !== 'merge') return null;
    if (mergeFirstTile) {
      return `1つ目選択 (${mergeFirstTile.x + 1}, ${mergeFirstTile.z + 1}) → 左右どちらかの隣にある同じ建物をクリック`;
    }
    return '合体したい1つ目の建物をクリック → 2つ目（横並びの同じ建物のみ）で2×1合体';
  }, [activeTool, mergeFirstTile]);

  const hasActiveHeli = (city.nightHeliActiveDays ?? 0) > 0 || (city.fireworksHeliActiveDays ?? 0) > 0;
  const hasExchangeStudent = (city.sisterCities?.length ?? 0) > 0 && Boolean(city.trackedStudent);

  const handleCompleteTutorial = useCallback(() => {
    try {
      window.localStorage.setItem(TUTORIAL_STORAGE_KEY, 'done');
    } catch {
      // ignore storage errors
    }
    setTutorialOpen(false);
    sfx.playPlace('levelup');
    showToast('チュートリアル完了！右上の「？」からいつでも確認できます', 'info');
  }, [showToast]);

  const handleDismissTutorial = useCallback(() => {
    try {
      window.localStorage.setItem(TUTORIAL_STORAGE_KEY, 'done');
    } catch {
      // ignore storage errors
    }
    setTutorialOpen(false);
  }, []);

  const triggerCameraAction = useCallback((type: CameraStepAction['type']) => {
    sfx.playPlace('ui');
    camActionIdRef.current += 1;
    setCameraAction({ id: camActionIdRef.current, type });
  }, []);

  if (showcaseMode) {
    return (
      <main className="relative w-screen h-screen overflow-hidden bg-slate-950">
        <ShowcasePlayer
          embedded={embeddedShowcase}
          onPlayNow={() => {
            if (typeof window !== 'undefined') {
              if (window.top && window.top !== window) {
                window.top.location.href = './index.html';
                return;
              }
              window.history.replaceState({}, '', window.location.pathname);
            }
            setShowcaseMode(false);
          }}
        />
      </main>
    );
  }

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-slate-950">
      {/* Isolated 3D WebGL Viewport */}
      <CityViewport
        cityState={displayedCity}
        screenState={screenState}
        activeTool={activeTool}
        roadElevation={roadElevation}
        layerMode={layerMode}
        embedUtilities={embedUtilities}
        infoView={infoView}
        timeOfDay={screenState === 'title' ? 'day' : timeOfDay}
        selectedTile={selectedTile}
        mergeFirstTile={mergeFirstTile}
        cameraViewMode={screenState === 'title' ? 'orbit' : cameraViewMode}
        cameraResetTrigger={cameraResetTrigger}
        mobileTouchMode={mobileTouchMode}
        cameraAction={cameraAction}
        onViewportReady={(handle) => {
          viewportHandleRef.current = handle;
        }}
        onApplyTool={handleApplyTool}
        onSelectTile={handleSelectOrMergeTile}
      />

      {/* Title Screen */}
      {screenState === 'title' && (
        <TitleOverlay
          savedSummary={savedSummary}
          protectedSummary={protectedSummary}
          manualSlots={manualSlots}
          bestPopulation={bestPopulation}
          recoveryBanner={recoveryBanner}
          onDismissRecoveryBanner={() => setRecoveryBanner(null)}
          onStartInSlot={handleStartGameInSlot}
          onResumeSaved={handleResumeSaved}
          onResumeProtected={handleResumeProtected}
          onLoadSlot={handleLoadSlot}
          onOpenTrailer={() => {
            sfx.playPlace('ui');
            setTrailerOpen(true);
          }}
        />
      )}

      {/* Playing HUD */}
      {screenState !== 'title' && (
        <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
          <div className="flex items-start justify-between px-3 pt-3">
            <div className="flex flex-col gap-2">
              <InfoViewSwitcher
                mode={infoView}
                onChangeMode={(m) => {
                  sfx.playPlace('ui');
                  setInfoView(m);
                  if (m === 'underground') {
                    setLayerMode('underground');
                  } else if (layerMode === 'underground') {
                    setLayerMode(roadElevation > 0 ? 'elevated' : 'ground');
                  }
                }}
              />
              {/* Right-Edge (Desktop) / Left-Stack Toggle (Mobile) Camera POV, Follow & Night Photo / Album Rail */}
              {screenState === 'playing' && (
                <div
                  data-testid="camera-pov-rail"
                  className={`pointer-events-auto sm:fixed sm:right-3 sm:bottom-[132px] sm:z-20 flex-col items-start sm:items-end gap-1.5 ${
                    inspectorInfo ? 'hidden sm:flex' : 'flex'
                  }`}
                >
                  {cameraViewMode !== 'orbit' && (
                    <button
                      type="button"
                      data-testid="exit-pov-btn"
                      onClick={() => {
                        sfx.playPlace('ui');
                        setCameraViewMode('orbit');
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-amber-400/80 bg-amber-500/95 hover:bg-amber-400 text-slate-950 text-[11px] font-extrabold shadow-lg flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      視点解除（ドラッグで見回せます）
                    </button>
                  )}

                  {/* Compact Mobile Toggle */}
                  <button
                    type="button"
                    data-testid="mobile-pov-toggle"
                    onClick={() => {
                      sfx.playPlace('ui');
                      setMobilePovOpen((v) => !v);
                    }}
                    className="sm:hidden w-max whitespace-nowrap px-2.5 py-1.5 rounded-lg border border-slate-600/85 bg-slate-900/92 text-slate-100 text-[11px] font-bold shadow-lg flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                    <span>{mobilePovOpen ? '視点・写真を閉じる' : '視点・写真'}</span>
                    {(city.album?.length ?? 0) > 0 && (
                      <span className="px-1 rounded bg-sky-500/30 text-sky-200 text-[9.5px] tabular-nums">
                        {city.album.length}
                      </span>
                    )}
                  </button>

                  <div
                    className={`${mobilePovOpen ? 'flex' : 'hidden sm:flex'} w-max whitespace-nowrap rounded-xl border shadow-xl p-1 flex-col gap-1`}
                    style={{
                      backgroundColor: 'rgba(15, 23, 42, 0.92)',
                      borderColor: 'rgba(71, 85, 105, 0.8)',
                      color: '#f8fafc',
                    }}
                  >
                    <button
                      type="button"
                      data-testid="pov-waterbus-btn"
                      onClick={() => {
                        if ((city.waterbusRoutes?.length ?? 0) === 0) {
                          sfx.playPlace('error');
                          showToast('運河に水上バス乗り場を2箇所以上配置すると乗船できます', 'error');
                          return;
                        }
                        sfx.playPlace('ui');
                        setMobilePovOpen(false);
                        setCameraViewMode((m) => (m === 'waterbus_pov' ? 'orbit' : 'waterbus_pov'));
                      }}
                      className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        cameraViewMode === 'waterbus_pov'
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      <Ship className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <span>乗船視点</span>
                    </button>

                    <button
                      type="button"
                      data-testid="pov-citizen-btn"
                      onClick={() => {
                        sfx.playPlace('ui');
                        setMobilePovOpen(false);
                        setCameraViewMode((m) => (m === 'follow_citizen' ? 'orbit' : 'follow_citizen'));
                      }}
                      className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                        cameraViewMode === 'follow_citizen'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200'
                      }`}
                    >
                      <Footprints className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                      <span>市民追跡</span>
                    </button>

                    {hasExchangeStudent && (
                      <button
                        type="button"
                        data-testid="pov-student-btn"
                        onClick={() => {
                          sfx.playPlace('ui');
                          setMobilePovOpen(false);
                          setCameraViewMode((m) => (m === 'follow_student' ? 'orbit' : 'follow_student'));
                        }}
                        className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          cameraViewMode === 'follow_student'
                            ? 'bg-amber-600 text-white'
                            : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200'
                        }`}
                      >
                        <GraduationCap className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>留学生</span>
                      </button>
                    )}

                    {hasActiveHeli && (
                      <button
                        type="button"
                        data-testid="pov-heli-btn"
                        onClick={() => {
                          sfx.playPlace('ui');
                          setMobilePovOpen(false);
                          setCameraViewMode((m) => (m === 'fireworks_heli_pov' ? 'orbit' : 'fireworks_heli_pov'));
                        }}
                        className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          cameraViewMode === 'fireworks_heli_pov'
                            ? 'bg-rose-600 text-white'
                            : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200'
                        }`}
                      >
                        <Plane className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                        <span>ヘリ遊覧</span>
                      </button>
                    )}

                    <div className="h-px bg-slate-700/80 my-0.5" />

                    <button
                      type="button"
                      data-testid="capture-night-photo-btn"
                      onClick={() => {
                        setMobilePovOpen(false);
                        handleCaptureNightPhoto();
                      }}
                      className="px-2 py-1.5 rounded-lg text-[10.5px] font-bold bg-indigo-900/90 hover:bg-indigo-800 text-indigo-100 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>夜景撮影</span>
                    </button>

                    <button
                      type="button"
                      data-testid="open-album-btn"
                      onClick={() => {
                        sfx.playPlace('ui');
                        setMobilePovOpen(false);
                        setAlbumOpen(true);
                      }}
                      className="px-2 py-1.5 rounded-lg text-[10.5px] font-bold bg-slate-800/90 hover:bg-slate-700 text-slate-100 flex items-center justify-between gap-1.5 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                        <span>アルバム</span>
                      </span>
                      {(city.album?.length ?? 0) > 0 && (
                        <span className="px-1 rounded bg-sky-500/30 text-sky-200 text-[9.5px] tabular-nums">
                          {city.album.length}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              )}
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
              {infoView === 'underground' && (
                <div
                  className="pointer-events-none px-2.5 py-1.5 rounded-md border text-[11px] font-semibold space-y-0.5"
                  style={{
                    backgroundColor: 'rgba(24, 30, 39, 0.94)',
                    borderColor: 'rgba(168, 85, 247, 0.55)',
                    color: '#e2e8f0',
                  }}
                >
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-purple-400" />
                    地下鉄トンネル・駅網（地下透視）
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-block w-2.5 h-2.5 rounded-xs bg-sky-400" />
                    水道管 / 黄色: 送電線
                  </div>
                </div>
              )}
              {city.activeEvent && screenState === 'playing' && !tutorialOpen && (
                <div
                  data-testid="active-event-banner"
                  className="pointer-events-auto max-w-[230px] sm:max-w-[260px] px-2.5 py-2 rounded-lg border shadow-lg space-y-1"
                  style={{
                    backgroundColor: 'rgba(120, 53, 15, 0.92)',
                    borderColor: 'rgba(251, 191, 36, 0.78)',
                    color: '#fef3c7',
                  }}
                >
                  <div className="flex items-center gap-1 text-[10.5px] font-extrabold text-amber-200">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span className="truncate">{city.activeEvent.title}</span>
                  </div>
                  <p className="text-[10px] text-amber-100 leading-snug">{city.activeEvent.subtitle}</p>
                  {city.activeEvent.unlockedTool && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.playPlace('ui');
                        setActiveTool(city.activeEvent!.unlockedTool!);
                        setMobileTouchMode('build');
                      }}
                      className="px-2 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-extrabold cursor-pointer"
                    >
                      {city.activeEvent.unlockedLabel ?? '特別建物'}を選ぶ
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col items-end gap-3">
              <TopHudBar
                muted={muted}
                bgmEnabled={bgmEnabled}
                timeOfDay={timeOfDay}
                onToggleMute={handleToggleMute}
                onToggleBgm={handleToggleBgm}
                onCycleTimeOfDay={handleCycleTimeOfDay}
                onOpenBudget={() => {
                  sfx.playPlace('ui');
                  setBudgetOpen(true);
                }}
                onOpenTutorial={() => {
                  sfx.playPlace('ui');
                  setTutorialOpen((v) => !v);
                }}
                onResetCamera={() => {
                  setCameraViewMode('orbit');
                  setCameraResetTrigger((c) => c + 1);
                }}
                onOpenPause={() => setScreenState('paused')}
              />
              {inspectorInfo && (
                <BuildingInspector
                  info={inspectorInfo}
                  funds={city.funds}
                  sameTypeUpgradePreview={sameTypeUpgradePreview}
                  mergeNeighborTarget={mergeNeighborTarget}
                  onClose={() => setSelectedTile(null)}
                  onUpgradeFacility={handleUpgradeFacility}
                  onBulkUpgradeSameType={(struct) => handleBulkUpgrade(struct)}
                  onQuickHorizontalMerge={handleQuickHorizontalMerge}
                  onBulldoze={handleBulldozeTile}
                />
              )}
            </div>
          </div>

          {/* Interactive Step-by-Step In-Game Tutorial */}
          {screenState === 'playing' && tutorialOpen && !inspectorInfo && (
            <TutorialGuide
              city={city}
              onSelectTool={(t) => {
                sfx.playPlace('ui');
                setActiveTool(t);
                setMobileTouchMode('build');
              }}
              onChangeSpeed={(sp) => {
                sfx.playPlace('ui');
                setSpeed(sp);
              }}
              onComplete={handleCompleteTutorial}
              onDismiss={handleDismissTutorial}
            />
          )}

          {/* Smartphone & Tablet Touch Navigation / Zoom / Orbit Pad */}
          {screenState === 'playing' && !inspectorInfo && (
            <MobileCameraPad
              touchMode={mobileTouchMode}
              onToggleTouchMode={() => {
                sfx.playPlace('ui');
                setMobileTouchMode((m) => (m === 'build' ? 'pan' : 'build'));
              }}
              onCameraAction={triggerCameraAction}
            />
          )}

          {/* Toast feedback */}
          {toast && (
            <div
              role="status"
              data-testid="game-toast"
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
            layerMode={layerMode}
            embedUtilities={embedUtilities}
            funds={city.funds}
            infoView={infoView}
            unlockedSpecialTools={city.unlockedSpecialTools}
            nextEventDay={getNextPeriodicEventDay(city.day)}
            hasCruisePier={hasCruisePier}
            campaignStageEligibility={campaignStageEligibility}
            mergeHintText={mergeHintText}
            onSelectTool={(t) => {
              sfx.playPlace('ui');
              setActiveTool(t);
              setMergeFirstTile(null);
              if (t === 'subway_tunnel' || t === 'subway_station') {
                setLayerMode('underground');
                setInfoView('underground');
              } else if (t === 'interchange_station') {
                setInfoView('underground');
              }
              if (t !== 'inspect') {
                setMobileTouchMode('build');
              }
            }}
            onChangeRoadElevation={(elev) => {
              sfx.playPlace('ui');
              setRoadElevation(elev);
              setLayerMode(elev === 0 ? 'ground' : 'elevated');
              if (infoView === 'underground') setInfoView('normal');
            }}
            onChangeLayerMode={handleChangeLayerMode}
            onToggleEmbedUtilities={() => {
              sfx.playPlace('ui');
              setEmbedUtilities((v) => !v);
            }}
            onChangeInfoView={(m) => {
              sfx.playPlace('ui');
              setInfoView(m);
              if (m === 'underground') {
                setLayerMode('underground');
              } else if (layerMode === 'underground') {
                setLayerMode(roadElevation > 0 ? 'elevated' : 'ground');
              }
            }}
            onResetCamera={() => {
              setCameraViewMode('orbit');
              setCameraResetTrigger((c) => c + 1);
            }}
          />

          {/* Full-width Bottom Status Bar */}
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

      {/* Budget, Tourism, Ordinances & Bulk Upgrades Modal */}
      {screenState === 'playing' && budgetOpen && (
        <BudgetModal
          city={city}
          bulkUpgradePreview={bulkUpgradePreview}
          onClose={() => setBudgetOpen(false)}
          onChangeTax={handleChangeTax}
          onToggleOrdinance={handleToggleOrdinance}
          onHoldHearing={handleHoldHearing}
          onRepealAndReplace={handleRepealAndReplace}
          onDistributeBrochure={handleDistributeBrochure}
          onFormSisterCity={handleFormSisterCity}
          onBookNightHeli={handleBookNightHeli}
          onTakeLoan={handleTakeLoan}
          onRepayLoan={handleRepayLoan}
          onBulkUpgrade={handleBulkUpgrade}
        />
      )}

      {/* Photo & Wedding Postcard Album Modal */}
      {screenState === 'playing' && albumOpen && (
        <AlbumModal
          cityName={city.cityName}
          entries={city.album ?? []}
          weddingPostcardCount={city.weddingPostcardCount ?? 0}
          onCaptureNightPhoto={handleCaptureNightPhoto}
          onClose={() => setAlbumOpen(false)}
        />
      )}

      {/* 60-Day Challenge Result / Bankruptcy Modal */}
      {screenState === 'playing' && city.challengeResult && (
        <ChallengeResultModal
          cityName={city.cityName}
          result={city.challengeResult}
          bestPopulation={bestPopulation}
          onRetryChallenge={handleRetryChallenge}
          onContinueEndless={handleContinueEndlessFromChallenge}
          onBackToTitle={() => {
            if (autosaveArmedRef.current) {
              persistCityNow(cityStateRef.current);
            }
            refreshSaveMetadata();
            setSelectedTile(null);
            setMergeFirstTile(null);
            setBudgetOpen(false);
            setAlbumOpen(false);
            setScreenState('title');
          }}
        />
      )}

      {/* Pause Modal */}
      {screenState === 'paused' && (
        <PauseModal
          city={city}
          bestPopulation={bestPopulation}
          activeSlotIndex={activeSlotIndex}
          lastSavedAt={lastSavedAt}
          manualSlots={manualSlots}
          protectedSummary={protectedSummary}
          onResume={() => setScreenState('playing')}
          onResetCity={handleResetCity}
          onExportSave={handleExportSave}
          onImportSave={handleImportSave}
          onSaveSlot={handleSaveSlot}
          onLoadSlot={handleLoadSlot}
          onDeleteSlot={handleDeleteSlot}
          onRestoreProtected={handleResumeProtected}
          onOpenTutorial={() => {
            sfx.playPlace('ui');
            setTutorialOpen(true);
            setScreenState('playing');
          }}
          onOpenTrailer={() => {
            sfx.playPlace('ui');
            setTrailerOpen(true);
          }}
          onBackToTitle={() => {
            if (autosaveArmedRef.current) {
              persistCityNow(cityStateRef.current);
            }
            refreshSaveMetadata();
            setSelectedTile(null);
            setMergeFirstTile(null);
            setBudgetOpen(false);
            setAlbumOpen(false);
            setScreenState('title');
          }}
        />
      )}

      {/* Standalone Publishable HTML Video Modal */}
      {trailerOpen && <TrailerModal onClose={() => setTrailerOpen(false)} />}
    </main>
  );
}
