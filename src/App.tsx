/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { PrototypeViewport } from './components/PrototypeViewport';
import { SetupGuideView } from './components/SetupGuideView';
import { ArchitectureView } from './components/ArchitectureView';
import { GDScriptView } from './components/GDScriptView';
import { CODE_ASSETS } from './data/godotGuide';

type ViewKey = 'prototype' | 'guide' | 'architecture' | 'code';

const NAV_ITEMS: { key: ViewKey; label: string }[] = [
  { key: 'prototype', label: 'Prototype' },
  { key: 'guide', label: 'Setup Guide' },
  { key: 'architecture', label: 'Architecture' },
  { key: 'code', label: 'GDScript' },
];

export default function App() {
  const [activeView, setActiveView] = useState<ViewKey>('prototype');
  const [copied, setCopied] = useState(false);

  const handleCopyPlayerScript = async () => {
    const playerScript = CODE_ASSETS.find((a) => a.id === 'player-gd');
    if (!playerScript) return;
    try {
      await navigator.clipboard.writeText(playerScript.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setActiveView('code');
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#10141a] text-[#e6ebf2]">
      {/* Clean 3-zone Top Bar Contract */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-4 sm:gap-8 border-b border-white/10 bg-[#10141a] px-4 sm:px-6 z-30">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setActiveView('prototype')}
          className="text-base font-bold tracking-tight text-[#f1f5f9] whitespace-nowrap shrink-0 cursor-pointer"
        >
          OpenWorldCity
        </button>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav
          aria-label="Primary"
          className="flex items-center gap-4 sm:gap-6 overflow-x-auto text-xs sm:text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveView(item.key)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  isActive
                    ? 'border-[#d97706] text-[#f1f5f9]'
                    : 'border-transparent text-[#9aa6b5] hover:text-[#e6ebf2]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="hidden sm:flex items-center shrink-0">
          <button
            type="button"
            onClick={handleCopyPlayerScript}
            className="rounded-lg bg-[#d97706] px-4 py-2 text-xs font-semibold text-white hover:bg-[#b45309] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? 'Copied player.gd' : 'Copy Player Script'}
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        {activeView === 'prototype' && <PrototypeViewport />}
        {activeView === 'guide' && <SetupGuideView onOpenCode={() => setActiveView('code')} />}
        {activeView === 'architecture' && <ArchitectureView />}
        {activeView === 'code' && <GDScriptView />}
      </main>
    </div>
  );
}
