import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Home,
  Map as MapIcon,
  Monitor,
  Navigation,
  Pause,
  RotateCcw,
  Save,
  Shield,
  ShoppingBag,
  Smartphone,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ThirdPersonEngine,
  type GraphicsPreset,
  type TelemetrySnapshot,
  type TimeOfDay,
  type WeatherMode,
} from '../engine/thirdPersonEngine';
import { ALL_MISSIONS, GROCERY_ITEMS, getXpForNextLevel, type Difficulty } from '../data/missions100';
import { MinimapCanvas } from './MinimapCanvas';
import { FullIndiaMapModal } from './FullIndiaMapModal';
import { HomeScreenOverlay } from './HomeScreenOverlay';
import { MissionsModal } from './MissionsModal';

type ControlLayout = 'pc' | 'android';

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function difficultyColor(d: Difficulty): string {
  switch (d) {
    case 'Easy':
      return '#22c55e';
    case 'Medium':
      return '#f59e0b';
    case 'Hard':
      return '#f97316';
    case 'Extreme':
      return '#ef4444';
  }
}

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  speed: 0,
  speedKmh: 0,
  state: 'Idle',
  isGrounded: true,
  isDriving: false,
  posX: 0,
  posY: 0,
  posZ: 18,
  health: 100,
  stamina: 100,
  cash: 200,
  level: 1,
  xp: 0,
  xpToNext: getXpForNextLevel(1),
  rankName: 'Bronze',
  rankColor: '#cd7f32',
  wantedStars: 0,
  activeMission: ALL_MISSIONS[0],
  missionTimeLeft: ALL_MISSIONS[0].timeLimitSec,
  missionDistanceM: Math.round(Math.hypot(ALL_MISSIONS[0].x, ALL_MISSIONS[0].z - 18)),
  underAttack: false,
  completedCount: 0,
  completedLevels: [],
  homeMode: true,
  timeOfDay: 'afternoon',
  weather: 'sunny',
  regionName: 'Nagpur Hub',
  signalLabel: 'N-S Green',
  prompt: null,
  minimap: {
    rects: [],
    playerX: 0,
    playerZ: 18,
    playerYaw: Math.PI,
    carX: 3.2,
    carZ: 15.5,
    npcs: [],
    traffic: [],
    police: [],
    missionX: ALL_MISSIONS[0].x,
    missionZ: ALL_MISSIONS[0].z,
  },
};

