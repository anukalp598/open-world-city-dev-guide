import { Play, Shield, Trophy, Volume2, VolumeX } from 'lucide-react';
import type { GraphicsPreset } from '../engine/thirdPersonEngine';

interface HomeScreenOverlayProps {
  level: number;
  rankName: string;
  rankColor: string;
  cash: number;
  completedCount: number;
  hasSave: boolean;
  preset: GraphicsPreset;
  muted: boolean;
  onStart: () => void;
  onOpenLevels: () => void;
  onPresetChange: (next: GraphicsPreset) => void;
  onToggleMute: () => void;
}

export function HomeScreenOverlay({
  level,
  rankName,
  rankColor,
  cash,
  completedCount,
  hasSave,
  preset,
  muted,
  onStart,
  onOpenLevels,
  onPresetChange,
  onToggleMute,
}: HomeScreenOverlayProps) {
  return (
    <div
      className="absolute inset-0 z-30 flex flex-col justify-between p-6 sm:p-10"
      style={{
        background:
          'linear-gradient(110deg, rgba(10,14,20,0.86) 0%, rgba(10,14,20,0.52) 48%, rgba(10,14,20,0.18) 100%)',
      }}
    >
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex items-center gap-3 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-mono tabular-nums"
          style={{ backgroundColor: 'rgba(16, 20, 26, 0.86)' }}
        >
          <span className="flex items-center gap-1.5 font-semibold" style={{ color: rankColor }}>
            <Shield className="h-3.5 w-3.5" />
            {rankName}
          </span>
          <span className="text-white/25">|</span>
          <span className="text-[#f1f5f9]">Lv. {level}/100</span>
          <span className="text-white/25">|</span>
          <span className="text-[#f59e0b]">₹{cash}</span>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="flex items-center gap-0.5 rounded-lg border border-white/15 p-0.5"
            style={{ backgroundColor: 'rgba(16, 20, 26, 0.86)' }}
          >
            {(['low', 'medium', 'high'] as GraphicsPreset[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onPresetChange(p)}
                className={`rounded px-2.5 py-1 text-[11px] font-medium capitalize whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  preset === p ? 'bg-[#d97706] text-white' : 'text-[#aeb9c7] hover:text-white'
                }`}
              >
                {p === 'medium' ? 'Med' : p}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-[#dce3ec] hover:bg-white/10 cursor-pointer"
            style={{ backgroundColor: 'rgba(16, 20, 26, 0.86)' }}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Main Hero Title & Primary Actions */}
      <div className="max-w-lg my-auto">
        <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#f59e0b]">
          Open-World India · 100 Levels
        </p>
        <h1 className="mt-2 text-4xl sm:text-5xl font-bold tracking-tight text-[#f8fafc] leading-[1.08]">
          OpenWorldCity
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#cbd5e1] leading-relaxed max-w-md">
          Explore an authentic India-shaped city with Hindi/English signage, central chowk fountain,
          red city buses, Kaali-Peeli taxis, market thela carts, Sector 4 Police Station, City
          Hospital, Fresh Mart Grocery, and 100 ranked levels.
        </p>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="flex items-center gap-2 rounded-lg bg-[#d97706] px-6 py-3 text-sm font-semibold text-white shadow-lg hover:bg-[#b45309] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>{hasSave ? 'Continue Game' : 'Start Game'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenLevels}
            className="flex items-center gap-2 rounded-lg border border-white/20 px-5 py-3 text-sm font-semibold text-[#f1f5f9] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            style={{ backgroundColor: 'rgba(16, 20, 26, 0.82)' }}
          >
            <Trophy className="h-4 w-4 text-[#f59e0b]" />
            <span>Levels 1–100 ({completedCount}/100)</span>
          </button>
        </div>
      </div>

      {/* Bottom Controls Hint */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9aa6b5] font-mono">
        <span>WASD Move · Shift Run · Space Jump/Brake · E Interact · M India Map</span>
        <span>Press Start to enter Nagpur Hub</span>
      </div>
    </div>
  );
}
