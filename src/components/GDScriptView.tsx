import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { CODE_ASSETS } from '../data/godotGuide';

export function GDScriptView() {
  const [activeId, setActiveId] = useState(CODE_ASSETS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeAsset = CODE_ASSETS.find((a) => a.id === activeId) ?? CODE_ASSETS[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeAsset.code);
      setCopiedId(activeAsset.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#10141a]">
      <div className="mx-auto max-w-5xl px-6 py-10 md:px-10 md:py-12">
        <div className="border-b border-white/10 pb-6">
          <p className="text-xs font-medium text-[#d98a2b]">
            Complete Milestone 1 Source Files · Ready to Paste
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#f1f5f9] [text-wrap:balance]">
            GDScript controllers &amp; scene blueprints
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#9aa6b5]">
            Select a file below, copy the full script, and paste it directly into the matching path
            inside your Godot 4 project.
          </p>
        </div>

        {/* File selector segmented bar */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-white/5 p-1">
            {CODE_ASSETS.map((asset) => (
              <button
                key={asset.id}
                type="button"
                onClick={() => setActiveId(asset.id)}
                className={`rounded-md px-3 py-1.5 font-mono text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeAsset.id === asset.id
                    ? 'bg-[#d97706] text-white'
                    : 'text-[#aeb9c7] hover:text-white'
                }`}
              >
                {asset.title}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#f1f5f9] hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedId === activeAsset.id ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#f59e0b]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy {activeAsset.title}</span>
              </>
            )}
          </button>
        </div>

        {/* File details & code block */}
        <div className="mt-5 overflow-hidden rounded-lg border border-white/10 bg-[#151a22]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3">
            <span className="font-mono text-xs text-[#f59e0b]">{activeAsset.path}</span>
            <span className="text-xs text-[#9aa6b5]">{activeAsset.language}</span>
          </div>
          <p className="border-b border-white/8 px-4 py-3 text-xs leading-relaxed text-[#b5c0ce]">
            {activeAsset.description}
          </p>
          <pre className="overflow-x-auto p-5 font-mono text-xs leading-6 text-[#e2e8f0]">
            <code>{activeAsset.code}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