export function PrototypeViewport() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ThirdPersonEngine | null>(null);
  const joystickRef = useRef<HTMLDivElement | null>(null);
  const joyActiveId = useRef<number | null>(null);
  const dialogueTimerRef = useRef<number | null>(null);
  const levelUpTimerRef = useRef<number | null>(null);

  const [preset, setPreset] = useState<GraphicsPreset>('medium');
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('afternoon');
  const [weather, setWeather] = useState<WeatherMode>('sunny');
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [groceryOpen, setGroceryOpen] = useState(false);
  const [hasSave, setHasSave] = useState(false);
  const [controlLayout, setControlLayout] = useState<ControlLayout>('pc');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [dialogue, setDialogue] = useState<{ speaker: string; message: string } | null>(null);
  const [levelUpBanner, setLevelUpBanner] = useState<{ level: number; rank: string } | null>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const [touchRunActive, setTouchRunActive] = useState(false);

  const modalOpenRef = useRef({ mapOpen: false, missionsOpen: false, groceryOpen: false, homeMode: true });
  modalOpenRef.current = {
    mapOpen,
    missionsOpen,
    groceryOpen,
    homeMode: telemetry.homeMode,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new ThirdPersonEngine(
      container,
      {
        onTelemetry: (snap) => {
          setTelemetry(snap);
          setTimeOfDay(snap.timeOfDay);
          setWeather(snap.weather);
        },
        onDialogue: (speaker, message) => {
          setDialogue({ speaker, message });
          if (dialogueTimerRef.current) window.clearTimeout(dialogueTimerRef.current);
          dialogueTimerRef.current = window.setTimeout(() => setDialogue(null), 4800);
        },
        onOpenGrocery: () => {
          setGroceryOpen(true);
          engine.setPaused(true);
        },
        onLevelUp: (level, rank) => {
          setLevelUpBanner({ level, rank });
          if (levelUpTimerRef.current) window.clearTimeout(levelUpTimerRef.current);
          levelUpTimerRef.current = window.setTimeout(() => setLevelUpBanner(null), 3600);
        },
        onContextLost: () => setContextLost(true),
        onContextRestored: () => setContextRestoredSafe(false),
      },
      'medium'
    );
    const setContextRestoredSafe = (v: boolean) => setContextLost(v);
    engineRef.current = engine;
    setHasSave(engine.hasSavedGame());

    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const m = modalOpenRef.current;
      if (e.code === 'KeyH' && !m.homeMode) setDockCollapsed((p) => !p);
      if (e.code === 'KeyM' && !m.homeMode) {
        setMapOpen((prev) => {
          const next = !prev;
          engine.setPaused(next);
          return next;
        });
      }
      if (e.code === 'Escape') {
        if (m.groceryOpen) {
          setGroceryOpen(false);
          engine.setPaused(false);
          return;
        }
        if (m.missionsOpen) {
          setMissionsOpen(false);
          if (!m.homeMode) engine.setPaused(false);
          return;
        }
        if (m.mapOpen) {
          setMapOpen(false);
          engine.setPaused(false);
          return;
        }
        if (!m.homeMode) {
          setPaused((p) => {
            const next = !p;
            engine.setPaused(next);
            return next;
          });
        }
      }
    };
    window.addEventListener('keydown', onKey);

    return () => {
      window.removeEventListener('keydown', onKey);
      if (dialogueTimerRef.current) window.clearTimeout(dialogueTimerRef.current);
      if (levelUpTimerRef.current) window.clearTimeout(levelUpTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handlePresetChange = (next: GraphicsPreset) => {
    setPreset(next);
    engineRef.current?.applyGraphicsPreset(next);
  };

  const handleTimeChange = (next: TimeOfDay) => {
    setTimeOfDay(next);
    engineRef.current?.setTimeOfDay(next);
  };

  const handleWeatherChange = (next: WeatherMode) => {
    setWeather(next);
    engineRef.current?.setWeather(next);
  };

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      engineRef.current?.setMuted(next);
      return next;
    });
  };

  const handleTogglePause = (next: boolean) => {
    setPaused(next);
    engineRef.current?.setPaused(next);
  };

  const handleLayoutChange = (next: ControlLayout) => {
    setControlLayout(next);
    if (next === 'pc') {
      setJoyKnob({ x: 0, y: 0 });
      setTouchRunActive(false);
      engineRef.current?.setVirtualInput({ moveX: 0, moveY: 0, run: false });
    }
  };

  // Virtual thumbstick for Android layout
  const updateJoystick = (clientX: number, clientY: number) => {
    const pad = joystickRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    engineRef.current?.setVirtualInput({ moveX: dx / maxR, moveY: -dy / maxR });
  };

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    joyActiveId.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyActiveId.current !== e.pointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyActiveId.current !== e.pointerId) return;
    e.stopPropagation();
    joyActiveId.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setVirtualInput({ moveX: 0, moveY: 0 });
  };

  const xpPct =
    telemetry.xpToNext > 0 ? Math.min(100, Math.round((telemetry.xp / telemetry.xpToNext) * 100)) : 100;
  const activeMission = telemetry.activeMission;
  const timerUrgent = telemetry.missionTimeLeft <= 15;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#1a222d] select-none">
      {/* Isolated WebGL canvas mount */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Subtle red damage vignette when police cruisers hit the player */}
      {!telemetry.homeMode && telemetry.underAttack && (
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            boxShadow: 'inset 0 0 90px rgba(239, 68, 68, 0.58)',
          }}
        />
      )}

      {contextLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#10141a]/95 px-6 text-center">
          <p className="text-base font-semibold text-[#e6ebf2]">WebGL rendering context paused</p>
          <p className="mt-2 max-w-md text-sm text-[#9aa6b5]">
            Your browser temporarily released the 3D surface. Refresh the page to restore it.
          </p>
        </div>
      )}

      {/* Home Screen Overlay (over live orbiting 3D India city) */}
      {telemetry.homeMode && (
        <HomeScreenOverlay
          level={telemetry.level}
          rankName={telemetry.rankName}
          rankColor={telemetry.rankColor}
          cash={telemetry.cash}
          completedCount={telemetry.completedCount}
          hasSave={hasSave}
          preset={preset}
          muted={muted}
          onStart={() => engineRef.current?.setHomeMode(false)}
          onOpenLevels={() => setMissionsOpen(true)}
          onPresetChange={handlePresetChange}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Active Gameplay HUD (hidden during Home Screen) */}
      {!telemetry.homeMode && (
        <>
          {/* Top-Left Player Stats + Rank/XP + Active Mission HUD */}
          <div className="pointer-events-none absolute top-3.5 left-3.5 z-10 w-64 max-w-[calc(100%-10rem)]">
            <div
              className="rounded-lg border border-white/10 px-3 py-2.5"
              style={{ backgroundColor: 'rgba(16, 20, 26, 0.86)' }}
            >
              {/* Rank, Level & Cash */}
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                <span className="flex items-center gap-1 font-semibold" style={{ color: telemetry.rankColor }}>
                  <Shield className="h-3 w-3 shrink-0" />
                  <span>{telemetry.rankName}</span>
                  <span className="text-[#f1f5f9]">Lv.{telemetry.level}</span>
                </span>
                <span className="font-semibold text-[#f59e0b]">₹{telemetry.cash}</span>
              </div>

              {/* XP Progress Bar */}
              <div className="mt-1.5 flex items-center gap-2 text-[10px] text-[#9aa6b5]">
                <span className="w-7">XP</span>
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/12">
                  <div
                    className="h-full rounded-full bg-[#f59e0b] transition-all duration-200"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
                <span className="w-9 text-right font-mono tabular-nums">
                  {telemetry.level >= 100 ? 'MAX' : `${xpPct}%`}
                </span>
              </div>

              {/* Health & Stamina bars */}
              <div className="mt-2 space-y-1">
                <div className="flex items-center gap-2 text-[10px] text-[#aeb9c7]">
                  <span className="w-7">HP</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
                    <div
                      className={`h-full rounded-full transition-all duration-150 ${
                        telemetry.health <= 30 ? 'bg-[#ef4444]' : 'bg-[#22c55e]'
                      }`}
                      style={{ width: `${telemetry.health}%` }}
                    />
                  </div>
                  <span className="w-7 text-right font-mono tabular-nums">{telemetry.health}</span>
                </div>
                <div className="flex items-center gap-2 text-[10px] text-[#aeb9c7]">
                  <span className="w-7">STM</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12">
                    <div
                      className="h-full rounded-full bg-[#38bdf8] transition-all duration-150"
                      style={{ width: `${telemetry.stamina}%` }}
                    />
                  </div>
                  <span className="w-7 text-right font-mono tabular-nums">{telemetry.stamina}</span>
                </div>
              </div>

              {/* Wanted Stars (only shown when chased) */}
              {telemetry.wantedStars > 0 && (
                <div className="mt-2 flex items-center justify-between rounded bg-[#ef4444]/15 border border-[#ef4444]/30 px-2 py-1">
                  <span className="text-[10px] font-mono font-semibold uppercase text-[#fca5a5]">
                    Police Pursuit
                  </span>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }, (_, idx) => (
                      <Star
                        key={idx}
                        className={`h-3 w-3 ${
                          idx < telemetry.wantedStars
                            ? 'fill-[#ef4444] text-[#ef4444]'
                            : 'text-white/20'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Active Mission + Difficulty + Timer + Distance */}
              <div className="mt-2 border-t border-white/10 pt-2 text-[11px] leading-snug">
                <div className="flex items-center justify-between gap-2 font-mono tabular-nums text-[10px]">
                  <span className="font-semibold" style={{ color: difficultyColor(activeMission.difficulty) }}>
                    LV.{activeMission.level} · {activeMission.difficulty}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="flex items-center gap-0.5 text-[#38bdf8]">
                      <Navigation className="h-2.5 w-2.5" />
                      {telemetry.missionDistanceM}m
                    </span>
                    <span
                      className={`font-semibold ${timerUrgent ? 'text-[#ef4444]' : 'text-[#fde68a]'}`}
                    >
                      {formatClock(telemetry.missionTimeLeft)}
                    </span>
                  </div>
                </div>
                <p className="mt-0.5 text-[#dce3ec] font-medium truncate">{activeMission.title}</p>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-[#9aa6b5] capitalize font-mono tabular-nums">
                <span className="text-[#e2e8f0] font-semibold">{telemetry.regionName}</span>
                <span aria-hidden="true">·</span>
                <span>{telemetry.timeOfDay}</span>
                <span aria-hidden="true">·</span>
                <span>{telemetry.weather}</span>
              </div>
            </div>
          </div>

          {/* Top-Right Compact Live India Minimap (click to expand) */}
          <div className="absolute top-3.5 right-3.5 z-10 hidden sm:flex flex-col items-end">
            <MinimapCanvas
              data={telemetry.minimap}
              onClick={() => {
                setMapOpen(true);
                engineRef.current?.setPaused(true);
              }}
            />
            <p
              className="pointer-events-none mt-1 rounded px-2 py-0.5 text-[10px] text-[#cbd5e1]"
              style={{ backgroundColor: 'rgba(16, 20, 26, 0.78)' }}
            >
              Click map or press M
            </p>
          </div>

          {/* Driving Speedometer + Horn button */}
          {telemetry.isDriving && !dockCollapsed && (
            <div className="absolute bottom-24 right-4 z-10 flex items-end gap-2">
              <button
                type="button"
                onClick={() => engineRef.current?.triggerHorn()}
                className="rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-[#f1f5f9] hover:bg-[#d97706] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{ backgroundColor: 'rgba(16, 20, 26, 0.88)' }}
              >
                Horn (G)
              </button>
              <div
                className="pointer-events-none rounded-lg border border-white/15 px-3.5 py-2 text-right font-mono tabular-nums"
                style={{ backgroundColor: 'rgba(16, 20, 26, 0.88)' }}
              >
                <span className="text-2xl font-bold text-[#f59e0b]">{telemetry.speedKmh}</span>
                <span className="ml-1 text-xs text-[#cbd5e1]">km/h</span>
              </div>
            </div>
          )}

          {/* Level Up Celebratory Banner */}
          {levelUpBanner && (
            <div className="pointer-events-none absolute top-4 left-1/2 z-30 -translate-x-1/2">
              <div
                className="flex items-center gap-2.5 rounded-lg border border-[#fbbf24] px-5 py-2.5 shadow-2xl"
                style={{ backgroundColor: 'rgba(20, 16, 8, 0.94)' }}
              >
                <Trophy className="h-4 w-4 text-[#fbbf24]" />
                <div className="text-xs font-mono tabular-nums">
                  <span className="font-bold text-[#fbbf24]">LEVEL UP!</span>{' '}
                  <span className="text-[#f8fafc]">
                    Lv.{levelUpBanner.level} · {levelUpBanner.rank}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Dialogue / Mission Toast */}
          {dialogue && (
            <div className="pointer-events-none absolute top-20 left-1/2 z-20 -translate-x-1/2 max-w-sm w-[90vw]">
              <div
                className="rounded-lg border border-[#d97706]/40 px-4 py-2.5 text-center shadow-xl"
                style={{ backgroundColor: 'rgba(16, 20, 26, 0.92)' }}
              >
                <p className="text-xs font-semibold text-[#f59e0b]">{dialogue.speaker}</p>
                <p className="mt-0.5 text-xs text-[#f1f5f9] leading-relaxed">{dialogue.message}</p>
              </div>
            </div>
          )}

          {/* Contextual Interact Prompt (`E` / Tap) */}
          {telemetry.prompt && !paused && !groceryOpen && (
            <div className="absolute bottom-[98px] left-1/2 z-20 -translate-x-1/2">
              <button
                type="button"
                onClick={() => engineRef.current?.triggerInteract()}
                className="flex items-center gap-2 rounded-lg border border-[#f59e0b]/50 px-4 py-2 text-xs font-semibold text-[#f8fafc] shadow-lg hover:bg-[#d97706] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{ backgroundColor: 'rgba(16, 20, 26, 0.90)' }}
              >
                <span className="rounded bg-[#d97706] px-1.5 py-0.5 font-mono text-[11px] text-white">
                  E
                </span>
                <span>{telemetry.prompt.label}</span>
              </button>
            </div>
          )}

          {/* Android Touch Controls Overlay */}
          {controlLayout === 'android' && (
            <>
              <div
                ref={joystickRef}
                onPointerDown={handleJoyDown}
                onPointerMove={handleJoyMove}
                onPointerUp={handleJoyUp}
                onPointerCancel={handleJoyUp}
                className="absolute bottom-24 left-5 z-20 flex h-28 w-28 items-center justify-center rounded-full border border-white/25 touch-none"
                style={{ backgroundColor: 'rgba(16, 20, 26, 0.56)' }}
                aria-label="Movement joystick"
              >
                <div
                  className="h-11 w-11 rounded-full border border-white/40 bg-[#d97706]/90 shadow-lg"
                  style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
                />
              </div>

              <div className="absolute bottom-24 right-5 z-20 flex items-end gap-2.5">
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerInteract()}
                  className="h-11 rounded-lg border border-white/25 px-3.5 text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: 'rgba(16, 20, 26, 0.80)' }}
                >
                  {telemetry.isDriving ? 'Exit' : 'Use E'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTouchRunActive((p) => {
                      const next = !p;
                      engineRef.current?.setVirtualInput({ run: next });
                      return next;
                    })
                  }
                  className={`h-11 rounded-lg border px-3.5 text-xs font-semibold cursor-pointer ${
                    touchRunActive
                      ? 'border-[#f59e0b] bg-[#d97706] text-white'
                      : 'border-white/25 text-[#e6ebf2]'
                  }`}
                  style={!touchRunActive ? { backgroundColor: 'rgba(16, 20, 26, 0.80)' } : undefined}
                >
                  {touchRunActive ? 'Run On' : 'Run'}
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.triggerJump()}
                  className="h-14 w-14 rounded-full border border-white/25 bg-[#d97706] text-xs font-semibold text-white active:scale-95 transition-transform cursor-pointer"
                >
                  Jump
                </button>
              </div>
            </>
          )}

          {/* Collapsible Unified Bottom Control Dock */}
          <div
            className={`fixed bottom-3.5 left-1/2 z-20 -translate-x-1/2 transition-transform duration-200 max-w-[96vw] ${
              dockCollapsed ? 'translate-y-[calc(100%-28px)]' : 'translate-y-0'
            }`}
          >
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setDockCollapsed((p) => !p)}
                className="flex items-center gap-1 rounded-t-lg border border-b-0 border-white/15 px-3 py-1 text-[11px] font-medium text-[#d1d9e4] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{ backgroundColor: 'rgba(16, 20, 26, 0.90)' }}
              >
                {dockCollapsed ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                <span>{dockCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
              </button>
            </div>

            <div
              className="flex flex-wrap lg:flex-nowrap items-center justify-center gap-2 rounded-lg border border-white/15 px-3 py-2 shadow-2xl"
              style={{ backgroundColor: 'rgba(16, 20, 26, 0.92)' }}
            >
              {/* Graphics Preset */}
              <div className="flex items-center gap-0.5 rounded-md bg-white/5 p-0.5">
                {(['low', 'medium', 'high'] as GraphicsPreset[]).map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => handlePresetChange(level)}
                    className={`rounded px-2 py-1 text-[11px] font-medium capitalize whitespace-nowrap shrink-0 cursor-pointer ${
                      preset === level ? 'bg-[#d97706] text-white' : 'text-[#aeb9c7] hover:text-white'
                    }`}
                  >
                    {level === 'medium' ? 'Med' : level}
                  </button>
                ))}
              </div>

              {/* Time of Day dropdown */}
              <select
                aria-label="Time of day"
                value={timeOfDay}
                onChange={(e) => handleTimeChange(e.target.value as TimeOfDay)}
                className="rounded-md border border-white/15 bg-[#1b222c] px-2 py-1 text-[11px] font-medium text-[#e6ebf2] capitalize cursor-pointer"
              >
                <option value="sunrise">Sunrise</option>
                <option value="morning">Morning</option>
                <option value="afternoon">Afternoon</option>
                <option value="sunset">Sunset</option>
                <option value="night">Night</option>
              </select>

              {/* Weather dropdown */}
              <select
                aria-label="Weather"
                value={weather}
                onChange={(e) => handleWeatherChange(e.target.value as WeatherMode)}
                className="rounded-md border border-white/15 bg-[#1b222c] px-2 py-1 text-[11px] font-medium text-[#e6ebf2] capitalize cursor-pointer"
              >
                <option value="sunny">Sunny</option>
                <option value="cloudy">Cloudy</option>
                <option value="rain">Rain</option>
                <option value="fog">Fog</option>
              </select>

              {/* PC / Android control layout */}
              <div className="flex items-center gap-0.5 rounded-md bg-white/5 p-0.5">
                <button
                  type="button"
                  onClick={() => handleLayoutChange('pc')}
                  className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    controlLayout === 'pc' ? 'bg-white/15 text-white' : 'text-[#aeb9c7] hover:text-white'
                  }`}
                >
                  <Monitor className="h-3 w-3" />
                  <span>PC</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleLayoutChange('android')}
                  className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    controlLayout === 'android'
                      ? 'bg-white/15 text-white'
                      : 'text-[#aeb9c7] hover:text-white'
                  }`}
                >
                  <Smartphone className="h-3 w-3" />
                  <span>Touch</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                className="flex items-center justify-center rounded-md border border-white/15 p-1.5 text-[#d1d9e4] hover:bg-white/10 cursor-pointer"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMissionsOpen(true);
                  engineRef.current?.setPaused(true);
                }}
                aria-label="Open 100-level missions"
                className="flex items-center gap-1 rounded-md border border-[#d97706]/50 bg-[#d97706]/15 px-2 py-1 text-[11px] font-medium text-[#fde68a] hover:bg-[#d97706]/30 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Trophy className="h-3 w-3" />
                <span>Missions</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMapOpen(true);
                  engineRef.current?.setPaused(true);
                }}
                aria-label="Open map of India"
                className="flex items-center gap-1 rounded-md border border-white/15 px-2 py-1 text-[11px] font-medium text-[#d1d9e4] hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MapIcon className="h-3 w-3" />
                <span>Map</span>
              </button>

              <button
                type="button"
                onClick={() => engineRef.current?.saveGame()}
                aria-label="Save progress"
                className="flex items-center gap-1 rounded-md border border-white/15 px-2 py-1 text-[11px] font-medium text-[#d1d9e4] hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Save className="h-3 w-3" />
                <span>Save</span>
              </button>

              <button
                type="button"
                onClick={() => handleTogglePause(true)}
                aria-label="Pause menu"
                className="flex items-center gap-1 rounded-md border border-white/15 px-2 py-1 text-[11px] font-medium text-[#d1d9e4] hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pause className="h-3 w-3" />
                <span>Pause</span>
              </button>
            </div>
          </div>
        </>
      )}

      {/* Fresh Mart Grocery Store Quick-Buy Drawer */}
      {groceryOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(10, 14, 19, 0.78)' }}
        >
          <div className="w-full max-w-sm rounded-xl border border-[#059669]/40 bg-[#121820] p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-[#10b981]" />
                <h2 className="text-base font-semibold text-[#f8fafc]">Fresh Mart Grocery</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setGroceryOpen(false);
                  engineRef.current?.setPaused(false);
                }}
                aria-label="Close grocery store"
                className="rounded-md p-1 text-[#9aa6b5] hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-[#9aa6b5] font-mono tabular-nums">
              Wallet: <span className="font-semibold text-[#f59e0b]">₹{telemetry.cash}</span> · HP{' '}
              {telemetry.health} · STM {telemetry.stamina}
            </p>

            <div className="mt-4 space-y-2">
              {GROCERY_ITEMS.map((item) => {
                const canAfford = telemetry.cash >= item.price;
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#18212b] px-3 py-2.5"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#f1f5f9]">{item.name}</p>
                      <p className="text-[11px] text-[#9aa6b5]">{item.note}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => engineRef.current?.buyGroceryItem(item.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-mono font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        canAfford
                          ? 'bg-[#059669] text-white hover:bg-[#047857] cursor-pointer'
                          : 'bg-white/10 text-[#64748b] cursor-not-allowed'
                      }`}
                    >
                      ₹{item.price}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Pause & Settings Menu Overlay */}
      {paused && !groceryOpen && !missionsOpen && !mapOpen && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(10, 14, 19, 0.76)' }}
        >
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#151a22] p-6 shadow-2xl">
            <h2 className="text-lg font-semibold text-[#f1f5f9]">Paused</h2>
            <p className="mt-1 text-xs text-[#9aa6b5]">
              WASD move · Shift run · Space jump/brake · E drive/talk · G horn · M map · Drag orbit
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => handleTogglePause(false)}
                className="w-full rounded-lg bg-[#d97706] py-2.5 text-xs font-semibold text-white hover:bg-[#b45309] transition-colors cursor-pointer"
              >
                Resume Game
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaused(false);
                  setMissionsOpen(true);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 py-2.5 text-xs font-medium text-[#e6ebf2] hover:bg-white/10 cursor-pointer"
              >
                <Trophy className="h-3.5 w-3.5 text-[#f59e0b]" />
                <span>Levels 1–100</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.saveGame();
                  setHasSave(true);
                  handleTogglePause(false);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 py-2.5 text-xs font-medium text-[#e6ebf2] hover:bg-white/10 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Progress</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.resetPlayer();
                  handleTogglePause(false);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 py-2.5 text-xs font-medium text-[#e6ebf2] hover:bg-white/10 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Player &amp; Car</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPaused(false);
                  setHasSave(engineRef.current?.hasSavedGame() ?? false);
                  engineRef.current?.setHomeMode(true);
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 py-2.5 text-xs font-medium text-[#e6ebf2] hover:bg-white/10 cursor-pointer"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Home Screen</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.resetMissions();
                  setHasSave(false);
                  handleTogglePause(false);
                }}
                className="w-full rounded-lg border border-white/10 py-2 text-xs font-medium text-[#9aa6b5] hover:text-white cursor-pointer"
              >
                Restart Level 1 &amp; Clear Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1–100 Levels & Missions Modal */}
      {missionsOpen && (
        <MissionsModal
          currentLevel={telemetry.level}
          activeMissionLevel={telemetry.activeMission.level}
          completedLevels={telemetry.completedLevels}
          onSelectMission={(level) => {
            setMissionsOpen(false);
            engineRef.current?.startMission(level);
          }}
          onClose={() => {
            setMissionsOpen(false);
            if (!telemetry.homeMode) engineRef.current?.setPaused(false);
          }}
        />
      )}

      {/* Interactive Full Map of India Modal (Fast Travel) */}
      {mapOpen && (
        <FullIndiaMapModal
          playerX={telemetry.posX}
          playerZ={telemetry.posZ}
          missionX={telemetry.minimap.missionX}
          missionZ={telemetry.minimap.missionZ}
          onFastTravel={(x, z, name) => {
            engineRef.current?.fastTravelTo(x, z, name);
            setMapOpen(false);
            engineRef.current?.setPaused(false);
          }}
          onClose={() => {
            setMapOpen(false);
            engineRef.current?.setPaused(false);
          }}
        />
      )}
    </div>
  );
}
