import { useState } from 'react';
import { FileCode2, Folder } from 'lucide-react';
import { FOLDER_TREE, type FolderEntry } from '../data/godotGuide';

type Filter = 'all' | FolderEntry['status'];

export function ArchitectureView() {
  const [filter, setFilter] = useState<Filter>('all');

  const filtered =
    filter === 'all' ? FOLDER_TREE : FOLDER_TREE.filter((entry) => entry.status === filter);

  return (
    <div className="h-full overflow-y-auto bg-[#10141a]">
      <div className="mx-auto max-w-5xl px-6 py-10 md:px-10 md:py-12">
        <div className="border-b border-white/10 pb-8">
          <p className="text-xs font-medium text-[#d98a2b]">
            Modular Layout · res:// OpenWorldCity
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#f1f5f9] [text-wrap:balance]">
            Project folder architecture
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#9aa6b5]">
            Only the Milestone 1 files need content right now. Create the remaining empty folders
            so future neighbourhoods, vehicles, NPCs, and Android UI fit without moving files.
          </p>

          {/* Interactive filter segmented control */}
          <div className="mt-6 inline-flex flex-wrap items-center gap-1 rounded-lg bg-white/5 p-1">
            {(
              [
                ['all', 'All Entries'],
                ['Milestone 1', 'Milestone 1'],
                ['Phase 3–4', 'Phase 3–4'],
                ['Phase 5–8', 'Phase 5–8'],
                ['Phase 9–12', 'Phase 9–12'],
              ] as [Filter, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFilter(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === val
                    ? 'bg-[#d97706] text-white'
                    : 'text-[#aeb9c7] hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Clean directory table */}
        <div className="mt-6 overflow-x-auto rounded-lg border border-white/10 bg-[#151a22]">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-white/10 text-xs text-[#9aa6b5]">
              <tr>
                <th className="px-4 py-3 font-medium">Folder / File</th>
                <th className="px-4 py-3 font-medium">Phase</th>
                <th className="px-4 py-3 font-medium">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/6">
              {filtered.map((entry) => (
                <tr key={entry.path + entry.name} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-2.5 font-mono text-xs text-[#f1f5f9]">
                    <div
                      className="flex items-center gap-2 whitespace-nowrap"
                      style={{ paddingLeft: `${filter === 'all' ? entry.depth * 18 : 0}px` }}
                    >
                      {entry.kind === 'folder' ? (
                        <Folder className="h-3.5 w-3.5 shrink-0 text-[#d98a2b]" />
                      ) : (
                        <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[#7ea6d6]" />
                      )}
                      <span>{entry.name}</span>
                    </div>
                  </td>
                  <td
                    className={`px-4 py-2.5 text-xs whitespace-nowrap ${
                      entry.status === 'Milestone 1' ? 'font-medium text-[#f59e0b]' : 'text-[#9aa6b5]'
                    }`}
                  >
                    {entry.status}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[#b5c0ce]">{entry.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Low-end hardware profile comparison */}
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3 border-t border-white/10 pt-8">
          <div>
            <h2 className="text-sm font-semibold text-[#f1f5f9]">Low Preset</h2>
            <p className="mt-1 text-xs text-[#d98a2b]">Recommended for 4 GB RAM · Radeon iGPU</p>
            <p className="mt-2 text-xs leading-relaxed text-[#9aa6b5]">
              0.75× 3D render scale, MSAA disabled, directional shadows off, 512px textures,
              shorter fog view distance. Smooth on budget Android phones too.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#f1f5f9]">Medium Preset</h2>
            <p className="mt-1 text-xs text-[#b5c0ce]">Mid-range laptops &amp; phones</p>
            <p className="mt-2 text-xs leading-relaxed text-[#9aa6b5]">
              1.0× native scale, 2× MSAA, orthogonal directional shadow map (1024px), balanced
              fog falloff and 1024px concrete/asphalt maps.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[#f1f5f9]">High Preset</h2>
            <p className="mt-1 text-xs text-[#b5c0ce]">Dedicated GPU &amp; flagship mobile</p>
            <p className="mt-2 text-xs leading-relaxed text-[#9aa6b5]">
              1.0× native scale, 4× MSAA, 2-split cascaded shadows (2048px), extended horizon draw
              distance and stronger PBR environment reflections.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
