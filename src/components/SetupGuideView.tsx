import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { MILESTONE_STEPS, PHASE_ROADMAP } from '../data/godotGuide';

const STORAGE_KEY = 'openworldcity_m1_completed_steps';

export function SetupGuideView({ onOpenCode }: { onOpenCode: () => void }) {
  const [completed, setCompleted] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completed));
    } catch {
      // ignore storage errors
    }
  }, [completed]);

  const toggleStep = (id: string) => {
    setCompleted((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const progressPct = Math.round((completed.length / MILESTONE_STEPS.length) * 100);

  return (
    <div className="h-full overflow-y-auto bg-[#10141a]">
      <div className="mx-auto max-w-5xl px-6 py-10 md:px-10 md:py-12">
        {/* Heading + Progress */}
        <div className="flex flex-col gap-6 border-b border-white/10 pb-8 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium text-[#d98a2b]">
              Phases 1 &amp; 2 · Beginner Godot 4 Walkthrough
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#f1f5f9] [text-wrap:balance]">
              Build the first playable prototype in Godot 4
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#9aa6b5]">
              Follow these ten steps in order on your 4 GB RAM Windows PC. Every setting is tuned for
              AMD Radeon integrated graphics and future Android export.
            </p>
          </div>
          <div className="shrink-0">
            <div className="flex items-baseline gap-2 font-mono tabular-nums">
              <span className="text-2xl font-semibold text-[#f1f5f9]">
                {completed.length}/{MILESTONE_STEPS.length}
              </span>
              <span className="text-xs text-[#9aa6b5]">steps done ({progressPct}%)</span>
            </div>
            <div className="mt-2 h-1.5 w-48 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[#d97706] transition-all duration-200"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Step List */}
        <div className="divide-y divide-white/8">
          {MILESTONE_STEPS.map((step) => {
            const isDone = completed.includes(step.id);
            return (
              <section key={step.id} className="py-8">
                <div className="flex items-start gap-4">
                  <button
                    type="button"
                    onClick={() => toggleStep(step.id)}
                    aria-label={isDone ? `Mark step ${step.number} incomplete` : `Mark step ${step.number} complete`}
                    className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                      isDone
                        ? 'border-[#d97706] bg-[#d97706] text-white'
                        : 'border-white/25 text-transparent hover:border-[#d97706]'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h2
                        className={`text-lg font-semibold ${
                          isDone ? 'text-[#9aa6b5] line-through' : 'text-[#f1f5f9]'
                        }`}
                      >
                        <span className="mr-2 font-mono text-sm font-medium text-[#d98a2b] tabular-nums">
                          {step.number}.
                        </span>
                        {step.title}
                      </h2>
                      {step.pathHint && (
                        <span className="font-mono text-xs text-[#9aa6b5]">{step.pathHint}</span>
                      )}
                    </div>

                    <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#b5c0ce]">
                      {step.summary}
                    </p>

                    <ul className="mt-4 space-y-2 text-sm leading-relaxed text-[#c6d0dc]">
                      {step.details.map((line, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#d97706]" aria-hidden="true" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>

                    {step.table && (
                      <div className="mt-5 overflow-x-auto rounded-lg border border-white/10 bg-[#151a22]">
                        <table className="w-full min-w-[460px] text-left text-xs">
                          <thead className="border-b border-white/10 text-[#9aa6b5]">
                            <tr>
                              <th className="px-4 py-2.5 font-medium">Setting / Action</th>
                              <th className="px-4 py-2.5 font-medium">Value / Key</th>
                              <th className="px-4 py-2.5 font-medium">Why it matters</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/8 text-[#dce3ec]">
                            {step.table.map((row) => (
                              <tr key={row.label}>
                                <td className="px-4 py-2.5 font-mono text-[#f59e0b]">{row.label}</td>
                                <td className="px-4 py-2.5 font-mono tabular-nums">{row.value}</td>
                                <td className="px-4 py-2.5 text-[#aeb9c7]">{row.note}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {step.tip && (
                      <p className="mt-4 rounded-lg border border-[#d97706]/25 bg-[#d97706]/8 px-4 py-3 text-xs leading-relaxed text-[#e6c9a2]">
                        {step.tip}
                      </p>
                    )}
                  </div>
                </div>
              </section>
            );
          })}
        </div>

        {/* Full 12-phase roadmap overview */}
        <div className="mt-6 border-t border-white/10 pt-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-[#f1f5f9]">Development Roadmap</h2>
              <p className="mt-1 text-sm text-[#9aa6b5]">
                Build one phase at a time and test before advancing.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCode}
              className="rounded-lg bg-[#d97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open GDScript Files
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {PHASE_ROADMAP.map((item) => (
              <div
                key={item.phase}
                className="flex items-baseline justify-between border-b border-white/8 py-2 text-xs"
              >
                <span className="text-[#dce3ec]">
                  <span className="mr-2 font-mono text-[#9aa6b5] tabular-nums">{item.phase}</span>
                  {item.label}
                </span>
                <span
                  className={
                    item.status === 'Current Milestone'
                      ? 'font-medium text-[#f59e0b]'
                      : item.status === 'Next Phase'
                        ? 'text-[#d1d9e4]'
                        : 'text-[#6e7b8c]'
                  }
                >
                  {item.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
