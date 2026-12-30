import { useMemo, useState } from 'react';
import { Check, Clock, ShieldAlert, X } from 'lucide-react';
import {
  ALL_MISSIONS,
  getRankForLevel,
  type Difficulty,
  type LevelMission,
} from '../data/missions100';

interface MissionsModalProps {
  currentLevel: number;
  activeMissionLevel: number;
  completedLevels: number[];
  onSelectMission: (level: number) => void;
  onClose: () => void;
}

const FILTER_OPTIONS: ('All' | Difficulty)[] = ['All', 'Easy', 'Medium', 'Hard', 'Extreme'];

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

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function MissionsModal({
  currentLevel,
  activeMissionLevel,
  completedLevels,
  onSelectMission,
  onClose,
}: MissionsModalProps) {
  const [filter, setFilter] = useState<'All' | Difficulty>('All');
  const completedSet = useMemo(() => new Set(completedLevels), [completedLevels]);
  const rank = getRankForLevel(currentLevel);

  const visibleMissions: LevelMission[] = useMemo(() => {
    if (filter === 'All') return ALL_MISSIONS;
    return ALL_MISSIONS.filter((m) => m.difficulty === filter);
  }, [filter]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 14, 20, 0.86)' }}
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/15 bg-[#12171f] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#f8fafc]">Missions &amp; Levels (1–100)</h2>
            <p className="mt-0.5 text-xs text-[#9aa6b5] font-mono tabular-nums">
              Rank:{' '}
              <span className="font-semibold" style={{ color: rank.color }}>
                {rank.name}
              </span>{' '}
              · Lv. {currentLevel}/100 · {completedLevels.length} completed
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close missions modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-[#cbd5e1] hover:bg-white/10 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Difficulty Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-white/10 px-5 py-3 bg-[#10141a]">
          {FILTER_OPTIONS.map((opt) => {
            const count =
              opt === 'All'
                ? ALL_MISSIONS.length
                : ALL_MISSIONS.filter((m) => m.difficulty === opt).length;
            const active = filter === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#d97706] text-white'
                    : 'border border-white/10 bg-white/5 text-[#aeb9c7] hover:text-white'
                }`}
              >
                {opt} ({count})
              </button>
            );
          })}
        </div>

        {/* Scrollable Grid of 100 Levels */}
        <div className="grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleMissions.map((m) => {
            const done = completedSet.has(m.level);
            const isActive = m.level === activeMissionLevel;
            const diffCol = difficultyColor(m.difficulty);
            return (
              <button
                key={m.level}
                type="button"
                onClick={() => onSelectMission(m.level)}
                className={`flex flex-col rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'border-[#f59e0b] bg-[#d97706]/15'
                    : 'border-white/10 bg-[#171e28] hover:border-white/25 hover:bg-[#1d2633]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                  <span className="font-semibold text-[#f8fafc]">LV {m.level}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold" style={{ color: diffCol }}>
                      {m.difficulty}
                    </span>
                    {done && <Check className="h-3.5 w-3.5 text-[#22c55e]" />}
                  </div>
                </div>

                <p className="mt-1.5 text-xs font-semibold text-[#f1f5f9] leading-snug">
                  {m.title}
                </p>
                <p className="mt-1 text-[11px] text-[#9aa6b5] line-clamp-2 leading-relaxed">
                  {m.targetName}
                </p>

                <div className="mt-auto pt-3 flex items-center justify-between gap-2 border-t border-white/8 text-[11px] font-mono tabular-nums">
                  <div className="flex items-center gap-2 text-[#cbd5e1]">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-[#9aa6b5]" />
                      {formatClock(m.timeLimitSec)}
                    </span>
                    {m.wantedStars > 0 && (
                      <span className="flex items-center gap-0.5 text-[#ef4444]">
                        <ShieldAlert className="h-3 w-3" />
                        {m.wantedStars}★
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[#38bdf8]">+{m.xpReward}XP</span>
                    <span className="text-[#f59e0b]">₹{m.cashReward}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
